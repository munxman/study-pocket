'use strict';
(()=>{
 const API='https://study-pocket-sync.lindstrom.chatgpt.site',KEY='study-pocket:connection:v1';
 const en=document.documentElement.lang==='en',txt=(et,eng)=>en?eng:et;
 const read=(store,k)=>{try{return store.getItem(k);}catch{return null;}},write=(store,k,v)=>{store.setItem(k,v);if(store.getItem(k)!==v)throw Error('Storage unavailable');};
 let connection;try{connection=JSON.parse(read(localStorage,KEY)||'null');}catch{}
 const invitation=read(sessionStorage,'study-pocket:invitation');
 const bar=document.createElement('section');bar.className='backup-status';bar.hidden=!connection?.confirmed&&!invitation;bar.setAttribute('aria-label',txt('Privaatne sünkroonimine','Private sync'));
 const status=document.createElement('span');status.setAttribute('role','status');const retry=document.createElement('button');retry.textContent=txt('Sünkrooni nüüd','Sync now');const syncHint=document.createElement('span');syncHint.id='backup-sync-help';syncHint.className='backup-control-help';syncHint.textContent=txt('Saadab õpitöö kontole ja toob sealt uuemad tulemused.','Saves study progress to your account and brings back newer results.');retry.setAttribute('aria-describedby',syncHint.id);bar.append(status,retry,syncHint);
 (document.querySelector('header')||document.body).insertAdjacentElement('afterend',bar);
 let busy=false,timer=null,changed=false,initialized=false,lastError=null,lastAttempt=null,pendingWork=null;
 const reread=()=>{try{const saved=JSON.parse(read(localStorage,KEY)||'null');if(saved?.confirmed&&saved.key)connection=saved;}catch{}};
 const say=s=>{status.textContent=s;};
 const save=()=>write(localStorage,KEY,JSON.stringify(connection));
 async function request(path,method='GET',body){
  const r=await fetch(API+path,{method,credentials:'omit',cache:'no-store',headers:{...(connection?.key?{Authorization:'Bearer '+connection.key}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});
  if(r.status===401){const e=Error('Reconnect');e.auth=true;throw e;}if(r.status===409){const e=Error('Conflict');e.conflict=true;e.pairUsed=path==='/pair';throw e;}
  if(!r.ok){const e=Error('Sync unavailable');e.code='server_'+r.status;try{const detail=await r.json();if(['pairing_expired','pairing_already_used','origin_not_allowed','invalid_pairing'].includes(detail.error))e.code=detail.error;}catch{}throw e;}const v=await r.json();if(v.error)throw Error('Sync unavailable');return v;
 }
 async function privatePhotoPack(){
  const r=await fetch(API+'/family-photos',{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+connection.key},signal:AbortSignal.timeout(10000)});
  if(!r.ok||!r.headers.get('content-type')?.includes('application/json')||Number(r.headers.get('content-length')||0)>2000000)throw Error('Optional photos unavailable');
  const text=await r.text();if(text.length>2000000)throw Error('Optional photos unavailable');return text;
 }
 // Deliberate review requests are separate from progress sync. No retries, queued
 // prose, saved credentials in UI state, or canonical learning writes here.
 async function reviewIELTS(payload,{signal}={}){
  const fail=code=>Object.assign(Error('IELTS review unavailable'),{code});
  let paired;try{paired=JSON.parse(read(localStorage,KEY)||'null');}catch{}
  if(!paired?.confirmed||!/^[A-Za-z0-9_-]{43}$/.test(paired.key||''))throw fail('not_connected');
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw fail('offline');
  if(signal?.aborted)throw new DOMException('Review cancelled','AbortError');
  let encoded;try{encoded=JSON.stringify(payload);}catch{throw fail('invalid_request');}
  if(typeof encoded!=='string')throw fail('invalid_request');
  if(new TextEncoder().encode(encoded).length>40000)throw fail('request_too_large');
  const controller=new AbortController(),cancel=()=>controller.abort();
  signal?.addEventListener('abort',cancel,{once:true});
  const timeout=setTimeout(()=>controller.abort(),30000);
  try{
   const r=await fetch(API+'/ielts-feedback',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+paired.key,'Content-Type':'application/json'},body:encoded,signal:controller.signal});
   if(!r.headers.get('content-type')?.includes('application/json')||Number(r.headers.get('content-length')||0)>20000)throw fail('invalid_review');
   // Stop oversized streamed responses before buffering the entire body.
   const reader=r.body?.getReader();let text='';
   if(reader){const decoder=new TextDecoder();let size=0;const stopRead=()=>{reader.cancel().catch(()=>{});};controller.signal.addEventListener('abort',stopRead,{once:true});try{for(;;){if(controller.signal.aborted)throw new DOMException('Review cancelled','AbortError');const part=await reader.read();if(controller.signal.aborted)throw new DOMException('Review cancelled','AbortError');if(part.done)break;size+=part.value.byteLength;if(size>20000){await reader.cancel();throw fail('invalid_review');}text+=decoder.decode(part.value,{stream:true});}text+=decoder.decode();}finally{controller.signal.removeEventListener('abort',stopRead);await reader.cancel().catch(()=>{});reader.releaseLock();}}
   else{text=await r.text();if(new TextEncoder().encode(text).length>20000)throw fail('invalid_review');}
   if(controller.signal.aborted)throw new DOMException('Review cancelled','AbortError');
   let result;try{result=JSON.parse(text);}catch{throw fail('invalid_review');}
   if(!r.ok||result.error){const allowed=['feedback_unavailable','not_authorized','source_pending','source_changed','invalid_request','review_busy','review_timeout','invalid_review'];throw fail(allowed.includes(result.error)?result.error:'feedback_unavailable');}
   return result;
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',cancel);}
 }
 async function sync(){
  if(busy||!initialized)return;reread();if(!connection?.key||!connection.confirmed){lastError='not_connected';return;}bar.hidden=false;retry.hidden=false;
  busy=true;retry.disabled=true;changed=false;lastAttempt=Date.now();lastError=null;
  try{
   const S=window.BackupStore;if(S.corrupt())throw Error('Storage needs recovery');await S.flush();
   const remote=await request('/geometry-sync');if(remote.format!=='pocket-sync-v1'||!remote.modules)throw Error('Invalid response');
   // Preserve current local edits, including edits made during the network request.
   const values=Object.fromEntries(Object.entries(remote.modules).map(([k,v])=>[k,v.data]));
   await S.receive(values,connection.base||{});if(!S.isSaved()&&Object.keys(values).length)throw Error('Storage unavailable');
   connection.initialized=true;connection.base=values;connection.revisions=Object.fromEntries(Object.entries(remote.modules).map(([k,v])=>[k,v.revision]));save();
   let reportingPending=remote.reportingPending;
   for(const key of window.BackupModel.keys){
    const local=S.snapshot().modules[key];if(!local||JSON.stringify(local)===JSON.stringify(connection.base[key]))continue;
    // Never upload an initial blank module created by simply opening a page.
    if(!connection.base[key]&&!(local.sessions?.length||Object.keys(local.repairs||{}).length))continue;
    const sent=window.BackupModel.clone(local),v=await request('/geometry-sync','PUT',{module:key,revision:connection.revisions[key]||0,data:sent});
    await S.receive({[key]:v.data},{[key]:sent});connection.base[key]=v.data;connection.revisions[key]=v.revision;reportingPending ||= v.reportingPending;save();
   }
   const latest=S.snapshot().modules,pending=window.BackupModel.keys.some(k=>latest[k]&&JSON.stringify(latest[k])!==JSON.stringify(connection.base[k])&&(latest[k].sessions?.length||Object.keys(latest[k].repairs||{}).length));
   pendingWork=Boolean(pending);if(!pending)connection.lastSync=Date.now();save();
   say(pending?txt('Töö on seadmes. Uued vastused ootavad saatmist.','Saved here. New answers are waiting to upload.'):reportingPending?txt('Töö on kontol. Õpiülevaade uueneb järgmisel ühendusel.','Work saved to your account. Reporting will refresh on the next connection.'):txt('Automaatne sünkroonimine on sees · töö on kontol','Automatic sync is on · work saved to your account'));
   if(pending)schedule(1500);
   // This optional download never delays acknowledgement or uses the study queue.
   try{void window.FamilyPhotoDelivery?.run(privatePhotoPack)?.catch(()=>{});}catch{}
  }catch(e){
   lastError=e.auth?'authorization':e.conflict?'conflict':e.code||(/Storage|save|recovery/i.test(e.message)?'device_storage':'connection');
   say(e.auth?txt('Töö on seadmes alles. Ühendus vajab uut seadistuslinki. Ava „Uuendus ja ühendus“.','Your work is retained. This connection needs a new setup link. Open Update & connection.'):
    lastError==='device_storage'?txt('Seadmesse salvestamisel tekkis tõrge. Ava „Minu töö ja varukoopia“. Kontole jõudmine pole kinnitatud.','Device saving failed. Open Progress & backup. Account upload is not confirmed.'):
    txt('Kontole saatmine ei õnnestunud; põhjus võib olla ühenduses või teenuses. Töö jääb seadmesse. Vajuta „Sünkrooni nüüd“ või ava „Uuendus ja ühendus“.','Account sync failed: connection or service problem. Work remains here. Tap Sync now or open Update & connection.'));
   if(e.conflict)schedule(2000);
  }
  finally{busy=false;retry.disabled=false;if(changed)schedule(1500);}
 }
 function schedule(ms=1200){clearTimeout(timer);timer=setTimeout(sync,ms);}
 retry.onclick=()=>sync();
 async function ready(){
  if(initialized)return;initialized=true;
  if(connection?.confirmed){
   // Reopening a consumed invitation must not replace an established device connection.
   if(invitation)sessionStorage.removeItem('study-pocket:invitation');
   await sync();
  }else if(invitation){
   retry.hidden=true;say(txt('Ühenda see brauser üks kord. Edaspidi salvestub uus töö automaatselt kontole, kui äpp on internetiga avatud.','Connect this browser once. Afterwards, new work syncs automatically whenever the app is open online.'));
   const hasWork=window.BackupModel.summary(window.BackupStore.snapshot()).some(r=>r.completed||r.unfinished||r.applications||r.responses||r.mocks);
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';label.append(check,document.createTextNode(txt(' Selle brauseri senine töö on minu oma; ühenda see varasema ajalooga.',' The existing work in this browser is mine; merge it with my previous history.')));if(hasWork)bar.append(label);
   const pair=document.createElement('button');pair.textContent=txt('Ühendan oma õpiajaloo','Connect my study history');pair.disabled=hasWork;check.onchange=()=>pair.disabled=!check.checked;bar.append(pair);
   pair.onclick=async()=>{pair.disabled=true;try{
    const currentInvitation=read(sessionStorage,'study-pocket:invitation')||invitation;
    const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(currentInvitation)))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(!connection?.key||connection.invitationHash!==digest){const bytes=crypto.getRandomValues(new Uint8Array(32));connection={key:btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),confirmed:false,invitationHash:digest,base:{},revisions:{}};save();}
    await request('/pair','POST',{invitation:currentInvitation,deviceKey:connection.key});connection.confirmed=true;save();sessionStorage.removeItem('study-pocket:invitation');pair.remove();label.remove();retry.hidden=false;await sync();
   }catch(e){say(e.code==='pairing_expired'?txt('See seadistuslink ei kehti enam. Töö on alles. Küsi uus privaatne ühendamislink.','This setup link is no longer valid. Your work is retained. Ask for a fresh private connection link.'):e.pairUsed?txt('See seadistuslink on juba teises brauseris kasutatud. Automaatne sünkroonimine seal jätkub. Selle brauseri ühendamiseks küsi uus privaatne seadistuslink; siinne töö jääb alles.','This setup link was already used in another browser. Automatic sync continues there. Ask for a new private setup link for this browser; your local work is retained.'):txt('Ühendamine ei õnnestunud. Töö jääb alles. Proovi internetiga uuesti; vana või kasutatud link vajab asendamist.','Setup did not finish. Your work is retained. Retry online; an expired or used link needs replacing.'));pair.disabled=hasWork&&!check.checked;}};
  }else{retry.hidden=true;bar.hidden=true;}
 }
 window.addEventListener('backup-ready',ready,{once:true});if(window.BackupStore)ready();
 window.addEventListener('backup-changed',()=>{changed=true;schedule();});window.addEventListener('online',()=>schedule(0));document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(0);});setInterval(()=>{if(!document.hidden)schedule(0);},45000);
 window.addEventListener('storage',e=>{if(e.key===KEY)schedule(0);});
 window.PocketSync={sync,reviewIELTS,diagnostics:()=>({connected:Boolean(connection?.confirmed&&connection?.key),busy,lastAttempt,lastAcknowledged:connection?.lastSync||null,pending:pendingWork,error:lastError})};
})();
