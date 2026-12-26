#!/usr/bin/env bash
set -euo pipefail
# No physical radio on CI. Boot the unprivileged HTTPS dashboard in isolation.
docker run --rm --network none --cap-drop ALL --user 1001:1001 \
  --security-opt=no-new-privileges --entrypoint /bin/bash "$1" -ec '
 dir=$(mktemp -d)
 export LAN_IP=127.0.0.1 BACKBONE_IF=lo THREADDOCK_DASHBOARD=$dir
 node /dock/server.mjs &
 pid=$!
 for i in {1..25}; do
   if [[ -s "$dir/setup-code" ]] && curl --noproxy "*" -fsS --cacert "$dir/server.crt" https://127.0.0.1:8585/api/access | grep -q "setup.*true"; then
     test "$(curl --noproxy "*" --cacert "$dir/server.crt" -s -o /dev/null -w "%{http_code}" https://127.0.0.1:8585/api/status)" = 401
     kill "$pid"
     exit 0
   fi
   sleep 1
 done
 exit 1
'
