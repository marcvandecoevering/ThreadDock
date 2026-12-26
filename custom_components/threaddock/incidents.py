"""Convert a confirmed router incident to one idempotent notification."""
from datetime import datetime, timezone
import re


def stamp(ms):
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime('%Y-%m-%d %H:%M UTC')


def notice(item, previous):
    event = item.get('incident')
    if not isinstance(event, dict) or event.get('key') != item['key'] or item['local']:
        return None
    start, back, routing = (event.get(k) for k in ('start', 'returned', 'routing'))
    if type(start) is not int or not 0 < start < 4102444800000:
        return None
    if back is not None and (type(back) is not int or not start <= back < 4102444800000):
        return None
    if routing is not None and (not back or type(routing) is not int or not back <= routing < 4102444800000):
        return None
    token = f'{start}/{back}/{routing}'
    if token == previous:
        return None
    # Ignore resolved history on initial installation; remember its fingerprint.
    if routing and previous is None:
        return token, None, None
    name = re.sub(r'[^\w .-]', '', item['name'])[:64] or 'Thread router'
    label = 'Routing restored' if routing else 'Connected as Child' if back else 'Offline'
    details = ['Offline since ' + stamp(start)]
    signal = event.get('lastSignal')
    if type(signal) is int and -128 <= signal <= 0:
        details.append(f'Last signal {signal} dBm')
    if back:
        details.append('Reachable at ' + stamp(back) + f' after {(back-start)//60000} min')
    if routing:
        details.append('Routing at ' + stamp(routing))
    return token, f'ThreadDock · {name} · {label}', ' · '.join(details)
