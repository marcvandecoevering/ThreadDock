[ThreadDock](../README.md) / Network

# Choose one Thread network

Thread carries IPv6 traffic between low-power devices. The USB radio and OpenThread border router connect that mesh to your LAN. Matter controls compatible products on top of IP. Joining the mesh and granting a controller access to a Matter device are separate operations.

![Setup progress with all four steps complete](images/setup.png)

## Getting started

1. Open **Settings → Advanced → Getting started** and check **Connect the radio**. If it stays incomplete, verify the [radio](radio.md).
2. Open **Settings → Advanced → Maintenance**. Resolve any failed host checks before changing network settings.
3. Check **Create or join a Thread network**. Pick the matching case below. An attached network with Matter credentials completes this step automatically.
4. [Pair the first device](pairing.md). The last required check completes when Matter reports a node. The optional [Home Assistant](home-assistant.md) step is separate.

### An existing network is connected

Leave it in place. Check its name and channel in **Settings → Advanced → Maintenance**. If the radio is disabled with a saved dataset, choose **Enable saved network**. If the state is detached, check coverage and allow the radio time to attach. Avoid starting another network to fix a temporary disconnect.

### Your first Thread network

On an empty installation choose **Create a new network**. Enter a name such as `Workshop` and select **Create network**. Use 1–16 characters, starting with a letter or digit. Spaces, hyphens and underscores are also allowed after the first character. OpenThread generates the other parameters. Wait for the radio to attach. A single router may become the leader.

### Extend a network you already own

Obtain the **active operational dataset** from a trusted administrator or existing border router. It contains the network key. On an OpenThread router under your control, `ot-ctl dataset active -x` displays the secret in hexadecimal. Use a private terminal and never put that output in a support request.

On the empty installation choose **Join an existing network** and paste the full hexadecimal value in **Active dataset TLVs**. Verify the source before submitting it over the trusted LAN. A matching name and channel alone cannot join a network. If the dataset is unavailable, stop and recover it from the original controller before continuing.

### Give Matter the network credentials

Once connected, select **Sync credentials to Matter** if offered. The local Matter server receives the active dataset. The wizard declines to replace a saved network or overwrite existing Matter credentials. The check confirms that credentials exist. If you have previously used multiple networks, independently verify which one your controller selected.

Back up the [data directory](maintenance.md) once setup is complete.

## Add a router

For a second XIAO ESP32-C6 with the public image, choose **Settings → Advanced → Routers and USB → USB setup**. Follow [USB setup and removal](usb.md). **Firmware builder** builds a private image instead. The [router guide](routers.md) explains the firmware, power supply, placement, link measurements and how to verify forwarding. A second USB RCP connected only to a charger cannot route by itself.

[Back to setup](../README.md#install-on-unraid) · [Troubleshooting](troubleshooting.md)
