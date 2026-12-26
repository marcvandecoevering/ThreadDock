[ThreadDock](../README.md) / [Thread routers](routers.md)

# Connect or remove a USB extender

Use this guide for the **second XIAO ESP32-C6** running the public [Mesh Extender USB Setup image](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/downloads/ThreadDock-XIAO-ESP32C6-Mesh-Extender-USB-Setup.factory.bin). The original file was named `ThreadDock-XIAO-C6.factory.bin`. If you already flashed that file, skip flashing. A wall charger can power the board but cannot provide the network credentials.

**Leave the first board on the server.** It runs [USB RCP firmware](radio.md). For a file named `td-extender-…-private.bin`, go to [Private builder images](#private-builder-images).

| Where | What to do |
| --- | --- |
| Unraid server | Keep board 1 connected. ThreadDock supplies the network over your LAN. |
| Windows, Linux or Mac desktop or laptop | Plug in board 2 and run the USB helper here. Skip the Unraid terminal. |
| USB wall charger | Power board 2 here after saving the network. It never needs a USB connection to Unraid. |

## Connect after flashing

1. Confirm that **Network** shows the network you want to extend. Choose **Settings → Advanced → Routers and USB → USB setup**. You do not need a Matter pairing code, Bluetooth or a second container.
2. This public image targets the **external 2.4 GHz antenna**. With the power off, fit the antenna to the U.FL socket. If you want the built-in antenna, select **Built-in** in the [private builder](routers.md#2-prepare-a-private-firmware-file) instead. Connect only the extender to a computer with a USB data cable. In [ESPHome Web](https://web.esphome.io/), select **Connect → Install** and the public Mesh Extender file. Check the port carefully. Flashing replaces the installed program. Close the flasher and all serial monitors when finished.
3. Save [threaddock_usb.py](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/threaddock_usb.py) on that computer. Use Python 3.11 or newer. Open a terminal in the download folder. On Windows run each line separately.

```powershell
py -m pip install pyserial==3.5
py threaddock_usb.py status
```

4. Continue only if the expected USB port reports **READY**. In the dashboard open **Get one-time USB code** and enter this code at the helper prompt. Use **Copy commands** in ThreadDock for your server address, or replace `SERVER_IP` below with its private LAN IPv4 address without a port. Check the network name, channel and USB port before typing `JOIN`. Cancel with Ctrl+C if anything is wrong.

```powershell
py threaddock_usb.py join --server SERVER_IP
```

5. Wait for the save confirmation. Disconnect the extender and power it from a USB charger 1–2 metres from the first radio. Give it a few minutes, then select **Refresh map**. Verify the new node before moving it to a spot with good coverage between the server and the weak area.

![USB setup in ThreadDock with example commands](images/usb.png)

Use a trusted private network. In ThreadDock, select **Get one-time USB code** as administrator. Paste the private code into the helper prompt within two minutes. The helper pins the certificate before sending the one-time token over HTTPS on port 8585. It sends the received credentials to the extender over USB. It does not print the keys or save a dataset file. Keep logs, backups and any private firmware confidential.

<details>
<summary>Linux, macOS and serial port selection</summary>

Use a Python virtual environment with access to the board's serial port. Run these commands in the folder containing the helper.

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install pyserial==3.5
python3 threaddock_usb.py status
```

Use `python3` in place of `py` for the other commands. If necessary, append `--port /dev/ttyACM0` or `--port COM8` using your board's actual port. Identify it by unplugging and reconnecting only that extender. A charging-only cable, an open serial monitor or missing serial permissions can prevent access.

</details>

## Check what happened

| What you see | Next step |
| --- | --- |
| READY | The board is waiting for its network. Run the join command once. |
| SAVED or Network saved | The board accepted the settings. Verify the wireless connection on the map. |
| BUSY, CONFIGURED or DETACHED | Wait for startup. Check power, antenna and range. Avoid writing a second dataset. |
| CHILD | Check **Attached children** on the map. Thread decides whether to promote the board to router. |
| ROUTER or LEADER | Look for both boards on the same live map and check the link in both directions. Either board can become leader. |
| Both report LEADER and the map shows only one router | They may be in separate [Thread partitions](https://openthread.io/guides/thread-primer/node-roles-and-types). Move the extender close to the radio, away from metal, power-cycle it and refresh after a few minutes. Check the antenna selection and original network if this persists. |

During a physical test the wall-powered extender first appeared as a child under the server and became a router after about a minute. If the **Routers** count is still one, select **This server → Attached children** and wait before troubleshooting. A child can answer a ping even before it takes a router role. When moving the board to its final position, take it one room at a time and check the link again after each move.

A connection between two routers shows mesh membership. For evidence of relaying traffic, select a remote router with a child and use [Test path](routers.md#5-verify-forwarding). With just two boards there may be no downstream traffic to test.

## Forget a listing or erase a board

**Devices → Forget** is available for a confirmed offline extender only. It removes the local name and incident history. It cannot revoke network access. The same radio can return under its default name. Review the old entries in Home Assistant separately.

## Remove a router and start again

**Remove router** opens instructions. You need physical access to the extender. A router ID can change, and deleting a route cannot erase a board's credentials.

1. Choose **Settings → Advanced → Routers and USB → Remove router**. Leave the first radio connected to the server. Plug only the intended USB extender into the computer. Close the flasher and any serial monitors.
2. From the helper folder, run the following lines one at a time. Stop if the port is wrong. If you see `READY` the board is already empty.

```powershell
py -m pip install pyserial==3.5 esptool==5.7.0
py threaddock_usb.py status
py threaddock_usb.py remove
```

3. **This permanently clears all saved settings in the extender's NVS partition, including its network keys.** Nearby children may temporarily lose service. Only if you intend to do this, type the exact `REMOVE` phrase with the port shown by the helper. Cancel before confirming with Ctrl+C.
4. The helper checks the USB identity, chip and exact public firmware before erasing and verifying that partition. If it refuses the image, check which firmware you installed. Keep the board connected until the operation finishes.
5. Power-cycle the board and run `status` again. Expect `READY`. The program remains installed. Repeat [USB setup](#connect-after-flashing) to join again. Old routes can take time to disappear.

This leaves the server network and other routers intact. It cannot revoke keys on a lost board or erase other copies. Unplugging a router merely takes it offline.

## Private builder images

A file built by [Add router](routers.md#2-prepare-a-private-firmware-file) already contains your network credentials in the program itself. Flash it on the second board, power-cycle it and check the map. Skip the USB join command.

Clearing settings alone leaves these credentials in the program. Before transferring or repurposing that board, verify the USB port, back up anything needed and use a [full flash erase](https://docs.espressif.com/projects/esptool/en/latest/esp32c6/esptool/basic-commands.html#erase-flash-erase-region) on that extender only. This destroys its firmware and stored data. Install a fresh public image if you want to use USB setup. Keep any downloaded private image secure.
