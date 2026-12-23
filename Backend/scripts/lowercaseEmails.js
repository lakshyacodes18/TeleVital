const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const userModel = require("../src/models/user.model");

async function main() {
    if (!process.env.MONGODB_URI) {
        console.error("Missing required environment variable: MONGODB_URI");
        process.exit(1);
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const users = await userModel.find({}).select("_id email").lean();
        const needsLowercase = users.filter(
            (user) => typeof user.email === "string" && user.email !== user.email.toLowerCase()
        );

        if (needsLowercase.length === 0) {
            console.log("0 user email(s) updated. All user emails are already lowercase.");
            return;
        }

        // Group every existing user email by its lowercase form to detect duplicates before writing
        const bucketsByLowercase = new Map();
        for (const user of users) {
            if (typeof user.email !== "string") continue;
            const lower = user.email.toLowerCase();
            const group = bucketsByLowercase.get(lower) || [];
            group.push(user.email);
            bucketsByLowercase.set(lower, group);
        }

        const collisions = [];
        for (const user of needsLowercase) {
            const lower = user.email.toLowerCase();
            const group = bucketsByLowercase.get(lower) || [];
            if (group.length > 1) {
                collisions.push({ lowercase: lower, existing: group });
            }
        }

        if (collisions.length > 0) {
            console.error("Email collisions found. No changes were made:");
            const seenKeys = new Set();
            for (const collision of collisions) {
                if (seenKeys.has(collision.lowercase)) continue;
                seenKeys.add(collision.lowercase);
                console.error(`- ${collision.existing.join(", ")} -> ${collision.lowercase}`);
            }
            process.exitCode = 1;
            return;
        }

        let updatedCount = 0;
        for (const user of needsLowercase) {
            const result = await userModel.updateOne(
                { _id: user._id },
                { $set: { email: user.email.toLowerCase() } }
            );
            updatedCount += result.modifiedCount || 0;
        }

        console.log(`Updated ${updatedCount} user email(s) to lowercase.`);
    } catch (err) {
        console.error("Failed to lowercase emails:", err && err.name ? err.name : "");
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    }
}

main();
