import {randomUUID} from 'node:crypto'

export class ActionError extends Error {}
const fail=message=>{throw new ActionError(message)}
export const attached=t=>['leader','router','child'].includes(t?.state?.toLowerCase())
const noMatter='Matter server unavailable. Check Diagnostics and try again.'
const noThread='Cannot reach the border router. Check the USB radio in Diagnostics.'
const explain={
 parse_onboarding_payload:'Invalid Matter code. Check the digits or select a clearer QR image.',
 commission_with_code:'Pairing failed. Check the pairing window, distance and network. For a shared device, generate a fresh sharing code.',
 set_thread_dataset:'Matter could not save the Thread credentials. Retry from Getting started.'
}

export function rpc(ip,command,args={},timeout=8000){
 return new Promise((resolve,reject)=>{
  const socket=new WebSocket('ws://'+ip+':5580/ws'), id=randomUUID()
  let info,done=false
  const finish=(value,error)=>{
   if(done)return
   done=true
   clearTimeout(timer)
   socket.close()
   if(error)reject(new ActionError(error))
   else resolve({info,result:value})
  }
  const timer=setTimeout(()=>finish(null,command==='commission_with_code'?
   'No confirmation yet. Check Devices before starting another pairing attempt.':noMatter),timeout)
  socket.onerror=socket.onclose=()=>finish(null,noMatter)
  socket.onmessage=({data})=>{
   try{
    const m=JSON.parse(data)
    if(!info&&m.sdk_version){
     info=m
     if(!command)return finish(null)
     socket.send(JSON.stringify({message_id:id,command,args}))
    }else if(m.message_id===id){
     if(m.error_code!=null||!Object.hasOwn(m,'result'))finish(null,explain[command]||noMatter)
     else finish(m.result)
    }
   }catch{finish(null,noMatter)}
  }
 })
}

const active='/node/dataset/active'
async function ot(path,options={}){
 try{return await fetch('http://127.0.0.1:8586'+path,{signal:AbortSignal.timeout(4500),redirect:'error',...options})}
 catch{fail(noThread)}
}
export async function datasetInfo(){
 const r=await ot(active,{headers:{Accept:'application/json'}})
 if(r.status===204)return {configured:false}
 if(r.status!==200)fail(noThread)
 const d=await r.json()
 const channel=d.channel??d.Channel
 if(!Number.isInteger(channel))fail('Unable to verify the current Thread network.')
 return {configured:true,channel}
}
export function validTlv(hex){
 if(typeof hex!=='string'||!/^(?:[0-9a-f]{2}){10,254}$/i.test(hex))return false
 const bytes=Buffer.from(hex,'hex'),seen=new Map()
 for(let i=0;i<bytes.length;){
  const type=bytes[i++],len=bytes[i++]
  if(!len||i+len>bytes.length||seen.has(type))return false
  seen.set(type,len)
  i+=len
 }
 return [[0,3],[1,2],[2,8],[5,16],[7,8],[14,8]].every(([k,n])=>seen.get(k)===n)&&seen.get(3)<=16
}
async function configure(input,ip,readThread){
 const t=await readThread()
 if(!t)fail(noThread)
 const {configured}=await datasetInfo()
 const info=(await rpc(ip)).info
 if(input.action==='sync'){
  if(!configured||!attached(t))fail('Wait for a connected Thread network before syncing.')
  if(info.thread_credentials_set)fail('Matter already has Thread credentials. No changes made.')
  const r=await ot(active,{headers:{Accept:'text/plain'}})
  const dataset=(await r.text()).trim()
  if(r.status!==200||!validTlv(dataset))fail('Could not read the active Thread dataset.')
  await rpc(ip,'set_thread_dataset',{dataset})
  if(!(await rpc(ip)).info.thread_credentials_set)fail('No confirmation from Matter. Check Diagnostics.')
  return {message:'Thread credentials saved by Matter.'}
 }
 if(t.state!=='disabled')fail('The radio is already active. The current network has been preserved.')
 if(input.action==='resume'){
  if(!configured)fail('No saved network found.')
 }else{
  if(configured||info.thread_credentials_set)fail('Saved network detected. ThreadDock will not replace it.')
  const headers={'If-None-Match':'*','Content-Type':'application/json'}
  let body
  if(input.action==='create'){
   const name=String(input.name||'').trim()
   if(!/^[a-zA-Z0-9][a-zA-Z0-9 _-]{0,15}$/.test(name))fail('Use 1–16 letters, numbers, spaces, underscores or hyphens. Start with a letter or number.')
   body=JSON.stringify({networkName:name})
  }else if(input.action==='join'){
   body=String(input.dataset||'').trim()
   if(!validTlv(body))fail('Enter the complete active Thread dataset in hexadecimal.')
   headers['Content-Type']='text/plain'
  }else fail('Unknown network action.')
  const saved=await ot(active,{method:'PUT',headers,body})
  if(saved.status!==201)fail('Network creation was not confirmed. Refresh before trying again.')
 }
 const enabled=await ot('/node/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify('enable')})
 if(!enabled.ok)fail('Network saved. Try enabling the saved network from Getting started.')
 return {message:'Network saved. Wait for the radio to connect, then sync credentials to Matter.'}
}

export async function perform(input,ip,readThread){
 if(!input||typeof input!=='object')fail('Invalid request.')
 if(['create','join','sync','resume'].includes(input.action))return configure(input,ip,readThread)
 if(!['check','pair'].includes(input.action))fail('Unknown action.')
 let code=String(input.code||'').trim()
 if(!code.startsWith('MT:'))code=code.replace(/[\s-]/g,'')
 if(!/^(?:\d{11}|\d{21}|MT:[0-9A-Z.-]{19,252})$/.test(code))fail('Enter an 11 or 21 digit Matter code or a single MT: QR code.')
 const {result,info}=await rpc(ip,'parse_onboarding_payload',{code})
 if(!['qr','manual'].includes(result?.type))fail('Invalid Matter setup code.')
 if(input.action==='check')return {message:'Code accepted. Verify the device is in pairing mode, then select Pair device.'}
 if(!['network','ble'].includes(input.mode))fail('Choose a pairing method.')
 if(input.mode==='ble'){
  if(!info.bluetooth_enabled)fail('Bluetooth is unavailable. Use a supported Bluetooth adapter or share a device that is already on the network.')
  if(!info.thread_credentials_set||!attached(await readThread()))fail('Complete Thread setup and sync credentials in Getting started.')
 }
 const response=await rpc(ip,'commission_with_code',{code,network_only:input.mode==='network'},180000)
 if(response.result?.node_id==null)fail('No node ID returned. Check Devices before retrying.')
 return {message:'Device paired. Look for node '+String(response.result.node_id).slice(0,24)+' in Devices.'}
}

export async function activeForBuild(readThread){
 const t=await readThread()
 if(!attached(t)||!t.configured)fail('Connect the Thread network first.')
 const response=await ot(active,{headers:{Accept:'text/plain'}})
 const hex=(await response.text()).trim()
 if(response.status!==200||!validTlv(hex))fail('The active dataset could not be verified.')
 return hex
}
