"""Keep a router's sensor IDs together on explicit renames only."""
import re

SUFFIXES = {"status": "status", "signal": "signal_strength"}


def alias_changed(previous, old_name, item):
    alias = item.get("alias") or ""
    if previous is not None:
        return previous != alias
    # The integration may have been offline during a rename or reset.
    if not old_name or old_name == item["name"]:
        return False
    return bool(alias or not re.fullmatch(r"This server|Router [0-9]+", old_name))


def rename_sensors(registry, states, entry, identity, slug):
    """Update only existing ThreadDock registry rows owned by this config entry."""
    current = {}
    for kind in SUFFIXES:
        uid = f"{identity}_{kind}"
        entity_id = registry.async_get_entity_id("sensor", entry.domain, uid)
        if entity_id is None:
            continue
        row = registry.async_get(entity_id)
        if (row is None or row.config_entry_id != entry.entry_id
                or row.platform != entry.domain or row.unique_id != uid):
            raise ValueError("Unexpected entity owner")
        current[kind] = entity_id
    if not current:
        return
    for index in range(1, 1001):
        stem = slug if index == 1 else f"{slug}_{index}"
        targets = {k: f"sensor.{stem}_{SUFFIXES[k]}" for k in current}
        if all(current[k] == target or (
                not registry.async_is_registered(target) and states.async_available(target)
        ) for k, target in targets.items()):
            break
    else:
        raise ValueError("No free router entity IDs")
    changed = []
    try:
        for kind, source in current.items():
            target = targets[kind]
            if source != target:
                registry.async_update_entity(source, new_entity_id=target)
                changed.append((source, target))
    except Exception:
        for source, target in reversed(changed):
            registry.async_update_entity(target, new_entity_id=source)
        raise
