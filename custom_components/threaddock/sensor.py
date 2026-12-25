"""Publish named Thread routers as Home Assistant devices."""
from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.update_coordinator import CoordinatorEntity


async def async_setup_entry(hass, entry, async_add_entities):
    coordinator = entry.runtime_data
    registry = dr.async_get(hass)
    added = set()

    @callback
    def sync():
        new = []
        for key, item in coordinator.data.items():
            ident = (entry.domain, f"{entry.unique_id}_{key}")
            lookup = getattr(registry, "async_get_device_by_identifier", None)
            device = (lookup(ident, entry.entry_id) if lookup
                      else registry.async_get_device(identifiers={ident}))
            if device and device.name != item["name"]:
                # Preserve the user's own Home Assistant override and entity IDs.
                registry.async_update_device(device.id, name=item["name"])
            if key not in added:
                added.add(key)
                new.append(RouterSensor(coordinator, ident, key, "status"))
                if not item["local"]:
                    new.append(RouterSensor(coordinator, ident, key, "signal"))
        if new:
            async_add_entities(new)

    entry.async_on_unload(coordinator.async_add_listener(sync))
    sync()


class RouterSensor(CoordinatorEntity, SensorEntity):
    _attr_has_entity_name = True

    def __init__(self, coordinator, ident, key, kind):
        super().__init__(coordinator)
        self.key = key
        self.kind = kind
        self._attr_translation_key = kind
        self._attr_unique_id = f"{ident[1]}_{kind}"
        item = coordinator.data[key]
        self._attr_device_info = dr.DeviceInfo(
            identifiers={ident}, name=item["name"], manufacturer="ThreadDock",
            model="Thread Border Router" if item["local"] else "Thread Router",
        )
        if kind == "signal":
            self._attr_device_class = SensorDeviceClass.SIGNAL_STRENGTH
            self._attr_native_unit_of_measurement = "dBm"
        else:
            self._attr_icon = "mdi:access-point-network"

    @property
    def available(self):
        return super().available and self.key in self.coordinator.data

    @property
    def native_value(self):
        item = self.coordinator.data.get(self.key, {})
        if self.kind == "signal":
            return item.get("rssi")
        return item.get("role") if item.get("state") == "online" else item.get("state")

    @property
    def extra_state_attributes(self):
        if self.kind == "signal":
            return None
        item = self.coordinator.data.get(self.key, {})
        return {"router_id": item.get("id"), "connection": item.get("state"),
                "router_name": item.get("name")}
