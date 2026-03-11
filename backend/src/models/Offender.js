const mongoose = require('mongoose');

const offenderSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    externalUserId: { type: String, required: true },
    username: { type: String, required: true },

    // Risk metrics
    risk: {
      score: { type: Number, default: 0 },        // Computed 0–100 risk score
      level: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical'],
        default: 'low',
      },
      lastCalculatedAt: { type: Date, default: null },
    },

    stats: {
      totalComments: { type: Number, default: 0 },
      flaggedComments: { type: Number, default: 0 },
      removedComments: { type: Number, default: 0 },
      avgToxicityScore: { type: Number, default: 0 },
    },

    // Moderation actions
    status: {
      type: String,
      enum: ['active', 'warned', 'banned'],
      default: 'active',
    },
    bannedAt: { type: Date, default: null },
    bannedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // Last activity window for time-decay algorithm
    lastActivityAt: { type: Date, default: Date.now },
    firstSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound unique: one offender record per external user per org
offenderSchema.index({ orgId: 1, externalUserId: 1 }, { unique: true });
offenderSchema.index({ orgId: 1, 'risk.score': -1 });
offenderSchema.index({ orgId: 1, status: 1 });

module.exports = mongoose.model('Offender', offenderSchema);
