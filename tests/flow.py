"""Exercise the actual dashboard with isolated loopback doubles. No hardware required."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import io,json,threading,os,subprocess,time,urllib.request,urllib.error
import qrcode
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
  page=browser.new_page(viewport={'width':1366,'height':920})
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_default_timeout(5000)
  def fixture(route):
   response=route.fetch()
   d=response.json()
   d['checks']={k:True for k in d['checks']}
   d['ip']='192.0.2.24'
   d['time']=time.time()*1000
   route.fulfill(json=d)
  page.route('**/api/status',fixture)
  page.goto(url+'/#overview')
  expect(page.locator('#name')).to_have_text('Workshop')
  expect(page.locator('#channel')).to_have_text('15')
  expect(page.locator('#score')).to_contain_text('8 / 8')
  def shot(name):
   page.screenshot(path=root/'docs/images'/f'{name}.png',animations='disabled')
  shot('overview')
  page.locator('header [data-add]').click()
  shot('pairing')
  page.locator('[value=ble]').check()
  expect(page.locator('#modeHint')).to_contain_text('Bluetooth is unavailable')
  expect(page.locator('#pairSubmit')).to_be_disabled()
  page.locator('[value=network]').check()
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
  page.locator('nav [href="#setup"]').click()
  expect(page.locator('#setup')).to_be_visible()
  expect(page.locator('#title')).to_have_text('Getting started')
  expect(page.locator('#progress')).to_have_text('4 of 4 complete')
  shot('setup')
  page.set_viewport_size(dict(width=390,height=844))
  for tab in ['overview','devices','connections','setup','diagnostics','activity']:
   page.goto(url+'/#'+tab)
   page.wait_for_function('document.querySelector("nav a.active").hash===location.hash')
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),tab
  page.locator('header [data-add]').click()
  assert page.locator('dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth')
  page.locator('#pairCode').fill('3497-011-2332')
  page.locator('#pairSubmit').click()
  expect(page.locator('#pairSubmit')).to_have_text('Pair device')
  page.locator('#closeDialog').click()
  assert not errors,errors
  browser.close()
if __name__=='__main__':
 with serve(controller,'127.0.0.1',5580) as server, ThreadingHTTPServer(('127.0.0.1',8586),Radio) as radio:
  for service in (server,radio):threading.Thread(target=service.serve_forever,daemon=True).start()
  proc=subprocess.Popen(['node','web/server.mjs'],cwd=root,env=dict(os.environ,LAN_IP='127.0.0.1',BACKBONE_IF='br0',SERVER_NAME='Workshop NAS'))
  try:
   time.sleep(.8)
   assert proc.poll() is None
   post('create',403,origin='http://untrusted.invalid',name='Blocked')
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
   print('Passed network safeguards, simulated setup, QR, manual pairing, BLE gating, desktop and mobile layouts')
  finally:
   proc.terminate();proc.wait(timeout=5)
   radio.shutdown();server.shutdown()
