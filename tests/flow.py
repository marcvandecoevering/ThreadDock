"""Exercise the actual dashboard with isolated loopback doubles. No hardware required."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import io,json,threading,os,subprocess,time,urllib.request,urllib.error
import qrcode,tempfile,uuid
from websockets.sync.server import serve
from websockets.exceptions import ConnectionClosed
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
url='http://127.0.0.1:8585'
nodes=[]
commands=[]
network=''
creds=False
ble=False
state='disabled'
dataset='000300000f01021234020801020304050607080304486f6d650510'+'00'*16+'0708'+'00'*8+'0e08'+'00'*8
class Radio(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def reply(self,obj,status=200,raw=False):
  self.send_response(status)
  self.end_headers()
  if status!=204:self.wfile.write((obj if raw else json.dumps(obj)).encode())
 def do_GET(self):
  if self.path=='/node':self.reply(dict(state=state,networkName=network,routerCount=1,rloc16='0x4400'))
  elif self.path=='/node/dataset/active':
   if not network:self.reply(None,204)
   elif self.headers.get('Accept')=='text/plain':self.reply(dataset,raw=True)
   else:self.reply(dict(channel=15))
  else:self.reply(None,404)
 def do_PUT(self):
  global network,state
  data=self.rfile.read(int(self.headers['Content-Length'])).decode()
  if self.path=='/node/dataset/active':
   if network or self.headers.get('If-None-Match')!='*':return self.reply(None,412)
   network='Home' if data==dataset else json.loads(data)['networkName']
   self.reply(None,201)
  elif self.path=='/node/state' and json.loads(data)=='enable':
   state='leader';self.reply(None)
  else:self.reply(None,400)
def controller(w):
 global creds
 try:
  w.send(json.dumps(dict(sdk_version='matter-server/1.6.2',bluetooth_enabled=ble,thread_credentials_set=creds)))
  for raw in w:
   m=json.loads(raw)
   cmd=m['command']
   result={}
   args=m['args']
   if cmd=='get_nodes':result=nodes
   elif cmd=='set_thread_dataset':
    assert args['dataset']==dataset
    creds=True
   elif cmd=='parse_onboarding_payload':
    if args['code']=='00000000000':
     w.send(json.dumps(dict(message_id=m['message_id'],error_code=1,details='private')));continue
    result=dict(type='qr' if args['code'].startswith('MT:') else 'manual')
   elif cmd=='commission_with_code':
    commands.append(args['network_only'])
    result=dict(node_id=len(nodes)+1,available=True,attributes={'0/40/5':'Desk light','0/40/1':'Example Lighting'})
    nodes.append(result)
   else:raise AssertionError(cmd)
   w.send(json.dumps(dict(message_id=m['message_id'],result=result)))
 except ConnectionClosed:pass
def post(action,status=200,origin=url,**data):
 req=urllib.request.Request(url+'/api/action',data=json.dumps(dict(action=action,**data)).encode(),headers={'Origin':origin,'X-ThreadDock':'1','Content-Type':'application/json'})
 try:res=urllib.request.urlopen(req,timeout=10)
 except urllib.error.HTTPError as ex:res=ex
 body=res.read().decode()
 assert res.status==status and 'private' not in body and dataset not in body,body
def frontend():
 errors=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch()
  page=browser.new_page(locale='nl-NL',viewport={'width':1366,'height':920})
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_default_timeout(5000)
  extra=[]
  large=False
  def fixture(route):
   response=route.fetch()
   d=response.json()
   d['checks']={k:True for k in d['checks']}
   d['ip']='192.0.2.24'
   if os.environ.get('THREADDOCK_SCREENSHOTS'):d['builder']=True
   d['time']=time.time()*1000
   if large:d['matter']['nodes']=extra
   elif d['matter'] and extra:d['matter']['nodes'].extend(extra)
   route.fulfill(json=d)
  page.route('**/api/status',fixture)
  sample=json.loads(subprocess.check_output(['node','tests/mesh.mjs','--fixture'],cwd=root))
  def routers(route):
   d=route.fetch().json()
   d['incidents']=[dict(key=d['routers'][1]['key'],start=1700000000000,returned=1700001440000,routing=1700001500000)]
   if large:d['routers']=sample['routers'];d['incidents']=[]
   for r in d['routers']:
    r.update(state='online',role='Leader' if r['local'] else 'Router',rssi=-56 if r['id']==21 else None)
   route.fulfill(json=d)
  page.route('**/api/routers',routers)
  page.route('**/api/mesh',lambda route:route.fulfill(json=sample))
  def go(tab):
   page.goto(url+'/#'+tab)
   expect(page.locator('#'+tab)).to_be_visible()
  sample['time']=time.time()*1000
  sample['routers'][1]['children'][0]['key']='1'*32
  extra.append(dict(id='60',ref='a'*32,key='1'*32,name='Bathroom',model='Climate sensor',online=True,metrics={'temperature':22.5,'humidity':53,'battery':86}))
  page.goto(url+'/')
  expect(page.locator('#network')).to_be_visible()
  expect(page.locator('nav a')).to_have_count(3)
  expect(page.locator('#map .equipment')).to_have_count(4)
  expect(page.locator('#viewMap')).to_have_text('Network map')
  expect(page.locator('#suggestCompact')).to_be_hidden()
  go('diagnostics')
  expect(page.locator('#name')).to_have_text('Workshop')
  expect(page.locator('#channel')).to_have_text('15')
  expect(page.locator('#score')).to_contain_text('8 / 8')
  go('setup')
  expect(page.locator('#openRadioGuide')).to_have_attribute('href','/radio')
  page.locator('#antennaConfirmed').check()
  expect(page.locator('#networkForm')).to_be_hidden()
  go('network')
  def shot(name):
   if not os.environ.get('THREADDOCK_SCREENSHOTS'):return
   page.screenshot(path=root/'docs/images'/f'{name}.png',animations='disabled',full_page=(name=='network'))
  expect(page.locator('#routerDevices')).to_contain_text('Router 21')
  expect(page.locator('#map')).to_contain_text('Bathroom')
  shot('overview')
  page.locator('#map .sensor').click()
  expect(page.locator('#card')).to_contain_text('22.5')
  shot('card')
  page.locator('#closeCard').click()
  page.locator('#map .router').first.click()
  page.locator('#cardBody').get_by_role('button',name='Rename').click()
  expect(page.locator('#renameDialog')).to_be_visible()
  page.locator('#cancelRename').click()
  page.locator('nav [href="#settings"]').click()
  page.locator('#advanced summary').click()
  page.locator('a[href="#diagnostics"]').first.wait_for(state="attached")
  go('diagnostics')
  page.fill('#backupName','MyDock')
  page.fill('#backupPath','/mnt/user/private/backup')
  expect(page.locator('#backupCommand')).to_contain_text('backup MyDock /mnt/user/private/backup')
  page.fill('#backupPath','/mnt/user/../oops')
  expect(page.locator('#backupCommand')).not_to_contain_text('bash')
  go('network')
  go('devices')
  expect(page.locator('#coverage')).to_contain_text('3 routing')
  page.locator('#incidentLink').click()
  expect(page.locator('#incidents')).to_contain_text('24 min offline')
  expect(page.locator('#incidents')).to_contain_text('Routing restored')
  go('network')
  page.locator('nav [href="#devices"]').click()
  page.locator('#routerDevices button').nth(1).click()
  page.locator('#routerName').fill('Thread - Hallway')
  expect(page.locator('#idPreview')).to_contain_text('sensor.thread_hallway_signal_strength')
  page.locator('#saveName').click()
  expect(page.locator('#routerDevices')).to_contain_text('Thread - Hallway')
  page.reload()
  expect(page.locator('#routerDevices')).to_contain_text('Thread - Hallway')
  page.locator('#search').fill('hallway')
  expect(page.locator('#routerDevices button')).to_have_count(1)
  page.locator('#search').fill('')
  page.locator('#search').blur()
  shot('devices')
  page.locator('#routerDevices button').nth(1).click()
  expect(page.locator('#renameDialog')).to_contain_text('sensor IDs')
  shot('rename')
  page.locator('#resetName').click()
  expect(page.locator('#routerDevices')).to_contain_text('Router 21')
  go('network')
  page.locator('header [data-add]').click()
  shot('pairing')
  page.locator('#newDevice').click()
  expect(page.locator('#phoneNetwork')).to_contain_text('Workshop')
  expect(page.locator('#syncTip')).to_contain_text('Troubleshooting')
  expect(page.locator('#watchText')).to_contain_text('Watching')
  expect(page.locator('#codeArea')).to_be_hidden()
  expect(page.locator('#phoneGuide')).to_contain_text('No computer camera')
  expect(page.locator('#phoneGuide')).to_contain_text('enter the numeric code')
  shot('phone')
  page.click('#advance')
  page.locator('#ios').click()
  expect(page.locator('#syncTip')).to_contain_text('Send credentials to phone')
  page.click('#advance')
  page.click('#advance')
  expect(page.locator('#liveSteps')).to_contain_text('Thread and Matter ready')
  for _ in range(3):page.click('#pairBack')
  page.evaluate("document.getElementById('hostBle').hidden=false")
  page.locator('#hostBle').click()
  expect(page.locator('#modeHint')).to_contain_text('Bluetooth is unavailable')
  expect(page.locator('#pairSubmit')).to_be_disabled()
  page.locator('#pairBack').click()
  page.locator('#pairBack').click()
  page.locator('#extender').click()
  expect(page.locator('#usbDialog')).to_be_visible()
  expect(page.locator('#usbCmd')).to_contain_text('join --server 192.0.2.24')
  page.locator('#closeUsb').click()
  go('network')
  page.locator('header [data-add]').click()
  page.locator('#sharedDevice').click()
  page.locator('#pairCode').fill('00000000000')
  page.locator('#pairSubmit').click()
  expect(page.locator('#pairResult')).to_contain_text('Invalid Matter')
  img=io.BytesIO()
  qrcode.make('MT:Y.K9042C00KA0648G00').save(img,format='PNG')
  page.locator('#qr').set_input_files(dict(name='sample.png',mimeType='image/png',buffer=img.getvalue()))
  expect(page.locator('#pairResult')).to_contain_text('image read')
  page.locator('#pairSubmit').click()
  expect(page.locator('#pairSubmit')).to_have_text('Pair device')
  assert not commands
  page.locator('#pairSubmit').click()
  expect(page.locator('#pairResult')).to_contain_text('Device paired')
  page.locator('#closeDialog').click()
  expect(page.locator('#list')).to_contain_text('Desk light')
  go('setup')
  expect(page.locator('#setup')).to_be_visible()
  expect(page.locator('#title')).to_have_text('Getting started')
  expect(page.locator('#progress')).to_have_text('4 of 4 complete')
  shot('setup')
  page.locator('nav [href="#network"]').click()
  go('technical')
  expect(page.locator('#meshCount')).to_have_text('3')
  page.locator('#routerList button').nth(1).click()
  expect(page.locator('#routeDetail')).to_contain_text('0x5402')
  expect(page.locator('#routeDetail')).to_contain_text('R29')
  go('network')
  shot('network')
  extra.clear()
  go('tools')
  page.locator('#usbSetup').click()
  expect(page.locator('#usbCmd')).to_contain_text('join --server 192.0.2.24')
  expect(page.locator('#usbRemoveNote')).to_be_hidden()
  expect(page.locator('#usbDialog')).to_contain_text('The extender never needs a USB port on Unraid.')
  expect(page.locator('#usbDialog')).to_contain_text('Do not use the Unraid terminal.')
  page.set_viewport_size(dict(width=1366,height=1160))
  shot('usb')
  page.locator('#closeUsb').click()
  go('tools')
  page.locator('#removeRouter').click()
  expect(page.locator('#usbRemoveNote')).to_be_visible()
  expect(page.locator('#usbCmd')).to_contain_text('threaddock_usb.py remove')
  expect(page.locator('#usbCmd')).not_to_contain_text('join')
  page.locator('#closeUsb').click()
  def reply(route):
   assert route.request.post_data_json=={'action':'test-child','child':'0x5402'}
   route.fulfill(json={'message':'Reply received from 0x5402 via its Thread parent.'})
  page.route('**/api/action',reply,times=1)
  go('technical')
  page.get_by_role('button',name='Test path').click()
  expect(page.locator('#pathResult')).to_contain_text('Reply received')
  page.locator('#routerList button').first.click()
  page.locator('#routerList button').nth(1).click()
  go('tools')
  page.locator('#addRouter').click()
  expect(page.locator('#makeFirmware')).to_be_disabled()
  expect(page.locator('#routerDialog .step > span')).to_have_text(['1','2','3'])
  shot('builder')
  if (root/'firmware/router-base.bin').exists():
   page.locator('#privateFile').check()
   with page.expect_download() as save:
    page.locator('#makeFirmware').click()
   fw=save.value.path().read_bytes()
   assert b'TD03-ESP32C6-FTDE' in fw and bytes.fromhex(dataset) in fw
   save.value.delete()
  page.locator('#seeMap').click()
  page.set_viewport_size(dict(width=390,height=844))
  go('tools')
  page.locator('#addRouter').click()
  assert page.locator('#routerDialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.locator('#alreadyFlashed').click()
  expect(page.locator('#usbDialog')).to_be_visible()
  assert page.locator('#usbDialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.locator('#usbMap').click()
  go('tools')
  page.locator('#removeRouter').click()
  assert page.locator('#usbDialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.locator('#closeUsb').click()
  for tab in ['network','overview','devices','connections','setup','diagnostics','activity','tools','settings','technical','access','network']:
   page.goto(url+'/#'+tab)
   expect(page.locator('#'+('network' if tab=='overview' else tab))).to_be_visible()
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),tab
  page.locator('header [data-add]').click()
  assert page.locator('#pairDialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.locator('#newDevice').click()
  assert page.locator('#pairDialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.click('#advance')
  page.locator('#ios').click()
  assert page.locator('#pairDialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.click('#advance')
  page.click('#advance')
  def tick():
   page.evaluate('() => refresh()')
  tick()
  expect(page.locator('#showDevices')).to_be_hidden()
  page.route('**/api/status',lambda r:r.fulfill(status=503,body=''),times=1)
  tick()
  expect(page.locator('#watchText')).to_contain_text('Waiting for a live')
  tick()
  expect(page.locator('#watchText')).to_contain_text('Watching')
  extra.append(dict(id='52',name='Kitchen plug',online=True))
  page.evaluate('document.dispatchEvent(new Event("visibilitychange"))')
  expect(page.locator('#watchText')).to_contain_text('Kitchen plug')
  expect(page.locator('#discovered')).to_contain_text('Kitchen plug')
  expect(page.locator('#discovered')).to_contain_text('do not pair again')
  page.locator('#showDevices').click()
  expect(page.locator('#list')).to_contain_text('Kitchen plug')
  page.locator('header [data-add]').click()
  page.locator('#newDevice').click()
  extra[0]['online']=False
  tick()
  expect(page.locator('#showDevices')).to_be_hidden()
  page.locator('#pairBack').click()
  page.locator('#sharedDevice').click()
  page.locator('#pairCode').fill('3497-011-2332')
  page.locator('#pairSubmit').click()
  expect(page.locator('#pairSubmit')).to_have_text('Pair device')
  page.locator('#closeDialog').click()
  page.goto(url+'/#network')
  sample['time']=time.time()*1000
  sample['routers'][1]['children'][0]['key']='1'*32
  extra[0].update(name='Bath sensor',sync='linked',key='1'*32,online=True,model='Environmental sensor',metrics={'temperature':22.5,'humidity':53,'battery':86})
  page.reload()
  expect(page.locator('#map')).to_contain_text('Bath sensor')
  page.locator('#map .sensor').click()
  expect(page.locator('#cardBody')).to_contain_text('Router 21')
  expect(page.locator('#cardBody')).to_contain_text('22.5')
  page.click('#closeCard')
  # A former Dutch selection and a Dutch browser must both keep the UI in English.
  page.evaluate("localStorage.setItem('td-language','nl')")
  page.reload()
  expect(page.locator('html')).to_have_attribute('lang','en')
  expect(page.locator('html')).to_have_attribute('translate','no')
  expect(page.locator('#lang')).to_have_count(0)
  expect(page.locator('#title')).to_have_text('My network')
  expect(page.locator('#map')).to_contain_text('Bath sensor')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('#map .sensor').click()
  expect(page.locator('#cardBody')).to_contain_text('Humidity')
  expect(page.locator('#cardBody')).to_contain_text('Name synced with Home Assistant')
  page.get_by_role('button',name='Rename',exact=True).click()
  expect(page.locator('#cardBody')).to_contain_text('Entity IDs stay the same')
  page.click('#closeCard')
  extra.append(dict(extra[0],id='53',name='Duplicate'))
  tick()
  expect(page.locator('#unlinked')).to_contain_text('Duplicate')
  expect(page.locator('#map')).not_to_contain_text('Bath sensor')
  page.click('#viewCompact')
  expect(page.locator('#groups')).not_to_contain_text('Bath sensor')
  expect(page.locator('#unlinked')).to_contain_text('Duplicate')
  page.evaluate("localStorage.removeItem('td-network-view')")
  extra.clear()
  large=True
  labels=['Leader','Downstairs router','Upstairs router']
  groups=[
   ['Front door','Motion hall','Temp-Hall','Back door','Leak utility room','Kitchen window'],
   ['Temp-Living room','Motion kitchen','Living room window','Garden door','Temp-Dining room','Leak kitchen','Sofa button','Temp-Sunroom'],
   ['Temp-Guest room','Bedroom window','Temp-Bedroom','Motion landing','Temp-Office','Attic window']]
  sample['edges']=[dict(a=17,b=21,q=3),dict(a=17,b=29,q=3)]
  for i,r in enumerate(sample['routers']):
   r.update(alias=labels[i],name=labels[i],children=[],via=None,state='online',role='Leader' if not i else 'Router')
   if i:r.update(direct=True,cost=1,rssi=-56-i*4,neighborAge=1,**{'in':3,'out':3})
   for j,name in enumerate(groups[i],1):
    number=len(extra)+1
    key=f'{number:032x}'
    q=2 if number in (4,13,16,19) else 3
    r['children'].append(dict(rloc=f'0x{r["id"]*1024+j:04x}',key=key,quality=q,neighborAge=12,rssi=-64 if q==3 else -78,full=False))
    model='Climate sensor' if name.startswith('Temp') else 'Motion sensor' if name.startswith('Motion') else 'Water leak sensor' if name.startswith('Leak') else 'Wireless button' if name.endswith('button') else 'Contact sensor'
    metrics={'battery':91-number%7*3}
    if name.startswith('Temp'):metrics.update(temperature=round(19+(number%7)*0.45,1),humidity=48+number%17)
    extra.append(dict(name=name,key=key,id=str(number),ref=key,model=model,metrics=metrics,online=True))
  sample['time']=time.time()*1000
  sample['complete']=True
  page.set_viewport_size(dict(width=1366,height=768))
  page.reload()
  expect(page.locator('#map .equipment')).to_have_count(23)
  expect(page.locator('#viewMap')).to_have_attribute('aria-pressed','true')
  expect(page.locator('#suggestCompact')).to_be_visible()
  page.click('#suggestCompact')
  expect(page.locator('#viewCompact')).to_have_attribute('aria-pressed','true')
  expect(page.locator('#viewMap')).to_have_text('Network map')
  expect(page.locator('#mapBox')).to_be_hidden()
  expect(page.locator('.routerGroup')).to_have_count(3)
  expect(page.locator('.unit')).to_have_count(20)
  expect(page.locator('#summary')).to_contain_text('3 routers · 20 devices')
  expect(page.locator('.qty')).to_have_text(['6','8','6'])
  expect(page.locator('#unlinked')).to_be_empty()
  page.evaluate("window.scrollTo(0,0)")
  assert page.locator('#groups').evaluate('(g)=>g.getBoundingClientRect().bottom<=innerHeight')
  if os.environ.get('THREADDOCK_SCREENSHOTS'):
   page.screenshot(path=root/'docs/images/compact.png',animations='disabled',full_page=True)
  page.locator('.routerTop').nth(1).click()
  expect(page.locator('#cardBody')).to_contain_text('Temp-Living room')
  expect(page.locator('#cardBody')).to_contain_text('Rename')
  page.click('#closeCard')
  for name,expected in [('Front door','Leader'),('Sofa button','Downstairs router'),('Temp-Guest room','Upstairs router')]:
   page.locator('#groups').get_by_text(name,exact=True).click()
   expect(page.locator('#cardBody')).to_contain_text(expected)
   expect(page.locator('#cardBody')).to_contain_text('Battery')
   page.click('#closeCard')
  go('settings')
  expect(page.locator('#viewSwitch')).to_be_hidden()
  go('network')
  page.reload()
  expect(page.locator('.unit')).to_have_count(20)
  page.set_viewport_size(dict(width=390,height=844))
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.click('#viewMap')
  expect(page.locator('#map .equipment')).to_have_count(23)
  expect(page.locator('#map>svg path')).to_have_count(22)
  expect(page.locator('#suggestCompact')).to_be_hidden()
  page.reload()
  expect(page.locator('#map .equipment')).to_have_count(23)
  page.click('#viewCompact')
  extra[-1]['online']=False
  extra[-2]['name']='Long name'*7
  sample['routers'][1]['children'][0]['quality']=0
  sample['routers'][1]['children'][1]['quality']=1
  sample['routers'][2]['children'][0]['neighborAge']=90
  sample['routers'][1]['children'].append(sample['routers'][0]['children'].pop(0))
  sample['routers'][1]['children'][-1]['rloc']='0x540f'
  page.click('#scanMesh')
  tick()
  expect(page.locator('.qty')).to_have_text(['5','9','6'])
  expect(page.locator('.routerGroup').nth(1)).to_contain_text('Front door')
  expect(page.locator('.signal0').first).to_be_visible()
  expect(page.locator('.signal1')).to_have_count(1)
  expect(page.locator('#unlinked')).to_contain_text('Attic window')
  expect(page.locator('#unlinked')).to_contain_text('Temp-Guest room')
  expect(page.locator('#groups')).not_to_contain_text('Temp-Guest room')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.click('#viewMap')
  expect(page.locator('#map')).not_to_contain_text('Temp-Guest room')
  expect(page.locator('#unlinked')).to_contain_text('Temp-Guest room')
  print('Passed compact and map views, 3 routers and 20 devices, persistence, route changes and stale reports')
  assert not errors,errors
  browser.close()
if __name__=='__main__':
 with serve(controller,'127.0.0.1',5580) as server, ThreadingHTTPServer(('127.0.0.1',8586),Radio) as radio:
  for service in (server,radio):threading.Thread(target=service.serve_forever,daemon=True).start()
  tmp=tempfile.TemporaryDirectory()
  fixtures=json.loads(subprocess.check_output(['node','tests/mesh.mjs','--fixture'],cwd=root))
  known={r['key']:dict(id=r['id'],alias='',local=r['local'],suffix=r['suffix'],seen=0) for r in fixtures['routers']}
  (Path(tmp.name)/'routers.json').write_text(json.dumps(dict(instance=str(uuid.uuid4()),devices=known)))
  proc=subprocess.Popen(['node','web/server.mjs'],cwd=root,env=dict(os.environ, THREADDOCK_TEST="loopback",THREADDOCK_DASHBOARD=tmp.name,LAN_IP='127.0.0.1',BACKBONE_IF='br0',SERVER_NAME='Workshop NAS'))
  try:
   time.sleep(.8)
   assert proc.poll() is None
   post('rename-router',403,origin='http://untrusted.invalid',key=list(known)[0],name='Blocked')
   post('rename-router',400,key='invalid',name='Blocked')
   post('create',403,origin='http://untrusted.invalid',name='Blocked')
   post('firmware',403,origin='http://untrusted.invalid',antenna='external',confirm=True)
   if (root/'firmware/router-base.bin').exists():
    post('firmware',400,antenna='external',confirm=True)
    post('firmware',400,antenna='external',confirm=False)
   else:post('firmware',503,antenna='external',confirm=True)
   post('join',400,dataset='invalid')
   post('join',dataset=dataset)
   assert network=='Home'
   state='disabled'
   post('create',400,name='Blocked')
   post('resume')
   network='';state='disabled'
   post('create',name='Workshop')
   post('sync')
   post('sync',400)
   post('pair',400,mode='ble',code='34970112332')
   assert not commands and network=='Workshop' and creds
   frontend()
   assert commands==[True]
   ble=True
   post('pair',mode='ble',code='34970112332')
   assert commands==[True,False]
   print('Passed network safeguards, simulated setup, map, router wizard, path test, QR, manual pairing, BLE gating, phone handoff, node detection, reconnect, desktop and mobile layouts')
  finally:
   proc.terminate();proc.wait(timeout=5)
   radio.shutdown();server.shutdown();tmp.cleanup()
