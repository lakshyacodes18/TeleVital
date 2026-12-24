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
            `User ${socket.user.name} connected with socket ${socket.id}`
        );

        socket.on("disconnect", () => {
            console.log(
              `User ${socket.user.name} disconnected`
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

module.exports = {
    initializeSocket,
    getIO,
};
