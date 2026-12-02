#!/bin/zsh
# Creates the same booth app in a real AWS account (profile "personal", eu-central-1 by default).
# Same resource names as the emulator version. The queue policy is included, so scans work from the start.
set -euo pipefail
cd "${0:A:h}/.."
. "${0:A:h}/cloud-env.sh"

TABLE=riv-booth QUEUE=riv-badge-scans RULE=riv-badge-scanned FN=riv-swag-picker ROLE=riv-swag-picker-role
step() { printf '\n\033[33m== %s\033[0m\n' "$1"; }
echo "Deploying to account $ACCOUNT in $AWS_REGION (profile $AWS_PROFILE)"
[[ -f dist/lambda/index.mjs ]] || { echo "Run npm run build first."; exit 1; }

step "1. Table for swag stock and scans"
aws dynamodb create-table --table-name $TABLE \
  --attribute-definitions AttributeName=pk,AttributeType=S --key-schema AttributeName=pk,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name $TABLE
TABLE_ARN=$(aws dynamodb describe-table --table-name $TABLE --query Table.TableArn --output text)
for item in hoodie:5 socks:10 stickers:50; do
  aws dynamodb put-item --table-name $TABLE \
    --item "{\"pk\":{\"S\":\"SWAG#${item%%:*}\"},\"remaining\":{\"N\":\"${item##*:}\"}}"
done
echo "seeded hoodie 5, socks 10, stickers 50"

step "2. Queue between the scanner and the swag picker"
QUEUE_URL=$(aws sqs create-queue --queue-name $QUEUE --query QueueUrl --output text)
QUEUE_ARN=$(aws sqs get-queue-attributes --queue-url $QUEUE_URL --attribute-names QueueArn --query Attributes.QueueArn --output text)
echo $QUEUE_ARN

step "3. EventBridge rule for badge scans, targeting the queue"
RULE_ARN=$(aws events put-rule --name $RULE \
  --event-pattern '{"source":["riv.booth"],"detail-type":["BadgeScanned"]}' --query RuleArn --output text)
aws events put-targets --rule $RULE --targets "Id=badge-queue,Arn=$QUEUE_ARN" --query FailedEntryCount --output text
POLICY=$(cat <<JSON
{"Version":"2012-10-17","Statement":[{"Sid":"BadgeRuleSends","Effect":"Allow",
"Principal":{"Service":"events.amazonaws.com"},"Action":"sqs:SendMessage","Resource":"$QUEUE_ARN",
"Condition":{"ArnEquals":{"aws:SourceArn":"$RULE_ARN"}}}]}
JSON
)
aws sqs set-queue-attributes --queue-url $QUEUE_URL --attributes "$(jq -cn --arg p "$POLICY" '{Policy: $p}')"
echo "Queue policy set for $RULE"

step "4. Role for the function"
aws iam create-role --role-name $ROLE --query Role.Arn --output text --assume-role-policy-document \
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam attach-role-policy --role-name $ROLE \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
ACCESS=$(jq -cn --arg t "$TABLE_ARN" --arg q "$QUEUE_ARN" '{Version:"2012-10-17",Statement:[
  {Effect:"Allow",Action:["dynamodb:UpdateItem","dynamodb:PutItem"],Resource:$t},
  {Effect:"Allow",Action:["sqs:ReceiveMessage","sqs:DeleteMessage","sqs:GetQueueAttributes"],Resource:$q}]}')
aws iam put-role-policy --role-name $ROLE --policy-name riv-booth-access --policy-document "$ACCESS"
sleep 10  # IAM needs a few seconds before Lambda can use a new role

step "5. Lambda function that picks the swag"
rm -f dist/lambda.zip
(cd dist/lambda && zip -q ../lambda.zip index.mjs)
aws lambda create-function --function-name $FN --runtime nodejs22.x --handler index.handler \
  --role "arn:aws:iam::$ACCOUNT:role/$ROLE" --zip-file fileb://dist/lambda.zip \
  --timeout 15 --environment "Variables={TABLE_NAME=$TABLE}" --query FunctionArn --output text
aws lambda wait function-active-v2 --function-name $FN

step "6. Connect the queue to the function"
aws lambda create-event-source-mapping --function-name $FN --event-source-arn $QUEUE_ARN \
  --batch-size 1 --function-response-types ReportBatchItemFailures --query State --output text

step "Ready. Scan a badge with: npm run cloud:scan -- <name>"
