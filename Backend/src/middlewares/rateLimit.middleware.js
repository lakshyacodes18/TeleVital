const { rateLimit } = require("express-rate-limit");

// Note: Behind a reverse proxy in production, Express "trust proxy" must be configured
// accurately (do not leave it unset or overly permissive) or all users will share one IP.

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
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
