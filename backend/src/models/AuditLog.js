const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    actor: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      email: { type: String, default: 'system' },
      role: { type: String, default: 'system' },
      ip: { type: String, default: null },
    },
    action: {
      type: String,
      required: true,
      // e.g. 'comment.flagged', 'offender.banned', 'user.created', 'plan.upgraded'
    },
    resource: {
      type: { type: String },    // 'comment' | 'offender' | 'user' | 'org'
      id: { type: String },
    },
    changes: {
      before: { type: mongoose.Schema.Types.Mixed, default: null },
      after: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    requestId: { type: String, default: null }, // UUID trace ID
    metadata: { type: Map, of: String, default: {} },
  },
  {
    timestamps: true,
    // Audit logs are append-only — disable updates
    statics: {
      async log(entry) {
        return this.create(entry);
      },
    },
  }
);

auditLogSchema.index({ orgId: 1, createdAt: -1 });
auditLogSchema.index({ orgId: 1, action: 1 });
auditLogSchema.index({ orgId: 1, 'actor.userId': 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
