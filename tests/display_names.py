from pathlib import Path
from types import SimpleNamespace
import runpy

names = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'custom_components/threaddock/display_names.py'))['display_names']
host = "192.0.2.10"
entry = SimpleNamespace(data={"url": f"ws://{host}:5580/ws"}, entry_id="test", disabled_by=None)
sensor = SimpleNamespace(config_entries={"test"}, disabled_by=None, name_by_user="Bath",
                         identifiers={("matter", "deviceid_0123456789ABCDEF-0000000000000002-MatterNodeDevice")})
assert names(host, [entry], [sensor]) == [{"id": "2", "name": "Bath"}]
assert not names("192.0.2.1", [entry], [sensor])
assert not names(host, [entry], [sensor, sensor])
sensor.disabled_by = "user"
assert not names(host, [entry], [sensor])
print("Passed name scope, controller address, duplicates and disabled devices")
