[ThreadDock](../README.md) / Hardware

# Prepare the USB radio

[First radio guide in Dutch](eerste-radio.md)

[Print and assemble the optional enclosure](../hardware/enclosure/)

[Download USB RCP for the external antenna (.bin)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/downloads/ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin) · [Checksums](../firmware/downloads/checksums.sha256)

For a guided installation, keep the default USB setting on a new Unraid template and open WebUI. On an existing server choose **Settings → First radio**. Keep the current USB mapping.

This is the **first** board. If you have already flashed the external-antenna RCP, check the antenna with power disconnected and proceed to step 5. For a board running from a charger, use [Mesh Extender USB Setup](usb.md).

The tested combination is a Seeed Studio XIAO ESP32-C6, a USB data cable and a 2.4 GHz external antenna with a compatible pigtail. ThreadDock expects an OpenThread **radio co-processor** (RCP) using Spinel over USB at 460800 baud, with hardware flow control disabled.

1. Disconnect power. For an external antenna, attach the antenna to the cable and press the tiny coaxial connector vertically into the socket. Avoid side pressure. Keep the antenna outside a metal chassis.
2. Choose firmware for **your exact board and antenna**. The [community firmware repository](https://github.com/rayanamal/esp32-otbr-firmware) provides a XIAO ESP32-C6 external-antenna build. Review the source and verify the download. Flashing replaces the board's existing firmware.
3. The external antenna requires software selection. On this XIAO the RF switch uses GPIO3 low and GPIO14 high. Consult the [board guide](https://wiki.seeedstudio.com/xiao_esp32c6_getting_started/) before using custom firmware.
4. Connect the board to a computer with a data cable. In a Web Serial browser, open [ESPHome Web](https://web.esphome.io/), select **Connect**, choose the Espressif USB serial port and use **Install** to write the merged firmware file. Avoid the generic first-use firmware. If the board is missing, hold BOOT while connecting USB and release it afterwards.
5. Reset the board, then move it to Unraid. Disconnect any VM passthrough or other service using that same radio.

## Find your port

In the Unraid terminal, look for the XIAO in the serial listing. If several radios are present, compare the listing before and after plugging in only the new board. Keep any working radios connected.

```bash
lsusb
ls -l /dev/serial/by-id/
ls -l /dev/net/tun
```

For example, if the line ends in `→ ../../ttyACM0`, the current host port is `/dev/ttyACM0`. Use the number shown on your server.

- **Unraid Apps** — in **USB Thread radio** enter `/dev/ttyACM0:/dev/ttyUSB0` for this example. Change only the part before the colon. Do not paste an ID containing additional colons. Check the mapping after a restart. [Finish the template](community-apps.md#fill-in-the-template).
- **Manual installer** — use the full `/dev/serial/by-id/…` path before the arrow for `RADIO`. The script makes its own alias. Omit the container suffix.

## Confirm the radio

After first login select **Settings → Advanced → Getting started**. Wait for the radio response, verify the connected antenna and confirm the checkbox. If it stays unavailable, check the USB data cable, current host port, device mapping and exclusive use by ThreadDock. Then [set up the network](network.md). Use **Add device** only after the network is ready.

After [installation](../README.md#install-on-unraid), you can also run `docker exec threaddock ot-ctl rcp version` (replace `threaddock` with the exact container name shown in Docker). A firmware version followed by `Done` confirms radio communication. ThreadDock never flashes the radio automatically. The firmware version alone cannot verify physical antenna selection.

For additional coverage, prepare the second board as a [standalone Thread router](network.md#add-a-router) with different firmware. Both public downloads target the external antenna. The USB extender image configures the RF control on GPIO3 and the external selection on GPIO14. These settings match the [Seeed board guide](https://wiki.seeedstudio.com/xiao_esp32c6_getting_started/). You still need to attach the antenna and check the wireless link after setup.
