import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {identity} from './mesh.mjs'

const validName=n=>typeof n==='string'&&n.trim().length>0&&n.length<=64&&!/[\p{Cc}\p{Cf}]/u.test(n)
const text=v=>String(v??'').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,100)
function threadKey(attrs){
 const interfaces=attrs['0/51/0']
 if(!Array.isArray(interfaces))return null
 const keys=new Set()
 for(const i of interfaces){
  if((i?.[7]??i?.type)!==4)continue
  const mac=i[4]??i.hardwareAddress
  if(typeof mac!=='string'||!/^[A-Za-z0-9+/]{11}=$/.test(mac))continue
  const bytes=Buffer.from(mac,'base64')
  if(bytes.length!==8||bytes.toString('base64')!==mac)continue
  const key=identity(bytes.toString('hex'))
  if(key)keys.add(key)
 }
 return keys.size===1?[...keys][0]:null
}
export function equipment(directory){
 const file=join(directory,'display-names.json')
 const aliases=new Map(existsSync(file)?JSON.parse(readFileSync(file,'utf8')):[])
 let haNames=new Map(),expires=0
 const linkFile=join(directory,'name-links.json')
 let links=new Map(existsSync(linkFile)?JSON.parse(readFileSync(linkFile,'utf8')):[])
 const lastSeen=new Map()
 function save(next){
  const json=JSON.stringify([...next])
  if(json===JSON.stringify([...links]))return
  writeFileSync(linkFile+'.new',json,{mode:0o600})
  renameSync(linkFile+'.new',linkFile)
  links=next
 }
 const history=new Map()
 function describe(node,now=Date.now()){
  const a=node.attributes??{},id=text(node.node_id),key=threadKey(a)
  const model=text(a['0/40/3']),vendor=text(a['0/40/1'])
  // A new commissioning must not inherit a previous name after a node ID is reused.
  const ref=identityForNode(id,key,node.date_commissioned,model,vendor)
  const link=links.get(ref)
  const haName=link?link.name:expires>now?haNames.get(id):null
  const defaultName=haName||text(a['0/40/5'])||model||'Node '+id
  const alias=link?'':aliases.get(ref)||''
  const pending=!!link&&Object.hasOwn(link,'pending')
  const sync=link?(pending?'pending':link.conflict?'conflict':now-(lastSeen.get(ref)||0)<90000?'linked':'cached'):''
  const nameVersion=identityForNode(ref,link||alias,haName||'')
  const name=pending?(link.pending||text(a['0/40/5'])||model||'Node '+id):alias||defaultName
  const metrics={}
  for(const [path,value] of Object.entries(a)){
   if(!Number.isInteger(value))continue
   if(/^\d+\/1026\/0$/.test(path)&&value>=-27315&&value<=32767)metrics.temperature??=value/100
   if(/^\d+\/1029\/0$/.test(path)&&value>=0&&value<=10000)metrics.humidity??=value/100
   if(/^\d+\/47\/12$/.test(path)&&value>=0&&value<=200)metrics.battery??=value/2
  }
  const reading=JSON.stringify([metrics.temperature,metrics.humidity])
  if(node.available===true&&(metrics.temperature!=null||metrics.humidity!=null)){
   const prev=history.get(ref)
   if(!prev||prev.reading!==reading)history.set(ref,{reading,time:now})
  }
  return {id,key,ref,name,nameVersion,sync,alias,defaultName,fromHA:!!haName,model,vendor,online:node.available===true,metrics,observed:history.get(ref)?.time}
 }
 function rename(ref,value,nodes,version){
  if(!nodes?.some(n=>n.ref===ref)||!(value===''||validName(value)))throw Error('Invalid device or name')
  const link=links.get(ref)
  const previous=link?link.name:expires>Date.now()?haNames.get(nodes.find(n=>n.ref===ref).id):null
  if(version!==undefined&&version!==identityForNode(ref,link||aliases.get(ref)||'',previous||''))throw Error('Refresh')
  if(link){
   if(!version)throw Error('Refresh')
   const record={uid:link.uid,name:link.name}
   if(value.trim()!==link.name)record.pending=value.trim()
   save(new Map(links).set(ref,record))
   return
  }
  const next=new Map(aliases)
  if(value)next.set(ref,value.trim())
  else next.delete(ref)
  writeFileSync(file+'.new',JSON.stringify([...next]),{mode:0o600})
  renameSync(file+'.new',file)
  aliases.clear()
  for(const [key,name] of next)aliases.set(key,name)
 }
 function updateHA(items,nodes,paired=false){
  if(!Array.isArray(items)||items.length>512)throw Error('Invalid names')
  const next=new Map()
  for(const d of items){
   if(!/^[1-9]\d{0,15}$/.test(d?.id)||!(validName(d.name)||paired&&d.name==='')||next.has(d.id)||paired&&!/^[a-f0-9]{32}$/.test(d.uid))throw Error('Invalid entry')
   next.set(String(d.id),d.name.trim())
  }
  if(paired){
   haNames.clear()
   const changed=new Map(links),updates=[]
   for(const {id,uid,name} of items){
    const hits=nodes?.filter(n=>n.id===id)
    if(hits?.length!==1)continue
    const {ref}=hits[0],prior=links.get(ref)
    const record={uid,name}
    if(prior&&Object.hasOwn(prior,'pending')&&(prior.uid!==uid||name!==prior.pending)){
     if(prior.uid===uid&&name===prior.name){
      updates.push({id,uid,before:name,name:prior.pending})
      record.pending=prior.pending
     }else record.conflict=true
    }else if(prior?.conflict&&prior.name===name)record.conflict=true
    changed.set(ref,record)
    lastSeen.set(ref,Date.now())
   }
   save(changed)
   return updates
  }
  haNames=next
  expires=Date.now()+150000
 }
 return {describe,rename,updateHA}
}
function identityForNode(...parts){
 return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32)
}
