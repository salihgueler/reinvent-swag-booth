#!/bin/zsh
# Runs a command with the AWS CLI and SDKs pointed at the local AWS Emulator (port 9297).
# Refuses to run if the credentials resolve to anything other than the emulator account.
set -euo pipefail
ENV_FILE="$HOME/.aws/emulator/9297.env"
[[ -f "$ENV_FILE" ]] || { echo "Missing $ENV_FILE. Start the emulator first (see README)."; exit 1; }
. "$ENV_FILE"
export NODE_EXTRA_CA_CERTS="$HOME/.aws/emulator/9297/ca.pem"
account=$(aws sts get-caller-identity --query Account --output text)
if [[ "$account" != "000000000000" ]]; then
  echo "These credentials point at account $account, not the emulator. Stopping."
  exit 1
fi
exec "$@"
