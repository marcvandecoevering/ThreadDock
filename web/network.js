let mesh=null,selectedRouter=null,scanning=false,building=false,testing=false,downloadReady=false,wasAttached=false
const guide=byId('routerDialog')
const routerLabel=r=>r.alias||(r.local?tr('This server',"Deze server"):'Router '+r.id)
function networkStatus(d){
 const t=d.thread
 set('meshTitle',connected(t)?t.name+tr(' · Channel '," · Kanaal ")+t.channel:tr('No attached network',"Geen netwerk verbonden"))
 set('buildNetwork',!connected(t)?tr('Connect a Thread network in Getting started first.',"Verbind eerst een netwerk via Aan de slag."):!d.builder?
  tr('Template unavailable. See the full guide to prepare the server.',"Sjabloon ontbreekt. Zie de uitgebreide handleiding."):tr('Standalone Thread router for ',"Zelfstandige Thread-router voor ")+t.name+tr(' on channel '," op kanaal ")+t.channel+'.')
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
byId('seeMap').onclick=()=>{guide.close();location.hash='network';loadMesh()}
byId('makeFirmware').onclick=async()=>{
 if(!downloadReady||!byId('privateFile').checked||building)return
 building=true;checkBuild()
 const antenna=byId('antenna').value
 byId('antenna').disabled=true
 const status=byId('buildResult')
 status.textContent=tr('Checking the active network and preparing the image…',"Netwerk controleren en firmware maken…")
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
  status.textContent=tr('Download requested. Use this file only on your second XIAO.',"Download aangevraagd. Gebruik het bestand alleen op het tweede bordje en verwijder het na installatie.")
 }catch{status.textContent=tr('Build failed. Check the template and active network, then try again.',"Maken mislukt. Controleer het sjabloon en probeer opnieuw.")}
 finally{building=false;byId('privateFile').checked=false;byId('antenna').disabled=false;checkBuild()}
}
function selectRouter(id){
 set('pathResult','');selectedRouter=id;drawMesh()
}
function drawMesh(){
 const list=byId('routerList'),detail=byId('routeDetail')
 list.replaceChildren();detail.replaceChildren()
 const n=mesh?.routers.length||0
 set('meshCount',String(n))
 set('mapClock',mesh?tr('Sampled ',"Gemeten om ")+clock(mesh.time):'')
 set('mapSummary',mesh?n+' router'+(n===1?'':'s')+' · '+mesh.edges.length+' measured link'+(mesh.edges.length===1?'':'s'):'Thread topology')
 if(!mesh){
  drawMap()
  detail.append(el('p',tr('Connect your radio and wait for an active Thread network.',"Sluit de radio aan en wacht op verbinding met het netwerk.")))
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
  btn.append(title,el('span',r.local?tr('Local',"Lokaal"):r.unconfirmed?tr('Unconfirmed',"Onbevestigd"):r.rssi!=null?r.rssi+' dBm':r.direct?'Direct':r.via!=null?'Via '+r.via:tr('Unknown',"Onbekend")))
  btn.onclick=()=>selectRouter(r.id)
  list.append(btn)
 }
 const r=selected
 detail.append(el('div',tr('ROUTE DIAGNOSTICS',"VERBINDING"),'label'),el('h2',routerLabel(r)+(r.border||r.local?tr(' · Border router'," · Borderrouter"):'')))
 const via=routers.filter(x=>x.via===r.id&&!x.direct)
 const links=mesh.edges.filter(e=>e.a===r.id||e.b===r.id).map(e=>'R'+(e.a===r.id?e.b:e.a)+' · '+e.q+'/3')
 const info=(key,value)=>row('routeDetail',key,'',el('small',value))
 if(!r.local){
  info(tr('Path from server',"Route vanaf server"),r.unconfirmed?tr('Unconfirmed',"Onbevestigd"):r.direct?'Direct':r.via!=null?'Via R'+r.via:tr('Unconfirmed',"Onbevestigd"))
  if(r.direct)info(tr('Quality in / out',"Kwaliteit in / uit"),(r.in||'–')+' / '+(r.out||'–'))
  info(tr('Path cost',"Routekosten"),String(r.cost||'–'))
 }
 info(tr('Adjacent routers',"Naburige routers"),links.join('   /   ')||tr('None reported',"Geen gemeld"))
 info(tr('Next hop for',"Volgende stap voor"),via.map(v=>'R'+v.id).join(', ')||tr('None reported',"Geen gemeld"))
 info(tr('Attached children',"Verbonden eindapparaten"),r.reported||r.children.length?String(r.children.length):tr('Unknown',"Onbekend"))
 if(!r.local)detail.append(el('p',via.length||r.children.length?
  tr('A downstream route is visible. Test a child to check delivery.',"Er is een route via deze router. Test de verbinding met een eindapparaat."):tr('No downstream route reported. A router can be idle.',"Geen vervolgroute gemeld. Een router kan tijdelijk ongebruikt zijn.")))
 if(r.local&&!r.children.length&&routers.length===1)detail.append(el('p',tr('Only the border router is visible. Use Add router to prepare a second XIAO.',"Alleen de eerste router is zichtbaar. Voeg een extra router toe via Apparaat toevoegen.")))
 for(const child of r.children){
  const btn=el('button',tr('Test path',"Test verbinding"))
  const label=(attachedName(child)||tr('Thread device','Thread-apparaat'))+' · '+child.rloc
  row('routeDetail',label,tr('Link quality ',"Verbindingskwaliteit ")+(child.quality?child.quality+'/3':'unknown')+(child.rssi!=null?' · '+child.rssi+' dBm':''),r.local?el('small',tr('Local',"Lokaal")):btn)
  btn.onclick=async()=>{
   if(testing)return
   testing=true;btn.disabled=true;set('pathResult',tr('Sending one echo request to ',"Eén testbericht naar ")+child.rloc+'…')
   try{set('pathResult',await action({action:'test-child',child:child.rloc}))}
   catch(e){set('pathResult',e.message)}
   finally{testing=false;btn.disabled=false}
  }
 }
}
async function loadMesh(){
 if(scanning||testing||(!['','#overview','#network','#technical','#devices'].includes(location.hash)&&!pair.open))return
 scanning=true;byId('scanMesh').disabled=true
 if(!mesh)drawMap()
 if(!mesh)set('mapNote',tr('Reading connections…','Verbindingen ophalen…'))
 try{
  const res=await fetch('/api/mesh',{signal:AbortSignal.timeout(24000)})
  if(!res.ok)throw Error()
  const next=await res.json()
  if(!next.routers?.length)throw Error()
  mesh=next
  updateGuide()
 }catch{mesh=null;set('mapNote',tr('Map unavailable. Check your radio and retry after startup.',"Kaart niet beschikbaar. Controleer de radio en probeer opnieuw."))}
 finally{scanning=false;byId('scanMesh').disabled=false;drawMesh();devices()}
}
byId('scanMesh').onclick=loadMesh
setInterval(loadMesh,30000)
window.addEventListener('resize',()=>{if(mesh)drawMap()})
let removing=false
function usbCommands(){
 const python=byId('usbOS').value
 const script=python+' threaddock_usb.py '
 const ip=setupStatus?.ip
 const server=ip&&/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)?' --server '+ip:''
 set('usbCmd',[python+' -m pip install pyserial==3.5'+(removing?' esptool==5.7.0':''),script+'status',script+(removing?'remove':'join'+server)].join('\n'))
 set('copyUsb',tr('Copy commands',"Opdrachten kopiëren"))
}
function usbGuide(remove){
 guide.close()
 removing=remove
 byId('ticketGuide').hidden=remove
 set('ticket','')
 byId('usbRemoveNote').hidden=!remove
 byId('usbFlash').hidden=remove
 set('usbTitle',remove?tr('Remove router',"Router verwijderen"):tr('Join after flashing',"Verbinden na installatie"))
 set('usbIntro',remove?tr('Use physical USB access to reset your own extender. The map updates automatically as old routes expire.',"Sluit je eigen extra router aan via USB om hem te wissen. De kaart wordt automatisch bijgewerkt."):tr('The public firmware starts empty. Send the network to the board once over USB before using a wall charger.',"Stuur na het flashen eenmalig de netwerkgegevens via USB naar het tweede bordje voordat je het op de oplader aansluit."))
 set('usbCondition',remove?tr('Check the port and type the exact REMOVE phrase only for the intended board. Cancel with Ctrl+C.',"Controleer de poort en typ de exacte REMOVE-tekst alleen voor het juiste bordje. Annuleer met Ctrl+C."):tr('Continue only for READY. Check the network and port, then type JOIN. SAVED confirms the write.',"Ga alleen bij READY verder. Controleer de poort en het netwerk en typ JOIN. SAVED bevestigt het opslaan."))
 set('usbLast',remove?tr('3. Check for READY',"3. Controleer of je READY ziet"):tr('3. Check the network map',"3. Controleer de netwerkkaart"))
 set('usbWhat',remove?tr('Power-cycle the board and run status again. An empty board reports READY. Use USB setup to join another network.',"Geef het bordje opnieuw voeding en controleer de status. READY betekent dat het leeg is."):tr('Power-cycle near the border router. Allow a few minutes. Look for a new router or attached child. If both boards are leaders, bring them closer and check again.',"Geef het bordje opnieuw voeding bij de eerste router en wacht enkele minuten. Controleer de kaart op een nieuwe router of een eindapparaat dat router wordt."))
 usbCommands()
 byId('usbDialog').showModal()
}
byId('usbOS').onchange=usbCommands
byId('usbSetup').onclick=byId('alreadyFlashed').onclick=()=>usbGuide(false)
byId('removeRouter').onclick=()=>usbGuide(true)
byId('usbDialog').onclose=()=>set('ticket','')
byId('closeUsb').onclick=()=>byId('usbDialog').close()
byId('usbMap').onclick=()=>{byId('usbDialog').close();location.hash='network';loadMesh()}
byId('copyUsb').onclick=async()=>{
 const content=byId('usbCmd').textContent
 try{await navigator.clipboard.writeText(content)}
 catch{
  const area=el('textarea')
  area.value=content;byId('usbDialog').append(area);area.select()
  const ok=document.execCommand('copy');area.remove()
  if(!ok){set('copyUsb',tr('Select the lines above to copy',"Selecteer de regels hierboven om te kopiëren"));return}
 }
 set('copyUsb',tr('Copied',"Gekopieerd"))
}
