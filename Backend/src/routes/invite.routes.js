const express = require('express');
const inviteController = require('../controllers/invite.controller');

const router = express.Router();

router.get('/:token', inviteController.checkInvite);
router.post('/accept', inviteController.acceptInvite);

module.exports = router;
