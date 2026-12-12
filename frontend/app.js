const $ = (id) => document.getElementById(id);
let ws = null;
let reconnectAttempts = 0;

function addLine(text, cls = "") {
  const li = document.createElement("li");
  li.textContent = text;
  li.className = cls;
  $("messages").appendChild(li);
  li.scrollIntoView({ behavior: "smooth" });
}

function connect() {
  const base = $("wsUrl").value.trim();
  const username = $("username").value.trim() || "guest";
  const room = $("room").value.trim() || "general";
  const token = $("token").value.trim();
  const url = `${base}?token=${encodeURIComponent(token)}&username=${encodeURIComponent(username)}&roomId=${encodeURIComponent(room)}`;
  ws = new WebSocket(url);

  ws.onopen = () => {
    reconnectAttempts = 0;
    $("status").textContent = `Connected to room: ${room}`;
    $("message").disabled = false;
    $("sendBtn").disabled = false;
    ws.send(JSON.stringify({ action: "joinRoom", roomId: room, username }));
    ws.send(JSON.stringify({ action: "getHistory", roomId: room, limit: 50 }));
  };
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === "message") addLine(`${data.username}: ${data.message}`);
    else if (data.type === "history") data.messages.forEach((m) => addLine(`${m.username}: ${m.message}`, "history"));
    else if (data.type === "presence") addLine(`— ${data.username} ${data.event} (${data.presence ?? "?"} online)`, "system");
    else if (data.type === "typing") $("typing").textContent = `${data.username} is typing...`;
    else if (data.type === "error") addLine(`Error: ${data.error}`, "error");
  };
  ws.onclose = () => {
    $("status").textContent = "Disconnected. Reconnecting...";
    $("message").disabled = true;
    $("sendBtn").disabled = true;
    const delay = Math.min(1000 * 2 ** reconnectAttempts++, 15000);
    setTimeout(connect, delay); // reconnect with exponential backoff
  };
}

function send() {
  const message = $("message").value.trim();
  if (!message || !ws) return;
  ws.send(JSON.stringify({
    action: "sendMessage",
    roomId: $("room").value.trim() || "general",
    username: $("username").value.trim() || "guest",
    message,
  }));
  $("message").value = "";
  $("typing").textContent = "";
}

$("connectBtn").addEventListener("click", connect);
$("sendBtn").addEventListener("click", send);
$("message").addEventListener("keydown", (e) => {
  if (e.key === "Enter") send();
  else if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ action: "typing", roomId: $("room").value.trim() || "general", username: $("username").value.trim() }));
  }
});
setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ action: "ping" })), 60000);
