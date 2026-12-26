#!/usr/bin/env bash
set -euo pipefail
# No physical radio on CI. Boot the unprivileged HTTPS dashboard in isolation.
docker run --rm --network none --cap-drop ALL --user 1001:1001 \
  --security-opt=no-new-privileges --entrypoint /bin/bash "$1" -ec '
 dir=$(mktemp -d)
 export LAN_IP=127.0.0.1 BACKBONE_IF=lo THREADDOCK_DASHBOARD=$dir
 node /dock/radio-only.mjs &
 setup_pid=$!
 for i in {1..25}; do
   if [[ -s "$dir/server.crt" ]] && curl --noproxy "*" -fsS --cacert "$dir/server.crt" https://127.0.0.1:8585/health | grep -q "radio-setup"; then
     break
   fi
   sleep 1
 done
 curl --noproxy "*" -fsS --cacert "$dir/server.crt" https://127.0.0.1:8585/ | grep -q "radio.js"
 test ! -f "$dir/setup-code"
 kill "$setup_pid"
 wait "$setup_pid" || test $? = 143
 node /dock/server.mjs &
 pid=$!
 for i in {1..25}; do
   if [[ -s "$dir/setup-code" ]] && curl --noproxy "*" -fsS --cacert "$dir/server.crt" https://127.0.0.1:8585/api/access | grep -q "setup.*true"; then
     test "$(curl --noproxy "*" --cacert "$dir/server.crt" -s -o /dev/null -w "%{http_code}" https://127.0.0.1:8585/api/status)" = 401
     curl --noproxy "*" -fsS --cacert "$dir/server.crt" https://127.0.0.1:8585/radio/usb-rcp.bin > "$dir/radio.bin"
     echo "8343fd02404c2a508eb7802d2390e42cb69898626b5cdc0b85a1e6e12aaa20f5  $dir/radio.bin" | sha256sum -c -
     kill "$pid"
     exit 0
   fi
   sleep 1
 done
 exit 1
'
