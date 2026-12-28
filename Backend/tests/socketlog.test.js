require("./helpers/testEnv");

const http = require("http");
const { EventEmitter } = require("node:events");
const { after, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { getIO, initializeSocket } = require("../src/socket/socket");

describe("Socket connection and disconnection logging", () => {
    let httpServer;
    let io;

    after(async () => {
        if (io) {
            await new Promise((resolve) => io.close(resolve));
        } else if (httpServer && httpServer.listening) {
            await new Promise((resolve) => httpServer.close(resolve));
        }
    });

    it("logs user id and socket id on connect and user id on disconnect without staff name or email", () => {
        httpServer = http.createServer();
        initializeSocket(httpServer);
        io = getIO();

        const userId = "507f1f77bcf86cd799439011";
        const staffName = "Dr. Secret StaffName";
        const staffEmail = "secret.staff@televital.test";

        const fakeSocket = new EventEmitter();
        fakeSocket.id = "fake-socket-123";
        fakeSocket.user = {
            _id: userId,
            name: staffName,
            email: staffEmail,
            role: "doctor",
        };
        const joinedRooms = [];
        fakeSocket.join = (room) => {
            joinedRooms.push(room);
        };

        const capturedLogs = [];
        const originalConsoleLog = console.log;
        console.log = (...args) => {
            capturedLogs.push(args.map(String).join(" "));
        };

        try {
            // Invoke Socket.IO's local "connection" listener directly (Namespace#emit broadcasts packets)
            EventEmitter.prototype.emit.call(io.of("/"), "connection", fakeSocket);
            fakeSocket.emit("disconnect");
        } finally {
            console.log = originalConsoleLog;
        }

        assert.deepEqual(joinedRooms, [`user:${userId}`, "doctors"]);
        assert.equal(
            capturedLogs.length,
            2,
            `Rule broken: expected 2 socket log lines, got ${capturedLogs.length}`
        );

        const [connectLog, disconnectLog] = capturedLogs;
        assert.ok(
            connectLog.includes(userId) && connectLog.includes(fakeSocket.id),
            `Rule broken: connect log missing user id or socket id: "${connectLog}"`
        );
        assert.ok(
            disconnectLog.includes(userId),
            `Rule broken: disconnect log missing user id: "${disconnectLog}"`
        );

        for (const line of capturedLogs) {
            assert.ok(
                !line.includes(staffName) && !line.includes(staffEmail),
                `Rule broken: socket log leaked staff name or email: "${line}"`
            );
        }
    });
});
