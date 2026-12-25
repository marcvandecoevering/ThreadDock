"""Exercise Home Assistant entity renames with an isolated registry."""
from pathlib import Path
from types import SimpleNamespace
import importlib.util
import unittest

path = Path(__file__).resolve().parents[1] / 'custom_components/threaddock/entity_ids.py'
spec = importlib.util.spec_from_file_location('router_ids', path)
ids = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ids)


class Registry:
    def __init__(self):
        self.items = {f'sensor.router_12_{suffix}': SimpleNamespace(
            config_entry_id='a', platform='threaddock', unique_id='hub_key_' + kind
        ) for kind, suffix in ids.SUFFIXES.items()}
        self.busy = set()
        self.fail = None

    def async_get_entity_id(self, domain, platform, unique):
        return next((k for k, v in self.items.items() if v.unique_id == unique), None)

    def async_get(self, entity):
        return self.items.get(entity)

    def async_is_registered(self, target):
        return target in self.items

    def async_available(self, target):
        return target not in self.busy

    def async_update_entity(self, source, new_entity_id):
        if new_entity_id == self.fail:
            raise ValueError('Refused')
        assert new_entity_id not in self.items
        self.items[new_entity_id] = self.items.pop(source)


class Tests(unittest.TestCase):
    def setUp(self):
        self.reg = Registry()
        self.entry = SimpleNamespace(domain='threaddock', entry_id='a')
        self.original = self.reg.items.copy()

    def rename(self, name):
        ids.rename_sensors(self.reg, self.reg, self.entry, 'hub_key', name)

    def test_roundtrip(self):
        self.rename('thread_hal')
        self.rename('thread_hal')
        self.assertEqual(set(self.reg.items), {'sensor.thread_hal_status', 'sensor.thread_hal_signal_strength'})
        self.rename('router_12')
        self.assertEqual(self.original, self.reg.items)

    def test_conflict(self):
        self.reg.busy.add('sensor.hal_status')
        self.reg.items['sensor.hal_2_signal_strength'] = SimpleNamespace(unique_id='other')
        self.rename('hal')
        self.assertIn('sensor.hal_3_status', self.reg.items)
        self.assertIn('sensor.hal_3_signal_strength', self.reg.items)
        self.assertEqual(self.reg.items['sensor.hal_2_signal_strength'].unique_id, 'other')

    def test_ownership(self):
        self.entry.entry_id = 'other'
        with self.assertRaises(ValueError):
            self.rename('hal')
        self.assertEqual(self.original, self.reg.items)

    def test_rollback(self):
        self.reg.fail = 'sensor.hal_signal_strength'
        with self.assertRaises(ValueError):
            self.rename('hal')
        self.assertEqual(self.original, self.reg.items)

    def test_border(self):
        del self.reg.items['sensor.router_12_signal_strength']
        self.rename('border')
        self.assertEqual(list(self.reg.items), ['sensor.border_status'])

    def test_only_on_alias_change(self):
        default = {'name': 'Router 15', 'alias': ''}
        hall = {'name': 'Hall', 'alias': 'Hall'}
        self.assertFalse(ids.alias_changed('', 'Router 12', default))
        self.assertFalse(ids.alias_changed(None, 'Router 12', default))
        self.assertFalse(ids.alias_changed('Hall', 'Hall', hall))
        self.assertTrue(ids.alias_changed(None, 'Hall', default))
        self.assertTrue(ids.alias_changed('', 'Router 15', hall))
        self.assertTrue(ids.alias_changed(None, 'Kitchen', hall))


if __name__ == '__main__':
    unittest.main()
