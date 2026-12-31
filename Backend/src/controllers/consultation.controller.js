const mongoose = require('mongoose')
const consultationModel = require('../models/consultation.model')
const patientModel = require('../models/patient.model')
const userModel = require('../models/user.model')
const { createAuditLog } = require("../services/audit.service");
const notificationService = require("../services/notification.service");
const { getIO } = require("../socket/socket");
const {
    validateReferralCreate,
    validateReferralComplete,
    validateFollowUpOutcome,
} = require("../utils/referralValidation");

function formatFollowUp(followUp) {
    if (!followUp || followUp.requested !== true) {
        return { requested: false };
    }

    const hasOutcome = Boolean(followUp.outcome && followUp.outcome.result);

    return {
        requested: true,
        dueDate: followUp.dueDate || null,
        instruction: followUp.instruction || "",
        status: followUp.status || null,
        outcome: hasOutcome
            ? {
                result: followUp.outcome.result,
                note: followUp.outcome.note || "",
                recordedAt: followUp.outcome.recordedAt || null,
                recordedBy: followUp.outcome.recordedBy || null,
            }
            : null,
    };
}

function formatDoctorVitals(vitals) {
    if (!vitals) return {};
    const out = {};
    const keys = [
        "bloodPressure",
        "systolic",
        "diastolic",
        "respiratoryRate",
        "heartRate",
        "oxygenLevel",
        "temperature",
        "weight",
    ];
    for (const key of keys) {
        if (vitals[key] !== undefined && vitals[key] !== null) {
            out[key] = vitals[key];
        }
    }
    return out;
}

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

function handleReferralError(res, context, err) {
    if (err && (err.name === "ValidationError" || err.name === "CastError")) {
        return res.status(400).json({
            message: "Invalid referral data."
        });
    }

    console.error(`${context} error:`, err && err.name ? err.name : "Error", err && err.code ? err.code : "");
    return res.status(500).json({
        message: "Something went wrong. Please try again."
    });
}

async function createConsultation(req,res){
    try{
        const validation = validateReferralCreate(req.body);
        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        const userHospital = typeof req.user.hospital === "string" ? req.user.hospital.trim() : "";
        const hospitalFilter = buildHospitalFilter(userHospital);
        if (!hospitalFilter) {
            return res.status(404).json({
                message: "Patient not found"
            });
        }

        const patientAlreadyExists = await patientModel.findOne({
            _id: validation.data.patient,
            hospital: hospitalFilter
        })

        if(!patientAlreadyExists){
            return res.status(404).json({
                message: "Patient not found"
            })
        }

        if (patientAlreadyExists.consentGiven !== true) {
            return res.status(400).json({
                message: "Consent has not been recorded for this patient."
            });
        }

        const consultationAlreadyExists = await consultationModel.findOne({
            patient: patientAlreadyExists._id,
            isActive: true
        })

        if(consultationAlreadyExists){
            return res.status(400).json({
                message: "Patient already has an active consultation"
            })
        }

        // Server sets hospital, paramedic, and createdBy from the authenticated user
        const consultation = await consultationModel.create({
            patient: patientAlreadyExists._id,
            doctor: null,
            paramedic: req.user._id,
            createdBy: req.user._id,
            hospital: userHospital,
            symptoms: validation.data.symptoms,
            vitals: validation.data.vitals,
            priority: validation.data.priority,
            redFlags: validation.data.redFlags,
            status: "Waiting",
            isActive: true,
        });

        await createAuditLog({
            user: req.user._id,
            patient: patientAlreadyExists._id,
            consultation: consultation._id,
            action: "CONSULTATION_CREATED",
            description: `Referral created, priority ${consultation.priority}`
        });

        try {
            // Broadcast only non-identifying queue metadata to online specialist doctors
            getIO().to("doctors").emit("newReferral", {
                id: consultation._id,
                priority: consultation.priority,
                createdAt: consultation.createdAt,
            });
        } catch (socketErr) {
            console.error("newReferral socket emit failed:", socketErr && socketErr.name ? socketErr.name : "Error", socketErr && socketErr.code ? socketErr.code : "");
        }

        return res.status(201).json({
            message: "Consultation created successfully",
            consultation
        })

        }catch(err){
            return handleReferralError(res, "createConsultation", err);
}
}

