const Offender = require('../models/Offender');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');

/**
 * GET /api/offenders
 * List offenders sorted by risk score (highest first), with pagination.
 */
exports.listOffenders = async (req, res, next) => {
  try {
    const { status, level, page = 1, limit = 20, search } = req.query;
    const filter = { orgId: req.orgId };

    if (status) filter.status = status;
    if (level) filter['risk.level'] = level;
    if (search) {
      filter.username = { $regex: search, $options: 'i' };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [offenders, total] = await Promise.all([
      Offender.find(filter)
        .sort({ 'risk.score': -1, lastActivityAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate('bannedBy', 'name email')
        .lean(),
      Offender.countDocuments(filter),
    ]);

    sendSuccess(res, { offenders }, 200, {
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
 * GET /api/offenders/:id
 */
exports.getOffender = async (req, res, next) => {
  try {
    const offender = await Offender.findOne({ _id: req.params.id, orgId: req.orgId })
      .populate('bannedBy', 'name email');
    if (!offender) return next(new AppError('Offender not found.', 404));
    sendSuccess(res, { offender });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/offenders/:id/ban
 */
exports.banOffender = async (req, res, next) => {
  try {
    const offender = await Offender.findOne({ _id: req.params.id, orgId: req.orgId });
    if (!offender) return next(new AppError('Offender not found.', 404));
    if (offender.status === 'banned') {
      return next(new AppError('Offender is already banned.', 400));
    }

    offender.status = 'banned';
    offender.bannedAt = new Date();
    offender.bannedBy = req.user._id;
    await offender.save();

    await AuditLog.log({
      orgId: req.orgId,
      actor: { userId: req.user._id, email: req.user.email, role: req.user.role, ip: req.ip },
      action: 'offender.banned',
      resource: { type: 'offender', id: offender._id.toString() },
      changes: { before: { status: 'active' }, after: { status: 'banned' } },
      requestId: req.requestId,
    });

    sendSuccess(res, { offender });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/offenders/:id/unban
 */
exports.unbanOffender = async (req, res, next) => {
  try {
    const offender = await Offender.findOne({ _id: req.params.id, orgId: req.orgId });
    if (!offender) return next(new AppError('Offender not found.', 404));

    offender.status = 'active';
    offender.bannedAt = null;
    offender.bannedBy = null;
    await offender.save();

    await AuditLog.log({
      orgId: req.orgId,
      actor: { userId: req.user._id, email: req.user.email, role: req.user.role, ip: req.ip },
      action: 'offender.unbanned',
      resource: { type: 'offender', id: offender._id.toString() },
      requestId: req.requestId,
    });

    sendSuccess(res, { offender });
  } catch (error) {
    next(error);
  }
};
