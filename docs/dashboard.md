[ThreadDock](../README.md) / Dashboard

# Find a device and check its connection

Choose **English** or **Nederlands** in the top bar. Your browser remembers the choice. The examples below use simulated devices.

1. Open **Network** (**Netwerk**). Follow the line from your server to the named sensor. A line through an extra router means that router reported the sensor. The diagram simplifies the mesh and does not trace individual packets.
2. Select the sensor. Check the reported temperature, humidity, battery and radio link quality where available. **Last observed reading change** records when ThreadDock first saw the values or noticed a change since startup. It does not show when the sensor last transmitted. Offline readings can be stale.
3. Open **Devices** (**Apparaten**) to search for a sensor or router even if its route is unknown. Use **Add device** for [a new device or a sharing code](pairing.md), or choose **Extra Thread router** for [USB setup](usb.md).

![Example device details](images/card.png)

## Network map or Compact

On **Network** (**Netwerk**), switch between **Network map** (**Netwerkkaart**) and **Compact** beside **Add device**. The map opens by default. From nine attached devices onward, ThreadDock suggests Compact until you choose a view. Each browser remembers that choice for this dashboard. Switching views does not change any network settings.

- **Network map** draws the measured links. Follow a line to find the router reporting a sensor.
- **Compact** groups devices under their reporting router. The number in each header counts attached devices, including unnamed Thread endpoints. Select the header to inspect the router, or a device to see readings, battery and connection details. On narrow screens the groups stack vertically.
- Three green bars mean good link quality, two amber bars mean fair and one red bar means weak. A dash means no current quality reading. A device without a confirmed identity or route stays separate until the next reliable observation.

![Compact view with three routers and twenty simulated devices](images/compact.png)

## First radio

Choose **Settings → First radio** (**Instellingen → Eerste radio**) or open `/radio` on your own ThreadDock server. The guide is also available on the sign-in page and in **Getting started**. It contains the USB RCP download, antenna instructions, port helper and network checks. The browser processes the port locally. Flashing a new XIAO uses ESPHome Web on a computer. ThreadDock never flashes a board automatically.

## How names work

Use ThreadDock **1.0.2** with [integration **0.5.2**](router-names.md#optional-home-assistant-integration). Replace the whole component and restart Home Assistant. Its Matter integration must point to the same host at `ws://SERVER_IP:5580/ws`. The initial sync takes the custom device name from Home Assistant, including the name saved there during phone setup. This supersedes older local aliases. Names in a separate phone ecosystem, entity labels and room assignments are outside this sync.

- **From Home Assistant** rename the Matter device. Open **Network** and select it to check the synchronized name. A newly paired device may show its product name until the first sync.
- **From ThreadDock** select a linked device → **Rename** → **Save name**. The device card shows a pending message until Home Assistant reports the new name back. Allow one or two polling cycles for the change and confirmation. During startup this can take longer than a minute. **Use default** clears the custom device name on both sides. Each system then chooses its own product label.
- **While disconnected** ThreadDock retains the confirmed name and pending change across restarts. If Home Assistant also changed the name, its newer name wins and the card reports the conflict. Without a verified match the name remains local. Keep custom names printable and within 64 characters.
- Matter entity IDs and automations are left alone. [Router naming](router-names.md) works separately and can change router sensor IDs.

The integration exchanges node numbers, custom names and a hashed device identifier over local HTTPS. Only devices on the configured Matter controller qualify. The integration checks the original name and device identity before updating the registry. **Anyone with dashboard access can rename linked devices in Home Assistant.** Keep sign-in enabled on a shared LAN. Protect backups containing the local names.

## When the connection is unknown

ThreadDock compares the device's Thread interface with current radio observations. A missing, old or ambiguous match leaves the device without a confirmed line. A sleeping sensor can still be online in Matter. Choose **Refresh map** and check again after a report. A generic Thread entry and a named device without a route can represent the same hardware. Avoid pairing it again.

Under **Settings** (**Instellingen**) you can find Home Assistant, dashboard access and router incidents. Open **Advanced** (**Geavanceerd**) for initial setup, extender firmware and USB, signal details, [backups and maintenance](maintenance.md).
