import {radioPage} from './radio.mjs'
import {equipment} from './equipment.mjs'
import {registry} from './routers.mjs'
import {lookup} from './mesh-client.mjs'
import {loadTemplate} from './firmware.mjs'
import {rpc,activeForBuild,perform,datasetInfo,ActionError} from './actions.mjs'
import http from 'node:http'
import https from 'node:https'
import {security,credentials} from './access.mjs'
import {readFileSync as read,existsSync} from 'node:fs'
import {isIPv4} from 'node:net'
import {hostname} from 'node:os'
const buildFirmware=loadTemplate()
const env=process.env, ip=env.LAN_IP, nic=env.BACKBONE_IF, port=8585
if(!isIPv4(ip)||ip==='0.0.0.0'||!nic||!/^[-\w.]+$/.test(nic))throw Error('LAN_IP / BACKBONE_IF')
const host=(env.SERVER_HOSTNAME||hostname()).trim().toLowerCase()
const serverName=env.SERVER_NAME?.trim()||env.SERVER_HOSTNAME?.trim()||hostname()||'Local server'
const allowedHosts=new Set(['localhost','127.0.0.1',ip])
if(/^[a-z0-9][a-z0-9_.-]*$/.test(host)&&!isIPv4(host)){
 allowedHosts.add(host)
 if(!host.includes('.'))allowedHosts.add(host+'.local')
}
const files=new Map(['index.html','app.js','style.css','mark.svg','setup.js','vendor/jsQR.js','network.js','design.css','ui.js','language.js'].map((name,i)=>['/'+name, [read(new URL(name,import.meta.url)),['text/html','text/javascript','text/css','image/svg+xml','text/javascript','text/javascript','text/javascript','text/css','text/javascript','text/javascript'][i]]]))
const text=v=>String(v??'').replace(/[\x00-\x1f]/g,'').slice(0,100)
async function matter(){
 try{
  const {info,result}=await rpc(ip,'get_nodes',{},4200)
  const nodes=result.map(n=>devices.describe(n))
  return {version:text(info.sdk_version),nodes,bluetooth:info.bluetooth_enabled===true,credentials:info.thread_credentials_set===true}
 }catch{return null}
}
async function thread(){
 try{
  const r=await fetch('http://127.0.0.1:8586/node',{signal:AbortSignal.timeout(3200)})
  if(!r.ok)return null
  const n=await r.json()
  const state=n.state??n.State
  if(typeof state!=='string'||!state)return null
  const meta=await datasetInfo().catch(()=>({configured:null}))
  return {...meta,state:text(state),name:text(n.networkName??n.NetworkName),channel:text(meta.channel??n.channel??n.Channel),
   rloc:text(n.rloc16??n.Rloc16),routers:text(n.routerCount??n.RouterCount??n.NumOfRouter??n.NumOfRouters),
   version:text(n.version??n.Version)}
 }catch{return null}
}
function setting(key){try{return read('/proc/sys/net/'+key,'utf8').trim()}catch{return ''}}
const checks=()=>({
 'USB radio':existsSync('/dev/ttyUSB0'),'TUN interface':existsSync('/dev/net/tun'),
 'LAN interface':existsSync('/sys/class/net/'+nic),
 'IPv6 on LAN':setting('ipv6/conf/'+nic+'/disable_ipv6')==='0',
 'IPv6 forwarding':setting('ipv6/conf/all/forwarding')==='1',
 'IPv4 forwarding':setting('ipv4/ip_forward')==='1',
 'Router advertisements':setting('ipv6/conf/'+nic+'/accept_ra')==='2',
 'IPv6 route prefix':Number(setting('ipv6/conf/'+nic+'/accept_ra_rt_info_max_plen'))>=64
})
let cache,events=[],previous={}
async function sample(){
 const [t,m]=await Promise.all([thread(),matter()])
 const time=Date.now(),state={'Thread':t?.state||'no response','Matter':m?'connected':'no response'}
 for(const n of m?.nodes||[])state['Node '+n.id]=n.online?'online':'offline'
 for(const [k,v] of Object.entries(state))if(previous[k]!==v)events.unshift({time,k,v})
 previous=state;events.length=Math.min(80,events.length)
 cache={builder:!!buildFirmware,ip,nic,serverName,time,thread:t,matter:m,checks:checks(),events}
}
async function loop(){try{await sample()}catch(e){console.error(e.message)}setTimeout(loop,10000)}
loop()
const directory=env.THREADDOCK_DASHBOARD||'/dashboard'
const devices=equipment(directory)
const names=existsSync(directory)?registry(directory):null
// Only isolated test fixtures bind loopback. LAN installations always use TLS.
const testOnly=ip.startsWith('127.')&&env.THREADDOCK_TEST==='loopback'
const tls=testOnly?null:credentials(directory,ip)
const gate=tls&&security(directory,ip,env,tls)
for(const name of ['login.html','access.js']){
 files.set('/'+name,[read(new URL(name,import.meta.url)),name.endsWith('.html')?'text/html':'text/javascript'])
}
let pending
function scan(){
 if(pending)return pending
 pending=lookup('mesh').then(mesh=>{
  if(!mesh.routers?.[0]?.local||mesh.routers[0].rloc!==cache?.thread?.rloc?.toLowerCase())throw Error('No current topology')
  names?.observe(mesh)
  const devices=names?.list().routers||[]
  for(const r of mesh.routers){
   const item=devices.find(d=>d.key===r.key)
   r.alias=item?.alias||''
   if(item)r.rssi=item.rssi
   if(item?.state==='unconfirmed'||(!item&&!r.local&&!r.reported)){
    r.unconfirmed=true
    r.rssi=null
    mesh.edges=mesh.edges.filter(e=>e.a!==r.id&&e.b!==r.id)
   }
  }
  return mesh
 }).finally(()=>{pending=null})
 return pending
}
if(names){
 const poll=()=>{if(['leader','router'].includes(cache?.thread?.state))scan().catch(()=>{})}
 setTimeout(poll,3500)
 setInterval(poll,30000)
}
let busy=false
async function action(req,res){
 const send=(status,message)=>res.writeHead(status).end(JSON.stringify({message}))
 res.setHeader('Content-Type','application/json')
 if(req.headers.origin!==(tls?'https://':'http://')+req.headers.host||req.headers['x-threaddock']!=='1'||req.headers['content-type']!=='application/json')
  return send(403,'Use the local ThreadDock dashboard.')
 if(busy)return send(409,'Another request is running. Please wait.')
 busy=true
 try{
  let body=''
  for await(const chunk of req){
   body+=chunk
   if(body.length>2048)return send(413,'Input too long.')
  }
  let input
  try{input=JSON.parse(body)}catch{return send(400,'Invalid request.')}
  if(input?.action==='forget-router'){
   if(!names||input.confirm!==true||typeof input.key!=='string')return send(400,'Confirm an offline extender.')
   try{names.forget(input.key)}catch{return send(409,'Refresh Devices and verify this extender is offline.')}
   return send(200,'Local record forgotten. The board still has its network credentials.')
  }
  if(input?.action==='rename-device'){
   try{devices.rename(input.ref,input.name,cache?.matter?.nodes,input.version)}
   catch{return send(400,'Check the device and name.')}
   await sample()
   return send(200,'Device name saved.')
  }
  if(input?.action==='rename-router'){
   if(!names)return send(503,'Router storage unavailable.')
   try{names.rename(input.key,input.name)}
   catch{return send(400,'Use a unique name of up to 64 characters. Check the selected router and storage.')}
   return send(200,'Router name saved.')
  }
  if(input?.action==='firmware'){
   if(!buildFirmware)return send(503,'Install the XIAO firmware template first.')
   if(input.confirm!==true||!['external','internal'].includes(input.antenna))return send(400,'Confirm the antenna and file protection first.')
   const bytes=buildFirmware(await activeForBuild(thread),input.antenna)
   res.setHeader('Content-Type','application/octet-stream')
   res.setHeader('Content-Disposition','attachment; filename="td-extender-'+input.antenna+'-private.bin"')
   res.setHeader('Content-Length',bytes.length)
   return res.end(bytes)
  }
  if(input?.action==='test-child'){
   if(typeof input.child!=='string'||!/^0x[0-9a-f]{4}$/.test(input.child))return send(400,'Select a child.')
   const r=await lookup(input.child)
   if(typeof r.reply!=='boolean')return send(409,'Refresh the map and wait ten seconds before retrying.')
   return send(200,r.reply?'Reply received from '+input.child+' via its Thread parent.':'No reply from '+input.child+'. A sleepy device can miss a request. Wake it and retry.')
  }
  const result=await perform(input,ip,thread)
  if(input.action!=='check')await sample()
  send(200,result.message)
 }catch(e){send(400,e instanceof ActionError?e.message:'Request failed. Check Diagnostics before retrying.')}
 finally{busy=false}
}
async function handle(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://raw.githubusercontent.com/marcvandecoevering/ThreadDock/main/Dockerfile; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 if(!allowedHosts.has(req.headers.host?.split(':')[0].toLowerCase()))return res.writeHead(403).end()
 if(req.method==='POST'&&req.url==='/api/display-names'){
  // Only accept the configured HA peer over TLS. Browser clients never write this feed.
  if(!tls||!env.HA_IP||req.socket.remoteAddress!==env.HA_IP||req.headers.origin||
    req.headers['x-threaddock']!=='inventory'||req.headers['content-type']!=='application/json')
   return res.writeHead(403).end()
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){
   raw+=chunk
   if(raw.length>320000)return res.writeHead(413).end()
  }
  try{
   const {instance,items,sync}=JSON.parse(raw)
   if(!names||instance!==names.list().instance)throw Error()
   if(sync===2){
    const nodes=cache&&Date.now()-cache.time<35000?cache.matter?.nodes:null
    const updates=devices.updateHA(items,nodes,true)
    return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({updates}))
   }
   devices.updateHA(items)
  }catch{return res.writeHead(400).end()}
  return res.writeHead(204).end()
 }
 if(radioPage(req,res))return
 if(gate&&await gate(req,res,async()=>({thread:await thread(),dataset:await activeForBuild(thread)})))return
 if(req.method==='POST'&&req.url==='/api/action')return action(req,res)
 if(req.method!=='GET')return res.writeHead(405).end()
 const path=req.url.split('?')[0]
 if(path==='/api/mesh'){
  res.setHeader('Content-Type','application/json')
  scan().then(mesh=>res.writeHead(200).end(JSON.stringify(mesh))).catch(()=>res.writeHead(503).end('{}'))
  return
 }
 if(path==='/api/routers'){
  res.setHeader('Content-Type','application/json')
  res.writeHead(names?200:503).end(JSON.stringify(names?.list()||{}))
  return
 }
 if(path==='/api/status'||path==='/health'){
  const ok=cache&&Date.now()-cache.time<35000
  const health=ok&&cache.thread&&cache.matter
  res.setHeader('Content-Type','application/json')
  if(path==='/health')return res.writeHead(health?200:503).end(JSON.stringify({ready:!!health}))
  return res.writeHead(ok?200:503).end(JSON.stringify(ok?cache:{}))
 }
 const item=files.get(path==='/'?'/index.html':path)
 if(!item)return res.writeHead(404).end()
 res.setHeader('Content-Type',item[1]+'; charset=utf-8');res.end(item[0])
}
const server=tls?https.createServer(tls):http.createServer()
server.on('request',(req,res)=>handle(req,res).catch(()=>{
 if(!res.headersSent)res.writeHead(500)
 res.end()
}))
server.listen(port,ip,()=>console.log('ThreadDock '+(tls?'https://':'http://')+ip+':8585'))
