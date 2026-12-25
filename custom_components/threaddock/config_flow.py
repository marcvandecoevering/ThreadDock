"""Set up a ThreadDock server by local IP."""
from ipaddress import IPv4Address

import voluptuous as vol
from homeassistant.config_entries import ConfigFlow
from homeassistant.helpers.update_coordinator import UpdateFailed

from . import DOMAIN, read_routers


class ThreadDockFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            try:
                ip = IPv4Address(user_input["host"].strip())
                if (not ip.is_private or ip.is_loopback or ip.is_link_local
                        or ip.is_unspecified or ip.is_reserved):
                    raise ValueError
                host = str(ip)
                instance, _ = await read_routers(self.hass, host)
            except ValueError:
                errors["base"] = "invalid_host"
            except UpdateFailed:
                errors["base"] = "cannot_connect"
            else:
                await self.async_set_unique_id(instance)
                self._abort_if_unique_id_configured(updates={"host": host})
                return self.async_create_entry(title=f"ThreadDock ({host})", data={"host": host})
        return self.async_show_form(
            step_id="user", data_schema=vol.Schema({vol.Required("host"): str}), errors=errors
        )
