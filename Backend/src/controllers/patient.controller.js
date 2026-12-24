const mongoose = require('mongoose');
const patientModel = require('../models/patient.model');
const { createAuditLog } = require("../services/audit.service");
const {
    validatePatientCreate,
    validatePatientUpdate,
} = require("../utils/patientValidation");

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

function handleControllerError(res, context, err) {
    if (err && (err.name === "ValidationError" || err.name === "CastError")) {
        console.error(`${context} validation error:`, err.message);
        return res.status(400).json({
            message: "Please check the details and try again."
        });
    }

    console.error(`${context} error:`, err.message);
    return res.status(500).json({
        message: "Something went wrong. Please try again."
    });
}

async function createPatient(req,res){
    try{
        const userHospital = typeof req.user.hospital === "string" ? req.user.hospital.trim() : "";
        if (!userHospital) {
            return res.status(403).json({
                message: "Your account is not linked to a hospital."
            });
        }

        const validation = validatePatientCreate(req.body);
        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        // Server sets hospital, createdBy, consentRecordedAt, and consentRecordedBy
        const patient = await patientModel.create({
            ...validation.data,
            hospital: userHospital,
            createdBy: req.user._id,
            consentRecordedAt: new Date(),
            consentRecordedBy: req.user._id
        })

        await createAuditLog({
            user: req.user._id,
            patient: patient._id,
            action: "PATIENT_CREATED",
            description: `Created patient ${patient.name}`
        });


        return res.status(201).json({message:"Patient created successfully",patient})
    }catch(error){
        return handleControllerError(res, "createPatient", error);
    }
}

async function getPatients(req,res){
    try{
        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(200).json({
                count: 0,
                patients: []
            });
        }

        const patients = await patientModel.find({
            hospital: hospitalFilter
        }).sort({createdAt:-1})
        return res.status(200).json({
        count: patients.length,
        patients})
    }catch(error){
        return handleControllerError(res, "getPatients", error);
    }
}

async function getPatientById(req,res){
    try{
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid patient id"
            });
        }

        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(404).json({
                message: "Patient not found"
            })
        }

        const patient = await patientModel.findOne({
            _id: req.params.id,
            hospital: hospitalFilter
        })

        if(!patient){
            return res.status(404).json({
                message: "Patient not found"
            })
        }

        await createAuditLog({
            user: req.user._id,
            patient: patient._id,
            action: "PATIENT_VIEWED",
            description: "Viewed patient record"
        });

        return res.status(200).json({
            patient
        })
    }catch(err){
        return handleControllerError(res, "getPatientById", err);
    }

}

async function updatePatient(req,res){
    try{
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid patient id"
            });
        }

        const hospitalFilter = buildHospitalFilter(req.user.hospital);
        if (!hospitalFilter) {
            return res.status(404).json({
                message: "Patient not found"
            })
        }

        const patient = await patientModel.findOne({
            _id: req.params.id,
            hospital: hospitalFilter
        })
        if(!patient){
            return res.status(404).json({
                message: "Patient not found"
            })
        }

        const validation = validatePatientUpdate(req.body);
        if (validation.error) {
            return res.status(400).json({
                message: validation.error
            });
        }

        // Track only field names that changed so audit logs never store patient field values
        const changedFields = [];
        for (const [field, nextValue] of Object.entries(validation.data)) {
            if (patient[field] !== nextValue) {
                changedFields.push(field);
                patient[field] = nextValue;
            }
        }

        // Validate only modified fields so updating legacy patients without consent fields does not fail
        await patient.save({ validateModifiedOnly: true });

        await createAuditLog({
            user: req.user._id,
            patient: patient._id,
            action: "PATIENT_UPDATED",
            description:
                changedFields.length > 0
                    ? `Updated patient fields: ${changedFields.join(", ")}`
                    : "Saved patient record with no field changes",
            metadata: { changedFields }
        });

        return res.status(200).json({
            message: "Patient updated successfully",
            patient
        })
    }catch(err){
        return handleControllerError(res, "updatePatient", err);
    }

}




module.exports = {
    createPatient,
    getPatients,
    getPatientById,
    updatePatient
}