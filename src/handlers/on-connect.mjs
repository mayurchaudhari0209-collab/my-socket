import { saveConnection, validateRoom, broadcastToRoom, log } from "../shared/chat-lib.mjs";

export const handler = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const username = event.requestContext.authorizer?.username || "guest";
  const { roomId } = validateRoom(event.queryStringParameters || {});
  await saveConnection({ connectionId, username, roomId });
  log("info", "connected", { connectionId, username, roomId });
  // Presence update is best-effort; the new client is not fully ready yet,
  // so we notify the rest of the room.
  try {
    await broadcastToRoom(event, roomId, { type: "presence", roomId, event: "joined", username }, connectionId);
  } catch (err) {
    log("warn", "presence broadcast failed", { error: err.message });
  }
  return { statusCode: 200, body: "Connected" };
};
