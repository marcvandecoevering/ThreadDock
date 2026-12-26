from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'custom_components/threaddock'))
from incidents import notice
t = 1798281300000
item = dict(key='a'*32, local=False, name='Hall')
assert notice(item, None) is None
event = item['incident'] = dict(key=item['key'], start=t, lastSignal=-74)
a, title, text = notice(item, None)
assert 'Offline' in title and '-74 dBm' in text
item['name'] = 'Upstairs'
assert notice(item, a) is None
event['returned'] = t + 24*60000
b, title, text = notice(item, a)
assert 'Child' in title and '24 min' in text
event['routing'] = t + 25*60000
c, title, text = notice(item, b)
assert 'Routing restored' in title and notice(item, c) is None
assert notice(item, None) == (c, None, None)
event['routing'] = 'invalid'
assert notice(item, a) is None
print('Passed Home Assistant deduplication, delayed recovery, rename and invalid data')
