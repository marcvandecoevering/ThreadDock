# Third-party components

The [Dockerfile](Dockerfile) pins the two source images by digest. Docker downloads them during the build.

- [ownbee/hass-otbr-docker](https://github.com/ownbee/hass-otbr-docker) provides the OpenThread Border Router base and service environment. See also [OpenThread Border Router](https://github.com/openthread/ot-br-posix).
- [matter-js/matterjs-server](https://github.com/matter-js/matterjs-server) provides the Matter server, its dependencies and the Node.js runtime copied into the final image. See also [matter.js](https://github.com/matter-js/matter.js) and [Node.js](https://github.com/nodejs/node).
- [jsQR 1.4.0](https://www.npmjs.com/package/jsqr/v/1.4.0) is bundled unmodified for local decoding of Matter QR images. See its [Apache 2.0 license](web/vendor/jsQR.LICENSE) and [upstream source](https://github.com/cozmo/jsQR).

The optional [firmware recipe](docs/firmware.md) builds a modified OpenThread component from [ESPHome 2026.12.2](https://github.com/esphome/esphome/tree/2026.12.2) with [ESP-IDF](https://github.com/espressif/esp-idf). The build script contains the modifications and the board configuration is included.

## Firmware downloads

- The external-antenna USB RCP matches [rayanamal/esp32-otbr-firmware](https://github.com/rayanamal/esp32-otbr-firmware/blob/main/xiao-esp32c6-external-antenna.bin). The dashboard includes this unmodified public binary for the first radio guide. Its original filename is `xiao-esp32c6-external-antenna.bin`.
- The USB Setup extender is the supplied ESPHome 2026.12.2 factory image `ThreadDock-XIAO-C6.factory.bin`. The exact source for this prebuilt image was unavailable. The optional private builder above produces a different image.
- Both [downloads](README.md#firmware-downloads) were renamed without changing their bytes. See [SHA-256 checksums](firmware/downloads/checksums.sha256). The [USB helper](firmware/threaddock_usb.py) uses [pySerial](https://github.com/pyserial/pyserial) and optionally [esptool](https://github.com/espressif/esptool) on your computer.

Consult the upstream projects and included notices for their respective licenses. The public container image is built from this repository and the pinned upstream images. Their contents and the downloadable firmware remain subject to their own terms. The MIT license covers original ThreadDock work only. Never publish personalized firmware.
