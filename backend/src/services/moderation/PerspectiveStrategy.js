const BaseStrategy = require('./BaseStrategy');
const logger = require('../../utils/logger');

/**
 * PerspectiveStrategy
 *
 * Uses Google's Perspective API for production toxicity scoring.
 * Requires PERSPECTIVE_API_KEY in environment.
 *
 * Docs: https://developers.perspectiveapi.com/
 */
class PerspectiveStrategy extends BaseStrategy {
  constructor() {
    super();
    this.apiKey = process.env.PERSPECTIVE_API_KEY;
    this.endpoint = `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${this.apiKey}`;
    this.requestedAttributes = [
      'TOXICITY',
      'SEVERE_TOXICITY',
      'IDENTITY_ATTACK',
      'INSULT',
      'PROFANITY',
      'THREAT',
    ];
  }

  async moderate(content) {
    const body = {
      comment: { text: content },
      languages: ['en'],
      requestedAttributes: this.requestedAttributes.reduce((acc, attr) => {
        acc[attr] = {};
        return acc;
      }, {}),
    };

    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errorText = await res.text();
      logger.error(`Perspective API error: ${errorText}`);
      throw new Error(`Perspective API request failed: ${res.status}`);
    }

    const data = await res.json();
    const scores = data.attributeScores;

    // Primary score is TOXICITY
    const score = scores.TOXICITY?.summaryScore?.value || 0;
    const threshold = 0.5;

    const categories = this.requestedAttributes.filter(
      (attr) => (scores[attr]?.summaryScore?.value || 0) >= threshold
    );

    return {
      score: parseFloat(score.toFixed(4)),
      flagged: score >= threshold,
      categories,
      strategy: 'perspective',
      raw: scores,
    };
  }
}

module.exports = PerspectiveStrategy;
