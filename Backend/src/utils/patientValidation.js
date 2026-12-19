const VALID_GENDERS = ['Male', 'Female', 'Other'];
const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const VALID_CONSENT_BASES = ['patient', 'family', 'emergency'];

function validateName(rawName) {
    if (typeof rawName !== 'string') {
        return { error: 'Patient name is required.' };
    }
    const name = rawName.trim();
    if (name.length < 1) {
        return { error: 'Patient name is required.' };
    }
    if (name.length > 100) {
        return { error: 'Patient name must be 100 characters or fewer.' };
    }
    return { value: name };
}

function validateAge(rawAge) {
    let parsed = NaN;
    if (typeof rawAge === 'number') {
        parsed = rawAge;
    } else if (typeof rawAge === 'string' && /^-?\d+$/.test(rawAge.trim())) {
        parsed = Number(rawAge.trim());
    }

    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 120) {
        return { error: 'Age must be a whole number between 0 and 120.' };
    }
    return { value: parsed };
}

function validateGender(rawGender) {
    if (typeof rawGender !== 'string') {
        return { error: 'Gender must be Male, Female, or Other.' };
    }
    const gender = rawGender.trim();
    if (!VALID_GENDERS.includes(gender)) {
        return { error: 'Gender must be Male, Female, or Other.' };
    }
    return { value: gender };
}

function validatePhone(rawPhone) {
    if (typeof rawPhone !== 'string') {
        return { error: 'Phone number must be 10 to 15 digits.' };
    }
    const digitsOnly = rawPhone.replace(/\s+/g, '');
    if (!/^\d{10,15}$/.test(digitsOnly)) {
        return { error: 'Phone number must be 10 to 15 digits.' };
    }
    return { value: digitsOnly };
}

function validateAddress(rawAddress) {
    if (typeof rawAddress !== 'string') {
        return { error: 'Address is required.' };
    }
    const address = rawAddress.trim();
    if (address.length < 1) {
        return { error: 'Address is required.' };
    }
    if (address.length > 300) {
        return { error: 'Address must be 300 characters or fewer.' };
    }
    return { value: address };
}

function validateOptionalBloodGroup(rawBloodGroup) {
    if (rawBloodGroup === undefined || rawBloodGroup === null) {
        return { value: undefined };
    }
    if (typeof rawBloodGroup !== 'string') {
        return { error: 'Blood group must be one of A+, A-, B+, B-, AB+, AB-, O+, or O-.' };
    }
    const trimmed = rawBloodGroup.trim();
    if (trimmed === '') {
        return { value: undefined };
    }
    if (!VALID_BLOOD_GROUPS.includes(trimmed)) {
        return { error: 'Blood group must be one of A+, A-, B+, B-, AB+, AB-, O+, or O-.' };
    }
    return { value: trimmed };
}

function validateOptionalMedicalHistory(rawHistory) {
    if (rawHistory === undefined || rawHistory === null) {
        return { value: undefined };
    }
    if (typeof rawHistory !== 'string') {
        return { error: 'Medical history must be text.' };
    }
    const trimmed = rawHistory.trim();
    if (trimmed.length > 2000) {
        return { error: 'Medical history must be 2000 characters or fewer.' };
    }
    return { value: trimmed === '' ? undefined : trimmed };
}

function validateOptionalAbhaNumber(rawAbha) {
    if (rawAbha === undefined || rawAbha === null) {
        return { value: undefined };
    }
    if (typeof rawAbha !== 'string') {
        return { error: 'ABHA number must be 14 digits.' };
    }
    if (rawAbha.trim() === '') {
        return { value: undefined };
    }
    const digitsOnly = rawAbha.replace(/[\s-]+/g, '');
    if (!/^\d{14}$/.test(digitsOnly)) {
        return { error: 'ABHA number must be exactly 14 digits.' };
    }
    return { value: digitsOnly };
}

function validatePatientCreate(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Invalid request body.' };
    }

    const nameResult = validateName(body.name);
    if (nameResult.error) return { error: nameResult.error };

    const ageResult = validateAge(body.age);
    if (ageResult.error) return { error: ageResult.error };

    const genderResult = validateGender(body.gender);
    if (genderResult.error) return { error: genderResult.error };

    const phoneResult = validatePhone(body.phone);
    if (phoneResult.error) return { error: phoneResult.error };

    const addressResult = validateAddress(body.address);
    if (addressResult.error) return { error: addressResult.error };

    const bloodGroupResult = validateOptionalBloodGroup(body.bloodGroup);
    if (bloodGroupResult.error) return { error: bloodGroupResult.error };

    const medicalHistoryResult = validateOptionalMedicalHistory(body.medicalHistory);
    if (medicalHistoryResult.error) return { error: medicalHistoryResult.error };

    const abhaResult = validateOptionalAbhaNumber(body.abhaNumber);
    if (abhaResult.error) return { error: abhaResult.error };

    if (body.consentGiven !== true) {
        return { error: 'Patient consent must be confirmed before creating a record.' };
    }

    if (typeof body.consentBasis !== 'string' || !VALID_CONSENT_BASES.includes(body.consentBasis)) {
        return { error: 'Consent basis must be patient, family, or emergency.' };
    }

    const data = {
        name: nameResult.value,
        age: ageResult.value,
        gender: genderResult.value,
        phone: phoneResult.value,
        address: addressResult.value,
        consentGiven: true,
        consentBasis: body.consentBasis,
    };

    if (bloodGroupResult.value !== undefined) data.bloodGroup = bloodGroupResult.value;
    if (medicalHistoryResult.value !== undefined) data.medicalHistory = medicalHistoryResult.value;
    if (abhaResult.value !== undefined) data.abhaNumber = abhaResult.value;

    return { data };
}

function validatePatientUpdate(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Invalid request body.' };
    }

    const updates = {};

    if (body.name !== undefined) {
        const res = validateName(body.name);
        if (res.error) return { error: res.error };
        updates.name = res.value;
    }

    if (body.age !== undefined) {
        const res = validateAge(body.age);
        if (res.error) return { error: res.error };
        updates.age = res.value;
    }

    if (body.gender !== undefined) {
        const res = validateGender(body.gender);
        if (res.error) return { error: res.error };
        updates.gender = res.value;
    }

    if (body.phone !== undefined) {
        const res = validatePhone(body.phone);
        if (res.error) return { error: res.error };
        updates.phone = res.value;
    }

    if (body.address !== undefined) {
        const res = validateAddress(body.address);
        if (res.error) return { error: res.error };
        updates.address = res.value;
    }

    if (body.bloodGroup !== undefined) {
        const res = validateOptionalBloodGroup(body.bloodGroup);
        if (res.error) return { error: res.error };
        updates.bloodGroup = res.value;
    }

    if (body.medicalHistory !== undefined) {
        const res = validateOptionalMedicalHistory(body.medicalHistory);
        if (res.error) return { error: res.error };
        updates.medicalHistory = res.value;
    }

    if (body.abhaNumber !== undefined) {
        const res = validateOptionalAbhaNumber(body.abhaNumber);
        if (res.error) return { error: res.error };
        updates.abhaNumber = res.value;
    }

    if (Object.keys(updates).length === 0) {
        return { error: 'Provide at least one editable patient field to update.' };
    }

    return { data: updates };
}

module.exports = {
    validatePatientCreate,
    validatePatientUpdate,
};
