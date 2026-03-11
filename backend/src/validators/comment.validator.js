const { body, query } = require('express-validator');

const ingestValidator = [
  body('content')
    .trim()
    .notEmpty().withMessage('Comment content is required')
    .isLength({ max: 5000 }).withMessage('Content max 5000 chars'),
  body('authorExternalId')
    .trim()
    .notEmpty().withMessage('Author external ID is required'),
  body('authorUsername')
    .trim()
    .notEmpty().withMessage('Author username is required'),
  body('externalId').optional().trim(),
  body('source.platform').optional().trim(),
  body('source.url').optional().isURL().withMessage('Source URL must be valid'),
  body('source.contentId').optional().trim(),
];

const listCommentsValidator = [
  query('status').optional().isIn(['pending', 'approved', 'flagged', 'removed']),
  query('flagged').optional().isBoolean(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sortBy').optional().isIn(['createdAt', 'moderation.score']),
  query('order').optional().isIn(['asc', 'desc']),
];

module.exports = { ingestValidator, listCommentsValidator };
