const AppError = require('../utils/AppError');

// Role hierarchy — higher index = more permissions
const ROLE_HIERARCHY = ['viewer', 'moderator', 'admin', 'owner'];

/**
 * Restrict route access to specific roles.
 * Usage: authorize('admin', 'owner')
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Role '${req.user.role}' is not permitted to perform this action.`,
          403
        )
      );
    }
    next();
  };
};

/**
 * Require minimum role level (hierarchy-based).
 * Usage: requireRole('moderator') — allows moderator, admin, owner
 */
const requireRole = (minimumRole) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    const userRoleIndex = ROLE_HIERARCHY.indexOf(req.user.role);
    const minRoleIndex = ROLE_HIERARCHY.indexOf(minimumRole);

    if (userRoleIndex < minRoleIndex) {
      return next(
        new AppError(
          `Minimum role '${minimumRole}' required. Your role: '${req.user.role}'.`,
          403
        )
      );
    }
    next();
  };
};

module.exports = { authorize, requireRole };
