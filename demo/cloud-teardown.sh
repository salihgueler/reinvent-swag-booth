#!/bin/zsh
# Removes everything cloud-setup.sh created. Only touches the riv-* resources named below.
set -euo pipefail
. "${0:A:h}/cloud-env.sh"

TABLE=riv-booth QUEUE=riv-badge-scans RULE=riv-badge-scanned FN=riv-swag-picker ROLE=riv-swag-picker-role
echo "Removing the booth from account $ACCOUNT in $AWS_REGION"
for uuid in $(aws lambda list-event-source-mappings --function-name $FN --query 'EventSourceMappings[].UUID' --output text 2>/dev/null); do
  aws lambda delete-event-source-mapping --uuid $uuid --query State --output text
done
aws lambda delete-function --function-name $FN 2>/dev/null || true
aws events remove-targets --rule $RULE --ids badge-queue 2>/dev/null || true
aws events delete-rule --name $RULE 2>/dev/null || true
QUEUE_URL=$(aws sqs get-queue-url --queue-name $QUEUE --query QueueUrl --output text 2>/dev/null || true)
[[ -n "$QUEUE_URL" ]] && aws sqs delete-queue --queue-url $QUEUE_URL
aws iam delete-role-policy --role-name $ROLE --policy-name riv-booth-access 2>/dev/null || true
aws iam detach-role-policy --role-name $ROLE \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole 2>/dev/null || true
aws iam delete-role --role-name $ROLE 2>/dev/null || true
aws dynamodb delete-table --table-name $TABLE --query TableDescription.TableStatus --output text 2>/dev/null || true
echo "Done."
