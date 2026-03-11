const Comment = require('../models/Comment');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const { getModerationStrategy } = require('../services/moderation/ModerationFactory');
const { upsertOffender } = require('../services/offender.service');
const { incrementUsage } = require('../services/usage.service');

/**
 * POST /api/comments/ingest
 * Accepts a new comment, runs AI moderation, updates offender record.
 * Accepts both API key auth and JWT auth.
 */
exports.ingestComment = async (req, res, next) => {
  try {
    const orgId = req.orgId;
    const org = req.org;

    const {
      content, authorExternalId, authorUsername,
      externalId, source, metadata,
    } = req.body;

    // 1. Run AI moderation
    const strategy = getModerationStrategy();
    const moderationResult = await strategy.moderate(content);

    // 2. Determine initial status based on org toxicity threshold
    const threshold = org.settings?.toxicityThreshold || 0.7;
    const status = moderationResult.score >= threshold ? 'flagged' : 'approved';

    // 3. Save comment
    const comment = await Comment.create({
      orgId,
      externalId: externalId || null,
      authorExternalId,
      authorUsername,
      content,
      moderation: {
        score: moderationResult.score,
        flagged: moderationResult.flagged,
        categories: moderationResult.categories,
        strategy: moderationResult.strategy,
        processedAt: new Date(),
      },
      status,
      source: source || {},
      metadata: metadata || {},
    });

    // 4. Update offender record (async — don't block response)
    upsertOffender(comment, orgId).catch((err) =>
      console.error('[Offender upsert error]', err.message)
    );

    // 5. Auto-ban if org has autoban enabled and risk is critical
    // (handled post-response by upsertOffender result in a background job)

    // 6. Track usage
    await incrementUsage(orgId, {
      comments: 1,
      apiCalls: 1,
      flagged: moderationResult.flagged ? 1 : 0,
    });

    sendSuccess(res, { comment }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/comments
 * List comments for the org with pagination and filtering.
 */
exports.listComments = async (req, res, next) => {
  try {
    const orgId = req.orgId;
    const {
      status, flagged, page = 1, limit = 20,
      sortBy = 'createdAt', order = 'desc',
      authorExternalId,
    } = req.query;

    const filter = { orgId };
    if (status) filter.status = status;
    if (flagged !== undefined) filter['moderation.flagged'] = flagged === 'true';
    if (authorExternalId) filter.authorExternalId = authorExternalId;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOrder = order === 'asc' ? 1 : -1;

    const [comments, total] = await Promise.all([
      Comment.find(filter)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(parseInt(limit))
        .populate('reviewedBy', 'name email')
        .lean(),
      Comment.countDocuments(filter),
    ]);

    sendSuccess(res, { comments }, 200, {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(total / parseInt(limit)),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/comments/:id
 */
exports.getComment = async (req, res, next) => {
  try {
    const comment = await Comment.findOne({ _id: req.params.id, orgId: req.orgId })
      .populate('reviewedBy', 'name email');
    if (!comment) return next(new AppError('Comment not found.', 404));
    sendSuccess(res, { comment });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/comments/:id/review
 * Moderator marks a comment as approved / removed.
 */
exports.reviewComment = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'removed'].includes(status)) {
      return next(new AppError("Status must be 'approved' or 'removed'.", 400));
    }

    const comment = await Comment.findOne({ _id: req.params.id, orgId: req.orgId });
    if (!comment) return next(new AppError('Comment not found.', 404));

    const previousStatus = comment.status;
    comment.status = status;
    comment.reviewedBy = req.user._id;
    comment.reviewedAt = new Date();
    await comment.save();

    await AuditLog.log({
      orgId: req.orgId,
      actor: { userId: req.user._id, email: req.user.email, role: req.user.role, ip: req.ip },
      action: `comment.${status}`,
      resource: { type: 'comment', id: comment._id.toString() },
      changes: { before: { status: previousStatus }, after: { status } },
      requestId: req.requestId,
    });

    sendSuccess(res, { comment });
  } catch (error) {
    next(error);
  }
};
