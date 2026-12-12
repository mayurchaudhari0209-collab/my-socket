import {
  parseBody, validateRoom, moveConnectionToRoom,
  broadcastToRoom, postToConnection, listRoomConnections,
} from "../shared/chat-lib.mjs";

// Handles joinRoom, leaveRoom, typing and ping routes.
export const handler = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const body = parseBody(event);
  const action = body.action || event.requestContext.routeKey;
  const { roomId } = validateRoom(body);
  const username = body.username || event.requestContext.authorizer?.username || "guest";

  if (action === "ping") {
    await postToConnection(event, connectionId, { type: "pong", ts: Date.now() });
    return { statusCode: 200, body: "pong" };
  }
  if (action === "typing") {
    await broadcastToRoom(event, roomId, { type: "typing", roomId, username }, connectionId);
    return { statusCode: 200, body: "typing" };
  }
  if (action === "joinRoom") {
    await moveConnectionToRoom(connectionId, roomId);
    const connections = await listRoomConnections(roomId);
    await postToConnection(event, connectionId, { type: "joined", roomId, presence: connections.length });
    await broadcastToRoom(event, roomId, { type: "presence", roomId, event: "joined", username, presence: connections.length }, connectionId);
    return { statusCode: 200, body: "joined" };
  }
  if (action === "leaveRoom") {
    await moveConnectionToRoom(connectionId, "general");
    await broadcastToRoom(event, roomId, { type: "presence", roomId, event: "left", username }, connectionId);
    return { statusCode: 200, body: "left" };
  }
  return { statusCode: 400, body: `Unknown action: ${action}` };
};
