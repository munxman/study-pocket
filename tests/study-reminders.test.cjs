const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const M=require('../src/study-reminders.js');
const connection='study-pocket:connection:v1',base='https://test.invalid/study-pocket/';
const endpoint='https://web.push.apple.com/synthetic';
const key=Buffer.concat([Buffer.from([4]),Buffer.alloc(64,7)]).toString('base64url');

function harness(){
 const pair={confirmed:true,invitationHash:'a'.repeat(64),key:'x'.repeat(43)};
 const store=new Map([[connection,JSON.stringify(pair)]]);
 const wire=[],calls=[];
 const state={format:'study-nudge-v1',otherDevice:false,enrollmentOpen:true,publicKey:key,
  enabled:false,pausedUntil:0,expiresAt:0,paused:false,autoPaused:false,expired:false};
 const sub={endpoint,toJSON:()=>({endpoint,keys:{auth:'example',p256dh:'example'}}),
  unsubscribe:async()=>{calls.push('revoke');manager.current=null;return true;}};
 const manager={current:null,getSubscription:async()=>manager.current,subscribe:async options=>{
   calls.push('subscribe');
   assert.equal(options.userVisibleOnly,true);
   assert.equal(Buffer.from(options.applicationServerKey).toString('base64url'),key);
   return manager.current=sub;
 }};
 const reg={scope:base,pushManager:manager,active:{postMessage(msg,[port]){
  assert.equal(msg.type,'study-reminder-version');port.postMessage({version:1});port.close();
 }}};
 const w={navigator:{userAgent:'Mozilla/5.0 (iPhone)',standalone:true,onLine:true,
  serviceWorker:{ready:Promise.resolve(reg)}},location:{href:base+'index.html'},isSecureContext:true,
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  atob,setTimeout,clearTimeout,AbortSignal,MessageChannel,Notification:{permission:'default'},PushManager:{},
  async fetch(url,opts){
   assert.equal(url,'https://study-pocket-sync.lindstrom.chatgpt.site/geometry-sync');
   assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');
   assert.equal(opts.method,'PUT');assert.equal(opts.headers.Authorization,'Bearer '+pair.key);
   const {module,revision,data}=JSON.parse(opts.body);
   assert.equal(module,'study-nudge-v1');assert.equal(revision,0);
   wire.push(data);
   if(data.action==='enable'){state.enabled=true;state.expiresAt=Date.now()+28*86400000;}
   if(data.action==='disable')state.enabled=false;
   if(data.action==='snooze'){state.paused=true;state.pausedUntil=data.until;}
   return Response.json(state);
  }};
 return {w,pair,store,manager,reg,sub,wire,calls,state,client:M.client(w,M.pairing(w))};
}

