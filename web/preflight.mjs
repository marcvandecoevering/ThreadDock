import {networkInterfaces} from 'node:os'
import {BlockList,isIPv4,createServer} from 'node:net'
import {once} from 'node:events'
const {BACKBONE_IF:lan,LAN_IP:ip,LAN_CIDR:cidr}=process.env
if(!networkInterfaces()[lan]?.some(n=>!n.internal&&n.address===ip&&n.family==='IPv4'))throw Error('Choose a local LAN address on this interface')
const [subnet,bits,...rest]=(cidr||'').split('/')
if(rest.length||!isIPv4(subnet)||!/^([1-9]|[12][0-9]|3[0-2])$/.test(bits))throw Error('Enter the trusted IPv4 subnet in CIDR notation')
const allowed=new BlockList()
allowed.addSubnet(subnet,Number(bits))
if(!allowed.check(ip))throw Error('The trusted LAN must include the host address')
for(const port of [5580,8585,8586]){
 const probe=createServer(socket=>socket.destroy())
 probe.listen(port,ip)
 try{await once(probe,'listening')}catch{throw Error('Port '+port+' is unavailable on the chosen address. Stop the conflicting service or correct the server address.')}
 await new Promise(resolve=>probe.close(resolve))
}
