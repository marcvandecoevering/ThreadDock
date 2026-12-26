import fs from 'node:fs'
import {pathToFileURL} from 'node:url'

export function findings(report){
 if(report.SchemaVersion!==2||report.Metadata?.OS?.Family!=='debian'||
    !report.Results?.some(r=>r.Class==='os-pkgs'&&r.Packages?.length))throw Error('Missing Debian package inventory')
 if(!report.Results.some(r=>r.Packages?.some(p=>p.Name==='matter-server')))throw Error('Missing Matter dependency inventory')
 return report.Results.flatMap(r=>(r.Vulnerabilities||[]).map(v=>({
  key:[r.Class,v.PkgName,v.VulnerabilityID].join('/'),fixed:!!v.FixedVersion,level:v.Severity
 })))
}
export function check(before,after,maintenance){
 const prior=new Set(before.map(v=>v.key)), next=new Set(after.map(v=>v.key))
 const fixes=before.filter(v=>v.fixed&&!next.has(v.key))
 if(after.some(v=>v.fixed&&['HIGH','CRITICAL'].includes(v.level)))throw Error('Fixable high or critical vulnerability remains')
 if(before.length||maintenance){
  if(after.some(v=>!prior.has(v.key)))throw Error('New vulnerability in candidate')
  if(maintenance&&(!fixes.length||before.some(v=>v.fixed&&next.has(v.key))))throw Error('Incomplete security fix')
 }
 return fixes.length
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=name=>findings(JSON.parse(fs.readFileSync(name)))
 const [mode,file,base]=process.argv.slice(2)
 const current=read(file)
 const count=current.filter(v=>v.fixed).length
 console.error(current.length+' findings, '+count+' fixable')
 for(const v of current.filter(v=>v.fixed).slice(0,100))console.error(v.level,v.key)
 if(mode==='count')console.log(count)
 else{
  const before=base?read(base):[]
  if(base&&!before.length&&current.length)throw Error('New vulnerability in candidate')
  console.log(check(before,current,mode==='maintenance')+' fixes verified')
 }
}
