import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {validTlv} from './actions.mjs'

const slot=Buffer.concat([Buffer.from('TD03-ESP32C6-FTDx'),Buffer.alloc(255)])
const hash=data=>createHash('sha256').update(data).digest()
const check=ok=>{if(!ok)throw Error('Invalid ESP32-C6 image')}
export function imageInfo(bytes,start){
 check(bytes[start]===0xe9&&bytes.readUInt16LE(start+12)===13&&bytes[start+23]===1)
 const count=bytes[start+1],segments=[]
 check(count>0&&count<=16)
 let p=start+24,sum=0xef
 for(let i=0;i<count;i++){
  const n=bytes.readUInt32LE(p+4)
  p+=8
  check(p+n<=bytes.length)
  segments.push([p,p+n])
  for(const byte of bytes.subarray(p,p+n))sum^=byte
  p+=n
 }
 const checksum=p+(15-p%16),digest=checksum+1
 check(bytes[checksum]===sum&&hash(bytes.subarray(start,digest)).equals(bytes.subarray(digest,digest+32)))
 return {segments,checksum,digest}
}
export function builder(bytes){
 const app=0x10000,at=bytes.indexOf(slot)
 imageInfo(bytes,0)
 const {segments,checksum,digest}=imageInfo(bytes,app)
 check(at>0&&bytes.lastIndexOf(slot)===at&&segments.some(([a,b])=>a<=at&&at+slot.length<=b))
 return (hex,antenna)=>{
  check(validTlv(hex)&&['external','internal'].includes(antenna))
  const out=Buffer.from(bytes)
  out[at+16]=antenna==='external'?69:73
  out[at+17]=hex.length/2
  out.write(hex,at+18,hex.length/2,'hex')
  for(let i=at+16;i<at+slot.length;i++)out[checksum]^=bytes[i]^out[i]
  hash(out.subarray(app,digest)).copy(out,digest)
  imageInfo(out,app)
  return out
 }
}
export function loadTemplate(){
 try{return builder(readFileSync(new URL('../firmware/router-base.bin',import.meta.url)))}
 catch{return null}
}
