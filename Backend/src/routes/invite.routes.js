const express = require('express');
const inviteController = require('../controllers/invite.controller');
const { inviteLimiter } = require('../middlewares/rateLimit.middleware');

const router = express.Router();

router.get('/:token', inviteLimiter, inviteController.checkInvite);
router.post('/accept', inviteLimiter, inviteController.acceptInvite);

module.exports = router;
