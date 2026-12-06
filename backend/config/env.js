// Single place that reads process.env. Every other file imports `config` from here,
// so a missing or weak setting is caught once, at startup, instead of deep inside a request.
require('dotenv').config({ quiet: true });

const MIN_JWT_SECRET_LENGTH = 32;

function readRequired(variableName) {
    const value = process.env[variableName];
    if (!value || value.trim() === '') {
        throw new Error(`${variableName} is not set. Copy .env.example to .env and fill it in.`);
    }
    return value.trim();
}

// "a, b ,c" -> ['a', 'b', 'c']; falls back to defaultValues when the variable is unset
function readList(variableName, defaultValues) {
    const value = process.env[variableName];
    if (!value || value.trim() === '') return defaultValues;
    return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function loadConfig() {
    const jwtSecret = readRequired('JWT_SECRET');
    // A short secret can be brute-forced offline from any token, which lets an attacker forge logins
    if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
        throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long.`);
    }

    return Object.freeze({
        nodeEnv: process.env.NODE_ENV || 'development',
        port: Number(process.env.PORT) || 3000,
        mongodbUri: readRequired('MONGODB_URI'),
        // The assignment requires this exact database name, so it is fixed here rather than read from .env
        // (automated tests use a separate _test database so they never wipe your real data)
        dbName: process.env.NODE_ENV === 'test' ? 'comp3123_assignment2_test' : 'comp3123_assignment2',
        jwtSecret,
        jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
        logLevel: process.env.LOG_LEVEL || 'info',
        // Browser origins allowed to call this API (comma separated). The React dev server and the
        // Docker frontend both run on localhost:5173 by default. Never use "*" with credentials.
        corsOrigins: readList('CORS_ORIGINS', ['http://localhost:5173']),
        // Profile picture upload limit, in megabytes
        maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 2,
    });
}

module.exports = loadConfig();
