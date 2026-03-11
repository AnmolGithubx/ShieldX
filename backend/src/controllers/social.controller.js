const SocialAccount = require('../models/SocialAccount');
const FetchJob = require('../models/FetchJob');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const { runFetchJob } = require('../services/social/fetchOrchestrator');

/**
 * GET /api/social
 * List all connected social accounts for the org.
 */
exports.listAccounts = async (req, res, next) => {
  try {
    const accounts = await SocialAccount.find({ orgId: req.orgId })
      .populate('addedBy', 'name email')
      .lean();

    // Strip sensitive credentials from response
    const safe = accounts.map(stripCredentials);
    sendSuccess(res, { accounts: safe });
  } catch (err) { next(err); }
};

/**
 * POST /api/social
 * Connect a new social account.
 */
exports.createAccount = async (req, res, next) => {
  try {
    const { platform, label, credentials, fetchConfig } = req.body;

    // Only one account per platform per org
    const existing = await SocialAccount.findOne({ orgId: req.orgId, platform });
    if (existing) {
      return next(new AppError(`A ${platform} account is already connected. Remove it first to reconnect.`, 409));
    }

    const account = await SocialAccount.create({
      orgId: req.orgId,
      platform,
      label: label || platform,
      credentials,
      fetchConfig: fetchConfig || {},
      addedBy: req.user._id,
    });

    sendSuccess(res, { account: stripCredentials(account.toObject()) }, 201);
  } catch (err) { next(err); }
};

/**
 * PATCH /api/social/:id
 * Update credentials or fetch config.
 */
exports.updateAccount = async (req, res, next) => {
  try {
    const account = await SocialAccount.findOne({ _id: req.params.id, orgId: req.orgId });
    if (!account) return next(new AppError('Social account not found.', 404));

    const { label, credentials, fetchConfig, status } = req.body;
    if (label !== undefined) account.label = label;
    if (credentials) account.credentials = { ...account.credentials, ...credentials };
    if (fetchConfig) account.fetchConfig = { ...account.fetchConfig, ...fetchConfig };
    if (status && ['active', 'paused'].includes(status)) account.status = status;

    await account.save();
    sendSuccess(res, { account: stripCredentials(account.toObject()) });
  } catch (err) { next(err); }
};

/**
 * DELETE /api/social/:id
 * Disconnect a social account.
 */
exports.deleteAccount = async (req, res, next) => {
  try {
    const account = await SocialAccount.findOneAndDelete({ _id: req.params.id, orgId: req.orgId });
    if (!account) return next(new AppError('Social account not found.', 404));
    sendSuccess(res, { message: `${account.platform} account disconnected.` });
  } catch (err) { next(err); }
};

/**
 * POST /api/social/:id/fetch
 * Manually trigger a fetch for this account.
 */
exports.triggerFetch = async (req, res, next) => {
  try {
    const account = await SocialAccount.findOne({ _id: req.params.id, orgId: req.orgId });
    if (!account) return next(new AppError('Social account not found.', 404));

    // Run in background — respond immediately
    const job = await FetchJob.create({
      orgId: req.orgId,
      socialAccountId: account._id,
      platform: account.platform,
      trigger: 'manual',
      status: 'running',
      startedAt: new Date(),
    });

    // Kick off async (don't await)
    runFetchJob(account._id, 'manual').catch(err => {
      console.error('[Manual fetch error]', err.message);
    });

    sendSuccess(res, { jobId: job._id, message: 'Fetch started. Check job status for results.' });
  } catch (err) { next(err); }
};

/**
 * GET /api/social/:id/jobs
 * Fetch job history for an account.
 */
exports.getJobHistory = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [jobs, total] = await Promise.all([
      FetchJob.find({ socialAccountId: req.params.id, orgId: req.orgId })
        .sort({ startedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      FetchJob.countDocuments({ socialAccountId: req.params.id, orgId: req.orgId }),
    ]);

    sendSuccess(res, { jobs }, 200, {
      total, page: parseInt(page), limit: parseInt(limit),
      pages: Math.ceil(total / parseInt(limit)),
    });
  } catch (err) { next(err); }
};

/**
 * GET /api/social/jobs
 * All recent fetch jobs for the org.
 */
exports.getAllJobs = async (req, res, next) => {
  try {
    const jobs = await FetchJob.find({ orgId: req.orgId })
      .sort({ startedAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(res, { jobs });
  } catch (err) { next(err); }
};

// Remove sensitive credential fields before sending to client
const stripCredentials = (account) => {
  if (!account.credentials) return account;
  const masked = {};
  for (const [key, val] of Object.entries(account.credentials)) {
    if (val) {
      // Show only first 6 chars + asterisks
      masked[key] = val.length > 6
        ? val.slice(0, 6) + '••••••'
        : '••••••';
    } else {
      masked[key] = null;
    }
  }
  return { ...account, credentials: masked };
};
