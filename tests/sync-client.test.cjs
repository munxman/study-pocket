const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),M=require('../src/backup-model.js'),S=require('../src/sync-model.js');
const K='hendrik-bio-basics-v1',key='study-pocket:connection:v1';
const state=id=>({version:1,serial:1,cards:{},activeId:null,sessions:id?[{id,concept:'cell',stage:'done',startedAt:1,answeredAt:2,completedAt:3,correct:false,checkCorrect:false}]:[]});
async function setup({local={},remote={},offline=false,onGet,onPut,saveFail=false,invitation=null,confirmed=true,pairStatus=200,photoDelivery,photoRead,feedbackRead}={}){
 const map=new Map([[key,JSON.stringify({key:'a'.repeat(43),confirmed,base:{},revisions:{}})]]),events={},nodes=[],calls=[];
 let snapshot={...M.fresh(),modules:M.clone(local)},isOffline=offline;
 const node=()=>({hidden:false,disabled:false,textContent:'',setAttribute(){},append(){},remove(){},insertAdjacentElement(){}});
 const document={documentElement:{lang:'en'},hidden:false,body:node(),createElement(){const n=node();nodes.push(n);return n;},createTextNode:t=>t,querySelector:()=>null,addEventListener:(n,f)=>events[n]=f};
 const store={getItem:k=>map.get(k)||null,setItem(k,v){map.set(k,v)},removeItem:k=>map.delete(k)};
 const ctx={FamilyPhotoDelivery:photoDelivery,document,localStorage:store,sessionStorage:{getItem:()=>invitation,removeItem(){invitation=null;}},BackupModel:M,BackupStore:{snapshot:()=>M.clone(snapshot),corrupt:()=>false,flush:async()=>{},isSaved:()=>!saveFail,async receive(modules,bases){if(saveFail)throw Error('Could not save');for(const[k,v]of Object.entries(modules))snapshot.modules[k]=S.merge(k,bases[k],snapshot.modules[k],v);}},fetch:async(url,opts)=>{calls.push({url,method:opts.method});if(url.endsWith('/ielts-feedback'))return feedbackRead?.(opts)||Response.json({error:'feedback_unavailable'},{status:503});if(url.endsWith('/family-photos'))return photoRead?.(opts)||Response.json({});if(isOffline)throw Error('offline');if(url.endsWith('/pair'))return Response.json({}, {status:pairStatus});if(opts.method==='GET'){await onGet?.();return Response.json({format:'pocket-sync-v1',modules:M.clone(remote)});}const b=JSON.parse(opts.body);await onPut?.(snapshot,b);remote[b.module]={revision:b.revision+1,data:M.clone(b.data)};return Response.json({...remote[b.module]});},AbortController,AbortSignal,DOMException,Response,Date,JSON,Map,Promise,TextEncoder,TextDecoder,Uint8Array,crypto:require('node:crypto').webcrypto,btoa,schedule:[],timers:new Map(),setTimeout:(f,ms)=>{ctx.schedule.push(f);const id=ctx.schedule.length;ctx.timers.set(id,{f,ms});return id},clearTimeout:id=>ctx.timers.delete(id),setInterval(){},addEventListener:(n,f)=>events[n]=f};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/backup-sync.js','utf8'),ctx);for(let i=0;i<10;i++)await new Promise(setImmediate);
 return{ctx,calls,nodes,get:()=>snapshot,remote,online:()=>isOffline=false,events,connection:()=>JSON.parse(map.get(key)),runTimer(ms){const entry=[...ctx.timers].find(([,t])=>t.ms===ms);assert.ok(entry,'requested timer exists');ctx.timers.delete(entry[0]);entry[1].f();}};
}
test('Initial setup pulls history before uploads and unchanged reconnect does not write',async()=>{const h=await setup({remote:{[K]:{revision:7,data:state('old')}}});assert.equal(h.get().modules[K].sessions[0].id,'old');assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);await h.ctx.PocketSync.sync();assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);assert.equal(h.connection().initialized,true);});
test('Unpaired study keeps work local without a setup banner or automatic pairing',async()=>{
 const h=await setup({confirmed:false,local:{[K]:state('local-work')}}),before=JSON.stringify(h.get()),connection=JSON.stringify(h.connection());
 assert.equal(h.nodes[0].hidden,true);assert.equal(h.nodes.some(n=>n.textContent.includes('setup link')),false);
 assert.equal(h.calls.length,0);assert.equal(h.ctx.PocketSync.diagnostics().connected,false);
 await h.ctx.PocketSync.sync();assert.equal(h.calls.length,0);assert.equal(JSON.stringify(h.get()),before);assert.equal(JSON.stringify(h.connection()),connection);
 assert.match(fs.readFileSync('src/backup-storage.js','utf8'),/Saved in this browser/);
 assert.match(fs.readFileSync('src/backup-client.js','utf8'),/repair\.href='\.\/repair\.html'/);
});
test('A newly confirmed connection reveals sync status and preserves the existing local work',async()=>{
 const h=await setup({confirmed:false,local:{[K]:state('local-work')}});assert.equal(h.nodes[0].hidden,true);
 h.ctx.localStorage.setItem(key,JSON.stringify({...h.connection(),confirmed:true}));await h.ctx.PocketSync.sync();
 assert.equal(h.nodes[0].hidden,false);assert.ok(h.nodes.some(n=>n.textContent.includes('Automatic sync is on')));
 assert.equal(h.remote[K].data.sessions[0].id,'local-work');assert.equal(h.calls.some(x=>x.url.endsWith('/pair')),false);
});
test('Existing offline work merges with remote history and uploads once',async()=>{const h=await setup({local:{[K]:state('offline')},remote:{[K]:{revision:2,data:state('old')}}});assert.deepEqual(h.get().modules[K].sessions.map(s=>s.id).sort(),['offline','old']);assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);await h.ctx.PocketSync.sync();assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);});
test('Offline failure retains work and reconnect resumes automatically',async()=>{const h=await setup({local:{[K]:state('offline')},offline:true});assert.equal(h.get().modules[K].sessions.length,1);assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);h.online();await h.ctx.PocketSync.sync();assert.equal(h.remote[K].data.sessions[0].id,'offline');});
test('a late tools panel receives the connection warning and clears it only on successful reconnect',async()=>{
 const h=await setup({offline:true}),messages=[];
 h.ctx.PocketSettings={syncStatus(node,problem){assert.equal(node,h.nodes[0]);messages.push(problem);}};
 await h.ctx.PocketSync.sync();assert.match(messages[0],/connection or service problem/);
 h.online();await h.ctx.PocketSync.sync();assert.deepEqual(messages.slice(1),['']);
});
test('An edit arriving during upload survives and remains pending until next sync',async()=>{let once=false;const h=await setup({local:{[K]:state('first')},onPut:async(snapshot)=>{if(!once){once=true;snapshot.modules[K].sessions.push({...state('second').sessions[0],startedAt:4});}}});assert.equal(h.get().modules[K].sessions.length,2);assert.equal(h.remote[K].data.sessions.length,1);assert.ok(h.nodes.some(n=>n.textContent.includes('waiting to upload')));await h.ctx.PocketSync.sync();assert.equal(h.remote[K].data.sessions.length,2);});
test('Initial local persistence failure never uploads or marks the connection initialized',async()=>{const h=await setup({remote:{[K]:{revision:1,data:state('old')}},saveFail:true});assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);assert.notEqual(h.connection().initialized,true);});

