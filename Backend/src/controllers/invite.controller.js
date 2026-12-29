const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const inviteModel = require('../models/invite.model');
const userModel = require('../models/user.model');
const { validatePassword } = require('../utils/passwordPolicy');

const INVALID_INVITE_MESSAGE = "This invitation link isn't valid anymore.";
const TOKEN_HEX_REGEX = /^[a-fA-F0-9]{64}$/;

function hashToken(token) {
    return crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
}

async function checkInvite(req, res) {
    try {
        const { token } = req.params;

        if (typeof token !== 'string' || !TOKEN_HEX_REGEX.test(token.trim())) {
            return res.status(404).json({
                message: INVALID_INVITE_MESSAGE,
            });
        }

        const tokenHash = hashToken(token.trim());

        const invite = await inviteModel.findOne({
            tokenHash,
            usedAt: null,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        });

        // Unknown, expired, and already-used tokens all return the exact same 404 message
        if (!invite) {
            return res.status(404).json({
                message: INVALID_INVITE_MESSAGE,
            });
        }

        return res.status(200).json({
            invite: {
                email: invite.email,
                role: invite.role,
                hospital: invite.hospital,
            },
        });
    } catch (err) {
        console.error('checkInvite error:', err && err.name ? err.name : 'Error', err && err.code ? err.code : '');
        return res.status(500).json({
            message: 'Something went wrong. Please try again.',
        });
    }
}

async function acceptInvite(req, res) {
    try {
        const { token, name, phone, password } = req.body || {};

        if (
            typeof token !== 'string' ||
            typeof name !== 'string' ||
            typeof phone !== 'string'
        ) {
            return res.status(400).json({
                message: 'Token, name, phone, and password are required.',
            });
        }

        const trimmedToken = token.trim();
        const trimmedName = name.trim();
        const trimmedPhone = phone.trim();

        if (!trimmedToken || !trimmedName || !trimmedPhone) {
            return res.status(400).json({
                message: 'Token, name, phone, and password are required.',
            });
        }

        const passwordError = validatePassword(password);
        if (passwordError) {
            return res.status(400).json({
                message: passwordError,
            });
        }

        if (!TOKEN_HEX_REGEX.test(trimmedToken)) {
            return res.status(404).json({
                message: INVALID_INVITE_MESSAGE,
            });
        }

        const tokenHash = hashToken(trimmedToken);
        const now = new Date();

        // Atomically mark usedAt so two concurrent requests cannot claim the same invite
        const invite = await inviteModel.findOneAndUpdate(
            {
                tokenHash,
                usedAt: null,
                revokedAt: null,
                expiresAt: { $gt: now },
            },
            {
                $set: { usedAt: now },
            },
            {
                returnDocument: 'after',
            }
        );

        if (!invite) {
            return res.status(404).json({
                message: INVALID_INVITE_MESSAGE,
            });
        }

        try {
            // Hash password identically to userRegister (bcryptjs with 10 salt rounds)
            const hashedPassword = await bcrypt.hash(password, 10);

            // Trust email, role, and hospital only from the stored invite, never from req.body
            await userModel.create({
                name: trimmedName,
                email: invite.email,
                password: hashedPassword,
                role: invite.role,
                phone: trimmedPhone,
                hospital: invite.hospital,
            });
        } catch (createErr) {
            // Roll back usedAt if user creation fails so a valid invite is not burned on error
            await inviteModel.updateOne(
                { _id: invite._id },
                { $set: { usedAt: null } }
            );

            if (createErr && createErr.code === 11000) {
                if (createErr.keyPattern && createErr.keyPattern.email) {
                    return res.status(409).json({
                        message: 'An account with this email already exists.',
                    });
                }

                return res.status(409).json({
                    message: 'An account with these details already exists.',
                });
            }

            throw createErr;
        }

        return res.status(201).json({
            message: 'Account created. You can log in now.',
        });
    } catch (err) {
        console.error('acceptInvite error:', err && err.name ? err.name : 'Error', err && err.code ? err.code : '');
        return res.status(500).json({
            message: 'Something went wrong. Please try again.',
        });
    }
}

module.exports = {
    checkInvite,
    acceptInvite,
};
