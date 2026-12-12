import { parseBody, validateRoom, getHistory, postToConnection } from "../shared/chat-lib.mjs";

export const handler = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const body = parseBody(event);
  const { roomId } = validateRoom(body);
  const messages = await getHistory(roomId, Number(body.limit || 50));
  await postToConnection(event, connectionId, { type: "history", roomId, messages });
  return { statusCode: 200, body: "history sent" };
};
