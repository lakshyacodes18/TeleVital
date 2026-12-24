require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const userModel = require("../src/models/user.model");
const socketAuth = require("../src/socket/socketAuth");
const { startTestServer, TestClient } = require("./helpers/server");
const { seedTestData } = require("./helpers/seed");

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

describe("Inactive accounts and socketAuth rules", () => {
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

    it("an inactive nurse and inactive doctor cannot log in (403)", async () => {
        const client = new TestClient(serverHandle.baseUrl);

        const nurseLogin = await client.login(
            data.users.inactiveNurse.email,
            data.password
        );
        assert.equal(
            nurseLogin.status,
            403,
            `Rule broken: inactive nurse login returned ${nurseLogin.status} instead of 403`
        );

        const doctorLogin = await client.login(
            data.users.inactiveDoctor.email,
            data.password
        );
        assert.equal(
            doctorLogin.status,
            403,
            `Rule broken: inactive doctor login returned ${doctorLogin.status} instead of 403`
        );
    });

    it("an active user set inactive after login gets 401 on the next protected call with the old cookie", async () => {
        const client = new TestClient(serverHandle.baseUrl);
        const loginRes = await client.login(
            data.users.nurseA1.email,
            data.password
        );
        assert.equal(loginRes.status, 200);

        const beforeDeactivate = await client.get("/api/auth/profile");
        assert.equal(beforeDeactivate.status, 200);

        await userModel.updateOne(
            { _id: data.users.nurseA1._id },
            { $set: { isActive: false } }
        );

        const afterDeactivate = await client.get("/api/auth/profile");
        assert.equal(
            afterDeactivate.status,
            401,
            `Rule broken: deactivated user still accessed /api/auth/profile with old cookie (${afterDeactivate.status})`
        );
    });

    it("socketAuth rejects inactive user, missing cookie, and garbage token, and accepts a valid active user", async () => {
        const missingRes = await runSocketAuth(undefined);
        assert.ok(
            missingRes.err instanceof Error,
            "Rule broken: socketAuth allowed connection without a cookie"
        );

        const garbageRes = await runSocketAuth("token=not-a-valid-jwt");
        assert.ok(
            garbageRes.err instanceof Error,
            "Rule broken: socketAuth allowed connection with garbage token"
        );

        const inactiveToken = jwt.sign(
            {
                id: data.users.inactiveDoctor._id,
                role: data.users.inactiveDoctor.role,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );
        const inactiveRes = await runSocketAuth(`token=${inactiveToken}`);
        assert.ok(
            inactiveRes.err instanceof Error,
            "Rule broken: socketAuth allowed inactive user"
        );

        const activeToken = jwt.sign(
            {
                id: data.users.doctor1._id,
                role: data.users.doctor1.role,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );
        const activeRes = await runSocketAuth(`token=${activeToken}`);
        assert.equal(
            activeRes.err,
            null,
            "Rule broken: socketAuth rejected valid active user"
        );
        assert.equal(
            String(activeRes.socket.user._id),
            String(data.users.doctor1._id)
        );
    });
});
