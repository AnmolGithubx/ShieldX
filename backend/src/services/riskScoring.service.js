/**
 * RiskScoringService
 *
 * Computes an offender's risk score using a time-decay weighted algorithm.
 *
 * Algorithm:
 * - Each flagged comment contributes a weighted toxicity score
 * - Weight decays exponentially based on how old the comment is
 * - Recent violations are penalized more heavily than old ones
 * - Score is normalized to 0–100 with a risk level label
 */

const DECAY_HALF_LIFE_DAYS = 30; // Score halves every 30 days
const MAX_SCORE = 100;

/**
 * Compute time-decay weight for a given date.
 * @param {Date} date - When the comment was created
 * @returns {number} weight between 0 and 1
 */
const computeDecayWeight = (date) => {
  const now = Date.now();
  const ageMs = now - new Date(date).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  // Exponential decay: weight = 0.5 ^ (ageDays / halfLife)
  return Math.pow(0.5, ageDays / DECAY_HALF_LIFE_DAYS);
};

/**
 * Compute risk score for an offender based on their recent flagged comments.
 * @param {Array} flaggedComments - Array of Comment documents
 * @returns {{ score: number, level: string }}
 */
const computeRiskScore = (flaggedComments) => {
  if (!flaggedComments.length) {
    return { score: 0, level: 'low' };
  }

  // Weighted sum of toxicity scores
  const weightedSum = flaggedComments.reduce((sum, comment) => {
    const toxicity = comment.moderation?.score || 0;
    const weight = computeDecayWeight(comment.createdAt);
    return sum + toxicity * weight;
  }, 0);

  // Normalize: each "perfect" comment adds weight 1.0 * 1.0 at max
  // We scale so that 3+ recent high-toxicity comments → ~100
  const rawScore = (weightedSum / 3) * MAX_SCORE;
  const score = Math.min(Math.round(rawScore), MAX_SCORE);

  const level = getRiskLevel(score);
  return { score, level };
};

/**
 * Map numeric score to risk level label.
 */
const getRiskLevel = (score) => {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
};

module.exports = { computeRiskScore, getRiskLevel };
