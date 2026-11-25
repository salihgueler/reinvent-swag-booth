#!/bin/zsh
# Clears every resource by restarting the emulator container (its state lives in memory).
# The emulator writes new credentials and a new certificate on each start; the scripts read them fresh.
set -euo pipefail
docker restart aws-emulator >/dev/null
for _ in {1..30}; do
  if curl -fs --cacert "$HOME/.aws/emulator/9297/ca.pem" https://127.0.0.1:9297/__admin/health >/dev/null 2>&1; then
    echo "Emulator restarted with empty state."
    exit 0
  fi
  sleep 1
done
echo "Emulator did not come back within 30 seconds. Check: docker logs aws-emulator"
exit 1
