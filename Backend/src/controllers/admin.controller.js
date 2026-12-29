const crypto = require("crypto");
const mongoose = require("mongoose");
const userModel = require("../models/user.model");
const inviteModel = require("../models/invite.model");
const consultationModel = require("../models/consultation.model");
const { createAuditLog } = require("../services/audit.service");
const { disconnectUser } = require("../socket/socket");
const { getFrontendUrl } = require("../config/env");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_LINK_TTL_MS = 15 * 60 * 1000;

function formatAdminUser(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        hospital: user.hospital,
        phone: user.phone,
        isActive: user.isActive !== false,
        createdAt: user.createdAt,
    };
}

function deriveInviteStatus(invite, now) {
    if (invite.usedAt) return "used";
    if (invite.revokedAt) return "revoked";
    if (invite.expiresAt <= now) return "expired";
    return "pending";
}

function handleAdminError(res, context, err) {
    console.error(`${context} error:`, err && err.name ? err.name : "Error", err && err.code ? err.code : "");
    return res.status(500).json({
        message: "Something went wrong. Please try again.",
    });
}

async function listUsers(req, res) {
    try {
        const users = await userModel
            .find({})
            .select("name email role hospital phone isActive createdAt")
            .sort({ createdAt: -1 })
            .limit(500)
            .lean();

        return res.status(200).json({
            users: users.map(formatAdminUser),
        });
    } catch (err) {
        return handleAdminError(res, "admin.listUsers", err);
    }
}

async function updateUserStatus(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid id" });
        }

        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return res
                .status(400)
                .json({ message: "isActive must be true or false." });
        }

        if (id === String(req.user._id)) {
            return res
                .status(403)
                .json({ message: "You can't change your own account." });
        }

        const target = await userModel.findById(id).select("role isActive").lean();
        if (!target) {
            return res.status(404).json({ message: "User not found" });
        }

        if (target.role === "admin") {
            return res.status(403).json({
                message: "Administrator accounts can't be changed here.",
            });
        }

        if (isActive === false && target.role === "doctor") {
            const hasAcceptedCases = await consultationModel.exists({
                doctor: target._id,
                status: "Accepted",
                isActive: true,
            });
            if (hasAcceptedCases) {
                return res.status(409).json({
                    message:
                        "This doctor has accepted cases that are not finished. They must be completed first.",
                });
            }
        }

        const updateFields = { $set: { isActive } };

        // Guard role filter directly on the atomic update as defense in depth
        let updatedUser = await userModel
            .findOneAndUpdate(
                { _id: id, role: { $ne: "admin" } },
                updateFields,
                { returnDocument: "after" }
            )
            .select("name email role hospital phone isActive createdAt")
            .lean();

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }

        if (isActive === false && target.role === "doctor") {
            const acceptedAfterDeactivate = await consultationModel.exists({
                doctor: target._id,
                status: "Accepted",
                isActive: true,
            });
            if (acceptedAfterDeactivate) {
                await userModel.findOneAndUpdate(
                    { _id: id, role: { $ne: "admin" } },
                    { $set: { isActive: target.isActive !== false } }
                );
                return res.status(409).json({
                    message:
                        "This doctor has accepted cases that are not finished. They must be completed first.",
                });
            }
        }

        if (!isActive) {
            updatedUser = await userModel
                .findOneAndUpdate(
                    { _id: id, role: { $ne: "admin" } },
                    {
                        $set: {
                            resetPasswordToken: null,
                            resetPasswordExpire: null,
                        },
                    },
                    { returnDocument: "after" }
                )
                .select("name email role hospital phone isActive createdAt")
                .lean();

            try {
                disconnectUser(id);
            } catch (socketErr) {
                console.error(
                    "admin.updateUserStatus disconnect failed:",
                    socketErr && socketErr.name ? socketErr.name : "Error",
                    socketErr && socketErr.code ? socketErr.code : ""
                );
            }
        }

        await createAuditLog({
            user: req.user._id,
            targetUser: updatedUser._id,
            action: isActive ? "USER_REACTIVATED" : "USER_DEACTIVATED",
            description: isActive
                ? "Staff account reactivated by administrator"
                : "Staff account deactivated by administrator",
        });

        return res.status(200).json({
            user: formatAdminUser(updatedUser),
        });
    } catch (err) {
        return handleAdminError(res, "admin.updateUserStatus", err);
    }
}

