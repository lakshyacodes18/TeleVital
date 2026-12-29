require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const patientModel = require("../src/models/patient.model");
const { startTestServer, TestClient } = require("./helpers/server");
const { seedTestData } = require("./helpers/seed");

describe("Patient update concurrency and legacy record rules", () => {
    let serverHandle;
    let data;
    let nurseA1Client;
    let nurseA2Client;
    let nurseBClient;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();

        nurseA1Client = new TestClient(serverHandle.baseUrl);
        nurseA2Client = new TestClient(serverHandle.baseUrl);
        nurseBClient = new TestClient(serverHandle.baseUrl);

        assert.equal(
            (await nurseA1Client.login(data.users.nurseA1.email, data.password))
                .status,
            200
        );
        assert.equal(
            (await nurseA2Client.login(data.users.nurseA2.email, data.password))
                .status,
            200
        );
        assert.equal(
            (await nurseBClient.login(data.users.nurseB.email, data.password))
                .status,
            200
        );
    });

    after(async () => {
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    it("two updates from the same loaded version yield 200 then 409, and the first change remains", async () => {
        const createRes = await nurseA1Client.post("/api/patient", {
            name: "Concurrent Patient",
            age: 44,
            gender: "Female",
            phone: "9866600011",
            address: "10 Concurrency Road, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(createRes.status, 201);
        const initial = createRes.body.patient;

        const firstUpdate = await nurseA1Client.put(
            `/api/patient/${initial._id}`,
            {
                address: "First Nurse Edit Address",
                updatedAt: initial.updatedAt,
            }
        );
        assert.equal(
            firstUpdate.status,
            200,
            `Rule broken: first update returned ${firstUpdate.status}`
        );

        const secondUpdate = await nurseA2Client.put(
            `/api/patient/${initial._id}`,
            {
                address: "Second Nurse Stale Edit",
                updatedAt: initial.updatedAt,
            }
        );
        assert.equal(
            secondUpdate.status,
            409,
            `Rule broken: stale update returned ${secondUpdate.status} instead of 409`
        );

        const saved = await patientModel.findById(initial._id).lean();
        assert.equal(saved.address, "First Nurse Edit Address");
    });

    it("missing or invalid updatedAt returns 400 with record unchanged, and another hospital still returns 404", async () => {
        const target = data.patients.patientWithConsent;

        const missingVersion = await nurseA1Client.put(
            `/api/patient/${target._id}`,
            {
                address: "Missing Version Address",
            }
        );
        assert.equal(
            missingVersion.status,
            400,
            `Rule broken: missing updatedAt returned ${missingVersion.status} instead of 400`
        );

        const invalidVersion = await nurseA1Client.put(
            `/api/patient/${target._id}`,
            {
                address: "Invalid Version Address",
                updatedAt: "not-a-valid-date",
            }
        );
        assert.equal(
            invalidVersion.status,
            400,
            `Rule broken: invalid updatedAt returned ${invalidVersion.status} instead of 400`
        );

        const unchanged = await patientModel.findById(target._id).lean();
        assert.equal(unchanged.address, target.address);

        const otherHospitalRes = await nurseBClient.put(
            `/api/patient/${target._id}`,
            {
                address: "Cross Hospital Address",
                updatedAt: target.updatedAt,
            }
        );
        assert.equal(otherHospitalRes.status, 404);
    });

    it("an older patient record without consent fields can still be updated and consent fields stay untouched", async () => {
        const legacyId = new mongoose.Types.ObjectId();
        const legacyUpdatedAt = new Date("2025-01-01T00:00:00.000Z");

        await patientModel.collection.insertOne({
            _id: legacyId,
            name: "Legacy NoConsent Patient",
            age: 60,
            gender: "Male",
            phone: "9866600022",
            address: "Old Legacy Address",
            hospital: "Sample PHC",
            createdBy: data.users.nurseA1._id,
            createdAt: legacyUpdatedAt,
            updatedAt: legacyUpdatedAt,
        });

        const updateRes = await nurseA1Client.put(`/api/patient/${legacyId}`, {
            address: "Updated Legacy Address",
            updatedAt: legacyUpdatedAt.toISOString(),
        });
        assert.equal(
            updateRes.status,
            200,
            `Rule broken: legacy patient update returned ${updateRes.status}`
        );

        const updatedDoc = await patientModel.findById(legacyId).lean();
        assert.equal(updatedDoc.address, "Updated Legacy Address");
        assert.equal(updatedDoc.consentGiven, undefined);
        assert.equal(updatedDoc.consentBasis, undefined);
    });
});
