"""Exercise the USB assistant without accessing hardware or a real network."""
from pathlib import Path
import hashlib
import sys
import unittest
from unittest.mock import patch, MagicMock

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'firmware'))
import threaddock_usb as usb

image = next((root / 'firmware/downloads').glob('*Setup.factory.bin')).read_bytes()
sample = b'000300000f01021234020801020304050607080304486f6d650510'+b'00'*16+b'0708'+b'00'*8+b'0e08'+b'00'*8


class USBTests(unittest.TestCase):
    def test_exact_image_and_partition(self):
        self.assertEqual(len(image), usb.SIZE)
        self.assertEqual(hashlib.sha256(image).hexdigest(), usb.IMAGE)
        import struct
        entries = [struct.unpack_from('<HBBII16sI', image, i) for i in range(0x8000, 0x8100, 32)]
        self.assertEqual([x[3:5] for x in entries if x[5].rstrip(bytes(1)) == b'nvs'], [usb.NVS])
        api, chip = MagicMock(), MagicMock(CHIP_NAME='ESP32-C6')
        api.read_flash.side_effect = [image, bytes([255]) * usb.NVS[1]]
        usb.clear_settings(chip, api)
        api.erase_region.assert_called_once_with(chip, *usb.NVS)

    def test_wrong_board_or_firmware_rejected(self):
        api = MagicMock()
        api.read_flash.return_value = next((root / 'firmware/downloads').glob('*RCP*.bin')).read_bytes()
        for chip in ('ESP32-C3', 'ESP32-C6'):
            with self.assertRaises(usb.Stop):
                usb.clear_settings(MagicMock(CHIP_NAME=chip), api)
        api.erase_region.assert_not_called()

    def test_no_overwrite(self):
        with patch.object(usb, 'session'), patch.object(usb, 'status', return_value='LEADER'), patch.object(usb, 'exchange') as call:
            with self.assertRaises(usb.Stop):
                usb.join(MagicMock(device='COM1'), '192.0.2.24')
            call.assert_not_called()

    def test_cancel_removal(self):
        with patch.object(usb, 'session'), patch.object(usb, 'status', return_value='ROUTER'), patch('builtins.input', return_value='NO'), patch('esptool.detect_chip') as detect:
            with self.assertRaises(usb.Stop):
                usb.remove(MagicMock(device='COM1'))
            detect.assert_not_called()

    def test_join(self):
        info = {'thread': {'name':'Home', 'channel':'15', 'state':'leader'}}
        with patch.object(usb,'read_lan',return_value={**info,'dataset':sample.decode()}), patch.object(usb,'session') as conn, patch('builtins.input',return_value='JOIN'):
            link = conn.return_value.__enter__.return_value
            link.read.side_effect = [b'TD:READY\x1b[0m\r\n',b'TD:READY\n',b'TD:SAVED\n']
            usb.join(MagicMock(device='COM1'),'192.0.2.24')
            link.write.assert_called_with(b'TD='+sample+b'\n')

if __name__ == '__main__':
    unittest.main()
