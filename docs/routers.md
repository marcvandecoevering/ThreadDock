[ThreadDock](../README.md) / Thread Network

# Add a second XIAO ESP32-C6

Keep the first board plugged into your server. It is the USB radio for the border router. The **second** board runs its own Thread stack and needs only power after installation. No additional Docker container, Bluetooth adapter, Wi-Fi credentials or Home Assistant integration is required for this step.

| Board | Firmware | Where it runs |
| --- | --- | --- |
| First XIAO | [USB RCP firmware](radio.md) | Connected to the ThreadDock host |
| Second XIAO | [Public USB Setup](usb.md) or private **Add router** image | USB charger near the edge of good coverage |

## Which file did you flash?

- **Mesh Extender USB Setup** or **ThreadDock-XIAO-C6.factory.bin** — [send your network over USB once](usb.md), then jump to [Check the new node](#4-check-the-new-node). No template is needed.
- **Private image from Add router** — the network is included. Follow steps 1–4 below. Never share that file.
- **USB RCP** — this is the server radio. A second RCP cannot operate independently on a charger.

To start over, see [Remove a router](usb.md#remove-a-router-and-start-again).

Use **Add device** for a Matter product. A dedicated router appears under **Network** and [Devices → Thread routers](router-names.md) and does not add a Matter device or complete the first device checklist item.

## 1. Check the first radio

Open **Overview → View network map**. Confirm that the network name and channel are correct. A new installation with a single leader and zero measured links is normal. If you see **Map unavailable**, allow startup to finish and select **Refresh map**.

If you want a private image and see **Template unavailable**, complete [the one-time build](firmware.md) before going further.

## 2. Prepare a private firmware file

1. With the second board unplugged, fit the antenna. For the external antenna, attach the SMA connector to the cable and press the U.FL plug straight down onto the board. Avoid side pressure on the connector.
2. Select **Settings → Advanced → Routers and USB → Firmware builder**. Confirm the network shown in the wizard. Use a XIAO ESP32-C6 with 4 MB flash. Other ESP models and other boards can use different pins.
3. Choose **External** for a connected 2.4 GHz U.FL antenna or **Built-in** for the ceramic antenna. The [Seeed RF switch](https://wiki.seeedstudio.com/xiao_esp32c6_getting_started/) is powered by GPIO3 low. The firmware waits 100 ms and sets GPIO14 high for external or low for internal before starting OpenThread.
4. Read the warning, check **I will keep this file private** and choose **Build & download .bin**. The server uses the active dataset automatically. For the external antenna the file is named `td-extender-external-private.bin`.

![Add router wizard showing the antenna selection and private download warning](images/builder.png)

> **Keep the file private.** It contains the active network credentials in readable form. Use HTTPS and keep sign-in enabled. Clients with dashboard access can generate an image if the builder is active. The checkbox is a reminder, not access control. Avoid cloud-synced folders, screenshots of keys and public uploads. Erase the board before transferring ownership.

## 3. Flash only the second board

1. Use a USB data cable to connect the second board to a computer. Identify its USB port before proceeding. Leave the first radio on the server.
2. Use a trusted local flashing tool or open [ESPHome Web](https://web.esphome.io/) in a Web Serial browser. Select **Connect**, choose the correct serial port, then select **Install** and the private factory image. Skip the generic first-use setup.
3. Installation replaces the firmware. A previously used board may keep its old network in nonvolatile storage. Back up anything needed and erase **that second board only** before reusing it for a different network. A fresh board can be flashed directly.
4. Wait for installation to finish. Reset or power-cycle the board. Remove the private download when done.

<details>
<summary>Local command-line flashing with esptool</summary>

Install [Espressif esptool](https://docs.espressif.com/projects/esptool/en/latest/esp32c6/) in a Python environment. Replace both placeholders. The download is a merged factory image for offset 0. Check the exact port first.

```bash
python -m esptool --chip esp32c6 --port YOUR_SECOND_BOARD_PORT write-flash 0x0 YOUR_PRIVATE_IMAGE.bin
```

</details>

## 4. Check the new node

Start near the first radio. Select **Check network map** and allow a few minutes. The map refreshes every 30 seconds while open and the server reuses results for up to 24 seconds.

A [Full Thread Device](https://esphome.io/components/openthread/) may first join as a child. Open **Settings → Advanced → Connection details** and select the local router to check **Attached children**. The network decides when to promote a router-eligible device. If a second router appears, select it and check the reported links. Matching channel and network name alone cannot establish that two boards are in the same partition.

Move the second board to a USB charger between the existing mesh and the weak area. A landing or hallway often works better than the far end of a room without coverage. Keep the antenna clear of metal. Check the map again after moving it.

![Simulated network with three routers, one child and two measured links](images/network.png)

## 5. Verify forwarding

In the **example** above, router 21 has a direct connection to the server and is the next hop for router 29. The Bathroom sensor is attached to router 21. Select **Connection details** on a router for the full graph and path tests.

- **Link quality** ranges from 1 (weak) to 3 (strong). A missing or zero value is unknown. A connection uses the lower of the reported nonzero directional qualities when both are available.
- **Avg. RSSI** is the local radio's average received signal level for a direct neighbor. A less negative value indicates a stronger signal. A remote router may have no local RSSI.
- **Next hop for** shows destinations where this router is the first forwarding hop reported by the local router table. A route or child entry alone cannot prove recent traffic.
- **Test path** sends one ICMPv6 echo to a child recently reported under a remote router. A reply is evidence of reachability through the child's Thread parent at that moment. It does not measure continuous traffic or identify a Matter product. No reply is inconclusive. Wake the child, refresh the map and try again after ten seconds.

A router with no children can still relay traffic to other routers. Thread may change parent, router ID, leader and routes automatically. The map is a snapshot. It places devices for readability and shows only reported links. Missing responses can produce a partial map.

## Give a router a name

Open **Devices → Thread routers → Rename**. See [router names and Home Assistant](router-names.md) for syncing and offline behavior.

## Troubleshooting

| Observation | Check |
| --- | --- |
| One router after flashing | Inspect its children first. Confirm power and complete [USB setup](usb.md) for a public image. Move closer and check the antenna selection. |
| Separate leaders | Check for a disconnected [partition](https://openthread.io/guides/thread-primer/node-roles-and-types), a stale dataset or insufficient coverage. Leave the existing network in place. |
| Child visible, no second router | Role promotion is automatic. Do not repeatedly reset the board. |
| Missing map or links | Run the read-only checks below after startup. Some devices omit diagnostic responses. |
| No Test path button | Select a router with a remote child. The test only targets children currently listed behind another router. |

```bash
docker exec threaddock ot-ctl router table
docker exec threaddock ot-ctl neighbor table
docker exec threaddock ot-ctl meshdiag topology children
```

Keep output with device identifiers private. See the [OpenThread CLI reference](https://openthread.io/reference/cli/commands) for table fields.

**Hardware test** — The public extender joined a two-board network on a wall charger near the first radio. It initially appeared as a child and became a router after about a minute. Both routers reported link quality 3 and the extender replied to three direct pings. The delay can vary. No downstream child was available to test forwarding. [More test details](maintenance.md#testing)
