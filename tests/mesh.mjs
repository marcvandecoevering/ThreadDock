import {strict as assert} from 'node:assert'
import {parseMesh,targetFor} from '../web/mesh.mjs'
import {loadTemplate,builder,imageInfo} from '../web/firmware.mjs'
import {readFileSync} from 'node:fs'

const table='| ID | RLOC16 | Next Hop | Path Cost | LQ In | LQ Out | Age | Extended MAC | Link |\n'+
 '| 17 | 0x4400 | 63 | 0 | 0 | 0 | 0 | 1234567890abc123 | 0 |\n'+
 '| 21 | 0x5400 | 63 | 1 | 3 | 3 | 5 | 1234567890def456 | 1 |\n'+
 '| 29 | 0x7400 | 21 | 3 | 0 | 0 | 5 | 1234567890aaa777 | 0 |'
const topology='id:17 rloc16:0x4400 ext-addr:1234567890abc123 ver:5 - me - leader - br\n'+
 '    3-links:{ 21 }\n    children: none\n'+
 'id:21 rloc16:0x5400 ext-addr:1234567890def456 ver:5\n    3-links:{ 17 }\n    2-links:{ 29 }\n    children:\n        rloc16:0x5402 lq:3, mode:rdn\n'+
 'id:29 rloc16:0x7400 ext-addr:1234567890aaa777 ver:5\n    2-links:{ 21 }\n    children: none'
const neighbors='| R | 0x5400 | 1 | -56 | -54 | 3 | 1 | 1 | 1 | 1234567890abcdef | 5 |'
const snapshot=parseMesh(table,neighbors,topology,'0x4400',17)
assert.equal(snapshot.complete,true)
assert.deepEqual(parseMesh(table,neighbors,topology,'4400',17).routers,snapshot.routers)
assert.equal(parseMesh('| 0 | 0x0000 | 63 | 0 | 0 | 0 | 0 | 0011223344556677 | 0 |','','id:00 rloc16:0x0000 - me - leader - br','0000',0).routers[0].local,true)
assert.equal(snapshot.routers[0].local,true)
assert.equal(snapshot.routers[1].rssi,-56)
assert.equal(snapshot.routers[2].via,21)
assert.equal(snapshot.routers[1].children[0].rloc,'0x5402')
assert.equal(snapshot.edges.length,2)
assert.equal(snapshot.edges[1].q,2)
assert(!JSON.stringify(snapshot).includes('1234567890'))
const own='fd00:1:2:3:0:ff:fe00:4400'
assert.equal(targetFor(snapshot,'0x5402',own),'fd00:1:2:3:0:ff:fe00:5402')
for(const x of ['0x5401','0x7400','0x4400','0x5402;','0x5402\n'])assert.throws(()=>targetFor(snapshot,x,own))
assert.throws(()=>targetFor({...snapshot,time:0},'0x5402',own))
assert.throws(()=>parseMesh(table,'','','0x4800',17))
assert.equal(parseMesh(table,neighbors,'','0x4400',17).complete,false)
if(process.argv.includes('--fixture'))console.log(JSON.stringify(snapshot))
else{
 console.log('Passed topology, neighbors, routes, partial results and echo target restrictions')
 const build=loadTemplate()
 if(build){
  const hex='000300000f01021234020801020304050607080304486f6d650510'+'00'.repeat(16)+'0708'+'00'.repeat(8)+'0e08'+'00'.repeat(8)
  for(const [antenna,flag] of [['external','E'],['internal','I']]){
   const fw=build(hex,antenna)
   imageInfo(fw,0x10000)
   const pos=fw.indexOf('TD03-ESP32C6-FTD'+flag)
   assert(pos>0)
   assert.equal(fw[pos+17],hex.length/2)
   assert.equal(fw.subarray(pos+18,pos+18+hex.length/2).toString('hex'),hex)
   assert.throws(()=>builder(fw))
  }
  assert.throws(()=>build('00','external'))
  assert.throws(()=>build(hex,'invalid'))
  const damaged=readFileSync(new URL('../firmware/router-base.bin',import.meta.url))
  damaged[0x11002]^=1
  assert.throws(()=>builder(damaged))
  console.log('Passed both antenna profiles, dataset insertion, image checksums and corruption checks')
 }else{
  if(process.argv.includes('--require-template'))throw Error('Missing template')
  console.log('Optional firmware tests skipped without a compiled template')
 }
}
