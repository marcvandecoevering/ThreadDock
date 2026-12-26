[ThreadDock](../README.md) / Maintenance

# Protect your Thread network and Matter devices

Keep a private copy of the installation parameters, the original `<interface>-before.conf`, the previous installer and the exact image tag. Treat the whole application data directory as confidential. It contains Thread credentials and the controller keys needed to keep paired devices working.

## Guided backup and restore

Open **Settings → Advanced → Maintenance → Backup and recovery**. Enter the exact container name and a new private snapshot directory. Run the generated command from the matching extracted source folder in the Unraid host terminal. It uses Docker to find your actual mounts, stops only this container, makes a private snapshot and resumes the service. No Docker socket is exposed to the web application.

If the dashboard is down, use these commands with your actual container and snapshot. The examples below use the Apps name.

```bash
bash tools/recovery.sh backup ThreadDock /mnt/user/private/td-example
bash tools/recovery.sh verify ThreadDock /mnt/user/private/td-example
# Only with the original image, data path and a trusted snapshot
bash tools/recovery.sh restore ThreadDock /mnt/user/private/td-example
```

Archive checks detect corruption. Only use snapshots you created and protected. Keep the matching Docker image, original template and any optional firmware template separately. Restore retains the previous data beside the data folder. Verify healthy service, name, radio, notifications and physical device control. The following manual examples use the lowercase source installation name.

## Back up

Use the Unraid terminal during a maintenance window. Choose a private backup path outside the installation and data directories. This example keeps a local recovery copy. Move a protected copy to separate storage as well.

```bash
backup_dir=/mnt/user/appdata/threaddock-backups
archive="$backup_dir/pre-update-$(date +%Y%m%d-%H%M%S).tar.gz"
install -d -m 700 "$backup_dir" &&
docker stop threaddock &&
(umask 077 && tar -C /mnt/user/appdata -czf "$archive" threaddock) &&
gzip -t "$archive" && tar -tzf "$archive" >/dev/null && echo "Verified $archive"
```

This leaves the container stopped. If any step fails or you only want a backup, run `docker start threaddock` and check its health. Do not remove the container without a verified copy. Keep the hidden radio symlink and the dashboard folder intact. The latter holds your router names and the server identity used by the optional Home Assistant integration.

## Update

1. Extract the new source into a fresh directory. To enable the XIAO builder, [prepare the template](firmware.md) before the Docker build. Confirm the image tag in `install.sh`. In that directory, for version 0.9.2 run `docker build -t threaddock:0.9.2 .` while the previous version is running. Retain the previous image under a distinct tag. When rebuilding the same version, tag the current image for rollback before starting the build.
2. Record `docker inspect -f '{{.Config.Image}}' threaddock` and complete the [backup](#back-up). Copy the **original** interface settings file into the new installation directory to preserve the rollback baseline.
3. Set `LAN`, `LAN_CIDR`, `RADIO` and any optional variables using [your previous values](unraid.md#installation-options). Use the same USB path. After a successful backup and stop, run `docker rm threaddock`. The bind-mounted data stays in place.
4. From the new directory run `USE_LOADED=1 bash install.sh`. This uses the image built in step 1. Only one ThreadDock container should exist.
5. Allow startup to finish, then run `bash check.sh`. Check the version, network name, channel, Matter device list, LAN restrictions and Unraid Autostart. Confirm any external integrations reconnect.

## Recover or roll back

If the previous container still exists, restart it. If you already replaced it, stop the new container and keep a separate copy of the current data. Remove only the stopped container. For a full restore, move the current data folder aside and extract the verified backup as root under `/mnt/user/appdata`. Preserve ownership, modes and symlinks. Verify the USB path before starting the matching version with its recorded parameters. Never run two instances using the same controller keys.

Restoring an older snapshot can lose later pairings. Verify the device list before opening another commissioning window. Do not create a replacement network during recovery.

## Uninstall

Stop and remove the container, retaining its data and backup. Host network settings can outlive the container. Review `root/start`, the saved interface settings and the current host policy. After confirming no other service depends on them, restore only the original interface values and retire the ThreadDock INPUT jumps and `TD_LAN` chain from the matching firewall backend. Never flush the entire host firewall. Verify IPv6 and other applications after the change.

## Testing

The Unraid checks cover image build, update with persistent data, the USB radio, local health endpoint, a connected Thread network, Matter code validation and an external Home Assistant connection. Network creation, dataset import, the code-based pairing flows, phone guidance, detection of new node IDs, reconnection and error handling are also exercised against simulated services. A live single-router map and private image generation for both antenna choices were checked. A second physical XIAO running the public USB image reported READY and confirmed saving the dataset. On a wall charger near the border router, it joined as a child, became a router, reported the reciprocal link and answered three of three pings at its new router address. Multi-hop routes and downstream path-test responses were simulated. Removal tests use simulated flash memory. Commissioning a real Matter product and forwarding to a downstream child still need hardware verification.

To run the isolated tests on a development computer with Node.js 22.4+ and Python 3.11+, leave loopback TCP ports 5580, 8585 and 8586 free. Use a Python virtual environment. The browser test regenerates example screenshots.

```bash
python -m pip install "websockets>=14" playwright "qrcode[pil]" pyserial==3.5 esptool==5.7.0
python -m playwright install chromium
node tests/mesh.mjs
node tests/routers.mjs
python tests/server_identity.py
python tests/usb.py
python tests/entity_ids.py
python tests/flow.py
```

[Installation](unraid.md) · [Troubleshooting](troubleshooting.md)