async function createResetLink(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid id" });
        }

        if (id === String(req.user._id)) {
            return res
                .status(403)
                .json({ message: "You can't change your own account." });
        }

        const target = await userModel.findById(id).select("role isActive").lean();
        if (!target) {
            return res.status(404).json({ message: "User not found" });
        }

        if (target.role === "admin") {
            return res.status(403).json({
                message: "Administrator accounts can't be changed here.",
            });
        }

        if (target.isActive === false) {
            return res.status(409).json({
                message: "This account is not active.",
            });
        }

        // Copy forgotPassword's token generation: 32 random bytes, SHA-256 hash stored, 15-min expiry
        const plainToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto
            .createHash("sha256")
            .update(plainToken)
            .digest("hex");
        const expiresAt = new Date(Date.now() + RESET_LINK_TTL_MS);

        const updated = await userModel.findOneAndUpdate(
            {
                _id: id,
                role: { $in: ["paramedic", "doctor"] },
                isActive: { $ne: false },
            },
            {
                $set: {
                    resetPasswordToken: hashedToken,
                    resetPasswordExpire: expiresAt,
                },
            },
            { returnDocument: "after" }
        );

        if (!updated) {
            return res.status(409).json({
                message: "This account is not active.",
            });
        }

        await createAuditLog({
            user: req.user._id,
            targetUser: updated._id,
            action: "PASSWORD_RESET_LINK_CREATED",
            description: "Account recovery link issued by administrator",
        });

        return res.status(201).json({
            resetUrl: `${getFrontendUrl()}/reset-password/${plainToken}`,
            expiresAt,
        });
    } catch (err) {
        return handleAdminError(res, "admin.createResetLink", err);
    }
}

async function listInvites(req, res) {
    try {
        const now = new Date();
        const docs = await inviteModel
            .find({})
            .select("email role hospital expiresAt usedAt revokedAt createdAt")
            .sort({ createdAt: -1 })
            .limit(200)
            .lean();

        const invites = docs.map((invite) => ({
            id: invite._id,
            email: invite.email,
            role: invite.role,
            hospital: invite.hospital,
            expiresAt: invite.expiresAt,
            usedAt: invite.usedAt || null,
            revokedAt: invite.revokedAt || null,
            createdAt: invite.createdAt,
            status: deriveInviteStatus(invite, now),
        }));

        return res.status(200).json({ invites });
    } catch (err) {
        return handleAdminError(res, "admin.listInvites", err);
    }
}

async function createInvite(req, res) {
    try {
        const { email, role, hospital } = req.body || {};

        if (typeof email !== "string") {
            return res
                .status(400)
                .json({ message: "Enter a valid email address." });
        }
        const normalizedEmail = email.trim().toLowerCase();
        if (
            !normalizedEmail ||
            normalizedEmail.length > 254 ||
            !EMAIL_REGEX.test(normalizedEmail)
        ) {
            return res
                .status(400)
                .json({ message: "Enter a valid email address." });
        }

        if (role !== "paramedic" && role !== "doctor") {
            return res.status(400).json({
                message: "Role must be Health worker or Specialist doctor.",
            });
        }

        if (typeof hospital !== "string") {
            return res.status(400).json({
                message: "Hospital name must be 2 to 120 characters.",
            });
        }
        const trimmedHospital = hospital.trim();
        if (trimmedHospital.length < 2 || trimmedHospital.length > 120) {
            return res.status(400).json({
                message: "Hospital name must be 2 to 120 characters.",
            });
        }

        const existingUser = await userModel.exists({ email: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists.",
            });
        }

        const now = new Date();
        // Revoke any active pending invitations for this email before issuing a replacement
        await inviteModel.updateMany(
            {
                email: normalizedEmail,
                usedAt: null,
                revokedAt: null,
                expiresAt: { $gt: now },
            },
            {
                $set: { revokedAt: now },
            }
        );

        const plainToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto
            .createHash("sha256")
            .update(plainToken)
            .digest("hex");
        const expiresAt = new Date(now.getTime() + SEVEN_DAYS_MS);

        const invite = await inviteModel.create({
            email: normalizedEmail,
            role,
            hospital: trimmedHospital,
            tokenHash,
            expiresAt,
            createdBy: req.user._id,
        });

        await createAuditLog({
            user: req.user._id,
            action: "INVITE_CREATED",
            description: `Staff invitation created for role ${invite.role}`,
        });

        return res.status(201).json({
            invite: {
                id: invite._id,
                email: invite.email,
                role: invite.role,
                hospital: invite.hospital,
                expiresAt: invite.expiresAt,
            },
            inviteUrl: `${getFrontendUrl()}/join?token=${plainToken}`,
        });
    } catch (err) {
        return handleAdminError(res, "admin.createInvite", err);
    }
}

async function revokeInvite(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: "Invalid id" });
        }

        const invite = await inviteModel.findOneAndUpdate(
            {
                _id: id,
                usedAt: null,
                revokedAt: null,
            },
            {
                $set: { revokedAt: new Date() },
            },
            { returnDocument: "after" }
        );

        if (!invite) {
            return res.status(404).json({
                message: "Invitation not found, or it can no longer be revoked.",
            });
        }

        await createAuditLog({
            user: req.user._id,
            action: "INVITE_REVOKED",
            description: `Staff invitation revoked for role ${invite.role}`,
        });

        return res.status(200).json({
            message: "Invitation revoked.",
        });
    } catch (err) {
        return handleAdminError(res, "admin.revokeInvite", err);
    }
}

module.exports = {
    listUsers,
    updateUserStatus,
    createResetLink,
    listInvites,
    createInvite,
    revokeInvite,
};
