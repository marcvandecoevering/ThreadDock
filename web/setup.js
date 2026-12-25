let setupStatus, working=false, verified=false, reading=false
const byId=id=>document.getElementById(id)
const pair=byId('pairDialog'), fields=byId('pairFields'), codeBox=byId('pairCode')
const connected=t=>['leader','router','child'].includes(t?.state)
const mode=()=>byId('pairForm').elements.mode.value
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
function updateSetup(d){
 const first=!setupStatus
 setupStatus=d
 if(first){
  try{byId('haDone').checked=localStorage.getItem('verified:'+d.ip)==='yes'}catch{}
  if(!location.hash&&d.thread?.configured===false)location.hash='setup'
 }
 const t=d.thread,m=d.matter
 const radio=!!t&&d.checks['USB radio'],host=Object.values(d.checks).every(Boolean)
 const network=connected(t)&&m?.credentials
 const items=[radio,host,!!network,!!m?.nodes.length,byId('haDone').checked]
 const count=items.slice(0,4).filter(Boolean).length
 byId('progress').textContent=count+' of 4 complete'
 byId('steps').value=count
 document.querySelectorAll('#setup .step').forEach((row,i)=>{
  row.firstElementChild.textContent=items[i]?'✓':i+1
  row.classList.toggle('done',items[i])
 })
 byId('next').hidden=count===4
 byId('nextText').textContent=['Connect your radio','Review host settings','Finish Thread setup','Ready for your first device'][items.slice(0,4).indexOf(false)]||''
 say('radioTip',radio?'OpenThread is responding through the USB radio.':'Connect the flashed USB radio and check its device mapping. Use a data cable.')
 say('hostTip',host?'All host checks passed on '+d.nic+'.':'Review the failed checks before setting up Thread.')
 const empty=t?.state==='disabled'&&t.configured===false&&!m?.credentials
 const canStart=t?.state==='disabled'&&t.configured===true
 byId('networkForm').hidden=!(radio&&host&&empty&&m)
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
  'Pair a device on your network or use a Bluetooth adapter for a new Thread device.')
 if(pair.open)pairOptions()
}
byId('haDone').onchange=()=>{
 try{localStorage.setItem('verified:'+setupStatus.ip,byId('haDone').checked?'yes':'no')}catch{}
 if(setupStatus)updateSetup(setupStatus)
}
byId('netMode').onchange=()=>{
 const join=byId('netMode').value==='join'
 byId('newName').hidden=join
 byId('joinData').hidden=!join
 byId('dataset').value=''
 byId('netSubmit').textContent=join?'Join network':'Create network'
}
async function configureNetwork(kind){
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

function pairingBlock(){
 const m=setupStatus?.matter
 if(!m)return 'Waiting for Matter. Check Diagnostics if this persists.'
 if(mode()==='network')return ''
 if(!m.bluetooth)return 'Bluetooth is unavailable on this server. A Thread radio alone cannot perform Bluetooth setup. See the pairing guide or share the device from an existing controller.'
 if(!connected(setupStatus.thread)||!m.credentials)return 'Finish Thread setup and sync credentials in Getting started.'
 return ''
}
function pairOptions(){
 const block=pairingBlock()
 byId('codeArea').hidden=!!block
 byId('pairSubmit').disabled=!!block||working||reading||!codeBox.value.trim()
 byId('pairSubmit').textContent=verified?'Pair device':'Check code'
 say('modeHint',block||(mode()==='ble'?'Put the device in pairing mode near the server.':'For a paired device, enable sharing in its current controller. Use the temporary code while the window is open.'),!!block)
}
function resetCode(){
 verified=false
 say('pairResult','')
 pairOptions()
}
document.querySelectorAll('[data-add]').forEach(button=>button.onclick=()=>{
 if(!pair.open){
  if(!working){byId('pairForm').reset();resetCode()}
  pair.showModal()
 }
})
byId('closeDialog').onclick=()=>pair.close()
pair.onclose=()=>{codeBox.value='';byId('qr').value='';verified=false}
byId('pairForm').querySelectorAll('[name=mode]').forEach(option=>option.onchange=()=>{
 codeBox.value='';byId('qr').value='';resetCode()
})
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
  if(pair.open){codeBox.value=qr.data;say('pairResult','Matter QR image read. Select Check code.')}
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
  const result=await action({action:pairing?'pair':'check',mode:mode(),code})
  verified=!pairing&&pair.open&&codeBox.value===code
  say('pairResult',result)
  if(pairing)await refresh()
 }catch(err){verified=false;say('pairResult',err.message,true)}
 finally{working=false;fields.disabled=false;pairOptions()}
}
