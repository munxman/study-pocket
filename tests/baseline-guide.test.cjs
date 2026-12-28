'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const G=require('../src/baseline-guide.js'), M=require('../src/practice-log-model.js');
const S=require('../src/sat-official-model.js'), fs=require('node:fs');
const t=Date.parse('2027-01-05T12:00Z'), day=86400000;
function store() {
  const values=new Map();
  return {values, get length(){return values.size;},key:i=>Array.from(values.keys())[i],
    getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v))};
}
function save(log,exam,scope,sections,time=t,opts={}) {
  const results=Object.fromEntries(sections.map(k=>[k,exam==='sat'?{score:500}:{right:0,total:10,blank:null}]));
  log.save({date:M.day(time),exam,scope,seen:'unknown',timed:false,gap:'none',focus:'',results,...opts},crypto.randomUUID(),time);
}
function pick(at,entries={},prefs={},local={}) {
  return G.next(M.day(at),at,entries,prefs,local,S.stage(prefs,at));
}
test('Tallinn weeks offer each subject independently. No missed week blocks the next',()=>{
  const jan4=Date.parse('2027-01-03T22:00Z');
  assert.equal(pick(jan4-1),null);
  for (const [i,id] of ['sat','chemistry','physics','sat'].entries()){
    assert.equal(pick(jan4+i*7*day),id);
  }
  assert.equal(G.active('2027-01-31'),true);
  assert.equal(pick(Date.parse('2027-01-31T22:00Z')),null);
  assert.equal(pick(t,{},S.markTestDone({},t)),'chemistry');
  assert.equal(pick(t+14*day,{},S.markTestDone({},t)),'physics');
  assert.equal(pick(t+7*day,{}, {official:{science:{doneAt:t}}}),'chemistry');
});
test('paired log respects whole, partial, already seen and zero with independent subject routing',()=>{
  const storage=store(),log=M.open(storage);
  save(log,'sat','part',['rw','math']); save(log,'science','part',['chemistry','physics']);
  assert.deepEqual(G.records(log,t),{});
  save(log,'sat','full',['rw','math']);
  assert.equal(pick(t,G.records(log,t)),'chemistry');
  save(log,'science','subject',['chemistry'],t,{seen:'seen'});
  assert.equal(pick(t,G.records(log,t)),'physics');
  assert.equal(G.records(log,t).chemistry.results.chemistry.right,0);
  save(log,'science','subject',['physics'],t+1);
  const bytes=[...storage.values];
  assert.equal(pick(t,G.records(log,t)),'physics');
  assert.equal(pick(t+1,G.records(log,t+1)),null);
  assert.deepEqual([...storage.values],bytes);
  const both=M.open(store()); save(both,'science','full',['physics','chemistry']);
  assert.deepEqual(Object.keys(G.records(both,t)),['chemistry','physics']);
  assert.equal(pick(t+7*day,G.records(both,t)),'sat');
});
test('malformed logs are not interpreted as full attempts',()=>{
  const storage=store(),log=M.open(storage);
  storage.setItem('opitasku-practice-log:v1:local:broken',JSON.stringify({exam:'sat',scope:'full',results:{rw:{score:700}}}));
  assert.deepEqual(G.records(log,t),{});
  assert.equal(log.list().unreadable,1);
  assert.deepEqual(G.logged({get localStorage(){throw Error();}},t),{});
});
test('local choices survive refresh, respect postponement and never create results',()=>{
  const storage=store(),log=M.open(storage),choices=()=>G.readChoices(storage,log.guidanceKey);
  G.choose(storage,log,'sat',t);
  assert.equal(pick(t,{}, {},choices()),'chemistry');
  G.choose(storage,log,'later',t);
  assert.equal(pick(t+6*day,{}, {},choices()),null);
  assert.equal(pick(t+7*day,{}, {},choices()),'chemistry');
  G.choose(storage,log,'restore',t);
  G.choose(storage,log,'sat',t);
  assert.deepEqual(choices(),{});
  assert.equal(log.list().items.length,0);
  assert.equal(log.list().unreadable,0);
  assert.equal(pick(t,{}, {officialUntil:t+1}),null);
  assert.equal(pick(t,{}, {deferred:{sat:t+1,chemistry:t+1}}),'physics');
  assert.equal(pick(t+7*day,{}, {official:{science:{until:t+8*day}}}),'sat');
  assert.equal(pick(t,{}, {satUntil:t+day}),'chemistry');
});
test('changing browser pairing isolates scores and local choices, preserves unreadable data',()=>{
  const storage=store(),a=M.open(storage);
  save(a,'sat','full',['math','rw']);
  G.choose(storage,a,'physics',t);
  storage.setItem(M.connection,JSON.stringify({confirmed:true,invitationHash:'a'.repeat(64)}));
  const b=M.open(storage);
  assert.notEqual(a.guidanceKey,b.guidanceKey);
  assert.deepEqual(G.readChoices(storage,b.guidanceKey),{});
  assert.throws(()=>G.choose(storage,a,'sat',t));
  assert.deepEqual(G.records(b,t),{});
  storage.setItem(b.guidanceKey,'invalid');
  assert.throws(()=>G.choose(storage,b,'later',t));
  assert.equal(storage.getItem(b.guidanceKey),'invalid');
  storage.setItem(M.connection,'broken');
  assert.throws(()=>G.choose(storage,b,'sat',t));
});
test('guide dependencies are available before first draw even without pairing',()=>{
  const source=name=>fs.readFileSync(require.resolve('../src/'+name),'utf8');
  for(const name of ['index','sat','sat-official']){
    const s=source(name+'.html');
    assert.ok(s.includes('./practice-log-model.js'));
    assert.ok(s.indexOf('./baseline-guide.js')>s.indexOf('./practice-log-model.js'));
    assert.ok(s.indexOf('./baseline-guide.js')<s.indexOf(name==='index'?'./baseline-home.js':'./'+name+'.js'));
  }
  const home=source('index.html');
  assert.ok(home.indexOf('./baseline-home.js')<home.indexOf('./today-plan.js'));
  assert.ok(home.indexOf('id="baseline-guide"')>home.indexOf('id="subject-choices"'));
  assert.doesNotMatch(source('baseline-home.js'),/\.save\(|\.submit\(|markTestDone|\.fetch\(|\.setItem\(/);
});
