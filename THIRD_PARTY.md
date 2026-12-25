# Third-party components

The [Dockerfile](Dockerfile) pins the two source images by digest. Docker downloads them during the build.

- [ownbee/hass-otbr-docker](https://github.com/ownbee/hass-otbr-docker) provides the OpenThread Border Router base and service environment. See also [OpenThread Border Router](https://github.com/openthread/ot-br-posix).
- [matter-js/matterjs-server](https://github.com/matter-js/matterjs-server) provides the Matter server, its dependencies and the Node.js runtime copied into the final image. See also [matter.js](https://github.com/matter-js/matter.js) and [Node.js](https://github.com/nodejs/node).
- [jsQR 1.4.0](https://www.npmjs.com/package/jsqr/v/1.4.0) is bundled unmodified for local decoding of Matter QR images. See its [Apache 2.0 license](web/vendor/jsQR.LICENSE) and [upstream source](https://github.com/cozmo/jsQR).

The optional [firmware recipe](docs/firmware.md) builds a modified OpenThread component from [ESPHome 2026.12.2](https://github.com/esphome/esphome/tree/2026.12.2) with [ESP-IDF](https://github.com/espressif/esp-idf). The build script contains the modifications and the board configuration is included.

Consult the upstream projects and included notices for their respective licenses. Firmware for the USB radio is obtained separately. This repository does not distribute prebuilt Docker images or radio firmware.
