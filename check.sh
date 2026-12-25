#!/bin/bash
set -eu
docker inspect -f '{{.State.Status}} / {{.State.Health.Status}}' threaddock
docker exec threaddock bash -ec 'curl --noproxy "*" -fsS --max-time 8 "http://$LAN_IP:8585/health"; echo; ot-ctl state'