test('Control is Apple-only, requires a valid pairing, and distinguishes Safari from the Home Screen',()=>{
 const {w,pair,store}=harness();
 assert.equal(M.platform(w),'phone');assert.equal(M.pairing(w).scope,pair.invitationHash);
 w.navigator.standalone=false;assert.equal(M.platform(w),'browser');
 w.navigator.userAgent='Mozilla/5.0 (Macintosh) Version/20.0 Safari/605.1';
 assert.equal(M.platform(w),'mac');
 w.navigator.maxTouchPoints=5;assert.equal(M.platform(w),'browser');
 w.navigator.userAgent='Chrome/100';assert.equal(M.platform(w),null);
 for(const value of [null,'{',JSON.stringify({...pair,key:'wrong'}),JSON.stringify({...pair,confirmed:false})]){
  store.set(connection,value);assert.equal(M.pairing(w),null);
 }
});
test('Opening the panel never requests permission. Only a separate, immediate tap subscribes.',async()=>{
 const {client,calls,wire,sub,store}=harness();
 assert.deepEqual(wire,[]);await client.check();
 assert.deepEqual(calls,[]);assert.deepEqual(wire,[{action:'status'}]);
 const enabling=client.enable();assert.deepEqual(calls,['subscribe']);
 assert.equal((await enabling).enabled,true);
 assert.deepEqual(wire[1],{action:'enable',subscription:sub.toJSON()});
 assert.ok(!JSON.stringify([...store]).includes(endpoint));
 const snooze=await client.snooze();assert.equal(snooze.paused,true);
 assert.equal(wire[2].endpoint,endpoint);assert.equal(wire[2].action,'snooze');
 assert.ok(snooze.pausedUntil>Date.now()+6.99*86400000);
 assert.ok(snooze.pausedUntil<=Date.now()+7*86400000);
 assert.deepEqual(await client.disable(),{disabled:true,localOnly:false});
 assert.deepEqual(calls,['subscribe','revoke']);assert.equal(client.subscribed(),false);
 assert.deepEqual(wire[3],{action:'disable',endpoint});
});
test('Account change after OS grant revokes the new subscription and never sends it to the next pairing',async()=>{
 const {client,calls,wire,pair,store}=harness();
 await client.check();
 const enabling=client.enable();store.set(connection,JSON.stringify({...pair,key:'y'.repeat(43)}));
 await assert.rejects(enabling);assert.deepEqual(calls,['subscribe','revoke']);
 assert.deepEqual(wire,[{action:'status'}]);await assert.rejects(client.snooze());
});
test('Previously unknown endpoint, wrong scope, revoked credentials, denial or closed enrollment cannot subscribe',async()=>{
 const a=harness();a.manager.current=a.sub;
 assert.equal((await a.client.check()).foreign,true);assert.equal(a.wire.length,0);
 const b=harness();b.reg.scope='https://test.invalid/';
 await assert.rejects(b.client.check());assert.equal(b.wire.length,0);
 const c=harness();c.w.fetch=async()=>new Response('',{status:401});
 await assert.rejects(c.client.check());await assert.rejects(c.client.enable());
 const d=harness();d.w.Notification.permission='denied';await d.client.check();await assert.rejects(d.client.enable());
 const e=harness();e.state.enrollmentOpen=false;e.state.publicKey='';
 await e.client.check();await assert.rejects(e.client.enable());
 const f=harness();f.state.otherDevice=true;await f.client.check();await assert.rejects(f.client.enable());
 for(const h of [a,b,c,d,e,f])assert.equal(h.calls.length,0);
});
test('A stale worker must not be subscribed until it supports visible pushes',async()=>{
 const h=harness();
 h.reg.active.postMessage=(msg,[port])=>{port.postMessage({version:0});port.close();};
 assert.deepEqual(await h.client.check(),{oldWorker:true});await assert.rejects(h.client.enable());
 assert.deepEqual(h.wire,[]);
});
test('Offline snooze keeps the exact requested deadline. Offline off revokes locally and clears remotely at reconnect.',async()=>{
 const {client,w,wire,calls,store}=harness();
 await client.check();await client.enable();w.navigator.onLine=false;
 await assert.rejects(client.snooze());const until=client.pending().until;assert.equal(wire.length,2);
 w.navigator.onLine=true;
 const reopened=M.client(w,M.pairing(w));
 assert.equal((await reopened.check()).pausedUntil,until);assert.equal(reopened.pending(),null);
 w.navigator.onLine=false;assert.deepEqual(await reopened.disable(),{disabled:true,localOnly:true});
 assert.equal(reopened.pending().action,'disable');assert.deepEqual(calls,['subscribe','revoke']);
 assert.ok(!JSON.stringify([...store]).includes(endpoint));
 w.navigator.onLine=true;await reopened.check();
 assert.deepEqual(wire.at(-1),{action:'disable'});assert.equal(reopened.pending(),null);
});
test('Failure to acknowledge an opt-in rolls back the new browser subscription',async()=>{
 const h=harness();await h.client.check();h.w.fetch=async()=>{throw Error('offline');};
 await assert.rejects(h.client.enable());assert.deepEqual(h.calls,['subscribe','revoke']);
});
test('Visible push uses fixed private text. Tap opens only the scoped SAT route or focuses a pending SAT draft.',async()=>{
 const events={},shown=[],opened=[],focused=[];
 const pages=[{url:base+'ielts.html',focus:async()=>focused.push('wrong')}];
 const self={registration:{scope:base,showNotification:async(title,opts)=>shown.push({title,opts})},
  clients:{matchAll:async()=>pages,openWindow:async url=>opened.push(url)},
  addEventListener:(name,fn)=>{events[name]=fn;}};
 const sw=fs.readFileSync('src/backup-sw.js','utf8').replace('__RELEASE__','"demo"').replace('__PACK__','[]');
 vm.runInNewContext(sw,{self,URL});
 function dispatch(type,data){return new Promise((resolve,reject)=>events[type]({...data,waitUntil:p=>p.then(resolve,reject)}));}
 for(const variant of [0,1,2,-1,'private',{}])await dispatch('push',{data:{json:()=>({variant,url:'https://evil.invalid/',title:'private'})}});
 await dispatch('push',{data:null});await dispatch('push',{data:{json(){throw Error('broken');}}});
 assert.equal(shown.length,8);assert.equal(new Set(shown.map(x=>x.opts.body)).size,3);
 for(const {title,opts} of shown){
  assert.equal(title,'Õpitasku');assert.match(opts.body,/SAT/);assert.equal(opts.silent,true);
  assert.doesNotMatch(JSON.stringify(opts),/evil|private/);assert.equal(opts.tag,'study-reminder');
 }
 let closed=0;
 const notification={tag:'study-reminder',data:{url:'https://evil.invalid/'},close:()=>closed++};
 await dispatch('notificationclick',{notification});assert.deepEqual(opened,[base+'sat.html']);
 pages.push({url:base+'sat.html?session=synthetic',focus:async()=>focused.push('draft')});
 await dispatch('notificationclick',{notification});assert.deepEqual(focused,['draft']);
 assert.equal(opened.length,1);assert.equal(closed,2);
});
