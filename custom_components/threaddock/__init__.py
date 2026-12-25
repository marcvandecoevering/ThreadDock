"""Read the local ThreadDock inventory without access to Thread credentials."""
from datetime import timedelta
import asyncio
import logging
import re
from uuid import UUID

from aiohttp import ClientError
from homeassistant.const import Platform
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

DOMAIN = "threaddock"
PLATFORMS = [Platform.SENSOR]
_LOGGER = logging.getLogger(__name__)


async def read_routers(hass, host):
    """Fetch only the bounded local router inventory."""
    try:
        async with asyncio.timeout(8):
            async with async_get_clientsession(hass).get(
                f"http://{host}:8585/api/routers", allow_redirects=False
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
    async def update():
        instance, routers = await read_routers(hass, entry.data["host"])
        if instance != entry.unique_id:
            raise UpdateFailed("ThreadDock server identity changed")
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
