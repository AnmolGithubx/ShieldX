const mongoose = require('mongoose');

// Tracks monthly usage per organization for billing enforcement
const usageLogSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    year: { type: Number, required: true },
    month: { type: Number, required: true }, // 1–12

    commentsProcessed: { type: Number, default: 0 },
    apiCalls: { type: Number, default: 0 },
    flaggedCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// One usage record per org per month
usageLogSchema.index({ orgId: 1, year: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('UsageLog', usageLogSchema);
