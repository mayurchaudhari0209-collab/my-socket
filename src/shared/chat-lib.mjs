// Shared helpers for the advanced serverless chat.
// Pure functions are exported separately so they can be unit-tested locally
// without AWS credentials.

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  DeleteCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from "@aws-sdk/client-apigatewaymanagementapi";

export const CONNECTIONS_TABLE = process.env.CONNECTIONS_TABLE;
export const MESSAGES_TABLE = process.env.MESSAGES_TABLE;
export const MESSAGE_TTL_DAYS = Number(process.env.MESSAGE_TTL_DAYS || 30);

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export { parseBody, cleanText, validateMessage, validateRoom } from "./pure.mjs";
import { cleanText, makeMessageItem as makeItem } from "./pure.mjs";

export function makeMessageItem(input) {
  return makeItem({ ...input, ttlDays: MESSAGE_TTL_DAYS });
}

export function log(level, msg, fields = {}) {
  console.log(JSON.stringify({ level, msg, ...fields, ts: new Date().toISOString() }));
}

export async function saveConnection({ connectionId, username, roomId }) {
  const now = new Date();
  await ddb.send(
    new PutCommand({
      TableName: CONNECTIONS_TABLE,
      Item: {
        connectionId,
        username: cleanText(username || "guest", 40),
        roomId,
        connectedAt: now.toISOString(),
        expiresAt: Math.floor(now.getTime() / 1000) + 24 * 60 * 60,
      },
    }),
  );
}

export async function deleteConnection(connectionId) {
  await ddb.send(
    new DeleteCommand({ TableName: CONNECTIONS_TABLE, Key: { connectionId } }),
  );
}

export async function moveConnectionToRoom(connectionId, roomId) {
  await ddb.send(
    new UpdateCommand({
      TableName: CONNECTIONS_TABLE,
      Key: { connectionId },
      UpdateExpression: "SET roomId = :roomId",
      ExpressionAttributeValues: { ":roomId": roomId },
    }),
  );
}

export async function listRoomConnections(roomId) {
  // Advanced point: Query the RoomIndex GSI instead of scanning the table.
  const result = await ddb.send(
    new QueryCommand({
      TableName: CONNECTIONS_TABLE,
      IndexName: "RoomIndex",
      KeyConditionExpression: "roomId = :roomId",
      ExpressionAttributeValues: { ":roomId": roomId },
    }),
  );
  return result.Items || [];
}

export async function saveMessage(item) {
  await ddb.send(new PutCommand({ TableName: MESSAGES_TABLE, Item: item }));
}

export async function getHistory(roomId, limit = 50) {
  const result = await ddb.send(
    new QueryCommand({
      TableName: MESSAGES_TABLE,
      KeyConditionExpression: "roomId = :roomId",
      ExpressionAttributeValues: { ":roomId": roomId },
      ScanIndexForward: false,
      Limit: Math.min(Math.max(limit, 1), 100),
    }),
  );
  return (result.Items || []).reverse();
}

function managementClient(event) {
  const { domainName, stage } = event.requestContext;
  return new ApiGatewayManagementApiClient({
    endpoint: `https://${domainName}/${stage}`,
  });
}

export async function postToConnection(event, connectionId, payload) {
  const client = managementClient(event);
  try {
    await client.send(
      new PostToConnectionCommand({
        ConnectionId: connectionId,
        Data: Buffer.from(JSON.stringify(payload)),
      }),
    );
    return true;
  } catch (err) {
    if (err.name === "GoneException" || err.$metadata?.httpStatusCode === 410) {
      await deleteConnection(connectionId); // stale connection cleanup
      return false;
    }
    throw err;
  }
}

export async function broadcastToRoom(event, roomId, payload, exceptConnectionId) {
  const connections = await listRoomConnections(roomId);
  const targets = connections.filter((c) => c.connectionId !== exceptConnectionId);
  const results = await Promise.allSettled(
    targets.map((c) => postToConnection(event, c.connectionId, payload)),
  );
  return { roomId, presence: connections.length, delivered: results.filter((r) => r.status === "fulfilled").length };
}
