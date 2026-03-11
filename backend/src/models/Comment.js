const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    // External reference IDs (from the client platform)
    externalId: { type: String, default: null },
    authorExternalId: { type: String, required: true },
    authorUsername: { type: String, required: true },

    content: {
      type: String,
      required: [true, 'Comment content is required'],
      maxlength: [5000, 'Comment cannot exceed 5000 characters'],
    },

    // Moderation result
    moderation: {
      score: { type: Number, default: null },          // 0–1 toxicity score
      flagged: { type: Boolean, default: false },
      categories: [{ type: String }],                  // e.g. ['TOXICITY', 'SPAM']
      strategy: { type: String, default: 'mock' },     // which AI strategy was used
      processedAt: { type: Date, default: null },
    },

    status: {
      type: String,
      enum: ['pending', 'approved', 'flagged', 'removed'],
      default: 'pending',
    },

    // Which moderator actioned this (if any)
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: { type: Date, default: null },

    // Source context
    source: {
      platform: { type: String, default: 'api' },  // e.g. 'web', 'mobile', 'api'
      url: { type: String, default: null },
      contentId: { type: String, default: null },   // post/thread the comment belongs to
    },
    metadata: { type: Map, of: String, default: {} },
  },
  { timestamps: true }
);

// Indexes for tenant-scoped queries
commentSchema.index({ orgId: 1, createdAt: -1 });
commentSchema.index({ orgId: 1, status: 1 });
commentSchema.index({ orgId: 1, authorExternalId: 1 });
commentSchema.index({ orgId: 1, 'moderation.flagged': 1 });

module.exports = mongoose.model('Comment', commentSchema);
