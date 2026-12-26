import {randomUUID} from 'node:crypto'
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {join} from 'node:path'

const valid=k=>typeof k==='string'&&/^[a-f0-9]{32}$/.test(k)
const defaultName=r=>r.local?'This server':'Router '+r.id
export function registry(dir){
 const file=join(dir,'routers.json')
 const store=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{instance:randomUUID(),devices:{}}
 const known=store.devices
 const history=store.incidents??=[]
 const waiting=new Map()
 const threshold=300000
 function track(key,rec){
  if(rec.local)return
  const info=live.get(key)
  const incident=history.find(e=>e.key===key&&!e.routing)
  // Never count a missed probe or a gap between scans as downtime.
  if(info||!complete)waiting.delete(key)
  if(info?.state==='online'){
   if(!incident)return
   if(!incident.returned){incident.returned=sample;dirty=true}
   if(info.role!=='Child'){incident.routing=sample;dirty=true}
   return
  }
  if(info||!complete)return
  if(incident){
   if(incident.returned){delete incident.returned;dirty=true}
   return
  }
  const prev=waiting.get(key)
  const start=prev&&sample-prev.last<=75000?prev.start:sample
  waiting.set(key,{start,last:sample})
  if(sample-start<threshold)return
  history.unshift({key,start,seen:rec.seen,lastSignal:rec.lastSignal,signalTime:rec.signalTime})
  waiting.delete(key)
  let finished=0
  for(let i=0;i<history.length;i++){
   if(history[i].routing&&++finished>80)history.splice(i--,1)
  }
  dirty=true
 }
 if(!store.instance||!known||Object.keys(known).some(k=>!valid(k)))throw Error('Invalid router registry')
 let last=0,live=new Map(),sample=0,complete=false,dirty=!existsSync(file)
 function save(){
  writeFileSync(file+'.new',JSON.stringify(store),{mode:0o600})
  renameSync(file+'.new',file)
  dirty=false
  last=Date.now()
 }
 if(dirty)save()
 function observe(mesh){
  if(!mesh||!mesh.routers.length||mesh.time<sample)return
  sample=mesh.time
  complete=mesh.complete&&mesh.routers.every(r=>valid(r.key))
  live=new Map()
  for(const r of mesh.routers){
   if(!valid(r.key))continue
   const age=r.neighborAge??r.age
   const direct=r.direct&&r.in>0&&r.out>0&&age!=null&&age>=0&&age<45
   const ok=r.local||!!r.reported||!!direct
   const evidence=r.local?'local':r.reported?'topology':direct?'neighbor':'unconfirmed'
   if(!ok&&!known[r.key])continue
   const rec=known[r.key]
   if(!rec||rec.id!==r.id||rec.local!==r.local)dirty=true
   known[r.key]={...rec,id:r.id,local:r.local,suffix:r.suffix,alias:rec?.alias||'',seen:ok?sample:rec.seen}
   const signal=ok&&r.rssi!=null&&(r.neighborAge==null||r.neighborAge<45)?r.rssi:null
   if(signal!=null)Object.assign(known[r.key],{lastSignal:signal,signalTime:sample})
   live.set(r.key,{evidence,age,state:ok?'online':'unconfirmed',role:r.leader?'Leader':'Router',rssi:signal})
  }
  for(const r of mesh.routers)for(const c of r.children){
   if(valid(c.key)&&known[c.key]&&live.get(c.key)?.state!=='online'){
    const ok=c.neighborAge!=null&&c.neighborAge>=0&&c.neighborAge<45
    live.set(c.key,{state:ok?'online':'unconfirmed',role:'Child',evidence:ok?'child':'unconfirmed',rssi:ok?c.rssi:null})
    if(!ok)continue
    known[c.key].seen=sample
    if(c.rssi!=null)Object.assign(known[c.key],{lastSignal:c.rssi,signalTime:sample})
   }
  }
  for(const [key,rec] of Object.entries(known))track(key,rec)
  if(dirty||sample-last>300000)save()
 }
 function list(){
  const fresh=Date.now()-sample<75000
  const routers=Object.entries(known).map(([key,r])=>{
   const info=fresh&&live.get(key)
   const event=history.find(e=>e.key===key&&!e.routing)||history.find(e=>e.key===key)
   return {key,...r,incident:event,name:r.alias||defaultName(r),defaultName:defaultName(r),
    evidence:info?.evidence||(!fresh?'stale':complete?'absent':'partial'),state:info?.state||(fresh&&complete?'offline':'unconfirmed'),role:info?.role||null,rssi:info?.rssi??null}
  }).sort((a,b)=>Number(b.local)-Number(a.local)||a.id-b.id)
  return {instance:store.instance,time:sample,complete:fresh&&complete,routers,incidents:history}
 }
 function rename(key,value){
  if(!valid(key)||!Object.hasOwn(known,key)||typeof value!=='string')throw Error('Unknown router')
  const name=value.normalize('NFC').trim()
  if(name.length>64||/[\p{Cc}\p{Cf}]/u.test(value)||(!name&&value!==''))throw Error('Invalid name')
  const rec=known[key],old=rec.alias
  if(name&&Object.entries(known).some(([k,r])=>k!==key&&(r.alias||defaultName(r)).toLowerCase()===name.toLowerCase()))throw Error('Duplicate name')
  rec.alias=name
  try{save()}catch(e){rec.alias=old;throw e}
 }
 function forget(key){
  const item=list().routers.find(r=>r.key===key)
  if(!item||item.local||item.state!=='offline')throw Error('Only confirmed offline extenders can be forgotten')
  const old=known[key],before=history.slice()
  delete known[key]
  for(let i=history.length-1;i>=0;i--)if(history[i].key===key)history.splice(i,1)
  try{save()}catch(err){known[key]=old;history.splice(0,history.length,...before);throw err}
  waiting.delete(key)
 }
 return {observe,list,rename,forget}
}
