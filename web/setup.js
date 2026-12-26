let setupStatus, working=false, verified=false, reading=false
const byId=id=>document.getElementById(id)
const pair=byId('pairDialog'), fields=byId('pairFields'), codeBox=byId('pairCode')
const connected=t=>['leader','router','child'].includes(t?.state)
let routeName='menu', watch, statusAvailable=false
const say=(id,message,error=false)=>{
 const node=byId(id)
 node.textContent=message
 node.hidden=!message
 node.classList.toggle('problem',error)
}
const action=async body=>{
 const response=await fetch('/api/action',{
  method:'POST',headers:{'Content-Type':'application/json','X-ThreadDock':'1'},body:JSON.stringify(body)
 }).catch(()=>{throw Error(tr('Connection interrupted. Check the current status before retrying.',"Verbinding onderbroken. Controleer de status voordat je het opnieuw probeert."))})
 const result=await response.json()
 if(!response.ok)throw Error(result.message)
 return result.message
}
const repairs={
 'USB radio':tr('Map the flashed USB RCP to /dev/ttyUSB0 and check the cable.',"Koppel de USB-radio aan /dev/ttyUSB0 en controleer de kabel."),
 'TUN interface':tr('Map /dev/net/tun in the Unraid template.',"Koppel /dev/net/tun in het Unraid-sjabloon."),
 'LAN interface':tr('Use the interface owning the reserved server address.',"Gebruik de interface met het gereserveerde serveradres."),
 'IPv6 on LAN':tr('Check the selected interface and the IPv6 settings mount.',"Controleer de netwerkinterface en de IPv6-koppeling."),
 'IPv6 forwarding':tr('Enable IPv6 forwarding on the host.',"Zet IPv6-forwarding aan op de server."),
 'IPv4 forwarding':tr('Enable IPv4 forwarding on the host.',"Zet IPv4-forwarding aan op de server."),
 'Router advertisements':tr('Check accept_ra on the selected interface.',"Controleer accept_ra op de gekozen interface."),
 'IPv6 route prefix':tr('Check accept_ra_rt_info_max_plen on the selected interface.',"Controleer accept_ra_rt_info_max_plen op de gekozen interface.")
}
byId('antennaConfirmed').onchange=()=>{
 try{localStorage.setItem('antenna:'+setupStatus.ip,byId('antennaConfirmed').checked?'yes':'no')}catch{}
 if(setupStatus)updateSetup(setupStatus)
}
function updateSetup(d){
 const first=!setupStatus
 setupStatus=d
 statusAvailable=true
 if(first){
  try{byId('antennaConfirmed').checked=localStorage.getItem('antenna:'+d.ip)==='yes'}catch{}
  try{byId('haDone').checked=localStorage.getItem('verified:'+d.ip)==='yes'}catch{}
  if(!location.hash&&d.thread?.configured===false&&!d.matter?.nodes.length)location.hash='setup'
 }
 const t=d.thread,m=d.matter
 const radio=!!t&&d.checks['USB radio'],host=Object.values(d.checks).every(Boolean)
 const network=connected(t)&&m?.credentials
 const checked=byId('antennaConfirmed').checked
 byId('repairs').replaceChildren(...Object.entries(d.checks).filter(([,ok])=>!ok).map(([key])=>{
  const li=document.createElement('li')
  li.textContent=repairs[key]||tr('Review ',"Controleer ")+key;return li
 }))
 const items=[radio&&checked,host,!!network,!!m?.nodes.length,byId('haDone').checked]
 const count=items.slice(0,4).filter(Boolean).length
 byId('progress').textContent=count+tr(' of 4 complete'," van 4 voltooid")
 byId('steps').value=count
 document.querySelectorAll('#setup .step').forEach((row,i)=>{
  row.firstElementChild.textContent=items[i]?'✓':i+1
  row.classList.toggle('done',items[i])
 })
 byId('next').hidden=!!network&&host&&radio
 byId('nextText').textContent=[radio?tr('Confirm your antenna',"Antenne controleren"):tr('Connect your radio',"Radio aansluiten"),tr('Review host settings',"Serverinstellingen controleren"),tr('Finish Thread setup',"Thread instellen"),tr('Ready for your first device',"Klaar voor je eerste apparaat")][items.slice(0,4).indexOf(false)]||''
 say('radioTip',radio?tr('OpenThread is responding through the USB radio.',"De USB-radio reageert."):tr('Connect the flashed USB radio and check its device mapping. Use a data cable.',"Sluit de geflashte USB-radio aan en controleer het apparaatpad."))
 say('hostTip',host?tr('All host checks passed on ',"Alle controles geslaagd op ")+d.nic+'.':tr('Review the failed checks before setting up Thread.',"Bekijk de mislukte controles voordat je Thread instelt."))
 const empty=t?.state==='disabled'&&t.configured===false&&!m?.credentials
 const canStart=t?.state==='disabled'&&t.configured===true
 byId('networkForm').hidden=!(radio&&checked&&host&&empty&&m)
 byId('resume').hidden=!(radio&&host&&canStart&&m)
 byId('sync').hidden=!(connected(t)&&m&&!m.credentials)
 say('networkTip',!t||!m?tr('Waiting for OpenThread and Matter.',"Wachten op OpenThread en Matter."):network?
  t.name+tr(' is connected. Matter has Thread credentials.'," is verbonden. Matter heeft de Thread-gegevens."):connected(t)?
  tr('Share the active network with this Matter server to commission new Thread devices.',"Deel het actieve netwerk met deze Matter-server om apparaten toe te voegen."):canStart?
  tr('A saved network is available. You can enable it without replacing it.',"Je kunt het opgeslagen netwerk weer inschakelen."):empty?
  tr('Choose one network. To extend an existing Thread network, use its active dataset.',"Kies één netwerk. Om een bestaand netwerk uit te breiden heb je de actieve dataset nodig."):t.state==='detached'?
  tr('Waiting for the radio to attach. Check coverage and the existing network.',"Wachten op de radio. Controleer het bereik en het bestaande netwerk."):
  tr('Check the saved configuration. ThreadDock will not replace an existing network.',"Controleer de opgeslagen configuratie. Het bestaande netwerk blijft behouden."))
 say('pairTip',m?.nodes.length?m.nodes.length+tr(' paired. Open Devices to check availability.'," gekoppeld. Controleer de status onder Apparaten."):
  tr('Use the Home Assistant app for first setup or share an existing Matter device.',"Gebruik de Home Assistant-app of deel een bestaand Matter-apparaat."))
 if(pair.open)pairOptions()
}
byId('haDone').onchange=()=>{
 try{localStorage.setItem('verified:'+setupStatus.ip,byId('haDone').checked?'yes':'no')}catch{}
 if(setupStatus)updateSetup(setupStatus)
}
byId('netMode').onchange=()=>{
 const join=byId('netMode').value==='join'
 byId('netSubmit').disabled=false
 byId('newName').hidden=join
 byId('joinData').hidden=!join
 byId('dataset').value=''
 byId('netSubmit').textContent=join?tr('Join network',"Netwerk gebruiken"):tr('Create network',"Netwerk maken")
}
async function configureNetwork(kind){
 if(!['create','join','sync','resume'].includes(kind))return
 if(working)return
 working=true
 const body={action:kind}
 if(kind==='join')body.dataset=byId('dataset').value
 if(kind==='create')body.name=byId('networkName').value
 byId('dataset').value=''
 const buttons=['netSubmit','resume','sync'].map(byId)
 buttons.forEach(b=>b.disabled=true)
 say('networkResult',tr('Waiting for the border router…',"Wachten op de borderrouter…"))
 try{say('networkResult',await action(body))}
 catch(e){say('networkResult',e.message,true)}
 finally{buttons.forEach(b=>b.disabled=false);working=false;await refresh();pairOptions()}
}
byId('networkForm').onsubmit=e=>{e.preventDefault();configureNetwork(byId('netMode').value)}
byId('resume').onclick=()=>configureNetwork('resume')
byId('sync').onclick=()=>configureNetwork('sync')

