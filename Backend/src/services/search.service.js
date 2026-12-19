const patientModel = require("../models/patient.model");
const consultationModel = require("../models/consultation.model");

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
                patients: [],
                consultations: []
            };
        }

        const searchRegex = new RegExp(escapeRegex(query), "i");
        const hospitalFilter = buildHospitalFilter(user && user.hospital);

        const [patients, consultations] = await Promise.all([

            hospitalFilter
                ? patientModel.find({
                    hospital: hospitalFilter,
                    $or: [
                        { name: searchRegex },
                        { phone: searchRegex },
                        { bloodGroup: searchRegex }
                    ]
                })
                .select("name age gender phone")
                .limit(10)
                : Promise.resolve([]),

            user && user._id
                ? consultationModel.find({
                    $and: [
                        {
                            $or: [
                                { createdBy: user._id },
                                { doctor: user._id }
                            ]
                        },
                        {
                            $or: [
                                { status: searchRegex },
                                { priority: searchRegex }
                            ]
                        }
                    ]
                })
                .populate("patient", "name age gender")
                .populate("doctor", "name")
                .populate("paramedic", "name")
                .limit(10)
                : Promise.resolve([])
        ]);

        return {

            query,

            totalResults:
                patients.length + consultations.length,

            patients,
            consultations
        };

    } catch (err) {
        console.error("Search Service Error:", err);
        throw err;
    }

}

module.exports = {
    globalSearch
};