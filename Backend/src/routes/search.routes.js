const express = require("express");
const searchRouter = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { searchLimiter } = require("../middlewares/rateLimit.middleware");
const { search } = require("../controllers/search.controller");

searchRouter.get("/", authMiddleware, authorizeRoles("doctor", "paramedic"), searchLimiter, search);

module.exports = searchRouter;