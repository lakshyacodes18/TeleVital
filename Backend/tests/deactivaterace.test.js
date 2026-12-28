require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const auditModel = require("../src/models/audit.model");
const consultationModel = require("../src/models/consultation.model");
const notificationModel = require("../src/models/notification.model");
const userModel = require("../src/models/user.model");
const { startTestServer, TestClient } = require("./helpers/server");
const {
    createPasswordResetTokenForUser,
    createReferralThroughApi,
    seedTestData,
} = require("./helpers/seed");

function createDeferred() {
    let resolve;
    const promise = new Promise((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

describe("Accept vs deactivate concurrency rules", () => {
    let serverHandle;
    let data;
    let nurseA1Client;
    let doctor1Client;
    let doctor2Client;
    let admin1Client;

    before(async () => {
        serverHandle = await startTestServer();
        data = await seedTestData();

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

    it("if deactivate completes between accept auth check and accept write, accept returns 403 and leaves case Waiting with no audit or alert", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Race One Patient",
            age: 45,
            gender: "Female",
            phone: "9844400011",
            address: "11 Race Road, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);

        const referral = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );

        const enteredAcceptWrite = createDeferred();
        const releaseAcceptWrite = createDeferred();
        const originalFindOneAndUpdate = consultationModel.findOneAndUpdate;
        let gatedOnce = false;

        consultationModel.findOneAndUpdate = function (query, ...rest) {
            const queryObj = originalFindOneAndUpdate.call(
                this,
                query,
                ...rest
            );
            if (
                !gatedOnce &&
                query &&
                String(query._id) === String(referral._id) &&
                query.status === "Waiting"
            ) {
                gatedOnce = true;
                const origExec = queryObj.exec;
                queryObj.exec = async function (...execArgs) {
                    enteredAcceptWrite.resolve();
                    await releaseAcceptWrite.promise;
                    return origExec.apply(this, execArgs);
                };
            }
            return queryObj;
        };

        let acceptRes;
        let deactivateRes;
        try {
            const acceptPromise = doctor1Client.patch(
                `/api/consultation/${referral._id}/accept`
            );
            await enteredAcceptWrite.promise;

            deactivateRes = await admin1Client.patch(
                `/api/admin/users/${data.users.doctor1._id}/status`,
                { isActive: false }
            );
            assert.equal(deactivateRes.status, 200);

            releaseAcceptWrite.resolve();
            acceptRes = await acceptPromise;
        } finally {
            releaseAcceptWrite.resolve();
            consultationModel.findOneAndUpdate = originalFindOneAndUpdate;
        }

        assert.equal(
            acceptRes.status,
            403,
            `Rule broken: accept after deactivation returned ${acceptRes.status} instead of 403`
        );

        const caseDoc = await consultationModel.findById(referral._id).lean();
        assert.equal(caseDoc.status, "Waiting");
        assert.equal(caseDoc.doctor, null);
        assert.equal(caseDoc.assignedAt, null);
        assert.equal(caseDoc.startedAt, null);

        const acceptAuditCount = await auditModel.countDocuments({
            consultation: referral._id,
            action: "CONSULTATION_ACCEPTED",
        });
        assert.equal(
            acceptAuditCount,
            0,
            "Rule broken: reverted accept wrote CONSULTATION_ACCEPTED audit"
        );

        const acceptNotifCount = await notificationModel.countDocuments({
            consultation: referral._id,
            type: "CONSULTATION_ACCEPTED",
        });
        assert.equal(
            acceptNotifCount,
            0,
            "Rule broken: reverted accept sent CONSULTATION_ACCEPTED notification"
        );

        // Reactivate doctor1 for the next test
        assert.equal(
            (
                await admin1Client.patch(
                    `/api/admin/users/${data.users.doctor1._id}/status`,
                    { isActive: true }
                )
            ).status,
            200
        );
        assert.equal(
            (await doctor1Client.login(data.users.doctor1.email, data.password))
                .status,
            200
        );
    });

    it("if accept completes between deactivate first check and write, deactivate returns 409, doctor stays active with reset link intact, case stays Accepted, and no USER_DEACTIVATED audit is written", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Race Two Patient",
            age: 52,
            gender: "Male",
            phone: "9844400022",
            address: "22 Race Road, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);

        const referral = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );

        await createPasswordResetTokenForUser(data.users.doctor2._id);
        const deactivatedAuditsBefore = await auditModel.countDocuments({
            targetUser: data.users.doctor2._id,
            action: "USER_DEACTIVATED",
        });

        const enteredDeactivateWrite = createDeferred();
        const releaseDeactivateWrite = createDeferred();
        const originalUserFindOneAndUpdate = userModel.findOneAndUpdate;
        let gatedOnce = false;

        userModel.findOneAndUpdate = function (query, ...rest) {
            const queryObj = originalUserFindOneAndUpdate.call(
                this,
                query,
                ...rest
            );
            if (
                !gatedOnce &&
                query &&
                String(query._id) === String(data.users.doctor2._id)
            ) {
                gatedOnce = true;
                const origExec = queryObj.exec;
                queryObj.exec = async function (...execArgs) {
                    enteredDeactivateWrite.resolve();
                    await releaseDeactivateWrite.promise;
                    return origExec.apply(this, execArgs);
                };
            }
            return queryObj;
        };

        let deactivateRes;
        let acceptRes;
        try {
            const deactivatePromise = admin1Client.patch(
                `/api/admin/users/${data.users.doctor2._id}/status`,
                { isActive: false }
            );
            await Promise.race([
                enteredDeactivateWrite.promise,
                deactivatePromise,
            ]);

            acceptRes = await doctor2Client.patch(
                `/api/consultation/${referral._id}/accept`
            );
            assert.equal(acceptRes.status, 200);

            releaseDeactivateWrite.resolve();
            deactivateRes = await deactivatePromise;
        } finally {
            releaseDeactivateWrite.resolve();
            userModel.findOneAndUpdate = originalUserFindOneAndUpdate;
        }

        assert.equal(
            deactivateRes.status,
            409,
            `Rule broken: deactivate after concurrent accept returned ${deactivateRes.status} instead of 409`
        );

        const doctorDoc = await userModel
            .findById(data.users.doctor2._id)
            .lean();
        assert.equal(
            doctorDoc.isActive,
            true,
            "Rule broken: doctor did not remain active after 409"
        );
        assert.ok(
            doctorDoc.resetPasswordToken &&
                doctorDoc.resetPasswordExpire &&
                doctorDoc.resetPasswordExpire > new Date(),
            "Rule broken: pending reset link was wiped on 409"
        );

        const caseDoc = await consultationModel.findById(referral._id).lean();
        assert.equal(caseDoc.status, "Accepted");
        assert.equal(String(caseDoc.doctor), String(data.users.doctor2._id));

        const deactivatedAuditsAfter = await auditModel.countDocuments({
            targetUser: data.users.doctor2._id,
            action: "USER_DEACTIVATED",
        });
        assert.equal(
            deactivatedAuditsAfter,
            deactivatedAuditsBefore,
            "Rule broken: USER_DEACTIVATED audit written despite 409"
        );
    });
});
