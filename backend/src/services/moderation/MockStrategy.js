const BaseStrategy = require('./BaseStrategy');

/**
 * MockModerationStrategy
 *
 * Simulates AI toxicity scoring using heuristic keyword matching.
 * Used when MODERATION_STRATEGY=mock (default in dev/test environments).
 * Replace with real strategy in production.
 */

const TOXIC_KEYWORDS = [
  'hate', 'kill', 'die', 'idiot', 'stupid', 'trash', 'spam',
  'racist', 'nazi', 'slur', 'threat', 'attack', 'abuse',
];

const CATEGORIES = {
  TOXICITY: ['hate', 'idiot', 'stupid', 'kill', 'die', 'attack', 'abuse'],
  SPAM: ['spam', 'buy now', 'click here', 'free money'],
  THREAT: ['kill', 'attack', 'threat'],
  IDENTITY_ATTACK: ['racist', 'nazi', 'slur'],
};

class MockModerationStrategy extends BaseStrategy {
  async moderate(content) {
    const lower = content.toLowerCase();

    // Score: fraction of toxic keywords found + weighting
    const matchedKeywords = TOXIC_KEYWORDS.filter((kw) => lower.includes(kw));
    const rawScore = Math.min(matchedKeywords.length / 3, 1);

    // Add small random variance to simulate real API behaviour
    const variance = (Math.random() - 0.5) * 0.1;
    const score = Math.max(0, Math.min(1, rawScore + variance));

    // Determine triggered categories
    const categories = Object.entries(CATEGORIES)
      .filter(([, keywords]) => keywords.some((kw) => lower.includes(kw)))
      .map(([cat]) => cat);

    const flagged = score >= 0.5;

    return {
      score: parseFloat(score.toFixed(4)),
      flagged,
      categories,
      strategy: 'mock',
      raw: { matchedKeywords, rawScore },
    };
  }
}

module.exports = MockModerationStrategy;
