// Validates user passwords against minimum length, non-blank characters, and bcrypt's 72-byte limit
function validatePassword(password) {
    if (typeof password !== "string" || !password) {
        return "Password is required.";
    }

    if (!password.trim()) {
        return "Password cannot be only spaces.";
    }

    if (password.length < 8) {
        return "Password must be at least 8 characters.";
    }

    // bcrypt truncates passwords beyond 72 UTF-8 bytes instead of hashing the full input
    if (Buffer.byteLength(password, "utf8") > 72) {
        return "Password is too long (at most 72 bytes).";
    }

    return null;
}

module.exports = {
    validatePassword,
};
