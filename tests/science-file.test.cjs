'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../src/science-model.js');
const fake=(x='')=>{
 const map=new Map();
 if(x)map.set(M.connection,JSON.stringify({confirmed:true,invitationHash:x.repeat(64),key:'private'}));
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
};
function example(storage=fake(),id='abc',draft='0,5'){
 const b=M.open(storage);
 const s=M.create(b.state,'moles',id,3,false,1000);
 M.visit(b.state,s,1000).draft=draft;
 assert.ok(M.submit(b.state,s,1100));
 s.index=1;M.visit(b.state,s,1101).draft='2';
 b.save();return b;
}
test('science backup is private, additive and previewed, including drafts and original answers',async()=>{
 const b=example(fake('a')),text=await b.exportFile();
 assert.ok(!text.includes('private')&&!text.includes('a'.repeat(64)));
 for(const bad of [fake(),fake('b')])await assert.rejects(M.open(bad).preview(text));
 const store=fake('a'),dest=M.open(store),offer=await dest.preview(text);
 assert.equal(offer.count,1);assert.equal(store.getItem(dest.key),null);
 assert.equal(offer.confirm(),1);assert.deepEqual(M.open(store).state,b.state);
 assert.throws(()=>offer.confirm());assert.equal((await dest.preview(text)).same,1);
 const conflict=example(fake('a'),'abc','3');
 const extra=await dest.preview(await conflict.exportFile());
 assert.equal(extra.conflict,1);assert.equal(extra.confirm(),0);
 assert.deepEqual(M.open(store).state,b.state);
});
test('a later pairing change, tab write, corrupted entry, injected property and quota error cannot overwrite work',async()=>{
 const text=await example().exportFile();
 for(const corrupt of [s=>s.bad='bad',s=>s.sessions[0].work['moles-v1-step0'].correct=false,s=>s.sessions[0].work['moles-v1-step0'].later=true]){
  const body=JSON.parse(text);corrupt(body.state);
  await assert.rejects(M.open(fake()).preview(JSON.stringify(body)));
 }
 for(const change of [s=>s.setItem(M.connection,'bad'),s=>example(s,'other'),s=>{s.setItem=()=>{throw Error('quota');};}]){
  const local=fake(),dest=M.open(local),offer=await dest.preview(text);
  change(local);const before=local.getItem(dest.key);
  assert.throws(()=>offer.confirm());assert.equal(local.getItem(dest.key),before);
  assert.equal(dest.state.sessions.length,0);
 }
});
test('non-conflicting attempts from another file survive a second export',async()=>{
 const original=example(fake(),'left'),dest=example(fake(),'right');
 const offer=await dest.preview(await original.exportFile());
 assert.equal(offer.confirm(),1);
 assert.deepEqual(JSON.parse(await dest.exportFile()).state.sessions.map(s=>s.id),['right','left']);
});
