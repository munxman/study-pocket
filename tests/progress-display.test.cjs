'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const M=require('../src/backup-model.js');
const read=f=>fs.readFileSync('src/'+f,'utf8');
const when=Date.UTC(2026,1,7,9,25);
const writing=()=>({sessions:[{id:'sample1',kind:'writing',status:'submitted',completedAt:when,wordCount:213,texts:{task:'PRIVATE RESPONSE'}}]});
const wait=()=>new Promise(setImmediate);

async function view({modules={},corrupt=false,diagnostics={connected:false}}={}){
 const html=read('progress.html');
 const element=()=>({children:[],dataset:{},listeners:{},textContent:'',hidden:false,
  append(...items){this.children.push(...items);},replaceChildren(){this.children=[];},
  insertAdjacentHTML(where,html){this.firstElementChild={html};},
  addEventListener(name,fn){this.listeners[name]=fn;}});
 const nodes=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>[id,element()]));
 const listeners={},subscriptions={},calls=[];
 const document={getElementById:id=>nodes[id],createElement:element};
 const snapshot={modules};
 const ctx={document,BackupModel:M,BackupStore:{snapshot:()=>M.clone(snapshot),corrupt:()=>corrupt},
  StudySync:{subscribe(k,fn){subscriptions[k]=fn;},storage:{getItem:k=>JSON.stringify(snapshot.modules[k])}},
  StudyChain:require('../src/study-chain.js'),
  PocketSync:{diagnostics:()=>diagnostics,sync(){calls.push('sync');}},
  navigator:{clipboard:{writeText:s=>calls.push(s)}},
  addEventListener:(name,fn)=>listeners[name]=fn,queueMicrotask,
  loadOverview:()=>import('../src/lib/overview-model.js')};
 ctx.window=ctx;
 await ctx.loadOverview();
 vm.runInNewContext(read('backup-page.js').replace("import('./lib/overview-model.js')","loadOverview()"),ctx);
 await wait();
 function content(node){return [node.textContent,...node.children.map(content)].join(' ');}
 return {nodes,summary:()=>content(nodes['backup-progress']),calls,
  status(d){diagnostics=d;listeners['pocket-sync-state']();},
  async receive(next){snapshot.modules=next;Object.values(subscriptions).forEach(fn=>fn());await wait();}};
}
test('An empty or unpaired browser describes local scope without empty subjects or invented marks',async()=>{
 const v=await view();
 assert.match(v.nodes['progress-source-title'].textContent,/ei ole kontoga ühendatud/);
 assert.equal(v.nodes['progress-sync'].hidden,true);
 assert.equal(v.nodes['progress-chain'].hidden,true);
 assert.match(v.summary(),/pole veel õpitööd näha/);
 assert.doesNotMatch(v.summary(),/0\/0|Bioloogia|IELTS/);
 assert.deepEqual(v.calls,[]);
 await v.receive({'hendrik-ielts-v1':writing()});
 assert.equal(v.nodes['progress-chain'].hidden,false);
 assert.match(v.nodes['progress-chain'].firstElementChild.html,/study-chain/);
 assert.match(read('progress.html'),/href="\.\/index.html">Jätkan õppimist/);
});
test('One Writing on a computer has a local date and word count, including after other subjects arrive',async()=>{
 const modules={'hendrik-ielts-v1':writing()};
 const v=await view({modules});
 assert.match(v.summary(),/IELTS Writing · 1 plokk/);
 assert.match(v.summary(),/11:25.*213 sõna/);
 assert.doesNotMatch(v.summary(),/0\/0|0 lõpetatud|Füüsika|PRIVATE RESPONSE/);
 await v.nodes['copy-summary'].listeners.click();
 assert.doesNotMatch(v.calls[0],/PRIVATE RESPONSE|sample1|Matemaatika|0\/0/);
 const mixed={...modules,'hendrik-imat-bio-v1':{sessions:[{id:'b',concept:'example',completedAt:when,answeredAt:when-1,correct:false}]}};
 await v.receive(mixed);await v.receive(mixed);
 assert.equal(v.summary().match(/IELTS Writing · 1 plokk/g)?.length,1);
 assert.match(v.summary(),/esimesed vastused 0\/1/);
 assert.doesNotMatch(v.summary(),/0\/0/);
});
test('Sync action, pending work, failure and retry are distinct from a previous acknowledgement',async()=>{
 const v=await view({modules:{'hendrik-ielts-v1':writing()}});
 const retry=v.nodes['progress-sync'],note=v.nodes['progress-source-note'];
 const paired={connected:true,lastAcknowledged:when};
 v.status({...paired,busy:true});assert.equal(retry.disabled,true);assert.match(note.textContent,/Sünkroonin/);
 v.status({...paired,error:'connection'});assert.match(note.textContent,/ei õnnestunud/);
 assert.equal(retry.disabled,false);assert.equal(retry.hidden,false);
 retry.listeners.click();assert.deepEqual(v.calls,['sync']);
 v.status({...paired,pending:true});assert.match(note.textContent,/ootab/);
 v.status(paired);assert.match(note.textContent,/kinnitatud sünkroonimine/);
 v.status({...paired,error:'authorization'});assert.equal(retry.hidden,true);
 assert.match(note.textContent,/privaatset seadistuslinki/);assert.match(v.summary(),/213 sõna/);
});
test('Unreadable store keeps the recovery action, never substitutes an empty summary',async()=>{
 const v=await view({corrupt:true,diagnostics:{connected:true}});
 assert.match(v.nodes['progress-source-title'].textContent,/ei saanud lugeda/);
 assert.ok(v.nodes['export-backup']);assert.equal(v.nodes['copy-summary'].hidden,true);
 assert.doesNotMatch(v.summary(),/0|pole veel/);
});
test('Special formats report responses, with a meaningful zero numerator and no ordinary block labels',()=>{
 const rows=M.progressRows({modules:{
  'hendrik-geometry-sprint-v1':{sessions:[{kind:'practice_response',correct:false},{kind:'mock_result'}]},
  'hendrik-video-practice-v1':{sessions:[{answeredAt:when,correct:true}]},
  'hendrik-imat-trial-v1':{sessions:[{participant:'guest',completedAt:when}]}}});
 assert.equal(rows.length,2);
 assert.match(rows.join(' '),/SAT .*1\/1.*Geomeetria .*0\/1.*proovitöid 1/);
 assert.doesNotMatch(rows.join(' '),/undefined|lõpetatud|0\/0/);
});

