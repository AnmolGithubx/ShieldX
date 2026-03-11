const express = require('express');
const router = express.Router();
const { body } = require('express-validator');

const socialController = require('../controllers/social.controller');
const { authenticate } = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const tenantIsolation = require('../middleware/tenantIsolation');
const validate = require('../middleware/validate');

router.use(authenticate, tenantIsolation);

const PLATFORMS = ['youtube', 'reddit', 'twitter', 'facebook', 'instagram'];

const accountValidator = [
  body('platform').isIn(PLATFORMS).withMessage(`Platform must be one of: ${PLATFORMS.join(', ')}`),
  body('credentials').isObject().withMessage('Credentials must be an object'),
  body('fetchConfig.intervalMinutes').optional().isInt({ min: 5, max: 1440 })
    .withMessage('Interval must be between 5 and 1440 minutes'),
  body('fetchConfig.maxCommentsPerFetch').optional().isInt({ min: 1, max: 500 }),
];

// Account CRUD
router.get('/', socialController.listAccounts);
router.post('/', requireRole('admin'), accountValidator, validate, socialController.createAccount);
router.patch('/:id', requireRole('admin'), socialController.updateAccount);
router.delete('/:id', requireRole('admin'), socialController.deleteAccount);

// Fetch operations
router.post('/:id/fetch', requireRole('moderator'), socialController.triggerFetch);
router.get('/:id/jobs', socialController.getJobHistory);

// All jobs across org
router.get('/jobs/all', socialController.getAllJobs);

module.exports = router;
