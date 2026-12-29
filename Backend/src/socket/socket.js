const { Server } = require("socket.io");
const { getFrontendUrl } = require("../config/env");
const socketAuth = require("./socketAuth");

let io;

function initializeSocket(server) {

    io = new Server(server, {
        cors: {
            origin: getFrontendUrl(),
            credentials: true
        }
    });

    io.use(socketAuth);

    io.on("connection", (socket) => {

        const userId = socket.user._id.toString();

        // Join a per-user room so all open tabs for the same user receive live updates
        socket.join(`user:${userId}`);

        if (socket.user.role === "doctor") {
            socket.join("doctors");
        }

        console.log(
            `Socket connected: user ${userId}, socket ${socket.id}`
        );

        socket.on("disconnect", () => {
            console.log(
              `Socket disconnected: user ${userId}`
            );
        });
    });
}

function getIO() {

    if (!io) {
        throw new Error("Socket.IO not initialized");
    }
    return io;
}

function disconnectUser(userId) {
    if (!io || !userId) {
        return;
    }

    try {
        io.in(`user:${String(userId)}`).disconnectSockets(true);
    } catch (err) {
        console.error("disconnectUser failed:", err && err.name ? err.name : "Error", err && err.code ? err.code : "");
    }
}

module.exports = {
    initializeSocket,
    getIO,
    disconnectUser,
};
