const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const consultationModel = require('../src/models/consultation.model');

async function main() {
    if (!process.env.MONGODB_URI) {
        console.error('Database configuration is missing.');
        process.exit(1);
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const lowResult = await consultationModel.updateMany(
            { priority: 'Low' },
            { $set: { priority: 'Routine' } }
        );

        const mediumHighResult = await consultationModel.updateMany(
            { priority: { $in: ['Medium', 'High'] } },
            { $set: { priority: 'Urgent' } }
        );

        const totalUpdated =
            (lowResult.modifiedCount || 0) +
            (mediumHighResult.modifiedCount || 0);

        console.log(`Updated ${totalUpdated} consultation document(s).`);
    } catch (err) {
        // Log only error type/code so connection strings or env values are never exposed
        console.error(
            'Migration failed:',
            err.name,
            err.code ? `(${err.code})` : ''
        );
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    }
}

main();
