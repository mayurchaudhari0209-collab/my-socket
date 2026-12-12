// Pure helpers with no AWS imports, so they can be unit-tested anywhere.
export function parseBody(event) {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return {};
  }
}

export function cleanText(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

export function validateMessage(input) {
  const message = cleanText(input?.message, 2000);
  if (!message) return { ok: false, error: "message is required" };
  return { ok: true, message };
}

export function validateRoom(input) {
  const roomId = cleanText(input?.roomId || "general", 64)
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-");
  if (!roomId) return { ok: false, error: "roomId is required" };
  return { ok: true, roomId };
}

export function makeMessageItem({ roomId, username, message, ttlDays = 30, now = new Date() }) {
  const sentAt = now.toISOString();
  return {
    roomId,
    sentAt,
    messageId: `${sentAt}#${Math.random().toString(36).slice(2, 10)}`,
    username: cleanText(username || "guest", 40),
    message,
    expiresAt: Math.floor(now.getTime() / 1000) + ttlDays * 24 * 60 * 60,
  };
}
