const express = require('express');
const router = express.Router();

const analyticsController = require('../controllers/analytics.controller');
const { authenticate } = require('../middleware/authenticate');
const tenantIsolation = require('../middleware/tenantIsolation');

// Health check is public
router.get('/health', analyticsController.healthCheck);

// Dashboard and metrics require auth
router.use(authenticate, tenantIsolation);
router.get('/dashboard', analyticsController.getDashboard);
router.get('/metrics', analyticsController.getMetrics);

module.exports = router;
