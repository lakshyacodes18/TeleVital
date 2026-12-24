const fs = require("fs");
const path = require("path");

const DEFAULT_DEV_FRONTEND_URL = "http://localhost:5173";
const FRONTEND_DIST_DIR = path.resolve(__dirname, "../../../Frontend/dist");

// Strip trailing slashes once so CORS origins and reset/invite links never contain double slashes
function stripTrailingSlashes(url) {
    return url.trim().replace(/\/+$/, "");
}

function getFrontendUrl() {
    const raw = process.env.FRONTEND_URL;
    if (typeof raw === "string" && raw.trim()) {
        return stripTrailingSlashes(raw);
    }
    return DEFAULT_DEV_FRONTEND_URL;
}

function parseTrustProxy(rawValue) {
    if (rawValue === undefined || rawValue === null) {
        return null;
    }
    const trimmed = String(rawValue).trim();
    if (!trimmed) {
        return null;
    }
    if (!/^\d+$/.test(trimmed)) {
        return Number.NaN;
    }
    return Number(trimmed);
}

function validateStartupEnv() {
    for (const envName of ["JWT_SECRET", "MONGODB_URI"]) {
        if (!process.env[envName]) {
            console.error(`Missing required environment variable: ${envName}`);
            process.exit(1);
        }
    }

    if (process.env.NODE_ENV === "production") {
        const rawFrontendUrl = process.env.FRONTEND_URL;
        const normalizedFrontendUrl =
            typeof rawFrontendUrl === "string"
                ? stripTrailingSlashes(rawFrontendUrl)
                : "";

        if (!/^https:\/\/.+/.test(normalizedFrontendUrl)) {
            console.error(
                "Invalid or missing environment variable: FRONTEND_URL"
            );
            process.exit(1);
        }

        const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
        if (
            trustProxy === null ||
            !Number.isInteger(trustProxy) ||
            trustProxy < 0 ||
            trustProxy > 5
        ) {
            console.error(
                "Invalid or missing environment variable: TRUST_PROXY"
            );
            process.exit(1);
        }
    }

    if (process.env.SERVE_FRONTEND === "true") {
        const indexHtmlPath = path.join(FRONTEND_DIST_DIR, "index.html");
        if (!fs.existsSync(FRONTEND_DIST_DIR) || !fs.existsSync(indexHtmlPath)) {
            console.error(
                "Frontend build not found. Run npm run build in Frontend/."
            );
            process.exit(1);
        }
    }
}

module.exports = {
    FRONTEND_DIST_DIR,
    getFrontendUrl,
    parseTrustProxy,
    validateStartupEnv,
};
