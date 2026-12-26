(async()=>{
 if(location.protocol!=='https:')return
 const id=name=>document.getElementById(name)
 const auth=async body=>{
  const r=await fetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json','X-ThreadDock':'1'},body:JSON.stringify(body)})
  if(!r.ok)throw Error(r.status===429?'Wait a minute before retrying.':'Access denied. Check your password or setup code.')
  return r.json()
 }
 const state=await (await fetch('/api/access')).json()
 const form=id('loginForm')
 if(form){
  const first=state.setup||location.search==='?reset=1'
  if(first){
   id('welcome').textContent=state.setup?'Create your password':'Recover access'
   id('codeLabel').hidden=id('enrolHelp').hidden=false
   id('setupCode').required=true
   id('pass').autocomplete='new-password'
   id('enter').textContent='Set password'
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   id('enter').disabled=true
   try{
    await auth({mode:'login',password:id('pass').value,setup:id('setupCode').value.trim()})
    location.replace('/'+location.hash)
   }catch(err){id('authError').textContent=err.message;id('enter').disabled=false}
  }
  return
 }
 const box=id('security')
 box.hidden=false;id('accessWait').hidden=true
 id('protection').textContent=(state.open?'All dashboard clients can manage devices on ':'Sign-in required on ')+state.subnet
 id('controllerAccess').textContent=state.controller?'Controller access for Home Assistant at '+state.controller:'Controller access is closed. Set HA_IP in Unraid to connect Home Assistant.'
 id('pin').textContent='Certificate SHA-256 · '+state.fingerprint
 id('toggleLogin').textContent=state.open?'Require sign-in':'Disable sign-in'
 id('toggleLogin').hidden=!state.user
 id('signOut').textContent=state.user?'Sign out':'Administrator sign-in'
 id('signOut').onclick=async()=>{await auth({mode:'logout'});location.assign('/login.html')}
 id('toggleLogin').onclick=async()=>{
  if(!confirm(state.open?'Require a password again and end other sessions?':'Every client on '+state.subnet+' will be able to manage devices and request a private firmware image. Disable sign-in?'))return
  try{await auth({mode:'policy',open:!state.open,confirm:true});location.reload()}
  catch(err){id('protection').textContent=err.message}
 }
 id('newTicket').onclick=async()=>{
  try{id('ticket').textContent=(await auth({mode:'usb'})).ticket}
  catch{id('ticket').textContent='Sign in as administrator under Connections first.'}
 }
 setInterval(async()=>{
  try{if(!(await (await fetch('/api/access')).json()).allowed)location.reload()}catch{}
 },30000)
})()
