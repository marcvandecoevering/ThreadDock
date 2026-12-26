const $=id=>document.getElementById(id),set=(id,s)=>$(id).textContent=s
const links=[...document.querySelectorAll('nav a')]
const titles={network:'My network',devices:'Devices',settings:'Settings',technical:'Connection details',diagnostics:'Maintenance',activity:'Activity',access:'Dashboard access',connections:'Home Assistant',tools:'Routers and USB',setup:'Getting started'}
function route(){
 const page=Object.hasOwn(titles,location.hash.slice(1))?location.hash.slice(1):'network'
 const top=['network','devices'].includes(page)?page:'settings'
 for(const link of links){
  link.classList.toggle('active',link.hash==='#'+top)
  if(link.classList.contains('active'))link.setAttribute('aria-current','page')
  else link.removeAttribute('aria-current')
 }
 for(const id of Object.keys(titles))$(id).hidden=id!==page
 $('viewSwitch').hidden=page!=='network'
 $('settingsBack').hidden=page===top
 $('summary').hidden=top==='settings'
 document.querySelector('header [data-add]').hidden=top==='settings'
 if(['network','technical','devices'].includes(page))loadMesh()
 loadRouters()
 set('inventoryTitle','All devices')
 set('title',titles[page]);document.title='ThreadDock · '+titles[page]
 window.scrollTo(0,0)
}
onhashchange=route
function el(tag,txt='',cls=''){const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e}
function pill(ok,label){return el('span',label,'pill'+(ok?' ok':''))}
const clock=t=>new Date(t).toLocaleTimeString('en-GB')
let data
function row(id,name,detail,last){
 const r=el('div','','row'),col=el('div',name)
 if(detail)col.append(el('small',detail))
 r.append(col,last);$(id).append(r)
}
let inventory=[],inventoryReady=false,inventoryRequest=0
function incidentHistory(items){
 const box=$('incidents'),link=$('incidentLink')
 box.replaceChildren()
 const open=items.filter(e=>!e.routing).length
 link.hidden=!items.length
 link.textContent=open?open+' open · View router incidents →':'View router history →'
 const stamp=t=>new Date(t).toLocaleString('en-GB')
 for(const e of items){
  const router=inventory.find(r=>r.key===e.key)
  const state=e.routing?'Routing restored':e.returned?'Reachable as Child':router?.state==='offline'?'Offline':'Awaiting confirmation'
  const detail=['Offline '+stamp(e.start)]
  if(e.lastSignal!=null&&e.signalTime)detail.push(e.lastSignal+' dBm at '+stamp(e.signalTime))
  if(e.returned)detail.push('Reachable '+stamp(e.returned)+' ('+Math.round((e.returned-e.start)/60000)+' min offline)')
  if(e.routing)detail.push('Routing '+stamp(e.routing))
  row('incidents',router?.name||'Former router',detail.join(' · '),pill(!!e.routing,state))
 }
 if(!items.length)box.append(el('p','No recorded router incidents.'))
}
async function loadRouters(){
 const request=++inventoryRequest
 try{
  const res=await fetch('/api/routers',{signal:AbortSignal.timeout(6000)})
  if(!res.ok)throw Error()
  const payload=await res.json()
  if(request!==inventoryRequest)return
  inventory=payload.routers
  incidentHistory(payload.incidents||[])
  inventoryReady=true
 }catch{if(request!==inventoryRequest)return;inventoryReady=false}
 devices()
}
const nameDialog=$('renameDialog')
let editing
function previewIds(){
 const name=$('routerName').value.trim()||editing.defaultName
 const stem=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')
 const suffix=editing.local?['status']:['status','signal_strength']
 set('idPreview',stem?'Expected IDs · '+suffix.map(s=>'sensor.'+stem+'_'+s).join(' · ')+'. Home Assistant may adjust spelling or append a number if occupied.':'Home Assistant will choose the final IDs.')
}
$('routerName').oninput=previewIds
function renameDevice(r){
 editing=r
 set('routerIdentity',r.defaultName+' · …'+r.suffix)
 $('routerName').value=r.name
 previewIds()
 $('nameError').hidden=true
 $('resetName').disabled=!r.alias
 nameDialog.showModal()
 $('routerName').select()
}
$('cancelRename').onclick=$('nameHelp').onclick=()=>nameDialog.close()
async function saveRouterName(name){
 const target=editing
 $('saveName').disabled=$('resetName').disabled=true
 try{
  await action({action:'rename-router',key:target.key,name})
  if(target===editing)nameDialog.close()
  await loadRouters()
  if(mesh){
   const item=mesh.routers.find(r=>r.key===target.key)
   if(item){item.alias=name;drawMesh()}
  }
 }catch(e){say('nameError',e.message,true)}
 finally{$('saveName').disabled=false;$('resetName').disabled=!editing.alias}
}
$('renameForm').onsubmit=e=>{
 e.preventDefault()
 const name=$('routerName').value.trim()
 if(!name)return say('nameError','Enter a name or choose Use default.',true)
 saveRouterName(name)
}
$('resetName').onclick=()=>saveRouterName('')
function devices(){
 const nodes=data?.matter?.nodes
 $('list').replaceChildren()
 const box=$('routerDevices')
 box.replaceChildren()
 const query=$('search').value.toLowerCase(),filter=$('filter').value
 const online=inventory.filter(r=>r.state==='online').length
 const routing=inventory.filter(r=>r.state==='online'&&['Leader','Router'].includes(r.role)).length
 set('routerCount',inventoryReady?routing+' / '+inventory.length:'–')
 const pending=inventory.filter(r=>r.state==='unconfirmed').length
 const offline=inventory.filter(r=>r.state==='offline').length
 set('coverage',inventoryReady?[
  routing+' routing',online+' reachable',pending&&pending+' unconfirmed',offline&&offline+' offline'
 ].filter(Boolean).join(' · '):'Router measurements unavailable')
 $('coverage').classList.toggle('attention',!inventoryReady||!!pending||!!offline)
 set('count',nodes&&inventoryReady?(online+nodes.filter(n=>n.online).length)+' / '+(nodes.length+inventory.length)+' online':'–')
 for(const r of inventory){
  const active=inventoryReady&&r.state==='online'
  const state=!inventoryReady?'Unknown':active?(r.role==='Child'?'Child':'Online'):r.state==='offline'?'Offline':'Unconfirmed'
  const details=[radioText(r)]
  if(active&&r.rssi!=null)details.push(r.rssi+' dBm')
  if(r.state==='unconfirmed')details.push(({partial:'Incomplete scan',stale:'Waiting for a fresh scan'})[r.evidence]||'Waiting for radio confirmation')
  if(active&&r.role==='Child')details.push('Connected, not routing')
  if(r.rssi==null&&r.lastSignal!=null&&r.signalTime)details.push('Last signal '+r.lastSignal+' dBm at '+new Date(r.signalTime).toLocaleString('en-GB'))
  if(!active&&r.seen)details.push('Last confirmed '+new Date(r.seen).toLocaleString('en-GB'))
  if(filter&&filter!==String(active)||![r.name,r.id,...details].join(' ').toLowerCase().includes(query))continue
  const actions=el('div','','routerActions'),button=el('button','Rename')
  button.title='Rename '+r.name
  button.disabled=!inventoryReady
  button.onclick=()=>renameDevice(r)
  actions.append(pill(active,state),button)
  if(inventoryReady&&!r.local&&r.state==='offline'){
   const forget=el('button','Forget')
   forget.onclick=async()=>{
    if(!confirm('Forget '+r.name+' and its local incident history? This cannot erase or disconnect the board. It can reappear with a default name. Use USB setup for a physical reset.'))return
    forget.disabled=true
    try{await action({action:'forget-router',key:r.key,confirm:true});await loadRouters()}
    catch(err){set('coverage',err.message);forget.disabled=false}
   }
   actions.append(forget)
  }
  row('routerDevices',r.name,details.filter(Boolean).join(' · '),actions)
  box.lastElementChild.prepend(tile(r.local?'server':'router'))
  box.lastElementChild.classList.add(active?'online':'unknown')
 }
 if(!box.children.length)box.append(el('p',!inventoryReady?'Waiting for router status…':inventory.length?'No matching routers.':'Waiting for the first Thread network scan…'))
 const matches=(nodes||[]).filter(n=>(!$('filter').value||$('filter').value===String(n.online))&&[n.name,n.vendor,n.model,n.id].join(' ').toLowerCase().includes($('search').value.toLowerCase()))
 for(const n of matches){
  const b=cardButton(n.name,[product(n),deviceInfo(n)].join(' · '),iconFor(n),n.online?'online':'offline',()=>openNode(n))
  b.append(el('span',metricList(n).join(' · ')|| (n.online?'Online':'Offline'),'measurements'))
  $('list').append(b)
 }
 summary()
 refreshCard()
 if(!$('network').hidden)drawMap()
 if(!matches.length)$('list').append(el('p',!nodes?'Waiting for Matter.js…':nodes.length?'No matching devices.':'No Matter devices yet. Select Add device to pair your first Matter device.'))
}
$('search').oninput=$('filter').onchange=devices
function render(d){
 data=d
 const t=d.thread,m=d.matter,active=['leader','router','child'].includes(t?.state?.toLowerCase())
 set('time','Updated '+clock(d.time));set('ip',d.ip);set('serverName',d.serverName||'Local server')
 set('name',active?(t.name||'Thread'):t?'Set up network':'Radio unreachable')
 $('state').replaceChildren(pill(active,active?'Connected':t?'Open Getting started':'Check OTBR'))
 set('channel',t?.channel||'–');set('role',t?.state||'–');set('routers',t?.routers||'–');set('rloc',active&&t.rloc?t.rloc:'–')
 $('ot').replaceChildren(pill(t,t?'Active':'Offline'));$('ms').replaceChildren(pill(m,m?'Active':'Offline'))
 set('radio','XIAO ESP32-C6 · USB-RCP');set('version',m?.version||'WebSocket unreachable')
 set('score',Object.values(d.checks).filter(Boolean).length+' / '+Object.keys(d.checks).length+' →')
 set('nic',d.nic+' · '+d.ip);$('matter').hidden=location.protocol==='https:';$('matter').href='http://'+d.ip+':5580/'
 for(const id of ['checks','events'])$(id).replaceChildren()
 for(const [k,v] of Object.entries(d.checks))row('checks',k,'',pill(v,v?'Passed':'Review'))
 for(const e of d.events)row('events',e.k,e.v,el('small',new Date(e.time).toLocaleString('en-GB')))
 if($('urls').dataset.ip!==d.ip){
  $('urls').dataset.ip=d.ip;$('urls').replaceChildren()
  for(const [k,url] of [['OpenThread Border Router','http://'+d.ip+':8586'],['Matter','ws://'+d.ip+':5580/ws']]){
   const btn=el('button','Copy')
   btn.onclick=async()=>{try{await navigator.clipboard.writeText(url)}catch{const box=el('textarea');box.value=url;document.body.append(box);box.select();const ok=document.execCommand('copy');box.remove();if(!ok)return prompt('Copy this address',url)}
    btn.textContent='Copied';setTimeout(()=>btn.textContent='Copy',1500)}
   row('urls',k,url,btn)
  }
 }
 updateSetup(d);networkStatus(d);devices()
}
let refreshId=0
async function refresh(){
 const request=++refreshId
 loadRouters()
 try{const r=await fetch('/api/status',{signal:AbortSignal.timeout(6000)});if(r.status===401){location.reload();return}if(!r.ok)throw Error();const snapshot=await r.json();if(request!==refreshId)return;render(snapshot);$('alert').hidden=true}
 catch{if(request!==refreshId)return;statusLost();summary();refreshCard();drawMap();$('alert').hidden=false;set('alert',data?'Connection lost. Showing the last known status.':'Waiting for the first status update…')}
}
$('refresh').onclick=refresh;route();refresh();setInterval(refresh,10000)

function recoveryCommand(){
 const path=$('backupPath').value,name=$('backupName').value
 const valid=/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name)&&/^\/mnt\/(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)+[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(path)
 set('backupCommand',valid?'bash tools/recovery.sh '+$('backupMode').value+' '+name+' '+path:'Enter a container name and absolute path under /mnt without spaces.')
}
for(const field of ['backupName','backupPath','backupMode'])$(field).oninput=recoveryCommand
recoveryCommand()

$('checkVersion').onclick=async()=>{
 $('checkVersion').disabled=true
 try{
  const res=await fetch('https://raw.githubusercontent.com/marcvandecoevering/ThreadDock/main/Dockerfile',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)})
  if(!res.ok)throw Error()
  const upstream=(await res.text()).match(/org\.opencontainers\.image\.version="([0-9]+\.[0-9]+\.[0-9]+)"/)?.[1]
  if(!upstream)throw Error()
  const installed=document.querySelector('footer small:last-child').textContent.trim()
  set('versionCheck',installed+' installed · GitHub main '+upstream+'. Check Docker in Unraid for a published image update. Back up before applying it.')
 }catch{set('versionCheck','Version check unavailable. Check Docker in Unraid.')}
 finally{$('checkVersion').disabled=false}
}