test('the first screen and recovery area use a single export action',async()=>{
 const v=await view();
 assert.equal(typeof v.nodes['export-backup'].listeners.click,'function');
 assert.equal(v.nodes['progress-save'].listeners.click,v.nodes['export-backup'].listeners.click);
 assert.match(read('progress.html'),/href="#progress-backup"/);
});
test('Minu töö separates new delayed answers, previous checks, uncertain histories and recent support',async()=>{
 const DAY=86400000;
 const row=(id,n,questionIndex,extra={})=>({id,concept:'ribosome',startedAt:when+n*DAY,answeredAt:when+n*DAY+1,questionIndex,correct:true,assisted:false,delayedProbe:true,...extra});
 const rows=[
  row('a',0,0,{assisted:true,delayedProbe:false,retryIndex:2,completedAt:when+2,retryAnswers:[0]}),
  row('b',2,1),row('c',4,2,{correct:false}),row('d',6,undefined),row('e',6.5,2,{delayedProbe:false})
 ];
 const v=await view({modules:{'hendrik-imat-bio-v1':{sessions:rows}}});
 const summary=v.summary();
 assert.match(summary,/abiga esimesed vastused 1\/1/);
 assert.match(summary,/selles ajaloos uus küsimus 1\/1/);
 assert.match(summary,/varem vastatud küsimus 0\/1/);
 assert.match(summary,/varasem kokkupuude ebaselge 1\/1/);
 assert.match(summary,/alla ööpäeva pärast eelmist harjutust või abi 1\/1/);
 assert.doesNotMatch(summary,/hilisem iseseisev meenutamine|0\/0/);
});
