"""Exercise enrollment on a disposable loopback installation."""
import os, subprocess, tempfile, time, secrets, json, ssl, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
url='https://127.0.0.1:8585'
with tempfile.TemporaryDirectory() as d:
 env=dict(os.environ,THREADDOCK_DASHBOARD=d,LAN_IP='127.0.0.1',BACKBONE_IF='lo',LAN_CIDR='127.0.0.0/8')
 env.pop('THREADDOCK_TEST',None)
 env.pop('HA_IP',None)
 def start():
  proc=subprocess.Popen(['node','web/server.mjs'],cwd=ROOT,env=env)
  for i in range(75):
   if proc.poll() is not None:raise AssertionError('startup')
   try:
    ctx=ssl.create_default_context(cafile=str(Path(d)/'server.crt'))
    with urllib.request.urlopen(url+'/api/access',context=ctx,timeout=1) as r:
     return proc,json.load(r)
   except (OSError,ValueError):time.sleep(.12)
  proc.terminate();raise AssertionError('timeout')
 proc,info=start()
 try:
  assert info['setup'] and not info['allowed']
  password=secrets.token_urlsafe(24)
  with sync_playwright() as pw:
   browser=pw.chromium.launch()
   ctx=browser.new_context(ignore_https_errors=True,locale='nl-NL')
   page=ctx.new_page()
   assert ctx.request.get(url+'/api/status').status==401
   assert ctx.request.get(url+'/api/routers').status==401
   page.goto(url)
   expect(page.locator('#setupCode')).to_be_visible()
   expect(page.locator('#welcome')).to_have_text('Create your password')
   expect(page.locator('#enter')).to_have_text('Set password')
   page.fill('#setupCode',(Path(d)/'setup-code').read_text())
   page.fill('#pass',password)
   page.click('#enter')
   expect(page.locator('#title')).to_be_visible()
   assert not (Path(d)/'setup-code').exists()
   assert ctx.request.get(url+'/api/routers').status==200
   assert ctx.request.post(url+'/api/action',data={'action':'sync'}).status==403
   other=browser.new_context(ignore_https_errors=True)
   assert other.request.get(url+'/api/routers').status==401
   page.on('dialog',lambda dialog:dialog.accept())
   page.click('nav a[href="#settings"]')
   page.click('a[href="#access"]')
   page.click('#toggleLogin')
   expect(page.locator('#toggleLogin')).to_have_text('Require sign-in')
   assert other.request.get(url+'/api/routers').status==200
   page.click('#toggleLogin')
   expect(page.locator('#toggleLogin')).to_have_text('Disable sign-in')
   assert other.request.get(url+'/api/routers').status==401
   page.click('#signOut')
   expect(page.locator('#pass')).to_be_visible()
   assert ctx.request.get(url+'/api/routers').status==401
   assert ctx.request.post(url+'/api/display-names',headers={'X-ThreadDock':'inventory'},data={'sync':2}).status==403
   proc.terminate();proc.wait(timeout=10)
   env['HA_IP']='127.0.0.1'
   proc,info=start()
   assert not info['setup'] and not info['allowed']
   headers={'X-ThreadDock':'inventory'}
   msg={'instance':json.loads((Path(d)/'routers.json').read_text())['instance'],'sync':2,'items':[]}
   assert ctx.request.post(url+'/api/display-names',headers={**headers,'Origin':url},data=msg).status==403
   assert ctx.request.post(url+'/api/display-names',headers=headers,data={**msg,'instance':'wrong'}).status==400
   assert ctx.request.post(url+'/api/display-names',headers=headers,data=msg).json()=={'updates':[]}
   page.goto(url)
   page.fill('#pass',password)
   page.click('#enter')
   expect(page.locator('#title')).to_be_visible()
   browser.close()
  print('Passed TLS, enrollment, sessions, origin checks, open mode, revocation and restart')
 finally:
  proc.terminate();proc.wait(timeout=10)
