require("./helpers/testEnv");

const crypto = require("crypto");
const http = require("http");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const inviteModel = require("../src/models/invite.model");
const userModel = require("../src/models/user.model");
const socketAuth = require("../src/socket/socketAuth");
const {
    disconnectUser,
    getIO,
    initializeSocket,
} = require("../src/socket/socket");
const { startTestServer, TestClient } = require("./helpers/server");
const {
    createPasswordResetTokenForUser,
    seedTestData,
} = require("./helpers/seed");

const SAMPLE_OBJECT_ID = "507f1f77bcf86cd799439011";

function runSocketAuth(cookieHeader) {
    const fakeSocket = {
        handshake: {
            headers: cookieHeader !== undefined ? { cookie: cookieHeader } : {},
        },
    };

    return new Promise((resolve) => {
        socketAuth(fakeSocket, (err) => {
            resolve({ err: err || null, socket: fakeSocket });
        });
    });
}

describe("Admin foundation rules", () => {
    let serverHandle;
    let data;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();
    });

    after(async () => {
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    it("after a password reset, a cookie issued before the reset gets 401 and a fresh login works", async () => {
        const oldClient = new TestClient(serverHandle.baseUrl);
        const oldLogin = await oldClient.login(
            data.users.nurseA2.email,
            data.password
        );
        assert.equal(oldLogin.status, 200);
        assert.equal(
            (await oldClient.get("/api/auth/profile")).status,
            200
        );

        // Advance at least 1 whole second so JWT iat (in seconds) precedes passwordChangedAt
        await new Promise((resolve) => setTimeout(resolve, 1100));

        const resetToken = await createPasswordResetTokenForUser(
            data.users.nurseA2._id
        );
        const newPassword = "NewStrongPassword!2026";
        const resetRes = await oldClient.post(
            `/api/auth/reset-password/${resetToken}`,
            { password: newPassword }
        );
        assert.equal(
            resetRes.status,
            200,
            `Rule broken: valid reset returned ${resetRes.status}`
        );

        const oldCookieProfile = await oldClient.get("/api/auth/profile");
        assert.equal(
            oldCookieProfile.status,
            401,
            `Rule broken: pre-reset cookie still worked after password reset (${oldCookieProfile.status})`
        );

        const freshClient = new TestClient(serverHandle.baseUrl);
        const freshLogin = await freshClient.login(
            data.users.nurseA2.email,
            newPassword
        );
        assert.equal(
            freshLogin.status,
            200,
            "Rule broken: user could not log in with new password after reset"
        );

        const freshProfile = await freshClient.get("/api/auth/profile");
        assert.equal(
            freshProfile.status,
            200,
            "Rule broken: fresh cookie rejected after password reset"
        );

        for (const forbidden of [
            "password",
            "passwordChangedAt",
            "resetPasswordToken",
            "resetPasswordExpire",
        ]) {
            assert.ok(
                !(forbidden in freshLogin.body.user) &&
                    !freshLogin.rawText.includes(forbidden),
                `Rule broken: login response exposed "${forbidden}"`
            );
            assert.ok(
                !(forbidden in freshProfile.body.user) &&
                    !freshProfile.rawText.includes(forbidden),
                `Rule broken: /api/auth/profile exposed "${forbidden}"`
            );
        }
    });

    it("a token issued before passwordChangedAt is rejected by socketAuth and accepted after a new login", async () => {
        const targetDoctor = data.users.doctor2;
        const issuedBeforeSeconds = Math.floor(Date.now() / 1000) - 10;

        await userModel.updateOne(
            { _id: targetDoctor._id },
            { $set: { passwordChangedAt: new Date() } }
        );

        const oldToken = jwt.sign(
            {
                id: targetDoctor._id,
                role: targetDoctor.role,
                iat: issuedBeforeSeconds,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        const oldSocketRes = await runSocketAuth(`token=${oldToken}`);
        assert.ok(
            oldSocketRes.err instanceof Error,
            "Rule broken: socketAuth accepted token issued before passwordChangedAt"
        );

        const freshClient = new TestClient(serverHandle.baseUrl);
        const freshLogin = await freshClient.login(
            targetDoctor.email,
            data.password
        );
        assert.equal(freshLogin.status, 200);

        const freshSocketRes = await runSocketAuth(freshClient.cookie);
        assert.equal(
            freshSocketRes.err,
            null,
            "Rule broken: socketAuth rejected fresh token obtained after passwordChangedAt"
        );
    });

    it("resetPassword refuses an inactive user with the generic message and does not change the password", async () => {
        const inactiveUser = data.users.inactiveNurse;
        const beforeDoc = await userModel.findById(inactiveUser._id);
        const resetToken = await createPasswordResetTokenForUser(
            inactiveUser._id
        );

        const client = new TestClient(serverHandle.baseUrl);
        const res = await client.post(
            `/api/auth/reset-password/${resetToken}`,
            { password: "AttemptedNewPassword!2026" }
        );

        assert.equal(
            res.status,
            400,
            `Rule broken: inactive user resetPassword returned ${res.status} instead of 400`
        );
        assert.equal(
            res.body?.message,
            "Reset link is invalid or has expired.",
            "Rule broken: inactive user resetPassword did not return generic invalid-link message"
        );

        const afterDoc = await userModel.findById(inactiveUser._id);
        assert.equal(
            afterDoc.password,
            beforeDoc.password,
            "Rule broken: inactive user password hash changed during rejected reset"
        );
        assert.ok(
            await bcrypt.compare(data.password, afterDoc.password),
            "Rule broken: original password hash was modified"
        );
    });

    it("password policy rejects whitespace-only, 7 characters, and 73 bytes on reset and invite accept, while accepting a normal password", async () => {
        const anonClient = new TestClient(serverHandle.baseUrl);

        // 1. Test password policy on resetPassword
        const resetToken = await createPasswordResetTokenForUser(
            data.users.nurseA1._id
        );
        const resetBadPasswords = [
            ["        ", "whitespace-only"],
            ["Short12", "7 characters"],
            ["a".repeat(73), "73 bytes"],
        ];

        for (const [badPassword, label] of resetBadPasswords) {
            const res = await anonClient.post(
                `/api/auth/reset-password/${resetToken}`,
                { password: badPassword }
            );
            assert.equal(
                res.status,
                400,
                `Rule broken: resetPassword allowed ${label} (${res.status})`
            );
            if (label === "73 bytes") {
                assert.equal(
                    res.body?.message,
                    "Password is too long (at most 72 bytes)."
                );
            }
        }

        const goodResetRes = await anonClient.post(
            `/api/auth/reset-password/${resetToken}`,
            { password: "ValidResetPass!2026" }
        );
        assert.equal(
            goodResetRes.status,
            200,
            `Rule broken: valid password failed on reset (${goodResetRes.status})`
        );

        // 2. Test password policy on acceptInvite
        const invitePlainToken = crypto.randomBytes(32).toString("hex");
        const inviteHash = crypto
            .createHash("sha256")
            .update(invitePlainToken)
            .digest("hex");

        await inviteModel.create({
            email: "policy.check@samplephc.test",
            role: "paramedic",
            hospital: "Sample PHC",
            tokenHash: inviteHash,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });

        for (const [badPassword, label] of resetBadPasswords) {
            const res = await anonClient.post("/api/invites/accept", {
                token: invitePlainToken,
                name: "Policy User",
                phone: "9899900099",
                password: badPassword,
            });
            assert.equal(
                res.status,
                400,
                `Rule broken: acceptInvite allowed ${label} (${res.status})`
            );
            if (label === "73 bytes") {
                assert.equal(
                    res.body?.message,
                    "Password is too long (at most 72 bytes)."
                );
            }
        }

        const goodInviteRes = await anonClient.post("/api/invites/accept", {
            token: invitePlainToken,
            name: "Policy User",
            phone: "9899900099",
            password: "ValidInvitePass!2026",
        });
        assert.equal(
            goodInviteRes.status,
            201,
            `Rule broken: valid password failed on invite accept (${goodInviteRes.status})`
        );
    });

    it("a revoked invite returns 404 on both GET and accept", async () => {
        const plainToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto
            .createHash("sha256")
            .update(plainToken)
            .digest("hex");

        await inviteModel.create({
            email: "revoked.user@samplephc.test",
            role: "doctor",
            hospital: "Sample Hospital",
            tokenHash,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            revokedAt: new Date(),
        });

        const client = new TestClient(serverHandle.baseUrl);
        const getRes = await client.get(`/api/invites/${plainToken}`);
        assert.equal(
            getRes.status,
            404,
            `Rule broken: revoked invite returned ${getRes.status} on GET instead of 404`
        );
        assert.equal(
            getRes.body?.message,
            "This invitation link isn't valid anymore."
        );

        const acceptRes = await client.post("/api/invites/accept", {
            token: plainToken,
            name: "Revoked Invite User",
            phone: "9899900088",
            password: "ValidPassword!2026",
        });
        assert.equal(
            acceptRes.status,
            404,
            `Rule broken: revoked invite returned ${acceptRes.status} on accept instead of 404`
        );
        assert.equal(
            acceptRes.body?.message,
            "This invitation link isn't valid anymore."
        );
    });

    it("an admin gets 403 on all patient, consultation, and search routes, 404 on unmounted routes, and no secrets in login", async () => {
        const adminClient = new TestClient(serverHandle.baseUrl);
        const loginRes = await adminClient.login(
            data.users.admin1.email,
            data.password
        );
        assert.equal(
            loginRes.status,
            200,
            `Rule broken: active admin could not log in (${loginRes.status})`
        );
        assert.equal(loginRes.body.user.role, "admin");

        const profileRes = await adminClient.get("/api/auth/profile");
        assert.equal(profileRes.status, 200);

        for (const forbidden of [
            "password",
            "passwordChangedAt",
            "resetPasswordToken",
            "resetPasswordExpire",
        ]) {
            assert.ok(
                !(forbidden in loginRes.body.user) &&
                    !loginRes.rawText.includes(forbidden),
                `Rule broken: admin login response exposed "${forbidden}"`
            );
            assert.ok(
                !(forbidden in profileRes.body.user) &&
                    !profileRes.rawText.includes(forbidden),
                `Rule broken: admin profile response exposed "${forbidden}"`
            );
        }

        const clinicalRoutes = [
            ["POST", "/api/patient", {}],
            ["GET", "/api/patient"],
            ["GET", `/api/patient/${data.patients.patientWithConsent._id}`],
            ["PUT", `/api/patient/${data.patients.patientWithConsent._id}`, {}],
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
            ["GET", "/api/search?q=Meera"],
        ];

        for (const [method, path, body] of clinicalRoutes) {
            const res = await adminClient.json(method, path, body);
            assert.equal(
                res.status,
                403,
                `Rule broken: admin reached clinical route ${method} ${path} with ${res.status} instead of 403`
            );
        }

        for (const path of [
            "/api/audit",
            "/api/analytics/doctor",
            "/api/dashboard/doctor",
            "/api/dashboard/paramedic",
        ]) {
            const res = await adminClient.get(path);
            assert.equal(
                res.status,
                404,
                `Rule broken: unmounted route ${path} returned ${res.status} for admin instead of 404`
            );
        }
    });

    it("disconnectUser does not throw when no socket server has been initialized", () => {
        assert.doesNotThrow(() => {
            disconnectUser(SAMPLE_OBJECT_ID);
            disconnectUser(null);
        }, "Rule broken: disconnectUser threw when Socket.IO was not initialized");
    });

    it("a successful password reset disconnects that user's sockets and a failed reset does not", async () => {
        const socketHttpServer = http.createServer();
        initializeSocket(socketHttpServer);
        const io = getIO();
        const disconnectedRooms = [];
        const originalIn = io.in.bind(io);

        io.in = (room) => {
            const broadcaster = originalIn(room);
            const originalDisconnect =
                broadcaster.disconnectSockets.bind(broadcaster);
            broadcaster.disconnectSockets = (close) => {
                disconnectedRooms.push(room);
                return originalDisconnect(close);
            };
            return broadcaster;
        };

        try {
            const anonClient = new TestClient(serverHandle.baseUrl);
            const failedRes = await anonClient.post(
                "/api/auth/reset-password/nonexistent-reset-token-999",
                { password: "NewValidPassword!2026" }
            );
            assert.equal(failedRes.status, 400);
            assert.deepEqual(
                disconnectedRooms,
                [],
                "Rule broken: failed password reset disconnected sockets"
            );

            const plainToken = await createPasswordResetTokenForUser(
                data.users.nurseA2._id
            );
            const successRes = await anonClient.post(
                `/api/auth/reset-password/${plainToken}`,
                { password: "NewValidPassword!2026" }
            );
            assert.equal(successRes.status, 200);
            assert.deepEqual(
                disconnectedRooms,
                [`user:${String(data.users.nurseA2._id)}`],
                "Rule broken: successful password reset did not disconnect user sockets"
            );
        } finally {
            io.in = originalIn;
            await new Promise((resolve) => io.close(resolve));
        }
    });
});
