const express = require('express');
const router = express.Router();

const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const validate = require('../middleware/validate');
const {
  registerValidator,
  loginValidator,
  inviteUserValidator,
} = require('../validators/auth.validator');

// Public routes
router.post('/register', registerValidator, validate, authController.register);
router.post('/login', loginValidator, validate, authController.login);

// Protected routes
router.get('/me', authenticate, authController.getMe);
router.post(
  '/invite',
  authenticate,
  authorize('owner', 'admin'),
  inviteUserValidator,
  validate,
  authController.inviteUser
);

module.exports = router;
