const mongoose = require('mongoose');

/**
 * FetchJob
 * Immutable log of every social media fetch attempt.
 * Used for debugging, auditing, and UI "last fetch" display.
 */
const fetchJobSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    socialAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SocialAccount',
      required: true,
    },
    platform: { type: String, required: true },
    trigger: {
      type: String,
      enum: ['manual', 'scheduled'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['running', 'completed', 'failed'],
      default: 'running',
    },
    commentsFetched: { type: Number, default: 0 },
    commentsFlagged: { type: Number, default: 0 },
    errorMessage: { type: String, default: null },
    durationMs: { type: Number, default: null },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: false }
);

fetchJobSchema.index({ orgId: 1, startedAt: -1 });
fetchJobSchema.index({ socialAccountId: 1, startedAt: -1 });

module.exports = mongoose.model('FetchJob', fetchJobSchema);
