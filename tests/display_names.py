from pathlib import Path
from types import SimpleNamespace
import runpy

mod = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'custom_components/threaddock/display_names.py'))
inventory, names, apply = (mod[k] for k in ('inventory','display_names','apply_names'))
host = "192.0.2.10"
entry = SimpleNamespace(data={"url": f"ws://{host}:5580/ws"}, entry_id="test", disabled_by=None)
sensor = SimpleNamespace(id="device1", config_entries={"test"}, disabled_by=None, name_by_user="Bath",
                         identifiers={("matter", "deviceid_0123456789ABCDEF-0000000000000002-MatterNodeDevice")})
mapping = inventory(host, [entry], [sensor])
row, = names(mapping)
assert row['id']=='2' and row['name']=='Bath' and len(row['uid'])==32
assert not inventory("192.0.2.1", [entry], [sensor])
assert not inventory(host, [entry], [sensor, sensor])
calls=[]
def rename(device_id, **kwargs):
    assert device_id==sensor.id and list(kwargs)==['name_by_user']
    calls.append(kwargs['name_by_user'])
    sensor.name_by_user=kwargs['name_by_user']
registry=SimpleNamespace(async_update_device=rename)
change=dict(row,before="Bath",name="Room")
for forged in [dict(change,uid='bad'),dict(change,id='3'),dict(change,before='Newer'),dict(change,name='a\nb')]:
    apply(registry,mapping,[forged])
assert not calls
apply(registry,mapping,[change,change])
assert calls==['Room']
apply(registry,mapping,[dict(change,before='Room',name='')])
assert calls==['Room',None] and names(mapping)[0]['name']==''
sensor.disabled_by = "user"
assert not inventory(host, [entry], [sensor])
print("Passed name scope, controller address, duplicates, disabled devices, conflicts and two-way changes")
