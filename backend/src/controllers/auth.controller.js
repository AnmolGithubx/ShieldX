const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Organization = require('../models/Organization');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const logger = require('../utils/logger');

// Generate a JWT token for a user
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// Generate a secure random API key for an org
const generateApiKey = () => `sx_${crypto.randomBytes(32).toString('hex')}`;

// Slugify org name
const slugify = (name) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') +
  '-' + crypto.randomBytes(3).toString('hex');

/**
 * POST /api/auth/register
 * Creates a new organization + owner user.
 */
exports.register = async (req, res, next) => {
  try {
    const { orgName, name, email, password } = req.body;

    // Create organization first
    const org = await Organization.create({
      name: orgName,
      slug: slugify(orgName),
      apiKey: generateApiKey(),
    });

    // Create owner user
    const user = await User.create({
      orgId: org._id,
      name,
      email,
      password,
      role: 'owner',
    });

    // Audit log
    await AuditLog.log({
      orgId: org._id,
      actor: { userId: user._id, email: user.email, role: user.role, ip: req.ip },
      action: 'user.registered',
      resource: { type: 'user', id: user._id.toString() },
      requestId: req.requestId,
    });

    const token = signToken(user._id);
    logger.info(`New org registered: ${org.slug}`);

    sendSuccess(res, {
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      org: { id: org._id, name: org.name, slug: org.slug, plan: org.plan, apiKey: org.apiKey },
    }, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user with password (select: false by default)
    const user = await User.findOne({ email }).select('+password').populate('orgId');
    if (!user || !user.isActive) {
      return next(new AppError('Invalid credentials.', 401));
    }

    const org = user.orgId; // populated
    if (!org || !org.isActive) {
      return next(new AppError('Organization inactive.', 403));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return next(new AppError('Invalid credentials.', 401));

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id);

    sendSuccess(res, {
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      org: { id: org._id, name: org.name, slug: org.slug, plan: org.plan },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns the authenticated user + org context.
 */
exports.getMe = async (req, res, next) => {
  try {
    sendSuccess(res, {
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        lastLogin: req.user.lastLogin,
      },
      org: {
        id: req.org._id,
        name: req.org.name,
        slug: req.org.slug,
        plan: req.org.plan,
        apiKey: req.org.apiKey,
        settings: req.org.settings,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/invite
 * Owner/admin invites a new team member (owner/admin only).
 */
exports.inviteUser = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    const user = await User.create({
      orgId: req.orgId,
      name,
      email,
      password,
      role,
    });

    await AuditLog.log({
      orgId: req.orgId,
      actor: { userId: req.user._id, email: req.user.email, role: req.user.role, ip: req.ip },
      action: 'user.invited',
      resource: { type: 'user', id: user._id.toString() },
      changes: { after: { name, email, role } },
      requestId: req.requestId,
    });

    sendSuccess(res, {
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    }, 201);
  } catch (error) {
    next(error);
  }
};
