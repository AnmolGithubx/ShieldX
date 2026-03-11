const { runScheduledFetches } = require('./social/fetchOrchestrator');
const logger = require('../utils/logger');

let schedulerInterval = null;

/**
 * Start the background scheduler.
 * Runs every 60 seconds and triggers any social account fetches that are due.
 */
const startScheduler = () => {
  if (schedulerInterval) return; // already running

  logger.info('[Scheduler] Starting background fetch scheduler (60s tick)');

  schedulerInterval = setInterval(async () => {
    try {
      await runScheduledFetches();
    } catch (err) {
      logger.error(`[Scheduler] Tick error: ${err.message}`);
    }
  }, 60 * 1000); // every 60 seconds

  // Prevent interval from blocking process exit
  schedulerInterval.unref();
};

const stopScheduler = () => {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    logger.info('[Scheduler] Stopped');
  }
};

module.exports = { startScheduler, stopScheduler };
