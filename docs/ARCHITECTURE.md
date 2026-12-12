# Architecture notes

## Request flow

1. Client opens `wss://<api-id>.execute-api.ap-south-1.amazonaws.com/prod?token=...&username=...&roomId=...`
2. API Gateway runs the Lambda authorizer. Bad token = connection rejected.
3. `$connect` Lambda saves `connectionId + username + roomId` in DynamoDB.
4. Client sends JSON with an `action`. `RouteSelectionExpression` is
   `$request.body.action`, so the action name selects the route.
5. `sendMessage` validates, stores the message, queries the `RoomIndex` GSI
   for everyone in that room, and calls `postToConnection` for each.
6. A 410 Gone response means that client vanished; its row is deleted.
7. `$disconnect` deletes the connection row. TTL deletes anything missed.

## Data model

Connections: PK `connectionId`; GSI `RoomIndex` (PK `roomId`, SK `connectedAt`).
Messages: PK `roomId`, SK `sentAt` (ISO time, so Query returns chat order).

## Scaling notes

- DynamoDB on-demand + Lambda scale automatically; the broadcast loop is the
  first bottleneck in very large rooms. At that point, move fan-out to
  DynamoDB Streams -> SQS -> worker Lambdas, or use AppSync / IoT Core.
- API Gateway WebSocket limits: 2-hour connection, 10-minute idle timeout.
  The frontend sends a `ping` every 60s and reconnects with backoff.
- Stage throttling is set to 50 req/s steady, 100 burst; raise per workload.

## Security notes

- Shared-token auth is a teaching step. Production: Cognito user pool,
  validate the JWT (issuer, audience, expiry) in the authorizer.
- Frontend bucket is private; only CloudFront (OAC) can read it.
- Each Lambda has its own least-privilege policy; no AdministratorAccess.
