# ThreadDock

**Run a Thread border router and a Matter controller in one Unraid container.** Set up a Thread network, pair Matter devices and check their status from a local dashboard. Home Assistant is optional.

[Install](#install-on-unraid) · [Add a device](#add-your-first-device) · [Detailed guides](#detailed-guides) · [Troubleshooting](docs/troubleshooting.md)

![ThreadDock overview with a connected Thread network, channel, router count and host checks](docs/images/overview.png)

*Version 0.2.0 · Test build for x86-64 Unraid. Screenshots use simulated devices and example addresses.*

## What you need

- Unraid with Docker running, a reserved IPv4 address, local IPv6 and multicast on a trusted LAN.
- A [flashed XIAO ESP32-C6](docs/radio.md) with USB RCP firmware, a data cable and the antenna that matches the firmware.
- For a **new Thread device** that needs Bluetooth during setup, a separate supported Bluetooth adapter and BlueZ on the server. An existing Matter controller can also [share an already connected device](docs/pairing.md).

> **Before you install**  
> The dashboard and controller APIs have no login. Every client on the allowed subnet can manage devices. Keep these ports private. The container uses host networking and changes network settings. Read [network access and recovery](docs/unraid.md) first.

## Install on Unraid

1. Download the [source ZIP](https://github.com/marcvandecoevering/ThreadDock/archive/refs/heads/main.zip). Extract it and copy the **contents** of the folder containing `Dockerfile` to `/mnt/user/appdata/threaddock-install`.
2. Open the Unraid terminal. Find the LAN interface and the radio path.

   ```bash
   ip -br -4 addr
   ls -l /dev/serial/by-id/
   ```

3. Replace all three placeholders with your own values. For example, an interface showing `192.0.2.24/24` uses subnet `192.0.2.0/24`. Use the actual LAN bridge, even if a shim has the same address. For Bluetooth, complete [the adapter check](docs/pairing.md#prepare-bluetooth) first.

   ```bash
   cd /mnt/user/appdata/threaddock-install
   export LAN='YOUR_LAN_INTERFACE'
   export LAN_CIDR='YOUR_TRUSTED_SUBNET_IN_CIDR_FORMAT'
   export RADIO='/dev/serial/by-id/YOUR_USB_RADIO_ID'
   bash install.sh
   ```

4. Open the address printed by the installer, usually `http://SERVER_IP:8585`. Select **Getting started**. Check the radio and the host, then choose **Create a new network** or **Join an existing network**. If your network is already connected, keep it.
5. Wait for **Connected**. Select **Sync credentials to Matter** if offered. Run `bash check.sh` in the installation folder and enable **Autostart** for `threaddock` in Unraid.

The installer builds from source. It reads the server name and address from your host. See [installation options](docs/unraid.md) for multiple addresses or a custom name.

## Add your first device

1. Select **Add device** in the top bar.
2. Choose **Already on the network** for a reachable device with an open pairing window, or **New Thread device** for first setup over Bluetooth.
3. Enter the Matter setup code or select **Choose QR image**. For a shared device, use the new code from its existing controller.
4. Select **Check code**, then **Pair device**. Confirm that the device appears in **Devices**.

[Pairing examples and Bluetooth requirements](docs/pairing.md) · [Connect Home Assistant](docs/home-assistant.md)

<details>
<summary>Preview the setup checklist and pairing window</summary>

![Getting started checklist](docs/images/setup.png)

![Add device dialog with manual code entry and QR image selection](docs/images/pairing.png)

</details>

## Detailed guides

| Task | Guide |
| --- | --- |
| Flash the radio and fit the antenna | [Hardware and firmware](docs/radio.md) |
| Configure Docker, IPv6, ports and access | [Unraid installation](docs/unraid.md) |
| Choose a network or extend its range | [Thread, Matter and additional routers](docs/network.md) |
| Pair a new or shared device | [Pairing guide](docs/pairing.md) |
| Use an external controller with Home Assistant | [Optional integration](docs/home-assistant.md) |
| Update, back up or restore | [Maintenance](docs/maintenance.md) |
| Resolve a failed check | [Troubleshooting](docs/troubleshooting.md) |

This project is distributed as source. It has not been submitted to Unraid Community Applications. See [dependencies and notices](THIRD_PARTY.md) and [test coverage](docs/maintenance.md#testing).
