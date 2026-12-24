const mongoose = require("mongoose");

const patientSchema = new mongoose.Schema(
{
    name: {
        type: String,
        required: true
    },

    age: {
        type: Number,
        required: true
    },

    gender: {
        type: String,
        enum: ["Male", "Female", "Other"],
        required: true
    },

    phone: {
        type: String,
        required: true
    },

    address: {
        type: String,
        required: true
    },

    bloodGroup: {
        type: String
    },

    medicalHistory: {
        type: String
    },

    abhaNumber: {
        type: String,
        trim: true
    },

    consentGiven: {
        type: Boolean,
        required: true
    },

    consentBasis: {
        type: String,
        enum: ["patient", "family", "emergency"],
        required: true
    },

    consentRecordedAt: {
        type: Date
    },

    consentRecordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user"
    },

    hospital: {
        type: String,
        required: true,
        trim: true
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true
    }
},
{
    timestamps: true
});

patientSchema.index({ hospital: 1, createdAt: -1 });

const patientModel = mongoose.model("patient", patientSchema);
module.exports = patientModel;