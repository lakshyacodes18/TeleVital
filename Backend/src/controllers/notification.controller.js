const mongoose = require("mongoose");
const notificationService = require("../services/notification.service");


async function getNotificationsController(req, res) {

    try {

        const { notifications, unreadCount } =
            await notificationService.getNotifications(
                req.user._id
            );

        return res.status(200).json({
            success: true,
            notifications,
            unreadCount
        });
    }
    catch (err) {
        console.error("getNotificationsController error:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
        return res.status(500).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
}

async function markAsReadController(req, res){
    try {
        if (!mongoose.isValidObjectId(req.params.notificationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification id"
            });
        }

        const notification =
            await notificationService.markAsRead(
                req.params.notificationId,
                req.user._id
            );

        if (!notification) {

            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            notification
        });
    }
    catch (err) {
        console.error("markAsReadController error:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
        return res.status(500).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
}

module.exports = {
    getNotificationsController,
    markAsReadController
};