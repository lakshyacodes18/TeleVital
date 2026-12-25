const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const inviteModel = require('../src/models/invite.model');
const { getFrontendUrl } = require('../src/config/env');

const VALID_ROLES = ['paramedic', 'doctor', 'admin'];
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

async function main() {
    const [, , rawEmail, rawRole, rawHospital] = process.argv;

    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    const role = typeof rawRole === 'string' ? rawRole.trim() : '';
    const hospital = typeof rawHospital === 'string' ? rawHospital.trim() : '';

    if (!email || !role || !hospital) {
        console.error('Usage: node scripts/createInvite.js <email> <paramedic|doctor|admin> "<hospital>"');
        process.exit(1);
    }

    if (!VALID_ROLES.includes(role)) {
        console.error('Role must be "paramedic", "doctor", or "admin".');
        process.exit(1);
    }

    if (!process.env.MONGODB_URI) {
        console.error('Database configuration is missing.');
        process.exit(1);
    }

    const plainToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(plainToken).digest('hex');
    const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        await inviteModel.create({
            email,
            role,
            hospital,
            tokenHash,
            expiresAt,
        });

        if (role === 'admin') {
            console.log('This invitation creates an ADMINISTRATOR account.');
        }

        console.log(`${getFrontendUrl()}/join?token=${plainToken}`);
    } catch (err) {
        // Log only the error type/code so connection strings or env values are never exposed
        console.error('Failed to create invite:', err.name, err.code ? `(${err.code})` : '');
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    }
}

main();
