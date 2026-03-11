const express = require('express');
const router = express.Router();
const { body } = require('express-validator');

const { authenticate } = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { sendSuccess } = require('../utils/response');
const { upgradePlan } = require('../services/billing.service');
const { getCurrentUsage, PLAN_LIMITS } = require('../services/usage.service');
const Organization = require('../models/Organization');
const validate = require('../middleware/validate');

router.use(authenticate);

// GET /api/org — current org info + usage
router.get('/', async (req, res, next) => {
  try {
    const usage = await getCurrentUsage(req.orgId);
    const limit = PLAN_LIMITS[req.org.plan];
    sendSuccess(res, {
      org: req.org,
      usage: {
        ...usage,
        limit: limit === Infinity ? null : limit,
        utilizationPct: limit === Infinity ? 0 : Math.round(((usage.commentsProcessed || 0) / limit) * 100),
      },
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/org/settings — owner only
router.patch(
  '/settings',
  authorize('owner'),
  [
    body('settings.toxicityThreshold').optional().isFloat({ min: 0, max: 1 }),
    body('settings.autoban').optional().isBoolean(),
    body('settings.notifyEmail').optional().isEmail(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { settings } = req.body;
      const org = await Organization.findByIdAndUpdate(
        req.orgId,
        { $set: { settings: { ...req.org.settings, ...settings } } },
        { new: true, runValidators: true }
      );
      sendSuccess(res, { org });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/org/upgrade — change plan
router.post(
  '/upgrade',
  authorize('owner'),
  [body('plan').isIn(['free', 'pro', 'enterprise']).withMessage('Invalid plan')],
  validate,
  async (req, res, next) => {
    try {
      const org = await upgradePlan(req.orgId, req.body.plan, req.user._id, req.requestId);
      sendSuccess(res, { org });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
