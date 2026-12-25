const $=id=>document.getElementById(id),set=(id,s)=>$(id).textContent=s
const links=[...document.querySelectorAll('nav a')]
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 4h13v13H3z M8 17v4 M5 21h6 M15 10h6v11h-6z','M2 12h5l3-8 4 16 3-8h5','M4 5v5h5 M4 10a9 9 0 1 1 1 7 M12 7v5l4 2','M10 14l4-4 M7 12l-2 2a4 4 0 0 0 6 6l3-3 M17 12l2-2a4 4 0 0 0-6-6l-3 3']
icons.splice(2,0,'M9 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M2 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M16 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M11 8l-5 7m7-7 5 7M8 18h8')
icons.push('M5 3h14v18H5z M8 8l2 2 5-4 M8 14h8 M8 17h5')
links.forEach((a,i)=>a.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'))
function route(){
 const a=links.find(a=>a.hash===location.hash)||links[0]
 links.forEach(l=>{l.classList.toggle('active',a===l);$(l.hash.slice(1)).hidden=a!==l&&!(a===links[0]&&l===links[1])})
 const network=a.hash==='#network'
 $('addRouter').hidden=!network
 document.querySelector('header [data-add]').hidden=network
 if(network)loadMesh()
 set('title',a.textContent);window.scrollTo(0,0)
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
function devices(){
 const nodes=data?.matter?.nodes
 $('list').replaceChildren()
 set('count',nodes?nodes.filter(n=>n.online).length+' / '+nodes.length:'–')
 const matches=(nodes||[]).filter(n=>(!$('filter').value||$('filter').value===String(n.online))&&[n.name,n.vendor,n.model,n.id].join(' ').toLowerCase().includes($('search').value.toLowerCase()))
 for(const n of matches)row('list',n.name,[n.vendor,n.model!==n.name?n.model:'','Node '+n.id].filter(Boolean).join(' · '),pill(n.online,n.online?'Online':'Offline'))
 if(!matches.length)$('list').append(el('p',!nodes?'Waiting for Matter.js…':nodes.length?'No matching devices.':'No devices yet. Select Add device to pair your first Matter device.'))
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
 set('nic',d.nic+' · '+d.ip);$('matter').href='http://'+d.ip+':5580/'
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
 devices();updateSetup(d);networkStatus(d)
}
async function refresh(){
 try{const r=await fetch('/api/status',{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error();render(await r.json());$('alert').hidden=true}
 catch{$('alert').hidden=false;set('alert',data?'Connection lost. Showing the last known status.':'Waiting for the first status update…')}
}
$('refresh').onclick=refresh;route();refresh();setInterval(refresh,10000)
