const AppError = require('../utils/AppError');

/**
 * Tenant Isolation Middleware
 *
 * Ensures that any route param :orgId matches the authenticated user's orgId.
 * Prevents cross-tenant data access even if a valid JWT is presented.
 *
 * Usage: apply to routes that expose an :orgId param.
 */
const tenantIsolation = (req, res, next) => {
  const paramOrgId = req.params.orgId;

  // Only enforce if a specific orgId is in the route params
  if (paramOrgId && req.user) {
    if (paramOrgId !== req.user.orgId.toString()) {
      return next(
        new AppError('Access denied: cross-tenant operation not permitted.', 403)
      );
    }
  }

  // Ensure all DB queries are automatically scoped
  // Attach orgId filter helper to req for convenience
  req.tenantFilter = { orgId: req.orgId };

  next();
};

module.exports = tenantIsolation;
