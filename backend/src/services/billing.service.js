/**
 * BillingService
 *
 * Abstraction layer for billing operations.
 * Currently a stub — wire up Stripe SDK by replacing these methods.
 *
 * To integrate Stripe:
 * 1. npm install stripe
 * 2. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in .env
 * 3. Replace stub methods with actual Stripe API calls
 */

const Organization = require('../models/Organization');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

const PLAN_PRICES = {
  pro: { priceId: 'price_pro_monthly', amount: 4900, currency: 'usd' },         // $49/mo
  enterprise: { priceId: 'price_enterprise_monthly', amount: 19900, currency: 'usd' }, // $199/mo
};

/**
 * Create a Stripe customer for an org.
 * Stub — replace with: stripe.customers.create(...)
 */
const createCustomer = async (org) => {
  logger.info(`[Billing] createCustomer stub called for org: ${org._id}`);
  // const customer = await stripe.customers.create({ email: ..., metadata: { orgId } });
  return { id: `cus_stub_${org._id}` };
};

/**
 * Create a subscription for a plan upgrade.
 * Stub — replace with: stripe.subscriptions.create(...)
 */
const createSubscription = async (orgId, plan) => {
  logger.info(`[Billing] createSubscription stub: org=${orgId}, plan=${plan}`);
  // const subscription = await stripe.subscriptions.create({...});
  return { id: `sub_stub_${Date.now()}`, status: 'active' };
};

/**
 * Cancel a subscription.
 * Stub — replace with: stripe.subscriptions.del(subscriptionId)
 */
const cancelSubscription = async (orgId) => {
  logger.info(`[Billing] cancelSubscription stub: org=${orgId}`);
  return { cancelled: true };
};

/**
 * Upgrade org plan — updates org record and logs.
 */
const upgradePlan = async (orgId, newPlan, actorId, requestId) => {
  if (!PLAN_PRICES[newPlan] && newPlan !== 'free') {
    throw new Error(`Unknown plan: ${newPlan}`);
  }

  const org = await Organization.findById(orgId);
  const previousPlan = org.plan;

  // Wire billing provider here (create or update subscription)
  if (newPlan !== 'free') {
    const sub = await createSubscription(orgId, newPlan);
    org.billing.stripeSubscriptionId = sub.id;
  } else {
    await cancelSubscription(orgId);
    org.billing.stripeSubscriptionId = null;
  }

  org.plan = newPlan;
  await org.save();

  await AuditLog.log({
    orgId,
    actor: { userId: actorId, role: 'owner' },
    action: 'plan.changed',
    resource: { type: 'org', id: orgId.toString() },
    changes: { before: { plan: previousPlan }, after: { plan: newPlan } },
    requestId,
  });

  return org;
};

module.exports = { createCustomer, createSubscription, cancelSubscription, upgradePlan, PLAN_PRICES };
