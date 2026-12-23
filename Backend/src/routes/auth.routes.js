const express = require('express')
const authController = require('../controllers/auth.controller')
const protect = require('../middlewares/auth.middleware')
const {
    loginLimiter,
    forgotPasswordLimiter,
} = require('../middlewares/rateLimit.middleware')


const router  = express.Router()

// Open registration is switched off; new accounts join via /api/invites
router.get('/profile', protect, authController.getProfile)
router.post('/login', loginLimiter, authController.loginUser)
router.post('/logout', authController.logoutUser)

router.post('/forgot-password', forgotPasswordLimiter, authController.forgotPassword)
router.post('/reset-password/:token', authController.resetPassword)



module.exports = router
