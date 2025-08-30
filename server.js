// server.js (CommonJS version)

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { nanoid } = require("nanoid");
require("dotenv").config();

// --- Setup ---
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

// Serve static files (frontend)
app.use(express.static("public"));

// --- Gemini AI Setup ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// Store chats per room
const chatHistory = {};

// --- Socket.IO ---
io.on("connection", (socket) => {
  console.log("✅ New user connected");

  // Create new room
  socket.on("createRoom", (username, callback) => {
    const roomId = nanoid(6);
    socket.join(roomId);

    if (!chatHistory[roomId]) chatHistory[roomId] = [];
    chatHistory[roomId].push({
      user: "System",
      text: `${username} created the room.`,
    });

    callback(roomId);
    io.to(roomId).emit("chatHistory", chatHistory[roomId]);
  });

  // Join existing room
  socket.on("joinRoom", ({ roomId, username }, callback) => {
    if (!chatHistory[roomId]) {
      callback({ success: false, message: "Room not found" });
      return;
    }

    socket.join(roomId);
    chatHistory[roomId].push({
      user: "System",
      text: `${username} joined the room.`,
    });

    callback({ success: true });
    io.to(roomId).emit("chatHistory", chatHistory[roomId]);
  });

  // Handle chat messages
  socket.on("chatMessage", async ({ roomId, username, message }) => {
    if (!chatHistory[roomId]) return;

    const userMsg = { user: username, text: message };
    chatHistory[roomId].push(userMsg);
    io.to(roomId).emit("message", userMsg);

    // --- Ask Gemini for feedback ---
    try {
      const historyText = chatHistory[roomId]
        .map((m) => `${m.user}: ${m.text}`)
        .join("\n");

      const prompt = `
        The following is a group chat discussion.
        Keep your reply short, precise, and helpful.
        Reply as a 3rd person giving your perspective.

        Chat so far:
        ${historyText}

        The last message was from ${username}: "${message}".
        Provide a short AI response.
      `;

      const result = await model.generateContent(prompt);
      const aiText = result.response.text();

      const aiMsg = { user: "Gemini AI", text: aiText };
      chatHistory[roomId].push(aiMsg);
      io.to(roomId).emit("message", aiMsg);
    } catch (err) {
      console.error("❌ Gemini error:", err);
    }
  });

  // Clear AI responses from history
  socket.on("clearAIHistory", (roomId) => {
    if (!chatHistory[roomId]) return;

    chatHistory[roomId] = chatHistory[roomId].filter(
      (msg) => msg.user !== "Gemini AI"
    );

    io.to(roomId).emit("chatHistory", chatHistory[roomId]);
  });
});

// --- Start Server ---
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
