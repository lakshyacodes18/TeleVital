require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const auditModel = require("../src/models/audit.model");
const consultationModel = require("../src/models/consultation.model");
const notificationModel = require("../src/models/notification.model");
const { startTestServer, TestClient } = require("./helpers/server");
const { createReferralThroughApi, seedTestData } = require("./helpers/seed");

const UNKNOWN_OBJECT_ID = "507f1f77bcf86cd799439011";

describe("Release a referral back to the queue", () => {
    let serverHandle;
    let data;
    let anonClient;
    let nurseA1Client;
    let doctor1Client;
    let doctor2Client;
    let admin1Client;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();

        anonClient = new TestClient(serverHandle.baseUrl);
        nurseA1Client = new TestClient(serverHandle.baseUrl);
        doctor1Client = new TestClient(serverHandle.baseUrl);
        doctor2Client = new TestClient(serverHandle.baseUrl);
        admin1Client = new TestClient(serverHandle.baseUrl);

        assert.equal(
            (await nurseA1Client.login(data.users.nurseA1.email, data.password))
                .status,
            200
        );
        assert.equal(
            (await doctor1Client.login(data.users.doctor1.email, data.password))
                .status,
            200
        );
        assert.equal(
            (await doctor2Client.login(data.users.doctor2.email, data.password))
                .status,
            200
        );
        assert.equal(
            (await admin1Client.login(data.users.admin1.email, data.password))
                .status,
            200
        );
    });

    after(async () => {
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    it("accepting doctor can release, returning case to Waiting with cleared doctor and timestamps, audit entry, and nurse alert", async () => {
        const referral = await createReferralThroughApi(
            nurseA1Client,
            data.patients.patientWithConsent._id
        );
        const originalPriority = referral.priority;
        const originalCreatedAt = new Date(referral.createdAt).getTime();

        const acceptRes = await doctor1Client.patch(
            `/api/consultation/${referral._id}/accept`
        );
        assert.equal(acceptRes.status, 200);

        const releaseRes = await doctor1Client.patch(
            `/api/consultation/${referral._id}/release`,
            { reason: "unavailable" }
        );
        assert.equal(
            releaseRes.status,
            200,
            `Rule broken: accepting doctor release returned ${releaseRes.status}`
        );

        const releasedDoc = await consultationModel
            .findById(referral._id)
            .lean();
        assert.equal(releasedDoc.status, "Waiting");
        assert.equal(releasedDoc.doctor, null);
        assert.equal(releasedDoc.assignedAt, null);
        assert.equal(releasedDoc.startedAt, null);
        assert.equal(releasedDoc.priority, originalPriority);
        assert.equal(
            new Date(releasedDoc.createdAt).getTime(),
            originalCreatedAt
        );

        // Appears in /waiting minimised
        const waitingRes = await doctor2Client.get("/api/consultation/waiting");
        assert.equal(waitingRes.status, 200);
        const waitingItem = waitingRes.body.waitingConsultations.find(
            (item) => String(item.id) === String(referral._id)
        );
        assert.ok(
            waitingItem,
            "Rule broken: released case did not appear in /waiting"
        );
        const waitingRaw = JSON.stringify(waitingItem);
        assert.ok(
            !waitingRaw.includes(data.patients.patientWithConsent.name) &&
                !waitingRaw.includes(data.patients.patientWithConsent.phone) &&
                !waitingRaw.includes(data.patients.patientWithConsent.address) &&
                !waitingRaw.includes(data.users.nurseA1.name),
            "Rule broken: released case in /waiting leaked identity"
        );

        // Former doctor gets only the minimised view
        const formerDoctorView = await doctor1Client.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(formerDoctorView.status, 200);
        const formerRaw = JSON.stringify(formerDoctorView.body.consultation);
        assert.ok(
            !formerRaw.includes(data.patients.patientWithConsent.name) &&
                !formerRaw.includes(data.patients.patientWithConsent.phone) &&
                !formerRaw.includes(data.patients.patientWithConsent.address) &&
                !formerRaw.includes(data.users.nurseA1.name),
            "Rule broken: former doctor still saw patient or nurse identity after release"
        );

        // Former doctor submitting advice on the released case gets 409 and nothing changes
        const completeAfterRelease = await doctor1Client.patch(
            `/api/consultation/${referral._id}/complete`,
            {
                diagnosis: "Should fail",
                prescription: "Should fail",
                doctorNotes: "Should fail",
            }
        );
        assert.equal(
            completeAfterRelease.status,
            409,
            `Rule broken: former doctor complete on released case returned ${completeAfterRelease.status} instead of 409`
        );
        const afterFailedComplete = await consultationModel
            .findById(referral._id)
            .lean();
        assert.equal(afterFailedComplete.status, "Waiting");
        assert.equal(afterFailedComplete.diagnosis, undefined);

        // Audit entry: exactly one CONSULTATION_RELEASED with metadata.reason and no names
        const releaseAudits = await auditModel
            .find({
                consultation: referral._id,
                action: "CONSULTATION_RELEASED",
            })
            .lean();
        assert.equal(
            releaseAudits.length,
            1,
            `Rule broken: expected 1 CONSULTATION_RELEASED audit, got ${releaseAudits.length}`
        );
        assert.equal(releaseAudits[0].metadata?.reason, "unavailable");
        const auditRaw = JSON.stringify(releaseAudits[0]);
        for (const name of [
            data.patients.patientWithConsent.name,
            data.users.doctor1.name,
            data.users.nurseA1.name,
        ]) {
            assert.ok(
                !auditRaw.includes(name),
                `Rule broken: CONSULTATION_RELEASED audit leaked "${name}"`
            );
        }

        // Referring nurse gets one alert with no names
        const releaseNotifications = await notificationModel
            .find({
                consultation: referral._id,
                recipient: data.users.nurseA1._id,
                type: "CONSULTATION_RELEASED",
            })
            .lean();
        assert.equal(
            releaseNotifications.length,
            1,
            `Rule broken: expected 1 CONSULTATION_RELEASED notification, got ${releaseNotifications.length}`
        );
        const notifRaw = JSON.stringify(releaseNotifications[0]);
        for (const name of [
            data.patients.patientWithConsent.name,
            data.users.doctor1.name,
            data.users.nurseA1.name,
        ]) {
            assert.ok(
                !notifRaw.includes(name),
                `Rule broken: CONSULTATION_RELEASED notification leaked "${name}"`
            );
        }

        // Another doctor can accept it
        const secondAccept = await doctor2Client.patch(
            `/api/consultation/${referral._id}/accept`
        );
        assert.equal(
            secondAccept.status,
            200,
            `Rule broken: another doctor could not accept released case (${secondAccept.status})`
        );
    });

    it("blocks release by another doctor, nurse, admin, and logged-out user while leaving the case unchanged", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Release AuthPatient",
            age: 40,
            gender: "Female",
            phone: "9833300011",
            address: "10 Release Lane, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);
        const referral = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );
        assert.equal(
            (await doctor1Client.patch(`/api/consultation/${referral._id}/accept`))
                .status,
            200
        );

        const attempts = [
            [doctor2Client, 403, "another doctor"],
            [nurseA1Client, 403, "nurse"],
            [admin1Client, 403, "admin"],
            [anonClient, 401, "logged out"],
        ];

        for (const [client, expectedStatus, label] of attempts) {
            const res = await client.patch(
                `/api/consultation/${referral._id}/release`,
                { reason: "outside_expertise" }
            );
            assert.equal(
                res.status,
                expectedStatus,
                `Rule broken: ${label} release returned ${res.status} instead of ${expectedStatus}`
            );
        }

        const unchanged = await consultationModel.findById(referral._id).lean();
        assert.equal(unchanged.status, "Accepted");
        assert.equal(String(unchanged.doctor), String(data.users.doctor1._id));

        // Clean up active case for doctor1
        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${referral._id}/complete`,
                    {
                        diagnosis: "Stable",
                        prescription: "Rest",
                        doctorNotes: "Done",
                    }
                )
            ).status,
            200
        );
    });

    it("validates id, reason, double release, and release after complete", async () => {
        assert.equal(
            (
                await doctor1Client.patch("/api/consultation/not-an-id/release", {
                    reason: "unavailable",
                })
            ).status,
            400
        );
        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${UNKNOWN_OBJECT_ID}/release`,
                    { reason: "unavailable" }
                )
            ).status,
            404
        );

        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Release ValidationPatient",
            age: 50,
            gender: "Male",
            phone: "9833300022",
            address: "20 Release Lane, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);
        const referral = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );
        assert.equal(
            (await doctor1Client.patch(`/api/consultation/${referral._id}/accept`))
                .status,
            200
        );

        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${referral._id}/release`,
                    {}
                )
            ).status,
            400
        );
        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${referral._id}/release`,
                    { reason: "invalid_reason" }
                )
            ).status,
            400
        );

        // First release succeeds, second release returns 409
        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${referral._id}/release`,
                    { reason: "accepted_by_mistake" }
                )
            ).status,
            200
        );
        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${referral._id}/release`,
                    { reason: "accepted_by_mistake" }
                )
            ).status,
            409
        );

        // Complete by doctor2, then release returns 409
        assert.equal(
            (await doctor2Client.patch(`/api/consultation/${referral._id}/accept`))
                .status,
            200
        );
        assert.equal(
            (
                await doctor2Client.patch(
                    `/api/consultation/${referral._id}/complete`,
                    {
                        diagnosis: "Resolved",
                        prescription: "None",
                        doctorNotes: "Completed",
                    }
                )
            ).status,
            200
        );
        assert.equal(
            (
                await doctor2Client.patch(
                    `/api/consultation/${referral._id}/release`,
                    { reason: "unavailable" }
                )
            ).status,
            409
        );
    });
});
