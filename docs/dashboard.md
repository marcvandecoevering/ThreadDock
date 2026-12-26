[ThreadDock](../README.md) / Dashboard

# Find a device and check its connection

Choose **English** or **Nederlands** in the top bar. Your browser remembers the choice. The examples below use simulated devices.

1. Open **Network** (**Netwerk**). Follow the line from your server to the named sensor. A line through an extra router means that router reported the sensor. The diagram simplifies the mesh and does not trace individual packets.
2. Select the sensor. Check the reported temperature, humidity, battery and radio link quality where available. **Last observed reading change** records when ThreadDock first saw the values or noticed a change since startup. It does not show when the sensor last transmitted. Offline readings can be stale.
3. Open **Devices** (**Apparaten**) to search for a sensor or router even if its route is unknown. Use **Add device** for [a new device or a sharing code](pairing.md), or choose **Extra Thread router** for [USB setup](usb.md).

![Example device details](images/card.png)

## How names work

The optional [ThreadDock integration 0.5.1](router-names.md#optional-home-assistant-integration) sends user-assigned Matter device names and node numbers over local HTTPS from the configured Home Assistant host. The Matter integration must point to the same host at `ws://SERVER_IP:5580/ws`. Restart Home Assistant after replacing the component. Allow a polling cycle for the names to appear. If the updates stop for 150 seconds, the dashboard falls back to the device label or model.

**Rename** on a Matter device saves a local override. **Use default** restores automatic naming. Neither action changes Home Assistant entity IDs. [Router renaming](router-names.md) can also change the corresponding Home Assistant sensor IDs.

## When the connection is unknown

ThreadDock compares the device's Thread interface with current radio observations. A missing, old or ambiguous match leaves the device without a confirmed line. A sleeping sensor can still be online in Matter. Choose **Refresh map** and check again after a report. A generic Thread entry and a named device without a route can represent the same hardware. Avoid pairing it again.

Under **Settings** (**Instellingen**) you can find Home Assistant, dashboard access and router incidents. Open **Advanced** (**Geavanceerd**) for initial setup, extender firmware and USB, signal details, [backups and maintenance](maintenance.md).
