const Comment = require('../models/Comment');
const Offender = require('../models/Offender');
const AuditLog = require('../models/AuditLog');
const { sendSuccess } = require('../utils/response');
const { getCurrentUsage, PLAN_LIMITS } = require('../services/usage.service');

/**
 * GET /api/analytics/dashboard
 * Aggregated overview for the dashboard.
 */
exports.getDashboard = async (req, res, next) => {
  try {
    const orgId = req.orgId;

    // Run all aggregations in parallel
    const [
      commentStats,
      offenderStats,
      recentActivity,
      dailyVolume,
      usage,
    ] = await Promise.all([
      // Comment counts by status
      Comment.aggregate([
        { $match: { orgId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),

      // Offender counts by risk level
      Offender.aggregate([
        { $match: { orgId } },
        { $group: { _id: '$risk.level', count: { $sum: 1 } } },
      ]),

      // Last 10 flagged comments
      Comment.find({ orgId, 'moderation.flagged': true })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('authorUsername content moderation.score status createdAt')
        .lean(),

      // Daily comment volume for last 30 days
      Comment.aggregate([
        {
          $match: {
            orgId,
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            total: { $sum: 1 },
            flagged: { $sum: { $cond: ['$moderation.flagged', 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // Current month usage
      getCurrentUsage(orgId),
    ]);

    // Normalize comment stats into a flat object
    const commentCounts = { pending: 0, approved: 0, flagged: 0, removed: 0 };
    commentStats.forEach(({ _id, count }) => { commentCounts[_id] = count; });

    // Normalize offender stats
    const riskCounts = { low: 0, medium: 0, high: 0, critical: 0 };
    offenderStats.forEach(({ _id, count }) => { riskCounts[_id] = count; });

    const plan = req.org.plan;
    const limit = PLAN_LIMITS[plan];

    sendSuccess(res, {
      dashboard: {
        comments: commentCounts,
        offenders: riskCounts,
        recentActivity,
        dailyVolume,
        usage: {
          ...usage,
          limit: limit === Infinity ? null : limit,
          plan,
          utilizationPct:
            limit === Infinity
              ? 0
              : Math.round(((usage.commentsProcessed || 0) / limit) * 100),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/metrics
 * Detailed metrics for a configurable time window.
 */
exports.getMetrics = async (req, res, next) => {
  try {
    const orgId = req.orgId;
    const { days = 7 } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);

    const [totalComments, flaggedComments, topOffenders, avgScore] = await Promise.all([
      Comment.countDocuments({ orgId, createdAt: { $gte: since } }),
      Comment.countDocuments({ orgId, 'moderation.flagged': true, createdAt: { $gte: since } }),
      Offender.find({ orgId })
        .sort({ 'risk.score': -1 })
        .limit(5)
        .select('username risk.score risk.level stats.flaggedComments')
        .lean(),
      Comment.aggregate([
        { $match: { orgId, createdAt: { $gte: since }, 'moderation.score': { $ne: null } } },
        { $group: { _id: null, avg: { $avg: '$moderation.score' } } },
      ]),
    ]);

    sendSuccess(res, {
      metrics: {
        period: `${days}d`,
        totalComments,
        flaggedComments,
        flagRate: totalComments > 0
          ? parseFloat(((flaggedComments / totalComments) * 100).toFixed(2))
          : 0,
        avgToxicityScore: avgScore[0]?.avg
          ? parseFloat(avgScore[0].avg.toFixed(4))
          : 0,
        topOffenders,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/health
 * Health check endpoint for load balancers / uptime monitors.
 */
exports.healthCheck = async (req, res) => {
  const mongoose = require('mongoose');
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';

  res.status(200).json({
    status: 'ok',
    service: 'shieldx-backend',
    timestamp: new Date().toISOString(),
    database: dbStatus,
    environment: process.env.NODE_ENV,
  });
};
