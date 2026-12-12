#!/usr/bin/env bash
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
STACK="${STACK_NAME:-serverless-chat-advanced}"
: "${AUTH_TOKEN:?Set AUTH_TOKEN to a strong token first, e.g. AUTH_TOKEN=... ./scripts/deploy.sh}"
sam validate --lint
sam build
sam deploy --stack-name "$STACK" --region "$REGION" \
  --capabilities CAPABILITY_IAM --resolve-s3 \
  --parameter-overrides "AuthToken=$AUTH_TOKEN" StageName=prod
aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
  --query "Stacks[0].Outputs" --output table
