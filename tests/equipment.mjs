import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {identity,childDetails} from '../web/mesh.mjs'
import {equipment} from '../web/equipment.mjs'

const dir=mkdtempSync(join(tmpdir(),'threaddock-'))
try{
 const devices=equipment(dir)
 const radio='1234567890abcdef'
 const adapter={'7':4,'4':Buffer.from(radio,'hex').toString('base64')}
 const sensor={node_id:2,date_commissioned:'2026-01-02',available:true,attributes:{
  '0/51/0':[adapter],'0/40/3':'Room sensor','1/1026/0':-302,'2/1029/0':5840,'0/47/12':162
 }}
 const first=devices.describe(sensor,100)
 assert.equal(first.key,identity(radio))
 assert.deepEqual(first.metrics,{battery:81,humidity:58.4,temperature:-3.02})
 assert.equal(first.observed,100)
 assert(!JSON.stringify(first).includes(adapter[4]))
 assert.equal(devices.describe(sensor,200).observed,100)
 sensor.attributes['1/1026/0']=0
 assert.equal(devices.describe(sensor,300).observed,300)
 const r={id:4,children:[{rloc:'0x1002'},{rloc:'0x1003'}]}
 childDetails(r,'rloc16:0x1002 ext-addr:'+radio+' ver:4\n timeout:240 age:5\n rss - ave:-67 last:-71\nrloc16:0x1003 ext-addr:1111222233334444 ver:4\n timeout:240 age:88\n rss - ave:-79 last:-75')
 assert.equal(r.children[0].key,first.key)
 assert.equal(r.children[0].rssi,-67)
 assert.equal(r.children[1].neighborAge,88)
 assert.notEqual(r.children[1].key,first.key)
 devices.updateHA([{id:'2',name:'Hall'}])
 assert.equal(devices.describe(sensor).name,'Hall')
 devices.rename(first.ref,'Studio',[first])
 assert.equal(devices.describe(sensor).name,'Studio')
 assert.equal(equipment(dir).describe(sensor).name,'Studio')
 assert.equal(devices.describe({...sensor,date_commissioned:'other'}).alias,'')
 assert.throws(()=>devices.rename('absent','Other',[first]))
 devices.rename(first.ref,'',[first])
 assert.equal(devices.describe(sensor).name,'Hall')
 assert.equal(devices.describe(sensor,Date.now()+200000).name,'Room sensor')
 assert.throws(()=>devices.updateHA([{id:'2',name:'a'},{id:'2',name:'b'}]))
 const uid='b'.repeat(32)
 const current=()=>devices.describe(sensor)
 const sync=(name,token=uid)=>devices.updateHA([{id:'2',uid:token,name}],[current()],true)
 assert.deepEqual(sync('Bathroom'),[])
 assert.equal(current().name,'Bathroom')
 const v=current().nameVersion
 devices.rename(first.ref,'Studio',[current()],v)
 assert.equal(current().sync,'pending')
 assert.equal(equipment(dir).describe(sensor).name,'Studio')
 assert.deepEqual(sync('Bathroom'),[{id:'2',uid,before:'Bathroom',name:'Studio'}])
 assert.deepEqual(sync('Studio'),[])
 assert.equal(current().sync,'linked')
 assert.throws(()=>devices.rename(first.ref,'Old tab',[current()],v))
 assert.equal(equipment(dir).describe(sensor).name,'Studio')
 assert.equal(devices.describe({...sensor,date_commissioned:'new'}).name,'Room sensor')
 devices.rename(first.ref,'Delayed',[current()],current().nameVersion)
 assert.deepEqual(sync('Updated on phone'),[])
 assert.equal(current().sync,'conflict')
 assert.equal(current().name,'Updated on phone')
 devices.rename(first.ref,'',[current()],current().nameVersion)
 assert.equal(sync('Updated on phone')[0].name,'')
 assert.deepEqual(sync(''),[])
 assert.equal(current().name,'Room sensor')
 devices.rename(first.ref,'Old device',[current()],current().nameVersion)
 assert.deepEqual(sync('','c'.repeat(32)),[])
 assert.equal(current().sync,'conflict')
 for(const network of [[],[{...adapter,7:1}],[adapter,{...adapter,4:'ERERERERERE='}],[null]]){
  assert.equal(devices.describe({...sensor,attributes:{'0/51/0':network}}).key,null)
 }
 console.log('Passed equipment identity, remote child details, measurements, names and stale lookups')
}finally{rmSync(dir,{recursive:true,force:true})}
