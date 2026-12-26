"""Exercise the standalone guide, then switch to the dashboard with the same certificate."""
from pathlib import Path
import tempfile, hashlib, subprocess, os, time
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
url='https://127.0.0.1:8585'
def start(entry):
 proc=subprocess.Popen(['node','web/'+entry],env=env,cwd=root)
 try:
  for _ in range(90):
   assert proc.poll() is None
   try:
    if ctx.request.get(url+'/health',timeout=800).status in (200,503):return proc
   except Exception:time.sleep(.12)
  raise AssertionError('startup')
 except BaseException:
  proc.terminate();proc.wait(timeout=10);raise

with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 env=dict(os.environ,THREADDOCK_DASHBOARD=d,LAN_IP='127.0.0.1',LAN_CIDR='127.0.0.0/8',BACKBONE_IF='lo')
 env.pop('THREADDOCK_TEST',None)
 browser=pw.chromium.launch()
 ctx=browser.new_context(ignore_https_errors=True,locale='nl-NL',viewport={'width':390,'height':844})
 page=ctx.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(5000)
 proc=start('radio-only.mjs')
 try:
  assert ctx.request.get(url+'/health').json()=={'ready':False,'mode':'radio-setup'}
  for path in ['/api/status','/api/routers','/api/access','/api/mesh','/server.key','/dashboard/setup-code','/firmware/router-base.bin']:
   assert ctx.request.get(url+path).status==404
  assert ctx.request.post(url+'/api/action',data={'action':'sync'}).status==404
  assert not (Path(d)/'setup-code').exists()
  cert=(Path(d)/'server.crt').read_bytes()
  page.goto(url)
  expect(page.locator('h1')).to_have_text('Connect your first radio')
  expect(page.locator('#radioMode')).to_contain_text('Setup only')
  expect(page.locator('#goSetup')).to_be_hidden()
  def check():
   assert page.locator('a[href*="github"]').count()==0
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  check()
  page.click('#nextStep')
  check()
  with page.expect_download() as save:
   page.get_by_text('Download USB RCP',exact=False).click()
  dl=save.value
  assert dl.suggested_filename=='ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin'
  assert hashlib.sha256(dl.path().read_bytes()).hexdigest()=='8343fd02404c2a508eb7802d2390e42cb69898626b5cdc0b85a1e6e12aaa20f5'
  page.click('#nextStep')
  for raw in ['/dev/null','/dev/ttyACM0:/dev/ttyUSB0','ttyACM2;whoami','abc']:
   page.fill('#port',raw)
   expect(page.locator('#mapping')).to_be_hidden()
  for raw in ['ttyACM1','/dev/ttyACM1','lrwxrwxrwx 1 root root Espressif -> ../../ttyACM1']:
   page.fill('#port',raw)
   expect(page.locator('#mapping')).to_have_text('/dev/ttyACM1:/dev/ttyUSB0')
  check()
  page.click('#nextStep')
  page.click('#nextStep')
  expect(page.locator('#checkResult')).to_contain_text('still missing')
  check()
  page.click('#prevStep')
  expect(page.locator('#mapping')).to_have_text('/dev/ttyACM1:/dev/ttyUSB0')
  page.set_viewport_size({'width':1280,'height':880})
  page.evaluate("localStorage.setItem('td-language','nl')")
  page.reload()
  expect(page.locator('#lang')).to_have_count(0)
  expect(page.locator('h1')).to_have_text('Connect your first radio')
  page.get_by_text('Already flashed?',exact=False).click()
  page.fill('#port','ttyUSB12')
  expect(page.locator('#mapping')).to_have_text('/dev/ttyUSB12:/dev/ttyUSB0')
  check()
  if os.environ.get('THREADDOCK_RADIO_SCREENSHOT'):page.screenshot(path=root/'docs/images/first-radio.png',full_page=True)
  page.click('#nextStep')
 finally:
  proc.terminate();proc.wait(timeout=10)
 proc=start('server.mjs')
 try:
  assert (Path(d)/'server.crt').read_bytes()==cert
  page.click('#nextStep')
  expect(page.locator('#setupCode')).to_be_visible()
  assert ctx.request.get(url+'/api/status').status==401
  page.locator('a[href="/radio"]').click()
  expect(page.locator('h1')).to_have_text('Connect your first radio')
  assert not errors,errors
 finally:
  proc.terminate();proc.wait(timeout=10)
  browser.close()
print('Passed radio guide, firmware, USB conversion, authentication boundary and transition')
