# Deploy guide — Advanced Serverless Chat

Region used everywhere below: `ap-south-1` (Mumbai). Use one region consistently.

## 1. Prepare tools

- AWS CLI v2: `aws --version`
- AWS SAM CLI: `sam --version` (needed because the template uses the SAM transform and `CodeUri`)
- Node.js 22+ and `wscat`: `npm install -g wscat`
- Configure credentials the safe way: IAM Identity Center (SSO) or CloudShell is best.
  Never paste real access keys into chat, screenshots, or Git.

```bash
aws sts get-caller-identity   # proves login works, shows your account
```

## 2. Validate

```bash
sam validate --lint
npm run check
npm test
```

## 3. Deploy the stack

```bash
sam build
sam deploy --guided \
  --stack-name serverless-chat-advanced \
  --region ap-south-1 \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides AuthToken=<choose-a-strong-token> StageName=prod
```

CloudFormation creates: 2 DynamoDB tables, 6 Lambda functions, the WebSocket
API with 8 routes, the authorizer, access logging, throttling, an alarm, and
the S3 + CloudFront frontend hosting.

## 4. Read the outputs

```bash
aws cloudformation describe-stacks \
  --stack-name serverless-chat-advanced --region ap-south-1 \
  --query "Stacks[0].Outputs"
```

Note `WebSocketURL`, `FrontendURL`, and `FrontendBucketName`.

## 5. Upload the frontend

```bash
aws s3 sync frontend/ s3://<FrontendBucketName>/ --region ap-south-1
```

Open `FrontendURL`, paste the `WebSocketURL`, your name, room, and auth token,
then Connect. Open a second browser/tab with another name to chat live.

## 6. Test with wscat (two terminals)

```bash
wscat -c "wss://<api-id>.execute-api.ap-south-1.amazonaws.com/prod?token=<token>&username=Mayur&roomId=general"
> {"action":"joinRoom","roomId":"devops","username":"Mayur"}
> {"action":"sendMessage","roomId":"devops","username":"Mayur","message":"hello from advanced chat"}
> {"action":"getHistory","roomId":"devops","limit":50}
> {"action":"typing","roomId":"devops","username":"Mayur"}
> {"action":"ping"}
```

Verify storage:

```bash
aws dynamodb scan --table-name <ConnectionsTableName> --region ap-south-1
aws dynamodb scan --table-name <MessagesTableName> --region ap-south-1
```

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `Requires capabilities: [CAPABILITY_IAM]` | Template creates IAM roles | Add `--capabilities CAPABILITY_IAM` |
| Stack `ROLLBACK_COMPLETE` | One resource failed | CloudFormation > Events, read the first red reason, delete stack, deploy again |
| WebSocket connect returns 401/403 | Authorizer rejected the token | Check `?token=` matches the `AuthToken` parameter |
| Connect returns 500 | Missing Lambda permission or code error | Check `AWS::Lambda::Permission` per route + CloudWatch Logs |
| Message sent, nobody receives it | Wrong `action` name or stale connections | Send `{"action":"sendMessage",...}`; 410 connections are auto-deleted |
| History empty | Wrong room name | `getHistory` roomId must match the room messages were sent to |

## 8. Clean up (avoid charges)

```bash
aws s3 rm s3://<FrontendBucketName> --recursive --region ap-south-1
sam delete --stack-name serverless-chat-advanced --region ap-south-1
# or: aws cloudformation delete-stack --stack-name serverless-chat-advanced --region ap-south-1
```
