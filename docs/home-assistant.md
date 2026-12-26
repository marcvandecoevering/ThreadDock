[ThreadDock](../README.md) / Integrations

# Connect Home Assistant on another host

This step is optional. ThreadDock can run independently. Home Assistant can use its existing border router and Matter server over the LAN, including when Home Assistant runs on a NAS or in a VM.

> Home Assistant describes a separately managed Matter server as an advanced, unsupported setup. Review the [Matter integration documentation](https://www.home-assistant.io/integrations/matter/) before relying on it.

Set **HA_IP** on Unraid to the reserved LAN IPv4 address of Home Assistant and check the connection under [secure setup](access.md). Keep the native OTBR and Matter traffic isolated on your trusted LAN. The phone speaks to Home Assistant and does not need direct controller permissions.

## Show individual routers

The border router connects the whole mesh. Dedicated extenders join over Thread. Use the [optional ThreadDock integration](router-names.md) to display and update their names, roles and direct signal strength in Home Assistant.

## Before changing anything

Confirm that both hosts can communicate over your trusted LAN. Keep local IPv6 and multicast available. In **ThreadDock → Settings → Home Assistant**, copy the addresses for your own server. Replace `SERVER_IP` below with the ThreadDock address, even when your browser runs on the Home Assistant server.

| Home Assistant integration | ThreadDock address |
| --- | --- |
| OpenThread Border Router | `http://SERVER_IP:8586` |
| Matter | `ws://SERVER_IP:5580/ws` |

Already have paired devices? Back up the current controller first. Switching server URLs does not migrate a Matter fabric, device keys or automations. Keep the old setup available until you have a migration plan. Do not remove integrations or reset devices just to try the dashboard.

## Connect the border router

1. In Home Assistant go to **Settings → Devices & services → Add integration**. Choose **OpenThread Border Router**. If already configured for this endpoint, open the existing entry.
2. Enter the HTTP address from **Settings → Home Assistant** if requested. ThreadDock already runs the router. No additional router service is needed.
3. Under **Thread → Configure**, locate the intended network. Compare the border router and channel. Make this network preferred if appropriate and if Home Assistant has its credentials. Avoid creating a second network with the same name.

## Connect Matter

1. Under **Devices & services**, add **Matter**. Choose the option to provide a server URL. Deselect the local Matter Server app option if shown.
2. Paste the WebSocket address, including `/ws`. Verify that Matter and OpenThread Border Router are loaded and that the Thread integration lists the intended network.
3. In **ThreadDock → Settings → Home Assistant**, tick **I verified both integrations in Home Assistant**. The browser remembers this manual check for that server. ThreadDock does not need a Home Assistant token.
4. [Sync Thread credentials to your phone and add a device](pairing.md#set-up-a-new-thread-device). Compare the two device lists. An empty list is expected before the first pairing. Test an available entity before using it in an automation.

If discovery fails, verify the actual address, subnet restrictions and multicast forwarding through the VM bridge. Avoid using `localhost` for services on a different host.

[OpenThread Border Router integration](https://www.home-assistant.io/integrations/otbr/) · [Thread integration](https://www.home-assistant.io/integrations/thread/) · [Troubleshooting](troubleshooting.md)
