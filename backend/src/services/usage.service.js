const UsageLog = require('../models/UsageLog');
const AppError = require('../utils/AppError');

// Plan limits (comments per month)
const PLAN_LIMITS = {
  free: 1000,
  pro: 50000,
  enterprise: Infinity,
};

/**
 * Get current month's usage for an org.
 */
const getCurrentUsage = async (orgId) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const usage = await UsageLog.findOne({ orgId, year, month });
  return usage || { commentsProcessed: 0, apiCalls: 0, flaggedCount: 0 };
};

/**
 * Increment usage counters for an org.
 */
const incrementUsage = async (orgId, fields = {}) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const update = {};
  if (fields.comments) update.commentsProcessed = fields.comments;
  if (fields.apiCalls) update.apiCalls = fields.apiCalls;
  if (fields.flagged) update.flaggedCount = fields.flagged;

  const inc = Object.fromEntries(
    Object.entries(update).map(([k, v]) => [k, v])
  );

  await UsageLog.findOneAndUpdate(
    { orgId, year, month },
    { $inc: inc },
    { upsert: true, new: true }
  );
};

/**
 * Middleware: enforce comment ingestion limits based on plan.
 */
const enforcePlanLimit = async (req, res, next) => {
  try {
    const org = req.org;
    const plan = org.plan || 'free';
    const limit = PLAN_LIMITS[plan];

    if (limit === Infinity) return next(); // Enterprise has no cap

    const usage = await getCurrentUsage(org._id);

    if (usage.commentsProcessed >= limit) {
      return next(
        new AppError(
          `Monthly comment limit reached (${limit} for '${plan}' plan). Please upgrade your plan.`,
          429
        )
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { getCurrentUsage, incrementUsage, enforcePlanLimit, PLAN_LIMITS };
