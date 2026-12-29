const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const {
    FRONTEND_DIST_DIR,
    getFrontendUrl,
    parseTrustProxy,
} = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const inviteRoutes = require('./routes/invite.routes');
const patientRoutes = require('./routes/patient.routes');
const consultationRoutes = require("./routes/consultation.routes");
const dashboardRoutes = require('./routes/dashboard.routes')
const auditRoutes = require("./routes/audit.routes");
const analyticsRouter = require("./routes/analytics.routes");
const searchRouter = require("./routes/search.routes");
const notificationRoutes = require("./routes/notification.routes");
const adminRoutes = require("./routes/admin.routes");




const app = express();

// Set "trust proxy" from TRUST_PROXY when configured so rate limiting uses real client IPs behind a proxy
const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
if (trustProxy !== null && Number.isInteger(trustProxy) && trustProxy >= 0) {
    app.set("trust proxy", trustProxy);
}

app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(cors({
    origin: getFrontendUrl(),
    credentials: true
}));

app.get('/api/health', (req, res) => {
    return res.status(200).json({ status: "ok" });
});

app.use('/api/auth', authRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/patient', patientRoutes);
app.use('/api/consultation', consultationRoutes)
// Unmounted until their pages exist (Admin section). Re-enable only after scoping to the caller's hospital and a role check.
// app.use('/api/dashboard', dashboardRoutes)
// app.use('/api/audit',auditRoutes)
// app.use("/api/analytics", analyticsRouter);
app.use("/api/search",searchRouter)
app.use("/api/notifications",notificationRoutes);
app.use("/api/admin", adminRoutes);

// Return JSON 404 for any unmatched /api route
app.use("/api", (req, res) => {
    return res.status(404).json({ message: "Not found" });
});

// Serve the built React app when running as a single same-origin Node service
if (process.env.SERVE_FRONTEND === "true") {
    app.use(express.static(FRONTEND_DIST_DIR));
    app.use((req, res, next) => {
        if (
            req.method !== "GET" ||
            req.path.startsWith("/api") ||
            req.path.startsWith("/socket.io")
        ) {
            return next();
        }
        return res.sendFile(path.join(FRONTEND_DIST_DIR, "index.html"));
    });
}

// Final error handler: malformed JSON bodies return 400; unexpected errors return 500
app.use((err, req, res, next) => {
    if (
        err &&
        (err.type === "entity.parse.failed" ||
            (err instanceof SyntaxError && err.status === 400 && "body" in err))
    ) {
        return res.status(400).json({
            message: "Invalid request.",
        });
    }

    console.error("Unhandled error:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
    return res.status(500).json({
        message: "Something went wrong. Please try again.",
    });
});


module.exports = app;