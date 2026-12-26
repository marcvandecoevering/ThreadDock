import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {registry} from '../web/routers.mjs'
const dir=mkdtempSync(join(tmpdir(),'td-inc-'))
let time=Date.now()-4000000
let store=registry(dir)
const key='a'.repeat(32)
function scan(role,delay=30000){
 time+=delay
 const self={id:1,key:'b'.repeat(32),local:true,reported:true,children:[]}
 const routers=[self]
 if(role==='router')routers.push({id:26,key,reported:true,local:false,children:[],rssi:-74})
 if(role==='child')self.children.push({key,neighborAge:1,rssi:-72})
 store.observe({time,routers,complete:role!=='partial'})
 return store.list().incidents
}
try{
 scan('router')
 for(let i=0;i<9;i++)assert.equal(scan('absent').length,0)
 scan('partial')
 scan('absent')
 scan('absent',120000)
 for(let i=0;i<9;i++)assert.equal(scan('absent').length,0)
 assert.equal(scan('absent').length,1)
 store.rename(key,'Hall')
 store=registry(dir)
 assert.equal(scan('absent').length,1)
 assert.equal(scan('partial')[0].returned,undefined)
 const [event]=scan('child')
 assert.equal(event.returned,time)
 assert.equal(event.routing,undefined)
 assert.equal(event.lastSignal,-74)
 scan('router')
 assert.equal(event.routing,time)
 assert.equal(store.list().routers[1].name,'Hall')
 assert.equal(registry(dir).list().incidents[0].routing,time)
 console.log('Passed incident threshold, missed probes, rename, restart and two-stage recovery')
}finally{rmSync(dir,{recursive:true,force:true})}
