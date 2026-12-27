require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const auditModel = require("../src/models/audit.model");
const userModel = require("../src/models/user.model");
const { startTestServer, TestClient } = require("./helpers/server");
const {
    createPasswordResetTokenForUser,
    createReferralThroughApi,
    seedTestData,
} = require("./helpers/seed");

const UNKNOWN_OBJECT_ID = "507f1f77bcf86cd799439011";

describe("Admin API routes, scoping, privacy, and audits", () => {
    let serverHandle;
    let data;
    let anonClient;
    let admin1Client;
    let nurseA1Client;
    let nurseA2Client;
    let doctor1Client;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();

        anonClient = new TestClient(serverHandle.baseUrl);
        admin1Client = new TestClient(serverHandle.baseUrl);
        nurseA1Client = new TestClient(serverHandle.baseUrl);
        nurseA2Client = new TestClient(serverHandle.baseUrl);
        doctor1Client = new TestClient(serverHandle.baseUrl);

        assert.equal(
            (await admin1Client.login(data.users.admin1.email, data.password))
                .status,
            200
        );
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

    it("every /api/admin route returns 401 when logged out and 403 for a nurse and for a doctor", async () => {
        const adminRoutes = [
            ["GET", "/api/admin/users"],
            ["PATCH", `/api/admin/users/${UNKNOWN_OBJECT_ID}/status`, { isActive: false }],
            ["POST", `/api/admin/users/${UNKNOWN_OBJECT_ID}/reset-link`],
            ["GET", "/api/admin/invites"],
            [
                "POST",
                "/api/admin/invites",
                { email: "x@sample.test", role: "doctor", hospital: "Sample Hospital" },
            ],
            ["PATCH", `/api/admin/invites/${UNKNOWN_OBJECT_ID}/revoke`],
        ];

        for (const [method, path, body] of adminRoutes) {
            const unauthRes = await anonClient.json(method, path, body);
            assert.equal(
                unauthRes.status,
                401,
                `Rule broken: logged-out ${method} ${path} returned ${unauthRes.status} instead of 401`
            );

            const nurseRes = await nurseA1Client.json(method, path, body);
            assert.equal(
                nurseRes.status,
                403,
                `Rule broken: nurse reached ${method} ${path} with ${nurseRes.status} instead of 403`
            );

            const doctorRes = await doctor1Client.json(method, path, body);
            assert.equal(
                doctorRes.status,
                403,
                `Rule broken: doctor reached ${method} ${path} with ${doctorRes.status} instead of 403`
            );
        }
    });

    it("the admin user list never contains password, passwordChangedAt, resetPasswordToken, resetPasswordExpire, or tokenHash", async () => {
        const res = await admin1Client.get("/api/admin/users");
        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body.users) && res.body.users.length > 0);

        for (const forbidden of [
            "password",
            "passwordChangedAt",
            "resetPasswordToken",
            "resetPasswordExpire",
            "tokenHash",
        ]) {
            assert.ok(
                !res.rawText.includes(forbidden),
                `Rule broken: /api/admin/users exposed "${forbidden}"`
            );
        }
    });

    it("an admin cannot deactivate themselves or another admin (403), and gets 404 for unknown id and 400 for bad id", async () => {
        const selfRes = await admin1Client.patch(
            `/api/admin/users/${data.users.admin1._id}/status`,
            { isActive: false }
        );
        assert.equal(
            selfRes.status,
            403,
            `Rule broken: admin self-deactivation returned ${selfRes.status} instead of 403`
        );

        const otherAdminRes = await admin1Client.patch(
            `/api/admin/users/${data.users.admin2._id}/status`,
            { isActive: false }
        );
        assert.equal(
            otherAdminRes.status,
            403,
            `Rule broken: admin deactivation of another admin returned ${otherAdminRes.status} instead of 403`
        );

        const missingRes = await admin1Client.patch(
            `/api/admin/users/${UNKNOWN_OBJECT_ID}/status`,
            { isActive: false }
        );
        assert.equal(
            missingRes.status,
            404,
            `Rule broken: unknown user id returned ${missingRes.status} instead of 404`
        );

        const badIdRes = await admin1Client.patch(
            "/api/admin/users/not-valid-object-id/status",
            { isActive: false }
        );
        assert.equal(
            badIdRes.status,
            400,
            `Rule broken: bad user id returned ${badIdRes.status} instead of 400`
        );
    });

    it("deactivating a doctor with an accepted unfinished case is refused with 409; after completing the case it succeeds", async () => {
        const referral = await createReferralThroughApi(
            nurseA1Client,
            data.patients.patientWithConsent._id
        );

        const acceptRes = await doctor1Client.patch(
            `/api/consultation/${referral._id}/accept`
        );
        assert.equal(acceptRes.status, 200);

        const blockedDeactivate = await admin1Client.patch(
            `/api/admin/users/${data.users.doctor1._id}/status`,
            { isActive: false }
        );
        assert.equal(
            blockedDeactivate.status,
            409,
            `Rule broken: doctor with Accepted case was deactivated (${blockedDeactivate.status})`
        );

        const completeRes = await doctor1Client.patch(
            `/api/consultation/${referral._id}/complete`,
            {
                diagnosis: "Viral fever",
                prescription: "Rest and hydration",
            }
        );
        assert.equal(completeRes.status, 200);

        const succeedDeactivate = await admin1Client.patch(
            `/api/admin/users/${data.users.doctor1._id}/status`,
            { isActive: false }
        );
        assert.equal(
            succeedDeactivate.status,
            200,
            `Rule broken: doctor without active accepted cases could not be deactivated (${succeedDeactivate.status})`
        );
        assert.equal(succeedDeactivate.body.user.isActive, false);

        // Restore active status for clean state
        assert.equal(
            (
                await admin1Client.patch(
                    `/api/admin/users/${data.users.doctor1._id}/status`,
                    { isActive: true }
                )
            ).status,
            200
        );
    });

    it("after deactivation the user cannot log in (403) and an old cookie gets 401 on the next call; reactivation restores login", async () => {
        const deactivateRes = await admin1Client.patch(
            `/api/admin/users/${data.users.nurseA2._id}/status`,
            { isActive: false }
        );
        assert.equal(deactivateRes.status, 200);
        assert.equal(deactivateRes.body.user.isActive, false);

        const oldCookieRes = await nurseA2Client.get("/api/auth/profile");
        assert.equal(
            oldCookieRes.status,
            401,
            `Rule broken: deactivated user old cookie got ${oldCookieRes.status} instead of 401`
        );

        const freshClient = new TestClient(serverHandle.baseUrl);
        const blockedLogin = await freshClient.login(
            data.users.nurseA2.email,
            data.password
        );
        assert.equal(
            blockedLogin.status,
            403,
            `Rule broken: deactivated user login got ${blockedLogin.status} instead of 403`
        );

        const reactivateRes = await admin1Client.patch(
            `/api/admin/users/${data.users.nurseA2._id}/status`,
            { isActive: true }
        );
        assert.equal(reactivateRes.status, 200);
        assert.equal(reactivateRes.body.user.isActive, true);

        const restoredLogin = await freshClient.login(
            data.users.nurseA2.email,
            data.password
        );
        assert.equal(
            restoredLogin.status,
            200,
            `Rule broken: reactivated user could not log in (${restoredLogin.status})`
        );
    });

    it("reset link works end-to-end once, stores only a hash, invalidates old cookies, and refuses inactive users and admins", async () => {
        const inactiveLinkRes = await admin1Client.post(
            `/api/admin/users/${data.users.inactiveNurse._id}/reset-link`
        );
        assert.equal(
            inactiveLinkRes.status,
            409,
            `Rule broken: reset link issued for inactive user (${inactiveLinkRes.status})`
        );

        const adminLinkRes = await admin1Client.post(
            `/api/admin/users/${data.users.admin2._id}/reset-link`
        );
        assert.equal(
            adminLinkRes.status,
            403,
            `Rule broken: reset link issued for admin user (${adminLinkRes.status})`
        );

        // Advance >= 1s so nurseA1Client's earlier JWT iat precedes passwordChangedAt
        await new Promise((resolve) => setTimeout(resolve, 1100));

        const linkRes = await admin1Client.post(
            `/api/admin/users/${data.users.nurseA1._id}/reset-link`
        );
        assert.equal(linkRes.status, 201);
        assert.ok(typeof linkRes.body.resetUrl === "string");
        assert.ok(linkRes.body.expiresAt);

        const plainToken = linkRes.body.resetUrl.split("/reset-password/")[1];
        assert.ok(plainToken && plainToken.length === 64);

        // Verify MongoDB stores only the hash, never the plain token
        const storedUserDoc = await userModel
            .findById(data.users.nurseA1._id)
            .lean();
        assert.ok(storedUserDoc.resetPasswordToken);
        assert.ok(
            !JSON.stringify(storedUserDoc).includes(plainToken),
            "Rule broken: plain reset token was found in the stored user document"
        );

        const newPassword = "AdminResetPass!2026";
        const useRes = await anonClient.post(
            `/api/auth/reset-password/${plainToken}`,
            { password: newPassword }
        );
        assert.equal(
            useRes.status,
            200,
            `Rule broken: admin reset link failed (${useRes.status})`
        );

        const oldCookieCheck = await nurseA1Client.get("/api/auth/profile");
        assert.equal(
            oldCookieCheck.status,
            401,
            `Rule broken: old cookie still worked after admin reset link (${oldCookieCheck.status})`
        );

        const newLoginRes = await nurseA1Client.login(
            data.users.nurseA1.email,
            newPassword
        );
        assert.equal(
            newLoginRes.status,
            200,
            "Rule broken: user could not log in with password set from admin reset link"
        );

        const reuseRes = await anonClient.post(
            `/api/auth/reset-password/${plainToken}`,
            { password: "AnotherPassword!2026" }
        );
        assert.equal(
            reuseRes.status,
            400,
            `Rule broken: reset link worked a second time (${reuseRes.status})`
        );
    });

    it("invites enforce role/email rules, replace prior pending invites, revoke atomically once, and never leak tokens", async () => {
        const adminInviteRes = await admin1Client.post("/api/admin/invites", {
            email: "blocked.admin@sample.test",
            role: "admin",
            hospital: "Sample Hospital",
        });
        assert.equal(
            adminInviteRes.status,
            400,
            `Rule broken: admin invite creation returned ${adminInviteRes.status} instead of 400`
        );

        const existingEmailRes = await admin1Client.post("/api/admin/invites", {
            email: data.users.doctor1.email,
            role: "doctor",
            hospital: "Sample Hospital",
        });
        assert.equal(
            existingEmailRes.status,
            409,
            `Rule broken: invite for existing email returned ${existingEmailRes.status} instead of 409`
        );

        // First pending invite for fresh email
        const firstInviteRes = await admin1Client.post("/api/admin/invites", {
            email: "fresh.staff@samplephc.test",
            role: "paramedic",
            hospital: "Sample PHC",
        });
        assert.equal(firstInviteRes.status, 201);
        const firstToken = firstInviteRes.body.inviteUrl.split("token=")[1];

        // Second invite for same email automatically kills the first
        const secondInviteRes = await admin1Client.post("/api/admin/invites", {
            email: "fresh.staff@samplephc.test",
            role: "paramedic",
            hospital: "Sample PHC",
        });
        assert.equal(secondInviteRes.status, 201);
        const secondToken = secondInviteRes.body.inviteUrl.split("token=")[1];

        const oldGetRes = await anonClient.get(`/api/invites/${firstToken}`);
        assert.equal(
            oldGetRes.status,
            404,
            `Rule broken: replaced invite was still valid (${oldGetRes.status})`
        );

        const acceptRes = await anonClient.post("/api/invites/accept", {
            token: secondToken,
            name: "Fresh Invite Staff",
            phone: "9899911122",
            password: "FreshStaffPass!2026",
        });
        assert.equal(
            acceptRes.status,
            201,
            `Rule broken: replacement invite failed to accept (${acceptRes.status})`
        );

        // Create and explicitly revoke another invite
        const toRevokeRes = await admin1Client.post("/api/admin/invites", {
            email: "revoke.me@samplehospital.test",
            role: "doctor",
            hospital: "Sample Hospital",
        });
        assert.equal(toRevokeRes.status, 201);
        const revokeId = toRevokeRes.body.invite.id;
        const revokedToken = toRevokeRes.body.inviteUrl.split("token=")[1];

        const revokeFirst = await admin1Client.patch(
            `/api/admin/invites/${revokeId}/revoke`
        );
        assert.equal(revokeFirst.status, 200);

        const revokeSecond = await admin1Client.patch(
            `/api/admin/invites/${revokeId}/revoke`
        );
        assert.equal(
            revokeSecond.status,
            404,
            `Rule broken: revoking an already revoked invite returned ${revokeSecond.status} instead of 404`
        );

        const revokedCheck = await anonClient.get(
            `/api/invites/${revokedToken}`
        );
        assert.equal(
            revokedCheck.status,
            404,
            "Rule broken: revoked invite stayed usable on GET"
        );

        const listRes = await admin1Client.get("/api/admin/invites");
        assert.equal(listRes.status, 200);
        assert.ok(Array.isArray(listRes.body.invites) && listRes.body.invites.length >= 3);
        assert.ok(
            !listRes.rawText.includes("tokenHash"),
            "Rule broken: /api/admin/invites exposed tokenHash"
        );
        for (const plain of [firstToken, secondToken, revokedToken]) {
            assert.ok(
                !listRes.rawText.includes(plain),
                "Rule broken: /api/admin/invites exposed plain invite token"
            );
        }
    });

    it("admin actions write sanitized audit logs and admin responses contain no seeded patient details", async () => {
        const expectedActions = [
            "USER_DEACTIVATED",
            "USER_REACTIVATED",
            "INVITE_CREATED",
            "INVITE_REVOKED",
            "PASSWORD_RESET_LINK_CREATED",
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

        const deactivatedAudit = auditDocs.find(
            (doc) =>
                doc.action === "USER_DEACTIVATED" &&
                String(doc.targetUser) === String(data.users.nurseA2._id)
        );
        assert.ok(
            deactivatedAudit,
            "Rule broken: USER_DEACTIVATED audit missing targetUser"
        );

        const reactivatedAudit = auditDocs.find(
            (doc) =>
                doc.action === "USER_REACTIVATED" &&
                String(doc.targetUser) === String(data.users.nurseA2._id)
        );
        assert.ok(
            reactivatedAudit,
            "Rule broken: USER_REACTIVATED audit missing targetUser"
        );

        const resetLinkAudit = auditDocs.find(
            (doc) =>
                doc.action === "PASSWORD_RESET_LINK_CREATED" &&
                String(doc.targetUser) === String(data.users.nurseA1._id)
        );
        assert.ok(
            resetLinkAudit,
            "Rule broken: PASSWORD_RESET_LINK_CREATED audit missing targetUser"
        );

        for (const entry of auditDocs) {
            const raw = JSON.stringify(entry);
            assert.ok(
                !/[^\s@]+@[^\s@]+\.[^\s@]+/.test(raw),
                `Rule broken: audit ${entry.action} leaked an email address`
            );
            assert.ok(
                !raw.includes("token") &&
                    !raw.includes("password") &&
                    !raw.includes("http"),
                `Rule broken: audit ${entry.action} contained forbidden keyword in JSON`
            );
        }

        // Verify admin endpoints never leak any seeded patient data
        const usersList = await admin1Client.get("/api/admin/users");
        const invitesList = await admin1Client.get("/api/admin/invites");
        const p1 = data.patients.patientWithConsent;
        const p2 = data.patients.patientWithoutConsent;

        for (const responseText of [usersList.rawText, invitesList.rawText]) {
            for (const sensitive of [
                p1.name,
                p1.phone,
                p1.address,
                p2.name,
                p2.phone,
                p2.address,
            ]) {
                assert.ok(
                    !responseText.includes(sensitive),
                    `Rule broken: admin response leaked patient field "${sensitive}"`
                );
            }
        }
    });

    it("a successful password reset writes one PASSWORD_RESET_COMPLETED audit entry, a failed reset writes none, and audit failure does not fail the reset", async () => {
        const countBeforeFail = await auditModel.countDocuments({
            action: "PASSWORD_RESET_COMPLETED",
        });

        const failedResetRes = await anonClient.post(
            "/api/auth/reset-password/nonexistent-reset-token-12345",
            { password: "NewValidPassword!2026" }
        );
        assert.equal(failedResetRes.status, 400);

        const countAfterFail = await auditModel.countDocuments({
            action: "PASSWORD_RESET_COMPLETED",
        });
        assert.equal(
            countAfterFail,
            countBeforeFail,
            "Rule broken: failed password reset wrote a PASSWORD_RESET_COMPLETED audit entry"
        );

        const targetUser = data.users.nurseA2;
        const plainToken = await createPasswordResetTokenForUser(
            targetUser._id
        );
        const newPassword = "NewValidPassword!2026";

        const successRes = await anonClient.post(
            `/api/auth/reset-password/${plainToken}`,
            { password: newPassword }
        );
        assert.equal(
            successRes.status,
            200,
            `Rule broken: valid password reset returned ${successRes.status}`
        );
        assert.deepEqual(successRes.body, {
            message: "Password reset successful. You can now sign in.",
        });

        const resetAudits = await auditModel
            .find({
                action: "PASSWORD_RESET_COMPLETED",
                targetUser: targetUser._id,
            })
            .lean();
        assert.equal(
            resetAudits.length,
            1,
            `Rule broken: expected 1 PASSWORD_RESET_COMPLETED audit entry, got ${resetAudits.length}`
        );

        const entry = resetAudits[0];
        assert.equal(
            String(entry.user),
            String(targetUser._id),
            "Rule broken: PASSWORD_RESET_COMPLETED audit user mismatch"
        );
        assert.equal(
            String(entry.targetUser),
            String(targetUser._id),
            "Rule broken: PASSWORD_RESET_COMPLETED audit targetUser mismatch"
        );

        const raw = JSON.stringify(entry);
        assert.ok(
            !raw.includes(plainToken) &&
                !raw.includes(newPassword) &&
                !raw.includes("token") &&
                !raw.includes("password"),
            "Rule broken: PASSWORD_RESET_COMPLETED audit leaked token or password"
        );

        // Verify a failed audit write does not fail the password reset response
        const secondToken = await createPasswordResetTokenForUser(
            targetUser._id
        );
        const originalAuditCreate = auditModel.create;
        auditModel.create = async () => {
            throw new Error("Simulated audit failure");
        };
        try {
            const resilientRes = await anonClient.post(
                `/api/auth/reset-password/${secondToken}`,
                { password: "AnotherValidPassword!2026" }
            );
            assert.equal(
                resilientRes.status,
                200,
                `Rule broken: audit failure broke password reset (${resilientRes.status})`
            );
            assert.deepEqual(resilientRes.body, {
                message: "Password reset successful. You can now sign in.",
            });
        } finally {
            auditModel.create = originalAuditCreate;
        }
    });
});
