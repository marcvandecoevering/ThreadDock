"""Sync only devices uniquely identified on this installation's Matter server."""
from __future__ import annotations

import hashlib
import re
from urllib.parse import urlsplit


def inventory(host, entries, devices):
    owners = set()
    for entry in entries:
        url = urlsplit(entry.data.get("url") or "")
        if (url.scheme == "ws" and url.hostname == host and url.port == 5580
                and url.path.rstrip("/") == "/ws" and not entry.disabled_by):
            owners.add(entry.entry_id)
    if len(owners) != 1:
        return {}
    mapping = {}
    for device in devices:
        if not owners.intersection(device.config_entries) or device.disabled_by:
            continue
        keys = set()
        for domain, value in device.identifiers:
            if domain != "matter":
                continue
            match = re.fullmatch(r"deviceid_[0-9a-fA-F]{16}-([0-9a-fA-F]{16})-MatterNodeDevice", value)
            if match:
                keys.add(str(int(match[1], 16)))
        for key in keys:
            mapping[key] = device if len(keys) == 1 and key not in mapping else None
    return {k: v for k, v in mapping.items() if v}


def _token(device):
    return hashlib.sha256(device.id.encode()).hexdigest()[:32]


def display_names(mapping):
    items = []
    for key, device in mapping.items():
        name = device.name_by_user or ""
        if name and (not name.strip() or len(name.encode("utf-16-le")) > 128 or not name.isprintable()):
            continue
        items.append({"id": key, "name": name, "uid": _token(device)})
    return items[:512]


def apply_names(registry, mapping, updates):
    """Check current identity and previous name again after the network round trip."""
    if not isinstance(updates, list) or len(updates) > 512:
        return
    seen = set()
    for change in updates:
        if not isinstance(change, dict):
            continue
        device = mapping.get(change.get("id"))
        name = change.get("name")
        if (not device or device.id in seen or change.get("uid") != _token(device)
                or change.get("before") != (device.name_by_user or "")
                or not isinstance(name, str) or name != name.strip()
                or len(name.encode("utf-16-le")) > 128 or not name.isprintable()):
            continue
        seen.add(device.id)
        if name != (device.name_by_user or ""):
            registry.async_update_device(device.id, name_by_user=name or None)
