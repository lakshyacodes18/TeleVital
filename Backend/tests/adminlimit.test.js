require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { startTestServer, TestClient } = require("./helpers/server");
const { seedTestData } = require("./helpers/seed");

describe("Admin rate limiting rule", () => {
    let serverHandle;
    let adminClient;

    before(async () => {
        serverHandle = await startTestServer();
        const data = await seedTestData();

        adminClient = new TestClient(serverHandle.baseUrl);
        assert.equal(
            (await adminClient.login(data.users.admin1.email, data.password))
                .status,
            200
        );
    });

    after(async () => {
        if (serverHandle) {
            await serverHandle.close();
        }
    });

    it("adminLimiter returns 429 after 60 requests in a minute", async () => {
        for (let attempt = 1; attempt <= 60; attempt += 1) {
            const res = await adminClient.get("/api/admin/users");
            assert.equal(
                res.status,
                200,
                `Rule broken: admin request #${attempt} returned ${res.status} instead of 200`
            );
        }

        const sixtyFirst = await adminClient.get("/api/admin/users");
        assert.equal(
            sixtyFirst.status,
            429,
            `Rule broken: 61st admin request returned ${sixtyFirst.status} instead of 429`
        );
        assert.equal(
            sixtyFirst.body?.message,
            "Too many requests. Please wait a moment and try again."
        );
    });
});
