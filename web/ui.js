// Pair a current radio observation with exactly one Matter endpoint. Never guess from counts or short addresses.
function association(node){
 if(!node?.key||!node.online||!statusAvailable||!connected(data?.thread)||!mesh||Date.now()-mesh.time>75000)return null
 if(data.matter.nodes.filter(n=>n.key===node.key).length!==1)return null
 const hits=[]
 for(const r of mesh.routers){
  if(r.unconfirmed)continue
  if(r.key===node.key)hits.push({r,c:null})
  for(const c of r.children)if(c.key===node.key)hits.push({r,c})
 }
 if(hits.length!==1||hits[0].c?.neighborAge>=75)return null
 return hits[0]
}
function attachedName(c){
 return data?.matter?.nodes.find(n=>association(n)?.c===c)?.name
}
const shapes={
 server:'M4 5h24v9H4z M4 18h24v9H4z M9 9.5h2 M9 22.5h2',
 router:'M4 13a15 15 0 0 1 24 0 M9 17a9 9 0 0 1 14 0 M13 21a4 4 0 0 1 6 0 M15 26h2',
 sensor:'M12 17V7a4 4 0 0 1 8 0v10a7 7 0 1 1-8 0 M16 12v11m8-16h3m-3 5h2 M15 23h2',
 device:'M4 10l12-6 12 6v12l-12 6-12-6z M4 10l12 6 12-6 M16 16v12'
}
function tile(kind){
 const box=el('span','','symbol '+kind),ns='http://www.w3.org/2000/svg'
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
 svg.setAttribute('viewBox','0 0 32 32')
 svg.setAttribute('aria-hidden','true')
 path.setAttribute('d',shapes[kind])
 svg.append(path);box.append(svg)
 return box
}
const fmt=(n,unit)=>Number.isFinite(n)?n.toLocaleString(nl?'nl-NL':'en-GB')+unit:null
const metricList=n=>[fmt(n.metrics?.temperature,' °C'),fmt(n.metrics?.humidity,'%'),fmt(n.metrics?.battery,'% '+tr('battery','batterij'))].filter(Boolean)
const product=n=>n.model&&n.model!==n.name?n.model:n.vendor||tr('Matter device','Matter-apparaat')
const iconFor=n=>n.metrics?.temperature!=null||n.metrics?.humidity!=null?'sensor':'device'
function quality(q){return [tr('Unknown','Onbekend'),tr('Weak','Zwak'),tr('Fair','Redelijk'),tr('Good','Goed')][q||0]}
function cardButton(name,detail,kind,status,click){
 const b=el('button','','equipment '+status)
 const title=el('span','','caption')
 title.append(el('strong',name),el('small',detail))
 b.append(tile(kind),title)
 b.onclick=click
 return b
}
function deviceInfo(n){
 const hit=association(n)
 if(!statusAvailable)return tr('Status unknown','Status onbekend')
 if(!n.online)return 'Offline'
 if(!hit)return tr('Connection unknown','Verbinding onbekend')
 return hit.c?tr('Via ','Via ')+routerLabel(hit.r):tr('Thread router','Thread-router')
}
function radioText(r){
 return r.local?tr('Thread radio on ','Thread-radio op ')+(data?.serverName||data?.ip||tr('this server','deze server')):tr('Extra router','Extra router')
}
function mapLabel(r){
 const device=data?.matter?.nodes.find(n=>association(n)?.r===r&&!association(n).c)
 return r.alias||device?.name||routerLabel(r)
}
let networkView='map',explicitView=false
try{
 const saved=localStorage.getItem('td-network-view')
 if(['map','compact'].includes(saved)){networkView=saved;explicitView=true}
}catch{}
function chooseView(view){
 networkView=view
 explicitView=true
 try{localStorage.setItem('td-network-view',view)}catch{}
 drawMap()
}
byId('viewMap').onclick=()=>chooseView('map')
byId('viewCompact').onclick=()=>chooseView('compact')
byId('suggestCompact').onclick=()=>chooseView('compact')

