const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/quant-engine.js'),I=require('../src/imat-engine.js');
const chemistry=require('../src/chemistry-content.js'),{physics,maths}=require('../src/quant-content.js').subjects;
const T=Date.parse('2027-01-11T08:00:00Z'),DAY=E.DAY;
const key=a=>a.concept+'/'+a.initialSkill;
function finish(s,b,at,right=true,checkRight=true){
 const a=E.active(s),t=E.topic(b,a),pick=(i,ok)=>(t.questions[i].answer+Number(!ok))%t.questions[i].options.length;
 a.selected=pick(a.questionIndex,right);a.confidence='sure';
 assert.ok(E.submit(s,b,at+1));assert.ok(E.beginCheck(s));
 a.checkSelected=pick(a.checkIndex,checkRight);assert.ok(E.check(s,b,at+2));
 return a;
}
test('all 78 quantitative skills can open an ordinary block, with distinct introductions and no special links',()=>{
 const all=new Set();
 for(const b of [chemistry,physics,maths]){
  const expected=new Set(b.topics.flatMap(t=>Object.values(t.followups).map(r=>t.id+'/'+r.skill)));
  const s=E.fresh(),met=new Set();
  for(let n=0;n<expected.size;n++){
   const now=T+n*100,t=E.candidate(s,b,now),a=E.start(s,b,now);
   assert.equal(t.id,a.concept);
   assert.equal(a.initialProbe,true);assert.equal(a.repeatedQuestion,false);
   met.add(key(a));all.add(b.key+'/'+key(a));
   finish(s,b,now);
  }
  assert.deepEqual(met,expected);
  assert.equal(E.candidate(s,b,T+3600000),null);
  assert.ok(E.more(s,b,T+3600000).repeatedQuestion);
 }
 assert.equal(all.size,78);
});
test('replays sparse, interrupted and high-volume practice with old misses protected and room for new skills',()=>{
 for(const b of [chemistry,physics,maths]){
  for(const slots of [1,3]){
   let s=E.fresh(),seed=18;const met=new Set(),pending=new Map();
   const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   let returns=0;
   for(let day=0;day<60;day++)for(let n=0;n<slots;n++){
    const at=T+(slots===1?day*3+(day%2):day)*DAY+n*300000;
    const a=n?E.more(s,b,at):E.start(s,b,at);
    const id=key(a);
    if(pending.has(id)){if(day-pending.get(id)<=3)returns++;pending.delete(id);}
    met.add(id);
    if(day%11===0){s=E.restore(JSON.stringify(s),b);assert.deepEqual(E.start(s,b,at),a);}
    const done=finish(s,b,at,random()<.7,random()<.7);
    if(!done.correct||!done.checkCorrect)pending.set(id,day);
   }
   assert.ok(returns>0);
   if(slots===3)assert.equal(met.size,b===chemistry?22:28);else assert.ok(met.size>=12);
  }
 }
});
test('priority revisits an old wrong check but persistent misses never strand later skills',()=>{
 const s=E.fresh(),b=chemistry;
 const old=E.start(s,b,T);finish(s,b,T,true,false);
 const first=E.recommendSkill(s,b,T+2*DAY);
 assert.equal(first.skill,old.initialSkill);
 const same=E.start(s,b,T+2*DAY);assert.equal(key(same),key(old));
 finish(s,b,T+2*DAY,false);
 for(let i=3;i<30;i++){const at=T+3*i*DAY;E.start(s,b,at);finish(s,b,at,false,false);}
 assert.ok(new Set(s.sessions.map(key)).size>=5);
});
test('all previously answered indices, including old checks, count when replaying a delayed first answer',async()=>{
 const b=chemistry,s=E.fresh(),old=E.start(s,b,T);finish(s,b,T,false);
 const again=at=>E.startSkill(s,b,at,old.concept,old.initialSkill);
 const fresh=again(T+2*DAY);assert.equal(fresh.repeatedQuestion,false);
 finish(s,b,T+2*DAY,false);
 const repeated=again(T+9*DAY);
 assert.equal(repeated.repeatedQuestion,true);
 finish(s,b,T+9*DAY);repeated.repeatedQuestion=false;
 const saved=structuredClone(s),e=E.skillEvidence(s,b,old.concept)[old.initialSkill];
 assert.equal(e.delayedSuccesses,0);assert.equal(e.needsHelp,true);
 const {summarize}=await import('../src/lib/overview-model.js');
 const m=period=>summarize({[b.key]:s},period,T+9*DAY+5).modules.find(m=>m.id==='chemistry');
 assert.equal(m('all').delayedFresh,1);assert.equal(m('all').delayedFreshCorrect,0);
 assert.equal(m('1').delayedFamiliar,1);assert.equal(m('1').delayedFamiliarCorrect,1);
 assert.equal(m('1').delayedFresh,0);assert.deepEqual(s,saved);
 s.cards[old.concept].lastExternalExposure=T+9*DAY-100;
 assert.equal(m('1').delayedFamiliar,0);assert.equal(m('1').recent,1);
 s.cards[old.concept].lastExternalExposure=T+9*DAY+4;
 assert.equal(m('1').delayedFamiliar,1);
 delete repeated.assisted;assert.equal(m('1').delayedFamiliar,0);assert.equal(m('1').unclassified,1);
});
test('explicit formula cues are labelled separately, preserving the original evidence',async()=>{
 assert.ok(E.suppliedFormula({prompt:'Kasuta I = U / R.'}));
 assert.ok(!E.suppliedFormula({prompt:'g = 10 N/kg. O=C=O.'}));
 const b=physics,t=b.topics.find(t=>t.id==='energy_power'),route=Object.values(t.followups).find(r=>E.suppliedFormula(t.questions[r.simpleIndex]));
 const s=E.fresh(),start=at=>E.startSkill(s,b,at,t.id,route.skill);
 start(T);finish(s,b,T,true,false);
 const later=start(T+4*DAY);assert.ok(E.suppliedFormula(t.questions[later.questionIndex]));finish(s,b,T+4*DAY);
 assert.equal(E.skillEvidence(s,b,t.id)[route.skill].needsHelp,true);
 const {summarize}=await import('../src/lib/overview-model.js');
 const m=summarize({[b.key]:s},'all',T+5*DAY).modules.find(m=>m.id==='physics');
 assert.equal(m.delayedFormula,1);assert.equal(m.delayedFormulaCorrect,1);assert.equal(m.delayedFresh,1);
});
test('IMAT delayed exposure separates earlier retries, fresh items, ambiguous older indices, help and recent practice',async()=>{
 const {summarize}=await import('../src/lib/overview-model.js');
 const row=(id,day,index,extra={})=>({id,concept:'ribosome',startedAt:T+day*DAY,answeredAt:T+day*DAY+1,questionIndex:index,correct:true,assisted:false,delayedProbe:true,...extra});
 const a=row('base',0,0,{retryIndex:2,completedAt:T+100,retryAnswers:[0],delayedProbe:false});
 const b=row('new',4,1),c=row('retry',8,2,{repeatedQuestion:false});
 const data={sessions:[c,b,a]},read=()=>summarize({[I.KEY]:data},'7',T+9*DAY).modules.find(m=>m.id==='imat');
 const saved=structuredClone(data);
 assert.equal(read().delayedFresh,1);assert.equal(read().delayedFamiliar,1);
 assert.deepEqual(data,saved);
 delete a.retryIndex;
 assert.equal(read().delayedFresh,0);assert.equal(read().delayedUnknown,2);
 a.retryIndex=2;b.assisted=true;assert.equal(read().assisted,1);assert.equal(read().delayedFresh,0);
 c.startedAt=b.answeredAt+10;assert.equal(read().recent,1);assert.equal(read().delayedFamiliar,0);
});
