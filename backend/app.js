const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config/env');
const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiters');
const { UPLOAD_DIRECTORY } = require('./middleware/uploadProfilePicture');
const healthRoutes = require('./routes/healthRoutes');
const userRoutes = require('./routes/userRoutes');
const employeeRoutes = require('./routes/employeeRoutes');

// Builds the Express app without starting it, so tests can use it directly.
// Order matters: security headers -> CORS -> logging -> body parsing -> routes -> 404 -> error handler.
const app = express();

app.use(helmet()); // security headers (see README "Security")
// Behind a proxy (Render, Heroku...) set TRUST_PROXY=1 so rate limiting sees the real client IP
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

// CORS: the React app runs on a different origin (e.g. localhost:5173) than this API (localhost:3000),
// so the browser blocks its requests unless we answer with Access-Control-Allow-Origin.
// Only origins listed in CORS_ORIGINS are allowed. We use a Bearer header, not cookies,
// so credentials stay off. This runs BEFORE the rate limiter, so even a 429 carries CORS headers
// and the React app can read the error message instead of seeing a vague "Network Error".
const corsOptions = {
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['RateLimit', 'RateLimit-Policy', 'Retry-After'], // lets the UI show "try again in N s"
    maxAge: 600, // browsers may cache the preflight answer for 10 minutes
};
app.use(cors(corsOptions));

app.use(requestLogger);
app.use(express.json({ limit: '10kb' })); // small limit: pictures go through Multer, not JSON

// Uploaded profile pictures, served as plain files: GET /uploads/<random-name>.png
// Helmet's default Cross-Origin-Resource-Policy (same-origin) would stop the React app, which
// lives on another origin, from showing them in <img>, so we relax that one header here only.
app.use(
    '/uploads',
    express.static(UPLOAD_DIRECTORY, {
        index: false, // never list the folder
        dotfiles: 'ignore', // never serve .gitkeep and friends
        setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
    })
);

app.use('/health', healthRoutes);
app.use('/api', apiLimiter); // general limit for all API traffic (login/signup also have a stricter one)
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/emp', employeeRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
