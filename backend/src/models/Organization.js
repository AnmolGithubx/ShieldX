const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    // Subscription tier
    plan: {
      type: String,
      enum: ['free', 'pro', 'enterprise'],
      default: 'free',
    },
    // Usage limits per tier (comments/month)
    planLimits: {
      commentsPerMonth: { type: Number, default: 1000 },
    },
    // Billing info (Stripe-ready)
    billing: {
      stripeCustomerId: { type: String, default: null },
      stripeSubscriptionId: { type: String, default: null },
      currentPeriodEnd: { type: Date, default: null },
    },
    // API key for server-to-server ingestion
    apiKey: {
      type: String,
      sparse: true,
    },
    settings: {
      toxicityThreshold: { type: Number, default: 0.7 },  // 0–1 score to auto-flag
      autoban: { type: Boolean, default: false },
      notifyEmail: { type: String, default: null },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Indexes
organizationSchema.index({ slug: 1 });
organizationSchema.index({ apiKey: 1 });

module.exports = mongoose.model('Organization', organizationSchema);
