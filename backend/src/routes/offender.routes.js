const express = require('express');
const router = express.Router();

const offenderController = require('../controllers/offender.controller');
const { authenticate } = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const tenantIsolation = require('../middleware/tenantIsolation');

router.use(authenticate, tenantIsolation);

router.get('/', offenderController.listOffenders);
router.get('/:id', offenderController.getOffender);
router.patch('/:id/ban', requireRole('moderator'), offenderController.banOffender);
router.patch('/:id/unban', requireRole('admin'), offenderController.unbanOffender);

module.exports = router;
