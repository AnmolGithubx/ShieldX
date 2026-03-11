const express = require('express');
const router = express.Router();

const commentController = require('../controllers/comment.controller');
const { authenticate, authenticateApiKey } = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const tenantIsolation = require('../middleware/tenantIsolation');
const { enforcePlanLimit } = require('../services/usage.service');
const validate = require('../middleware/validate');
const { ingestValidator, listCommentsValidator } = require('../validators/comment.validator');
const { body } = require('express-validator');

// Comment ingestion — accepts both API key and JWT
router.post(
  '/ingest',
  (req, res, next) => {
    if (req.headers['x-api-key']) return authenticateApiKey(req, res, next);
    return authenticate(req, res, next);
  },
  enforcePlanLimit,
  ingestValidator,
  validate,
  commentController.ingestComment
);

// All remaining routes require JWT auth
router.use(authenticate, tenantIsolation);

router.get('/', listCommentsValidator, validate, commentController.listComments);
router.get('/:id', commentController.getComment);
router.patch(
  '/:id/review',
  requireRole('moderator'),
  [body('status').isIn(['approved', 'removed']).withMessage("Status must be 'approved' or 'removed'")],
  validate,
  commentController.reviewComment
);

module.exports = router;
