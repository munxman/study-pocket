const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {KEY,create,decode,suggest}=require('../src/practice-cue.js');
const day=86400000;
function setup(){
 let now=day*20000,raw=null;
 const storage={
  getItem(k){assert.equal(k,KEY);return raw;},
  setItem(k,v){assert.equal(k,KEY);raw=v;},
  removeItem(k){assert.equal(k,KEY);raw=null;}
 };
 const open=()=>create(storage,()=>now),cue=open();
 function use(id='fake-attempt',symbol='circle'){
  cue.choose(symbol);cue.start(id);cue.complete(id);return cue.offer(id);
 }
 return {cue,open,storage,use,tick:ms=>{now+=ms;},raw:()=>raw};
}
test('only an allowed shape and minimal check-in settings are stored, never text or attempt references',()=>{
 const {cue,raw,open,storage}=setup();
 assert.equal(raw(),null);
 assert.equal(cue.choose('a personal story'),false);
 assert.equal(raw(),null);
 storage.setItem(KEY,'not valid');
 assert.equal(cue.read(),null);
 assert.equal(cue.choose('triangle'),true);
 assert.deepEqual(JSON.parse(raw()),{symbol:'triangle',quiet:0,afterDay:0});
 cue.start('temporary');cue.complete('temporary');
 const reply=cue.offer('temporary');reply('helped');
 assert.deepEqual(JSON.parse(raw()),{symbol:'triangle',quiet:0,afterDay:20005});
 assert.equal(open().armed(),undefined);
 assert.ok(cue.forget());assert.equal(raw(),null);
});
test('all generated combinations can be recalled, edited one detail at a time and shuffled locally',()=>{
 const {cue,open}=setup();
 assert.equal(suggest(null,-1,()=>0),'own-000');
 assert.equal(suggest(null,-1,()=>.999999),'own-543');
 for(let m=0;m<6;m++)for(let c=0;c<5;c++)for(let f=0;f<4;f++){
  const code='own-'+m+c+f;
  assert.ok(cue.choose(code));
  assert.deepEqual(decode(open().read().symbol),[m,c,f]);
  const next=decode(suggest(code,-1,()=>.999999));
  assert.ok(next.every((n,i)=>n!==[m,c,f][i]));
  for(let i=0;i<3;i++){
   const edited=decode(suggest(code,i));
   const expected=[m,c,f];
   expected[i]=(expected[i]+1)%[6,5,4][i];
   assert.deepEqual(edited,expected);
  }
 }
});
test('only allowlisted indexes are accepted, and previewing cannot overwrite settings or arm practice',()=>{
 const {use,cue,storage,raw}=setup();
 use()('off');
 const before=raw();
 for(const code of [null,42,['own-000'],'own-004','own-050','own-600','own-0000','own-000\n','own-00<svg>']){
  assert.equal(decode(code),null);assert.equal(cue.choose(code),false);
  assert.equal(raw(),before);
 }
 const preview=suggest(suggest());
 assert.equal(cue.armed(),undefined);assert.equal(raw(),before);
 assert.ok(cue.choose(preview));assert.deepEqual(cue.read(),{...JSON.parse(before),symbol:preview});
 storage.setItem(KEY,JSON.stringify({...cue.read(),symbol:'own-999'}));
 assert.equal(cue.read(),null);
});
test('generated cues support check-ins, preserve cooldown and can be forgotten',()=>{
 const {cue,use,tick,raw,open}=setup();
 assert.equal(use('fresh','own-501')('distracted'),1);
 assert.equal(use('next','own-400'),null);
 tick(5*day);
 assert.equal(use('later','own-100')('distracted'),2);
 assert.equal(open().read().quiet,2);
 assert.ok(cue.forget());assert.equal(raw(),null);
});
test('only a newly started matching attempt can invite one reply, with no transfer across screens',()=>{
 const {cue,open,tick}=setup();
 cue.start('a');cue.complete('a');assert.equal(cue.offer('a'),null);
 cue.choose('square');cue.complete('a');assert.equal(cue.offer('a'),null);
 cue.choose('square');tick(600000);cue.start('a');cue.complete('a');assert.equal(cue.offer('a'),null);
 cue.choose('square');cue.start('a');cue.complete('b');assert.equal(cue.offer('b'),null);
 cue.choose('square');cue.start('a');cue.reset();cue.complete('a');assert.equal(cue.offer('a'),null);
 cue.choose('square');cue.start('a');const fresh=open();fresh.complete('a');assert.equal(fresh.offer('a'),null);
 tick(day/24);cue.complete('a');
 const reply=cue.offer('a');assert.equal(typeof reply,'function');
 assert.equal(cue.offer('a'),null);
 reply('skip');reply('off');
 assert.equal(cue.read().quiet,0);
});
test('skipping, ignoring or changing the shape does not prompt again at the next session',()=>{
 for(const ignored of [true,false]){
  const {use,tick}=setup(),reply=use();
  if(!ignored)reply('skip');
  assert.equal(use('b','diamond'),null);
  tick(4*day);assert.equal(use('c','triangle'),null);
  tick(day);assert.equal(typeof use('d','triangle'),'function');
 }
});
test('two distracting answers pause the question, never the practice option. He can opt back in',()=>{
 const {use,tick,cue}=setup();
 assert.equal(use()('distracted'),1);tick(day*6);
 assert.equal(use()('same'),0);tick(day*6);
 assert.equal(use()('distracted'),1);tick(day*6);
 assert.equal(use()('distracted'),2);tick(day*20);
 assert.equal(use('e','diamond'),null);
 assert.ok(cue.toggle());assert.equal(use()('off'),2);
 tick(day*9);assert.equal(use(),null);
 assert.ok(cue.choose('triangle'));assert.equal(cue.armed(),'triangle');
});
test('forgetting from a different tab prevents a stale response from reviving settings',()=>{
 const {use,raw,open}=setup(),reply=use();
 open().forget();reply('distracted');assert.equal(raw(),null);
});
test('denied or full storage cannot block practice or cause repeated questions',()=>{
 const denied=()=>{throw Error('disabled');};
 const cue=create({getItem:denied,setItem:denied,removeItem:denied});
 assert.equal(cue.read(),null);assert.equal(cue.choose('diamond'),false);
 cue.start('a');cue.complete('a');assert.equal(cue.offer('a'),null);
 assert.equal(cue.forget(),false);
 const a=setup();a.cue.choose('circle');a.cue.start('a');a.cue.complete('a');
 a.storage.setItem=denied;assert.equal(a.cue.offer('a'),null);
});
test('the optional cue has no free text, sync, network, result-logging or analytics interfaces',()=>{
 const script=fs.readFileSync('src/practice-cue.js','utf8');
 assert.doesNotMatch(script,/fetch\(|sendBeacon|XMLHttpRequest|document\.cookie|StudySync|BackupStore|postMessage|\.score|console\.|sessionStorage|createElement\(['"](?:input|textarea|form)/);
 for(const name of ['ielts','imat-trial']){
  const page=fs.readFileSync('src/'+name+'.html','utf8');
  assert.ok(page.includes('practice-cue.css'));
  assert.ok(page.includes('practice-cue.js')&&page.indexOf('practice-cue.js')<page.indexOf('data-study-entry='));
 }
});
