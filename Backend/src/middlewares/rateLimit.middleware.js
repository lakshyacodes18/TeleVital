const { rateLimit } = require("express-rate-limit");

// Note: Behind a reverse proxy in production, Express "trust proxy" is configured in
// app.js via TRUST_PROXY so rate limiting sees each user's real IP rather than the proxy's IP.

const LOGIN_WINDOW_MINUTES = 15;

const loginLimiter = rateLimit({
    windowMs: LOGIN_WINDOW_MINUTES * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: `Too many failed login attempts. Please wait ${LOGIN_WINDOW_MINUTES} minutes and try again.`,
    },
});

const forgotPasswordLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: "Too many requests. Please try again later.",
    },
});

const resetPasswordLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: "Too many requests. Please try again later.",
    },
});

const inviteLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: "Too many requests. Please try again later.",
    },
});

const searchLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    keyGenerator: (req) => String(req.user._id),
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: "Too many searches. Please wait a moment and try again.",
    },
});

const adminLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    keyGenerator: (req) => String(req.user._id),
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: "Too many requests. Please wait a moment and try again.",
    },
});

module.exports = {
    loginLimiter,
    forgotPasswordLimiter,
    resetPasswordLimiter,
    inviteLimiter,
    searchLimiter,
    adminLimiter,
};
