[ThreadDock](../README.md) / Help

# Troubleshooting

Open **Settings → Advanced → Maintenance** first. After a restart, allow the radio and Matter server time to initialize. A brief HTTP 503 or Docker status of `starting` can occur during this period.

| Symptom | First check | What to do |
| --- | --- | --- |
| Installer reports a busy port | `ss -ltnp` | Identify the owner of 8585, 8586 or 5580. Keep unrelated applications running. ThreadDock uses fixed ports with host networking. |
| Radio missing or busy | `ls -l /dev/serial/by-id/` | Verify the data cable, firmware, selected path and exclusive access. A VM cannot own the same radio. |
| TUN or forwarding fails | [Preflight](unraid.md#preflight) | Check host support and routing policy. The installer expects both forwarding values to be 1. |
| Dashboard unreachable | Printed URL and `LAN_CIDR` | Use the actual host IPv4 address on the trusted LAN. Check the bridge, firewall and any client isolation. |
| HTTP 403 | Host name and browser address | Open the printed HTTPS URL directly. The dashboard validates the host and requires same-origin requests for actions. |
| Network setup is missing | **Settings → Advanced → Getting started** | Complete radio and host checks. Existing credentials or a saved network block replacement. Follow [network setup](network.md). |
| Role stays detached | Power and coverage | Move closer to the mesh and check the dataset source. Avoid creating a second network. |
| Map unavailable or missing a router | [Map checks](routers.md#troubleshooting) | Wait for attachment, then compare the router, neighbor and topology tables. |
| Template unavailable | [Build the template](firmware.md) | Include the empty template in the image build. Keep personalized firmware out of the source tree. |
| One router, zero devices | **Devices** | A leader can run alone. Pair a Matter product to complete step four. |
| Bluetooth unavailable | [Adapter checks](pairing.md#prepare-bluetooth) | Use [the Home Assistant app](pairing.md#set-up-a-new-thread-device) for a new product or a fresh sharing code for an existing one. Only direct Bluetooth pairing needs a host adapter. |
| Phone setup finished, guide still waiting | **Devices** and **Settings → Home Assistant** | Clear filters. Compare Matter server addresses. Reopening the guide starts a new comparison. Verify the device before retrying. |
| Code accepted, pairing fails | Window, proximity, IPv6 and multicast | Wake the device. Refresh **Devices** before retrying. Request a fresh sharing code or reopen pairing mode. |
| A paired node is offline | Device power and mesh range | Check coverage at the final location. Allow sleepy devices time to report. |
| Home Assistant sees no nodes | [Integration addresses](home-assistant.md) | Confirm both services use the same Matter server. Check the WebSocket path and integration status. |

## Collect diagnostics locally

```bash
bash check.sh
docker exec threaddock ot-ctl state
docker exec threaddock ot-ctl channel
docker exec threaddock ot-ctl rcp version
docker logs --tail 80 threaddock
```

For an issue, include the ThreadDock version, host version, radio model, failing step and a brief redacted error. Keep raw logs private. Remove names, IP addresses, USB identifiers, pairing codes, QR labels, datasets and keys before sharing anything. Never attach the data directory or a backup.

[Backup and recovery](maintenance.md) · [Pairing](pairing.md)
