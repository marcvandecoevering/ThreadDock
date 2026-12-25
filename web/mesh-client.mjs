import {connect} from 'node:net'
import {pipe} from './mesh.mjs'
export function lookup(command){
 return new Promise((resolve,reject)=>{
  const socket=connect(pipe)
  let data=''
  socket.setTimeout(22000,()=>socket.destroy(Error('timeout')))
  socket.on('error',reject)
  socket.on('data',chunk=>{
   data+=chunk
   if(data.length>512000)socket.destroy(Error('overflow'))
  })
  socket.on('end',()=>{try{resolve(JSON.parse(data))}catch(e){reject(e)}})
  socket.end(command)
 })
}
