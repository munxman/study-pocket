// Optional, independently retried exchange. No coupling to the lesson, timer,
// family media, external sites, or the legacy progress store's schema.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory;
 else if(!root.PairedWorkSync)root.PairedWorkSync=factory(root);
})(globalThis,w=>{
 'use strict';
 const M=w.PairedWorkModel,S=w.ScienceModel,P=w.PracticeLog;
 const [science,practice]=M.keys;
 const endpoint='https://study-pocket-sync.lindstrom.chatgpt.site/geometry-sync';
 const store=w.localStorage,conn=S.connection;
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const fail=reason=>{throw Error(reason);};
 const paired=()=>{
  const p=JSON.parse(store.getItem(conn)||'null');
  if(!p?.confirmed||p.confirmed!==true||typeof p.key!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(p.key)||
    typeof p.invitationHash!=='string'||!/^[a-f0-9]{64}$/.test(p.invitationHash))return null;
  return {key:p.key,scope:p.invitationHash};
 };
 function guard(session){
  if(!session||!eq(paired(),session))fail('changed');
 }
 const notify=()=>w.dispatchEvent(new w.Event('paired-work-received'));
 let busy=null,again=false,timer,wait=1500,last='waiting',lastAck=0;
 function display(mode){
  last=mode;
  const p=w.document.getElementById('paired-work-status');
  if(!p)return;
  p.textContent={
   local:'Ühendamata brauseris jääb töö ainult siia.',
   waiting:'Seadmes alles. Ootan ühendust kontoga.',
   saved:'Keemia ja füüsika eriharjutused ning proovitulemused on kontoga sünkroonis.',
   offline:'Õppida saab edasi. Sünkrooni proovin uuesti, kui ühendus taastub.',
   retry:'Kontole jõudmine on veel kinnitamata. Proovin uuesti. Saad edasi õppida.',
   reporting:'Töö on kontol. Õpiülevaade uueneb järgmisel ühendusel.',
   conflict:'Erinev versioon on selles brauseris eraldi alles. Saad edasi õppida.',
   auth:'Töö jääb siia. Kontoühendus vajab taastamist. Õppida saad edasi.'
  }[mode]||'';
 }
 async function request(session,payload){
  guard(session);
  const controller=new AbortController(),timeout=w.setTimeout(()=>controller.abort(),19000);
  try{
   const body=JSON.stringify(payload);
   if(new TextEncoder().encode(body).length>2000000)fail('size');
   const res=await w.fetch(endpoint,{method:'PUT',credentials:'omit',cache:'no-store',redirect:'error',
     headers:{Authorization:'Bearer '+session.key,'Content-Type':'application/json'},body,signal:controller.signal});
   guard(session);
   if(res.status===401||res.status===403)fail('auth');
   if(res.status===409)fail('revision');
   if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))fail('response');
   const obj=await res.json();guard(session);return obj;
  }finally{w.clearTimeout(timeout);}
 }
 function local(key){
  if(key===science){
    const book=S.open(store);
    return {book,data:M.project(book.state)};
  }
  const book=P.open(store),{items,unreadable}=book.list();
  return {book,data:{version:1,items},unreadable};
 }
 function accept(session,key,remote){
  guard(session);
  // Read again after the network round trip, including any answers made meanwhile.
  const {book,data,unreadable}=local(key),merged=M.merge(key,remote,data);
  let conflict=false;
  if(key===science){
   const current=book.state,next=M.local(merged,current);
   if(!eq(current,next)){
    const ids=new Set(M.conflicts(merged,current));
    guard(session);book.guard();
    if(ids.size){
     const copy={version:1,sessions:current.sessions.filter(x=>ids.has(x.id))};
     const key='science-recovery:v1:'+session.scope+':'+w.crypto.randomUUID();
     const value=JSON.stringify(copy);
     store.setItem(key,value);
     if(store.getItem(key)!==value)fail('recovery');
     conflict=true;
    }
    guard(session);book.guard();
    current.sessions=next.sessions;book.save();notify();
   }
  }else if(merged.items.length>data.items.length){
   // Import reuses its exact timestamp + multiplicity checks, with no overwrite.
   const proposal=book.preview(JSON.stringify({format:'practice-summary-v1',items:merged.items}));
   guard(session);
   const answer=proposal.confirm(()=>w.crypto.randomUUID());
   if(answer.added)notify();
   if(answer.remaining||proposal.rejected)fail('storage');
  }
  return {conflict,unreadable,pending:!eq(merged,remote)};
 }
 async function exchange(session){
  const res=await request(session,{module:'paired-work-index-v1',revision:0,data:{readOnly:true}});
  if(res.format!=='paired-work-v1'||!res.work||typeof res.work!=='object'||Array.isArray(res.work))fail('response');
  let reporting=res.reportingPending,conflict=false,problem=null;
  for(const key of M.keys){
   try{
    guard(session);
    const row=res.work[key];
    if(row!==undefined&&(!Number.isSafeInteger(row?.revision)||row.revision<1||!row.data))fail('revision_data');
    const remote=M.merge(key,null,row?.data||null),incoming=local(key);
    let merged=M.merge(key,remote,incoming.data);
    if(!eq(merged,remote)){
     const revision=row?.revision||0;
     const reply=await request(session,{module:key,revision,data:merged});
     if(!reply.data||!Number.isSafeInteger(reply.revision)||reply.revision!==revision+(reply.unchanged?0:1))fail('ack');
     merged=M.merge(key,null,reply.data);reporting ||= reply.reportingPending;
    }
    const result=accept(session,key,merged);
    conflict ||= result.conflict;
    if(result.pending)again=true;
    if(result.unreadable)problem='storage';
   }catch(e){
    guard(session);
    if(e.message==='auth')throw e;
    problem=e.message;
   }
  }
  guard(session);
  if(problem)fail(problem);
  if(again){display('waiting');return;}
  wait=1500;lastAck=Date.now();display(conflict?'conflict':reporting?'reporting':'saved');
 }
 function schedule(ms=550){
  w.clearTimeout(timer);timer=w.setTimeout(run,ms);
 }
 function run(){
  if(busy){again=true;return busy;}
  w.clearTimeout(timer);
  again=false;
  busy=Promise.resolve().then(async()=>{
   let session;
   try{
    session=paired();
    if(!session){lastAck=0;display('local');return;}
    if(w.navigator.onLine===false){display('offline');return;}
    await exchange(session);
   }catch(e){
    if(e.message==='changed'){lastAck=0;again=true;display('waiting');return;}
    if(e.message==='auth'){display('auth');return;}
    display('retry');
    if(!w.document.hidden)schedule(e.message==='revision'?950:wait);
    wait=Math.min(60000,wait*2);
   }
  }).finally(()=>{
   busy=null;
   if(again)schedule(400);
  });
  return busy;
 }
 function changed(){
  let current;
  try{current=paired();}catch{}
  if(!current){display('local');return;}
  display(w.navigator.onLine===false?'offline':'waiting');
  schedule();
 }
 function start(){
  const kick=()=>schedule(0);
  w.addEventListener('paired-work-changed',changed);
  w.addEventListener('paired-work-sync',kick);
  w.addEventListener('online',kick);
  w.addEventListener('pageshow',kick);
  w.addEventListener('storage',e=>{
   if(e.key===null||e.key===conn){
    let fresh;try{fresh=paired();}catch{}
    if(!eq(fresh,identity)){identity=fresh;lastAck=0;changed();}
   }else if(e.key.startsWith('study-science:v1:')||e.key.startsWith('opitasku-practice-log:v1:'))changed();
  });
  let identity;try{identity=paired();}catch{}
  w.document.addEventListener('visibilitychange',()=>{
   if(!w.document.hidden)kick();
   else if(last==='waiting'&&!busy)void run();
  });
  w.setInterval(()=>{if(!w.document.hidden&&!busy)kick();},90000);
  kick();
 }
 return {start,run,status:()=>({state:last,lastAck})};
});
