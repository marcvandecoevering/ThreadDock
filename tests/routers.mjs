import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {registry} from '../web/routers.mjs'
import {parseMesh} from '../web/mesh.mjs'
const dir=mkdtempSync(join(tmpdir(),'td-router-'))
const self='| 17 | 0x4400 | 63 | 0 | 0 | 0 | 0 | 1234567890abc123 | 0 |\n'
const mac='1234567890def456'
const sample=(id,reported=true,address=mac)=>{
 const rloc='0x'+(id*1024).toString(16)
 const table=self+'| '+id+' | '+rloc+' | 63 | 1 | 3 | '+(reported?3:0)+' | 55 | '+address+' | 1 |'
 const topology='id:17 rloc16:0x4400 - me - leader - br\n'+(reported?'id:'+id+' rloc16:'+rloc:'')
 return parseMesh(table,'',topology,'4400',17)
}
try{
 const zeros=self.replace('1234567890abc123','0000000000000000')
 const localKey=parseMesh(self,'','','4400',17).routers[0].key
 assert.equal(parseMesh(zeros,'','','4400',17,'1234567890abc123').routers[0].key,localKey)
 assert.equal(parseMesh(zeros,'','id:17 rloc16:0x4400 ext-addr:1234567890abc123','4400',17).routers[0].key,localKey)
 let store=registry(dir)
 store.observe(sample(21))
 const key=store.list().routers[1].key
 store.rename(key,'Hall Router')
 const first=store.list().instance
 store=registry(dir)
 assert.equal(store.list().instance,first)
 store.observe(sample(29))
 assert.equal(store.list().routers[1].name,'Hall Router')
 assert.equal(store.list().routers[1].id,29)
 assert.equal(store.list().routers[1].state,'online')
 for(const name of [' ','\nNew','a'.repeat(65),null,'This server'])assert.throws(()=>store.rename(key,name))
 assert.throws(()=>store.rename('constructor','demo'))
 store.observe(sample(29,false))
 assert.equal(store.list().routers[1].state,'unconfirmed')
 const child=parseMesh(self,'| C | 0x4401 | 1 | -65 | -66 | 3 | 1 | 1 | 1 | '+mac+' | 5 |','id:17 rloc16:0x4400','4400',17)
 store.observe(child)
 assert.equal(store.list().routers[1].role,'Child')
 const lost=sample(29,false)
 lost.routers[1].in=3;lost.routers[1].out=3;lost.routers[1].age=1;lost.routers[1].neighborAge=90
 store.observe(lost)
 const uncertain=store.list().routers[1]
 assert.equal(uncertain.state,'unconfirmed')
 assert.equal(uncertain.rssi,null)
 assert.equal(uncertain.lastSignal,-65)
 assert.equal(store.list().complete,false)
 store.observe(sample(29,true,'0011223344def456'))
 assert.equal(store.list().routers.length,3)
 assert.equal(store.list().routers[1].state,'offline')
 assert.equal(store.list().routers[2].name,'Router 29')
 store.rename(key,'')
 assert.equal(store.list().routers[1].name,'Router 29')
 assert.throws(()=>store.forget(store.list().routers[0].key))
 assert.throws(()=>store.forget(store.list().routers[2].key))
 store.forget(key)
 assert.equal(registry(dir).list().routers.length,2)
 assert(!readFileSync(join(dir,'routers.json'),'utf8').includes(mac))
 console.log('Passed naming, restart, ID changes, reused IDs, child attachment and offline state')
}finally{rmSync(dir,{recursive:true,force:true})}
