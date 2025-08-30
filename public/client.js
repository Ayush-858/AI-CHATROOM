const socket = io();
let currentRoom = null;
let username = "";

// --- Create Room ---
function createRoom() {
  username = document.getElementById("username").value.trim() || "Guest";
  socket.emit("createRoom", username, (roomId) => {
    currentRoom = roomId;
    document.getElementById(
      "roomDisplay"
    ).innerText = `Room ID: ${roomId} (Share this ID to invite others)`;
  });
}

// --- Join Room ---
function joinRoom() {
  username = document.getElementById("username").value.trim() || "Guest";
  const roomId = document.getElementById("roomIdInput").value.trim();
  socket.emit("joinRoom", { roomId, username }, (res) => {
    if (res.success) {
      currentRoom = roomId;
      document.getElementById(
        "roomDisplay"
      ).innerText = `Joined Room: ${roomId}`;
    } else {
      alert(res.message);
    }
  });
}

// --- Send Message ---
function sendMessage() {
  const input = document.getElementById("messageInput");
  const message = input.value.trim();
  if (!message || !currentRoom) return;

  socket.emit("chatMessage", { roomId: currentRoom, username, message });
  input.value = "";
}

// --- Clear AI Messages ---
function clearAI() {
  if (currentRoom) {
    socket.emit("clearAIHistory", currentRoom);
  }
}

// --- Display Messages ---
function addMessage({ user, text }) {
  const messagesDiv = document.getElementById("messages");
  const msgEl = document.createElement("div");

  if (user === "Gemini AI") {
    // collapsible AI message
    msgEl.innerHTML = `
      <details>
        <summary>🤖 Gemini AI</summary>
        <div class="msg ai">${text}</div>
      </details>`;
  } else if (user === "System") {
    msgEl.innerHTML = `<div class="msg system"><b>${user}:</b> ${text}</div>`;
  } else {
    msgEl.innerHTML = `<div class="msg user"><b>${user}:</b> ${text}</div>`;
  }

  messagesDiv.appendChild(msgEl);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// --- Listen for server events ---
socket.on("message", addMessage);

socket.on("chatHistory", (history) => {
  document.getElementById("messages").innerHTML = "";
  history.forEach(addMessage);
});
