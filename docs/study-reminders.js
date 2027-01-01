'use strict';
// Optional phone controls only. Never read a lesson, post answers, request a
// permission on load, or make an update or a notification necessary to study.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else try{api.install(root);}catch{/* Unavailable on this device. */}
})(globalThis,()=>{
 const CONNECTION='study-pocket:connection:v1', MODULE='study-nudge-v1';
 const END=Date.parse('2027-02-01T00:00:00+02:00');
 const SEEN='study-nudge-offered-v1', OWNER='study-nudge-device-v1';
 const URL_API='https://study-pocket-sync.lindstrom.chatgpt.site/geometry-sync';
 function pairing(w){
  try{
   const p=JSON.parse(w.localStorage.getItem(CONNECTION));
   if(p?.confirmed===true&&typeof p.key==='string'&&/^[\w-]{43}$/.test(p.key)&&
      typeof p.invitationHash==='string'&&/^[a-f0-9]{64}$/.test(p.invitationHash))
    return {key:p.key,scope:p.invitationHash};
  }catch{}
  return null;
 }
 function platform(w){
  const n=w.navigator,ua=n.userAgent||'';
  const mobile=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&n.maxTouchPoints>1);
  const mac=/Macintosh/.test(ua)&&/Version\/.*Safari\//.test(ua)&&!/Chrome|Chromium|Edg\//.test(ua);
  if(!w.isSecureContext||!(mobile||mac))return null;
  if(mobile&&!n.standalone&&!w.matchMedia?.('(display-mode: standalone)').matches)return 'browser';
  if(!n.serviceWorker||!w.Notification||!w.PushManager)return null;
  return mobile?'phone':'mac';
 }
 function requireValue(ok){if(!ok)throw Error('reminder unavailable');}
 function limit(w,promise,ms){
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{
   timer=w.setTimeout(()=>reject(Error('timeout')),ms);
  })]).finally(()=>w.clearTimeout(timer));
 }
 async function pushWorker(w,reg){
  // A page may be new while an older offline pack is still active.
  const ch=new w.MessageChannel();
  try{
   const reply=new Promise(resolve=>{ch.port1.onmessage=e=>resolve(e.data?.version===1);});
   reg.active.postMessage({type:'study-reminder-version'},[ch.port2]);
   return await limit(w,reply,2200);
  }finally{ch.port1.close();}
 }
 function appKey(w,key){
  requireValue(typeof key==='string'&&/^[\w-]{87}=?$/.test(key));
  const result=Uint8Array.from(w.atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  requireValue(result.length===65&&result[0]===4);
  return result;
 }
 function apple(endpoint){
  try{const u=new URL(endpoint);return u.origin==='https://web.push.apple.com'&&
   !u.username&&!u.password&&u.pathname.length>1&&!u.hash;}catch{return false;}
 }
 function client(w,session){
  const key='study-nudge-pending-v1:'+session.scope;
  let registration,sub,publicKey;
  // A queued request contains only the local preference, never an address,
  // credentials, study data or the push subscription.
  function pending(){
   try{
    const v=JSON.parse(w.localStorage.getItem(key));
    if(v?.action==='disable'||(v?.action==='snooze'&&Number.isSafeInteger(v.until)&&v.until>Date.now()))return v;
   }catch{}
   return null;
  }
  function queue(v){
   guard();
   try{
    if(v)w.localStorage.setItem(key,JSON.stringify(v));
    else w.localStorage.removeItem(key);
   }catch{}
  }
  function guard(){
   const p=pairing(w);
   requireValue(session&&p&&p.scope===session.scope&&p.key===session.key);
  }
  async function send(action,subscription,until){
   guard();
   requireValue(w.navigator.onLine!==false);
   const data={action};
   if(until)data.until=until;
   if(subscription){
    requireValue(apple(subscription.endpoint));
    if(action==='enable')data.subscription=subscription.toJSON();
    else data.endpoint=subscription.endpoint;
   }
   const response=await w.fetch(URL_API,{method:'PUT',credentials:'omit',cache:'no-store',
    redirect:'error',referrerPolicy:'no-referrer',signal:w.AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer '+session.key,'Content-Type':'application/json'},
    body:JSON.stringify({module:MODULE,revision:0,data})});
   guard();
   requireValue(response.ok&&response.headers.get('content-type')?.includes('application/json'));
   const state=await response.json();guard();
   requireValue(state?.format===MODULE&&typeof state.enabled==='boolean'&&!state.error);
   return state;
  }
  async function check(){
   guard();publicKey=null;
   registration=await limit(w,w.navigator.serviceWorker.ready,6500);
   requireValue(registration.scope===new URL('./',w.location.href).href&&registration.pushManager);
   const existing=await limit(w,registration.pushManager.getSubscription(),5000);
   guard();
   // An account switch must never transfer or re-register the previous endpoint.
   if(existing&&(!apple(existing.endpoint)||w.localStorage.getItem(OWNER)!==session.scope)){
    sub=null;return {foreign:true};
   }
   sub=existing;
   if(pending()?.action==='disable')return disable();
   if(!await pushWorker(w,registration))return {oldWorker:true};
   const state=await send('status',sub);
   if(state.otherDevice)return state;
   if(state.enabled&&pending()?.action==='snooze'&&!state.autoPaused&&sub){
    const until=pending()?.until;
    if(until&&state.pausedUntil<until)return snooze(until);
   }
   queue(null);
   if(state.enrollmentOpen)publicKey=appKey(w,state.publicKey);
   return state;
  }
  async function enable(){
   guard();
   requireValue(publicKey&&w.Notification.permission!=='denied'&&w.navigator.onLine!==false);
   // Directly inside the tap, before any await. The system asks for permission.
   const wasNew=!sub;
   if(wasNew){
    w.localStorage.setItem(OWNER,session.scope);
    requireValue(w.localStorage.getItem(OWNER)===session.scope);
   }
   const selected=sub||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
   try{
    guard();
    requireValue(w.localStorage.getItem(OWNER)===session.scope&&apple(selected.endpoint));
    const state=await send('enable',selected);
    requireValue(state.enabled&&!state.otherDevice&&!state.expired);
    queue(null);sub=selected;
    return state;
   }catch(e){
    // A dropped confirmation or changed account cannot leave a new phone opted in.
    if(wasNew)try{await selected.unsubscribe();}catch{}
    throw e;
   }
  }
  async function snooze(until=Date.now()+7*86400000){
   guard();requireValue(sub&&Date.now()<until);
   queue({action:'snooze',until});
   const state=await send('snooze',sub,until);
   requireValue(!state.otherDevice&&state.pausedUntil>Date.now());
   if(pending()?.until===until)queue(null);
   return state;
  }
  async function disable(){
   guard();
   const target=sub;queue({action:'disable'});
   // Revoke locally even without internet, in parallel with server removal.
   const [local,remote]=await Promise.allSettled([
    target?limit(w,Promise.resolve().then(()=>target.unsubscribe()),6000):Promise.resolve(true),
    send('disable',target)
   ]);
   if(local.status==='fulfilled'&&local.value===true){
    sub=null;
    try{for(const n of await registration.getNotifications({tag:'study-reminder'}))n.close();}catch{}
   }
   guard();
   const server=remote.status==='fulfilled'&&!remote.value.enabled&&!remote.value.otherDevice;
   if(server)queue(null);
   requireValue(server||target&&!sub);
   return {disabled:true,localOnly:!server};
  }
  return {check,enable,snooze,disable,pending,subscribed:()=>Boolean(sub)};
 }
 function install(w){
  const d=w.document,platformKind=platform(w);
  if(!platformKind)return;
  const settings=d.getElementById('study-settings'),invite=d.getElementById('reminder-invite');
  const host=d.getElementById('reminder-controls')||settings;
  if(!host)return;
  const el=(tag,text)=>{const elem=d.createElement(tag);if(text)elem.textContent=text;return elem;};
  const panel=el('details'),summary=el('summary','Õpimeeldetuletused'),copy=el('p'),note=el('p'),choices=el('div');
  panel.id='study-reminder';panel.hidden=true;choices.className='reminder-actions';note.setAttribute('role','status');
  panel.append(summary,copy,note,choices);host.append(panel);host.hidden=false;
  const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b;};
  let session,api,busy=false,observer;
  function seen(){try{w.localStorage.setItem(SEEN,'1');}catch{}}
  function hide(){seen();observer?.disconnect();if(invite)invite.hidden=true;}
  function offer(){
   if(!invite||Date.now()>=END||platformKind==='mac'||w.Notification?.permission==='denied'||w.localStorage.getItem(SEEN))return;
   const show=button('Kas tuletan vahel õppimist meelde?',()=>{
    hide();settings.open=true;panel.open=true;summary.focus({preventScroll:true});panel.scrollIntoView({block:'center'});
   });
   const close=button('×',hide);close.setAttribute('aria-label','Peida meeldetuletuste pakkumine');
   invite.replaceChildren(show,close);invite.hidden=false;
   if(w.IntersectionObserver){
    observer=new w.IntersectionObserver(rows=>{
     if(rows.some(r=>r.isIntersecting)&&!d.hidden){seen();observer.disconnect();}
    });
    observer.observe(invite);
   }else seen();
  }
  function choice(key,label){
   const b=button(label,()=>run(key));b.dataset.choice=key;choices.append(b);
  }
  const short=ms=>new Intl.DateTimeFormat('et-EE',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Europe/Tallinn'}).format(ms);
  function draw(state){
   choices.replaceChildren();
   copy.textContent='Tuletan õppimist meelde õhtupoolikul, tavaliselt kord nädalas. Teen seda vaid siis, kui kontole pole vähemalt kolm päeva uut õpitööd jõudnud. Teavitust puudutades avan ühe SAT-i ülesande.';
   if(state?.foreign){
    note.textContent='Selles seadmes on teine teavitusühendus. Saad seda muuta seadme teavituste seadetes.';return;
   }
   if(state?.otherDevice){
    note.textContent='Teavitused on teises seadmes. Seadeid saad muuta seal.';return;
   }
   if(state?.disabled){
    note.textContent=state.localOnly?'Selles seadmes on teavitused välja lülitatud. Serveri kinnitust ei saanud.':'Teavitused on välja lülitatud.';
    choice('check','Kontrollin seadeid');return;
   }
   if(state?.oldWorker){
    note.textContent='Teavitused pole siin veel valmis. Saad õppimist jätkata.';choice('check','Proovin uuesti');
   }else if(!state){
    note.textContent=api.pending()?'Muudatus on kinnitamata. Proovin uuesti internetiühenduse taastumisel.':
     'Ei saanud teavituste seisu kinnitada. Proovi hiljem uuesti. Õppida saad edasi.';
    choice('check','Proovin uuesti');
    if(api.subscribed()&&!api.pending())choice('snooze','Paus 7 päevaks');
   }else if(w.Notification.permission==='denied'){
    note.textContent='Teavitused on seadmes keelatud. Soovi korral saad neid lubada seadme teavituste seadetes.';
   }else if(state.autoPaused){
    note.textContent='Õpimeeldetuletused jäid pikema pausi järel seisma.';
   }else if(state.enabled&&api.subscribed()&&!state.expired){
    const paused=state.pausedUntil>Date.now();
    note.textContent=paused?'Meeldetuletused on pausil kuni '+short(state.pausedUntil)+'.':
      'Teavitused on sees kuni '+short(state.expiresAt)+'. Pikema õppepausi korral peatuvad ka meeldetuletused.';
    if(!paused)choice('snooze','Paus 7 päevaks');
   }else if(!state.enrollmentOpen||state.expired){
    note.textContent=state.expired?'Neli nädalat sai läbi. Meeldetuletusi enam ei tule.':'Teavituste prooviperioodiga ei saa enam liituda.';
   }else{
    note.textContent='Saad meeldetuletused igal ajal peatada või välja lülitada lehel „Minu töö“.';
    choice('enable',state.expiresAt>Date.now()?'Luban kuni '+short(state.expiresAt):'Luban teavitused 4 nädalaks');
   }
   if(api.subscribed()||state?.enabled)choice('disable','Lülitan välja');
  }
  async function run(key,reveal=false){
   if(busy||!api)return;
   const current=api;busy=true;choices.replaceChildren();note.textContent=key==='check'?'Kontrollin…':'Ootan kinnitust…';
   const before=w.scrollY;
   try{
    const state=await current[key]();
    if(api===current)draw(state);
   }catch{
    if(api===current){
     draw(null);
     if(w.Notification.permission==='denied'||key==='enable'&&w.Notification.permission==='default')
      note.textContent='Teavituste luba jäi andmata. Õppida saad edasi.';
    }
   }finally{
    if(api===current){
     busy=false;
     // Keep newly loaded actions visible on small screens. Never pull someone
     // back into settings if they already moved on while a request was pending.
     if(reveal&&panel.open&&!d.hidden&&w.scrollY===before){
      const bounds=panel.getBoundingClientRect();
      if(bounds.top>=0&&bounds.top<w.innerHeight&&bounds.bottom>w.innerHeight)
       panel.scrollIntoView({block:'center'});
     }
    }
   }
  }
  function reset(){
   const next=pairing(w);
   if(next?.key===session?.key&&next?.scope===session?.scope)return;
   observer?.disconnect();if(invite)invite.hidden=true;
   session=next;api=null;busy=false;panel.open=false;panel.hidden=true;
   note.textContent='';choices.replaceChildren();
   if(!session)return;
   panel.hidden=false;
   if(platformKind==='browser'){
    copy.textContent='iPhone’is ja iPadis töötavad teavitused avakuva äpis. Kui sul on Õpitasku ikoon juba olemas, ava see ja vali „Minu töö“.';
    note.textContent='Uue ikooni saad lisada Safari jagamismenüüst. Uus ikoon vajab oma ühendust ega pruugi näidata siin sünkroonimata tööd. Õppimiseks pole seda vaja.';
   }else{
    api=client(w,session);
    retryPending();
   }
   try{offer();}catch{/* Preferences remain available in Minu töö. */}
  }
  function retryPending(){
   if(api?.pending()&&w.navigator.onLine!==false)run('check');
  }
  w.addEventListener('online',retryPending);
  panel.addEventListener('toggle',()=>{if(panel.open){hide();run('check',true);}});
  w.addEventListener('storage',e=>{if(!e.key||e.key===CONNECTION)reset();});
  w.addEventListener('paired-work-sync',reset);
  w.addEventListener('pageshow',reset);
  reset();
 }
 return {platform,pairing,client,install};
});
