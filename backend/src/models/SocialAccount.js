const mongoose = require('mongoose');

/**
 * SocialAccount
 * Stores platform credentials and fetch configuration for an org.
 * Credentials are stored as-is — in production, encrypt at rest using a KMS.
 */
const socialAccountSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    platform: {
      type: String,
      enum: ['youtube', 'reddit', 'twitter', 'facebook', 'instagram'],
      required: true,
    },
    label: {
      type: String,
      default: '',   // e.g. "My YouTube Channel"
    },

    // Platform-specific credentials (store securely in production)
    credentials: {
      // YouTube
      apiKey: { type: String, default: null },
      channelId: { type: String, default: null },

      // Reddit
      clientId: { type: String, default: null },
      clientSecret: { type: String, default: null },
      subreddit: { type: String, default: null },

      // Twitter/X
      bearerToken: { type: String, default: null },
      twitterUsername: { type: String, default: null },

      // Facebook
      pageAccessToken: { type: String, default: null },
      pageId: { type: String, default: null },

      // Instagram (uses Facebook Graph API)
      instagramAccountId: { type: String, default: null },
      // Instagram reuses pageAccessToken from Facebook
    },

    // Fetch configuration
    fetchConfig: {
      enabled: { type: Boolean, default: true },
      intervalMinutes: { type: Number, default: 30 }, // how often to auto-fetch
      maxCommentsPerFetch: { type: Number, default: 100 },
    },

    // State tracking
    status: {
      type: String,
      enum: ['active', 'error', 'paused'],
      default: 'active',
    },
    lastFetchAt: { type: Date, default: null },
    lastFetchCount: { type: Number, default: 0 },
    lastErrorMessage: { type: String, default: null },
    totalFetched: { type: Number, default: 0 },

    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// One account per platform per org
socialAccountSchema.index({ orgId: 1, platform: 1 });

module.exports = mongoose.model('SocialAccount', socialAccountSchema);
