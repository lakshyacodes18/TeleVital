require("./helpers/testEnv");

const crypto = require("crypto");
const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const auditModel = require("../src/models/audit.model");
const inviteModel = require("../src/models/invite.model");
const patientModel = require("../src/models/patient.model");
const userModel = require("../src/models/user.model");
const { startTestServer, TestClient } = require("./helpers/server");
const {
    createReferralThroughApi,
    seedTestData,
    TEST_PASSWORD,
} = require("./helpers/seed");

const SAMPLE_OBJECT_ID = "507f1f77bcf86cd799439011";

function todayUtcYmd() {
    return new Date().toISOString().slice(0, 10);
}

describe("Access control, privacy, and workflow invariants", () => {
    let serverHandle;
    let data;
    let anonClient;
    let nurseA1Client;
    let nurseA2Client;
    let nurseBClient;
    let doctor1Client;
    let doctor2Client;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();

        anonClient = new TestClient(serverHandle.baseUrl);
        nurseA1Client = new TestClient(serverHandle.baseUrl);
        nurseA2Client = new TestClient(serverHandle.baseUrl);
        nurseBClient = new TestClient(serverHandle.baseUrl);
        doctor1Client = new TestClient(serverHandle.baseUrl);
        doctor2Client = new TestClient(serverHandle.baseUrl);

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
    });

    after(async () => {
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    it("unauthenticated requests to every protected route return 401", async () => {
        const protectedEndpoints = [
            ["GET", "/api/auth/profile"],
            ["POST", "/api/patient", {}],
            ["GET", "/api/patient"],
            ["GET", `/api/patient/${SAMPLE_OBJECT_ID}`],
            ["PUT", `/api/patient/${SAMPLE_OBJECT_ID}`, {}],
            ["POST", "/api/consultation", {}],
            ["GET", "/api/consultation/waiting"],
            ["GET", "/api/consultation/my"],
            ["GET", "/api/consultation/completed"],
            ["GET", "/api/consultation/my-created"],
            ["GET", "/api/consultation/follow-ups"],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/accept`],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/cancel`],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/follow-up`, {}],
            ["GET", `/api/consultation/${SAMPLE_OBJECT_ID}`],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/complete`, {}],
            ["GET", "/api/search?q=test"],
            ["GET", "/api/notifications"],
            ["PATCH", `/api/notifications/${SAMPLE_OBJECT_ID}/read`],
        ];

        for (const [method, path, body] of protectedEndpoints) {
            const res = await anonClient.json(method, path, body);
            assert.equal(
                res.status,
                401,
                `Rule broken: unauthenticated ${method} ${path} returned ${res.status} instead of 401`
            );
        }
    });

    it("a nurse cannot call doctor routes and a doctor cannot call nurse routes (403)", async () => {
        const doctorOnlyRoutes = [
            ["GET", "/api/consultation/waiting"],
            ["GET", "/api/consultation/my"],
            ["GET", "/api/consultation/completed"],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/accept`],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/complete`, {}],
        ];

        for (const [method, path, body] of doctorOnlyRoutes) {
            const res = await nurseA1Client.json(method, path, body);
            assert.equal(
                res.status,
                403,
                `Rule broken: nurse reached doctor route ${method} ${path} with ${res.status} instead of 403`
            );
        }

        const nurseOnlyRoutes = [
            ["POST", "/api/consultation", {}],
            ["GET", "/api/consultation/my-created"],
            ["GET", "/api/consultation/follow-ups"],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/cancel`],
            ["PATCH", `/api/consultation/${SAMPLE_OBJECT_ID}/follow-up`, {}],
        ];

        for (const [method, path, body] of nurseOnlyRoutes) {
            const res = await doctor1Client.json(method, path, body);
            assert.equal(
                res.status,
                403,
                `Rule broken: doctor reached nurse route ${method} ${path} with ${res.status} instead of 403`
            );
        }
    });

    it("unmounted routes /api/audit, /api/analytics/doctor, /api/dashboard/doctor, and /api/dashboard/paramedic return 404 for both roles", async () => {
        const unmountedRoutes = [
            "/api/audit",
            "/api/analytics/doctor",
            "/api/dashboard/doctor",
            "/api/dashboard/paramedic",
        ];

        for (const path of unmountedRoutes) {
            const nurseRes = await nurseA1Client.get(path);
            assert.equal(
                nurseRes.status,
                404,
                `Rule broken: unmounted route ${path} returned ${nurseRes.status} for nurse instead of 404`
            );

            const doctorRes = await doctor1Client.get(path);
            assert.equal(
                doctorRes.status,
                404,
                `Rule broken: unmounted route ${path} returned ${doctorRes.status} for doctor instead of 404`
            );
        }
    });

    it("a nurse from Other PHC cannot list, read, update, search, or create a referral for Sample PHC patients", async () => {
        const target = data.patients.patientWithConsent;

        const listRes = await nurseBClient.get("/api/patient");
        assert.equal(listRes.status, 200);
        assert.equal(
            listRes.body.patients.length,
            0,
            "Rule broken: Other PHC nurse saw Sample PHC patients in patient list"
        );
        assert.ok(
            !listRes.rawText.includes(target.name) &&
                !listRes.rawText.includes(target.phone),
            "Rule broken: Sample PHC patient details leaked in Other PHC list response"
        );

        const getRes = await nurseBClient.get(`/api/patient/${target._id}`);
        assert.equal(
            getRes.status,
            404,
            `Rule broken: Other PHC nurse read Sample PHC patient (${getRes.status})`
        );
        assert.ok(
            !getRes.rawText.includes(target.name) &&
                !getRes.rawText.includes(target.phone),
            "Rule broken: Sample PHC patient details leaked on cross-hospital read"
        );

        const updateRes = await nurseBClient.put(`/api/patient/${target._id}`, {
            name: target.name,
            age: target.age,
            gender: target.gender,
            phone: target.phone,
            address: "Tampered Address",
        });
        assert.equal(
            updateRes.status,
            404,
            `Rule broken: Other PHC nurse updated Sample PHC patient (${updateRes.status})`
        );
        assert.ok(
            !updateRes.rawText.includes(target.name) &&
                !updateRes.rawText.includes(target.phone),
            "Rule broken: Sample PHC patient details leaked on cross-hospital update"
        );

        const searchByNameRes = await nurseBClient.get(
            `/api/search?q=${encodeURIComponent("Meera")}`
        );
        assert.equal(searchByNameRes.status, 200);
        assert.equal(searchByNameRes.body.patients.length, 0);
        assert.ok(
            !searchByNameRes.rawText.includes(target.name) &&
                !searchByNameRes.rawText.includes(target.phone),
            "Rule broken: Other PHC search leaked Sample PHC patient by name"
        );

        const searchByPhoneRes = await nurseBClient.get(
            `/api/search?q=${encodeURIComponent(target.phone)}`
        );
        assert.equal(searchByPhoneRes.status, 200);
        assert.equal(searchByPhoneRes.body.totalResults, 0);
        assert.equal(searchByPhoneRes.body.patients.length, 0);
        // Check patients array and verify consultations key is absent
        assert.ok(
            !("consultations" in searchByPhoneRes.body),
            "Rule broken: /api/search still returned a consultations key"
        );
        const phoneSearchPayload = JSON.stringify(
            searchByPhoneRes.body.patients
        );
        assert.ok(
            !phoneSearchPayload.includes(target.name) &&
                !phoneSearchPayload.includes(target.phone),
            "Rule broken: Other PHC search leaked Sample PHC patient by phone"
        );

        const referralRes = await nurseBClient.post("/api/consultation", {
            patient: String(target._id),
            symptoms: "Cross hospital referral attempt",
            priority: "Urgent",
        });
        assert.equal(
            referralRes.status,
            404,
            `Rule broken: Other PHC nurse created referral for Sample PHC patient (${referralRes.status})`
        );
        assert.ok(
            !referralRes.rawText.includes(target.name) &&
                !referralRes.rawText.includes(target.phone),
            "Rule broken: Sample PHC patient details leaked on cross-hospital referral attempt"
        );
    });

    it("a nurse from Sample PHC can see the same hospital patients and referrals created by a colleague", async () => {
        const target = data.patients.patientWithConsent;

        const colleaguePatients = await nurseA2Client.get("/api/patient");
        assert.equal(colleaguePatients.status, 200);
        assert.ok(
            colleaguePatients.body.patients.some(
                (p) => String(p._id) === String(target._id)
            ),
            "Rule broken: Sample PHC colleague could not list Sample PHC patient"
        );

        const colleagueProfile = await nurseA2Client.get(
            `/api/patient/${target._id}`
        );
        assert.equal(
            colleagueProfile.status,
            200,
            "Rule broken: Sample PHC colleague could not read Sample PHC patient"
        );

        const colleagueSearch = await nurseA2Client.get(
            `/api/search?q=${encodeURIComponent("Meera")}`
        );
        assert.equal(colleagueSearch.status, 200);
        assert.ok(
            colleagueSearch.body.patients.some(
                (p) => String(p._id) === String(target._id)
            ),
            "Rule broken: Sample PHC colleague could not find Sample PHC patient in search"
        );

        const referral = await createReferralThroughApi(
            nurseA1Client,
            target._id
        );

        const colleagueCases = await nurseA2Client.get(
            "/api/consultation/my-created"
        );
        assert.equal(colleagueCases.status, 200);
        assert.ok(
            colleagueCases.body.consultations.some(
                (c) => String(c._id) === String(referral._id)
            ),
            "Rule broken: Sample PHC colleague could not see referral created in her hospital"
        );

        const colleagueCaseDetail = await nurseA2Client.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(
            colleagueCaseDetail.status,
            200,
            "Rule broken: Sample PHC colleague could not view hospital referral detail"
        );

        // Clean up active referral so subsequent tests start cleanly
        assert.equal(
            (await nurseA1Client.patch(`/api/consultation/${referral._id}/cancel`))
                .status,
            200
        );
    });

    it("a referral cannot be created without patient consent or with legacy priority High", async () => {
        const noConsentRes = await nurseA1Client.post("/api/consultation", {
            patient: String(data.patients.patientWithoutConsent._id),
            symptoms: "Fever for two days",
            priority: "Routine",
        });
        assert.equal(
            noConsentRes.status,
            400,
            `Rule broken: patient without consent yielded ${noConsentRes.status} instead of 400`
        );

        const legacyPriorityRes = await nurseA1Client.post("/api/consultation", {
            patient: String(data.patients.patientWithConsent._id),
            symptoms: "Fever for two days",
            priority: "High",
        });
        assert.equal(
            legacyPriorityRes.status,
            400,
            `Rule broken: legacy priority "High" yielded ${legacyPriorityRes.status} instead of 400`
        );
    });

    it("the doctor waiting list and minimised case view contain no patient name, phone, address, or nurse name", async () => {
        const target = data.patients.patientWithConsent;
        const referral = await createReferralThroughApi(
            nurseA1Client,
            target._id
        );

        const waitingRes = await doctor1Client.get("/api/consultation/waiting");
        assert.equal(waitingRes.status, 200);
        const waitingJson = waitingRes.rawText;

        const minCaseRes = await doctor1Client.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(minCaseRes.status, 200);
        const minCaseJson = minCaseRes.rawText;

        const forbiddenStrings = [
            target.name,
            target.phone,
            target.address,
            data.users.nurseA1.name,
        ];

        for (const text of forbiddenStrings) {
            assert.ok(
                !waitingJson.includes(text),
                `Rule broken: /waiting leaked sensitive field "${text}"`
            );
            assert.ok(
                !minCaseJson.includes(text),
                `Rule broken: pre-accept GET /consultation/:id leaked sensitive field "${text}"`
            );
        }

        assert.equal(
            (await nurseA1Client.patch(`/api/consultation/${referral._id}/cancel`))
                .status,
            200
        );
    });

    it("two doctors accepting at the same time yield one 200 and one 409, and afterwards only the accepting doctor can read the case", async () => {
        const patient = await patientModel.create({
            name: "Kavita RacePatient",
            age: 34,
            gender: "Female",
            phone: "9811100044",
            address: "55 Neem Street",
            consentGiven: true,
            consentBasis: "patient",
            consentRecordedAt: new Date(),
            consentRecordedBy: data.users.nurseA1._id,
            hospital: "Sample PHC",
            createdBy: data.users.nurseA1._id,
        });

        const referral = await createReferralThroughApi(
            nurseA1Client,
            patient._id
        );

        const [res1, res2] = await Promise.all([
            doctor1Client.patch(`/api/consultation/${referral._id}/accept`),
            doctor2Client.patch(`/api/consultation/${referral._id}/accept`),
        ]);

        const statuses = [res1.status, res2.status].sort((a, b) => a - b);
        assert.deepEqual(
            statuses,
            [200, 409],
            `Rule broken: concurrent accept returned [${res1.status}, ${res2.status}] instead of one 200 and one 409`
        );

        const winnerClient = res1.status === 200 ? doctor1Client : doctor2Client;
        const loserClient = res1.status === 200 ? doctor2Client : doctor1Client;

        const winnerRead = await winnerClient.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(
            winnerRead.status,
            200,
            "Rule broken: accepting doctor could not read accepted consultation"
        );

        const loserRead = await loserClient.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(
            loserRead.status,
            403,
            `Rule broken: non-assigned doctor received ${loserRead.status} instead of 403`
        );

        // Nurse cannot cancel after a specialist has accepted
        const cancelAfterAccept = await nurseA1Client.patch(
            `/api/consultation/${referral._id}/cancel`
        );
        assert.equal(
            cancelAfterAccept.status,
            404,
            `Rule broken: nurse cancelled an already accepted referral (${cancelAfterAccept.status})`
        );
    });

    it("a nurse can cancel only while Waiting and only within her hospital", async () => {
        const patient = await patientModel.create({
            name: "Suman CancelPatient",
            age: 60,
            gender: "Female",
            phone: "9811100055",
            address: "71 Temple Road",
            consentGiven: true,
            consentBasis: "patient",
            consentRecordedAt: new Date(),
            consentRecordedBy: data.users.nurseA1._id,
            hospital: "Sample PHC",
            createdBy: data.users.nurseA1._id,
        });

        const referral = await createReferralThroughApi(
            nurseA1Client,
            patient._id
        );

        const otherHospitalCancel = await nurseBClient.patch(
            `/api/consultation/${referral._id}/cancel`
        );
        assert.equal(
            otherHospitalCancel.status,
            404,
            `Rule broken: Other PHC nurse cancelled Sample PHC referral (${otherHospitalCancel.status})`
        );

        const validCancel = await nurseA1Client.patch(
            `/api/consultation/${referral._id}/cancel`
        );
        assert.equal(
            validCancel.status,
            200,
            `Rule broken: Same-hospital nurse failed to cancel Waiting referral (${validCancel.status})`
        );

        const secondCancel = await nurseA1Client.patch(
            `/api/consultation/${referral._id}/cancel`
        );
        assert.equal(
            secondCancel.status,
            404,
            `Rule broken: Cancelled referral could be cancelled twice (${secondCancel.status})`
        );
    });

    it("GET /api/auth/profile and login responses contain no password, resetPasswordToken, or resetPasswordExpire", async () => {
        const freshClient = new TestClient(serverHandle.baseUrl);
        const loginRes = await freshClient.login(
            data.users.nurseA1.email,
            data.password
        );
        assert.equal(loginRes.status, 200);

        const profileRes = await freshClient.get("/api/auth/profile");
        assert.equal(profileRes.status, 200);

        for (const forbiddenKey of [
            "password",
            "resetPasswordToken",
            "resetPasswordExpire",
        ]) {
            assert.ok(
                !(forbiddenKey in loginRes.body.user) &&
                    !loginRes.rawText.includes(forbiddenKey),
                `Rule broken: login response exposed "${forbiddenKey}"`
            );
            assert.ok(
                !(forbiddenKey in profileRes.body.user) &&
                    !profileRes.rawText.includes(forbiddenKey),
                `Rule broken: /api/auth/profile exposed "${forbiddenKey}"`
            );
        }
    });

    it("invalid ids on accept, complete, and notification read return 400", async () => {
        const invalidAccept = await doctor1Client.patch(
            "/api/consultation/not-a-valid-id/accept"
        );
        assert.equal(
            invalidAccept.status,
            400,
            `Rule broken: invalid ID on accept returned ${invalidAccept.status} instead of 400`
        );

        const invalidComplete = await doctor1Client.patch(
            "/api/consultation/not-a-valid-id/complete",
            {
                diagnosis: "Viral fever",
                prescription: "Rest and fluids",
            }
        );
        assert.equal(
            invalidComplete.status,
            400,
            `Rule broken: invalid ID on complete returned ${invalidComplete.status} instead of 400`
        );

        const invalidNotification = await nurseA1Client.patch(
            "/api/notifications/not-a-valid-id/read"
        );
        assert.equal(
            invalidNotification.status,
            400,
            `Rule broken: invalid ID on notification read returned ${invalidNotification.status} instead of 400`
        );
    });

    it("notification text contains no patient name and follow-up outcome is single-use within the same hospital", async () => {
        const patient = await patientModel.create({
            name: "Leela FollowUpUniqueName",
            age: 48,
            gender: "Female",
            phone: "9811100066",
            address: "22 Canal Bank",
            consentGiven: true,
            consentBasis: "patient",
            consentRecordedAt: new Date(),
            consentRecordedBy: data.users.nurseA1._id,
            hospital: "Sample PHC",
            createdBy: data.users.nurseA1._id,
        });

        const referral = await createReferralThroughApi(
            nurseA1Client,
            patient._id
        );

        const acceptRes = await doctor1Client.patch(
            `/api/consultation/${referral._id}/accept`
        );
        assert.equal(acceptRes.status, 200);

        const completeRes = await doctor1Client.patch(
            `/api/consultation/${referral._id}/complete`,
            {
                diagnosis: "Uncontrolled hypertension",
                prescription: "Continue prescribed dose and monitor BP",
                doctorNotes: "Recheck in clinic",
                followUp: {
                    dueDate: todayUtcYmd(),
                    instruction: "Check BP sitting twice",
                },
            }
        );
        assert.equal(completeRes.status, 200);

        const notificationsRes = await nurseA1Client.get("/api/notifications");
        assert.equal(notificationsRes.status, 200);
        assert.ok(
            notificationsRes.body.notifications.length > 0,
            "Rule broken: expected notifications after accept/complete"
        );
        assert.ok(
            !notificationsRes.rawText.includes(patient.name),
            "Rule broken: notification payload leaked patient name"
        );

        const otherHospitalFollowUp = await nurseBClient.patch(
            `/api/consultation/${referral._id}/follow-up`,
            {
                result: "Better",
                note: "Cross-hospital attempt",
            }
        );
        assert.equal(
            otherHospitalFollowUp.status,
            404,
            `Rule broken: Other PHC nurse recorded Sample PHC follow-up (${otherHospitalFollowUp.status})`
        );

        const firstOutcome = await nurseA1Client.patch(
            `/api/consultation/${referral._id}/follow-up`,
            {
                result: "Better",
                note: "BP settled",
            }
        );
        assert.equal(
            firstOutcome.status,
            200,
            `Rule broken: Same-hospital nurse failed to record follow-up (${firstOutcome.status})`
        );

        const secondOutcome = await nurseA2Client.patch(
            `/api/consultation/${referral._id}/follow-up`,
            {
                result: "Worse",
                note: "Duplicate overwrite attempt",
            }
        );
        assert.equal(
            secondOutcome.status,
            404,
            `Rule broken: Follow-up outcome was recorded twice (${secondOutcome.status})`
        );
    });

    it("an invite works once and created account takes email, role, and hospital from the invite rather than request body", async () => {
        const plainToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto
            .createHash("sha256")
            .update(plainToken)
            .digest("hex");

        await inviteModel.create({
            email: "invited.nurse@samplephc.test",
            role: "paramedic",
            hospital: "Sample PHC",
            tokenHash,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });

        const acceptRes = await anonClient.post("/api/invites/accept", {
            token: plainToken,
            name: "Invited Colleague",
            phone: "9899900011",
            password: TEST_PASSWORD,
            role: "doctor",
            hospital: "Spoofed Hospital",
            email: "spoofed@evil.test",
        });
        assert.equal(
            acceptRes.status,
            201,
            `Rule broken: valid invite acceptance failed with ${acceptRes.status}`
        );

        const reuseRes = await anonClient.post("/api/invites/accept", {
            token: plainToken,
            name: "Second Attempt",
            phone: "9899900022",
            password: TEST_PASSWORD,
        });
        assert.equal(
            reuseRes.status,
            404,
            `Rule broken: used invite worked a second time (${reuseRes.status})`
        );

        const createdUser = await userModel.findOne({
            email: "invited.nurse@samplephc.test",
        });
        assert.ok(
            createdUser,
            "Rule broken: user was not created under invite email"
        );
        assert.equal(
            createdUser.role,
            "paramedic",
            "Rule broken: invite accept allowed body to spoof role"
        );
        assert.equal(
            createdUser.hospital,
            "Sample PHC",
            "Rule broken: invite accept allowed body to spoof hospital"
        );
    });

    it("GET /api/search returns patients only with no consultations key and totalResults matching patients.length", async () => {
        const res = await nurseA1Client.get(
            `/api/search?q=${encodeURIComponent("Meera")}`
        );
        assert.equal(res.status, 200);
        assert.ok(
            !("consultations" in res.body),
            "Rule broken: /api/search returned a consultations key"
        );
        assert.equal(
            res.body.totalResults,
            res.body.patients.length,
            "Rule broken: totalResults does not match patients.length"
        );

        const emptyRes = await nurseA1Client.get("/api/search?q=");
        assert.equal(emptyRes.status, 200);
        assert.ok(
            !("consultations" in emptyRes.body),
            "Rule broken: empty /api/search returned a consultations key"
        );
        assert.equal(emptyRes.body.totalResults, 0);
        assert.deepEqual(emptyRes.body.patients, []);
    });

    it("audit logs record all clinical actions without leaking patient or staff names, phones, addresses, or search queries", async () => {
        const auditPatientPayload = {
            name: "Kiran AuditPatient",
            age: 35,
            gender: "Male",
            phone: "9822200044",
            address: "44 Temple Street, Audit Block",
            consentGiven: true,
            consentBasis: "patient",
        };

        const createRes = await nurseA1Client.post(
            "/api/patient",
            auditPatientPayload
        );
        assert.equal(createRes.status, 201);
        const createdPatient = createRes.body.patient;

        const viewRes = await nurseA1Client.get(
            `/api/patient/${createdPatient._id}`
        );
        assert.equal(viewRes.status, 200);

        const updateRes = await nurseA1Client.put(
            `/api/patient/${createdPatient._id}`,
            {
                age: 36,
                medicalHistory: "Updated audit test history",
                updatedAt: createdPatient.updatedAt,
            }
        );
        assert.equal(updateRes.status, 200);

        const searchByNameRes = await nurseA1Client.get(
            `/api/search?q=${encodeURIComponent(auditPatientPayload.name)}`
        );
        assert.equal(searchByNameRes.status, 200);

        const searchByPhoneRes = await nurseA1Client.get(
            `/api/search?q=${encodeURIComponent(auditPatientPayload.phone)}`
        );
        assert.equal(searchByPhoneRes.status, 200);

        const ref1 = await createReferralThroughApi(
            nurseA1Client,
            createdPatient._id
        );
        const acceptRes = await doctor1Client.patch(
            `/api/consultation/${ref1._id}/accept`
        );
        assert.equal(acceptRes.status, 200);

        const completeRes = await doctor1Client.patch(
            `/api/consultation/${ref1._id}/complete`,
            {
                diagnosis: "Stable",
                prescription: "Rest",
                doctorNotes: "Monitor closely",
                followUp: {
                    requested: true,
                    dueDate: todayUtcYmd(),
                    instruction: "Recheck vitals",
                },
            }
        );
        assert.equal(completeRes.status, 200);

        const followUpRes = await nurseA1Client.patch(
            `/api/consultation/${ref1._id}/follow-up`,
            {
                result: "Better",
                note: "Vitals normal",
            }
        );
        assert.equal(followUpRes.status, 200);

        const ref2 = await createReferralThroughApi(
            nurseA1Client,
            createdPatient._id
        );
        const cancelRes = await nurseA1Client.patch(
            `/api/consultation/${ref2._id}/cancel`
        );
        assert.equal(cancelRes.status, 200);

        const expectedActions = [
            "PATIENT_CREATED",
            "PATIENT_VIEWED",
            "PATIENT_UPDATED",
            "PATIENT_SEARCHED",
            "CONSULTATION_CREATED",
            "CONSULTATION_ACCEPTED",
            "CONSULTATION_COMPLETED",
            "CONSULTATION_CANCELLED",
            "FOLLOWUP_RECORDED",
        ];

        const auditDocs = await auditModel
            .find({ action: { $in: expectedActions } })
            .lean();

        const foundActions = new Set(auditDocs.map((doc) => doc.action));
        for (const action of expectedActions) {
            assert.ok(
                foundActions.has(action),
                `Rule broken: missing audit action ${action}`
            );
        }

        const sensitiveStrings = [
            auditPatientPayload.name,
            auditPatientPayload.phone,
            auditPatientPayload.address,
            data.patients.patientWithConsent.name,
            data.patients.patientWithConsent.phone,
            data.patients.patientWithConsent.address,
            data.patients.patientWithoutConsent.name,
            data.patients.patientWithoutConsent.phone,
            data.patients.patientWithoutConsent.address,
            data.users.nurseA1.name,
            data.users.nurseA2.name,
            data.users.nurseB.name,
            data.users.doctor1.name,
            data.users.doctor2.name,
        ];

        for (const entry of auditDocs) {
            const raw = JSON.stringify(entry);
            for (const sensitive of sensitiveStrings) {
                assert.ok(
                    !raw.includes(sensitive),
                    `Rule broken: audit ${entry.action} leaked "${sensitive}"`
                );
            }
        }

        const searchAudits = auditDocs.filter(
            (doc) => doc.action === "PATIENT_SEARCHED"
        );
        assert.ok(
            searchAudits.length >= 2,
            "Rule broken: expected at least 2 PATIENT_SEARCHED audit entries"
        );
        for (const entry of searchAudits) {
            const raw = JSON.stringify(entry);
            assert.ok(
                !raw.includes(auditPatientPayload.name) &&
                    !raw.includes(auditPatientPayload.phone),
                "Rule broken: PATIENT_SEARCHED audit leaked query text or result data"
            );
        }
    });
});
