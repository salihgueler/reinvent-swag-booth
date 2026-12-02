#!/bin/zsh
# Source this file. Points the AWS CLI and SDKs at the real AWS account, never at the emulator.
# Profile and region can be overridden: RIV_CLOUD_PROFILE=personal RIV_CLOUD_REGION=eu-central-1
unset AWS_ENDPOINT_URL AWS_CA_BUNDLE NODE_EXTRA_CA_CERTS AWS_SHARED_CREDENTIALS_FILE AWS_CONFIG_FILE \
  AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
export AWS_PROFILE="${RIV_CLOUD_PROFILE:-default}"
export AWS_REGION="${RIV_CLOUD_REGION:-us-east-1}"
export AWS_DEFAULT_REGION="$AWS_REGION"
export AWS_PAGER=""

ACCOUNT=$(aws sts get-caller-identity --query Account --output text 2>/dev/null) || {
  echo "No valid session for profile $AWS_PROFILE. Run: aws login --profile $AWS_PROFILE"
  return 1 2>/dev/null || exit 1
}
if [[ "$ACCOUNT" == "000000000000" ]]; then
  echo "Profile $AWS_PROFILE resolves to the emulator account. Stopping."
  return 1 2>/dev/null || exit 1
fi
export ACCOUNT