test('Reopening a setup link in a connected browser keeps its key and syncs without pairing again',async()=>{const h=await setup({invitation:'b'.repeat(43),remote:{[K]:{revision:7,data:state('old')}}});assert.equal(h.calls.filter(x=>x.url.endsWith('/pair')).length,0);assert.equal(h.connection().key,'a'.repeat(43));assert.equal(h.connection().confirmed,true);assert.ok(h.nodes.some(n=>n.textContent.includes('Automatic sync is on')));});
test('Consumed invitation explains another browser rather than implying sync expired',async()=>{const h=await setup({invitation:'b'.repeat(43),confirmed:false,pairStatus:409});assert.equal(h.nodes[0].hidden,false);const button=h.nodes.find(n=>n.textContent==='Connect my study history');await button.onclick();assert.equal(h.nodes[0].hidden,false);assert.ok(h.nodes.some(n=>n.textContent.includes('Automatic sync continues there')));assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);});

for(const failure of ['connection write','invitation removal']){
 test('pairing controls stay visible after a successful pair and failed '+failure,async()=>{
  const h=await setup({confirmed:false,invitation:'b'.repeat(43)}),collapsed=[];
  h.ctx.PocketSettings={syncStatus(node){collapsed.push(node);}};
  const button=h.nodes.find(n=>n.textContent==='Connect my study history');
  const {localStorage,sessionStorage}=h.ctx,write=localStorage.setItem,remove=sessionStorage.removeItem;
  if(failure==='connection write')localStorage.setItem=(k,v)=>{
   if(k===key&&JSON.parse(v).confirmed)throw Error('Storage unavailable');
   write(k,v);
  };
  else sessionStorage.removeItem=()=>{throw Error('Storage unavailable');};
  await button.onclick();
  assert.equal(h.calls.filter(c=>c.url.endsWith('/pair')).length,1);
  assert.equal(collapsed.length,0);assert.equal(h.nodes[0].hidden,false);assert.equal(button.disabled,false);
  assert.ok(h.nodes.some(n=>n.textContent.includes('Setup did not finish')));
  await h.ctx.PocketSync.sync();
  assert.equal(collapsed.length,0,'a foreground sync must not hide pairing controls');
  assert.ok(h.nodes.some(n=>n.textContent.includes('Setup did not finish')));
  localStorage.setItem=write;sessionStorage.removeItem=remove;
  await button.onclick();assert.equal(collapsed.length,1);assert.equal(collapsed[0],h.nodes[0]);
 });
}
test('Sync diagnostics expose delivery status, never device key, answers or invitation',async()=>{const h=await setup({local:{[K]:state('offline')}});const d=h.ctx.PocketSync.diagnostics();assert.equal(d.connected,true);assert.equal(d.pending,false);assert.equal(d.error,null);assert.ok(d.lastAcknowledged);const text=JSON.stringify(d);assert.ok(!text.includes('a'.repeat(43)));assert.ok(!text.includes('offline'));assert.ok(!text.includes('sessions'));});
test('Failed sync does not claim the connection is offline or advance acknowledgement',async()=>{const h=await setup({local:{[K]:state('offline')},offline:true});assert.equal(h.nodes[0].hidden,false);assert.equal(h.ctx.PocketSync.diagnostics().lastAcknowledged,null);assert.equal(h.ctx.PocketSync.diagnostics().error,'connection');assert.ok(h.nodes.some(n=>n.textContent.includes('connection or service problem')));h.online();await h.ctx.PocketSync.sync();assert.ok(h.ctx.PocketSync.diagnostics().lastAcknowledged);assert.equal(h.ctx.PocketSync.diagnostics().error,null);});
test('Progress receives state changes even when a failed upload retries without new incoming modules',async()=>{
 let fail=true;
 const h=await setup({local:{[K]:state('waiting')},onPut(){if(fail)throw Error('offline');}});
 const seen=[];
 h.ctx.document.getElementById=id=>id==='progress-scope'?{}:null;
 h.ctx.Event=Event;
 h.ctx.dispatchEvent=event=>{
  assert.equal(event.type,'pocket-sync-state');assert.equal(event.detail,undefined);
  const d=h.ctx.PocketSync.diagnostics();seen.push([d.busy,d.error,!!d.lastAcknowledged]);
 };
 await h.ctx.PocketSync.sync();
 assert.deepEqual(seen,[[true,null,false],[false,'connection',false]]);
 assert.equal(h.get().modules[K].sessions[0].id,'waiting');
 fail=false;await h.ctx.PocketSync.sync();
 assert.deepEqual(seen.slice(-2),[[true,null,false],[false,null,true]]);
 assert.equal(h.remote[K].data.sessions.length,1);
});
test('Maths, physics and chemistry queue offline and reach the extended endpoint on reconnect without losing biology',async()=>{
 const maths='hendrik-maths-v1',physics='hendrik-physics-v1',chemistry='hendrik-chemistry-v1',h=await setup({local:{[maths]:state('maths-offline'),[physics]:state('physics-offline'),[chemistry]:state('chemistry-offline')},remote:{[K]:{revision:3,data:state('biology')}},offline:true});
 assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);h.online();await h.ctx.PocketSync.sync();assert.equal(h.remote[maths].data.sessions[0].id,'maths-offline');assert.equal(h.remote[physics].data.sessions[0].id,'physics-offline');assert.equal(h.remote[chemistry].data.sessions[0].id,'chemistry-offline');assert.equal(h.get().modules[K].sessions[0].id,'biology');assert.ok(h.calls.every(x=>x.url.endsWith('/geometry-sync')));await h.ctx.PocketSync.sync();assert.equal(h.calls.filter(x=>x.method==='PUT').length,3);
});


