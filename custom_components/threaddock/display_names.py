"""Share only user-assigned names for nodes on this dashboard's Matter server."""
from __future__ import annotations

import re
from urllib.parse import urlsplit


def display_names(host, entries, devices):
    owners = set()
    for entry in entries:
        url = urlsplit(entry.data.get("url") or "")
        if (url.scheme == "ws" and url.hostname == host and url.port == 5580
                and url.path.rstrip("/") == "/ws" and not entry.disabled_by):
            owners.add(entry.entry_id)
    names = {}
    for device in devices:
        if (not owners.intersection(device.config_entries) or device.disabled_by
                or not device.name_by_user):
            continue
        name = device.name_by_user.strip()
        if not name or len(name) > 64 or not name.isprintable():
            continue
        for domain, value in device.identifiers:
            if domain != "matter":
                continue
            match = re.fullmatch(r"deviceid_[0-9a-fA-F]{16}-([0-9a-fA-F]{16})-MatterNodeDevice", value)
            if match:
                key = str(int(match[1], 16))
                names[key] = None if key in names else name
    return [{"id": key, "name": name} for key, name in names.items() if name][:512]
