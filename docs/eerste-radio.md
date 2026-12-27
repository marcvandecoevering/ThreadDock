[ThreadDock](../README.md) / [English](radio.md)

# De eerste Thread-radio aansluiten op Unraid

De eerste **XIAO ESP32-C6** blijft via USB op de Unraid-server aangesloten. ThreadDock gebruikt hem als radio. De server maakt daarmee de verbinding tussen je thuisnetwerk en Thread. Je hebt hiervoor geen telefoon, QR-code of tweede ESP nodig.

[Zelf de behuizing printen en monteren](../hardware/enclosure/NL.md)

**Liever direct in ThreadDock?** Laat bij een nieuwe installatie de standaardwaarde van **USB Thread radio** staan. Vul de overige Unraid-velden in, kies **Apply** en open **WebUI**. De ingebouwde gids levert het firmwarebestand en berekent de USB-instelling. Bewerk vervolgens dezelfde container om de echte poort in te vullen. Voor een bestaande installatie open je **Settings → First radio**. Laat een werkende poort staan.

## 1. Bereid de radio voor op je computer

1. Haal de voeding los. Sluit de externe 2,4GHz-antenne aan op de kleine antenneconnector. Houd de antenne buiten de metalen serverkast.
2. Download [USB RCP voor de XIAO ESP32-C6 met externe antenne](https://github.com/marcvandecoevering/ThreadDock/raw/refs/heads/main/firmware/downloads/ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin). Staat deze firmware er al op? Ga dan direct naar **Vind de USB-poort op Unraid**. Het bestand met **Mesh Extender** is voor een extra router.
3. Verbind de XIAO met je computer via een USB-datakabel. Open [ESPHome Web](https://web.esphome.io/) in Chrome of Edge. Kies **Connect**, selecteer de USB-poort van de XIAO en kies **Install**. Selecteer de gedownloade USB RCP-firmware. Dit vervangt de bestaande firmware op het geselecteerde bordje. Wacht tot het flashen klaar is.

## 2. Vind de USB-poort op Unraid

Open de terminal van Unraid. Voer dit commando uit vóór en na het aansluiten van de nieuwe radio op de server. Laat bestaande radio’s aangesloten.

```bash
ls -l /dev/serial/by-id/
```

Kijk naar het einde van de nieuwe regel. Gebruik je eigen poortnummer in **Apps → ThreadDock → USB Thread radio**.

| Einde van de regel | Waarde in het veld USB Thread radio |
| --- | --- |
| `../../ttyACM0` | `/dev/ttyACM0:/dev/ttyUSB0` |
| `../../ttyACM1` | `/dev/ttyACM1:/dev/ttyUSB0` |
| `../../ttyUSB1` | `/dev/ttyUSB1:/dev/ttyUSB0` |

Alleen de linkerkant verandert. Rechts staat altijd `/dev/ttyUSB0`. Controleer dit na een serverherstart. De [handmatige installer](unraid.md) gebruikt voor `RADIO` het volledige pad vóór de pijl zonder het achtervoegsel.

Geen nieuwe regel? Controleer de datakabel en de USB-poort. Zorg dat een virtuele machine of andere container de radio niet in gebruik heeft.

## 3. Controleer de radio in ThreadDock

1. Vul de [overige Unraid-instellingen](community-apps.md#fill-in-the-template) in en kies **Apply**. Volg de [eerste aanmelding](access.md).
2. Open **Settings → Advanced → Getting started → Connect the radio**. Wacht op **OpenThread is responding through the USB radio.** Controleer zelf de antenne en vink de bevestiging aan. De software kan de antennekabel niet detecteren.
3. Controleer de server. Bij **Create or join a Thread network** kies je **Create a new network** voor een eerste netwerk. Kies **Join an existing network** als je de gegevens van een bestaand netwerk hebt. Is je netwerk al verbonden? Laat het staan.
4. Open **Network**. Zodra de serverradio online staat en het netwerk verbonden is, kun je **Add device** gebruiken voor bijvoorbeeld een Matter-sensor. Voor een [extra Thread-router](usb.md) gebruik je een tweede bordje.
