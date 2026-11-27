const test=require('node:test'),assert=require('node:assert/strict'),create=require('../src/family-photo-delivery.js');
const KEY='opitasku-family-photo-delivery-local-v1';
function fixture(){
 let at=1800000000000,wants=true,calls=0,accepted=0;
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const photos={ready:Promise.resolve(),wantsDelivery:()=>wants,async acceptDelivery(text){assert.equal(text,'pack');accepted++;wants=false;return true;}};
 const options={photos,storage,now:()=>at},api=create(options),read=async()=>{calls++;return 'pack';};
 return {api,options,photos,values,read,calls:()=>calls,accepted:()=>accepted,setWants:x=>wants=x,advance:n=>at+=n};
}
test('one private delivery is optional and later syncs never download an installed pack again',async()=>{
 const f=fixture();assert.equal(await f.api.run(f.read),true);assert.equal(f.accepted(),1);
 assert.equal(await f.api.run(f.read),false);assert.equal(f.calls(),1);
 assert.deepEqual([...f.values.keys()],[KEY]);assert.doesNotMatch(JSON.stringify([...f.values]),/pack|answer|secret|photo-data/);
});
test('no preference request, disabled, removed or unavailable UI means no network request',async()=>{
 const f=fixture();f.setWants(false);assert.equal(await f.api.run(f.read),false);assert.equal(f.calls(),0);
 assert.equal(await create({photos:undefined}).run(f.read),false);
});
test('download failures and oversized results stay silent and throttle retries across page reload',async()=>{
 const f=fixture();assert.equal(await f.api.run(async()=>{throw Error('offline');}),false);assert.equal(f.accepted(),0);
 assert.equal(await create(f.options).run(f.read),false);assert.equal(f.calls(),0);
 f.advance(15*60000);assert.equal(await f.api.run(async()=>'x'.repeat(2000001)),false);assert.equal(f.accepted(),0);
 f.advance(15*60000);assert.equal(await f.api.run(f.read),true);
});
test('turning off during a request prevents accepting it and concurrent calls do not duplicate requests',async()=>{
 const f=fixture();let release;const gate=new Promise(r=>release=r);
 const running=f.api.run(()=>gate);await new Promise(setImmediate);
 assert.equal(await f.api.run(f.read),false);f.setWants(false);release('pack');
 assert.equal(await running,false);assert.equal(f.accepted(),0);assert.equal(f.calls(),0);
});
test('corrupt delivery metadata and inaccessible preferences fail closed without replacing them',async()=>{
 const f=fixture();f.values.set(KEY,'broken');assert.equal(await f.api.run(f.read),false);assert.equal(f.values.get(KEY),'broken');
 const api=create({...f.options,storage:{getItem(){throw Error('unavailable');}}});assert.equal(await api.run(f.read),false);assert.equal(f.calls(),0);
});
test('clock rollback does not start repeated downloads',async()=>{
 const f=fixture();await f.api.run(async()=>{throw Error('retry');});f.advance(-86400000);
 assert.equal(await f.api.run(f.read),false);assert.equal(f.calls(),0);
});
test('acceptance and startup failures cannot reject callers or modify study state',async()=>{
 const f=fixture();f.photos.acceptDelivery=async()=>{throw Error('quota');};assert.equal(await f.api.run(f.read),false);
 const broken=create({...f.options,photos:{ready:Promise.resolve(),wantsDelivery(){throw Error('storage');}}});assert.equal(await broken.run(f.read),false);
});