async function getWaitingConsultations(req,res){
    try{
        // Sort explicitly by clinical urgency (Critical -> Urgent -> Routine), then oldest first, capped at 50
        const waitingDocs = await consultationModel.aggregate([
            {
                $match: {
                    isActive: true,
                    status: "Waiting",
                    doctor: null
                }
            },
            {
                $addFields: {
                    priorityRank: {
                        $switch: {
                            branches: [
                                { case: { $eq: ["$priority", "Critical"] }, then: 1 },
                                { case: { $eq: ["$priority", "Urgent"] }, then: 2 },
                                { case: { $eq: ["$priority", "Routine"] }, then: 3 }
                            ],
                            default: 4
                        }
                    }
                }
            },
            {
                $sort: {
                    priorityRank: 1,
                    createdAt: 1
                }
            },
            {
                $limit: 50
            },
            {
                $lookup: {
                    from: patientModel.collection.name,
                    localField: "patient",
                    foreignField: "_id",
                    as: "patientDoc"
                }
            },
            {
                $unwind: {
                    path: "$patientDoc",
                    preserveNullAndEmptyArrays: true
                }
            }
        ]);

        // Expose only non-identifying triage fields before a specialist accepts the case
        const waitingConsultations = waitingDocs.map((doc) => ({
            id: doc._id,
            priority: doc.priority,
            symptoms: doc.symptoms,
            redFlags: doc.redFlags || [],
            vitals: formatDoctorVitals(doc.vitals),
            createdAt: doc.createdAt,
            hospital: doc.hospital || null,
            patient: doc.patientDoc
                ? {
                    age: doc.patientDoc.age,
                    gender: doc.patientDoc.gender
                }
                : null
        }));

        return res.status(200).json({
            message: "Waiting consultations fetched successfully",
            count: waitingConsultations.length,
            waitingConsultations
        });

    } catch (err) {
        return handleReferralError(res, "getWaitingConsultations", err);
    }
}

async function acceptConsultation(req, res) {
    try {

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid referral id"
            });
        }

        const now = new Date();

        const consultation = await consultationModel.findOneAndUpdate(
            {
                _id: id,
                status: "Waiting",
                doctor: null,
                isActive: true
            },
            {
                doctor: req.user._id,
                status: "Accepted",
                assignedAt: now,
                startedAt: now
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        )
        .populate("patient", "name age gender bloodGroup")
        .populate("paramedic", "name hospital")
        .populate("doctor", "name hospital specialization");

        if (!consultation) {

            const consultationExists = await consultationModel.findById(id);

            if (!consultationExists) {
                return res.status(404).json({
                    message: "Consultation not found"
                });
            }
            return res.status(409).json({
                message: "Consultation has already been accepted or is no longer available"
            });
        }

        // Re-check doctor isActive after atomic accept to close the accept-vs-deactivate race
        const currentDoctor = await userModel
            .findById(req.user._id)
            .select("isActive")
            .lean();

        if (!currentDoctor || currentDoctor.isActive === false) {
            try {
                await consultationModel.findOneAndUpdate(
                    {
                        _id: consultation._id,
                        doctor: req.user._id,
                        status: "Accepted",
                        isActive: true,
                    },
                    {
                        $set: {
                            doctor: null,
                            assignedAt: null,
                            startedAt: null,
                            status: "Waiting",
                        },
                    }
                );
            } catch (revertErr) {
                console.error(
                    "acceptConsultation revert failed:",
                    revertErr && revertErr.name ? revertErr.name : "Error"
                );
                return res.status(500).json({
                    message: "Something went wrong. Please try again.",
                });
            }

            return res.status(403).json({
                message: "This account is no longer active",
            });
        }

        await createAuditLog({
            user: req.user._id,
            patient: consultation.patient._id,
            consultation: consultation._id,
            action: "CONSULTATION_ACCEPTED",
            description: "Doctor accepted referral"
        });
    try{

        await notificationService.createNotification({
            recipient: consultation.paramedic._id,
            sender: req.user._id,
            consultation: consultation._id,
            type: "CONSULTATION_ACCEPTED",
            message: "A specialist accepted your referral."
        });
        }catch(err){
        console.error("Notification creation failed:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
    }

        try {
            getIO().to("doctors").emit("queueUpdated", {
                id: consultation._id,
            });
        } catch (socketErr) {
            console.error("queueUpdated socket emit failed:", socketErr && socketErr.name ? socketErr.name : "Error", socketErr && socketErr.code ? socketErr.code : "");
        }

        return res.status(200).json({
            message: "Consultation accepted successfully",
            consultation
        });

    } catch (err) {
        return handleReferralError(res, "acceptConsultation", err);
    }
}

