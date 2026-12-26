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
 }).catch(()=>{throw Error('Connection interrupted. Check the current status before retrying.')})
 const result=await response.json()
 if(!response.ok)throw Error(result.message)
 return result.message
}
const repairs={
 'USB radio':'Map the flashed USB RCP to /dev/ttyUSB0 and check the cable.',
 'TUN interface':'Map /dev/net/tun in the Unraid template.',
 'LAN interface':'Use the interface owning the reserved server address.',
 'IPv6 on LAN':'Check the selected interface and the IPv6 settings mount.',
 'IPv6 forwarding':'Enable IPv6 forwarding on the host.',
 'IPv4 forwarding':'Enable IPv4 forwarding on the host.',
 'Router advertisements':'Check accept_ra on the selected interface.',
 'IPv6 route prefix':'Check accept_ra_rt_info_max_plen on the selected interface.'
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
  li.textContent=repairs[key]||'Review '+key;return li
 }))
 const items=[radio&&checked,host,!!network,!!m?.nodes.length,byId('haDone').checked]
 const count=items.slice(0,4).filter(Boolean).length
 byId('progress').textContent=count+' of 4 complete'
 byId('steps').value=count
 document.querySelectorAll('#setup .step').forEach((row,i)=>{
  row.firstElementChild.textContent=items[i]?'✓':i+1
  row.classList.toggle('done',items[i])
 })
 byId('next').hidden=!!network&&host&&radio
 byId('nextText').textContent=[radio?'Confirm your antenna':'Connect your radio','Review host settings','Finish Thread setup','Ready for your first device'][items.slice(0,4).indexOf(false)]||''
 say('radioTip',radio?'OpenThread is responding through the USB radio.':'Connect the flashed USB radio and check its device mapping. Use a data cable.')
 say('hostTip',host?'All host checks passed on '+d.nic+'.':'Review the failed checks before setting up Thread.')
 const empty=t?.state==='disabled'&&t.configured===false&&!m?.credentials
 const canStart=t?.state==='disabled'&&t.configured===true
 byId('networkForm').hidden=!(radio&&checked&&host&&empty&&m)
 byId('resume').hidden=!(radio&&host&&canStart&&m)
 byId('sync').hidden=!(connected(t)&&m&&!m.credentials)
 say('networkTip',!t||!m?'Waiting for OpenThread and Matter.':network?
  t.name+' is connected. Matter has Thread credentials.':connected(t)?
  'Share the active network with this Matter server to commission new Thread devices.':canStart?
  'A saved network is available. You can enable it without replacing it.':empty?
  'Choose one network. To extend an existing Thread network, use its active dataset.':t.state==='detached'?
  'Waiting for the radio to attach. Check coverage and the existing network.':
  'Check the saved configuration. ThreadDock will not replace an existing network.')
 say('pairTip',m?.nodes.length?m.nodes.length+' paired. Open Devices to check availability.':
  'Use the Home Assistant app for first setup or share an existing Matter device.')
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
 byId('netSubmit').textContent=join?'Join network':'Create network'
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
 say('networkResult','Waiting for the border router…')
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
 say('pairChecks',!statusAvailable?'Waiting for server status.':!connected(t)?'Connect Thread in Getting started.':
  !Array.isArray(nodes)?'Check the Matter service in Diagnostics.':!setupStatus.matter.credentials?
  'Sync Thread credentials with Matter in Getting started.':
  'Thread and Matter are ready. '+(checked?'You marked Home Assistant as connected.':'Check that Home Assistant uses this Matter server under Connections.'))
 const discovered=byId('discovered')
 discovered.hidden=true
 discovered.replaceChildren()
 byId('phoneSteps').hidden=!ready
 byId('fixSetup').hidden=ready
 say('phoneNetwork',ready?[t.name||'Thread',t.channel&&'Channel '+t.channel].filter(Boolean).join(' · '):
  !statusAvailable?'Waiting for ThreadDock…':!connected(t)?'Connect your Thread network first.':'Waiting for the Matter server…')
 const result=byId('watchText')
 result.parentElement.classList.remove('found')
 byId('showDevices').hidden=true
 if(!ready){
  say('watchText','Waiting for a live device list. If you already scanned, check Devices before trying again.')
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
  note.textContent='Confirm the identity in Home Assistant and operate the device. A new node alone does not confirm the QR scan. If it is listed, do not pair again.'
  discovered.append(note)
  const first=added[0]
  const label=added.length===1?first.name+' · Node '+first.id+' · '+(first.online?'Online':'Offline'):added.length+' new Matter devices'
  say('watchText','New on this controller — '+label+'. Check that this is your device.')
  result.parentElement.classList.add('found')
  byId('showDevices').hidden=false
 }else say('watchText',Date.now()-watch.start>300000?
   'Still checking. If setup finished, verify the Matter server in Connections and check Devices before retrying.':
   'Watching for new Matter devices. Leave this guide open and return after setup. Updates can take 30 seconds.')
}
function statusLost(){
 statusAvailable=false
 if(pair.open)pairOptions()
}
function platform(ios){
 byId('ios').setAttribute('aria-pressed',String(ios))
 byId('android').setAttribute('aria-pressed',String(!ios))
 say('syncTip',ios?'Sign in as an administrator. Under Settings → Connectivity → Thread, choose Send credentials to phone on the preferred network.':
  'Open Settings → Companion app → Troubleshooting → Sync Thread credentials. Confirm the network on your phone.')
}
byId('android').onclick=()=>platform(false)
byId('ios').onclick=()=>platform(true)
function pairingBlock(){
 if(!statusAvailable||!['network','ble'].includes(routeName))return 'Waiting for ThreadDock.'

 const m=setupStatus?.matter
 if(!m)return 'Waiting for Matter. Check Diagnostics if this persists.'
 if(routeName==='network')return ''
 if(!m.bluetooth)return 'Bluetooth is unavailable on this server. Go back to use the Home Assistant app with your phone’s Bluetooth.'
 if(!connected(setupStatus.thread)||!m.credentials)return 'Finish Thread setup and sync credentials in Getting started.'
 return ''
}
function pairOptions(){
 byId('pairBack').disabled=working||reading
 if(routeName==='phone'){phoneStatus();updateGuide();return}
 if(routeName==='menu')return
 const block=pairingBlock()
 byId('codeArea').hidden=!!block
 byId('pairSubmit').disabled=!!block||working||reading||!codeBox.value.trim()
 byId('pairSubmit').textContent=verified?'Pair device':'Check code'
 say('modeHint',block||(routeName==='ble'?'Put the device in pairing mode near the server.':'For a paired device, enable sharing in its current controller. Use the temporary code while the window is open.'),!!block)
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
 const titles={menu:'Add device',phone:'New Matter device',network:'Existing Matter device',ble:'Server Bluetooth'}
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
  if(pair.open&&['ble','network'].includes(routeName)){codeBox.value=qr.data;say('pairResult','Matter QR image read. Select Check code.')}
 }catch{say('pairResult','No Matter QR found. Choose a clear, cropped image under 10 MB or enter the code.',true)}
 finally{reading=false;fields.disabled=false;pairOptions()}
}
byId('pairForm').onsubmit=async e=>{
 e.preventDefault()
 if(working||reading||pairingBlock()||!codeBox.value.trim())return
 working=true;fields.disabled=true
 const pairing=verified
 const code=codeBox.value
 if(pairing)codeBox.value=''
 say('pairResult',pairing?'Pairing in progress. This may take a few minutes. Keep the device powered.':'Checking code with Matter…')
 pairOptions()
 try{
  const result=await action({action:pairing?'pair':'check',mode:routeName,code})
  verified=!pairing&&pair.open&&codeBox.value===code
  say('pairResult',result)
  if(pairing)await refresh()
 }catch(err){
  verified=false
  if(pairing)await refresh()
  say('pairResult',err.message+(pairing?' Check Devices before retrying. If absent, open a fresh pairing window.':''),true)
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
 byId('advance').textContent=current===2?'I started pairing':'Next'
 byId('guideProgress').textContent='Step '+(current+1)+' of 4'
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
 status(ready,'Thread and Matter ready')
 status(!!radio,radio?'Connected via '+mapLabel(radio.r):seen?
  'New Thread connection detected. Identity pending.':
  'Waiting for a confirmed Thread connection')
 status(!!added.length,'Added to Matter')
 if(added.length)status(added.every(n=>n.online),'Online')
 if(measurements)status(true,'First readings received')
 if(!added.length&&Date.now()-watch.start>120000)live.append(el('p','Still waiting? Check Devices before scanning again. Keep the phone nearby on home Wi-Fi, allow local network access and check pairing mode.'))
}
byId('advance').onclick=()=>{guidePage=Math.min(3,guidePage+1);updateGuide();pair.scrollTop=0}
