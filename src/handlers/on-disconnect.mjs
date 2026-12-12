import { deleteConnection, log } from "../shared/chat-lib.mjs";

export const handler = async (event) => {
  const connectionId = event.requestContext.connectionId;
  await deleteConnection(connectionId);
  log("info", "disconnected", { connectionId });
  return { statusCode: 200, body: "Disconnected" };
};
