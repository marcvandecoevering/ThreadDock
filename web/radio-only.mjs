import {createServer} from 'node:https'
import {credentials} from './access.mjs'
import {radioPage} from './radio.mjs'
const ip=process.env.LAN_IP,dir=process.env.THREADDOCK_DASHBOARD||'/dashboard'
const server=createServer(credentials(dir,ip),(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 if(req.method==='GET'&&req.url==='/health'){
  res.writeHead(200,{'Content-Type':'application/json'})
  return res.end(JSON.stringify({ready:false,mode:'radio-setup'}))
 }
 if(!radioPage(req,res,true))res.writeHead(404).end()
})
server.listen(8585,ip,()=>console.log('First radio setup only. Open https://'+ip+':8585/ then edit the USB Thread radio device in Unraid.'))
