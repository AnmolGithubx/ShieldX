/**
 * Base class for all AI moderation strategies.
 * All strategies must implement the `moderate` method.
 *
 * Strategy Pattern: swap moderation backends without changing business logic.
 */
class BaseModerationStrategy {
  /**
   * @param {string} content - The comment text to analyze
   * @returns {Promise<ModerationResult>}
   *
   * ModerationResult: {
   *   score: number,       // 0–1 toxicity score
   *   flagged: boolean,
   *   categories: string[],
   *   strategy: string,
   *   raw: object          // raw API response for debugging
   * }
   */
  async moderate(content) {
    throw new Error('moderate() must be implemented by strategy subclass');
  }
}

module.exports = BaseModerationStrategy;