test('Video applications queue offline and sync once through opt-in endpoint without changing biology totals',async()=>{
 const E=require('../src/video-engine.js'),B=require('../src/video-content.js'),s=E.fresh(),t=Date.parse('2026-11-09T10:00:00Z');const a=E.start(s,B,t,B.videos[0].id);a.selected=E.question(B,a).answer;a.confidence='sure';E.submit(s,B,t+1);
 const h=await setup({local:{[E.MODULE_ID]:s},remote:{[K]:{revision:3,data:state('biology')}},offline:true});assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);h.online();await h.ctx.PocketSync.sync();
 assert.equal(h.remote[E.MODULE_ID].data.sessions[0].correct,true);assert.equal(M.summary(h.get()).find(x=>x.key===E.MODULE_ID).completed,0);assert.equal(M.summary(h.get()).find(x=>x.key===K).completed,1);assert.ok(h.calls.every(x=>x.url.endsWith('/geometry-sync')));await h.ctx.PocketSync.sync();assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);
});

test('Redacted geometry queues offline and uploads idempotently through the additive route without block credit',async()=>{
 const G=require('../src/geometry-report-model.js'),g=G.fresh();g.sessions.push({id:'geometry-qa:answer',unitId:'geometry-qa:unit',kind:'practice_response',questionId:'geometry-rhombus-practice',skill:'rhombus_diagonal_area',topic:'areas',contentVersion:1,submittedAt:1000,timeBasis:'device_event',correct:false,assisted:false,blank:false});
 const h=await setup({local:{[G.KEY]:g},remote:{[K]:{revision:2,data:state('biology')}},offline:true});assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);h.online();await h.ctx.PocketSync.sync();assert.equal(h.remote[G.KEY].data.sessions[0].correct,false);assert.equal(M.summary(h.get()).find(x=>x.key===G.KEY).completed,0);assert.equal(M.summary(h.get()).find(x=>x.key===K).completed,1);assert.ok(h.calls.every(x=>x.url.endsWith('/geometry-sync')));await h.ctx.PocketSync.sync();assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);
});

