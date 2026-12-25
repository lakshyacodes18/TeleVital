const express = require("express");
const protect = require("../middlewares/auth.middleware");
const authorizeRoles = require("../middlewares/role.middleware");
const { adminLimiter } = require("../middlewares/rateLimit.middleware");
const adminController = require("../controllers/admin.controller");

const router = express.Router();

router.get(
    "/users",
    protect,
    authorizeRoles("admin"),
    adminLimiter,
    adminController.listUsers
);
router.patch(
    "/users/:id/status",
    protect,
    authorizeRoles("admin"),
    adminLimiter,
    adminController.updateUserStatus
);
router.post(
    "/users/:id/reset-link",
    protect,
    authorizeRoles("admin"),
    adminLimiter,
    adminController.createResetLink
);

router.get(
    "/invites",
    protect,
    authorizeRoles("admin"),
    adminLimiter,
    adminController.listInvites
);
router.post(
    "/invites",
    protect,
    authorizeRoles("admin"),
    adminLimiter,
    adminController.createInvite
);
router.patch(
    "/invites/:id/revoke",
    protect,
    authorizeRoles("admin"),
    adminLimiter,
    adminController.revokeInvite
);

module.exports = router;
