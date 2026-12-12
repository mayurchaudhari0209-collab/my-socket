# Advanced Serverless Chat on AWS

An advanced-level version of the basic serverless chat project
(CloudFormation + API Gateway WebSocket + Lambda + DynamoDB).

## What is advanced here, compared with the basic 3-function version?

| Basic version | This advanced version |
|---|---|
| 3 Lambdas: connect, disconnect, sendMessage | 6 Lambdas: + authorizer, room manager, history |
| No auth | Lambda REQUEST authorizer on `$connect` (token) |
| One global chat, `Scan` all connections | Rooms, presence, typing, ping; `Query` on a GSI |
| Messages stored forever | DynamoDB TTL auto-expiry (default 30 days) |
| No history on join | `getHistory` route, last 50 messages |
| Inline ZipFile code in the template | Real `src/` code, SAM `CodeUri`, unit tests |
| Broad IAM policies | Least-privilege per-function policies |
| No frontend hosting | S3 + CloudFront (OAC, private bucket) frontend |
| No observability | Access logs, structured JSON logs, X-Ray tracing, CloudWatch alarm, throttling |
| Manual testing only | `npm test`, `npm run check`, deploy/cleanup scripts |

## Architecture

```
Browser / wscat
  |  wss://.../prod?token=...&username=Mayur&roomId=general
  v
API Gateway WebSocket API  -- authorizer Lambda checks token on $connect
  |  routes: $connect $disconnect sendMessage joinRoom leaveRoom typing getHistory ping
  v
Lambda functions (Node.js 22, AWS SDK v3)
  |                         |
  v                         v
DynamoDB Connections     DynamoDB Messages
(connectionId PK,        (roomId PK, sentAt SK,
 RoomIndex GSI, TTL)      TTL, PITR, encryption)
  |
  +-- postToConnection broadcast to the room, 410 = delete stale connection

Frontend: S3 (private) -> CloudFront (OAC) -> browser
```

## Quick start

See `DEPLOY.md`. In short:

```bash
sam build
sam deploy --guided --parameter-overrides AuthToken=<choose-a-strong-token>
# upload frontend/ to the FrontendBucketName output, then open FrontendURL
```

Test from the terminal:

```bash
wscat -c "wss://<api-id>.execute-api.ap-south-1.amazonaws.com/prod?token=<token>&username=Mayur&roomId=general"
> {"action":"sendMessage","roomId":"general","username":"Mayur","message":"hello"}
> {"action":"getHistory","roomId":"general","limit":50}
> {"action":"typing","roomId":"general","username":"Mayur"}
```

## Interview talking points

- Why WebSocket API, not REST: persistent two-way connection, server push.
- Why a GSI: broadcasting to a room with `Query`, not a full table `Scan`.
- Stale connections: `postToConnection` returns 410 Gone, so delete the row.
- Authorizer on `$connect` only: authenticate once, then route by action.
- TTL: chat history and dead connections clean themselves up.
- Least privilege: each Lambda only gets the table rights it needs.
- Next production step: replace the shared token with Cognito JWT validation,
  add WAF/rate limiting per user, and DynamoDB Streams + SQS for fan-out at scale.
