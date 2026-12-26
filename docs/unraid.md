[ThreadDock](../README.md) / Unraid

# Docker and network settings

## Preflight

Run from the Unraid terminal before installing. Use an x86-64 server with Docker, TUN support, an available USB radio and enough space for the two upstream images and the combined image. Only the combined container runs. To use the optional XIAO builder, [compile the template](firmware.md) before copying the source to the host.

```bash
uname -m
docker version
df -h /var/lib/docker
ip -br -4 addr
ip -4 route
ls -l /dev/serial/by-id/ /dev/net/tun
sysctl net.ipv4.ip_forward net.ipv6.conf.all.forwarding
ss -ltn | grep -E ':(8585|8586|5580)[[:space:]]'
```

Both forwarding values must be 1. Review routing and firewall policy with the server administrator before enabling host forwarding. The installer stops if forwarding is disabled. A matching listener means another application owns a required port. Resolve the conflict before installing. Leave all unrelated services running.

## Installation options

Use the [Quick Start](../README.md#install-on-unraid) after the checks. The installer accepts environment variables in the same terminal session.

| Variable | Selection |
| --- | --- |
| `LAN` | Actual LAN bridge or interface, for example `br0`. Avoid Docker bridges, VPN adapters and shim interfaces. |
| `LAN_CIDR` | Trusted IPv4 source subnet allowed to use the management interfaces. Use the smallest suitable subnet. |
| `RADIO` | Full persistent serial path. One radio belongs to one border router. |
| `LAN_IP` | Optional when exactly one IPv4 address is available on the selected interface. Required otherwise. |
| `SERVER_NAME` | Optional display name. Defaults to the host's short name. |
| `BLUETOOTH_ADAPTER` | Optional numeric HCI ID. Requires [host BLE support](pairing.md#prepare-bluetooth). |

For a different name, set `export SERVER_NAME='Workshop'` before installation. If the address changes, recreate the container with the new settings and update external integration addresses. Reserve the server address in DHCP to avoid this.

## What changes on the host

The container uses host networking with NET_ADMIN. The dashboard runs as UID 1001 and Matter as UID 1000. The radio and TUN device are mapped explicitly. A local helper in the same container reads OpenThread tables and handles a rate-limited echo test to a recently reported remote child. It communicates with the dashboard over a local Unix socket. It adds no listening TCP port. OpenThread manages its forwarding rules, IP sets and NAT64. The installer records interface settings in `<interface>-before.conf` on the first run. Store a separate copy.

ThreadDock enables IPv6 on the selected interface, sets `accept_ra=2` and accepts route information prefixes up to /64. When IPv6 was disabled, it also disables automatic global addressing and default-router learning on that interface. Review these settings before using a host with custom IPv6 routing. Settings are reapplied when the container starts.

| TCP | Purpose |
| --- | --- |
| 8585 | Dashboard and setup actions |
| 8586 | OpenThread REST API |
| 5580 | Matter dashboard and WebSocket at `/ws` |

The dashboard allows LAN_CIDR on the selected interface or shim. Native controllers allow loopback and the selected HA_IP only. They block non-loopback IPv6 TCP access to these ports. This is separate from local IPv6 traffic for Matter devices. mDNS and multicast must work between the server and devices. Keep them on the same trusted LAN during setup.

**The dashboard uses HTTPS.** Use [first login](access.md). The single HA_IP client can read network secrets and manage devices directly using HTTP and WS. Restrict access at the network boundary. Avoid public tunnels, port forwarding and untrusted guest clients. Check exposure after changing a bridge, Docker networking or firewall software.

## Verify

```bash
bash check.sh
docker exec threaddock ot-ctl state
docker exec threaddock ot-ctl rcp version
docker exec threaddock iptables -vnL TD_LAN
```

Use the firewall tools inside the container for this check. On some hosts, Unraid uses legacy iptables while ThreadDock uses nftables. A missing chain in the host tool alone does not establish whether the rules are active. Check that the dashboard is reachable from a trusted PC and that only the server and the configured Home Assistant host can reach the two controller ports.

A healthy container confirms that the two local APIs respond. Check **Settings → Advanced → Getting started** separately to confirm network membership and device pairing. Enable Unraid Autostart and verify after your next scheduled server restart.

[Maintenance and rollback](maintenance.md) · [Troubleshooting](troubleshooting.md)
