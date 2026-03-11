const Offender = require('../models/Offender');
const Comment = require('../models/Comment');
const { computeRiskScore } = require('./riskScoring.service');

/**
 * After a comment is processed, update or create the offender record.
 * Recalculates risk score based on all flagged comments for this user.
 *
 * @param {Object} comment - Saved Comment document
 * @param {ObjectId} orgId
 */
const upsertOffender = async (comment, orgId) => {
  const { authorExternalId, authorUsername, moderation } = comment;

  // Find or init offender
  let offender = await Offender.findOne({ orgId, externalUserId: authorExternalId });

  if (!offender) {
    offender = new Offender({
      orgId,
      externalUserId: authorExternalId,
      username: authorUsername,
      firstSeenAt: comment.createdAt,
    });
  }

  // Update username (may have changed)
  offender.username = authorUsername;
  offender.lastActivityAt = new Date();

  // Update comment stats
  offender.stats.totalComments += 1;
  if (moderation.flagged) offender.stats.flaggedComments += 1;
  if (comment.status === 'removed') offender.stats.removedComments += 1;

  // Recalculate average toxicity score
  const flaggedComments = await Comment.find({
    orgId,
    authorExternalId,
    'moderation.flagged': true,
  }).select('moderation createdAt').lean();

  // Compute time-decay risk
  const { score, level } = computeRiskScore(flaggedComments);
  offender.risk.score = score;
  offender.risk.level = level;
  offender.risk.lastCalculatedAt = new Date();

  // Update avg toxicity
  if (flaggedComments.length > 0) {
    const total = flaggedComments.reduce((s, c) => s + (c.moderation?.score || 0), 0);
    offender.stats.avgToxicityScore = parseFloat((total / flaggedComments.length).toFixed(4));
  }

  // Auto-ban if critical risk and org has autoban enabled
  // (org settings checked in the caller, not here to keep service lean)

  await offender.save();
  return offender;
};

module.exports = { upsertOffender };
