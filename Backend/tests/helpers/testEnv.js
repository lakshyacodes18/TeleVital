const crypto = require("crypto");

// Must be imported first in every test file; never loads Backend/.env
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");

const DEFAULT_TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/televital_test";
const testMongoUri = process.env.TEST_MONGODB_URI || DEFAULT_TEST_MONGODB_URI;

function assertSafeLocalTestUri(uri) {
    let parsed;
    try {
        parsed = new URL(uri);
    } catch {
        console.error(
            "Refusing to run: tests only use a local database whose name ends in _test."
        );
        process.exit(1);
    }

    const host = (parsed.hostname || "").toLowerCase();
    const dbName = (parsed.pathname || "").replace(/^\//, "");
    const isLocalHost = host === "127.0.0.1" || host === "localhost";
    const isStandardMongoScheme = parsed.protocol === "mongodb:";
    const hasNoExtraHosts = !uri.includes(",");
    const endsWithTest = dbName.length > "_test".length && dbName.endsWith("_test");

    if (!isStandardMongoScheme || !isLocalHost || !hasNoExtraHosts || !endsWithTest) {
        console.error(
            "Refusing to run: tests only use a local database whose name ends in _test."
        );
        process.exit(1);
    }
}

assertSafeLocalTestUri(testMongoUri);
process.env.MONGODB_URI = testMongoUri;

module.exports = {
    testMongoUri,
    assertSafeLocalTestUri,
};
