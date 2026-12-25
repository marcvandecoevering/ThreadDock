[ThreadDock](../README.md) / Hardware

# Prepare the USB radio

[Download USB RCP for the external antenna (.bin)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/downloads/ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin) · [Checksums](../firmware/downloads/checksums.sha256)

This is the **first** board. If you have already flashed the external-antenna RCP, check the antenna with power disconnected and proceed to step 5. For a board running from a charger, use [Mesh Extender USB Setup](usb.md).

The tested combination is a Seeed Studio XIAO ESP32-C6, a USB data cable and a 2.4 GHz external antenna with a compatible pigtail. ThreadDock expects an OpenThread **radio co-processor** (RCP) using Spinel over USB at 460800 baud, with hardware flow control disabled.

1. Disconnect power. For an external antenna, attach the antenna to the cable and press the tiny coaxial connector vertically into the socket. Avoid side pressure. Keep the antenna outside a metal chassis.
2. Choose firmware for **your exact board and antenna**. The [community firmware repository](https://github.com/rayanamal/esp32-otbr-firmware) provides a XIAO ESP32-C6 external-antenna build. Review the source and verify the download. Flashing replaces the board's existing firmware.
3. The external antenna requires software selection. On this XIAO the RF switch uses GPIO3 low and GPIO14 high. Consult the [board guide](https://wiki.seeedstudio.com/xiao_esp32c6_getting_started/) before using custom firmware.
4. Connect the board to a computer with a data cable. In a Web Serial browser, open [ESPHome Web](https://web.esphome.io/), select **Connect**, choose the Espressif USB serial port and use **Install** to write the merged firmware file. Avoid the generic first-use firmware. If the board is missing, hold BOOT while connecting USB and release it afterwards.
5. Reset the board, then move it to Unraid. Disconnect any VM passthrough or other service using that same radio.

```bash
lsusb
ls -l /dev/serial/by-id/
ls -l /dev/net/tun
```

Use the full path before the arrow in the serial listing. The installer stores it as a stable alias because some USB IDs contain colons. A changing tty number is normal.

After [installation](../README.md#install-on-unraid), run `docker exec threaddock ot-ctl rcp version`. A firmware version followed by `Done` confirms radio communication. ThreadDock never flashes the radio automatically. The firmware version alone cannot verify physical antenna selection.

For additional coverage, prepare the second board as a [standalone Thread router](network.md#add-a-router) with different firmware. Both public downloads target the external antenna. The USB extender image configures the RF control on GPIO3 and the external selection on GPIO14. These settings match the [Seeed board guide](https://wiki.seeedstudio.com/xiao_esp32c6_getting_started/). You still need to attach the antenna and check the wireless link after setup.
