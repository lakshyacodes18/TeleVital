const { rateLimit } = require("express-rate-limit");

// Note: Behind a reverse proxy in production, Express "trust proxy" is configured in
// app.js via TRUST_PROXY so rate limiting sees each user's real IP rather than the proxy's IP.

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: {
        message: "Too many failed login attempts. Please wait 15 minutes and try again.",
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

module.exports = {
    loginLimiter,
    forgotPasswordLimiter,
    inviteLimiter,
};
