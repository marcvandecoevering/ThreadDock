// Isolate privileged ot-ctl access. The only inputs are "mesh" and a known remote child.
import {createServer} from 'node:net'
import {unlinkSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {pipe,parseMesh,targetFor,childDetails} from './mesh.mjs'
const run=promisify(execFile)
async function ot(...args){
 const {stdout}=await run('ot-ctl',args,{timeout:13000,maxBuffer:256*1024})
 if(!/^Done\s*$/m.test(stdout))throw Error('Incomplete')
 return stdout.replace(/\s*Done\s*$/,'').trim()
}
let cache,locked=false,lastTest=0,cursor=0
async function probe(command){
 if(command==='mesh'){
  if(cache&&Date.now()-cache.time<24000)return cache
  const local=await ot('rloc16')
  const localMac=await ot('extaddr').catch(()=>'')
  const leader=await ot('leaderdata')
  const id=leader.match(/Leader Router ID:\s*(\d+)/i)?.[1]
  const table=await ot('router','table')
  const neighbors=await ot('neighbor','table')
  const topology=await ot('meshdiag','topology','children').catch(()=>'')
  cache=parseMesh(table,neighbors,topology,local,Number(id),localMac)
  // Limit radio work and rotate through busy remote routers. A timeout is not evidence of absence.
  const remote=cache.routers.filter(r=>!r.local&&r.reported&&r.children.length)
  if(remote.length){
   const start=Date.now()
   for(let i=0;i<remote.length&&Date.now()-start<3500;i++){
    const r=remote[cursor++%remote.length]
    const output=await ot('meshdiag','childtable',r.rloc).catch(()=>'')
    childDetails(r,output)
   }
  }
  return cache
 }
 if(!cache||!/^0x[0-9a-f]{4}$/.test(command)||Date.now()-lastTest<10000)throw Error('Blocked')
 lastTest=Date.now()
 const target=targetFor(cache,command,await ot('ipaddr','rloc'))
 const answer=await ot('ping',target,'8','1','1','64','4')
 return {reply:/bytes from /i.test(answer)}
}
try{unlinkSync(pipe)}catch(e){if(e.code!=='ENOENT')throw e}
createServer({allowHalfOpen:true},socket=>{
 socket.on('error',()=>{})
 socket.setTimeout(30000,()=>socket.destroy())
 let input=''
 socket.on('data',d=>{input+=d;if(input.length>8)socket.destroy()})
 socket.on('end',async()=>{
  if(locked||socket.destroyed)return socket.end('{}')
  locked=true
  try{socket.end(JSON.stringify(await probe(input)))}
  catch(e){console.warn('Radio diagnostic unavailable',e.code||e.message.slice(0,40));socket.end('{}')}
  finally{locked=false}
 })
}).listen(pipe)
