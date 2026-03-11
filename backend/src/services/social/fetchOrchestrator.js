const SocialAccount = require('../../models/SocialAccount');
const FetchJob = require('../../models/FetchJob');
const Comment = require('../../models/Comment');
const { getModerationStrategy } = require('../moderation/ModerationFactory');
const { upsertOffender } = require('../offender.service');
const { incrementUsage } = require('../usage.service');
const logger = require('../../utils/logger');

const YouTubeFetcher = require('./YouTubeFetcher');
const RedditFetcher = require('./RedditFetcher');
const TwitterFetcher = require('./TwitterFetcher');
const FacebookFetcher = require('./FacebookFetcher');
const InstagramFetcher = require('./InstagramFetcher');

const FETCHERS = {
  youtube: YouTubeFetcher,
  reddit: RedditFetcher,
  twitter: TwitterFetcher,
  facebook: FacebookFetcher,
  instagram: InstagramFetcher,
};

/**
 * Run a fetch job for a specific SocialAccount.
 * Fetches comments → moderates each → saves → updates offender records.
 *
 * @param {ObjectId|string} socialAccountId
 * @param {string} trigger - 'manual' | 'scheduled'
 * @returns {FetchJob}
 */
const runFetchJob = async (socialAccountId, trigger = 'manual') => {
  const account = await SocialAccount.findById(socialAccountId);
  if (!account) throw new Error('Social account not found');
  if (!account.fetchConfig.enabled) throw new Error('Fetching is paused for this account');

  const job = await FetchJob.create({
    orgId: account.orgId,
    socialAccountId: account._id,
    platform: account.platform,
    trigger,
    status: 'running',
    startedAt: new Date(),
  });

  const startTime = Date.now();

  try {
    // 1. Instantiate the correct fetcher
    const FetcherClass = FETCHERS[account.platform];
    if (!FetcherClass) throw new Error(`No fetcher for platform: ${account.platform}`);
    const fetcher = new FetcherClass(account.credentials);

    // 2. Fetch raw comments from the platform
    const rawComments = await fetcher.fetch(account.fetchConfig.maxCommentsPerFetch);
    logger.info(`[Social] ${account.platform} fetched ${rawComments.length} comments for org ${account.orgId}`);

    if (!rawComments.length) {
      await finalizeJob(job, account, { fetched: 0, flagged: 0, duration: Date.now() - startTime });
      return job;
    }

    // 3. Deduplicate — skip comments already in DB
    const externalIds = rawComments.map(c => c.externalId).filter(Boolean);
    const existingIds = new Set(
      (await Comment.find({ orgId: account.orgId, externalId: { $in: externalIds } }).select('externalId').lean())
        .map(c => c.externalId)
    );
    const newComments = rawComments.filter(c => !c.externalId || !existingIds.has(c.externalId));
    logger.info(`[Social] ${newComments.length} new (${rawComments.length - newComments.length} dupes skipped)`);

    // 4. Moderate and save each new comment
    const strategy = getModerationStrategy();
    const org = { settings: { toxicityThreshold: 0.7 } }; // fallback, ideally populate from account.orgId

    let flaggedCount = 0;
    for (const raw of newComments) {
      try {
        const result = await strategy.moderate(raw.content);
        const status = result.score >= (org.settings.toxicityThreshold || 0.7) ? 'flagged' : 'approved';

        const comment = await Comment.create({
          orgId: account.orgId,
          externalId: raw.externalId || null,
          authorExternalId: raw.authorExternalId,
          authorUsername: raw.authorUsername,
          content: raw.content,
          moderation: {
            score: result.score,
            flagged: result.flagged,
            categories: result.categories,
            strategy: result.strategy,
            processedAt: new Date(),
          },
          status,
          source: raw.source || {},
        });

        if (result.flagged) {
          flaggedCount++;
          upsertOffender(comment, account.orgId).catch(err =>
            logger.error(`[Offender upsert] ${err.message}`)
          );
        }
      } catch (moderationErr) {
        logger.error(`[Social] Moderation failed for comment: ${moderationErr.message}`);
      }
    }

    // 5. Track usage
    await incrementUsage(account.orgId, {
      comments: newComments.length,
      apiCalls: 1,
      flagged: flaggedCount,
    });

    await finalizeJob(job, account, {
      fetched: newComments.length,
      flagged: flaggedCount,
      duration: Date.now() - startTime,
    });

    return job;
  } catch (error) {
    // Mark job as failed, update account status
    job.status = 'failed';
    job.errorMessage = error.message;
    job.completedAt = new Date();
    job.durationMs = Date.now() - startTime;
    await job.save();

    account.status = 'error';
    account.lastErrorMessage = error.message;
    await account.save();

    logger.error(`[Social] Fetch job failed for ${account.platform}: ${error.message}`);
    throw error;
  }
};

const finalizeJob = async (job, account, { fetched, flagged, duration }) => {
  job.status = 'completed';
  job.commentsFetched = fetched;
  job.commentsFlagged = flagged;
  job.completedAt = new Date();
  job.durationMs = duration;
  await job.save();

  account.lastFetchAt = new Date();
  account.lastFetchCount = fetched;
  account.totalFetched += fetched;
  account.status = 'active';
  account.lastErrorMessage = null;
  await account.save();
};

/**
 * Run scheduled fetches for all active accounts whose interval has elapsed.
 * Called by the scheduler every minute.
 */
const runScheduledFetches = async () => {
  const now = new Date();

  const accounts = await SocialAccount.find({
    status: { $ne: 'paused' },
    'fetchConfig.enabled': true,
  });

  for (const account of accounts) {
    const intervalMs = (account.fetchConfig.intervalMinutes || 30) * 60 * 1000;
    const lastFetch = account.lastFetchAt ? new Date(account.lastFetchAt).getTime() : 0;
    const nextFetch = lastFetch + intervalMs;

    if (now.getTime() >= nextFetch) {
      logger.info(`[Scheduler] Triggering fetch for ${account.platform} account ${account._id}`);
      runFetchJob(account._id, 'scheduled').catch(err =>
        logger.error(`[Scheduler] Fetch failed for ${account._id}: ${err.message}`)
      );
    }
  }
};

module.exports = { runFetchJob, runScheduledFetches };
