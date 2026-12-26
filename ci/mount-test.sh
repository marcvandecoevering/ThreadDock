#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
# Run the actual mount check using sample mountinfo, with no host changes.
sed -n '/^    \[\[ -f \/td-ipv6/,/Match the IPv6 settings path/p' root/start |
 sed "s@-f /td-ipv6/disable_ipv6@-f $tmp/settings@;s@/proc/self/mountinfo@$tmp/mountinfo@" > "$tmp/check"
test -s "$tmp/check"
touch "$tmp/settings"
# Run the same setup marker check against a real null device, without a radio.
sed -n '/^guide_only=0/,/^fi$/p' root/start | sed 's@/dev/ttyUSB0@/missing-td-radio@g;s@/dev/td-setup@/dev/null@g' > "$tmp/mode"
echo 'test "$guide_only" = 1' >> "$tmp/mode"
THREADDOCK_CA=1 bash -eu "$tmp/mode"
if THREADDOCK_CA=0 bash -eu "$tmp/mode"; then exit 1; fi
echo '320 212 0:21 /sys/net/ipv6/conf/br0 /td-ipv6 rw,nosuid,nodev - proc proc rw' > "$tmp/mountinfo"
BACKBONE_IF=br0 bash "$tmp/check"
if BACKBONE_IF=br1 bash "$tmp/check"; then exit 1; fi
echo '320 212 0:21 /sys/net/ipv6/conf/br0 /td-ipv6 ro,nosuid,nodev - proc proc rw' > "$tmp/mountinfo"
if BACKBONE_IF=br0 bash "$tmp/check"; then exit 1; fi
