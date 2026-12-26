const get=id=>document.getElementById(id)
const panel=get('instructions')
const heading=tr('Connect your first radio','Je eerste radio aansluiten')
document.title='ThreadDock · '+heading
get('radioHeading').textContent=heading
get('radioIntro').textContent=tr('The first board stays on your server. You need one radio, an external 2.4 GHz antenna and a USB data cable. No phone or pairing code needed.','De eerste radio blijft aan je server. Je hebt één bordje, een externe 2,4GHz-antenne en een USB-datakabel nodig. Hiervoor heb je geen telefoon of koppelcode nodig.')
get('prevStep').textContent=tr('Back','Vorige')
get('goSetup').textContent=tr('Back to ThreadDock →','Terug naar ThreadDock →')
let port='',mode,step=0
function node(tag,text,parent=panel){
 const e=document.createElement(tag);e.textContent=text;parent.append(e);return e
}
function list(...items){
 const ol=node('ol','')
 for(const item of items)node('li',item,ol)
}
function serialInput(){
 const label=node('label',tr('Port or one line of terminal output','Poort of één regel uit de terminal'))
 const field=node('input','',label)
 field.id='port';field.placeholder='ttyACM0';field.value=port
 field.autocomplete='off';field.spellcheck=false;field.maxLength=512
 const feedback=node('small','')
 feedback.setAttribute('role','status')
 const result=node('code','')
 result.id='mapping'
 const copy=node('button',tr('Copy USB setting','USB-instelling kopiëren'))
 const buttonLabel=copy.textContent
 const instructions=node('small',tr('In Unraid, open Docker → ThreadDock → Edit. Replace the entire USB Thread radio value with the result above. Keep your appdata paths. Select Apply and reopen the WebUI.','Open in Unraid Docker → ThreadDock → Bewerken (Edit). Vervang de hele waarde van USB Thread radio door de uitkomst hierboven. Laat de appdata-paden staan. Klik op Toepassen (Apply) en open de WebUI opnieuw.'))
 function parse(){
  port=field.value
  const raw=port.trim(),match=raw.match(/^(?:(?:\/dev\/)?|[^\r\n]*\s+->\s+(?:\.\.\/\.\.\/|\/dev\/))(tty(?:ACM|USB)\d{1,4})$/)
  const invalid=!!raw&&!match
  result.hidden=invalid
  instructions.hidden=copy.hidden=!match
  feedback.className=invalid?'error':''
  feedback.textContent=match?tr('Value for USB Thread radio','Waarde voor USB Thread radio'):invalid?tr('Enter one port, for example ttyACM1.','Vul één poort in, bijvoorbeeld ttyACM1.'):tr('Example only. Use your own port.','Voorbeeld. Vul je eigen poort in.')
  result.textContent=invalid?'':'/dev/'+(match?.[1]||'ttyACM0')+':/dev/ttyUSB0'
  copy.textContent=buttonLabel
 }
 field.oninput=parse
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(result.textContent);copy.textContent=tr('Copied','Gekopieerd')}
  catch{feedback.textContent=tr('Copy the value manually.','Kopieer de waarde handmatig.')}
 }
 parse()
}
function render(){
 panel.replaceChildren()
 get('stage').textContent=tr('Step ','Stap ')+(step+1)+tr(' of 4',' van 4')
 get('radioProgress').value=step+1
 get('prevStep').disabled=step===0
 get('nextStep').textContent=step===3?tr('Check radio →','Radio controleren →'):tr('Next →','Volgende →')
 if(step===0){
  node('h2',tr('Fit the external antenna','Sluit de externe antenne aan'))
  list(tr('Disconnect the new XIAO ESP32-C6 from power. Leave a working installation connected.','Haal de voeding van het nieuwe XIAO ESP32-C6-bordje. Laat een werkende installatie aangesloten.'),
   tr('Connect the antenna to its cable. Align the tiny plug over the socket and press straight down gently. Keep the antenna outside the metal case.','Verbind de antenne met de kabel. Leg het kleine stekkertje recht boven de antenneaansluiting en druk het voorzichtig recht omlaag. Houd de antenne buiten de metalen kast.'),
   tr('Use USB RCP for the first radio. Mesh Extender is for a second board on a charger.','Gebruik USB RCP voor de eerste radio. Mesh Extender is voor een tweede bordje op een oplader.'))
  node('button',tr('Already flashed? Find your USB port','Al geflasht? Ga naar de USB-poort')).onclick=()=>move(2)
 }else if(step===1){
  node('h2',tr('Flash the board on your computer','Zet de firmware op het bordje via je computer'))
  node('p',tr('Only for XIAO ESP32-C6 with an external antenna. Flashing replaces the firmware on the selected board. Skip if USB RCP is already installed.','Alleen voor de XIAO ESP32-C6 met externe antenne. Flashen vervangt de firmware op het gekozen bordje. Sla dit over als USB RCP er al op staat.'))
  const download=node('a',tr('Download USB RCP · External antenna (.bin)','Download USB RCP · Externe antenne (.bin)'))
  download.href='/radio/usb-rcp.bin';download.download='ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin'
  list(tr('Download the file above. Connect the new radio to your PC or Mac using a USB data cable.','Download het bestand hierboven. Sluit de nieuwe radio met een USB-datakabel aan op je pc of Mac.'),
   tr('Open ESPHome Web in Chrome or Edge. Choose Connect and select the Espressif USB serial port.','Open ESPHome Web in Chrome of Edge. Kies Connect en selecteer de seriële USB-poort van Espressif.'),
   tr('Choose Install, select the downloaded .bin and wait for completion. Skip the generic first-use firmware.','Kies Install, selecteer het gedownloade .bin-bestand en wacht tot het flashen klaar is. Sla de algemene firmware voor eerste gebruik over.'))
  const flash=node('a','ESPHome Web ↗')
  flash.href='https://web.esphome.io/';flash.target='_blank';flash.rel='noopener noreferrer'
  node('small',tr('No port? Check the data cable. On a new board hold BOOT while connecting USB and release it afterwards.','Geen poort? Controleer de datakabel. Houd op een nieuw bordje BOOT ingedrukt tijdens het aansluiten en laat daarna los.'))
 }else if(step===2){
  node('h2',tr('Find the USB port on Unraid','Vind de USB-poort op Unraid'))
  node('p',tr('In the Unraid host terminal, run this command before and after plugging the new board into the server. Keep other radios connected.','Open de terminal van de Unraid-server. Voer dit commando uit vóór en nadat je het nieuwe bordje op de server aansluit. Laat andere radio’s aangesloten.'))
  node('code','ls -l /dev/serial/by-id/')
  node('p',tr('Find the new line. If it ends in ../../ttyACM1, enter ttyACM1. The container always uses /dev/ttyUSB0.','Zoek de nieuwe regel. Eindigt deze op ../../ttyACM1? Vul dan ttyACM1 in. Binnen de container blijft de poort altijd /dev/ttyUSB0.'))
  serialInput()
  node('p',tr('No new line? Check the data cable, try another port and check that no VM or other container uses this radio.','Geen nieuwe regel? Controleer de datakabel, probeer een andere USB-poort en controleer of een VM of andere container deze radio gebruikt.'))
 }else{
  node('h2',tr('Check the radio and network','Controleer de radio en het netwerk'))
  list(tr('After applying the USB setting, open the WebUI. If prompted, use the Unraid container console to read the one-time setup code with cat /dashboard/setup-code. Keep it private.','Open na het toepassen van de USB-instelling de WebUI. Vraagt ThreadDock om een installatiecode? Voer in de containerconsole van Unraid cat /dashboard/setup-code uit. Houd de code privé.'),
   tr('Go to Settings → Advanced → Getting started. Wait for the USB radio to respond. Confirm the antenna yourself. The software cannot detect its cable.','Ga naar Instellingen → Geavanceerd → Aan de slag. Wacht op “De USB-radio reageert.” Controleer en bevestig de antenne zelf. De software kan de kabel niet detecteren.'),
   tr('Check the host. Create a new network only for a fresh installation. Join an existing one with its private dataset, or leave a connected network in place.','Controleer de server. Kies Nieuw netwerk maken voor een eerste netwerk. Kies Bestaand netwerk gebruiken als je de privégegevens van dat netwerk hebt. Laat een verbonden netwerk staan.'),
   tr('Once connected, open Network. Use Add device for your first sensor.','Open na het verbinden Netwerk. Via Apparaat toevoegen kun je nu de eerste sensor koppelen.'))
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
 notice.textContent=mode==='guide'?tr('Setup only. After step 3, apply the USB port in Unraid to start the network.','Alleen de installatiegids is actief. Pas bij stap 3 de USB-poort in Unraid toe om het netwerk te starten.'):tr('Your controller is running. Leave a working radio connected.','Je controller draait. Laat een werkende radio aangesloten.')
}
get('prevStep').onclick=()=>move(Math.max(0,step-1))
get('nextStep').onclick=async()=>{
 if(step<3)return move(step+1)
 await check()
 const msg=get('checkResult')
 if(!msg)return
 if(mode==='guide')msg.textContent=tr('The USB port is still missing. Return to step 3 and apply the change in Unraid.','De USB-poort ontbreekt nog. Ga terug naar stap 3 en pas de wijziging toe in Unraid.')
 else if(mode==='unknown')msg.textContent=tr('Server unavailable. After applying settings, wait a moment and retry.','Server niet bereikbaar. Wacht na het toepassen even en probeer opnieuw.')
 else location.assign('/?radio=check#setup')
}
render();check()
