(async()=>{
 if(location.protocol!=='https:')return
 const id=name=>document.getElementById(name)
 const auth=async body=>{
  const r=await fetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json','X-ThreadDock':'1'},body:JSON.stringify(body)})
  if(!r.ok)throw Error(r.status===429?tr('Wait a minute before retrying.',"Wacht één minuut en probeer opnieuw."):tr('Access denied. Check your password or setup code.',"Geen toegang. Controleer je wachtwoord of installatiecode."))
  return r.json()
 }
 const state=await (await fetch('/api/access')).json()
 const form=id('loginForm')
 if(form){
  const first=state.setup||location.search==='?reset=1'
  if(first){
   id('welcome').textContent=state.setup?tr('Create your password',"Maak een wachtwoord"):tr('Recover access',"Toegang herstellen")
   id('codeLabel').hidden=id('enrolHelp').hidden=false
   id('setupCode').required=true
   id('pass').autocomplete='new-password'
   id('enter').textContent=tr('Set password',"Wachtwoord opslaan")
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
 id('protection').textContent=(state.open?tr('All dashboard clients can manage devices on ',"Alle dashboardgebruikers kunnen apparaten beheren op "):tr('Sign-in required on ',"Inloggen verplicht op "))+state.subnet
 id('controllerAccess').textContent=state.controller?tr('Controller access for Home Assistant at ',"Toegang voor Home Assistant op ")+state.controller:tr('Controller access is closed. Set HA_IP in Unraid to connect Home Assistant.',"Geen externe toegang tot de controllers. Stel HA_IP in op Unraid.")
 id('pin').textContent=tr('Certificate SHA-256 · ',"Certificaat SHA-256 · ")+state.fingerprint
 id('toggleLogin').textContent=state.open?tr('Require sign-in',"Inloggen verplichten"):tr('Disable sign-in',"Inloggen uitschakelen")
 id('toggleLogin').hidden=!state.user
 id('signOut').textContent=state.user?tr('Sign out',"Uitloggen"):tr('Administrator sign-in',"Inloggen als beheerder")
 id('signOut').onclick=async()=>{await auth({mode:'logout'});location.assign('/login.html')}
 id('toggleLogin').onclick=async()=>{
  if(!confirm(state.open?tr('Require a password again and end other sessions?',"Wachtwoord weer verplicht maken en andere sessies beëindigen?"):tr('Every client on ',"Iedereen op ")+state.subnet+tr(' will be able to manage devices and request a private firmware image. Disable sign-in?'," kan apparaten beheren en persoonlijke firmware aanvragen. Inloggen uitschakelen?")))return
  try{await auth({mode:'policy',open:!state.open,confirm:true});location.reload()}
  catch(err){id('protection').textContent=err.message}
 }
 id('newTicket').onclick=async()=>{
  try{id('ticket').textContent=(await auth({mode:'usb'})).ticket}
  catch{id('ticket').textContent=tr('Sign in as administrator under Connections first.',"Log eerst als beheerder in via Instellingen → Toegang.")}
 }
 setInterval(async()=>{
  try{if(!(await (await fetch('/api/access')).json()).allowed)location.reload()}catch{}
 },30000)
})()