const devicePaths={temp:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v9m6-12h3m-3 4h2',water:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M8 15q0 3 3 3',contact:'M4 3h9v18H4zM16 7h4v10h-4zM8 12H9',move:'M7 17a6 6 0 0 1 0-10m10 0a6 6 0 0 1 0 10M5 4a10 10 0 0 0 0 16M19 4a10 10 0 0 1 0 16M10 12a2 2 0 1 1 4 0a2 2 0 1 1-4 0',knop:'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10',other:'M3 6l9-4 9 4v12l-9 4-9-4z M3 6l9 5 9-5 M12 11v11'}
function compactIcon(n){
 const model=n?.model||''
 const kind=iconFor(n||{})==='sensor'||/temperature|thermometer|klimaatsensor/i.test(model)?'temp':
  /water leak|watersensor|lekkage/i.test(model)?'water':
  /door sensor|contact sensor|contactsensor|door.window/i.test(model)?'contact':
  /motion|occupancy|bewegingssensor/i.test(model)?'move':
  /button|draadloze knop/i.test(model)?'knop':'other'
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
 svg.setAttribute('class',kind);svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24')
 path.setAttribute('d',devicePaths[kind]);svg.append(path)
 return svg
}
function signalBars(q){
 const bars=el('span','','bars signal'+q)
 bars.title=quality(q)
 bars.setAttribute('aria-hidden','true')
 if(q)bars.append(el('i'),el('i'),el('i'))
 else bars.textContent='—'
 return bars
}
function compactGroup(r,link){
 const group=el('div','','routerGroup'),h=el('button','','routerTop online'),cap=el('span')
 const name=mapLabel(r)
 const subtitle=r.local?radioText(r):tr('Link to ','Verbinding met ')+mapLabel(link.parent)
 cap.append(el('strong',name),el('small',subtitle))
 const qty=r.children.length
 const count=el('span',String(qty),'qty')
 count.title=tr('Connected devices','Verbonden apparaten')
 h.setAttribute('aria-label',name+' · '+subtitle+' · '+count.title+' '+qty)
 h.append(tile(r.local?'server':'router'),cap,count)
 h.dataset.mapId='r'+r.id
 h.onclick=()=>openRouter(r)
 group.setAttribute('role','group');group.setAttribute('aria-label',name)
 group.append(h)
 if(!qty)group.append(el('small',tr('No devices reported','Geen apparaten gemeld'),'noUnits'))
 return group
}
function compactRow(n,label,q,open,key){
 const b=el('button','','unit')
 b.dataset.mapId=key
 b.append(compactIcon(n),el('span',label),signalBars(q))
 b.setAttribute('aria-label',label+' · '+tr('Link quality','Verbindingskwaliteit')+' '+quality(q))
 b.onclick=open
 return b
}
// Both views use the same measured tree and the same identity checks.
function tree(routers,root){
 const links=new Map([[root.id,{level:0}]]),ordered=[root]
 for(const r of ordered){
  for(const edge of mesh.edges.filter(e=>e.a===r.id||e.b===r.id)){
   const id=edge.a===r.id?edge.b:edge.a
   const dest=routers.find(d=>d.id===id)
   if(!dest||links.has(id)||dest.unconfirmed)continue
   links.set(id,{parent:r,level:links.get(r.id).level+1,q:edge.q})
   ordered.push(dest)
  }
 }
 return {ordered,links}
}
function drawMap(){
 const area=byId('map'),other=byId('unlinked'),groups=byId('groups')
 const compact=networkView==='compact'
 const selected=document.activeElement?.dataset?.mapId
 const nodes=data?.matter?.nodes||[]
 byId('viewMap').setAttribute('aria-pressed',String(!compact))
 byId('viewCompact').setAttribute('aria-pressed',String(compact))
 byId('mapBox').hidden=compact;groups.hidden=!compact
 byId('suggestCompact').hidden=true
 byId('signalKey').hidden=true
 area.replaceChildren();groups.replaceChildren();other.replaceChildren()
 const fresh=mesh&&Date.now()-mesh.time<75000&&statusAvailable&&connected(data?.thread)
 const routers=mesh?.routers||[],root=routers.find(r=>r.local)
 if(!fresh||!root){
  ;(compact?groups:area).append(el('p',tr('Waiting for a current network map…','Wachten op een actuele netwerkkaart…')))
  set('mapNote',tr('Check the radio under Settings if this continues.','Controleer de radio bij Instellingen als dit aanhoudt.'))
  set('mapClock','')
  return
 }
 const {ordered,links}=tree(routers,root)
 const known=new Map(),edges=[],layers=[],children=new Map(),waiting=[]
 for(const n of nodes){
  const hit=association(n)
  if(!hit||!links.has(hit.r.id))waiting.push(n)
  else if(hit.c)children.set(hit.c,n)
 }
 const total=ordered.reduce((count,r)=>count+r.children.length,0)
 byId('suggestCompact').hidden=explicitView||compact||total<9
 byId('signalKey').hidden=!compact||!total
 function add(b,key,level,parent,q){
  b.dataset.mapId=key
  known.set(key,b)
  ;(layers[level]??=[]).push(b)
  if(parent)edges.push({a:parent,b,q})
 }
 for(const r of ordered){
  const link=links.get(r.id)
  if(compact){
   const group=compactGroup(r,link)
   groups.append(group)
   known.set('r'+r.id,group.firstElementChild)
  }else{
   const b=cardButton(mapLabel(r),radioText(r),r.local?'server':'router','online',()=>openRouter(r))
   add(b,'r'+r.id,link.level,link.parent&&known.get('r'+link.parent.id),link.q)
  }
 }
 for(const r of routers){
  const parent=known.get('r'+r.id)
  if(!parent){
   other.append(cardButton(mapLabel(r),tr('Route unknown','Route onbekend'),'router','unknown',()=>openRouter(r)))
   continue
  }
  for(const c of r.children){
   const n=children.get(c)
   const router=inventory.find(item=>c.key&&item.key===c.key)
   const label=n?.name||router?.name||tr('Thread device','Thread-apparaat')
   const detail=n?product(n):router?tr('Not routing','Stuurt geen verkeer door'):tr('Identity unknown','Naam onbekend')
   const open=n?()=>openNode(n):()=>openRouter(r)
   const key=n?'d'+n.id:'c'+c.rloc
   const q=c.neighborAge>=75?0:c.quality||0
   if(compact){
    const row=compactRow(n,label,q,open,key)
    row.title=detail+' · '+quality(q)
    parent.parentElement.append(row)
    known.set(key,row)
   }else add(cardButton(label,detail,n?iconFor(n):'device',n?'online':'unknown',open),key,links.get(r.id).level+1,parent,q)
  }
 }
 for(const d of waiting){
  const info=association(d)?tr('Route unknown','Route onbekend'):deviceInfo(d)
  const b=cardButton(d.name,info,iconFor(d),d.online?'unknown':'offline',()=>openNode(d))
  b.dataset.mapId='d'+d.id
  known.set(b.dataset.mapId,b)
  other.append(b)
 }
 if(!compact)drawBranches(area,layers,edges)
 if(selected)known.get(selected)?.focus({preventScroll:true})
 const n=nodes.length===1&&nodes[0],hit=n&&association(n)
 let note=tr('Select a device for readings and connection details.','Kies een apparaat voor metingen en verbindingsgegevens.')
 if(hit?.c&&links.has(hit.r.id))note=n.name+tr(' is connected to ',' is verbonden met ')+mapLabel(hit.r)+' · '+quality(hit.c.quality)
 if(waiting.length)note=tr('Devices without a confirmed route are shown below.','Apparaten zonder bevestigde route staan hieronder.')
 if(!mesh.complete)note=tr('Some connections could not be verified.','Enkele verbindingen konden niet worden bevestigd.')
 set('mapNote',note)
 set('mapClock',tr('Updated ','Bijgewerkt om ')+clock(mesh.time))
}
function drawBranches(area,layers,edges){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('aria-hidden','true');area.append(svg)
 for(const group of layers){
  const col=el('div','','branch');col.append(...group);area.append(col)
 }
 area.classList.toggle('stacked',area.clientWidth<layers.length*225||area.clientWidth<570)
 const bounds=area.getBoundingClientRect()
 const mobile=area.classList.contains('stacked')
 for(const e of edges){
  const target=e.b
  if(!target)continue
  const p=e.a.getBoundingClientRect(),q=target.getBoundingClientRect()
  let x=p.right-bounds.left,y=p.top+p.height/2-bounds.top,X=q.left-bounds.left,Y=q.top+q.height/2-bounds.top
  const path=document.createElementNS(svg.namespaceURI,'path')
  const mid=(X+x)/2
  if(mobile)x=p.left-bounds.left
  const route=mobile?'H14 V'+Y:'C'+mid+' '+y+' '+mid+' '+Y+' '+X+' '+Y
  path.setAttribute('d','M'+x+' '+y+route+' L'+X+' '+Y)
  path.setAttribute('class','quality'+e.q)
  svg.append(path)
  if(mobile){
   const label=target.querySelector('.caption')
   label.append(el('small','↳ '+e.a.querySelector('strong').textContent,'routeVia'))
  }
 }
}
const card=byId('card'),body=byId('cardBody')
byId('closeCard').onclick=()=>card.close()
function detailLine(k,v){
 if(v==null||v==='')return
 const line=el('div','','infoLine');line.append(el('span',k),el('strong',String(v)));body.append(line)
}
function technical(parts){
 const d=el('details')
 d.append(el('summary',tr('Technical details','Technische details')),el('p',parts.filter(Boolean).join(' · ')))
 body.append(d)
}
function refreshCard(){
 if(!card.open||!card.dataset.ref||body.querySelector('form'))return
 const n=data?.matter?.nodes.find(d=>d.ref===card.dataset.ref)
 if(!n){card.close();return}
 const expanded=body.querySelector('details')?.open,focus=document.activeElement
 const active=body.contains(focus)?focus.tagName:null
 openNode(n)
 body.querySelector('details').open=!!expanded
 if(active)body.querySelector(active)?.focus({preventScroll:true})
}
function openNode(n){
 card.dataset.ref=n.ref||''
 set('cardName',n.name)
 body.replaceChildren(el('p',product(n)+' · '+(!statusAvailable?tr('Unknown','Onbekend'):n.online?'Online':'Offline')))
 const hit=association(n),m=n.metrics||{},stats=el('div','','values')
 for(const [label,value] of [[tr('Temperature','Temperatuur'),fmt(m.temperature,' °C')],[tr('Humidity','Luchtvochtigheid'),fmt(m.humidity,'%')]]){
  if(!value)continue
  const v=el('div');v.append(el('small',label),el('strong',value));stats.append(v)
 }
 if(stats.childElementCount)body.append(stats)
 detailLine(tr('Connected to','Verbonden met'),hit?mapLabel(hit.r):tr('Unknown','Onbekend'))
 if(hit?.c)detailLine(tr('Connection','Verbinding'),quality(hit.c.quality))
 detailLine(tr('Battery','Batterij'),fmt(m.battery,'%'))
 if(n.observed)detailLine(tr('Last observed reading change','Laatste waargenomen wijziging'),new Date(n.observed).toLocaleString(nl?'nl-NL':'en-GB'))
 if(!statusAvailable||!n.online)body.append(el('p',tr('Last known readings.','Laatst bekende meetwaarden.')))
 const syncInfo={
  pending:tr('Name saved here. Waiting for Home Assistant to confirm.','Naam hier opgeslagen. Wacht op bevestiging van Home Assistant.'),
  cached:tr('Last confirmed name. Waiting for Home Assistant.','Laatst bevestigde naam. Wacht op Home Assistant.'),
  conflict:tr('The name changed in Home Assistant as well. Its name was kept.','De naam is ook in Home Assistant gewijzigd. Die naam is aangehouden.'),
  linked:tr('Name synced with Home Assistant','Naam gesynchroniseerd met Home Assistant')
 }
 if(n.sync)body.append(el('p',syncInfo[n.sync]))
 else if(n.fromHA&&!n.alias)body.append(el('p',tr('Name from Home Assistant','Naam uit Home Assistant')))
 technical(['Matter '+n.id,hit?.c?.rloc,fmt(hit?.c?.rssi,' dBm'),hit?.c?.quality?hit.c.quality+'/3':'',n.vendor,n.model])
 const rename=el('button',tr('Rename','Hernoemen'))
 rename.onclick=()=>{
  const input=el('input');input.maxLength=64;input.value=n.name;input.required=true
  input.setAttribute('aria-label',tr('Device name','Apparaatnaam'))
  const form=el('form'),buttons=el('div','','actions'),reset=el('button',tr('Use default','Standaardnaam')),save=el('button',tr('Save name','Naam opslaan'),'primary')
  reset.type='button';reset.disabled=!(n.alias||n.sync)
  const error=el('p')
  async function submit(name){
   save.disabled=reset.disabled=true
   try{await action({action:'rename-device',ref:n.ref,name,version:n.nameVersion});card.close();await refresh();const updated=data?.matter?.nodes.find(d=>d.ref===n.ref);if(updated?.sync&&!card.open)openNode(updated)}
   catch(e){error.textContent=tr('Could not save. Check the name and reopen the device to see the current name.','Opslaan mislukt. Controleer de naam en open het apparaat opnieuw voor de actuele naam.')}
   finally{save.disabled=false;reset.disabled=!(n.alias||n.sync)}
  }
  form.onsubmit=e=>{e.preventDefault();if(input.value.trim())submit(input.value.trim())}
  reset.onclick=()=>submit('')
  buttons.append(reset,save)
  form.append(el('p',n.sync?tr('Changes the device name here and in Home Assistant. Entity IDs stay the same. Use default clears the custom name in both.','Wijzigt de apparaatnaam hier en in Home Assistant. Entiteits-ID’s blijven gelijk. Standaardnaam wist de aangepaste naam in beide.'):tr('No two-way connection yet. This name is local until Home Assistant supplies its name.','Nog geen tweerichtingskoppeling. Deze naam is lokaal tot Home Assistant een naam doorgeeft.')),input,error,buttons)
  body.replaceChildren(form);input.select()
 }
 body.append(rename)
 if(!card.open)card.showModal()
}
function openRouter(r){
 delete card.dataset.ref
 set('cardName',mapLabel(r));body.replaceChildren(el('p',radioText(r)))
 detailLine('Status',r.unconfirmed?tr('Unknown','Onbekend'):'Online')
 detailLine(tr('Connected devices','Verbonden apparaten'),r.children.map(c=>attachedName(c)||tr('Thread device','Thread-apparaat')).join(', ')||tr('None reported','Geen gemeld'))
 const device=data?.matter?.nodes.find(n=>association(n)?.r===r&&!association(n).c)
 if(device){
  const show=el('button',device.name);show.onclick=()=>{card.close();openNode(device)};body.append(show)
 }
 technical([r.leader?'Leader':'Router',r.rloc,fmt(r.rssi,' dBm')])
 const rec=inventory.find(item=>item.key===r.key)
 if(rec){
  const rename=el('button',tr('Rename','Hernoemen'));rename.onclick=()=>{card.close();renameDevice(rec)};body.append(rename)
 }
 const link=el('button',tr('Connection details','Verbindingsdetails'))
 link.onclick=()=>{card.close();selectedRouter=r.id;location.hash='technical';drawMesh()}
 body.append(link);card.showModal()
}
function summary(){
 if(!data)return
 const nodes=data.matter?.nodes||[]
 const up=nodes.filter(n=>n.online).length+inventory.filter(r=>r.state==='online').length
 const all=inventory.length+nodes.length
 const known=inventoryReady&&inventory.length&&statusAvailable&&data.matter&&connected(data.thread)&&!inventory.some(r=>r.state==='unconfirmed')
 const ok=known&&up===all
 const box=byId('summary')
 box.classList.toggle('healthy',!!ok)
 box.textContent=!known?tr('Checking connections…','Verbindingen controleren…'):
 (ok?tr('All online','Alles online'):up+' / '+all+' online')+' · '+inventory.length+' router'+(inventory.length===1?'':'s')+' · '+nodes.length+tr(nodes.length===1?' device':' devices',nodes.length===1?' apparaat':' apparaten')
 if(inventory.some(r=>r.state==='offline'||r.role==='Child')){
  box.classList.remove('healthy')
  const a=el('a',tr('Check router status →','Controleer de routers →'));a.href='#devices'
  box.append(' · ',a)
 }
}
