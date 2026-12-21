// PLACEHOLDER clinical red flags list — to be reviewed by a clinician before real use
const RED_FLAGS = [
    'chest_pain',
    'breathing_difficulty',
    'unresponsive',
    'severe_bleeding',
    'seizure',
    'stroke_signs',
    'severe_abdominal_pain',
    'pregnancy_emergency',
    'severe_injury',
    'poisoning_or_overdose',
];

const VALID_PRIORITIES = ['Critical', 'Urgent', 'Routine'];

const VITAL_BOUNDS = {
    heartRate: { min: 20, max: 250, label: 'Heart rate' },
    oxygenLevel: { min: 50, max: 100, label: 'Oxygen level' },
    temperature: { min: 30, max: 45, label: 'Temperature' },
    systolic: { min: 50, max: 300, label: 'Systolic blood pressure' },
    diastolic: { min: 30, max: 200, label: 'Diastolic blood pressure' },
    respiratoryRate: { min: 4, max: 80, label: 'Respiratory rate' },
    weight: { min: 0.5, max: 500, label: 'Weight' },
};

const mongoose = require('mongoose');

function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateReferralCreate(body) {
    if (!isPlainObject(body)) {
        return { error: 'Invalid request body.' };
    }

    if (typeof body.patient !== 'string' || !mongoose.isValidObjectId(body.patient.trim())) {
        return { error: 'Invalid patient id.' };
    }
    const patient = body.patient.trim();

    if (typeof body.symptoms !== 'string' || body.symptoms.trim().length < 1) {
        return { error: 'Describe the patient symptoms.' };
    }
    const symptoms = body.symptoms.trim();
    if (symptoms.length > 2000) {
        return { error: 'Symptoms must be 2000 characters or fewer.' };
    }

    if (typeof body.priority !== 'string' || !VALID_PRIORITIES.includes(body.priority)) {
        return { error: 'Priority must be Critical, Urgent, or Routine.' };
    }

    let redFlags = [];
    if (body.redFlags !== undefined && body.redFlags !== null) {
        if (!Array.isArray(body.redFlags)) {
            return { error: 'Red flags must be a list.' };
        }
        const cleanedFlags = [];
        for (const flag of body.redFlags) {
            if (typeof flag !== 'string' || !RED_FLAGS.includes(flag)) {
                return { error: 'One or more red flags are invalid.' };
            }
            if (!cleanedFlags.includes(flag)) {
                cleanedFlags.push(flag);
            }
        }
        redFlags = cleanedFlags;
    }

    const vitals = {};
    if (body.vitals !== undefined && body.vitals !== null) {
        if (!isPlainObject(body.vitals)) {
            return { error: 'Vitals must be an object.' };
        }

        for (const [key, bounds] of Object.entries(VITAL_BOUNDS)) {
            const raw = body.vitals[key];
            if (raw === undefined || raw === null || raw === '') {
                continue;
            }
            if (typeof raw !== 'number' || !Number.isFinite(raw)) {
                return { error: `${bounds.label} must be a number.` };
            }
            if (raw < bounds.min || raw > bounds.max) {
                return {
                    error: `${bounds.label} must be between ${bounds.min} and ${bounds.max}.`,
                };
            }
            vitals[key] = raw;
        }

        if (
            vitals.systolic !== undefined &&
            vitals.diastolic !== undefined &&
            vitals.systolic <= vitals.diastolic
        ) {
            return {
                error: 'Systolic blood pressure must be higher than diastolic blood pressure.',
            };
        }
    }

    return {
        data: {
            patient,
            symptoms,
            priority: body.priority,
            redFlags,
            vitals,
        },
    };
}

function validateReferralComplete(body) {
    if (!isPlainObject(body)) {
        return { error: 'Invalid request body.' };
    }

    if (typeof body.diagnosis !== 'string' || body.diagnosis.trim().length < 1) {
        return { error: 'Diagnosis is required.' };
    }
    const diagnosis = body.diagnosis.trim();
    if (diagnosis.length > 1000) {
        return { error: 'Diagnosis must be 1000 characters or fewer.' };
    }

    if (typeof body.prescription !== 'string' || body.prescription.trim().length < 1) {
        return { error: 'Prescription is required.' };
    }
    const prescription = body.prescription.trim();
    if (prescription.length > 3000) {
        return { error: 'Prescription must be 3000 characters or fewer.' };
    }

    let doctorNotes = '';
    if (body.doctorNotes !== undefined && body.doctorNotes !== null) {
        if (typeof body.doctorNotes !== 'string') {
            return { error: 'Doctor notes must be text.' };
        }
        doctorNotes = body.doctorNotes.trim();
        if (doctorNotes.length > 2000) {
            return { error: 'Doctor notes must be 2000 characters or fewer.' };
        }
    }

    return {
        data: {
            diagnosis,
            prescription,
            doctorNotes,
        },
    };
}

module.exports = {
    RED_FLAGS,
    VALID_PRIORITIES,
    validateReferralCreate,
    validateReferralComplete,
};