test('private photo fetch uses existing auth safely and never joins the study upload queue',async()=>{
 let delivered,options;const photoDelivery={async run(read){delivered=await read();}};
 const h=await setup({local:{[K]:state('saved-work')},photoDelivery,photoRead:async opts=>{options=opts;return Response.json({format:'private-test'});}});
 assert.deepEqual(JSON.parse(delivered),{format:'private-test'});assert.equal(options.method,'GET');
 assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
 assert.equal(options.headers.Authorization,'Bearer '+'a'.repeat(43));assert.equal(options.body,undefined);
 assert.equal(h.ctx.PocketSync.diagnostics().pending,false);assert.equal(h.ctx.PocketSync.diagnostics().error,null);
 assert.equal(h.remote[K].data.sessions[0].id,'saved-work');assert.equal(Object.keys(h.remote).length,1);
 assert.equal(h.calls.filter(x=>x.url.endsWith('/family-photos')&&x.method!=='GET').length,0);
});
test('slow, rejected or broken optional photo delivery cannot delay or fail study sync',async()=>{
 const pending=new Promise(()=>{});
 for(const photoDelivery of [{run:()=>pending},{run:()=>Promise.reject(Error('optional failed'))},{run(){throw Error('optional broken');}}]){
  const h=await setup({local:{[K]:state('safe')},photoDelivery});
  assert.equal(h.ctx.PocketSync.diagnostics().busy,false);assert.equal(h.ctx.PocketSync.diagnostics().error,null);
  assert.equal(h.remote[K].data.sessions.length,1);
 }
});
test('unpaired browser cannot download private photographs and HTML/photo-size failures stay optional',async()=>{
 let invoked=0;await setup({confirmed:false,photoDelivery:{run(){invoked++;}}});assert.equal(invoked,0);
 for(const response of [new Response('login',{headers:{'content-type':'text/html'}}),Response.json({},{status:403}),new Response('x'.repeat(2000001),{headers:{'content-type':'application/json'}})]){
  let failed=false;const h=await setup({local:{[K]:state('safe')},photoDelivery:{async run(read){try{await read();}catch{failed=true;}}},photoRead:async()=>response});
  assert.equal(failed,true);assert.equal(h.ctx.PocketSync.diagnostics().error,null);assert.equal(h.remote[K].data.sessions.length,1);
 }
});

