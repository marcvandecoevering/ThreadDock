[ThreadDock](../README.md) / [Add router](routers.md) / Firmware

# Prepare the XIAO template once

For the public extender download, follow [USB setup](usb.md). This template is only for private images.

**Skip this page if the wizard already shows your network and antenna options without a template warning.** The GitHub source archive contains the firmware recipe. Prepare its unconfigured image once on a development computer before building the ThreadDock container. The map and diagnostics work without this optional image.

The compiler runs on your computer. ThreadDock personalizes the resulting template in memory on the server. You never need to paste a network key into YAML, pass it to the compiler or create a second container.

## Windows PowerShell

Use Python 3.12 and Git. Start in the extracted ThreadDock directory. Use a new short, writable folder outside the source tree. Replace `D:\td-build` with a suitable location on your computer. Short paths avoid Windows toolchain extraction errors.

```powershell
$source = (Get-Location).Path
$work = 'D:\td-build'
New-Item -ItemType Directory -Path $work -ErrorAction Stop
Set-Location $work
$env:ESPHOME_ESP_IDF_PREFIX = Join-Path $work 'i'
python -m venv v
.\v\Scripts\python.exe -m pip install esphome==2026.12.2
.\v\Scripts\python.exe "$source\firmware\build.py"
Set-Location $source
```

## Linux

Start in the source directory with Git, Python 3.12, venv and the [ESP-IDF host prerequisites](https://docs.espressif.com/projects/esp-idf/en/stable/esp32c6/get-started/linux-macos-setup.html) installed.

```bash
source_dir="$PWD"
work="$(mktemp -d)"
cd "$work"
python3 -m venv v
v/bin/python -m pip install esphome==2026.12.2
v/bin/python "$source_dir/firmware/build.py"
cd "$source_dir"
```

## Install or update

1. Allow space and time for ESPHome to download the ESP-IDF framework and compiler. Look for `Unconfigured factory image ready`. The output is `firmware/router-base.bin` in the source tree. **Never flash this empty template.**
2. With Node.js available, run `node tests/mesh.mjs --require-template` from the source directory. This exercises the image logic using synthetic data.
3. Copy the source tree including `firmware/router-base.bin` to Unraid. Use [the installer](../README.md#install-on-unraid) or [the update procedure](maintenance.md#update). Build from the prepared source, with no older Docker archive in the installation folder.
4. Open [Settings → Advanced → Routers and USB → Firmware builder](routers.md) to create the private image. Keep the template separate from personal downloads. Rebuild the template when the recipe or its profile layout changes.

## How it works

The [build script](../firmware/build.py) copies the pinned ESPHome OpenThread component into the build directory and adjusts its initialization and dataset loader. The [configuration](../firmware/router.yaml) targets the native ESP32-C6 radio in FTD mode. The short TLV in the source is a build placeholder. Running the YAML alone is insufficient.

The server checks the factory image, chip ID, bootloader, application checksum, digest and empty configuration slot. On explicit download, it reads the active dataset, writes the selected antenna and raw TLVs into a private copy and recomputes the application checksum and SHA-256 digest. These integrity checks do not authenticate an untrusted template. Use a template built from reviewed source.

A stored dataset takes precedence at subsequent boots. No Wi-Fi credentials, remote update service or Home Assistant API token are embedded by ThreadDock. Reflash over USB for firmware changes. The device is a dedicated mesh extender and has no separate dashboard.
