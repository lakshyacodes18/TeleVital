require("./helpers/testEnv");

const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { startTestServer, TestClient } = require("./helpers/server");
const { seedTestData } = require("./helpers/seed");

describe("Rate limiting rules", () => {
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

    it("ten failed logins get 401, successful logins in between do not count, and the eleventh failed login gets 429", async () => {
        const client = new TestClient(serverHandle.baseUrl);
        const targetEmail = data.users.nurseA1.email;

        // First 5 failed attempts -> 401
        for (let attempt = 1; attempt <= 5; attempt += 1) {
            const res = await client.login(targetEmail, "WrongPassword!1");
            assert.equal(
                res.status,
                401,
                `Rule broken: failed login #${attempt} returned ${res.status} instead of 401`
            );
        }

        // Two valid logins in between must not increment the failed-login counter
        for (let okTry = 1; okTry <= 2; okTry += 1) {
            const okRes = await client.login(targetEmail, data.password);
            assert.equal(
                okRes.status,
                200,
                `Rule broken: valid login #${okTry} returned ${okRes.status}`
            );
        }

        // Next 5 failed attempts (6 through 10) -> still 401
        for (let attempt = 6; attempt <= 10; attempt += 1) {
            const res = await client.login(targetEmail, "WrongPassword!2");
            assert.equal(
                res.status,
                401,
                `Rule broken: failed login #${attempt} returned ${res.status} instead of 401`
            );
        }

        // 11th failed attempt -> 429 with rate-limit message
        const eleventh = await client.login(targetEmail, "WrongPassword!3");
        assert.equal(
            eleventh.status,
            429,
            `Rule broken: 11th failed login returned ${eleventh.status} instead of 429`
        );
        assert.ok(
            typeof eleventh.body?.message === "string" &&
                eleventh.body.message.includes("Too many failed login attempts"),
            `Rule broken: unexpected 429 body message: ${JSON.stringify(eleventh.body)}`
        );
    });

    it("eleven posts to /api/auth/reset-password/abc return 429 on the eleventh", async () => {
        const client = new TestClient(serverHandle.baseUrl);

        for (let attempt = 1; attempt <= 10; attempt += 1) {
            const res = await client.post("/api/auth/reset-password/abc", {
                password: "ValidPassword123",
            });
            assert.equal(
                res.status,
                400,
                `Rule broken: reset-password attempt #${attempt} returned ${res.status} instead of 400`
            );
        }

        const eleventh = await client.post("/api/auth/reset-password/abc", {
            password: "ValidPassword123",
        });
        assert.equal(
            eleventh.status,
            429,
            `Rule broken: 11th reset-password POST returned ${eleventh.status} instead of 429`
        );
    });
});