async function getConsultationById(req, res) {
    try {

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid referral id"
            });
        }

        const consultation = await consultationModel.findById(id)

            .populate("patient", "name age gender bloodGroup phone address")
            .populate("paramedic", "name hospital phone")
            .populate("doctor", "name hospital specialization");


        if (!consultation) {
            return res.status(404).json({
                message: "Consultation not found"
            });
        }

        if (req.user.role === "doctor") {
            // Before acceptance, Waiting cases expose only non-identifying triage fields plus status
            if (consultation.status === "Waiting" && !consultation.doctor) {
                return res.status(200).json({
                    message: "Consultation fetched successfully",
                    consultation: {
                        id: consultation._id,
                        status: consultation.status,
                        priority: consultation.priority,
                        symptoms: consultation.symptoms,
                        redFlags: consultation.redFlags || [],
                        vitals: formatDoctorVitals(consultation.vitals),
                        createdAt: consultation.createdAt,
                        hospital: consultation.hospital || null,
                        patient: consultation.patient
                            ? {
                                age: consultation.patient.age,
                                gender: consultation.patient.gender
                            }
                            : null
                    }
                });
            }

            if (
                consultation.doctor &&
                consultation.doctor._id.toString() === req.user._id.toString()
            ) {
                return res.status(200).json({
                    message: "Consultation fetched successfully",
                    consultation
                });
            }

            return res.status(403).json({
                message: "Access denied"
            });
        }

        let hasAccess = false;

        const paramedicHospitalFilter = buildHospitalFilter(req.user.hospital);
        if (
            req.user.role === "paramedic" &&
            paramedicHospitalFilter &&
            typeof consultation.hospital === "string" &&
            paramedicHospitalFilter.test(consultation.hospital.trim())
        ) {
            hasAccess = true;
        }

        if (!hasAccess) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        return res.status(200).json({
            message: "Consultation fetched successfully",
            consultation
        });

    } catch (err) {
        return handleReferralError(res, "getConsultationById", err);
    }
}

async function completeConsultation(req, res) {
    try {

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid referral id"
            });
        }

        const validation = validateReferralComplete(req.body);
        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        const { diagnosis, prescription, doctorNotes, followUp } = validation.data;

        const now = new Date();

        const updateFields = {
            diagnosis,
            prescription,
            doctorNotes,
            status: "Completed",
            isActive: false,
            completedAt: now
        };

        if (followUp) {
            updateFields.followUp = followUp;
        }

        const consultation = await consultationModel.findOneAndUpdate(
            {
                _id: id,
                doctor: req.user._id,
                status: "Accepted",
                isActive: true
            },
            updateFields,
            {
                returnDocument: "after",
                runValidators: true
            }
        )
        .populate("patient", "name")
        .populate("doctor", "name")
        .populate("paramedic", "name hospital");

        if (!consultation) {

            const consultationExists = await consultationModel.findById(id);

            if (!consultationExists) {
                return res.status(404).json({
                    message: "Consultation not found."
                });
            }

            if (
                consultationExists.doctor &&
                consultationExists.doctor.toString() !== req.user._id.toString()
            ) {
                return res.status(403).json({
                    message: "You are not authorized to complete this consultation."
                });
            }
            

            return res.status(409).json({
                message: "Consultation has already been completed or is no longer active."
            });
        }

        await createAuditLog({
            user: req.user._id,
            patient: consultation.patient._id,
            consultation: consultation._id,
            action: "CONSULTATION_COMPLETED",
            description: "Doctor completed referral"
        });
    try{
        await notificationService.createNotification({
            recipient: consultation.paramedic._id,
            sender: req.user._id,
            consultation: consultation._id,
            type: "CONSULTATION_COMPLETED",
            message: "Advice is ready for your referral."
        });
    }catch(err){
        console.error("Notification creation failed:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
    }
        

        return res.status(200).json({
            message: "Consultation completed successfully.",
            consultation: {
                _id: consultation._id,

                patient: {
                    name: consultation.patient.name
                },

                symptoms: consultation.symptoms,

                priority: consultation.priority,

                doctor: {
                    name: consultation.doctor.name
                },

                paramedic: {
                    name: consultation.paramedic.name,
                    hospital: consultation.paramedic.hospital
                },

                status: consultation.status,
                diagnosis: consultation.diagnosis,
                prescription: consultation.prescription,
                doctorNotes: consultation.doctorNotes,
                followUp: formatFollowUp(consultation.followUp),
                completedAt: consultation.completedAt
            }
        });

    } catch (err) {
        return handleReferralError(res, "completeConsultation", err);
    }
}

