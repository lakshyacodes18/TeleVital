require("./testEnv");

const http = require("http");
const mongoose = require("mongoose");
const app = require("../../src/app");

async function parseResponseBody(response) {
    const rawText = await response.text();
    if (!rawText) {
        return { body: null, rawText: "" };
    }

    try {
        return { body: JSON.parse(rawText), rawText };
    } catch {
        return { body: rawText, rawText };
    }
}

function extractTokenCookie(headers) {
    const setCookies =
        typeof headers.getSetCookie === "function"
            ? headers.getSetCookie()
            : headers.get("set-cookie")
              ? [headers.get("set-cookie")]
              : [];

    for (const cookieString of setCookies) {
        if (typeof cookieString !== "string") continue;
        const pair = cookieString.split(";")[0].trim();
        if (pair.startsWith("token=")) {
            return pair;
        }
    }
    return "";
}

class TestClient {
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
        this.cookie = "";
    }

    async json(method, path, payload) {
        const headers = {};
        if (this.cookie) {
            headers.Cookie = this.cookie;
        }
        if (payload !== undefined) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(`${this.baseUrl}${path}`, {
            method,
            headers,
            body: payload !== undefined ? JSON.stringify(payload) : undefined,
        });

        const { body, rawText } = await parseResponseBody(response);
        return {
            status: response.status,
            body,
            rawText,
            headers: response.headers,
        };
    }

    async login(email, password, keepSignedIn = false) {
        const result = await this.json("POST", "/api/auth/login", {
            email,
            password,
            keepSignedIn,
        });
        const tokenCookie = extractTokenCookie(result.headers);
        if (tokenCookie) {
            this.cookie = tokenCookie;
        }
        return result;
    }

    get(path) {
        return this.json("GET", path);
    }

    post(path, payload) {
        return this.json("POST", path, payload);
    }

    patch(path, payload) {
        return this.json("PATCH", path, payload);
    }

    put(path, payload) {
        return this.json("PUT", path, payload);
    }
}

async function startTestServer() {
    await mongoose.connect(process.env.MONGODB_URI);
    // Drop the isolated _test database only after testEnv has verified it is local and ends with _test
    await mongoose.connection.dropDatabase();
    await mongoose.connection.syncIndexes();

    const server = http.createServer(app);
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });

    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    async function close() {
        await new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    }

    return {
        baseUrl,
        close,
    };
}

module.exports = {
    startTestServer,
    TestClient,
};
