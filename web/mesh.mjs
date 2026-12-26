import {createHash} from 'node:crypto'
export const identity=mac=>/^[0-9a-f]{16}$/i.test(mac)&&!/^(0{16}|f{16})$/i.test(mac)?createHash('sha256').update('ThreadDock:'+mac.toLowerCase()).digest('hex').slice(0,32):null
// Parse only radio facts needed by the dashboard. Never forward raw CLI output.
export const pipe='/run/td-mesh.sock'
const rows=s=>s.split(/\r?\n/).filter(l=>l.trim().startsWith('|')).map(l=>l.split('|').slice(1,-1).map(x=>x.trim()))
const valid=id=>Number.isInteger(id)&&id>=0&&id<63
const number=s=>/^-?\d+$/.test(s)?Number(s):null
const address=/^0x[0-9a-f]{4}$/i
export function parseMesh(table,neighbors,topology,local,leader,localMac){
 if(/^[0-9a-f]{4}$/i.test(local))local='0x'+local
 if(!address.test(local)||!valid(leader))throw Error('Missing local identity')
 const routers=[],edges=new Map()
 const rloc=local.toLowerCase(),self=Number(rloc)>>10
 for(const [id,r,next,cost,input,output,age,mac,link] of rows(table)){
  if(!valid(number(id))||!address.test(r)||Number(r)!==Number(id)*1024)continue
  const addr=+id===self&&identity(localMac)?localMac:mac
  routers.push({id:+id,rloc:r.toLowerCase(),local:+id===self,leader:+id===leader,
   direct:link==='1',via:valid(number(next))&&+next!==+id&&+next!==self?+next:null,
   cost:number(cost),in:number(input),out:number(output),age:number(age),children:[],rssi:null,
   key:identity(addr),suffix:identity(addr)?addr.slice(-6):null})
 }
 const index=new Map(routers.map(r=>[r.id,r]))
 if(!index.has(self)||index.get(self).rloc!==rloc)throw Error('Radio changed')
 const edge=(a,b,q)=>{
  if(a===b||!index.has(a)||!index.has(b)||!(q>0&&q<=3))return
  const key=[a,b].sort((a,b)=>a-b).join('/')
  const item=edges.get(key)||{a,b,q}
  item.q=Math.min(item.q,q)
  edges.set(key,item)
 }
 for(const r of routers)if(r.direct){edge(self,r.id,r.in);edge(r.id,self,r.out)}
 let parent
 for(const line of topology.split(/\r?\n/).map(x=>x.trim())){
  const header=line.match(/^id:(\d+)\s+rloc16:(0x[0-9a-f]{4})/i)
  if(header){
   parent=index.get(+header[1])
   if(parent?.rloc!==header[2].toLowerCase()){parent=null;continue}
   const extended=line.match(/\bext-addr:([0-9a-f]{16})\b/i)?.[1]
   if(!parent.key&&identity(extended)){
    parent.key=identity(extended)
    parent.suffix=extended.slice(-6)
   }
   parent.reported=true
   parent.border=/ - br\b/.test(line)
   continue
  }
  if(!parent)continue
  const link=line.match(/^([123])-links:\{\s*([\d\s]+)\}/)
  if(link)for(const id of link[2].trim().split(/\s+/))edge(parent.id,+id,+link[1])
  const child=line.match(/^rloc16:(0x[0-9a-f]{4}) lq:([0-3]), mode:([rdn-]+)/i)
  if(child&&Number(child[1])>>10===parent.id&&Number(child[1])%1024)
   parent.children.push({rloc:child[1].toLowerCase(),quality:+child[2],full:child[3].includes('d')})
 }
 for(const [role,id,age,rssi,last,quality,rx,ftd,nd,mac] of rows(neighbors)){
  if(!address.test(id))continue
  const r=index.get(Number(id)>>10)
  if(!r)continue
  if(role==='R'&&r.rloc===id.toLowerCase()){
   r.rssi=number(rssi)
   r.neighborAge=number(age)
  }
  if(role==='C'&&r.local){
   const c=r.children.find(c=>c.rloc===id.toLowerCase())||{rloc:id.toLowerCase(),quality:number(quality),full:ftd==='1'}
   c.neighborAge=number(age);c.key=identity(mac);c.rssi=number(rssi)
   if(!r.children.includes(c))r.children.push(c)
  }
 }
 routers.sort((a,b)=>Number(b.local)-Number(a.local)||a.id-b.id)
 return {routers,edges:[...edges.values()],time:Date.now(),complete:routers.every(r=>r.reported===true&&r.key!=null)}
}
export function targetFor(snapshot,child,localIP){
 if(!/^0x[0-9a-f]{4}$/.test(child)||Date.now()-snapshot.time>60000)throw Error('Stale')
 const parent=snapshot.routers.find(r=>!r.local&&r.children.some(c=>c.rloc===child))
 const ip=localIP.match(/^(fd[0-9a-f:]+:ff:fe00:)[0-9a-f]{1,4}$/i)
 if(!parent||!ip)throw Error('No remote child')
 return ip[1]+child.slice(2)
}

// Accept only children already in this router's topology sample.
export function childDetails(router,table){
 for(const block of table.split(/(?=^\s*rloc16:)/m)){
  const fields=block.match(/^\s*rloc16:(0x[0-9a-f]{4})\s+ext-addr:([0-9a-f]{16})\b/i)
  if(!fields)continue
  const c=router.children.find(c=>c.rloc===fields[1].toLowerCase())
  if(!c||Number(c.rloc)>>10!==router.id)continue
  const age=block.match(/\bage:(\d+)/),signal=block.match(/\brss\s*-\s*ave:(-?\d+)/)
  c.key=identity(fields[2].toLowerCase())
  if(age)c.neighborAge=Number(age[1])
  if(signal&&Number(signal[1])>=-128&&Number(signal[1])<0)c.rssi=Number(signal[1])
 }
}
