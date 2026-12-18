const express = require('express')
const authController = require('../controllers/auth.controller')
const protect = require('../middlewares/auth.middleware')


const router  = express.Router()

// Open registration is switched off; new accounts join via /api/invites
router.get('/profile', protect, authController.getProfile)
router.post('/login', authController.loginUser)
router.post('/logout', authController.logoutUser)

router.post('/forgot-password', authController.forgotPassword)
router.post('/reset-password/:token', authController.resetPassword)



module.exports = router
