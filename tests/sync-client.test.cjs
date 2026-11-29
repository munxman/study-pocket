const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),M=require('../src/backup-model.js'),S=require('../src/sync-model.js');
const K='hendrik-bio-basics-v1',key='study-pocket:connection:v1';
const state=id=>({version:1,serial:1,cards:{},activeId:null,sessions:id?[{id,concept:'cell',stage:'done',startedAt:1,answeredAt:2,completedAt:3,correct:false,checkCorrect:false}]:[]});
async function setup({local={},remote={},offline=false,onPut,saveFail=false,invitation=null,confirmed=true,pairStatus=200,photoDelivery,photoRead}={}){
 const map=new Map([[key,JSON.stringify({key:'a'.repeat(43),confirmed,base:{},revisions:{}})]]),events={},nodes=[],calls=[];
 let snapshot={...M.fresh(),modules:M.clone(local)},isOffline=offline;
 const node=()=>({hidden:false,disabled:false,textContent:'',setAttribute(){},append(){},remove(){},insertAdjacentElement(){}});
 const document={documentElement:{lang:'en'},hidden:false,body:node(),createElement(){const n=node();nodes.push(n);return n;},createTextNode:t=>t,querySelector:()=>null,addEventListener:(n,f)=>events[n]=f};
 const store={getItem:k=>map.get(k)||null,setItem(k,v){map.set(k,v)},removeItem:k=>map.delete(k)};
 const ctx={FamilyPhotoDelivery:photoDelivery,document,localStorage:store,sessionStorage:{getItem:()=>invitation,removeItem(){invitation=null;}},BackupModel:M,BackupStore:{snapshot:()=>M.clone(snapshot),corrupt:()=>false,flush:async()=>{},isSaved:()=>!saveFail,async receive(modules,bases){if(saveFail)throw Error('Could not save');for(const[k,v]of Object.entries(modules))snapshot.modules[k]=S.merge(k,bases[k],snapshot.modules[k],v);}},fetch:async(url,opts)=>{calls.push({url,method:opts.method});if(url.endsWith('/family-photos'))return photoRead?.(opts)||Response.json({});if(isOffline)throw Error('offline');if(url.endsWith('/pair'))return Response.json({}, {status:pairStatus});if(opts.method==='GET')return Response.json({format:'pocket-sync-v1',modules:M.clone(remote)});const b=JSON.parse(opts.body);await onPut?.(snapshot,b);remote[b.module]={revision:b.revision+1,data:M.clone(b.data)};return Response.json({...remote[b.module]});},AbortSignal,Response,Date,JSON,Map,Promise,TextEncoder,Uint8Array,crypto:require('node:crypto').webcrypto,btoa,schedule:[],setTimeout:(f,ms)=>{ctx.schedule.push(f);return ctx.schedule.length},clearTimeout(){},setInterval(){},addEventListener:(n,f)=>events[n]=f};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/backup-sync.js','utf8'),ctx);for(let i=0;i<10;i++)await new Promise(setImmediate);
 return{ctx,calls,nodes,get:()=>snapshot,remote,online:()=>isOffline=false,events,connection:()=>JSON.parse(map.get(key))};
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
test('An edit arriving during upload survives and remains pending until next sync',async()=>{let once=false;const h=await setup({local:{[K]:state('first')},onPut:async(snapshot)=>{if(!once){once=true;snapshot.modules[K].sessions.push({...state('second').sessions[0],startedAt:4});}}});assert.equal(h.get().modules[K].sessions.length,2);assert.equal(h.remote[K].data.sessions.length,1);assert.ok(h.nodes.some(n=>n.textContent.includes('waiting to upload')));await h.ctx.PocketSync.sync();assert.equal(h.remote[K].data.sessions.length,2);});
test('Initial local persistence failure never uploads or marks the connection initialized',async()=>{const h=await setup({remote:{[K]:{revision:1,data:state('old')}},saveFail:true});assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);assert.notEqual(h.connection().initialized,true);});

test('Reopening a setup link in a connected browser keeps its key and syncs without pairing again',async()=>{const h=await setup({invitation:'b'.repeat(43),remote:{[K]:{revision:7,data:state('old')}}});assert.equal(h.calls.filter(x=>x.url.endsWith('/pair')).length,0);assert.equal(h.connection().key,'a'.repeat(43));assert.equal(h.connection().confirmed,true);assert.ok(h.nodes.some(n=>n.textContent.includes('Automatic sync is on')));});
test('Consumed invitation explains another browser rather than implying sync expired',async()=>{const h=await setup({invitation:'b'.repeat(43),confirmed:false,pairStatus:409});assert.equal(h.nodes[0].hidden,false);const button=h.nodes.find(n=>n.textContent==='Connect my study history');await button.onclick();assert.equal(h.nodes[0].hidden,false);assert.ok(h.nodes.some(n=>n.textContent.includes('Automatic sync continues there')));assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);});

test('Sync diagnostics expose delivery status, never device key, answers or invitation',async()=>{const h=await setup({local:{[K]:state('offline')}});const d=h.ctx.PocketSync.diagnostics();assert.equal(d.connected,true);assert.equal(d.pending,false);assert.equal(d.error,null);assert.ok(d.lastAcknowledged);const text=JSON.stringify(d);assert.ok(!text.includes('a'.repeat(43)));assert.ok(!text.includes('offline'));assert.ok(!text.includes('sessions'));});
test('Failed sync does not claim the connection is offline or advance acknowledgement',async()=>{const h=await setup({local:{[K]:state('offline')},offline:true});assert.equal(h.nodes[0].hidden,false);assert.equal(h.ctx.PocketSync.diagnostics().lastAcknowledged,null);assert.equal(h.ctx.PocketSync.diagnostics().error,'connection');assert.ok(h.nodes.some(n=>n.textContent.includes('connection or service problem')));h.online();await h.ctx.PocketSync.sync();assert.ok(h.ctx.PocketSync.diagnostics().lastAcknowledged);assert.equal(h.ctx.PocketSync.diagnostics().error,null);});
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
