const patientModel = require("../models/patient.model");

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildHospitalFilter(rawHospital) {
    const trimmed = typeof rawHospital === "string" ? rawHospital.trim() : "";
    if (!trimmed) {
        return null;
    }
    return new RegExp(`^${escapeRegex(trimmed)}$`, "i");
}

async function globalSearch(query, user) {
    try {

        query = typeof query === "string" ? query.trim() : "";

        if (!query) {
            return {
                query: "",
                totalResults: 0,
                patients: []
            };
        }

        const searchRegex = new RegExp(escapeRegex(query), "i");
        const hospitalFilter = buildHospitalFilter(user && user.hospital);

        const patients = hospitalFilter
            ? await patientModel.find({
                hospital: hospitalFilter,
                $or: [
                    { name: searchRegex },
                    { phone: searchRegex },
                    { bloodGroup: searchRegex }
                ]
            })
            .select("name age gender phone")
            .limit(10)
            : [];

        return {
            query,
            totalResults: patients.length,
            patients
        };

    } catch (err) {
        console.error(
            "Search Service Error:",
            err && err.name ? err.name : "Error",
            err && err.code ? err.code : ""
        );
        throw err;
    }

}

module.exports = {
    globalSearch
};