async function getMyActiveConsultations(req, res) {
    try {

        const consultations = await consultationModel.find({
                doctor: req.user._id,
                status: "Accepted",
                isActive: true
            })
            .populate("patient", "name")
            .populate("paramedic", "name hospital")
            .sort({ startedAt: -1 });

        const formattedConsultations = consultations.map((consultation) => ({
            _id: consultation._id,

            patient: {
                name: consultation.patient.name
            },

            symptoms: consultation.symptoms,

            priority: consultation.priority,

            paramedic: {
                name: consultation.paramedic.name,
                hospital: consultation.paramedic.hospital
            },

            status: consultation.status,

            startedAt: consultation.startedAt
        }));

        return res.status(200).json({
            totalActiveConsultations: formattedConsultations.length,
            consultations: formattedConsultations
        });

    } catch (err) {
        return handleReferralError(res, "getMyActiveConsultations", err);
    }
}

async function getMyCompletedConsultations(req, res) {
    try {

        const consultations = await consultationModel.find({
                doctor: req.user._id,
                status: "Completed",
                isActive: false
            })
            .populate("patient", "name")
            .populate("paramedic", "name hospital")
            .sort({ completedAt: -1 });

        const formattedConsultations = consultations.map((consultation) => ({
            _id: consultation._id,

            patient: {
                name: consultation.patient.name
            },

            symptoms: consultation.symptoms,

            priority: consultation.priority,

            diagnosis: consultation.diagnosis,

            prescription: consultation.prescription,

            doctorNotes: consultation.doctorNotes,

            paramedic: {
                name: consultation.paramedic.name,
                hospital: consultation.paramedic.hospital
            },

            status: consultation.status,

            completedAt: consultation.completedAt
        }));

        return res.status(200).json({
            totalCompletedConsultations: formattedConsultations.length,
            consultations: formattedConsultations
        });

    } catch (err) {
        return handleReferralError(res, "getMyCompletedConsultations", err);
    }
}

async function cancelConsultation(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid consultation id"
            });
        }

        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(404).json({
                message: "Referral not found, or it can no longer be cancelled."
            });
        }

        const now = new Date();
        // Atomically cancel only while the referral is still waiting and unassigned
        const consultation = await consultationModel.findOneAndUpdate(
            {
                _id: id,
                hospital: hospitalFilter,
                status: "Waiting",
                doctor: null,
                isActive: true
            },
            {
                $set: {
                    status: "Cancelled",
                    isActive: false,
                    cancelledAt: now,
                    cancelledBy: req.user._id
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!consultation) {
            return res.status(404).json({
                message: "Referral not found, or it can no longer be cancelled."
            });
        }

        await createAuditLog({
            user: req.user._id,
            patient: consultation.patient,
            consultation: consultation._id,
            action: "CONSULTATION_CANCELLED",
            description: "Referral cancelled while waiting"
        });

        try {
            getIO().to("doctors").emit("queueUpdated", {
                id: consultation._id,
            });
        } catch (socketErr) {
            console.error("queueUpdated socket emit failed:", socketErr && socketErr.name ? socketErr.name : "Error", socketErr && socketErr.code ? socketErr.code : "");
        }

        return res.status(200).json({
            message: "Referral cancelled."
        });
    } catch (err) {
        return handleReferralError(res, "cancelConsultation", err);
    }
}

