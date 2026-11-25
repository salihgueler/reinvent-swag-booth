#!/bin/zsh
# The fix for the "missing scan" beat: allow the badge rule (and only that rule) to send to the queue.
set -euo pipefail
. "$HOME/.aws/emulator/9297.env"
[[ "$(aws sts get-caller-identity --query Account --output text)" == "000000000000" ]] || { echo "Not the emulator. Stopping."; exit 1; }

QUEUE_URL=$(aws sqs get-queue-url --queue-name riv-badge-scans --query QueueUrl --output text)
QUEUE_ARN=$(aws sqs get-queue-attributes --queue-url $QUEUE_URL --attribute-names QueueArn --query Attributes.QueueArn --output text)
RULE_ARN=$(aws events describe-rule --name riv-badge-scanned --query Arn --output text)

POLICY=$(cat <<JSON
{"Version":"2012-10-17","Statement":[{"Sid":"BadgeRuleSends","Effect":"Allow",
"Principal":{"Service":"events.amazonaws.com"},"Action":"sqs:SendMessage","Resource":"$QUEUE_ARN",
"Condition":{"ArnEquals":{"aws:SourceArn":"$RULE_ARN"}}}]}
JSON
)
ATTRS=$(jq -cn --arg p "$POLICY" '{Policy: $p}')
aws sqs set-queue-attributes --queue-url $QUEUE_URL --attributes "$ATTRS"
echo "Queue policy set: EventBridge rule riv-badge-scanned can send to riv-badge-scans"
