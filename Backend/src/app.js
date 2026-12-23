const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser')
const authRoutes = require('./routes/auth.routes');
const inviteRoutes = require('./routes/invite.routes');
const patientRoutes = require('./routes/patient.routes');
const consultationRoutes = require("./routes/consultation.routes");
const dashboardRoutes = require('./routes/dashboard.routes')
const auditRoutes = require("./routes/audit.routes");
const analyticsRouter = require("./routes/analytics.routes");
const searchRouter = require("./routes/search.routes");
const notificationRoutes = require("./routes/notification.routes");




const app = express();


app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true
}));

app.use('/api/auth', authRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/patient', patientRoutes);
app.use('/api/consultation', consultationRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/audit',auditRoutes)
app.use("/api/analytics", analyticsRouter);
app.use("/api/search",searchRouter)
app.use("/api/notifications",notificationRoutes);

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

    console.error("Unhandled error:", err && err.message ? err.message : err);
    return res.status(500).json({
        message: "Something went wrong. Please try again.",
    });
});


module.exports = app;