async function getMyCreatedConsultations(req,res){
    try{
        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(200).json({
                totalConsultations: 0,
                consultations: []
            });
        }

        const consultations = await consultationModel.find({
            hospital: hospitalFilter
        })
        .populate("patient", "name age gender phone address bloodGroup")
        .populate("doctor", "name hospital")
        .sort({ createdAt: -1})

        const formattedConsultations = consultations.map((consultation) => ({
            _id: consultation._id,

            patient: consultation.patient,

            symptoms: consultation.symptoms,

            vitals: consultation.vitals,

            priority: consultation.priority,

            hospital: consultation.hospital,

            redFlags: consultation.redFlags || [],

            doctor: consultation.doctor
                ? {
                    name: consultation.doctor.name,
                    hospital: consultation.doctor.hospital
                }
                : null,

            status: consultation.status,

            diagnosis: consultation.diagnosis || null,
            prescription: consultation.prescription || null,
            doctorNotes: consultation.doctorNotes || null,

            followUp: formatFollowUp(consultation.followUp),

            createdAt: consultation.createdAt,

            assignedAt: consultation.assignedAt,

            completedAt: consultation.completedAt
        }));

        return res.status(200).json({
            totalConsultations: formattedConsultations.length,
            consultations: formattedConsultations
        });
    }catch(err){
        return handleReferralError(res, "getMyCreatedConsultations", err);
    }
}

async function getFollowUps(req, res) {
    try {
        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(200).json({
                message: "Follow-ups fetched successfully",
                count: 0,
                followUps: []
            });
        }

        // Open follow-ups come first sorted by earliest due date; Done follow-ups come after newest first
        const docs = await consultationModel.aggregate([
            {
                $match: {
                    hospital: hospitalFilter,
                    status: "Completed",
                    "followUp.requested": true
                }
            },
            {
                $addFields: {
                    followUpStatusRank: {
                        $cond: [{ $eq: ["$followUp.status", "Open"] }, 0, 1]
                    },
                    openDueDateKey: {
                        $cond: [
                            { $eq: ["$followUp.status", "Open"] },
                            "$followUp.dueDate",
                            null
                        ]
                    },
                    doneTimeKey: {
                        $cond: [
                            { $eq: ["$followUp.status", "Done"] },
                            { $ifNull: ["$followUp.outcome.recordedAt", "$completedAt"] },
                            null
                        ]
                    }
                }
            },
            {
                $sort: {
                    followUpStatusRank: 1,
                    openDueDateKey: 1,
                    doneTimeKey: -1,
                    completedAt: -1
                }
            },
            {
                $limit: 100
            },
            {
                $lookup: {
                    from: patientModel.collection.name,
                    localField: "patient",
                    foreignField: "_id",
                    as: "patientDoc"
                }
            },
            {
                $unwind: {
                    path: "$patientDoc",
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $lookup: {
                    from: userModel.collection.name,
                    localField: "doctor",
                    foreignField: "_id",
                    as: "doctorDoc"
                }
            },
            {
                $unwind: {
                    path: "$doctorDoc",
                    preserveNullAndEmptyArrays: true
                }
            }
        ]);

        const followUps = docs.map((doc) => {
            const formattedFollowUp = formatFollowUp(doc.followUp);
            return {
                id: doc._id,
                patient: doc.patientDoc
                    ? {
                        id: doc.patientDoc._id,
                        name: doc.patientDoc.name,
                        age: doc.patientDoc.age,
                        gender: doc.patientDoc.gender,
                        phone: doc.patientDoc.phone
                    }
                    : null,
                priority: doc.priority,
                followUp: {
                    dueDate: formattedFollowUp.dueDate,
                    instruction: formattedFollowUp.instruction,
                    status: formattedFollowUp.status,
                    outcome: formattedFollowUp.outcome
                },
                completedAt: doc.completedAt,
                doctor: doc.doctorDoc ? { name: doc.doctorDoc.name } : null
            };
        });

        return res.status(200).json({
            message: "Follow-ups fetched successfully",
            count: followUps.length,
            followUps
        });
    } catch (err) {
        return handleReferralError(res, "getFollowUps", err);
    }
}

