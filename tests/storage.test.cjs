const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const M=require('../src/backup-model.js'),S=require('../src/sync-model.js'),E=require('../src/basics-engine.js');
async function harness({raw=null,quota=false}={}){const map=new Map(raw?[[M.STORE,raw]]:[]),nodes=[];const doc={documentElement:{lang:'en'},body:{dataset:{recovery:'true'},insertAdjacentElement(){}},createElement(){const n={textContent:'',dataset:{},setAttribute(){}};nodes.push(n);return n;},querySelector(){return null;},querySelectorAll(){return [];}};const ctx={BackupModel:M,StudySyncModel:S,document:doc,localStorage:{getItem:k=>map.get(k)||null,setItem(k,v){if(quota)throw Error('Quota');map.set(k,v);}},indexedDB:{open(){throw Error('Unavailable');}},Map,Promise,Date,JSON,Event:class{},setTimeout,clearTimeout,addEventListener(){},dispatchEvent(){}};ctx.window=ctx;vm.createContext(ctx);await vm.runInContext(fs.readFileSync('src/backup-storage.js','utf8'),ctx);return {ctx,map,status:nodes[0]};}
test('Text persistence succeeds with localStorage even when IndexedDB is unavailable',async()=>{const h=await harness();h.ctx.StudySync.storage.setItem(E.KEY,JSON.stringify(E.fresh()));await h.ctx.BackupStore.flush();assert.equal(M.parse(h.map.get(M.STORE)).modules[E.KEY].sessions.length,0);assert.equal(h.ctx.BackupStore.isSaved(),true);assert.match(h.status.textContent,/Saved in this browser/);});
test('Total storage failure retains an exportable memory snapshot and never claims saved',async()=>{const h=await harness({quota:true});h.ctx.StudySync.storage.setItem(E.KEY,JSON.stringify(E.fresh()));await h.ctx.BackupStore.flush();assert.equal(h.ctx.BackupStore.isSaved(),false);assert.match(h.status.textContent,/Saving failed/);assert.ok(h.ctx.BackupStore.snapshot().modules[E.KEY]);});
test('Corrupt prior state is protected, available for recovery, and cannot be silently overwritten',async()=>{const h=await harness({raw:'{broken'});assert.equal(h.ctx.BackupStore.corrupt(),true);assert.throws(()=>h.ctx.StudySync.storage.setItem(E.KEY,JSON.stringify(E.fresh())));assert.equal(h.map.get(M.STORE),'{broken');assert.equal(h.ctx.BackupStore.raw(),'{broken');});
test('Import storage failure preserves the prior in-memory work instead of claiming restoration',async()=>{const h=await harness({quota:true});const d=M.fresh();d.modules[E.KEY]=E.fresh();await assert.rejects(h.ctx.BackupStore.importData(d),/Could not save/);assert.deepEqual(Object.keys(h.ctx.BackupStore.snapshot().modules),[]);});
test('a later device save failure escapes the collapsed routine settings and recovery stays available',async()=>{
 const h=await harness(),doc=h.ctx.document;
 const settings={append(node){node.parentNode=this;}},header={insertAdjacentElement(where,node){assert.equal(where,'afterend');node.parentNode=doc.body;}};
 doc.querySelector=q=>q==='#study-connection-status'?settings:q==='header'?header:null;
 assert.equal(h.status.dataset.studyUtility,'true');
 const write=()=>h.ctx.StudySync.storage.setItem(E.KEY,JSON.stringify(E.fresh()));
 write();await h.ctx.BackupStore.flush();assert.equal(h.status.parentNode,settings);
 const prior=h.ctx.localStorage.setItem;h.ctx.localStorage.setItem=()=>{throw Error('Quota');};
 write();assert.equal(h.status.parentNode,doc.body);
 await h.ctx.BackupStore.flush();assert.match(h.status.textContent,/Saving failed/);
 assert.equal(h.status.dataset.studyUtility,'false');assert.equal(h.status.parentNode,doc.body);
 assert.ok(h.ctx.BackupStore.snapshot().modules[E.KEY]);
 h.ctx.localStorage.setItem=prior;write();await h.ctx.BackupStore.flush();
 assert.equal(h.status.parentNode,settings);assert.equal(h.status.dataset.error,'false');
});
