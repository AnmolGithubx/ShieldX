const MockStrategy = require('./MockStrategy');
const PerspectiveStrategy = require('./PerspectiveStrategy');

const STRATEGIES = {
  mock: MockStrategy,
  perspective: PerspectiveStrategy,
};

/**
 * ModerationFactory
 *
 * Returns the appropriate moderation strategy instance based on MODERATION_STRATEGY env var.
 * Defaults to mock if strategy not found.
 */
const getModerationStrategy = () => {
  const strategyName = process.env.MODERATION_STRATEGY || 'mock';
  const StrategyClass = STRATEGIES[strategyName];

  if (!StrategyClass) {
    throw new Error(`Unknown moderation strategy: '${strategyName}'. Available: ${Object.keys(STRATEGIES).join(', ')}`);
  }

  return new StrategyClass();
};

module.exports = { getModerationStrategy };
