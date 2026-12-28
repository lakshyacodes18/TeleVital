const express = require('express')
const consultationController = require('../controllers/consultation.controller')
const protect = require('../middlewares/auth.middleware')
const authorizeRoles = require("../middlewares/role.middleware");


const router = express.Router()

router.post('/',protect,authorizeRoles("paramedic"), consultationController.createConsultation)
router.get('/waiting',protect, authorizeRoles("doctor"),consultationController.getWaitingConsultations)
router.get('/my',protect,authorizeRoles("doctor"),consultationController.getMyActiveConsultations)
router.get('/completed',protect,authorizeRoles("doctor"),consultationController.getMyCompletedConsultations)
router.get('/my-created',protect,authorizeRoles("paramedic"),consultationController.getMyCreatedConsultations)
// Declare literal /follow-ups before /:id routes so Express does not match "follow-ups" as a referral id
router.get('/follow-ups',protect,authorizeRoles("paramedic"),consultationController.getFollowUps)

router.patch('/:id/accept',protect,authorizeRoles("doctor"),consultationController.acceptConsultation)
router.patch('/:id/release',protect,authorizeRoles("doctor"),consultationController.releaseConsultation)
router.patch('/:id/cancel',protect,authorizeRoles("paramedic"),consultationController.cancelConsultation)
router.patch('/:id/follow-up',protect,authorizeRoles("paramedic"),consultationController.recordFollowUp)
router.get('/:id',protect, authorizeRoles("doctor","paramedic"),consultationController.getConsultationById)
router.patch('/:id/complete',protect,authorizeRoles("doctor"),consultationController.completeConsultation)

module.exports = router