const $=id=>document.getElementById(id),set=(id,s)=>$(id).textContent=s
const links=[...document.querySelectorAll('nav a')]
const titles={network:tr('My network','Mijn netwerk'),devices:tr('Devices','Apparaten'),settings:tr('Settings','Instellingen'),technical:tr('Connection details','Verbindingsdetails'),diagnostics:tr('Maintenance','Onderhoud'),activity:tr('Activity','Activiteit'),access:tr('Dashboard access','Toegang'),connections:'Home Assistant',tools:tr('Routers and USB','Routers en USB'),setup:tr('Getting started','Aan de slag')}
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
 set('inventoryTitle',tr('All devices','Alle apparaten'))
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
 link.textContent=open?open+tr(' open · View router incidents →'," open · Bekijk storingen →"):tr('View router history →',"Routergeschiedenis bekijken →")
 const stamp=t=>new Date(t).toLocaleString()
 for(const e of items){
  const router=inventory.find(r=>r.key===e.key)
  const state=e.routing?tr('Routing restored',"Routerfunctie hersteld"):e.returned?tr('Reachable as Child',"Bereikbaar als eindapparaat"):router?.state==='offline'?'Offline':tr('Awaiting confirmation',"Wachten op bevestiging")
  const detail=['Offline '+stamp(e.start)]
  if(e.lastSignal!=null&&e.signalTime)detail.push(e.lastSignal+' dBm at '+stamp(e.signalTime))
  if(e.returned)detail.push(tr('Reachable ',"Bereikbaar ")+stamp(e.returned)+' ('+Math.round((e.returned-e.start)/60000)+' min offline)')
  if(e.routing)detail.push(tr('Routing ',"Routerfunctie ")+stamp(e.routing))
  row('incidents',router?.name||tr('Former router',"Eerdere router"),detail.join(' · '),pill(!!e.routing,state))
 }
 if(!items.length)box.append(el('p',tr('No recorded router incidents.',"Geen routerstoringen geregistreerd.")))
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
 set('idPreview',stem?tr('Expected IDs · ',"Verwachte ID’s · ")+suffix.map(s=>'sensor.'+stem+'_'+s).join(' · ')+tr('. Home Assistant may adjust spelling or append a number if occupied.',". Home Assistant kan de spelling aanpassen of een nummer toevoegen als de naam bezet is."):tr('Home Assistant will choose the final IDs.',"Home Assistant bepaalt de definitieve ID’s."))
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
 if(!name)return say('nameError',tr('Enter a name or choose Use default.',"Vul een naam in of kies Standaardnaam."),true)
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
  routing+tr(' routing',' actief als router'),online+tr(' reachable'," bereikbaar"),pending&&pending+tr(' unconfirmed'," onbevestigd"),offline&&offline+' offline'
 ].filter(Boolean).join(' · '):tr('Router measurements unavailable',"Routergegevens niet beschikbaar"))
 $('coverage').classList.toggle('attention',!inventoryReady||!!pending||!!offline)
 set('count',nodes&&inventoryReady?(online+nodes.filter(n=>n.online).length)+' / '+(nodes.length+inventory.length)+' online':'–')
 for(const r of inventory){
  const active=inventoryReady&&r.state==='online'
  const state=!inventoryReady?tr('Unknown',"Onbekend"):active?(r.role==='Child'?'Child':'Online'):r.state==='offline'?'Offline':tr('Unconfirmed',"Onbevestigd")
  const details=[radioText(r)]
  if(active&&r.rssi!=null)details.push(r.rssi+' dBm')
  if(r.state==='unconfirmed')details.push(({partial:tr('Incomplete scan',"Onvolledige meting"),stale:tr('Waiting for a fresh scan',"Wachten op een nieuwe meting")})[r.evidence]||tr('Waiting for radio confirmation',"Wachten op de radio"))
  if(active&&r.role==='Child')details.push(tr('Connected, not routing',"Verbonden, stuurt geen verkeer door"))
  if(r.rssi==null&&r.lastSignal!=null&&r.signalTime)details.push(tr('Last signal ',"Laatste signaal ")+r.lastSignal+' dBm at '+new Date(r.signalTime).toLocaleString())
  if(!active&&r.seen)details.push(tr('Last confirmed ',"Laatst bevestigd ")+new Date(r.seen).toLocaleString())
  if(filter&&filter!==String(active)||![r.name,r.id,...details].join(' ').toLowerCase().includes(query))continue
  const actions=el('div','','routerActions'),button=el('button',tr('Rename','Hernoemen'))
  button.title=tr('Rename ',"Hernoem ")+r.name
  button.disabled=!inventoryReady
  button.onclick=()=>renameDevice(r)
  actions.append(pill(active,state),button)
  if(inventoryReady&&!r.local&&r.state==='offline'){
   const forget=el('button',tr('Forget',"Vergeten"))
   forget.onclick=async()=>{
    if(!confirm(tr('Forget ',"Verwijder ")+r.name+tr(' and its local incident history? This cannot erase or disconnect the board. It can reappear with a default name. Use USB setup for a physical reset.'," en de lokale storingsgeschiedenis? Het bordje blijft verbonden en kan terugkeren met een standaardnaam. Gebruik USB voor een fysieke reset.")))return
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
 if(!box.children.length)box.append(el('p',!inventoryReady?tr('Waiting for router status…',"Wachten op routerstatus…"):inventory.length?tr('No matching routers.',"Geen routers gevonden."):tr('Waiting for the first Thread network scan…',"Wachten op de eerste netwerkscan…")))
 const matches=(nodes||[]).filter(n=>(!$('filter').value||$('filter').value===String(n.online))&&[n.name,n.vendor,n.model,n.id].join(' ').toLowerCase().includes($('search').value.toLowerCase()))
 for(const n of matches){
  const b=cardButton(n.name,[product(n),deviceInfo(n)].join(' · '),iconFor(n),n.online?'online':'offline',()=>openNode(n))
  b.append(el('span',metricList(n).join(' · ')|| (n.online?'Online':'Offline'),'measurements'))
  $('list').append(b)
 }
 summary()
 refreshCard()
 if(!$('network').hidden)drawMap()
 if(!matches.length)$('list').append(el('p',!nodes?tr('Waiting for Matter.js…',"Wachten op Matter…"):nodes.length?tr('No matching devices.',"Geen apparaten gevonden."):tr('No Matter devices yet. Select Add device to pair your first Matter device.',"Nog geen Matter-apparaten. Kies Apparaat toevoegen om te beginnen.")))
}
$('search').oninput=$('filter').onchange=devices
function render(d){
 data=d
 const t=d.thread,m=d.matter,active=['leader','router','child'].includes(t?.state?.toLowerCase())
 set('time',tr('Updated ',"Bijgewerkt om ")+clock(d.time));set('ip',d.ip);set('serverName',d.serverName||tr('Local server',"Lokale server"))
 set('name',active?(t.name||'Thread'):t?tr('Set up network',"Netwerk instellen"):tr('Radio unreachable',"Radio onbereikbaar"))
 $('state').replaceChildren(pill(active,active?tr('Connected',"Verbonden"):t?tr('Open Getting started',"Open Aan de slag"):tr('Check OTBR',"Controleer OTBR")))
 set('channel',t?.channel||'–');set('role',t?.state||'–');set('routers',t?.routers||'–');set('rloc',active&&t.rloc?t.rloc:'–')
 $('ot').replaceChildren(pill(t,t?tr('Active',"Actief"):'Offline'));$('ms').replaceChildren(pill(m,m?tr('Active',"Actief"):'Offline'))
 set('radio','XIAO ESP32-C6 · USB-RCP');set('version',m?.version||tr('WebSocket unreachable',"WebSocket onbereikbaar"))
 set('score',Object.values(d.checks).filter(Boolean).length+' / '+Object.keys(d.checks).length+' →')
 set('nic',d.nic+' · '+d.ip);$('matter').hidden=location.protocol==='https:';$('matter').href='http://'+d.ip+':5580/'
 for(const id of ['checks','events'])$(id).replaceChildren()
 for(const [k,v] of Object.entries(d.checks))row('checks',k,'',pill(v,v?'Passed':'Review'))
 for(const e of d.events)row('events',e.k,e.v,el('small',new Date(e.time).toLocaleString('en-GB')))
 if($('urls').dataset.ip!==d.ip){
  $('urls').dataset.ip=d.ip;$('urls').replaceChildren()
  for(const [k,url] of [['OpenThread Border Router','http://'+d.ip+':8586'],['Matter','ws://'+d.ip+':5580/ws']]){
   const btn=el('button',tr('Copy',"Kopiëren"))
   btn.onclick=async()=>{try{await navigator.clipboard.writeText(url)}catch{const box=el('textarea');box.value=url;document.body.append(box);box.select();const ok=document.execCommand('copy');box.remove();if(!ok)return prompt(tr('Copy this address',"Kopieer dit adres"),url)}
    btn.textContent=tr('Copied',"Gekopieerd");setTimeout(()=>btn.textContent=tr('Copy',"Kopiëren"),1500)}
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
 catch{if(request!==refreshId)return;statusLost();summary();refreshCard();drawMap();$('alert').hidden=false;set('alert',data?tr('Connection lost. Showing the last known status.',"Verbinding verbroken. Je ziet de laatst bekende status."):tr('Waiting for the first status update…',"Wachten op de eerste meting…"))}
}
$('refresh').onclick=refresh;route();refresh();setInterval(refresh,10000)

function recoveryCommand(){
 const path=$('backupPath').value,name=$('backupName').value
 const valid=/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name)&&/^\/mnt\/(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)+[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(path)
 set('backupCommand',valid?'bash tools/recovery.sh '+$('backupMode').value+' '+name+' '+path:tr('Enter a container name and absolute path under /mnt without spaces.',"Vul een containernaam in en een absoluut pad onder /mnt zonder spaties."))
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
  set('versionCheck',installed+tr(' installed · GitHub main '," geïnstalleerd · GitHub main ")+upstream+tr('. Check Docker in Unraid for a published image update. Back up before applying it.',". Controleer Docker in Unraid op een nieuwe image. Maak voor de update een back-up."))
 }catch{set('versionCheck',tr('Version check unavailable. Check Docker in Unraid.',"Versiecontrole niet beschikbaar. Controleer Docker in Unraid."))}
 finally{$('checkVersion').disabled=false}
}