async function recordFollowUp(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid referral id"
            });
        }

        const validation = validateFollowUpOutcome(req.body);
        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(404).json({
                message: "Follow-up not found, or it has already been recorded."
            });
        }

        const now = new Date();
        // Atomically close only an Open, requested follow-up for a completed case in this hospital
        const consultation = await consultationModel.findOneAndUpdate(
            {
                _id: id,
                hospital: hospitalFilter,
                status: "Completed",
                "followUp.requested": true,
                "followUp.status": "Open"
            },
            {
                $set: {
                    "followUp.status": "Done",
                    "followUp.outcome": {
                        result: validation.data.result,
                        note: validation.data.note,
                        recordedAt: now,
                        recordedBy: req.user._id
                    }
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!consultation) {
            return res.status(404).json({
                message: "Follow-up not found, or it has already been recorded."
            });
        }

        await createAuditLog({
            user: req.user._id,
            patient: consultation.patient,
            consultation: consultation._id,
            action: "FOLLOWUP_RECORDED",
            description: `Follow-up recorded, outcome ${validation.data.result}`
        });

        return res.status(200).json({
            message: "Follow-up recorded."
        });
    } catch (err) {
        return handleReferralError(res, "recordFollowUp", err);
    }
}


const VALID_RELEASE_REASONS = [
    "unavailable",
    "outside_expertise",
    "accepted_by_mistake",
];

async function releaseConsultation(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid referral id",
            });
        }

        const { reason } = req.body || {};
        if (
            typeof reason !== "string" ||
            !VALID_RELEASE_REASONS.includes(reason)
        ) {
            return res.status(400).json({
                message: "Choose a reason for releasing this referral.",
            });
        }

        // Atomically return an Accepted case to Waiting only if the caller is the accepting doctor
        const consultation = await consultationModel.findOneAndUpdate(
            {
                _id: id,
                doctor: req.user._id,
                status: "Accepted",
                isActive: true,
            },
            {
                $set: {
                    doctor: null,
                    assignedAt: null,
                    startedAt: null,
                    status: "Waiting",
                },
            },
            {
                returnDocument: "after",
            }
        );

        if (!consultation) {
            const consultationExists = await consultationModel
                .findById(id)
                .select("doctor status isActive")
                .lean();

            if (!consultationExists) {
                return res.status(404).json({
                    message: "Referral not found",
                });
            }

            if (
                consultationExists.doctor &&
                consultationExists.doctor.toString() !== req.user._id.toString()
            ) {
                return res.status(403).json({
                    message:
                        "Only the specialist who accepted this referral can release it",
                });
            }

            return res.status(409).json({
                message: "This referral can no longer be released",
            });
        }

        await createAuditLog({
            user: req.user._id,
            patient: consultation.patient,
            consultation: consultation._id,
            action: "CONSULTATION_RELEASED",
            description: "Doctor released referral back to queue",
            metadata: { reason },
        });

        try {
            await notificationService.createNotification({
                recipient: consultation.paramedic,
                sender: req.user._id,
                consultation: consultation._id,
                type: "CONSULTATION_RELEASED",
                message: "A specialist returned a referral to the queue",
            });
        } catch (err) {
            console.error("Notification creation failed:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
        }

        try {
            getIO().to("doctors").emit("newReferral", {
                id: consultation._id,
                priority: consultation.priority,
                createdAt: consultation.createdAt,
            });
        } catch (socketErr) {
            console.error("newReferral socket emit failed:", socketErr && socketErr.name ? socketErr.name : "Error", socketErr && socketErr.code ? socketErr.code : "");
        }

        return res.status(200).json({
            message: "Referral returned to the queue",
        });
    } catch (err) {
        return handleReferralError(res, "releaseConsultation", err);
    }
}

module.exports = {
    createConsultation,
    getWaitingConsultations,
    acceptConsultation,
    releaseConsultation,
    cancelConsultation,
    getConsultationById,
    completeConsultation,
    getMyActiveConsultations,
    getMyCompletedConsultations,
    getMyCreatedConsultations,
    getFollowUps,
    recordFollowUp
}