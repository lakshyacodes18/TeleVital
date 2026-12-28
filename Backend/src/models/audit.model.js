const mongoose = require("mongoose");

const auditSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true
        },

        consultation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "consultation"
        },

        patient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "patient"
        },

        targetUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user"
        },

        action: {
            type: String,
            enum: [
                "PATIENT_CREATED",
                "PATIENT_VIEWED",
                "PATIENT_UPDATED",
                "PATIENT_SEARCHED",
                "CONSULTATION_CREATED",
                "CONSULTATION_ACCEPTED",
                "CONSULTATION_RELEASED",
                "CONSULTATION_COMPLETED",
                "CONSULTATION_CANCELLED",
                "FOLLOWUP_RECORDED",
                "AI_SUMMARY_GENERATED",
                "USER_DEACTIVATED",
                "USER_REACTIVATED",
                "INVITE_CREATED",
                "INVITE_REVOKED",
                "PASSWORD_RESET_LINK_CREATED",
                "PASSWORD_RESET_COMPLETED"
            ],
            required: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    {
        timestamps: true
    }
);

auditSchema.index({ createdAt: -1 });
auditSchema.index({ action: 1 });
auditSchema.index({ consultation: 1 });
auditSchema.index({ patient: 1 });
auditSchema.index({ user: 1 });
auditSchema.index({ targetUser: 1 });

const auditModel = mongoose.model("audit", auditSchema);

module.exports = auditModel;