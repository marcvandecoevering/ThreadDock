// The guide contains public, static files only. It never reads the Thread dataset.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const name='ThreadDock-XIAO-ESP32C6-USB-RCP-External-Antenna.bin'
const firmware=readFileSync(new URL('../firmware/downloads/'+name,import.meta.url))
if(createHash('sha256').update(firmware).digest('hex')!=='8343fd02404c2a508eb7802d2390e42cb69898626b5cdc0b85a1e6e12aaa20f5')throw Error('USB radio firmware checksum mismatch')
const assets=new Map()
for(const [file,type] of Object.entries({'radio.html':'text/html','radio.js':'text/javascript','radio.css':'text/css','language.js':'text/javascript','mark.svg':'image/svg+xml','style.css':'text/css','design.css':'text/css'})){
 assets.set('/'+file,[readFileSync(new URL(file,import.meta.url)),type])
}
export function radioPage(req,res,setup=false){
 if(req.method!=='GET')return false
 let path=req.url.split('?')[0]
 if(path==='/radio'||setup&&['/','/index.html'].includes(path))path='/radio.html'
 if(path==='/radio/usb-rcp.bin'){
  res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+name+'"','Content-Length':firmware.length})
  res.end(firmware);return true
 }
 if(!setup&&!['/radio.html','/radio.css','/radio.js'].includes(path))return false
 const item=assets.get(path)
 if(!item)return false
 res.writeHead(200,{'Content-Type':item[1]+'; charset=utf-8'})
 res.end(item[0]);return true
}
