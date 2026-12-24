const express = require("express");
const authMiddleware = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { doctorAnalytics } = require("../controllers/analytics.controller");


const analyticsRouter = express.Router();


analyticsRouter.get("/doctor",authMiddleware,authorizeRoles("doctor"),doctorAnalytics)

module.exports = analyticsRouter;