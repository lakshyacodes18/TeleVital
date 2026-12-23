require("dotenv").config();

// Require critical configuration before loading app modules or accepting requests
for (const envName of ["JWT_SECRET", "MONGODB_URI"]) {
    if (!process.env[envName]) {
        console.error(`Missing required environment variable: ${envName}`);
        process.exit(1);
    }
}

const http = require("http");
const app = require("./src/app");
const connectDB = require("./src/db/db");
const { initializeSocket } = require("./src/socket/socket");

const server = http.createServer(app);

// Initialize Socket.IO
initializeSocket(server);

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        await connectDB();
        server.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (err) {
        // Log only the error name/code so connection strings are never exposed
        console.error(
            "Failed to connect to database. Server did not start.",
            err && err.name ? err.name : ""
        );
        process.exit(1);
    }
}

startServer();
