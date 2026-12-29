const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const { sendEmail } = require('../services/email.service')
const { getFrontendUrl } = require('../config/env')
const { validatePassword } = require('../utils/passwordPolicy')
const { createAuditLog } = require('../services/audit.service')
const { disconnectUser } = require('../socket/socket')



const COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
};

async function loginUser(req,res){
    try {
        // Default to empty object so missing/undefined req.body doesn't throw on destructuring
        const { email, password, role, keepSignedIn } = req.body || {};

        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({
                message: "Email and password are required"
            })
        }

        // Trim whitespace and lowercase email to match invite-created accounts
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            })
        }

        const user = await userModel.findOne({
            email: normalizedEmail
        })
        if(!user){
            return res.status(401).json({
                message: "Incorrect email or password"
            })
        }
        const isPasswordValid = await bcrypt.compare(password, user.password)

        if(!isPasswordValid){
            return res.status(401).json({
                message: "Incorrect email or password"
            })
        }

        if (user.isActive === false) {
            return res.status(403).json({
                message: "This account is not active. Please contact your hospital administrator."
            })
        }

        // If the client specified a role, verify it matches the account
        if (role && user.role !== role) {
            return res.status(403).json({
                message: `This account is registered as a ${user.role}, not a ${role}. Please select the correct tab.`
            })
        }

        // keepSignedIn → 30-day persistent session; otherwise session cookie (1 day JWT)
        const tokenExpiry = keepSignedIn ? "30d" : "1d";
        const cookieMaxAge = keepSignedIn ? 30 * 24 * 60 * 60 * 1000 : undefined;

        const token  = jwt.sign({
            id: user._id,
            role: user.role,
        },process.env.JWT_SECRET,
        { expiresIn: tokenExpiry })

        res.cookie("token", token, {
            ...COOKIE_OPTIONS,
            ...(cookieMaxAge ? { maxAge: cookieMaxAge } : {}),   // no maxAge = session cookie
        })
        
        res.status(200).json({
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                hospital: user.hospital
            }
        })
    } catch (err) {
        // Log only the error name/code so credentials or DB values are never exposed in logs
        console.error("loginUser error:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
        return res.status(500).json({
            message: "Something went wrong. Please try again."
        })
    }
}

async function logoutUser(req,res){
    res.clearCookie("token", COOKIE_OPTIONS)
    res.status(200).json({
        message: "User logged out successfully"
    })
}

async function getProfile(req,res){
    const safeUser =
        req.user && typeof req.user.toObject === "function"
            ? req.user.toObject()
            : { ...req.user };
    delete safeUser.password;
    delete safeUser.passwordChangedAt;
    delete safeUser.resetPasswordToken;
    delete safeUser.resetPasswordExpire;

    res.status(200).json({
        user: safeUser
    })
}

// ─── Forgot Password ───────────────────────────────────────────────────────
async function forgotPassword(req, res) {
    const startMs = Date.now();
    // Always return the same message to prevent user enumeration
    const GENERIC_RESPONSE = {
        message: "If an account exists with this email, a password reset link has been sent."
    };

    try {
        const { email } = req.body || {};
        if (typeof email !== "string") {
            return res.status(400).json({ message: "Email is required" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail) {
            return res.status(400).json({ message: "Email is required" });
        }

        const user = await userModel.findOne({ email: normalizedEmail });

        if (user) {
            // Generate a secure random plain token
            const plainToken = crypto.randomBytes(32).toString('hex');

            // Hash before storing — never store the plain token in MongoDB
            const hashedToken = crypto
                .createHash('sha256')
                .update(plainToken)
                .digest('hex');

            user.resetPasswordToken = hashedToken;
            user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
            await user.save();

            // Email the ORIGINAL (unhashed) token as part of the reset URL
            const resetUrl = `${getFrontendUrl()}/reset-password/${plainToken}`;

            const html = `
            <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;">
                <h2 style="color:#1e3a5f;">TeleVital — Password Reset</h2>
                <p>You requested a password reset. Click the button below to set a new password.</p>
                <p style="margin:24px 0;">
                    <a href="${resetUrl}"
                       style="background:#1e3a5f;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
                        Reset Password
                    </a>
                </p>
                <p style="font-size:13px;color:#666;">This link expires in <strong>15 minutes</strong>.</p>
                <p style="font-size:13px;color:#666;">If you did not request this, you can safely ignore this email.</p>
                <hr style="margin-top:32px;border:none;border-top:1px solid #eee;"/>
                <p style="font-size:12px;color:#999;">TeleVital · Mission-critical healthcare</p>
            </div>
        `;

            // Send without blocking the HTTP response so SMTP latency never leaks whether an account exists
            sendEmail({
                to: user.email,
                subject: "TeleVital — Password Reset Link",
                html,
            }).catch((emailErr) => {
                console.error("[forgotPassword] Email send failed:", emailErr && emailErr.name ? emailErr.name : "Error", emailErr && emailErr.code ? emailErr.code : "");
            });
        }

        // Pad response to a small fixed minimum floor to mask database save timing differences
        const elapsedMs = Date.now() - startMs;
        if (elapsedMs < 150) {
            await new Promise((resolve) => setTimeout(resolve, 150 - elapsedMs));
        }

        return res.status(200).json(GENERIC_RESPONSE);
    } catch (err) {
        console.error("[forgotPassword] ERROR:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
        return res.status(200).json(GENERIC_RESPONSE);
    }
}


// ─── Reset Password ────────────────────────────────────────────────────────
const TOKEN_HEX_REGEX = /^[a-fA-F0-9]{64}$/;

async function resetPassword(req, res) {
    try {
        const { token } = req.params;
        const { password } = req.body || {};

        if (!token || typeof token !== "string") {
            return res.status(400).json({ message: "Token and new password are required." });
        }

        const passwordError = validatePassword(password);
        if (passwordError) {
            return res.status(400).json({ message: passwordError });
        }

        const trimmedToken = token.trim();
        if (!TOKEN_HEX_REGEX.test(trimmedToken)) {
            return res.status(400).json({ message: "Reset link is invalid or has expired." });
        }

        // Hash the received plain token to compare against the stored hash
        const hashedToken = crypto
            .createHash('sha256')
            .update(trimmedToken)
            .digest('hex');

        const user = await userModel.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: new Date() }, // must not be expired
        });

        if (!user || user.isActive === false) {
            return res.status(400).json({ message: "Reset link is invalid or has expired." });
        }

        const now = new Date();

        // Hash new password using bcrypt — same as registration
        user.password = await bcrypt.hash(password, 10);

        // Invalidate the token immediately and revoke older JWT sessions issued before now
        user.resetPasswordToken = null;
        user.resetPasswordExpire = null;
        user.passwordChangedAt = now;

        await user.save();

        await createAuditLog({
            user: user._id,
            targetUser: user._id,
            action: "PASSWORD_RESET_COMPLETED",
            description: "Account recovery completed",
        });

        try {
            disconnectUser(user._id);
        } catch (socketErr) {
            console.error("resetPassword disconnect failed:", socketErr && socketErr.name ? socketErr.name : "Error", socketErr && socketErr.code ? socketErr.code : "");
        }

        return res.status(200).json({ message: "Password reset successful. You can now sign in." });
    } catch (err) {
        console.error("resetPassword error:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
        return res.status(500).json({ message: "Something went wrong. Please try again." });
    }
}



module.exports = {
    loginUser,
    logoutUser,
    getProfile,
    forgotPassword,
    resetPassword,
}