require("./helpers/testEnv");

const http = require("http");
const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const consultationModel = require("../src/models/consultation.model");
const { getIO, initializeSocket } = require("../src/socket/socket");
const { startTestServer, TestClient } = require("./helpers/server");
const { createReferralThroughApi, seedTestData } = require("./helpers/seed");

function createDeferred() {
    let resolve;
    const promise = new Promise((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

describe("Queue updated socket events on accept and cancel", () => {
    let serverHandle;
    let socketHttpServer;
    let io;
    let data;
    let nurseA1Client;
    let doctor1Client;
    let doctor2Client;
    let admin1Client;

    before(async () => {
        serverHandle = await startTestServer();
        socketHttpServer = http.createServer();
        initializeSocket(socketHttpServer);
        io = getIO();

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
        if (io) {
            await new Promise((resolve) => io.close(resolve));
        }
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    function captureQueueEmits(fn, { throwOnQueueUpdated = false } = {}) {
        const emitted = [];
        const originalTo = io.to.bind(io);
        io.to = (room) => {
            const broadcaster = originalTo(room);
            const originalEmit = broadcaster.emit.bind(broadcaster);
            broadcaster.emit = (event, payload) => {
                if (event === "queueUpdated") {
                    emitted.push({ room, event, payload });
                    if (throwOnQueueUpdated) {
                        throw new Error("Simulated queueUpdated emit error");
                    }
                }
                return originalEmit(event, payload);
            };
            return broadcaster;
        };

        return Promise.resolve()
            .then(fn)
            .then(
                (result) => {
                    io.to = originalTo;
                    return { result, emitted };
                },
                (err) => {
                    io.to = originalTo;
                    throw err;
                }
            );
    }

    it("emits queueUpdated to doctors with { id } on accept and emits nothing on second accept or invalid cancel", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Queue Accept Patient",
            age: 41,
            gender: "Female",
            phone: "9855500011",
            address: "10 Queue Lane, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);
        const referral = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );

        const { result: acceptRes, emitted: acceptEmits } =
            await captureQueueEmits(() =>
                doctor1Client.patch(`/api/consultation/${referral._id}/accept`)
            );
        assert.equal(acceptRes.status, 200);
        assert.equal(
            acceptEmits.length,
            1,
            `Rule broken: expected 1 queueUpdated emit on accept, got ${acceptEmits.length}`
        );
        assert.equal(acceptEmits[0].room, "doctors");
        assert.deepEqual(Object.keys(acceptEmits[0].payload), ["id"]);
        assert.equal(String(acceptEmits[0].payload.id), String(referral._id));

        // Second accept (409) and invalid cancel (404) emit nothing
        const { result: secondAcceptRes, emitted: secondEmits } =
            await captureQueueEmits(() =>
                doctor2Client.patch(`/api/consultation/${referral._id}/accept`)
            );
        assert.equal(secondAcceptRes.status, 409);
        assert.equal(secondEmits.length, 0);

        const { result: invalidCancelRes, emitted: cancelEmits } =
            await captureQueueEmits(() =>
                nurseA1Client.patch(`/api/consultation/${referral._id}/cancel`)
            );
        assert.equal(invalidCancelRes.status, 404);
        assert.equal(cancelEmits.length, 0);
    });

    it("emits queueUpdated to doctors with { id } on cancel", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Queue Cancel Patient",
            age: 39,
            gender: "Male",
            phone: "9855500022",
            address: "20 Queue Lane, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);
        const referral = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );

        const { result: cancelRes, emitted: cancelEmits } =
            await captureQueueEmits(() =>
                nurseA1Client.patch(`/api/consultation/${referral._id}/cancel`)
            );
        assert.equal(cancelRes.status, 200);
        assert.equal(
            cancelEmits.length,
            1,
            `Rule broken: expected 1 queueUpdated emit on cancel, got ${cancelEmits.length}`
        );
        assert.equal(cancelEmits[0].room, "doctors");
        assert.deepEqual(Object.keys(cancelEmits[0].payload), ["id"]);
        assert.equal(String(cancelEmits[0].payload.id), String(referral._id));
    });

    it("inactive-doctor revert on accept emits no queueUpdated event", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Queue Revert Patient",
            age: 50,
            gender: "Female",
            phone: "9855500033",
            address: "30 Queue Lane, Sample Block",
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
        let emitted = [];
        try {
            const captured = captureQueueEmits(async () => {
                const acceptPromise = doctor2Client.patch(
                    `/api/consultation/${referral._id}/accept`
                );
                await enteredAcceptWrite.promise;
                const deactivateRes = await admin1Client.patch(
                    `/api/admin/users/${data.users.doctor2._id}/status`,
                    { isActive: false }
                );
                assert.equal(deactivateRes.status, 200);
                releaseAcceptWrite.resolve();
                return acceptPromise;
            });
            const outcome = await captured;
            acceptRes = outcome.result;
            emitted = outcome.emitted;
        } finally {
            releaseAcceptWrite.resolve();
            consultationModel.findOneAndUpdate = originalFindOneAndUpdate;
        }

        assert.equal(acceptRes.status, 403);
        assert.equal(
            emitted.length,
            0,
            "Rule broken: reverted accept emitted queueUpdated"
        );
    });

    it("an emit that throws still returns 200 on accept and cancel", async () => {
        const patientRes = await nurseA1Client.post("/api/patient", {
            name: "Queue Throw Patient",
            age: 34,
            gender: "Male",
            phone: "9855500044",
            address: "40 Queue Lane, Sample Block",
            consentGiven: true,
            consentBasis: "patient",
        });
        assert.equal(patientRes.status, 201);

        const refAccept = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );
        const { result: acceptRes } = await captureQueueEmits(
            () => doctor1Client.patch(`/api/consultation/${refAccept._id}/accept`),
            { throwOnQueueUpdated: true }
        );
        assert.equal(acceptRes.status, 200);

        // Complete refAccept so patient can have another referral to cancel
        assert.equal(
            (
                await doctor1Client.patch(
                    `/api/consultation/${refAccept._id}/complete`,
                    {
                        diagnosis: "Stable",
                        prescription: "Rest",
                        doctorNotes: "Done",
                    }
                )
            ).status,
            200
        );

        const refCancel = await createReferralThroughApi(
            nurseA1Client,
            patientRes.body.patient._id
        );
        const { result: cancelRes } = await captureQueueEmits(
            () => nurseA1Client.patch(`/api/consultation/${refCancel._id}/cancel`),
            { throwOnQueueUpdated: true }
        );
        assert.equal(cancelRes.status, 200);
    });
});
