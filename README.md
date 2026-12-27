# ThreadDock

**Run a Thread border router and a Matter controller in one Unraid container.** Map your Thread network, prepare a second XIAO as a mesh extender and add Matter devices. Use the Home Assistant app for phone setup or pair directly from the dashboard with a compatible server.

[First radio](docs/radio.md) · [First radio guide in Dutch](docs/eerste-radio.md) · [3D print files](hardware/enclosure/) · [Unraid Apps](docs/community-apps.md) · [Manual install](#install-on-unraid) · [Add a device](#add-your-first-device) · [Firmware downloads](#firmware-downloads) · [Add or remove a router](#extend-your-network) · [Name routers](#name-your-routers) · [Detailed guides](#detailed-guides) · [Troubleshooting](docs/troubleshooting.md)

![A named climate sensor connected through a second router](docs/images/overview.png)

*Version 1.0.3 · For x86-64 Unraid. Screenshots use simulated devices and example addresses.*

[Explore the dashboard](docs/dashboard.md) · Select a device for readings, battery and connection. With the optional Home Assistant integration 0.5.2, [Matter device names sync in both directions](docs/dashboard.md#how-names-work).

**Network map or Compact** · Follow measured links on the map or group devices by router with signal bars. Use the switch next to **Add device**. Your browser remembers the choice. [See the three-router example with 20 devices](docs/dashboard.md#network-map-or-compact).

## First installation on Unraid

**New to ThreadDock?** In the Unraid template leave **USB Thread radio** at its default, fill in the host settings, select **Apply** and open the WebUI. ThreadDock starts with a four-step guide, a local firmware download and a USB port helper. Existing installations must keep their working radio mapping.

![The built-in radio guide converts an example serial port to a Unraid device setting](docs/images/first-radio.png)

Your **first radio stays connected to the server by USB**. The second board is optional. No phone, pairing code or second board is required to start a Thread network.

1. With the XIAO ESP32-C6 unplugged, fit the external antenna. [Flash the USB RCP file](docs/radio.md) on your computer. Skip flashing if the board already has this firmware.
2. Connect it to Unraid with a USB data cable. [Find its serial port](docs/radio.md#find-your-port). In the Unraid template, enter the actual port followed by `:/dev/ttyUSB0` under **USB Thread radio**. Example for ttyACM0 only — `/dev/ttyACM0:/dev/ttyUSB0`.
3. [Complete installation](docs/community-apps.md). In ThreadDock open **Settings → Advanced → Getting started**. Check **Connect the radio**, confirm the antenna and [create or reuse one network](docs/network.md). A connected network is ready for devices.

## Next steps

1. **For Home Assistant** set its reserved IPv4 address in `HA_IP` and [connect the integrations](docs/home-assistant.md).
2. **For a new device** leave ThreadDock open on the computer. Open Home Assistant on your phone, turn on Bluetooth and scan the label or enter the numeric code. No camera on the computer is required.
3. **For an extender** use a second XIAO with the public extender firmware. Use the USB cable on the computer once, then use a charger. See [USB setup](docs/usb.md).

**Upgrading from 0.4.x?** Set HA_IP before the update. The dashboard moves to HTTPS on the same port. Use the source and integration from the same version. [Read the migration guide](docs/access.md) before upgrading. [Check current test coverage](docs/verification.md).

## What you need

- Unraid with Docker running, a reserved IPv4 address, local IPv6 and multicast on a trusted LAN.
- A [flashed XIAO ESP32-C6](docs/radio.md) with USB RCP firmware, a data cable and the antenna that matches the firmware.
- For a **new Matter-over-Thread device**, use the Home Assistant Companion app on Android or iOS with Bluetooth enabled. No extra Bluetooth adapter on Unraid is required for this route. Without Home Assistant, use [server Bluetooth or a sharing code](docs/pairing.md).

> **Before you install**  
> Sign-in is on by default. Restrict HTTP and WebSocket controller access to a trusted Home Assistant source address. Keep these ports private. The container uses host networking and changes network settings. Read [network access and recovery](docs/unraid.md) first.

## 3D-printed enclosure

The optional **ThreadDock V2** case fits a XIAO ESP32-C6 with pin headers. Four clips hold the lid in place. Two spring tabs steady the board while leaving the USB-C port and SMA connector accessible.

[![The lid lifts to reveal the XIAO, antenna lead and SMA connector](hardware/enclosure/assembly.gif)](hardware/enclosure/)

[Print files and assembly guide](hardware/enclosure/) · [Nederlandse handleiding](hardware/enclosure/NL.md) · [Animated 3D model (.glb)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/ThreadDock-V2.glb)

## Firmware downloads

Use the file for your board's role. Both downloads are for the **Seeed Studio XIAO ESP32-C6**.

| Board | Download | After flashing |
| --- | --- | --- |
| 1 · Server radio | [USB RCP · External antenna (.bin)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/downloads/ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin) | [Fit the external antenna](docs/radio.md) before powering up. Keep it on the Unraid USB port. |
| 2 · Additional Thread router | [Mesh Extender · External antenna · USB Setup (.factory.bin)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/downloads/ThreadDock-XIAO-ESP32C6-Mesh-Extender-USB-Setup.factory.bin) | [Configure once over USB](docs/usb.md) before using a wall charger. |

[SHA-256 checksums](firmware/downloads/checksums.sha256) · [Download the USB helper](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/threaddock_usb.py) · [Firmware origins](THIRD_PARTY.md)

## Install on Unraid

**Community Applications** — [Follow the Apps setup guide](docs/community-apps.md) to use the published container. The steps below are the alternative source installation. Choose one method per server.

Already on an earlier version? Follow [Update and backup](docs/maintenance.md#update) to preserve your network.

1. Download the [source ZIP](https://github.com/marcvandecoevering/ThreadDock/archive/refs/heads/main.zip). Extract it. If you want the XIAO firmware builder, [prepare its empty template](docs/firmware.md) on your computer first. Copy the **contents** of the folder containing `Dockerfile` to `/mnt/user/appdata/threaddock-install`.
2. Open the Unraid terminal. Find the LAN interface and the radio path.

   ```bash
   ip -br -4 addr
   ls -l /dev/serial/by-id/
   ```

3. Replace all three placeholders with your own values. For example, an interface showing `192.0.2.24/24` uses subnet `192.0.2.0/24`. Use the actual LAN bridge, even if a shim has the same address. Only for direct pairing with a Bluetooth adapter on Unraid, complete [the adapter check](docs/pairing.md#prepare-bluetooth) first.

   ```bash
   cd /mnt/user/appdata/threaddock-install
   export LAN='YOUR_LAN_INTERFACE'
   export LAN_CIDR='YOUR_TRUSTED_SUBNET_IN_CIDR_FORMAT'
   export RADIO='/dev/serial/by-id/YOUR_USB_RADIO_ID'
   # Optional for Home Assistant: export HA_IP='YOUR_HOME_ASSISTANT_IPV4'
   bash install.sh
   ```

4. Open the address printed by the installer, usually `https://SERVER_IP:8585`. Select **Settings → Advanced → Getting started**. Check the radio and the host, then choose **Create a new network** or **Join an existing network**. If your network is already connected, keep it.
5. Wait for **Connected**. Select **Sync credentials to Matter** if offered. Run `bash check.sh` in the installation folder and enable **Autostart** for `threaddock` in Unraid.

The installer builds from source. It reads the server name and address from your host. See [installation options](docs/unraid.md) for multiple addresses or a custom name.

## Add your first device

1. [Connect Home Assistant](docs/home-assistant.md) to the border router and Matter server shown under **Settings → Home Assistant**. Keep your existing Thread network.
2. Open **Devices → Add device → New Matter device**. Choose **Android** or **iOS** and follow the instructions to sync the preferred Thread network to your phone.
3. Put the device in pairing mode. On your home Wi-Fi, enable Bluetooth and scan the product QR code **in the Home Assistant app** under **Settings → Connectivity → Matter → Add device**.
4. Return to the open guide. ThreadDock checks for new devices on the shared controller. Select **View devices**, verify the product and test it in Home Assistant. The phone can leave once setup is complete.

**Already paired elsewhere?** Choose **Existing Matter device** and use a fresh sharing code. **Adding a second XIAO?** Choose **Extra Thread router** for [one-time USB setup](docs/usb.md).

[Detailed phone instructions and other pairing methods](docs/pairing.md) · [Troubleshooting](docs/troubleshooting.md)

<details>
<summary>Show the setup checklist and pairing window</summary>

![Getting started checklist](docs/images/setup.png)

![Three ways to add a device](docs/images/pairing.png)

![Phone setup with Thread network name and automatic device check](docs/images/phone.png)

</details>

## Extend your network

**Already flashed the public Mesh Extender file? Start at step 2.** A USB charger supplies power. The public file starts without your Thread network.

1. Leave the first radio on Unraid. Flash the [Mesh Extender](#firmware-downloads) on a second board with [ESPHome Web](https://web.esphome.io/). Close the flasher.
2. Connect the second board to a PC or Mac with a USB data cable. It never needs a USB connection to Unraid. Open **Settings → Advanced → Routers and USB → USB setup**. Download the helper and run the commands on the computer with the USB cable.
3. Check for **READY**, verify the network and port, then type **JOIN**. After the save confirmation, move the board to a charger near the first antenna.
4. Allow a few minutes. Select **Refresh map**. Check **Devices** for the extender and confirm it is routing. Thread assigns roles automatically. [Check forwarding and placement](docs/routers.md#5-verify-forwarding).

**Start again** with **Settings → Advanced → Routers and USB → Remove router**. The [USB removal guide](docs/usb.md#remove-a-router-and-start-again) explains how to clear one extender with a separate confirmation.

**Optional private firmware** from [Add router](docs/routers.md) includes credentials and skips USB setup. Keep that file private. Only this method needs the [builder template](docs/firmware.md).

<details>
<summary>Show the interactive map and router wizard</summary>

![Example map with three routers](docs/images/network.png)

![XIAO firmware builder](docs/images/builder.png)

</details>

## Name your routers

Open **Devices → Thread routers → Rename**. Choose a unique name and save it. ThreadDock remembers the name when the router number changes. Install the [optional Home Assistant integration](docs/router-names.md#optional-home-assistant-integration) to see router names, roles and signal strength in Home Assistant. With integration 0.3.3 or later, renaming or resetting a router also updates its Home Assistant sensor IDs. Check references in automations and dashboards.

<details>
<summary>Show the device list and the rename window</summary>

![Thread routers in Devices](docs/images/devices.png)

![Rename a router](docs/images/rename.png)

</details>

## Detailed guides

| Task | Guide |
| --- | --- |
| Flash the radio and fit the antenna | [Hardware and firmware](docs/radio.md) |
| Configure Docker, IPv6, ports and access | [Unraid installation](docs/unraid.md) |
| Choose a network or extend its range | [Thread, Matter and additional routers](docs/network.md) |
| Join, reset or reuse an extender | [USB setup and removal](docs/usb.md) |
| Map links and test a second XIAO | [Thread routers](docs/routers.md) |
| Manage router names and sync them to Home Assistant | [Router names](docs/router-names.md) |
| Build the empty template from source | [Firmware build](docs/firmware.md) |
| Pair a new or shared device | [Pairing guide](docs/pairing.md) |
| Use an external controller with Home Assistant | [Optional integration](docs/home-assistant.md) |
| Update, back up or restore | [Maintenance](docs/maintenance.md) |
| Resolve a failed check | [Troubleshooting](docs/troubleshooting.md) |

See [test coverage](docs/maintenance.md#testing) for verified features and hardware tests still needed.

## Maintenance and license

[Weekly security checks](docs/security.md) · [Backup and recovery](docs/maintenance.md) · [MIT license for original work](LICENSE) · [Third-party notices](THIRD_PARTY.md)
