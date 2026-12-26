[ThreadDock](../README.md) / Devices

# Add a Matter device

Open **Devices → Add device**. Choose the route that fits the product.

| Your situation | Choose | Code to use |
| --- | --- | --- |
| New Matter-over-Thread product | New Matter device | Home Assistant app on a phone and the QR code or numeric code |
| Product already paired elsewhere | Existing Matter device | A temporary code from the current controller |
| Reachable product with an open pairing window | Existing Matter device | The current Matter setup code |
| Extra XIAO ESP32-C6 | Extra Thread router | [Public extender firmware and USB setup](usb.md) |

A bare Thread radio, a standalone mesh router and a Zigbee or Bluetooth-only sensor cannot be added as Matter devices. Check the product's Matter certification and transport first.

![Three choices in the Add device dialog](images/pairing.png)

**Desktop setup.** The computer needs no camera. For a new Thread product, leave the guide open on the computer and use Bluetooth on the phone. The Home Assistant app can scan the label or accept the printed digits under **Setup without QR-code** or **More options**. A QR image or code entered on the computer cannot replace the Bluetooth connection. For an already commissioned product, use a fresh sharing code instead.

## Set up a new Thread device

The phone supplies Bluetooth during setup. The first XIAO stays on Unraid as the Thread radio. The second XIAO, if present, keeps extending the mesh. This route needs no extra Bluetooth hardware on Unraid and no firmware change.

1. **Check the controller.** [Connect Home Assistant](home-assistant.md) to the addresses in **Settings → Home Assistant**. The Home Assistant Matter integration must use this ThreadDock Matter server. Sharing a Thread network alone does not share the Matter device list. If the device is already on another controller, [use a sharing code](#share-a-device-from-a-controller).
2. **Open the guide.** Select **New Matter device** before scanning. Keep the tab open. Compare the displayed network name and channel with **Settings → Connectivity → Thread** in Home Assistant. Confirm the preferred network and its credentials. If the network is missing, [check the border router](home-assistant.md#connect-the-border-router) before proceeding. Keep the existing network.
3. **Sync to your phone.** Choose the instructions below for your platform. If the phone already has another preferred network, check which one it will use. The dashboard cannot read credentials stored on your phone.
4. **Scan the label.** Connect the phone to home Wi-Fi and enable Bluetooth. Allow nearby-device and camera access when needed. Power up the device near the phone with good Thread coverage. Enter pairing mode using the product instructions. In the Companion app select **Settings → Connectivity → Matter → Add device → No, it’s new**. Scan the Matter QR code or use the manual code option. Finish the prompts in the app. On versions without Connectivity, open **Settings → Devices & services** and find the corresponding integration.
5. **Verify the result.** Return to the open ThreadDock guide and allow about 30 seconds. Select **View devices**, compare the new node with your product and test control or a fresh sensor reading in Home Assistant. Test again with the phone away. After initial setup the device communicates over Thread.

| Phone | How to sync the preferred Thread network |
| --- | --- |
| Android | Companion app → Settings → Companion app → Troubleshooting → **Sync Thread credentials**. Confirm that the network was added. |
| iOS | Sign in as a Home Assistant administrator. In Settings → Connectivity → Thread, select **Send credentials to phone** on the preferred network. |

![Home Assistant phone setup and automatic check](images/phone.png)

**What ThreadDock checks.** The guide compares Matter node IDs against the list at the start of this session. It refreshes automatically and checks when you return to the tab. A familiar device coming back online is ignored. Anyone on this controller could have added a new node. Verify its identity and availability. Closing or reloading the guide ends the comparison. If you already scanned, look in **Devices** before trying again.

**If setup stalls.** Check Bluetooth permissions and pairing mode first. If discovery succeeded but the device cannot join, check phone credentials, local IPv6, multicast and Thread coverage. If Home Assistant sees the device and ThreadDock does not, confirm the Matter server address and clear search filters. Pair only once on a shared controller. See the [official Thread instructions](https://www.home-assistant.io/integrations/thread/) and [Matter setup guide](https://www.home-assistant.io/integrations/matter/).

## Share a device from a controller

1. Leave the device connected to its current network. Open its settings in the existing controller and find **Share**, **Connect another ecosystem** or **Open commissioning window**.
2. Generate a temporary code. Leave the pairing window open and keep the device awake. The printed setup code generally cannot be reused for this step.
3. In ThreadDock select **Existing Matter device** and enter the new code. This uses IP discovery. No Bluetooth adapter is required on the server.
4. Follow [Check and pair](#check-and-pair). With Matter multi-admin, the original controller can continue to manage the device.

If Home Assistant already uses this same ThreadDock Matter server, a device paired through that server should appear in both dashboards automatically. Avoid pairing it twice.

## Direct pairing with server Bluetooth

1. Open **Settings → Advanced → Getting started**. Wait for the Thread network to connect and confirm that Matter has credentials. Use [the network guide](network.md) if either check fails.
2. Confirm [Bluetooth is ready](#prepare-bluetooth) on the machine running ThreadDock. Place the product close to that adapter. Put it in pairing mode as described by its manufacturer.
3. Select **New Matter device → Use server Bluetooth instead** and enter the factory code. Bluetooth is used during initial setup. The product then needs Thread coverage and working local IPv6.
4. Follow [Check and pair](#check-and-pair). Check that the device stays online after moving it to its final location.

The USB radio uses Spinel for Thread. Espressif lists simultaneous Thread routing and Bluetooth scanning as unsupported in the [ESP32-C6 radio coexistence table](https://docs.espressif.com/projects/esp-idf/en/stable/esp32c6/api-guides/coexist.html). Uploading a QR image to the dashboard cannot provide a Bluetooth connection. Use the phone route above or a sharing code if the server has no adapter.

## Check and pair

- Enter 11 or 21 digits, paste the single `MT:` payload, or choose **Choose QR image**. Use a clear crop under 10 MB with one Matter code. The browser decodes the image locally. The code travels to your local server over HTTPS. Keep both private.
- Select **Check code**. This verifies the format with Matter. It cannot confirm proximity, ownership or whether the pairing window is still open.
- Confirm the device is yours, then select **Pair device** once. Leave it powered. Allow up to three minutes for a response.
- Open **Devices** and check the new node and its status. If the operation times out, refresh the list before trying again. Closing the dialog does not cancel a request already sent.

## Prepare Bluetooth

The optional BLE path requires a compatible controller on the **Unraid host**, a running BlueZ daemon and a system D-Bus socket. Support varies between Unraid installations. Check before purchasing hardware.

```bash
ls -d /sys/class/bluetooth/hci*
pgrep -x bluetoothd
test -S /run/dbus/system_bus_socket && echo 'System bus present'
bluetoothctl list
bluetoothctl show
```

Confirm that the intended adapter is powered. For `hci0`, run the following in the same terminal before [installing](../README.md#install-on-unraid). Substitute the actual index for other adapters.

```bash
export BLUETOOTH_ADAPTER=0
```

For an existing installation, use the [update procedure](maintenance.md#update) with this setting. The installer selects the D-Bus backend and mounts `/run/dbus` read-only. This still permits calls to host services subject to their access policy. Without the option, ThreadDock leaves the host bus unmounted. See the [Matter server BLE requirements](https://github.com/matter-js/matterjs-server/blob/main/docs/docker.md#device-discovery-via-host-ble).

This build's BLE flow has been tested with a simulated adapter. Validate it on your own hardware before relying on it.

[Connection problems](troubleshooting.md) · [Home Assistant](home-assistant.md)
