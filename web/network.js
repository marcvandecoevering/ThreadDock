let mesh=null,selectedRouter=null,scanning=false,building=false,testing=false,downloadReady=false,wasAttached=false
const guide=byId('routerDialog')
const routerLabel=r=>r.alias||(r.local?'This server':'Router '+r.id)
function networkStatus(d){
 const t=d.thread
 set('meshTitle',connected(t)?t.name+' · Channel '+t.channel:'No attached network')
 set('buildNetwork',!connected(t)?'Connect a Thread network in Getting started first.':!d.builder?
  'Template unavailable. See the full guide to prepare the server.':'Standalone Thread router for '+t.name+' on channel '+t.channel+'.')
 downloadReady=!!d.builder&&connected(t)
 checkBuild()
 if(!connected(t)&&mesh){mesh=null;drawMesh()}
 if(connected(t)&&!wasAttached&&!mesh)loadMesh()
 wasAttached=connected(t)
}
function checkBuild(){
 byId('makeFirmware').disabled=!downloadReady||!byId('privateFile').checked||building
 byId('pinHint').textContent='GPIO3 low · GPIO14 '+(byId('antenna').value==='external'?'high':'low')
}
byId('privateFile').onchange=checkBuild
byId('antenna').onchange=()=>{byId('buildResult').textContent='';checkBuild()}
byId('addRouter').onclick=()=>{
 byId('privateFile').checked=false;byId('buildResult').textContent=''
 checkBuild();guide.showModal()
}
byId('closeRouter').onclick=()=>guide.close()
byId('seeMap').onclick=()=>{guide.close();loadMesh()}
byId('makeFirmware').onclick=async()=>{
 if(!downloadReady||!byId('privateFile').checked||building)return
 building=true;checkBuild()
 const antenna=byId('antenna').value
 byId('antenna').disabled=true
 const status=byId('buildResult')
 status.textContent='Checking the active network and preparing the image…'
 try{
  const res=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json','X-ThreadDock':'1'},
    body:JSON.stringify({action:'firmware',antenna,confirm:true}),signal:AbortSignal.timeout(16000)})
  if(!res.ok||res.headers.get('Content-Type')!=='application/octet-stream')throw Error()
  const file=await res.blob()
  if(file.size<65536||file.size!==Number(res.headers.get('Content-Length')))throw Error()
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='td-extender-'+antenna+'-private.bin'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  status.textContent='Download requested. Use this file only on your second XIAO.'
 }catch{status.textContent='Build failed. Check the template and active network, then try again.'}
 finally{building=false;byId('privateFile').checked=false;byId('antenna').disabled=false;checkBuild()}
}
function drawMap(){
 const area=byId('map')
 area.replaceChildren()
 if(!mesh){area.append(el('div',scanning?'Reading Thread links…':'No current map','mapEmpty'));return}
 const {routers,edges}=mesh
 const width=Math.max(230,area.clientWidth),n=routers.length
 const columns=Math.max(1,Math.min(n,Math.floor(width/147)))
 const rows=Math.ceil(n/columns),height=Math.max(205,rows*124+36)
 const points=new Map()
 routers.forEach((r,i)=>{
  const row=Math.floor(i/columns),size=Math.min(columns,n-row*columns)
  points.set(r.id,{x:width*((i%columns)+0.5)/size,y:height*(row+0.5)/rows})
 })
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('width','100%');svg.setAttribute('height',height);svg.setAttribute('aria-hidden','true')
 area.append(svg)
 for(const edge of edges){
  const a=points.get(edge.a),b=points.get(edge.b)
  if(!a||!b)continue
  const path=document.createElementNS(svg.namespaceURI,'path')
  const curve=a.y===b.y&&Math.abs(a.x-b.x)>width/columns+1
  const d=curve?' Q '+(a.x+b.x)/2+' '+(a.y-118)+' ':' L '
  path.setAttribute('d','M '+a.x+' '+(a.y-18)+d+b.x+' '+(b.y-18))
  path.setAttribute('class','quality'+edge.q);svg.append(path)
 }
 for(const r of routers){
  const p=points.get(r.id),btn=el('button','','routerNode'+(r.local?' here':''))
  btn.title=routerLabel(r)
  btn.style.left=p.x+'px';btn.style.top=p.y+'px'
  btn.setAttribute('aria-pressed',String(selectedRouter===r.id))
  btn.append(el('span',String(r.id)),el('strong',routerLabel(r)),el('small',(r.leader?'Leader':'Router')+' · '+r.rloc))
  if(r.children.length)btn.append(el('em','+'+r.children.length+' child'+(r.children.length===1?'':'ren')))
  btn.onclick=()=>selectRouter(r.id)
  area.append(btn)
 }
}
function selectRouter(id){
 set('pathResult','');selectedRouter=id;drawMesh()
}
function drawMesh(){
 const list=byId('routerList'),detail=byId('routeDetail')
 list.replaceChildren();detail.replaceChildren()
 const n=mesh?.routers.length||0
 set('meshCount',String(n))
 set('mapClock',mesh?'Sampled '+clock(mesh.time):'')
 set('mapSummary',mesh?n+' router'+(n===1?'':'s')+' · '+mesh.edges.length+' measured link'+(mesh.edges.length===1?'':'s'):'Thread topology')
 if(!mesh){
  drawMap()
  detail.append(el('p','Connect your radio and wait for an active Thread network.'))
  return
 }
 const routers=mesh.routers
 const selected=routers.find(r=>r.id===selectedRouter)||routers[0]
 selectedRouter=selected.id
 drawMap()
 for(const r of routers){
  const btn=el('button','','routerRow between')
  btn.setAttribute('aria-pressed',String(selected.id===r.id))
  const title=el('div',routerLabel(r))
  title.append(el('small',(r.leader?'Leader':'Router')+' · '+r.rloc+(r.suffix?' · …'+r.suffix:'')))
  btn.append(title,el('span',r.local?'Local':r.unconfirmed?'Unconfirmed':r.rssi!=null?r.rssi+' dBm':r.direct?'Direct':r.via!=null?'Via '+r.via:'Unknown'))
  btn.onclick=()=>selectRouter(r.id)
  list.append(btn)
 }
 const r=selected
 detail.append(el('div','ROUTE DIAGNOSTICS','label'),el('h2',routerLabel(r)+(r.border||r.local?' · Border router':'')))
 const via=routers.filter(x=>x.via===r.id&&!x.direct)
 const links=mesh.edges.filter(e=>e.a===r.id||e.b===r.id).map(e=>'R'+(e.a===r.id?e.b:e.a)+' · '+e.q+'/3')
 const info=(key,value)=>row('routeDetail',key,'',el('small',value))
 if(!r.local){
  info('Path from server',r.unconfirmed?'Unconfirmed':r.direct?'Direct':r.via!=null?'Via R'+r.via:'Unconfirmed')
  if(r.direct)info('Quality in / out',(r.in||'–')+' / '+(r.out||'–'))
  info('Path cost',String(r.cost||'–'))
 }
 info('Adjacent routers',links.join('   /   ')||'None reported')
 info('Next hop for',via.map(v=>'R'+v.id).join(', ')||'None reported')
 info('Attached children',r.reported||r.children.length?String(r.children.length):'Unknown')
 if(!r.local)detail.append(el('p',via.length||r.children.length?
  'A downstream route is visible. Test a child to check delivery.':'No downstream route reported. A router can be idle.'))
 if(r.local&&!r.children.length&&routers.length===1)detail.append(el('p','Only the border router is visible. Use Add router to prepare a second XIAO.'))
 for(const child of r.children){
  const btn=el('button','Test path')
  const label=child.rloc+(child.full?' · Full device':' · Child')
  row('routeDetail',label,'Link quality '+(child.quality?child.quality+'/3':'unknown')+(child.rssi!=null?' · '+child.rssi+' dBm':''),r.local?el('small','Local'):btn)
  btn.onclick=async()=>{
   if(testing)return
   testing=true;btn.disabled=true;set('pathResult','Sending one echo request to '+child.rloc+'…')
   try{set('pathResult',await action({action:'test-child',child:child.rloc}))}
   catch(e){set('pathResult',e.message)}
   finally{testing=false;btn.disabled=false}
  }
 }
}
async function loadMesh(){
 if(scanning||testing||location.hash!=='#network')return
 scanning=true;byId('scanMesh').disabled=true
 if(!mesh)drawMap()
 set('mapNote','Reading OpenThread router and neighbor tables…')
 try{
  const res=await fetch('/api/mesh',{signal:AbortSignal.timeout(24000)})
  if(!res.ok)throw Error()
  const next=await res.json()
  if(!next.routers?.length)throw Error()
  mesh=next
  set('mapNote',mesh.complete?'Select a router to inspect its links and children.':'Partial results. Some routers did not report their links or children.')
 }catch{mesh=null;set('mapNote','Map unavailable. Check your radio and retry after startup.')}
 finally{scanning=false;byId('scanMesh').disabled=false;drawMesh()}
}
byId('scanMesh').onclick=loadMesh
setInterval(loadMesh,30000)
window.addEventListener('resize',()=>{if(mesh&&location.hash==='#network')drawMap()})
let removing=false
function usbCommands(){
 const python=byId('usbOS').value
 const script=python+' threaddock_usb.py '
 const ip=setupStatus?.ip
 const server=ip&&/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)?' --server '+ip:''
 set('usbCmd',[python+' -m pip install pyserial==3.5'+(removing?' esptool==5.7.0':''),script+'status',script+(removing?'remove':'join'+server)].join('\n'))
 set('copyUsb','Copy commands')
}
function usbGuide(remove){
 guide.close()
 removing=remove
 byId('ticketGuide').hidden=remove
 set('ticket','')
 byId('usbRemoveNote').hidden=!remove
 byId('usbFlash').hidden=remove
 set('usbTitle',remove?'Remove router':'Join after flashing')
 set('usbIntro',remove?'Use physical USB access to reset your own extender. The map updates automatically as old routes expire.':'The public firmware starts empty. Send the network to the board once over USB before using a wall charger.')
 set('usbCondition',remove?'Check the port and type the exact REMOVE phrase only for the intended board. Cancel with Ctrl+C.':'Continue only for READY. Check the network and port, then type JOIN. SAVED confirms the write.')
 set('usbLast',remove?'3. Check for READY':'3. Check the network map')
 set('usbWhat',remove?'Power-cycle the board and run status again. An empty board reports READY. Use USB setup to join another network.':'Power-cycle near the border router. Allow a few minutes. Look for a new router or attached child. If both boards are leaders, bring them closer and check again.')
 usbCommands()
 byId('usbDialog').showModal()
}
byId('usbOS').onchange=usbCommands
byId('usbSetup').onclick=byId('alreadyFlashed').onclick=()=>usbGuide(false)
byId('removeRouter').onclick=()=>usbGuide(true)
byId('usbDialog').onclose=()=>set('ticket','')
byId('closeUsb').onclick=()=>byId('usbDialog').close()
byId('usbMap').onclick=()=>{byId('usbDialog').close();loadMesh()}
byId('copyUsb').onclick=async()=>{
 const content=byId('usbCmd').textContent
 try{await navigator.clipboard.writeText(content)}
 catch{
  const area=el('textarea')
  area.value=content;byId('usbDialog').append(area);area.select()
  const ok=document.execCommand('copy');area.remove()
  if(!ok){set('copyUsb','Select the lines above to copy');return}
 }
 set('copyUsb','Copied')
}
