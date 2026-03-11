const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');
const AppError = require('../utils/AppError');

/**
 * Verifies JWT token and attaches user + org to req.
 * All tenant-scoped routes require this middleware.
 */
const authenticate = async (req, res, next) => {
  try {
    // 1. Extract token from Authorization header
    let token;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    // 2. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Find user — ensure still exists & active
    const user = await User.findById(decoded.id).select('+password');
    if (!user || !user.isActive) {
      return next(new AppError('User no longer exists or is inactive.', 401));
    }

    // 4. Check password hasn't been changed after token issued
    if (user.changedPasswordAfter(decoded.iat)) {
      return next(new AppError('Password changed recently. Please log in again.', 401));
    }

    // 5. Attach org — ensure org still active
    const org = await Organization.findById(user.orgId);
    if (!org || !org.isActive) {
      return next(new AppError('Organization not found or inactive.', 403));
    }

    // 6. Attach to request context
    req.user = user;
    req.org = org;
    req.orgId = org._id;

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token.', 401));
    }
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Token expired. Please log in again.', 401));
    }
    next(error);
  }
};

/**
 * API Key authentication for server-to-server comment ingestion.
 * Attaches org to request without a user context.
 */
const authenticateApiKey = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) return next(new AppError('API key required.', 401));

  const org = await Organization.findOne({ apiKey, isActive: true });
  if (!org) return next(new AppError('Invalid or inactive API key.', 401));

  req.org = org;
  req.orgId = org._id;
  req.apiKeyAuth = true;
  next();
};

module.exports = { authenticate, authenticateApiKey };
