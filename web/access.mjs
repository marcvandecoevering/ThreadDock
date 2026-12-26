import {randomBytes,timingSafeEqual,scrypt, X509Certificate} from 'node:crypto'
import {promisify} from 'node:util'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync,renameSync,unlinkSync,chmodSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {isIPv4} from 'node:net'

const derive=promisify(scrypt)
const random=()=>randomBytes(32).toString('base64url')
const matches=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length>0&&
 Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const hash=async(p,s)=> (await derive(p,s,64,{N:131072,r:8,p:1,maxmem:160*1024*1024})).toString('hex')
export function credentials(dir,ip){
 if(!isIPv4(ip))throw Error('Missing local IPv4')
 const key=join(dir,'server.key'),cert=join(dir,'server.crt')
 const valid=existsSync(cert)&&new X509Certificate(readFileSync(cert))
 if(!valid||!valid.checkIP(ip)||Date.parse(valid.validTo)<Date.now()+86400000){
  execFileSync('openssl',['req','-new','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes',
   '-x509','-days','365','-subj','/CN=ThreadDock','-addext','subjectAltName=IP:'+ip,
   '-keyout',key+'.new','-out',cert+'.new'],{stdio:'ignore'})
  chmodSync(key+'.new',0o600)
  renameSync(key+'.new',key);renameSync(cert+'.new',cert)
 }
 return {key:readFileSync(key),cert:readFileSync(cert),minVersion:'TLSv1.2'}
}

export function security(dir,ip,env,tls){
 const path=join(dir,'access.json'),setup=join(dir,'setup-code')
 const fingerprint=new X509Certificate(tls.cert).fingerprint256.replaceAll(':','')
 let settings=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):null
 if(!settings&&!existsSync(setup))writeFileSync(setup,random(),{mode:0o600,flag:'wx'})
 const sessions=new Map(), failures=new Map()
 let busy=false,usb
 function persist(config){
  writeFileSync(path+'.new',JSON.stringify(config),{mode:0o600})
  renameSync(path+'.new',path)
  settings=config
  sessions.clear()
  usb=null
 }
 return async function gate(req,res,issue){
  const peer=req.socket.remoteAddress, now=Date.now(), path=req.url.split('?')[0]
  const token=req.headers.cookie?.match(/(?:^|; *)__Host-td=([a-zA-Z0-9_-]+)/)?.[1]
  const user=sessions.get(token)>now
  const allowed=user||settings?.open===true
  const reply=(status,data={})=>{
   res.writeHead(status,{'Content-Type':'application/json'})
   res.end(JSON.stringify(data))
   return true
  }
  if(req.method==='GET'){
   if(path==='/health')return false
   if(path==='/api/routers'&&peer===env.HA_IP)return false
   if(path==='/api/access')return reply(200,{allowed,user,setup:!settings,open:!!settings?.open,
    ...(allowed?{subnet:env.LAN_CIDR,controller:env.HA_IP||null,fingerprint}:{})})
   if(!allowed&&path.startsWith('/api/'))return reply(401)
   if(!allowed&&['/','/index.html'].includes(path))req.url='/login.html'
   return false
  }
  if(req.method!=='POST')return reply(405)
  // The USB tool uses a short-lived bearer ticket and checks the TLS fingerprint.
  if(path==='/api/usb'){
   if(!usb||usb.until<=now||!matches(req.headers.authorization,'Bearer '+usb.value))return reply(403)
   usb=null
   return reply(200,await issue())
  }
  if(req.headers.origin!=='https://'+req.headers.host||req.headers['x-threaddock']!=='1'||
   req.headers['content-type']!=='application/json')return reply(403)
  if(path!=='/api/access')return allowed?false:reply(401)
  let raw=''
  for await(const part of req){raw+=part;if(raw.length>2048)return reply(413)}
  let data
  try{data=JSON.parse(raw)}catch{return reply(400)}
  if(data?.mode==='logout'){
   sessions.delete(token)
   res.setHeader('Set-Cookie','__Host-td=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict')
   return reply(200)
  }
  if(data?.mode==='usb'&&user){
   usb={value:random(),until:now+120000}
   return reply(200,{ticket:fingerprint+'.'+usb.value})
  }
  if(data?.mode==='policy'&&user&&typeof data.open==='boolean'&&data.confirm===true){
   persist({...settings,open:data.open})
  }else{
   if(data?.mode!=='login'||typeof data.password!=='string'||data.password.length<12||data.password.length>256)return reply(400)
   const attempts=failures.get(peer)
   if(busy||(attempts?.until>now&&attempts.count>=5))return reply(429)
   busy=true
   try{
    const first=!settings
    const reset=!!data.setup||first
    const ok=reset?existsSync(setup)&&matches(data.setup,readFileSync(setup,'utf8').trim()):
     matches(await hash(data.password,settings.salt),settings.hash)
    if(!ok){
     failures.set(peer,attempts?.until>now?{...attempts,count:attempts.count+1}:{until:now+60000,count:1})
     return reply(403)
    }
    if(reset){
     const salt=random()
     const digest=await hash(data.password,salt)
     if(!matches(data.setup,readFileSync(setup,'utf8').trim()))return reply(403)
     persist({salt,hash:digest,open:false})
     unlinkSync(setup)
    }
    failures.delete(peer)
   }finally{busy=false}
  }
  for(const [id,expires] of sessions)if(expires<=now)sessions.delete(id)
  if(sessions.size>=64)sessions.delete(sessions.keys().next().value)
  const id=random()
  sessions.set(id,Date.now()+8*3600000)
  res.setHeader('Set-Cookie','__Host-td='+id+'; Max-Age=28800; Secure; HttpOnly; SameSite=Strict; Path=/')
  return reply(200)
 }
}
