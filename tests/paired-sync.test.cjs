'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const factory=require('../src/paired-sync.js');
const M=require('../src/paired-work-model.js'),S=require('../src/science-model.js'),P=require('../src/practice-log-model.js');
const [SCI,LOG]=M.keys,INDEX='paired-work-index-v1',T=Date.parse('2026-12-24T11:00:00Z');
const sat=(score=610)=>({exam:'sat',date:'2026-12-23',scope:'full',seen:'unknown',timed:true,
 gap:'time',focus:'math',results:{math:{score},rw:{score:670}}});
function memory(){
 const map=new Map();
 return {map,get length(){return map.size;},key:i=>Array.from(map.keys())[i]??null,
   getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}
function identify(store,letter='a'){
 const pair={confirmed:true,invitationHash:letter.repeat(64),key:letter.repeat(43)};
 store.setItem(S.connection,JSON.stringify(pair));
 return pair;
}
function makeSession(store,id='test-1',draft='0,5',submit=true,at=T){
 const book=S.open(store),s=S.create(book.state,'moles',id,3,false,at);
 S.visit(book.state,s,at).draft=draft;
 if(submit)assert.ok(S.submit(book.state,s,at+1));
 book.save();
 return book.state;
}
function addLog(store,score=610){
 P.open(store).save(sat(score),crypto.randomUUID(),T);
}
function barrier(){
 let done,entered;
 const gate=new Promise(resolve=>{done=resolve;});
 const started=new Promise(resolve=>{entered=resolve;});
 return {started,done,wait:()=>{entered();return gate;}};
}
// Entire exchange, including the response to a read-only index request, is
// in memory. The production fetch function never runs, even on failure.
function client(remote={}){
 const store=memory(),calls=[],node={},timers=new Map(),status={textContent:''};
 let seq=0,received=0;
 const reply=(payload,{module,revision,data}=payload)=>{
  if(module===INDEX)return Response.json({format:'paired-work-v1',work:remote});
  const old=remote[module];
  if(revision!==(old?.revision||0))return Response.json({}, {status:409});
  const next={revision:revision+1,data:M.merge(module,old?.data,data)};
  remote[module]=next;
  return Response.json(next);
 };
 const w=Object.assign(new EventTarget(),{
  localStorage:store,ScienceModel:S,PracticeLog:P,PairedWorkModel:M,crypto,Event,
  navigator:{onLine:true},document:Object.assign(new EventTarget(),{hidden:false,getElementById:()=>status}),
  setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},clearTimeout:id=>timers.delete(id),
  setInterval:fn=>{node.interval=fn;},
  async fetch(url,options){
   const payload=JSON.parse(options.body);
   calls.push({url,options,payload});
   return node.interceptor?node.interceptor(payload,options,()=>reply(payload)):reply(payload);
  }
 });
 w.addEventListener('paired-work-received',()=>received++);
 const sync=factory(w);
 function timer(ms){
  const pair=[...timers].find(([,e])=>e.ms===ms);
  assert.ok(pair,'expected timer '+ms+' ms in '+JSON.stringify([...timers.values()]));
  timers.delete(pair[0]);
  return pair[1].fn();
 }
 return Object.assign(node,{w,sync,store,timers,timer,remote,calls,status,received:()=>received,
   posted:()=>calls.filter(x=>x.payload.module!==INDEX),state:()=>sync.status().state});
}
test('first paired open backfills only the current scope and subsequent replay makes no duplicate write',async()=>{
 const c=client();
 makeSession(c.store,'never-send-unpaired');
 addLog(c.store,490);
 c.sync.start();await c.timer(0);
 assert.equal(c.state(),'local');assert.equal(c.calls.length,0);
 const old=identify(c.store,'b');
 makeSession(c.store,'never-send-different-pairing');
 addLog(c.store,480);
 const pair=identify(c.store);
 makeSession(c.store,'actual');
 makeSession(c.store,'pending','private working notes',false,T+10);
 addLog(c.store);
 c.store.setItem('study-editor','private working notes');
 c.store.setItem('science-recovery:v1:'+pair.invitationHash+':test','never-send-recovery');
 c.w.dispatchEvent(new Event('paired-work-sync'));await c.timer(0);
 assert.equal(c.state(),'saved');
 assert.ok(c.sync.status().lastAck>0);
 assert.deepEqual(c.posted().map(x=>x.payload.module),[SCI,LOG]);
 for(const {url,options:o} of c.calls){
  assert.equal(url,'https://study-pocket-sync.lindstrom.chatgpt.site/geometry-sync');
  assert.equal(o.method,'PUT');assert.equal(o.credentials,'omit');assert.equal(o.cache,'no-store');assert.equal(o.redirect,'error');
  assert.equal(o.headers.Authorization,'Bearer '+pair.key);
  for(const secret of ['never-send','private working notes',old.key,old.invitationHash,pair.key,pair.invitationHash])
   assert.ok(!o.body.includes(secret));
 }
 assert.deepEqual(c.remote[SCI].data.sessions.map(a=>a.id),['actual','pending']);
 assert.equal(c.remote[SCI].data.sessions[1].work['moles-v1-step0'].draft,'');
 assert.equal(S.open(c.store).state.sessions[1].work['moles-v1-step0'].draft,'private working notes');
 assert.deepEqual(c.remote[LOG].data.items,[{...sat(),at:T}]);
 await c.sync.run();assert.equal(c.posted().length,2);
 // A second legitimately paired browser can restore the same account data.
 const second=client(c.remote);identify(second.store,'c');await second.sync.run();
 assert.equal(second.state(),'saved');assert.equal(second.posted().length,0);
 assert.deepEqual(S.open(second.store).state,second.remote[SCI].data);
 assert.deepEqual(P.open(second.store).list().items,c.remote[LOG].data.items);
 assert.equal(second.received(),2);
 await second.sync.run();
 assert.equal(second.posted().length,0);assert.equal(second.received(),2);
});
test('offline changes resume on reconnect and visible return, with no pairing or status prerequisite',async()=>{
 const c=client();identify(c.store);c.w.navigator.onLine=false;
 c.sync.start();await c.timer(0);
 assert.equal(c.state(),'offline');assert.equal(c.calls.length,0);
 makeSession(c.store);c.w.dispatchEvent(new Event('paired-work-changed'));await c.timer(550);
 assert.equal(c.calls.length,0);
 c.w.navigator.onLine=true;c.w.dispatchEvent(new Event('online'));await c.timer(0);
 assert.equal(c.remote[SCI].revision,1);
 addLog(c.store);c.w.document.dispatchEvent(new Event('visibilitychange'));await c.timer(0);
 assert.equal(c.remote[LOG].revision,1);
 c.w.dispatchEvent(new Event('pageshow'));await c.timer(0);
 assert.equal(c.posted().length,2);
 assert.equal(c.state(),'saved');
});
test('timeout aborts and retries, backoff resets after a successful exchange',async()=>{
 const c=client(),sleep=barrier();identify(c.store);makeSession(c.store);
 let aborted=0;
 c.interceptor=(p,opt)=>new Promise((resolve,reject)=>{
  opt.signal.addEventListener('abort',()=>{aborted++;reject(Error('test abort'));},{once:true});
  void sleep.wait();
 });
 const pending=c.sync.run();await sleep.started;
 c.timer(19000);await pending;
 assert.equal(aborted,1);assert.equal(c.state(),'retry');assert.equal(c.sync.status().lastAck,0);
 c.interceptor=()=>{throw Error('offline');};
 await c.timer(1500);assert.equal(c.state(),'retry');
 c.interceptor=null;await c.timer(3000);assert.equal(c.state(),'saved');
 assert.equal(c.remote[SCI].revision,1);
 c.interceptor=()=>{throw Error('offline');};
 await c.sync.run();c.interceptor=null;await c.timer(1500);
 assert.equal(c.state(),'saved');assert.equal(c.posted().length,1);
});
test('lost acknowledgement after commit does not duplicate results on next sync',async()=>{
 const c=client();identify(c.store);addLog(c.store);
 c.interceptor=(p,o,reply)=>{
  const response=reply();
  if(p.module===LOG)throw Error('connection closed');
  return response;
 };
 await c.sync.run();assert.equal(c.state(),'retry');
 assert.equal(c.remote[LOG].revision,1);
 c.interceptor=null;await c.timer(1500);
 assert.equal(c.state(),'saved');assert.equal(c.posted().length,1);
 assert.equal(c.remote[LOG].data.items.length,1);
});
test('revision conflict fetches again, preserves both independent sets, and continues the log exchange',async()=>{
 const c=client();identify(c.store);
 const local=makeSession(c.store,'first'),elsewhere=makeSession(memory(),'elsewhere','2',true,T+10);
 addLog(c.store);
 c.interceptor=(p,o,reply)=>{
  if(p.module===SCI)c.remote[SCI]={revision:1,data:elsewhere};
  return reply();
 };
 await c.sync.run();
 assert.equal(c.state(),'retry');
 assert.deepEqual(S.open(c.store).state,local);
 assert.equal(c.remote[LOG].revision,1);
 c.interceptor=null;await c.timer(950);
 assert.equal(c.remote[SCI].revision,2);assert.equal(c.state(),'saved');
 assert.deepEqual(c.remote[SCI].data.sessions.map(s=>s.id),['first','elsewhere']);
 assert.deepEqual(S.open(c.store).state,c.remote[SCI].data);
 assert.equal(c.remote[LOG].revision,1);
});
test('conflicting frozen answer is copied privately and canonical immutable result survives',async()=>{
 const original=makeSession(memory(),'same','7');
 const c=client({[SCI]:{revision:3,data:original}}),pair=identify(c.store);
 const local=makeSession(c.store,'same','0,5');
 await c.sync.run();assert.equal(c.state(),'conflict');
 const copies=[...c.store.map].filter(([k])=>k.startsWith('science-recovery:v1:'+pair.invitationHash+':'));
 assert.equal(copies.length,1);assert.deepEqual(JSON.parse(copies[0][1]),local);
 assert.deepEqual(S.open(c.store).state,original);
 assert.equal(c.posted().length,0);
 await c.sync.run();assert.equal(c.posted().length,0);
});
test('unreadable remote module never overwrites local history and does not starve the other module',async()=>{
 for(const bad of [{revision:0,data:{version:1,sessions:[]}},{revision:1,data:{version:1,sessions:[{bad:true}]}}]){
  const c=client({[SCI]:bad});identify(c.store);
  const local=makeSession(c.store);addLog(c.store);
  await c.sync.run();assert.equal(c.state(),'retry');assert.equal(c.sync.status().lastAck,0);
  assert.deepEqual(S.open(c.store).state,local);assert.equal(c.remote[SCI],bad);
  assert.deepEqual(c.posted().map(x=>x.payload.module),[LOG]);
  delete c.remote[SCI];await c.sync.run();
  assert.equal(c.state(),'saved');assert.equal(c.remote[SCI].revision,1);
 }
});
test('pairing change while a read, write or response body is pending cannot apply another profile’s work',async()=>{
 for(const point of ['index','upload','body']){
  const remote=makeSession(memory(),'other-account-data');
  const c=client({[SCI]:{revision:1,data:remote}});
  identify(c.store);
  const current=makeSession(c.store,'newer');
  addLog(c.store);
  const hold=barrier();
  c.interceptor=async(p,o,reply)=>{
   const response=reply();
   if(point==='body'&&p.module===INDEX){
    const read=response.json.bind(response);
    response.json=async()=>{await hold.wait();return read();};
   }
   if((point==='index'&&p.module===INDEX)||(point==='upload'&&p.module===SCI))await hold.wait();
   return response;
  };
  const pending=c.sync.run();await hold.started;
  identify(c.store,'b');hold.done();await pending;
  assert.equal(c.sync.status().lastAck,0);
  assert.equal(S.open(c.store).state.sessions.length,0);
  assert.equal(P.open(c.store).list().items.length,0);
  assert.equal(c.posted().filter(x=>x.payload.module===LOG).length,0);
  identify(c.store);assert.deepEqual(S.open(c.store).state,current);
 }
});
test('a later edit and additional session made while sending remain local and retry automatically',async()=>{
 const c=client(),hold=barrier();identify(c.store);makeSession(c.store,'draft','0,',false);
 c.interceptor=async(p,o,reply)=>{
  const response=reply();
  if(p.module===SCI)await hold.wait();
  return response;
 };
 const pending=c.sync.run();await hold.started;
 const edit=S.open(c.store),s=edit.state.sessions[0];
 s.work[s.ids[0]].draft='0,5';assert.ok(S.submit(edit.state,s,T+10));edit.save();
 const expected=makeSession(c.store,'second','1',true,T+20);
 hold.done();await pending;
 assert.equal(c.state(),'waiting');assert.equal(c.sync.status().lastAck,0);
 assert.deepEqual(S.open(c.store).state,expected);assert.equal(c.remote[SCI].data.sessions.length,1);
 c.interceptor=null;await c.timer(400);
 assert.equal(c.state(),'saved');assert.deepEqual(c.remote[SCI].data,expected);
 await c.sync.run();assert.equal(c.remote[SCI].revision,2);
});
test('unapproved browsers and revoked credentials do not trigger account data replacement',async()=>{
 const c=client();identify(c.store);const local=makeSession(c.store);
 c.interceptor=()=>Response.json({}, {status:401});
 await c.sync.run();assert.equal(c.state(),'auth');assert.equal(c.timers.size,0);
 assert.deepEqual(S.open(c.store).state,local);
 for(const invalid of [{confirmed:false},{confirmed:true,invitationHash:'x',key:'y'}]){
  c.store.setItem(S.connection,JSON.stringify(invalid));await c.sync.run();
  assert.equal(c.state(),'local');
 }
 assert.equal(c.calls.length,1);
});
