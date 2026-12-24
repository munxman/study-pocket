'use strict';
(()=>{
 const API='https://study-pocket-sync.lindstrom.chatgpt.site',KEY='study-pocket:connection:v1';
 const en=document.documentElement.lang==='en',txt=(et,eng)=>en?eng:et;
 const read=(store,k)=>{try{return store.getItem(k);}catch{return null;}},write=(store,k,v)=>{store.setItem(k,v);if(store.getItem(k)!==v)throw Error('Storage unavailable');};
 let connection;try{connection=JSON.parse(read(localStorage,KEY)||'null');}catch{}
 const invitation=read(sessionStorage,'study-pocket:invitation');
 const bar=document.createElement('section');bar.className='backup-status';bar.hidden=!connection?.confirmed&&!invitation;bar.setAttribute('aria-label',txt('Privaatne sünkroonimine','Private sync'));
 const status=document.createElement('span');status.setAttribute('role','status');const retry=document.createElement('button');retry.textContent=txt('Sünkrooni nüüd','Sync now');const syncHint=document.createElement('span');syncHint.id='backup-sync-help';syncHint.className='backup-control-help';syncHint.textContent=txt('Saadab õpitöö kontole ja toob sealt uuemad tulemused.','Saves study progress to your account and brings back newer results.');retry.setAttribute('aria-describedby',syncHint.id);bar.append(status,retry,syncHint);
 // A slow first sync must not push the question down while the timer runs.
 if(connection?.confirmed)bar.setAttribute('data-study-utility','true');
 if(connection?.confirmed&&window.PocketSettings)window.PocketSettings.syncStatus(bar,'');
 else (document.querySelector('header')||document.body).insertAdjacentElement('afterend',bar);
 let busy=false,timer=null,changed=false,initialized=false,lastError=null,lastAttempt=null,pendingWork=null,syncWork=null;
 const reread=()=>{try{const saved=JSON.parse(read(localStorage,KEY)||'null');if(saved?.confirmed&&saved.key)connection=saved;}catch{}};
 // The server can confirm pairing before the device has saved the connection
 // and cleared its invitation. Keep setup and its retry visible through both.
 let pairingVisible=false;
 const setupMessage=s=>{status.textContent=s;};
 const say=s=>{
  if(pairingVisible)return;
  status.textContent=s;
  // Pairing stays visible. Only confirmed sync can use the tools panel.
  if(connection?.confirmed){
   const problem=lastError||pendingWork?s:'';
   // If setup runs before the panel loads, leave unresolved warnings visible.
   bar.setAttribute('data-study-utility',String(!problem));
   window.PocketSettings?.syncStatus(bar,problem);
  }
 };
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
 // The selected submitted answer must finish its ordinary sync before a review.
 // Joining that sync must never cancel another subject's upload or create a
 // provider retry. Already acknowledged sources incur no extra sync request.
 async function feedbackSourceReady(payload,paired,signal){
  if(typeof payload?.sessionId!=='string'||typeof payload?.taskId!=='string'||typeof payload?.originalText!=='string'||!Number.isSafeInteger(payload?.sourceCompletedAt))return;
  const fail=code=>Object.assign(Error('IELTS review unavailable'),{code});
  const matches=source=>source?.completedAt===payload.sourceCompletedAt&&source.texts?.[payload.taskId]===payload.originalText;
  const acknowledged=()=>{
   let saved;try{saved=JSON.parse(read(localStorage,KEY)||'null');}catch{}
   if(!saved?.confirmed||saved.key!==paired.key)throw fail('not_connected');
   const local=window.BackupStore?.snapshot()?.modules?.['hendrik-ielts-v1']?.sessions;
   const current=Array.isArray(local)?local.filter(s=>s?.id===payload.sessionId):[];
   if(current.length!==1||!matches(current[0]))throw fail('source_changed');
   const sessions=saved.base?.['hendrik-ielts-v1']?.sessions;
   const found=Array.isArray(sessions)?sessions.filter(s=>s?.id===payload.sessionId):[];
   return found.length===1&&matches(found[0]);
  };
  if(acknowledged())return;
  const waiting=new AbortController(),cancel=()=>waiting.abort();
  let timedOut=false;
  signal.addEventListener('abort',cancel,{once:true});
  const limit=setTimeout(()=>{timedOut=true;waiting.abort();},10000);
  const waitFor=work=>new Promise((resolve,reject)=>{
   const stop=()=>{waiting.signal.removeEventListener('abort',stop);reject(timedOut?fail('source_pending'):new DOMException('Review cancelled','AbortError'));};
   if(waiting.signal.aborted){stop();return;}
   waiting.signal.addEventListener('abort',stop,{once:true});
   Promise.resolve(work).then(()=>{waiting.signal.removeEventListener('abort',stop);resolve();},error=>{waiting.signal.removeEventListener('abort',stop);reject(error);});
  });
  try{
   if(signal.aborted)cancel();
   const existing=syncWork;
   if(existing)await waitFor(existing);
   if(waiting.signal.aborted)throw timedOut?fail('source_pending'):new DOMException('Review cancelled','AbortError');
   if(!acknowledged())await waitFor(sync());
   if(signal.aborted)throw new DOMException('Review cancelled','AbortError');
   if(!acknowledged())throw fail(lastError==='authorization'?'not_authorized':'source_pending');
  }finally{clearTimeout(limit);signal.removeEventListener('abort',cancel);}
 }
 // Deliberate review requests use the existing sync before one provider request.
 // No provider retries, queued prose or saved credentials in UI state.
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
   await feedbackSourceReady(payload,paired,controller.signal);
   if(controller.signal.aborted)throw new DOMException('Review cancelled','AbortError');
   // Even an acknowledged source yields above; a pairing revoked or replaced
   // during that turn must not send a review with the previously captured key.
   let currentPairing;try{currentPairing=JSON.parse(read(localStorage,KEY)||'null');}catch{}
   if(!currentPairing?.confirmed||currentPairing.key!==paired.key)throw fail('not_connected');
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
 // Let the progress view refresh even if no module changed. No credentials or data in the event.
 function syncStateChanged(){
  if(document.getElementById?.('progress-scope'))window.dispatchEvent(new Event('pocket-sync-state'));
 }
 function sync(){
  if(syncWork)return syncWork;
  syncWork=runSync().finally(()=>{syncWork=null;});return syncWork;
 }
 async function runSync(){
  if(busy||!initialized)return;reread();if(!connection?.key||!connection.confirmed){lastError='not_connected';return;}bar.hidden=false;retry.hidden=false;
  busy=true;retry.disabled=true;changed=false;lastAttempt=Date.now();lastError=null;
  syncStateChanged();
  const syncKey=connection.key,checkConnection=()=>{
   let saved;try{saved=JSON.parse(read(localStorage,KEY)||'null');}catch{}
   if(!saved?.confirmed||saved.key!==syncKey){const error=Error('Connection changed');error.auth=true;throw error;}
  };
  try{
   const S=window.BackupStore;if(S.corrupt())throw Error('Storage needs recovery');await S.flush();checkConnection();
   const remote=await request('/geometry-sync');if(remote.format!=='pocket-sync-v1'||!remote.modules)throw Error('Invalid response');
   checkConnection();
   // Preserve current local edits, including edits made during the network request.
   const values=Object.fromEntries(Object.entries(remote.modules).map(([k,v])=>[k,v.data]));
   await S.receive(values,connection.base||{});if(!S.isSaved()&&Object.keys(values).length)throw Error('Storage unavailable');checkConnection();
   connection.initialized=true;connection.base=values;connection.revisions=Object.fromEntries(Object.entries(remote.modules).map(([k,v])=>[k,v.revision]));save();
   let reportingPending=remote.reportingPending;
   for(const key of window.BackupModel.keys){
    const local=S.snapshot().modules[key];if(!local||JSON.stringify(local)===JSON.stringify(connection.base[key]))continue;
    // Never upload an initial blank module created by simply opening a page.
    if(!connection.base[key]&&!(local.sessions?.length||Object.keys(local.repairs||{}).length))continue;
    const sent=window.BackupModel.clone(local),v=await request('/geometry-sync','PUT',{module:key,revision:connection.revisions[key]||0,data:sent});
    checkConnection();await S.receive({[key]:v.data},{[key]:sent});checkConnection();connection.base[key]=v.data;connection.revisions[key]=v.revision;reportingPending ||= v.reportingPending;save();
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
  finally{busy=false;retry.disabled=false;if(changed)schedule(1500);syncStateChanged();}
 }
 function schedule(ms=1200){clearTimeout(timer);timer=setTimeout(sync,ms);}
 retry.onclick=()=>{window.dispatchEvent?.(new Event('paired-work-sync'));return sync();};
 async function ready(){
  if(initialized)return;initialized=true;
  if(connection?.confirmed){
   // Reopening a consumed invitation must not replace an established device connection.
   if(invitation)sessionStorage.removeItem('study-pocket:invitation');
   await sync();
  }else if(invitation){
   pairingVisible=true;retry.hidden=true;setupMessage(txt('Ühenda see brauser üks kord. Edaspidi salvestub uus töö automaatselt kontole, kui äpp on internetiga avatud.','Connect this browser once. Afterwards, new work syncs automatically whenever the app is open online.'));
   const hasWork=window.BackupModel.summary(window.BackupStore.snapshot()).some(r=>r.completed||r.unfinished||r.applications||r.responses||r.mocks);
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';label.append(check,document.createTextNode(txt(' Selle brauseri senine töö on minu oma; ühenda see varasema ajalooga.',' The existing work in this browser is mine; merge it with my previous history.')));if(hasWork)bar.append(label);
   const pair=document.createElement('button');pair.textContent=txt('Ühendan oma õpiajaloo','Connect my study history');pair.disabled=hasWork;check.onchange=()=>pair.disabled=!check.checked;bar.append(pair);
   pair.onclick=async()=>{pair.disabled=true;try{
    const currentInvitation=read(sessionStorage,'study-pocket:invitation')||invitation;
    const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(currentInvitation)))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(!connection?.key||connection.invitationHash!==digest){const bytes=crypto.getRandomValues(new Uint8Array(32));connection={key:btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),confirmed:false,invitationHash:digest,base:{},revisions:{}};save();}
    await request('/pair','POST',{invitation:currentInvitation,deviceKey:connection.key});connection.confirmed=true;save();window.dispatchEvent?.(new Event('paired-work-sync'));sessionStorage.removeItem('study-pocket:invitation');pair.remove();label.remove();pairingVisible=false;retry.hidden=false;await sync();
   }catch(e){setupMessage(e.code==='pairing_expired'?txt('See seadistuslink ei kehti enam. Töö on alles. Küsi uus privaatne ühendamislink.','This setup link is no longer valid. Your work is retained. Ask for a fresh private connection link.'):e.pairUsed?txt('See seadistuslink on juba teises brauseris kasutatud. Automaatne sünkroonimine seal jätkub. Selle brauseri ühendamiseks küsi uus privaatne seadistuslink; siinne töö jääb alles.','This setup link was already used in another browser. Automatic sync continues there. Ask for a new private setup link for this browser; your local work is retained.'):txt('Ühendamine ei õnnestunud. Töö jääb alles. Proovi internetiga uuesti; vana või kasutatud link vajab asendamist.','Setup did not finish. Your work is retained. Retry online; an expired or used link needs replacing.'));pair.disabled=hasWork&&!check.checked;}};
  }else{retry.hidden=true;bar.hidden=true;}
 }
 window.addEventListener('backup-ready',ready,{once:true});if(window.BackupStore)ready();
 window.addEventListener('backup-changed',()=>{changed=true;schedule();});window.addEventListener('online',()=>schedule(0));document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(0);});setInterval(()=>{if(!document.hidden)schedule(0);},45000);
 window.addEventListener('storage',e=>{if(e.key===KEY)schedule(0);});
 window.PocketSync={sync,reviewIELTS,diagnostics:()=>({connected:Boolean(connection?.confirmed&&connection?.key),busy,lastAttempt,lastAcknowledged:connection?.lastSync||null,pending:pendingWork,error:lastError})};
 syncStateChanged();
})();