test('IELTS review is explicit, authenticated and separate from study sync',async()=>{
 let opts;const h=await setup({local:{[K]:state('safe')},feedbackRead:async o=>{opts=o;return Response.json({ok:true,feedback:{priority:'synthetic'}});}});
 assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
 const before=JSON.stringify(h.get()),connection=JSON.stringify(h.connection()),puts=h.calls.filter(c=>c.method==='PUT').length;
 const result=await h.ctx.PocketSync.reviewIELTS({requestId:'synthetic'});
 assert.equal(result.ok,true);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');
 assert.equal(opts.headers.Authorization,'Bearer '+'a'.repeat(43));assert.equal(JSON.parse(opts.body).requestId,'synthetic');
 assert.equal(JSON.stringify(h.get()),before);assert.equal(JSON.stringify(h.connection()),connection);assert.equal(h.calls.filter(c=>c.method==='PUT').length,puts);
 assert.equal(JSON.stringify(result).includes('a'.repeat(43)),false);
});
test('IELTS review never pairs, and revoking local pairing takes effect immediately',async()=>{
 const h=await setup({confirmed:false});await assert.rejects(h.ctx.PocketSync.reviewIELTS({}),e=>e.code==='not_connected');assert.equal(h.calls.length,0);
 const paired=await setup();paired.ctx.localStorage.removeItem(key);await assert.rejects(paired.ctx.PocketSync.reviewIELTS({}),e=>e.code==='not_connected');assert.equal(paired.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
});
test('IELTS review refuses oversized requests, offline requests and cancelled requests before sending',async()=>{
 const h=await setup();await assert.rejects(h.ctx.PocketSync.reviewIELTS({text:'x'.repeat(40001)}),e=>e.code==='request_too_large');
 const cancel=new AbortController();cancel.abort();await assert.rejects(h.ctx.PocketSync.reviewIELTS({}, {signal:cancel.signal}),e=>e.name==='AbortError');
 h.ctx.navigator={onLine:false};await assert.rejects(h.ctx.PocketSync.reviewIELTS({}),e=>e.code==='offline');assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
});
test('IELTS review cancels an in-flight request and does not auto-retry',async()=>{
 const h=await setup({feedbackRead:o=>new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('cancelled','AbortError'))))}),abort=new AbortController();
 const pending=h.ctx.PocketSync.reviewIELTS({}, {signal:abort.signal});while(!h.calls.some(c=>c.url.endsWith('/ielts-feedback')))await new Promise(setImmediate);abort.abort();await assert.rejects(pending,e=>e.name==='AbortError');
 assert.equal(h.calls.filter(c=>c.url.endsWith('/ielts-feedback')).length,1);assert.equal(h.ctx.PocketSync.diagnostics().busy,false);
});

function reviewSource(){
 const E=require('../src/ielts-engine.js'),C=require('../src/ielts-content.js'),task=C.writing.find(t=>t.kind==='task2'),s=E.fresh(),now=Date.now()-60000;
 const session=E.start(s,{kind:'writing',taskIds:[task.id],title:'Synthetic sync check',mode:'short'},now);
 session.texts[task.id]='Universities should offer practical experience because it helps students apply ideas.';E.submit(s,[],now+1000);E.leave(s);session.draftVersions=[];
 return{key:E.KEY,state:s,session,payload:{requestId:'synthetic-sync-review',sessionId:session.id,taskId:task.id,originalText:session.texts[task.id],sourceCompletedAt:session.completedAt}};
}
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};};
async function tick(){for(let i=0;i<5;i++)await new Promise(setImmediate);}

