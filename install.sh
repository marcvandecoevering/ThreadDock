#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${RADIO:?Set RADIO}" "${LAN:?Set LAN}"
[[ "$LAN" =~ ^[a-zA-Z0-9_.-]+$ && -d /sys/class/net/$LAN ]] || { echo "Invalid LAN interface"; exit 1; }
if [[ -z "${LAN_IP:-}" ]]; then
 mapfile -t addresses < <(ip -o -4 addr show dev "$LAN" scope global | awk '{split($4,a,"/");print a[1]}')
 [[ ${#addresses[@]} -eq 1 ]] || { echo "Set LAN_IP to one IPv4 address on $LAN"; exit 1; }
 LAN_IP=${addresses[0]}
fi
SERVER_HOSTNAME=$(hostname -s)
SERVER_NAME=${SERVER_NAME:-$SERVER_HOSTNAME}
[[ -c "$RADIO" && "$RADIO" == /dev/serial/by-id/* && -c /dev/net/tun ]] || { echo "Check RADIO and /dev/net/tun"; exit 1; }
[[ "$LAN_IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 1
ip -o -4 addr show dev "$LAN" | grep -F " $LAN_IP/" >/dev/null || { echo "LAN_IP does not belong to LAN"; exit 1; }
: "${LAN_CIDR:?Set LAN_CIDR}"
[[ "$(cat /proc/sys/net/ipv6/conf/all/forwarding)" = 1 && "$(cat /proc/sys/net/ipv4/ip_forward)" = 1 ]] || { echo "Host forwarding is required"; exit 1; }
if ip link show wpan0 &>/dev/null || fuser "$RADIO" &>/dev/null; then echo 'Thread interface or radio already in use'; exit 1; fi
if docker container inspect threaddock &>/dev/null; then echo 'Container already exists. No changes made.'; exit 1; fi
if ss -ltn | grep -E ':(8585|8586|5580)[[:space:]]'; then echo 'Port 8585, 8586 or 5580 is in use'; exit 1; fi
bluetooth=()
if [[ -n "${BLUETOOTH_ADAPTER:-}" ]]; then
 [[ "$BLUETOOTH_ADAPTER" =~ ^[0-9]+$ && -d "/sys/class/bluetooth/hci$BLUETOOTH_ADAPTER" && -S /run/dbus/system_bus_socket ]] && pgrep -x bluetoothd >/dev/null || { echo "Check the selected HCI adapter and BlueZ"; exit 1; }
 bluetooth=(-e NOBLE_BINDINGS=dbus -e BLUETOOTH_ADAPTER="$BLUETOOTH_ADAPTER" -v /run/dbus:/run/dbus:ro)
fi
image=threaddock:1.0.0
if [[ ! -e "$LAN-before.conf" ]]; then
 sysctl net/ipv6/conf/"$LAN"/{disable_ipv6,autoconf,accept_ra_defrtr,accept_ra,accept_ra_rt_info_max_plen} > "$LAN-before.conf"
fi
if [[ "${USE_LOADED:-0}" == 1 ]]; then
 docker image inspect "$image" >/dev/null
elif [[ -f threaddock-amd64.tar.gz ]]; then
 sha256sum -c SHA256SUMS
 docker load -i threaddock-amd64.tar.gz
else
 docker build -t "$image" .
fi
# The Docker CLI uses colons as device separators. The ESP USB ID contains colons.
data=/mnt/user/appdata/threaddock
[[ ! -L "$data" ]] || exit 1
if [[ ! -d "$data" ]]; then install -d -m 710 -g 1000 "$data"; fi
if [[ ! -L "$data/.radio" ]]; then ln -s "$RADIO" "$data/.radio"; fi
[[ "$(readlink "$data/.radio")" == "$RADIO" && -c "$data/.radio" ]] || exit 1
[[ ! -L "$data/dashboard" ]] || exit 1
install -d -m 700 -o 1001 -g 1001 "$data/dashboard"
docker run -d "${bluetooth[@]}" --name threaddock --restart unless-stopped --network host --cap-add NET_ADMIN \
 --stop-timeout 30 --device "$data/.radio:/dev/ttyUSB0" --device /dev/net/tun:/dev/net/tun \
 -e HA_IP="${HA_IP:-}" -e LAN_IP="$LAN_IP" -e BACKBONE_IF="$LAN" -e LAN_CIDR="$LAN_CIDR" \
 -e SERVER_NAME="$SERVER_NAME" -e SERVER_HOSTNAME="$SERVER_HOSTNAME" \
 --mount type=bind,src="/proc/sys/net/ipv6/conf/$LAN",dst=/td-ipv6 \
 -v /mnt/user/appdata/threaddock:/data -v "$data/dashboard:/dashboard" \
 --label net.unraid.docker.managed=dockerman --label "net.unraid.docker.webui=https://[IP]:8585/" \
 --log-opt max-size=5m --log-opt max-file=3 "$image"
echo "https://$LAN_IP:8585"
