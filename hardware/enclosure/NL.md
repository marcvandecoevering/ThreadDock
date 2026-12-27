[ThreadDock](../../README.md) / [English](README.md)

# ThreadDock V2 printen en monteren

Print per radio één basis en één deksel. De behuizing past bij zowel de USB-radio als de extra router. Zonder antenne en connector meet hij **62 × 32 × 21,2 mm**.

![Het deksel komt los en laat de XIAO en de antennekabel zien](assembly.gif)

[Download het bewegende 3D-model](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/ThreadDock-V2.glb) om de behuizing van alle kanten te bekijken in een GLB-viewer met animatie. Het bordje en de kabellus zijn schematisch weergegeven. Maak de klemmen los voordat je het deksel optilt.

## Printbestanden

- **[Zwart en oranje (.3mf)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/ThreadDock-V2-PLA.3mf)** voor de Anycubic Kobra S1 Max met een nozzle van 0,4 mm en een getextureerde PEI-plaat. Open als project, kies oranje PLA voor filament 1 en zwart PLA voor filament 2. De spoeltoren dient voor de kleurwissels. Anycubic Slicer Next schat 1 uur en 5 minuten en 19,3 g PLA voor één set. Controleer de spoelen en slice zelf voor je printer.
- **[Basis (.stl)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/base.stl) en [V2-deksel (.stl)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/lid.stl)** voor één kleur. De letters zijn opgevuld tot aan het oppervlak. Het deksel is daardoor effen.
- **[SMA-passtuk (.stl)](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/hardware/enclosure/sma-test.stl)** om met een stukje van 9 mm te testen of de doorvoer, ring, moer en antenne passen.

Gebruik voor de STL’s millimeters en 100% schaal. Leg de bodem en de buitenkant van het deksel op de plaat, met de clips omhoog. Print met PLA, lagen van 0,20 mm, vier wanden, vijf boven- en onderlagen en 20% gyroid. Laat support en brim uit. De twee veertongen moeten vrij kunnen bewegen.

## Controle en montage

Het ontwerp is gemaakt voor de Seeed Studio XIAO ESP32-C6 met gesoldeerde pinnen (SS-102010636) en de TinyTronics 2,4 GHz 5 dBi-antenne (003515) met U.FL-naar-SMA-kabel. Onder het bord is 9,6 mm ruimte inclusief de kunststof pinhouders. Houd onder de pinnen minstens 0,5 mm vrij. De SMA-doorvoer heeft een diameter van 6,8 mm bij een wanddikte van 1,6 mm. De USB-opening meet 16,4 × 8,8 mm.

1. Koppel USB los. Verwijder antenne, moer en ring. Steek de SMA-connector van binnen naar buiten door de wand. Houd de zeskant binnenin tegen terwijl je de ring en moer buiten monteert. Zo draait de kabel niet mee.
2. Laat het bordje met aangesloten antennekabel op de steunen zakken. De pinnen wijzen omlaag en USB-C wijst naar de uitsparing. Test de aansluiting met een spanningsloze kabel.
3. Leg de coax in een ruime lus, vrij van pinnen, veertongen en clips. Plaats de ventilatiesleuven aan de USB-kant en druk op de randen tot alle vier de clips vastzitten. Stop als het bord doorbuigt of als je kracht moet zetten.
4. Schroef de antenne vast voordat je USB aansluit. Ga verder met [de eerste radio](../../docs/eerste-radio.md).

Het V2-deksel past ook op de oorspronkelijke basis. De twee veertongen zijn meegeprint. Bij het ontwerp is uitgegaan van 4,5 mm tussen het metalen schild en de rand, met 0,7 mm voorspanning. Die maat kan per bordje verschillen. Controleer of het bord vlak ligt en niet verschuift.

Wil je het deksel weer openen? Haal de voeding los en druk de clips via de zijopeningen voorzichtig naar binnen. Werk per uiteinde en til het deksel aan de rand op. Trek niet aan de veertongen.
