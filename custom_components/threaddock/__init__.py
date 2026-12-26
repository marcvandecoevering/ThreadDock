"""Read the local ThreadDock inventory without access to Thread credentials."""
from datetime import timedelta
import asyncio
import logging
import re
from uuid import UUID

from aiohttp import ClientError, Fingerprint
from homeassistant.components import persistent_notification
from homeassistant.helpers.storage import Store
from .incidents import notice
from .display_names import apply_names, display_names, inventory
from homeassistant.helpers import device_registry as dr
from homeassistant.const import Platform
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

DOMAIN = "threaddock"
PLATFORMS = [Platform.SENSOR]
_LOGGER = logging.getLogger(__name__)


async def read_routers(hass, host, fingerprint=None):
    """Fetch only the bounded local router inventory."""
    try:
        async with asyncio.timeout(8):
            async with async_get_clientsession(hass).get(
                f"{'https' if fingerprint else 'http'}://{host}:8585/api/routers",
                ssl=Fingerprint(bytes.fromhex(fingerprint)) if fingerprint else True, allow_redirects=False
            ) as response:
                if response.status != 200:
                    raise UpdateFailed("ThreadDock unavailable")
                data = await response.json()
        instance = str(UUID(data["instance"]))
        routers = {}
        for item in data["routers"]:
            if (not re.fullmatch("[0-9a-f]{32}", item["key"])
                    or not isinstance(item["name"], str)
                    or not 1 <= len(item["name"]) <= 64
                    or item["state"] not in ("online", "offline", "unconfirmed")
                    or not isinstance(item["local"], bool)
                    or not isinstance(item["id"], int)
                    or item["rssi"] is not None and not isinstance(item["rssi"], int)):
                raise ValueError
            routers[item["key"]] = item
        return instance, routers
    except (TimeoutError, ClientError, KeyError, TypeError, ValueError, AttributeError) as err:
        raise UpdateFailed("Cannot read ThreadDock routers") from err


async def async_setup_entry(hass, entry):
    store = Store(hass, 1, f"threaddock.incidents_{entry.entry_id}")
    delivered = await store.async_load() or {}

    async def update():
        instance, routers = await read_routers(hass, entry.data["host"], entry.data.get("fingerprint"))
        if instance != entry.unique_id:
            raise UpdateFailed("ThreadDock server identity changed")
        changed = False
        for key, item in routers.items():
            notification = notice(item, delivered.get(key))
            if notification is None:
                continue
            token, title, text = notification
            if text:
                persistent_notification.async_create(
                    hass, text, title=title, notification_id=f"threaddock_{entry.entry_id}_{key}"
                )
            delivered[key] = token
            changed = True
        if changed:
            await store.async_save(delivered)
        pin = entry.data.get("fingerprint")
        if pin:
            # Cosmetic sync must never prevent router state or incident delivery.
            try:
                host = entry.data["host"]
                registry = dr.async_get(hass)

                def current():
                    return inventory(host, hass.config_entries.async_entries("matter"),
                                     registry.devices.values())

                async with asyncio.timeout(4):
                    for step in range(2):
                        async with async_get_clientsession(hass).post(
                            f"https://{host}:8585/api/display-names",
                            headers={"X-ThreadDock": "inventory"},
                            json={"items": display_names(current()), "instance": instance, "sync": 2},
                            ssl=Fingerprint(bytes.fromhex(pin)), allow_redirects=False,
                        ) as response:
                            if response.status != 200 or step:
                                break
                            updates = (await response.json()).get("updates")
                            if not updates:
                                break
                            apply_names(registry, current(), updates)
            except Exception:
                _LOGGER.debug("Skipping optional device name sync", exc_info=True)
        return routers

    coordinator = DataUpdateCoordinator(
        hass, _LOGGER, name=DOMAIN, config_entry=entry,
        update_method=update, update_interval=timedelta(seconds=30),
    )
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass, entry):
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
