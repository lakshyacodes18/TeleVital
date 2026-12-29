require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");
const inviteModel = require("../src/models/invite.model");
const patientModel = require("../src/models/patient.model");
const userModel = require("../src/models/user.model");
const { sendEmail } = require("../src/services/email.service");
const { startTestServer, TestClient } = require("./helpers/server");
const { createReferralThroughApi, seedTestData } = require("./helpers/seed");

const INVALID_FORMAT_TOKEN = "not-a-64-hex-token";
const VALID_HEX_MISSING_TOKEN = "a".repeat(64);

describe("Security hardening and remaining rate limiters", () => {
    let serverHandle;
    let data;
    let anonClient;
    let nurseA1Client;
    let nurseA2Client;
    let doctor1Client;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();

        anonClient = new TestClient(serverHandle.baseUrl);
        nurseA1Client = new TestClient(serverHandle.baseUrl);
        nurseA2Client = new TestClient(serverHandle.baseUrl);
        doctor1Client = new TestClient(serverHandle.baseUrl);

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
            (await doctor1Client.login(data.users.doctor1.email, data.password))
                .status,
            200
        );
    });

    after(async () => {
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    it("mail transport options never set rejectUnauthorized to false", async () => {
        const originalCreateTransport = nodemailer.createTransport;
        let capturedOptions = null;

        nodemailer.createTransport = (options) => {
            capturedOptions = options;
            return {
                sendMail: async () => ({ messageId: "stubbed" }),
            };
        };

        try {
            await sendEmail({
                to: "test@example.com",
                subject: "TLS check",
                html: "<p>Hello</p>",
            });
        } finally {
            nodemailer.createTransport = originalCreateTransport;
        }

        assert.ok(capturedOptions, "Rule broken: createTransport was not called");
        assert.notEqual(
            capturedOptions.tls && capturedOptions.tls.rejectUnauthorized,
            false,
            "Rule broken: email.service.js disables TLS certificate verification (rejectUnauthorized: false)"
        );
    });

    it("non-64-hex tokens on reset, invite check, and invite accept return invalid without querying the database", async () => {
        const originalUserFindOne = userModel.findOne;
        const originalInviteFindOne = inviteModel.findOne;
        const originalInviteFindOneAndUpdate = inviteModel.findOneAndUpdate;

        let userFindOneCalls = 0;
        let inviteFindOneCalls = 0;
        let inviteUpdateCalls = 0;

        userModel.findOne = function (...args) {
            userFindOneCalls += 1;
            return originalUserFindOne.apply(this, args);
        };
        inviteModel.findOne = function (...args) {
            inviteFindOneCalls += 1;
            return originalInviteFindOne.apply(this, args);
        };
        inviteModel.findOneAndUpdate = function (...args) {
            inviteUpdateCalls += 1;
            return originalInviteFindOneAndUpdate.apply(this, args);
        };

        try {
            const resetRes = await anonClient.post(
                `/api/auth/reset-password/${INVALID_FORMAT_TOKEN}`,
                { password: "ValidPassword!2026" }
            );
            assert.equal(resetRes.status, 400);
            assert.equal(
                resetRes.body.message,
                "Reset link is invalid or has expired."
            );
            assert.equal(
                userFindOneCalls,
                0,
                "Rule broken: resetPassword queried DB for non-64-hex token"
            );

            const checkRes = await anonClient.get(
                `/api/invites/${INVALID_FORMAT_TOKEN}`
            );
            assert.equal(checkRes.status, 404);
            assert.equal(
                checkRes.body.message,
                "This invitation link isn't valid anymore."
            );
            assert.equal(
                inviteFindOneCalls,
                0,
                "Rule broken: checkInvite queried DB for non-64-hex token"
            );

            const acceptRes = await anonClient.post("/api/invites/accept", {
                token: INVALID_FORMAT_TOKEN,
                name: "Bad Token User",
                phone: "9800000099",
                password: "ValidPassword!2026",
            });
            assert.equal(acceptRes.status, 404);
            assert.equal(
                acceptRes.body.message,
                "This invitation link isn't valid anymore."
            );
            assert.equal(
                inviteUpdateCalls,
                0,
                "Rule broken: acceptInvite queried DB for non-64-hex token"
            );
        } finally {
            userModel.findOne = originalUserFindOne;
            inviteModel.findOne = originalInviteFindOne;
            inviteModel.findOneAndUpdate = originalInviteFindOneAndUpdate;
        }
    });

    it("GET /api/consultation/:id omits doctor.phone while keeping paramedic.phone for the specialist", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Phone Scrub Patient",
            age: 38,
            gender: "Female",
            phone: "9877700011",
            address: "11 Scrub Lane, Sample Block",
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

        const nurseView = await nurseA1Client.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(nurseView.status, 200);
        assert.ok(nurseView.body.consultation.doctor);
        assert.equal(
            "phone" in nurseView.body.consultation.doctor,
            false,
            "Rule broken: GET /api/consultation/:id exposed doctor.phone"
        );

        const doctorView = await doctor1Client.get(
            `/api/consultation/${referral._id}`
        );
        assert.equal(doctorView.status, 200);
        assert.equal(
            doctorView.body.consultation.paramedic.phone,
            data.users.nurseA1.phone
        );
        assert.equal(
            "phone" in doctorView.body.consultation.doctor,
            false,
            "Rule broken: GET /api/consultation/:id exposed doctor.phone to specialist"
        );
    });

    it("a forced database error carrying a marker value does not put the marker in console.error", async () => {
        const marker = "SECRET_DB_MARKER_9911";
        const originalPatientFind = patientModel.find;
        const originalConsoleError = console.error;
        const errorLogs = [];

        patientModel.find = () => {
            throw Object.assign(new Error(`E11000 dup key ${marker}`), {
                name: "MongoServerError",
                code: 11000,
            });
        };
        console.error = (...args) => {
            errorLogs.push(args.map(String).join(" "));
        };

        let res;
        try {
            res = await nurseA1Client.get("/api/patient");
        } finally {
            patientModel.find = originalPatientFind;
            console.error = originalConsoleError;
        }

        assert.equal(res.status, 500);
        assert.ok(errorLogs.length > 0);
        for (const line of errorLogs) {
            assert.ok(
                !line.includes(marker),
                `Rule broken: console.error leaked marker value: "${line}"`
            );
        }
    });

    it("forgotPasswordLimiter, inviteLimiter, and searchLimiter each return 429 at their current limits", async () => {
        for (let i = 1; i <= 5; i += 1) {
            const res = await anonClient.post("/api/auth/forgot-password", {
                email: "nobody@example.com",
            });
            assert.equal(
                res.status,
                200,
                `Rule broken: forgot-password #${i} returned ${res.status} instead of 200`
            );
        }
        const sixthForgot = await anonClient.post("/api/auth/forgot-password", {
            email: "nobody@example.com",
        });
        assert.equal(sixthForgot.status, 429);

        // Test 2 already made 2 /api/invites/* requests from the same IP against the 30-request limit.
        for (let i = 1; i <= 28; i += 1) {
            const res = await anonClient.get(
                `/api/invites/${VALID_HEX_MISSING_TOKEN}`
            );
            assert.equal(
                res.status,
                404,
                `Rule broken: invite check #${i} returned ${res.status} instead of 404`
            );
        }
        const thirtyFirstInvite = await anonClient.get(
            `/api/invites/${VALID_HEX_MISSING_TOKEN}`
        );
        assert.equal(thirtyFirstInvite.status, 429);

        for (let i = 1; i <= 120; i += 1) {
            const res = await nurseA2Client.get("/api/search?q=Meera");
            assert.equal(
                res.status,
                200,
                `Rule broken: search #${i} returned ${res.status} instead of 200`
            );
        }
        const search121 = await nurseA2Client.get("/api/search?q=Meera");
        assert.equal(search121.status, 429);
    });
});
