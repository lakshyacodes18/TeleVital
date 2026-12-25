const assert = require("node:assert/strict");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const userModel = require("../../src/models/user.model");
const patientModel = require("../../src/models/patient.model");

// Fake test password used across test accounts only; never logged
const TEST_PASSWORD = "TeleVitalTest!2026";

async function seedTestData() {
    const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 10);

    const [
        nurseA1,
        nurseA2,
        nurseB,
        doctor1,
        doctor2,
        inactiveNurse,
        inactiveDoctor,
        admin1,
        admin2,
    ] = await userModel.create([
        {
            name: "Nurse Ananya Sample",
            email: "nursea1@samplephc.test",
            password: hashedPassword,
            role: "paramedic",
            hospital: "Sample PHC",
            phone: "9800000001",
            isActive: true,
        },
        {
            name: "Nurse Bhavna Sample",
            email: "nursea2@samplephc.test",
            password: hashedPassword,
            role: "paramedic",
            hospital: "Sample PHC",
            phone: "9800000002",
            isActive: true,
        },
        {
            name: "Nurse Chitra Other",
            email: "nurseb@otherphc.test",
            password: hashedPassword,
            role: "paramedic",
            hospital: "Other PHC",
            phone: "9800000003",
            isActive: true,
        },
        {
            name: "Dr. Dev Specialist",
            email: "doctor1@samplehospital.test",
            password: hashedPassword,
            role: "doctor",
            hospital: "Sample Hospital",
            phone: "9800000004",
            isActive: true,
        },
        {
            name: "Dr. Esha Specialist",
            email: "doctor2@samplehospital.test",
            password: hashedPassword,
            role: "doctor",
            hospital: "Sample Hospital",
            phone: "9800000005",
            isActive: true,
        },
        {
            name: "Inactive Nurse Sample",
            email: "inactivenurse@samplephc.test",
            password: hashedPassword,
            role: "paramedic",
            hospital: "Sample PHC",
            phone: "9800000006",
            isActive: false,
        },
        {
            name: "Inactive Doctor Hospital",
            email: "inactivedoctor@samplehospital.test",
            password: hashedPassword,
            role: "doctor",
            hospital: "Sample Hospital",
            phone: "9800000007",
            isActive: false,
        },
        {
            name: "Admin One",
            email: "admin1@televital.test",
            password: hashedPassword,
            role: "admin",
            hospital: "TeleVital administration",
            phone: "9800000008",
            isActive: true,
        },
        {
            name: "Admin Two",
            email: "admin2@televital.test",
            password: hashedPassword,
            role: "admin",
            hospital: "TeleVital administration",
            phone: "9800000009",
            isActive: true,
        },
    ]);

    const [patientWithConsent, patientWithoutConsent] =
        await patientModel.create([
            {
                name: "Meera SentinelPatient",
                age: 42,
                gender: "Female",
                phone: "9811100022",
                address: "14 Banyan Lane, Sample Block",
                bloodGroup: "O+",
                medicalHistory: "Mild hypertension",
                consentGiven: true,
                consentBasis: "patient",
                consentRecordedAt: new Date(),
                consentRecordedBy: nurseA1._id,
                hospital: "Sample PHC",
                createdBy: nurseA1._id,
            },
            {
                name: "Raju NoConsentPatient",
                age: 55,
                gender: "Male",
                phone: "9811100033",
                address: "98 River Road, Sample Block",
                consentGiven: false,
                consentBasis: "patient",
                consentRecordedAt: new Date(),
                consentRecordedBy: nurseA1._id,
                hospital: "Sample PHC",
                createdBy: nurseA1._id,
            },
        ]);

    return {
        password: TEST_PASSWORD,
        users: {
            nurseA1,
            nurseA2,
            nurseB,
            doctor1,
            doctor2,
            inactiveNurse,
            inactiveDoctor,
            admin1,
            admin2,
        },
        patients: {
            patientWithConsent,
            patientWithoutConsent,
        },
    };
}

async function createReferralThroughApi(client, patientId, overrides = {}) {
    const payload = {
        patient: String(patientId),
        symptoms: "Persistent chest tightness and shortness of breath",
        priority: "Urgent",
        redFlags: ["chest_pain"],
        vitals: {
            systolic: 150,
            diastolic: 95,
            heartRate: 102,
        },
        ...overrides,
    };

    const res = await client.post("/api/consultation", payload);
    assert.equal(
        res.status,
        201,
        `Rule broken: creating referral via API failed with ${res.status}: ${JSON.stringify(res.body)}`
    );
    return res.body.consultation;
}

// Mirrors forgotPassword's token creation and SHA-256 storage for reset-password tests
async function createPasswordResetTokenForUser(userId) {
    const plainToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
        .createHash("sha256")
        .update(plainToken)
        .digest("hex");

    await userModel.updateOne(
        { _id: userId },
        {
            $set: {
                resetPasswordToken: hashedToken,
                resetPasswordExpire: new Date(Date.now() + 15 * 60 * 1000),
            },
        }
    );

    return plainToken;
}

module.exports = {
    TEST_PASSWORD,
    seedTestData,
    createReferralThroughApi,
    createPasswordResetTokenForUser,
};
