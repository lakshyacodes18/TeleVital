const { globalSearch } = require("../services/search.service");
const { createAuditLog } = require("../services/audit.service");

async function search(req, res) {

    try {
        const { q } = req.query;

        const searchResults = await globalSearch(typeof q === "string" ? q : "", req.user);

        // Record only result counts in audit logs; never store the search text or any patient details
        await createAuditLog({
            user: req.user._id,
            action: "PATIENT_SEARCHED",
            description: `Performed search (${searchResults.patients.length} patient results)`,
            metadata: {
                patientResultCount: searchResults.patients.length,
                totalResults: searchResults.totalResults
            }
        });

        return res.status(200).json({
            message: "Search completed successfully",
            ...searchResults
        });

    } catch (err) {
        console.error("Search Controller Error:", err.message);
        return res.status(500).json({
            message: "Failed to perform search"
        });
    }

}

module.exports = {
    search
};