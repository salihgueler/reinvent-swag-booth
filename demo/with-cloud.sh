#!/bin/zsh
# Runs a command against the real AWS account. Counterpart of with-emulator.sh.
set -euo pipefail
. "${0:A:h}/cloud-env.sh"
exec "$@"
