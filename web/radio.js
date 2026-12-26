const get=id=>document.getElementById(id)
const panel=get('instructions')
const heading='Connect your first radio'
document.title='ThreadDock · '+heading
get('radioHeading').textContent=heading
get('radioIntro').textContent='The first board stays on your server. You need one radio, an external 2.4 GHz antenna and a USB data cable. No phone or pairing code needed.'
get('prevStep').textContent='Back'
get('goSetup').textContent='Back to ThreadDock →'
let port='',mode,step=0
function node(tag,text,parent=panel){
 const e=document.createElement(tag);e.textContent=text;parent.append(e);return e
}
function list(...items){
 const ol=node('ol','')
 for(const item of items)node('li',item,ol)
}
function serialInput(){
 const label=node('label','Port or one line of terminal output')
 const field=node('input','',label)
 field.id='port';field.placeholder='ttyACM0';field.value=port
 field.autocomplete='off';field.spellcheck=false;field.maxLength=512
 const feedback=node('small','')
 feedback.setAttribute('role','status')
 const result=node('code','')
 result.id='mapping'
 const copy=node('button','Copy USB setting')
 const buttonLabel=copy.textContent
 const instructions=node('small','In Unraid, open Docker → ThreadDock → Edit. Replace the entire USB Thread radio value with the result above. Keep your appdata paths. Select Apply and reopen the WebUI.')
 function parse(){
  port=field.value
  const raw=port.trim(),match=raw.match(/^(?:(?:\/dev\/)?|[^\r\n]*\s+->\s+(?:\.\.\/\.\.\/|\/dev\/))(tty(?:ACM|USB)\d{1,4})$/)
  const invalid=!!raw&&!match
  result.hidden=invalid
  instructions.hidden=copy.hidden=!match
  feedback.className=invalid?'error':''
  feedback.textContent=match?'Value for USB Thread radio':invalid?'Enter one port, for example ttyACM1.':'Example only. Use your own port.'
  result.textContent=invalid?'':'/dev/'+(match?.[1]||'ttyACM0')+':/dev/ttyUSB0'
  copy.textContent=buttonLabel
 }
 field.oninput=parse
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(result.textContent);copy.textContent='Copied'}
  catch{feedback.textContent='Copy the value manually.'}
 }
 parse()
}
function render(){
 panel.replaceChildren()
 get('stage').textContent='Step '+(step+1)+' of 4'
 get('radioProgress').value=step+1
 get('prevStep').disabled=step===0
 get('nextStep').textContent=step===3?'Check radio →':'Next →'
 if(step===0){
  node('h2','Fit the external antenna')
  list('Disconnect the new XIAO ESP32-C6 from power. Leave a working installation connected.',
   'Connect the antenna to its cable. Align the tiny plug over the socket and press straight down gently. Keep the antenna outside the metal case.',
   'Use USB RCP for the first radio. Mesh Extender is for a second board on a charger.')
  node('button','Already flashed? Find your USB port').onclick=()=>move(2)
 }else if(step===1){
  node('h2','Flash the board on your computer')
  node('p','Only for XIAO ESP32-C6 with an external antenna. Flashing replaces the firmware on the selected board. Skip if USB RCP is already installed.')
  const download=node('a','Download USB RCP · External antenna (.bin)')
  download.href='/radio/usb-rcp.bin';download.download='ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin'
  list('Download the file above. Connect the new radio to your PC or Mac using a USB data cable.',
   'Open ESPHome Web in Chrome or Edge. Choose Connect and select the Espressif USB serial port.',
   'Choose Install, select the downloaded .bin and wait for completion. Skip the generic first-use firmware.')
  const flash=node('a','ESPHome Web ↗')
  flash.href='https://web.esphome.io/';flash.target='_blank';flash.rel='noopener noreferrer'
  node('small','No port? Check the data cable. On a new board hold BOOT while connecting USB and release it afterwards.')
 }else if(step===2){
  node('h2','Find the USB port on Unraid')
  node('p','In the Unraid host terminal, run this command before and after plugging the new board into the server. Keep other radios connected.')
  node('code','ls -l /dev/serial/by-id/')
  node('p','Find the new line. If it ends in ../../ttyACM1, enter ttyACM1. The container always uses /dev/ttyUSB0.')
  serialInput()
  node('p','No new line? Check the data cable, try another port and check that no VM or other container uses this radio.')
 }else{
  node('h2','Check the radio and network')
  list('After applying the USB setting, open the WebUI. If prompted, use the Unraid container console to read the one-time setup code with cat /dashboard/setup-code. Keep it private.',
   'Go to Settings → Advanced → Getting started. Wait for the USB radio to respond. Confirm the antenna yourself. The software cannot detect its cable.',
   'Check the host. Create a new network only for a fresh installation. Join an existing one with its private dataset, or leave a connected network in place.',
   'Once connected, open Network. Use Add device for your first sensor.')
  const msg=node('p','');msg.id='checkResult';msg.setAttribute('role','status')
 }
}
function move(i){
 step=i;render()
 const h=panel.querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true});window.scrollTo(0,0)
}
async function check(){
 try{
  const json=await (await fetch('/health',{cache:'no-store',signal:AbortSignal.timeout(4500)})).json()
  mode=json.mode==='radio-setup'?'guide':json.ready?'ready':'starting'
 }catch{mode='unknown'}
 get('goSetup').hidden=mode==='guide'
 const notice=get('radioMode')
 notice.hidden=!['guide','ready'].includes(mode)
 notice.textContent=mode==='guide'?'Setup only. After step 3, apply the USB port in Unraid to start the network.':'Your controller is running. Leave a working radio connected.'
}
get('prevStep').onclick=()=>move(Math.max(0,step-1))
get('nextStep').onclick=async()=>{
 if(step<3)return move(step+1)
 await check()
 const msg=get('checkResult')
 if(!msg)return
 if(mode==='guide')msg.textContent='The USB port is still missing. Return to step 3 and apply the change in Unraid.'
 else if(mode==='unknown')msg.textContent='Server unavailable. After applying settings, wait a moment and retry.'
 else location.assign('/?radio=check#setup')
}
render();check()
