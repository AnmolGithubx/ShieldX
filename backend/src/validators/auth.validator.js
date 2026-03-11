const { body } = require('express-validator');

const registerValidator = [
  body('orgName')
    .trim()
    .notEmpty().withMessage('Organization name is required')
    .isLength({ max: 100 }).withMessage('Org name max 100 chars'),
  body('name')
    .trim()
    .notEmpty().withMessage('Your name is required')
    .isLength({ max: 80 }),
  body('email')
    .trim()
    .isEmail().withMessage('Valid email required')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/\d/).withMessage('Password must contain a number'),
];

const loginValidator = [
  body('email').trim().isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const inviteUserValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').trim().isEmail().withMessage('Valid email required').normalizeEmail(),
  body('role')
    .isIn(['admin', 'moderator', 'viewer'])
    .withMessage('Role must be admin, moderator, or viewer'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
];

module.exports = { registerValidator, loginValidator, inviteUserValidator };
