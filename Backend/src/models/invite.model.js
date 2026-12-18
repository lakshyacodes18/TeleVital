const mongoose = require('mongoose');

const inviteSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
    },
    role: {
        type: String,
        enum: ['paramedic', 'doctor'],
        required: true,
    },
    hospital: {
        type: String,
        required: true,
        trim: true,
    },
    tokenHash: {
        type: String,
        required: true,
        unique: true,
    },
    expiresAt: {
        type: Date,
        required: true,
    },
    usedAt: {
        type: Date,
        default: null,
    },
},
{
    timestamps: true,
});

const inviteModel = mongoose.model('invite', inviteSchema);

module.exports = inviteModel;
