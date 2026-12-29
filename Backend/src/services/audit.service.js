const auditModel = require("../models/audit.model");

async function createAuditLog({
    user,
    consultation = null,
    patient = null,
    targetUser = null,
    action,
    description,
    metadata = {}
}) {
    
    try {

        const audit = await auditModel.create({
            user,
            consultation,
            patient,
            targetUser,
            action,
            description,
            metadata
        });

        return audit;

    } catch (err) {

        console.error("Audit Log Error:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");

        return null;

    }
}

module.exports = {
    createAuditLog
};