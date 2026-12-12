import {
  parseBody, validateMessage, validateRoom, makeMessageItem,
  saveMessage, broadcastToRoom, postToConnection, log,
} from "../shared/chat-lib.mjs";

export const handler = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const body = parseBody(event);
  const check = validateMessage(body);
  if (!check.ok) {
    await postToConnection(event, connectionId, { type: "error", error: check.error });
    return { statusCode: 400, body: check.error };
  }
  const { roomId } = validateRoom(body);
  const username = body.username || event.requestContext.authorizer?.username || "guest";
  const item = makeMessageItem({ roomId, username, message: check.message });
  await saveMessage(item);
  const payload = { type: "message", ...item };
  const stats = await broadcastToRoom(event, roomId, payload);
  log("info", "message broadcast", { roomId, ...stats });
  return { statusCode: 200, body: "Sent" };
};
