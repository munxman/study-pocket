'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../src/science-model.js');
const B=require('../src/science-content.js');
const T=Date.parse('2027-01-11T08:00:00Z'),gap=72*3600000;
const fresh=()=>({version:1,sessions:[]});
function create(state,unit,at,count=3,defer=false){
 return M.create(state,unit,'test-'+state.sessions.length,count,defer,at,()=>0.5);
}
const current=s=>B.questions[s.ids[s.index]];
const correct=q=>q.choices?String(q.value):M.answer(q);
function answer(state,s,at,text=correct(current(s))){
 const a=M.visit(state,s,at);a.draft=text;
 assert.equal(M.submit(state,s,at+1),true);
 return a;
}
function studied(){
 const state=fresh(),s=create(state,'moles',T);
 answer(state,s,T);
 s.ended=s.updated=T+2;
 return state;
}
function storage(){
 const data=new Map();
 return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
}
function pair(store,letter='a'){
 store.setItem(M.connection,JSON.stringify({confirmed:true,invitationHash:letter.repeat(64)}));
}
test('science drills and mixed sets are separate, all lengths available immediately and after incorrect attempts',()=>{
 const state=fresh();
 for(const u of B.units){
  const s=create(state,u.id,T,3,true);
  assert.deepEqual(s.ids,u.steps.map(q=>q.id));assert.equal(s.defer,false);
  assert.ok(s.ids.every(id=>!B.questions[id].mixed));
 }
 for(const count of [3,6,12,3,6,12]){
  const at=T+state.sessions.length*1000,s=create(state,'mix',at,count,count!==3);
  assert.equal(s.ids.length,count);assert.equal(new Set(s.ids).size,count);
  assert.equal(s.defer,count!==3);
  assert.ok(s.ids.every(id=>B.questions[id].mixed));
  assert.equal(new Set(s.ids.slice(0,3).map(id=>B.questions[id].unitId)).size,3);
  const q=current(s),wrong=q.choices?String((q.value+1)%q.choices.length):q.formula?'CH4':Array.isArray(q.value)?q.value.map(x=>2*x).join(' '):'999';
  const a=answer(state,s,at,wrong);
  assert.equal(a.correct,false);
  assert.deepEqual(M.summary(s).all,[0,1]);
  assert.equal(M.validate(state),state);
 }
 for(const count of [0,2,7,13,NaN])assert.throws(()=>create(state,'mix',T,count));
});
test('all supplied numeric, coefficient, option, and structural formula keys are representable, paper stays ungraded',()=>{
 for(const q of Object.values(B.questions)){
  if(q.model){
   assert.equal(M.evaluate(q,q.model),null);
  }else{
   assert.equal(M.evaluate(q,correct(q)),true,q.id);
   for(const malformed of ['', '   ','<input>', 'NaN','undefined'])assert.equal(M.evaluate(q,malformed),null,q.id);
   if(q.choices){
    for(let i=0;i<q.choices.length;i++)assert.equal(M.evaluate(q,String(i)),i===q.value);
    assert.equal(M.evaluate(q,String(q.choices.length)),null);
   }
  }
 }
 const q=M.get('moles').steps[0];
 for(const input of ['0.50','+0,5',' 0,50 mol ','0.5mol','.5'])assert.equal(M.evaluate(q,input),true);
 assert.equal(M.evaluate(q,'0.51 mol'),false);
 for(const malformed of ['mol','0.5 kg','0.5 mol/g','1/2','0,5.0','0, 5'])assert.equal(M.evaluate(q,malformed),null);
 const acceleration=M.get('forces').reserve[1];
 for(const input of ['−0,5 m/s²','-0.50 m/s2','-0.5'])assert.equal(M.evaluate(acceleration,input),true);
 assert.equal(M.evaluate(acceleration,'0.5 m/s²'),false);
 assert.equal(M.evaluate(acceleration,'-0.5 m/s'),null);
 const redox=M.get('redox').steps[3];
 for(const input of ['2 3 2 3','2,3,2,3','2; 3; 2; 3'])assert.equal(M.evaluate(redox,input),true);
 assert.equal(M.evaluate(redox,'4 6 4 6'),false);assert.equal(M.evaluate(redox,'2 3 2'),null);
 const alcohol=M.get('organic').steps[2];
 for(const input of ['CH₃–CH₂–CH₂–CH₂OH','HOCH2CH2CH2CH3','CH3 CH2 CH2 CH2 OH'])assert.equal(M.evaluate(alcohol,input),true);
 assert.equal(M.evaluate(alcohol,'CH3CH2CH2OH'),false);assert.equal(M.evaluate(alcohol,'CH3X'),null);
});
test('invalid input preserves a draft, a wrong first submission is immutable on resumption, no answer gate',()=>{
 const state=fresh(),s=create(state,'moles',T),a=M.visit(state,s,T);
 a.draft='0,5 grams';assert.equal(M.submit(state,s,T+1),false);
 assert.equal(a.at,undefined);assert.equal(a.draft,'0,5 grams');
 a.draft='7 mol';assert.equal(M.submit(state,s,T+2),true);assert.equal(a.correct,false);
 const frozen=structuredClone(a);
 assert.equal(M.submit(state,s,T+3),false);assert.deepEqual(a,frozen);
 const restored=M.validate(JSON.parse(JSON.stringify(state))),r=restored.sessions[0];
 assert.equal(M.submit(restored,r,T+4),false);
 assert.deepEqual(r.work[r.ids[0]],frozen);
 r.index++;assert.ok(answer(restored,r,T+5).correct);
 assert.deepEqual(M.summary(r).all,[1,2]);assert.equal(M.suggest(restored,T+7).href,'./science.html?resume='+s.id);
 r.index=5;const paper=M.visit(restored,r,T+8);paper.draft='1';assert.equal(M.submit(restored,r,T+9),false);
 assert.deepEqual(M.summary(r).all,[1,2]);
});
test('a later result requires prior study and a fresh mixed item 72 hours after that topic, with no pre-answer help',()=>{
 const state=studied(),at=T+gap+1;
 assert.equal(M.suggest(state,at).href,'./science.html?mix=3');
 const s=create(state,'mix',at);
 assert.equal(current(s).unitId,'moles');
 const a=answer(state,s,at);
 assert.equal(a.later,true);assert.equal(a.repeat,false);
 assert.deepEqual(M.summary(s).later,[1,1]);
 a.review=at+10;assert.deepEqual(M.summary(s).later,[1,1]);
 for(const kind of ['unstudied','early-open','early-set','hint','other-practice','review']){
  const other=kind==='unstudied'?fresh():studied();
  const start=kind.startsWith('early-')?at-1:at;
  const mix=create(other,'mix',start),open=kind==='early-open'?start:at;
  const row=M.visit(other,mix,open);
  assert.equal(current(mix).unitId,'moles');
  if(kind==='hint')row.help=at+1;
  if(kind==='other-practice')answer(other,create(other,'moles',at+1),at+1);
  if(kind==='review')other.sessions[0].work[other.sessions[0].ids[0]].review=at+1;
  row.draft=correct(current(mix));assert.equal(M.submit(other,mix,at+gap),true);
  assert.equal(row.later,false,kind);assert.deepEqual(M.summary(mix).later,[0,0]);
  assert.deepEqual(M.summary(mix).help,[kind==='hint'?1:0,kind==='hint'?1:0]);
 }
});
test('an earlier opening without an answer remains familiar even after the reserve is exhausted',()=>{
 const state=studied();
 for(let n=1;n<=4;n++){
  const at=T+n*(gap+100),s=create(state,'mix',at,12);
  for(s.index=0;s.index<s.ids.length;s.index++)M.visit(state,s,at+s.index);
  s.index--;s.ended=s.updated=at+20;
 }
 const at=T+6*(gap+100),s=create(state,'mix',at);
 const a=answer(state,s,at);
 assert.equal(a.repeat,true);assert.equal(a.later,false);
 assert.deepEqual(M.summary(s).repeat,[1,1]);assert.deepEqual(M.summary(s).fresh,[0,0]);
});
test('draft storage is local to the current identity and a stale writer cannot replace work',()=>{
 const store=storage(),local=M.open(store),s=create(local.state,'moles',T);
 const a=M.visit(local.state,s,T);a.draft='0,';local.save();
 const stale=M.open(store);a.draft='0,5';local.save();
 const saved=store.getItem(local.key);
 assert.throws(()=>stale.save(),/stale/);assert.equal(store.getItem(local.key),saved);
 pair(store);
 const paired=M.open(store);assert.notEqual(local.key,paired.key);assert.deepEqual(paired.state,fresh());
 assert.throws(()=>local.save(),/scope/);assert.equal(store.getItem(local.key),saved);
 const p=create(paired.state,'redox',T+1);answer(paired.state,p,T+2);paired.save();
 const prior=store.getItem(paired.key);
 pair(store,'b');assert.throws(()=>paired.guard(),/scope/);
 assert.deepEqual(M.open(store).state,fresh());assert.equal(store.getItem(paired.key),prior);
 pair(store);assert.deepEqual(M.open(store).state,paired.state);
 store.data.delete(M.connection);assert.deepEqual(M.open(store).state,local.state);
 assert.equal(store.getItem(local.key),saved);
 store.setItem(M.connection,'{"confirmed":false}');assert.throws(()=>M.open(store));
 assert.equal(store.getItem(local.key),saved);assert.equal(store.getItem(paired.key),prior);
});
test('unreadable or invalid local data cannot be silently replaced',()=>{
 const store=storage(),key=M.open(store).key;
 const malformed=studied();malformed.sessions[0].work[malformed.sessions[0].ids[0]].correct=false;
 for(const raw of ['{','{}',JSON.stringify(malformed)]){
  store.setItem(key,raw);assert.throws(()=>M.open(store));assert.equal(store.getItem(key),raw);
 }
 const state=studied();
 assert.throws(()=>M.create(state,'moles',state.sessions[0].id));
 assert.throws(()=>create(state,'not-a-unit',T));
});
test('the 45 scored science items agree with independently worked answers, including signed graph areas and force directions',()=>{
 const steps={
  moles:[12/24,'1.5 mol',0.2*40,(10.8/27/2*102).toFixed(1),Math.min(0.6,2*0.2)],
  redox:[4*2-2,'Zinc',6/2,'2 3 2 3','2 Mg + O₂ → 2 MgO'],
  organic:[4,'CH₃COCH₃','CH3CH2CH2CH2OH','CH3CH2CH2CHO','Ainult etanool'],
  motion:[(10-2)/4,'Remaining at rest',10*3+10*5/2,4*3/2-4*3/2,4*3/2+4*3/2],
  forces:[72/3.6,'Exactly 900 N',(150-90)/60,900*(0-20)/4,5*10-20]
 };
 const reserve={
  moles:[6/2*2/3*17,Math.min(0.8,2*0.3),9/18/2*32,28/56*100*0.88],
  redox:['2 1 1 2',3*2-1,2*3,'1 3 2 3'],
  organic:['An ester','CH3CH2CHO','CH3COOH','CH₃CH(OH)CH₃'],
  motion:[(-2-10)/(6-2),(2+6)*2/2+(6+2)*3/2,6,(2-8)/(5-2)],
  forces:[70*(10+2),(180-280)/200,80*10,15*(8-2)/3+12]
 };
 for(const unit of Object.keys(steps)){
  const u=M.get(unit);
  for(const [answers,questions] of [[steps[unit],u.steps],[reserve[unit],u.reserve]]){
   for(const [index,answer] of answers.entries()){
    const q=questions[index];
    const raw=q.choices?q.choices.indexOf(answer):answer;
    assert.equal(M.evaluate(q,String(raw)),true,q.id);
   }
  }
  assert.ok(u.steps[5].model);
 }
});
test('a resumed worked answer refreshes topic exposure and preserves the immutable prior answer',()=>{
 const state=fresh(),unit=create(state,'moles',T),answerAtT=answer(state,unit,T);
 const original=structuredClone(answerAtT);
 const at=T+gap+1,mix=create(state,'mix',at),probe=M.visit(state,mix,at);
 assert.equal(current(mix).unitId,'moles');assert.equal(probe.previous,T+1);
 M.visit(state,unit,at+1);
 assert.equal(M.history(state).times.moles,at+1);
 assert.deepEqual(answerAtT,{...original,review:at+1});
 probe.draft=correct(current(mix));
 assert.equal(M.submit(state,mix,at+2),true);assert.equal(probe.later,false);
 assert.equal(M.validate(state),state);
});
test('revealed solutions, early clocks, malformed prior chronology and ambiguous lowercase formulas cannot earn credit',()=>{
 const state=fresh(),unit=create(state,'moles',T),a=M.visit(state,unit,T+5);
 a.draft='0,5';
 for(const at of [0,T-1,T+4,NaN])assert.equal(M.submit(state,unit,at),false);
 a.help=T+10;assert.equal(M.submit(state,unit,T+8),false);
 a.revealed=true;assert.equal(M.submit(state,unit,T+11),false);
 assert.deepEqual(M.summary(unit).all,[0,0]);assert.equal(a.at,undefined);
 const bad=studied();bad.sessions[0].work[bad.sessions[0].ids[0]].at=T-20;
 assert.throws(()=>M.validate(bad),/answer/);
 const acid=M.get('organic').reserve[2];
 for(const input of ['CH3CoOH','ch3cooh'])assert.equal(M.evaluate(acid,input),null);
 assert.equal(M.evaluate(acid,'CH₃COOH'),true);
});
test('routine progress updates keep a paired scope available, but unconfirmed identity changes always stop writes',()=>{
 const store=storage();pair(store);
 const book=M.open(store);
 const metadata=JSON.parse(store.getItem(M.connection));
 store.setItem(M.connection,JSON.stringify({...metadata,revisions:{sample:5}}));
 assert.doesNotThrow(()=>book.guard());
 answer(book.state,create(book.state,'moles',T),T);book.save();
 const saved=store.getItem(book.key);
 for(const invalid of ['{',JSON.stringify({...metadata,confirmed:false})]){
  store.setItem(M.connection,invalid);
  assert.throws(()=>book.guard(),/scope/);assert.throws(()=>book.save(),/scope/);
  assert.equal(store.getItem(book.key),saved);
 }
});