test('A newly submitted IELTS answer syncs once before its explicit review without manual retry',async()=>{
 const source=reviewSource(),h=await setup({feedbackRead:async()=>{assert.equal(h.remote[source.key].data.sessions[0].completedAt,source.session.completedAt);return Response.json({ok:true});}});
 h.get().modules[source.key]=M.clone(source.state);h.events['backup-changed']();const before=JSON.stringify(h.get());
 assert.equal((await h.ctx.PocketSync.reviewIELTS(source.payload)).ok,true);
 assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);assert.equal(h.calls.filter(c=>c.url.endsWith('/ielts-feedback')).length,1);
 assert.equal(JSON.stringify(h.get()),before);assert.equal(h.ctx.PocketSync.diagnostics().pending,false);
 const count=h.calls.length;await h.ctx.PocketSync.reviewIELTS({...source.payload,requestId:'synthetic-explicit-again'});
 assert.equal(h.calls.length,count+1,'acknowledged source bypasses another sync');
});
test('Review joins an in-flight sync, then uploads a later submission once if that sync missed it',async()=>{
 const source=reviewSource(),gate=deferred();let gets=0;
 const h=await setup({onGet:()=>++gets===1?gate.promise:undefined,feedbackRead:async()=>Response.json({ok:true})});
 h.get().modules[source.key]=M.clone(source.state);
 const review=h.ctx.PocketSync.reviewIELTS(source.payload);await tick();assert.equal(gets,1);assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
 gate.resolve();assert.equal((await review).ok,true);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);assert.equal(gets,1);
});
test('A submission made while its previous version uploads gets one fresh sync before review',async()=>{
 const source=reviewSource(),gate=deferred(),draft=M.clone(source.state);draft.sessions[0].completedAt=0;draft.sessions[0].status='active';draft.sessions[0].updatedAt-=500;
 let puts=0;const h=await setup({local:{[source.key]:draft},onPut:()=>++puts===1?gate.promise:undefined,feedbackRead:async()=>Response.json({ok:true})});
 h.get().modules[source.key]=M.clone(source.state);
 const review=h.ctx.PocketSync.reviewIELTS(source.payload);await tick();assert.equal(puts,1);gate.resolve();
 assert.equal((await review).ok,true);assert.equal(puts,2);assert.equal(h.remote[source.key].data.sessions[0].completedAt,source.session.completedAt);
 assert.equal(h.calls.filter(c=>c.url.endsWith('/ielts-feedback')).length,1);
});
test('Cancelling a review while waiting for source sync leaves the ordinary upload running',async()=>{
 const source=reviewSource(),gate=deferred(),h=await setup({onGet:()=>gate.promise});h.get().modules[source.key]=M.clone(source.state);
 const abort=new AbortController(),review=h.ctx.PocketSync.reviewIELTS(source.payload,{signal:abort.signal});await tick();abort.abort();
 await assert.rejects(review,e=>e.name==='AbortError');assert.equal(h.ctx.PocketSync.diagnostics().busy,true);assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
 gate.resolve();await h.ctx.PocketSync.sync();assert.equal(h.remote[source.key].data.sessions[0].completedAt,source.session.completedAt);assert.equal(h.ctx.PocketSync.diagnostics().busy,false);
});
test('Slow source sync has a bounded feedback wait and never schedules a late provider request',async()=>{
 const source=reviewSource(),gate=deferred(),h=await setup({onGet:()=>gate.promise});h.get().modules[source.key]=M.clone(source.state);
 const review=h.ctx.PocketSync.reviewIELTS(source.payload);await tick();h.runTimer(10000);
 await assert.rejects(review,e=>e.code==='source_pending');assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
 gate.resolve();await h.ctx.PocketSync.sync();await tick();assert.equal(h.remote[source.key].data.sessions[0].completedAt,source.session.completedAt);assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
});
test('Failed source sync retains the answer and permits an explicit retry after connection recovery',async()=>{
 const source=reviewSource(),h=await setup({offline:true,feedbackRead:async()=>Response.json({ok:true})});h.get().modules[source.key]=M.clone(source.state);const before=JSON.stringify(h.get());
 await assert.rejects(h.ctx.PocketSync.reviewIELTS(source.payload),e=>e.code==='source_pending');assert.equal(JSON.stringify(h.get()),before);assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
 h.online();assert.equal((await h.ctx.PocketSync.reviewIELTS(source.payload)).ok,true);assert.equal(h.calls.filter(c=>c.url.endsWith('/ielts-feedback')).length,1);
});
test('Pairing removed while a source sync is pending prevents the provider request',async()=>{
 const source=reviewSource(),gate=deferred();let puts=0;
 const h=await setup({local:{[source.key]:source.state},onPut:()=>{puts++;return gate.promise;}});
 const review=h.ctx.PocketSync.reviewIELTS(source.payload);await tick();h.ctx.localStorage.removeItem(key);gate.resolve();
 await assert.rejects(review,e=>e.code==='not_connected');assert.equal(puts,1);assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);assert.equal(h.ctx.localStorage.getItem(key),null,'late sync does not restore a removed pairing');
});
test('Replacing the pairing while sync waits never reuses the old device or overwrites the new connection',async()=>{
 const source=reviewSource(),gate=deferred(),h=await setup({onGet:()=>gate.promise});h.get().modules[source.key]=M.clone(source.state);
 const review=h.ctx.PocketSync.reviewIELTS(source.payload);await tick();const replacement={key:'b'.repeat(43),confirmed:true,base:{},revisions:{}};
 h.ctx.localStorage.setItem(key,JSON.stringify(replacement));gate.resolve();await assert.rejects(review,e=>e.code==='not_connected');
 assert.deepEqual(h.connection(),replacement);assert.equal(h.calls.some(c=>c.method==='PUT'||c.url.endsWith('/ielts-feedback')),false);
});
test('A changed source during the sync wait is not sent for review under its old identity',async()=>{
 const source=reviewSource(),gate=deferred(),h=await setup({onGet:()=>gate.promise});h.get().modules[source.key]=M.clone(source.state);
 const review=h.ctx.PocketSync.reviewIELTS(source.payload);await tick();h.get().modules[source.key].sessions[0].texts[source.payload.taskId]='A conflicting source from another saved copy.';
 gate.resolve();await assert.rejects(review,e=>e.code==='source_changed');assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
});
test('IELTS review cancellation also releases a stalled response body',async()=>{
 let received=false,cancelled=false;const h=await setup({feedbackRead:async()=>{received=true;return new Response(new ReadableStream({start(){},cancel(){cancelled=true;}}),{headers:{'content-type':'application/json'}});}}),abort=new AbortController();
 const pending=h.ctx.PocketSync.reviewIELTS({}, {signal:abort.signal});while(!received)await new Promise(setImmediate);await new Promise(setImmediate);abort.abort();
 await assert.rejects(pending,e=>e.name==='AbortError');assert.equal(cancelled,true);assert.equal(h.calls.filter(c=>c.url.endsWith('/ielts-feedback')).length,1);
});
test('IELTS review rejects malformed/oversized responses and hides arbitrary upstream errors',async()=>{
 for(const response of [new Response('login',{headers:{'content-type':'text/html'}}),new Response('{',{headers:{'content-type':'application/json'}}),new Response('x'.repeat(20001),{headers:{'content-type':'application/json'}}),Response.json({error:'private-provider-debug'},{status:500})]){
  const h=await setup({local:{[K]:state('safe')},feedbackRead:async()=>response}),before=JSON.stringify(h.get());
  await assert.rejects(h.ctx.PocketSync.reviewIELTS({}),e=>['invalid_review','feedback_unavailable'].includes(e.code)&&!e.message.includes('private-provider-debug'));
  assert.equal(JSON.stringify(h.get()),before);assert.equal(h.calls.filter(c=>c.url.endsWith('/ielts-feedback')).length,1);
 }
});
test('IELTS review retains useful known failure codes without changing sync diagnostics',async()=>{
 for(const code of ['source_pending','source_changed','review_busy','review_timeout','feedback_unavailable']){
  const h=await setup({feedbackRead:async()=>Response.json({error:code},{status:503})}),before=JSON.stringify(h.ctx.PocketSync.diagnostics());
  await assert.rejects(h.ctx.PocketSync.reviewIELTS({}),e=>e.code===code);assert.equal(JSON.stringify(h.ctx.PocketSync.diagnostics()),before);
 }
});


test('An acknowledged-source review rechecks pairing after its readiness yield before sending',async()=>{
 for(const replacement of [null,{key:'b'.repeat(43),confirmed:true,base:{},revisions:{}}]){
  const source=reviewSource(),h=await setup({local:{[source.key]:source.state},feedbackRead:async()=>Response.json({ok:true})});
  assert.equal(h.connection().base[source.key].sessions[0].completedAt,source.session.completedAt);
  const review=h.ctx.PocketSync.reviewIELTS(source.payload);
  if(replacement)h.ctx.localStorage.setItem(key,JSON.stringify(replacement));else h.ctx.localStorage.removeItem(key);
  await assert.rejects(review,e=>e.code==='not_connected');
  assert.equal(h.calls.some(c=>c.url.endsWith('/ielts-feedback')),false);
  assert.deepEqual(JSON.parse(h.ctx.localStorage.getItem(key)),replacement);
 }
});
