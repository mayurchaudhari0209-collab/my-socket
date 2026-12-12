// REQUEST authorizer for $connect.
// Advanced point: reject unauthenticated WebSocket connections before any
// chat Lambda runs. The client connects with ?token=<AUTH_TOKEN>&username=<name>
// In production, replace the shared token with Cognito JWT validation.
export const handler = async (event) => {
  const token = event.queryStringParameters?.token || "";
  const username = (event.queryStringParameters?.username || "guest").slice(0, 40);
  const expected = process.env.AUTH_TOKEN || "";
  const allowed = expected.length > 0 && token === expected;
  return {
    isAuthorized: allowed,
    context: { username },
  };
};
