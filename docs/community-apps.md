[ThreadDock](../README.md) / Unraid Apps

# Install from Community Applications

ThreadDock targets x86-64 Unraid. It runs OpenThread, Matter and the dashboard in one container. Keep your first XIAO on Unraid. A second board is optional.

> **Already running ThreadDock?** Keep your existing installation and [follow its update procedure](maintenance.md). Installing another copy creates a conflict over the radio, ports and controller data. Switching to a registry image does not migrate settings.

## Connect the first radio

[Find the USB port and check the radio](radio.md#find-your-port) · [Eerste radio aansluiten (NL)](eerste-radio.md)

**New installations** can leave the USB device at `/dev/null:/dev/td-setup`. This placeholder starts only the built-in guide over HTTPS. The server and appdata settings below are still required. Open **WebUI** and follow the four steps. The dashboard, Thread and Matter start after you edit the same container and replace the placeholder with your actual radio mapping. Existing installations must keep their current USB value.

The first XIAO stays on Unraid. It communicates over USB. Neither a phone nor the **Add device** wizard is involved.

## Before opening Apps

1. For a preconfigured radio, [check the USB RCP firmware](radio.md). For a new XIAO ESP32-C6 you can use the built-in guide after installation. Use a data cable. Attach the matching antenna before applying power.
2. Run the [preflight checks](unraid.md#preflight). Confirm host IPv4 and IPv6 forwarding, TUN support, an available USB device, multicast and free TCP ports 8585, 8586 and 5580. Reserve the server address on your router.
3. Review [network access](unraid.md). The app uses host networking and NET_ADMIN. It configures firewall rules and IPv6 on one interface. The HTTPS dashboard requires [first login](access.md). External controller access stays closed until you set HA_IP. Never expose them to the internet or guest networks.
4. Save the original interface settings. Replace br0 with the correct interface. Keep the output in a safe place outside the container.

```bash
ip -br -4 addr
ip -4 route
ls -l /dev/serial/by-id/
sysctl net/ipv6/conf/br0/{disable_ipv6,autoconf,accept_ra_defrtr,accept_ra,accept_ra_rt_info_max_plen}
```

## Fill in the template

Search for **ThreadDock** in **Apps**. Select the template maintained by **marcvandecoevering**. Use the [official template](https://github.com/marcvandecoevering/unraid-templates/blob/main/templates/threaddock.xml) and `ghcr.io/marcvandecoevering/threaddock:latest`. Verify version 1.0.2 or later before following the HTTPS steps. Upgrade an existing container in place.

If Apps does not list ThreadDock yet, download the official XML linked above. Save it as `/boot/config/plugins/dockerMan/templates-user/my-threaddock.xml` on Unraid and select it under **Docker → Add Container**. Use this method for a first installation only. Keep the existing template and its settings on an installed system.

| Field | What to enter |
| --- | --- |
| USB Thread radio | Keep the default for the guide. When ready, map your XIAO to the fixed container path. For example, enter `/dev/ttyACM0:/dev/ttyUSB0` if the device currently resolves to ttyACM0. Confirm its identity after a reboot. |
| LAN interface | The bridge or interface holding your reserved LAN IP. |
| Server IPv4 | Only the reserved address, for example `192.0.2.24`. |
| Trusted IPv4 subnet | The smallest trusted subnet containing that address, for example `192.0.2.0/24`. Replace both examples. |
| Interface IPv6 settings | Use the directory for the same interface, for example `/proc/sys/net/ipv6/conf/br0`. Keep the mount limited to that directory. |
| Private appdata and Dashboard data | Use dedicated private storage. Keep the dashboard path inside the same appdata directory. The dashboard directory is assigned to UID 1001. |
| Home Assistant IPv4 | Optional reserved IP of the Home Assistant host. The two native controller APIs trust this host. |
| Display name | Optional. The default comes from Unraid. |

**Stable USB mapping.** Docker treats colons in serial IDs as separators. For a persistent mapping, use a unique colon-free by-path link from `ls -l /dev/serial/by-path/` if available, followed by `:/dev/ttyUSB0`. Keep the board in that physical port. The [manual installer](unraid.md) also supports by-id names containing colons.

## After installation

1. Apply the template and enable Autostart in Docker. After assigning your radio, complete [secure first login](access.md), then open **Settings → Advanced → Getting started**. Check the radio and diagnostics. If startup fails, check the container log and the paths before changing any network settings.
2. [Create or join one Thread network](network.md). Keep a private backup. A connected network should be reused.
3. [Connect Home Assistant](home-assistant.md) and [pair a new device](pairing.md) using the Companion app. No Bluetooth adapter on the server is needed for phone setup.
4. For extra coverage, use **Devices → Add device → Extra Thread router**. The [public USB setup](usb.md) works with the registry image. The optional private firmware builder requires a separate source build with its local template.

## Updates

Back up both appdata folders before updating. In Docker, check for updates and apply the new image to the same container. Verify the network, devices and Home Assistant connection. The [automated checks](security.md) publish images to the registry. They do not restart your server. Keep the previous image digest for recovery. See [backup and recovery](maintenance.md) and substitute the actual container name when using shell commands.
