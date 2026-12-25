[ThreadDock](../README.md) / [Home Assistant](home-assistant.md)

# Name your Thread routers

**Devices → Thread routers** lists the local border router and routers detected in the mesh. The **Matter devices** section lists commissioned products separately. A dedicated extender can route traffic without appearing in Matter. Leave your existing Thread, OpenThread Border Router and Matter connections in place.

![Routers and Matter devices in separate sections](images/devices.png)

## Choose a name

1. Open **Devices** and identify the router by its current ID and the end of its Thread address. The local border router starts as **This server**.
2. Select **Rename** and enter a unique name, for example `Thread - Hallway`. Choose **Save name**. The limit is 64 characters. Select **Use default** to clear an alias.
3. Check **Thread Network**. The map shows the new name. The numeric ID and role can change automatically. Naming a router does not change the network, firmware, leader or radio credentials.

![Rename a router and return to the default name](images/rename.png)

Names are saved on the server in `dashboard/routers.json` inside the ThreadDock data folder. Back up this file with the rest of the folder. ThreadDock matches a router using a hash of the full Thread extended address. A different radio can reuse a router number without inheriting the name. A factory reset or address change may create a new entry.

## Optional Home Assistant integration

Thread routing works without these steps. Install this custom integration to see individual routers in the Home Assistant device registry and follow the names you set in ThreadDock. The integration reads your local inventory. It needs no additional container, cloud account, MQTT broker or Home Assistant token on the server.

1. Update ThreadDock to **0.3.2** or later. Open **Devices** and verify your routers. Set your names first if you want Home Assistant to use them when generating the initial entity IDs.
2. Back up Home Assistant. Download the [source archive](https://github.com/marcvandecoevering/ThreadDock/archive/refs/heads/main.zip) and review [the integration files](../custom_components/threaddock/manifest.json). Copy the complete `custom_components/threaddock` folder, including `translations`, to the Home Assistant configuration directory. The manifest should be at `/config/custom_components/threaddock/manifest.json`.
3. Check the configuration and restart Home Assistant once. Under **Settings → Devices & services → Add integration**, search for **ThreadDock**. Enter the private IPv4 address of your ThreadDock server without a port. Use the address shown in **Connections**.
4. Open **ThreadDock → Devices** in Home Assistant. Look for each router's status sensor and, for remote routers, a signal sensor in dBm. New routers appear automatically. Give the first scan and synchronization about a minute.

Home Assistant polls `http://SERVER_IP:8585/api/routers` every 30 seconds. Keep this unencrypted endpoint on a trusted LAN. The server stores its own installation ID. If only its IP changes, add the same server at the new address to update the connection. Preserve the installation ID across upgrades.

### What changes when you rename a router?

| Item | Result |
| --- | --- |
| ThreadDock device list and map | Use the saved name |
| Home Assistant device name | Updates on the next poll unless a manual name in Home Assistant takes priority |
| Existing Home Assistant entity IDs | Remain unchanged to preserve automations |
| Matter products and Thread network name | Stay unchanged |

If a name does not update, check the device's manual name in Home Assistant. Remove the manual override to follow the name from ThreadDock. Renaming in Home Assistant does not write back to ThreadDock.

## After moving a router

**Online** means the latest scan has evidence of a connection. **Unconfirmed** means a recent reading is missing or incomplete. **Offline** means a previously known router is absent from a complete scan. The list retains its name for when it returns. A known extender can temporarily report **Child** while reconnecting. The map shows current router roles.

The signal sensor shows the average strength received at the border router for a direct neighbor. An indirect router can have no local signal reading. Check the link in both directions after moving an extender. Allow several minutes for it to rejoin and regain a router role. See [placement and path testing](routers.md#5-verify-forwarding).

For removal, see [resetting an extender](usb.md#remove-a-router-and-start-again). Resetting hardware does not delete its stored display name. To stop monitoring in Home Assistant, remove only the ThreadDock integration entry.
