[ThreadDock](../../README.md) / [Nederlands](NL.md)

# ThreadDock V2 enclosure

Print one base and one lid for each radio. The same case fits the USB radio and the mesh extender. The assembled case measures **62 × 32 × 21.2 mm** excluding the antenna and connector.

![The V2 lid lifts off the base to show the board and cable route](assembly.gif)

[Download the animated 3D model](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/ThreadDock-V2.glb) to view it from other angles in a GLB viewer with animation playback. The electronics and cable route are illustrative. Release the clips before lifting the lid.

## Choose a print

| Download | Use |
| --- | --- |
| [Two-colour PLA project (.3mf)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/ThreadDock-V2-PLA.3mf) | Anycubic Kobra S1 Max, 0.4 mm nozzle, textured PEI. One base and one V2 lid. Map filament 1 to orange for the lettering and 2 to black for the case. |
| [Base (.stl)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/base.stl) and [V2 lid (.stl)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/lid.stl) | Single colour, any compatible slicer. The lettering is filled flush, so the lid prints plain. |
| [SMA fit test (.stl)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/sma-test.stl) | Optional 9 mm section of the end wall. Test the connector, washer, nut and antenna before printing the full case. |

Open the 3MF as a project and check both filament slots before slicing. The extra tower is for colour changes. The estimate for the full project is **1 h 05 min and 19.3 g of PLA** in Anycubic Slicer Next. No printer commands are needed from this repository. Slice locally for your printer.

For the STLs, use millimetres and 100% scale. Place the base floor and the outer lid face against the bed, with the clips pointing up. Use PLA, 0.20 mm layers, four walls, five top and bottom layers, 20% gyroid infill and no supports or brim. Keep the two spring tabs free.

## Check the fit

- Designed around the Seeed Studio XIAO ESP32-C6 with pre-soldered headers (SS-102010636). There is 9.6 mm under the PCB including the header spacers. Allow at least 0.5 mm below the pins.
- The reference antenna is the TinyTronics 2.4 GHz 5 dBi kit (003515) with a U.FL to SMA cable. The hole is 6.8 mm across in a 1.6 mm wall. The USB-C opening measures 16.4 × 8.8 mm.
- The V2 lid has two integral spring tabs. It also fits the original base. The design assumes a 4.5 mm gap between the metal shield and the rim, with a nominal 0.7 mm preload. Check for movement and board flex before use. Pin and shield heights can vary.

## Assembly

1. Disconnect USB. Remove the antenna, nut and washer. Pass the SMA connector through the end wall from inside. Hold the inner hex still while fitting the washer and nut outside so the cable cannot twist.
2. With the antenna lead connected to the board, lower the XIAO onto the supports, pins down and USB-C towards the opening. Check the plug fit with an unpowered cable.
3. Loop the coax loosely in the empty end, clear of the pins, spring tabs and clips. Align the vents with the USB end. Press along the edges until all four clips engage. Stop if the lid needs force or the board bows.
4. Screw on the antenna before connecting USB power. See the [radio guide](../../docs/radio.md) for setup.

To reopen, disconnect power and press the clips gently inward through the side windows, one end at a time. Lift the edges without pulling on the spring tabs.