function phoneStatus(){
 const t=setupStatus?.thread, nodes=setupStatus?.matter?.nodes
 const ready=statusAvailable&&connected(t)&&Array.isArray(nodes)&&setupStatus.matter.credentials
 const checked=byId('haDone').checked
 say('pairChecks',!statusAvailable?tr('Waiting for server status.',"Wachten op de serverstatus."):!connected(t)?tr('Connect Thread in Getting started.',"Verbind Thread via Aan de slag."):
  !Array.isArray(nodes)?tr('Check the Matter service in Diagnostics.',"Controleer Matter onder Onderhoud."):!setupStatus.matter.credentials?
  tr('Sync Thread credentials with Matter in Getting started.',"Synchroniseer de Thread-gegevens met Matter via Aan de slag."):
  tr('Thread and Matter are ready. ',"Thread en Matter zijn gereed. ")+(checked?tr('You marked Home Assistant as connected.',"Je hebt de koppeling met Home Assistant bevestigd."):tr('Check that Home Assistant uses this Matter server under Connections.',"Controleer of Home Assistant deze Matter-server gebruikt.")))
 const discovered=byId('discovered')
 discovered.hidden=true
 discovered.replaceChildren()
 byId('phoneSteps').hidden=!ready
 byId('fixSetup').hidden=ready
 say('phoneNetwork',ready?[t.name||'Thread',t.channel&&tr('Channel ',"Kanaal ")+t.channel].filter(Boolean).join(' · '):
  !statusAvailable?tr('Waiting for ThreadDock…',"Wachten op ThreadDock…"):!connected(t)?tr('Connect your Thread network first.',"Verbind eerst je Thread-netwerk."):tr('Waiting for the Matter server…',"Wachten op de Matter-server…"))
 const result=byId('watchText')
 result.parentElement.classList.remove('found')
 byId('showDevices').hidden=true
 if(!ready){
  say('watchText',tr('Waiting for a live device list. If you already scanned, check Devices before trying again.',"Wachten op de actuele lijst. Heb je al gescand? Kijk dan eerst onder Apparaten."))
  return
 }
 const network=JSON.stringify([t.name,t.channel])
 if(!watch||watch.network!==network)watch={network,ids:new Set(nodes.map(n=>n.id)),start:Date.now()}
 const added=nodes.filter(n=>!watch.ids.has(n.id))
 if(added.length){
  discovered.hidden=false
  for(const node of added){
   const line=document.createElement('p')
   line.textContent=[node.name,node.vendor,node.model,'Node '+node.id,node.online?'Online':'Offline'].filter(Boolean).join(' · ')
   discovered.append(line)
  }
  const note=document.createElement('small')
  note.textContent=tr('Confirm the identity in Home Assistant and operate the device. A new node alone does not confirm the QR scan. If it is listed, do not pair again.',"Controleer of dit jouw apparaat is en test het in Home Assistant. Koppel het niet opnieuw als het daar al staat.")
  discovered.append(note)
  const first=added[0]
  const label=added.length===1?first.name+' · Node '+first.id+' · '+(first.online?'Online':'Offline'):added.length+tr(' new Matter devices'," nieuwe Matter-apparaten")
  say('watchText',tr('New on this controller — ',"Nieuw op deze controller — ")+label+tr('. Check that this is your device.',". Controleer of dit jouw apparaat is."))
  result.parentElement.classList.add('found')
  byId('showDevices').hidden=false
 }else say('watchText',Date.now()-watch.start>300000?
   tr('Still checking. If setup finished, verify the Matter server in Connections and check Devices before retrying.',"Nog geen bevestiging. Controleer de Matter-server en kijk onder Apparaten voordat je opnieuw begint."):
   tr('Watching for new Matter devices. Leave this guide open and return after setup. Updates can take 30 seconds.',"Wachten op nieuwe Matter-apparaten. Laat dit venster open. Het bijwerken kan 30 seconden duren."))
}
function statusLost(){
 statusAvailable=false
 if(pair.open)pairOptions()
}
function platform(ios){
 byId('ios').setAttribute('aria-pressed',String(ios))
 byId('android').setAttribute('aria-pressed',String(!ios))
 say('syncTip',ios?tr('Sign in as an administrator. Under Settings → Connectivity → Thread, choose Send credentials to phone on the preferred network.',"Log in als beheerder. Ga naar Instellingen → Connectiviteit → Thread en stuur de inloggegevens van het voorkeursnetwerk naar de telefoon."):
  tr('Open Settings → Companion app → Troubleshooting → Sync Thread credentials. Confirm the network on your phone.',"Open Instellingen → Companion-app → Probleemoplossing → Thread-inloggegevens synchroniseren. Bevestig het netwerk op je telefoon."))
}
byId('android').onclick=()=>platform(false)
byId('ios').onclick=()=>platform(true)
function pairingBlock(){
 if(!statusAvailable||!['network','ble'].includes(routeName))return tr('Waiting for ThreadDock.',"Wachten op ThreadDock.")

 const m=setupStatus?.matter
 if(!m)return tr('Waiting for Matter. Check Diagnostics if this persists.',"Wachten op Matter. Controleer bij problemen de diagnose onder Onderhoud.")
 if(routeName==='network')return ''
 if(!m.bluetooth)return tr('Bluetooth is unavailable on this server. Go back to use the Home Assistant app with your phone’s Bluetooth.',"Geen Bluetooth op de server. Ga terug en gebruik de Home Assistant-app op je telefoon.")
 if(!connected(setupStatus.thread)||!m.credentials)return tr('Finish Thread setup and sync credentials in Getting started.',"Rond de installatie en synchronisatie af via Aan de slag.")
 return ''
}
function pairOptions(){
 byId('pairBack').disabled=working||reading
 if(routeName==='phone'){phoneStatus();updateGuide();return}
 if(routeName==='menu')return
 const block=pairingBlock()
 byId('codeArea').hidden=!!block
 byId('pairSubmit').disabled=!!block||working||reading||!codeBox.value.trim()
 byId('pairSubmit').textContent=verified?tr('Pair device',"Apparaat koppelen"):tr('Check code',"Code controleren")
 say('modeHint',block||(routeName==='ble'?tr('Put the device in pairing mode near the server.',"Zet het apparaat dicht bij de server in koppelmodus."):tr('For a paired device, enable sharing in its current controller. Use the temporary code while the window is open.',"Schakel delen in op de huidige controller en gebruik de tijdelijke code binnen de aangegeven tijd.")),!!block)
}
function resetCode(){
 verified=false
 say('pairResult','')
 pairOptions()
}
function clearPair(){
 watch=undefined
 codeBox.value='';byId('qr').value='';verified=false
 say('pairResult','')
}
function showPair(next){
 if(working||reading)return
 clearPair()
 routeName=next
 const titles={menu:tr('Add device',"Apparaat toevoegen"),phone:tr('New Matter device',"Nieuw Matter-apparaat"),network:tr('Existing Matter device',"Bestaand Matter-apparaat"),ble:tr('Server Bluetooth',"Bluetooth op de server")}
 byId('pairTitle').textContent=titles[next]
 byId('pairLabel').textContent=next==='phone'?'HOME ASSISTANT':'THREADDOCK'
 byId('pairChoices').hidden=next!=='menu'
 byId('pairForm').hidden=!['network','ble'].includes(next)
 byId('phoneGuide').hidden=next!=='phone'
 byId('pairBack').hidden=next==='menu'
 if(next==='phone'){guidePage=0;initialRadios=null;platform(/iPad|iPhone|iPod/.test(navigator.userAgent));loadMesh()}
 pairOptions()
 pair.scrollTop=0
 if(pair.open)byId('pairTitle').focus()
}
document.querySelectorAll('[data-add]').forEach(button=>button.onclick=()=>{
 if(!pair.open){
  showPair('menu')
  pair.showModal()
  refresh()
 }
})
byId('newDevice').onclick=()=>showPair('phone')
byId('sharedDevice').onclick=()=>showPair('network')
byId('hostBle').onclick=()=>showPair('ble')
byId('pairBack').onclick=()=>{
 if(routeName==='phone'&&guidePage>0&&!byId('showDevices').hidden)return showPair('menu')
 if(routeName==='phone'&&guidePage>0){guidePage--;updateGuide();return}
 showPair(routeName==='ble'?'phone':'menu')
}
byId('extender').onclick=()=>{
 pair.close()
 location.hash='network'
 usbGuide(false)
}
byId('showDevices').onclick=()=>{
 pair.close()
 byId('search').value='';byId('filter').value=''
 location.hash='devices'
 devices()
}
byId('phoneGuide').querySelectorAll('a').forEach(link=>link.onclick=()=>pair.close())
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&pair.open&&routeName==='phone')refresh()
})
byId('closeDialog').onclick=()=>pair.close()
pair.onclose=clearPair
codeBox.oninput=resetCode
byId('qr').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 reading=true;fields.disabled=true;codeBox.value='';resetCode()
 try{
  if(file.size>10000000)throw Error()
  const bitmap=await createImageBitmap(file)
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  const ctx=canvas.getContext('2d')
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
  const raw=ctx.getImageData(0,0,canvas.width,canvas.height)
  const qr=jsQR(raw.data,raw.width,raw.height)
  if(!qr?.data.startsWith('MT:'))throw Error()
  if(pair.open&&['ble','network'].includes(routeName)){codeBox.value=qr.data;say('pairResult',tr('Matter QR image read. Select Check code.',"QR-code gelezen. Kies Code controleren."))}
 }catch{say('pairResult',tr('No Matter QR found. Choose a clear, cropped image under 10 MB or enter the code.',"Geen Matter-code gevonden. Kies een scherpe uitsnede tot 10 MB of typ de cijfers."),true)}
 finally{reading=false;fields.disabled=false;pairOptions()}
}
byId('pairForm').onsubmit=async e=>{
 e.preventDefault()
 if(working||reading||pairingBlock()||!codeBox.value.trim())return
 working=true;fields.disabled=true
 const pairing=verified
 const code=codeBox.value
 if(pairing)codeBox.value=''
 say('pairResult',pairing?tr('Pairing in progress. This may take a few minutes. Keep the device powered.',"Koppelen kan enkele minuten duren. Laat het apparaat aan."):tr('Checking code with Matter…',"Matter controleert de code…"))
 pairOptions()
 try{
  const result=await action({action:pairing?'pair':'check',mode:routeName,code})
  verified=!pairing&&pair.open&&codeBox.value===code
  say('pairResult',result)
  if(pairing)await refresh()
 }catch(err){
  verified=false
  if(pairing)await refresh()
  say('pairResult',err.message+(pairing?tr(' Check Devices before retrying. If absent, open a fresh pairing window.'," Kijk eerst onder Apparaten. Ontbreekt het apparaat nog, open dan een nieuw koppelvenster."):''),true)
 }
 finally{working=false;fields.disabled=false;pairOptions()}
}
let guidePage=0,initialRadios=null
function updateGuide(){
 if(!pair.open||routeName!=='phone')return
 const steps=byId('phoneGuide').querySelectorAll('.step')
 const ready=!!watch&&statusAvailable&&connected(setupStatus?.thread)&&setupStatus?.matter?.credentials
 const added=ready?(setupStatus.matter.nodes||[]).filter(n=>!watch.ids.has(n.id)):[]
 if(added.length)guidePage=3
 const current=ready?guidePage:0
 steps.forEach((s,i)=>s.hidden=i!==current)
 byId('advance').hidden=!ready||current===3
 byId('advance').textContent=current===2?tr('I started pairing','Ik ben begonnen met koppelen'):tr('Next','Volgende')
 byId('guideProgress').textContent=tr('Step ','Stap ')+(current+1)+tr(' of 4',' van 4')
 byId('hostBle').hidden=current!==0||!setupStatus?.matter?.bluetooth
 byId('phoneSteps').hidden=!ready||current===0||current===3
 byId('pairChecks').hidden=current!==0
 const live=byId('liveSteps')
 const radioKeys=mesh?.routers.flatMap(r=>[r.key,...r.children.map(c=>c.key)]).filter(Boolean)
 if(ready&&initialRadios===null&&mesh?.complete)initialRadios=new Set(radioKeys)
 live.replaceChildren()
 const radio=added.length===1&&association(added[0])
 const seen=initialRadios&&mesh?.complete&&radioKeys.some(k=>!initialRadios.has(k))
 const measurements=added.some(n=>n.online&&Object.keys(n.metrics||{}).length)
 const result=byId('watchText')
 result.parentElement.hidden=current!==3
 if(current!==3)return
 const status=(ok,text)=>live.append(el('div',(ok?'✓  ':'·  ')+text,ok?'complete':'pending'))
 status(ready,tr('Thread and Matter ready','Thread en Matter gereed'))
 status(!!radio,radio?tr('Connected via ','Verbonden via ')+mapLabel(radio.r):seen?
  tr('New Thread connection detected. Identity pending.','Nieuwe Thread-verbinding gezien. Identiteit nog onbekend.'):
  tr('Waiting for a confirmed Thread connection','Wachten op bevestiging van de Thread-verbinding'))
 status(!!added.length,tr('Added to Matter','Toegevoegd aan Matter'))
 if(added.length)status(added.every(n=>n.online),tr('Online','Online'))
 if(measurements)status(true,tr('First readings received','Eerste meetwaarden ontvangen'))
 if(!added.length&&Date.now()-watch.start>120000)live.append(el('p',tr(
  'Still waiting? Check Devices before scanning again. Keep the phone nearby on home Wi-Fi, allow local network access and check pairing mode.',
  'Nog geen apparaat? Controleer Apparaten voordat je opnieuw scant. Houd je telefoon dichtbij op je thuiswifi, geef toegang tot het lokale netwerk en controleer de koppelmodus.')))
}
byId('advance').onclick=()=>{guidePage=Math.min(3,guidePage+1);updateGuide();pair.scrollTop=0}
