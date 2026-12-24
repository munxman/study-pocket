'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../src/science-model.js'),B=require('../src/science-content.js');
const M=require('../src/paired-work-model.js'),[SCI,EXAM]=M.keys;
const T=Date.parse('2026-12-24T11:00:00Z'),gap=72*3600000;
const fresh=()=>({version:1,sessions:[]});
const create=(state,id,unit='moles',at=T)=>S.create(state,unit,id,3,false,at,()=>.5);
const row=s=>s.work[s.ids[s.index]];
const question=s=>B.questions[s.ids[s.index]];
function write(state,s,t,raw){
 const q=question(s),a=S.visit(state,s,t);
 a.draft=raw??(q.choices?String(q.value):S.answer(q));
 assert.equal(S.submit(state,s,t+1),true,q.id);
 return a;
}
function studied(withLater=true){
 const state=fresh(),start=create(state,'first');
 write(state,start,T);
 start.ended=start.updated=T+2;
 if(withLater){
  const at=T+gap+1,quiz=create(state,'mix-'+'one','mix',at);
  const a=write(state,quiz,at);
  assert.equal(a.later,true);
 }
 return state;
}
const results=(...items)=>({version:1,items});
const sat=(score=610,at=T)=>({exam:'sat',date:'2026-12-23',scope:'full',seen:'unknown',timed:true,
 gap:'time',focus:'math',results:{math:{score},rw:{score:670}},at});
const plus=(a,b)=>M.merge(SCI,a,b);
test('structured answers for every science exercise are portable and paper remains unscored',()=>{
 const state=fresh();
 for(const u of B.units){
  const s=create(state,'unit-'+u.id,u.id);
  for(let i=0;i<6;i++){
   s.index=i;
   const t=T+100*i;
   if(question(s).model){
    const a=S.visit(state,s,t);a.help=t+1;a.revealed=true;
   }else write(state,s,t);
  }
 }
 for(let i=0;i<5;i++){
  const t=T+gap+1000+i*10000,s=S.create(state,'mix','mix-'+i,12,false,t,()=>.5);
  for(let k=0;k<12;k++){s.index=k;write(state,s,t+5*k);}
 }
 assert.equal(S.history(state).seen.size,50);
 const byId=x=>Object.fromEntries(x.sessions.map(s=>[s.id,s]));
 assert.deepEqual(byId(M.validate(SCI,M.project(state))),byId(state));
 const once=plus(null,state);
 assert.deepEqual(plus(once,state),once);
 assert.deepEqual(plus(once,null),once);
 assert.equal(once.sessions.length,10);
 assert.deepEqual(M.conflicts(once,state),[]);
});
test('projection never sends pasted text, even when it occurs in a revealed draft',()=>{
 for(const [unit,i,safe] of [['motion',0,'−0,5 m/'],['moles',0,'0,'],['organic',2,'CH₃–CH₂'],['redox',3,'2, 1,'],['organic',1,'4']]){
  const state=fresh(),s=create(state,'partial',unit);s.index=i;
  const a=S.visit(state,s,T);
  a.draft=safe;
  assert.equal(row(M.project(state).sessions[0]).draft,safe);
  a.draft='private pasted text';
  assert.throws(()=>M.validate(SCI,state));
  const outgoing=M.project(state);
  assert.equal(row(outgoing.sessions[0]).draft,'');
  assert.equal(a.draft,'private pasted text');
  assert.deepEqual(M.local(plus(null,outgoing),state),state);
  assert.deepEqual(M.conflicts(outgoing,state),[]);
  a.revealed=true;a.help=T+2;
  assert.ok(!JSON.stringify(M.project(state)).includes(a.draft));
 }
});
test('forged fields, grades, session types, times and missing identifiers fail closed',()=>{
 const good=studied();
 for(const fn of [
  a=>a.sessions[0].note='x',
  a=>row(a.sessions[0]).correct=false,
  a=>row(a.sessions[0]).at=T-1,
  a=>a.sessions[0].defer=true,
  a=>a.sessions[0].ids[0]='foreign-item',
  a=>row(a.sessions[0]).seen=T-2,
  a=>row(a.sessions[0]).help=T-2,
  a=>a.sessions.push(a.sessions[0]),
  a=>row(a.sessions[0]).draft='0.5 private'
 ]){
  const state=structuredClone(good);fn(state);
  assert.throws(()=>plus(good,state));
 }
 assert.throws(()=>M.merge('unexpected',null,null));
});
test('the first canonical answer is immutable while a different branch can add another answer',()=>{
 const old=studied(false),branch=fresh(),s=create(branch,'first');
 const a=write(branch,s,T,'10');assert.equal(a.correct,false);
 s.index=1;write(branch,s,T+10);
 const before=structuredClone(old),incoming=structuredClone(branch),next=plus(old,branch);
 assert.deepEqual(next.sessions[0].work[s.ids[0]],old.sessions[0].work[s.ids[0]]);
 assert.equal(next.sessions[0].index,1);
 assert.equal(next.sessions[0].ended,0);
 assert.equal(row(next.sessions[0]).correct,true);
 assert.deepEqual(M.conflicts(next,branch),['first']);
 assert.deepEqual(old,before);
 assert.deepEqual(branch,incoming);
 const collision=structuredClone(branch);collision.sessions[0].created=T-1;
 assert.deepEqual(plus(old,collision),old);
 assert.deepEqual(M.conflicts(old,collision),['first']);
});
test('later navigation resumes skipped work while an older open cannot undo completion or a paper reveal',()=>{
 const state=fresh(),s=create(state,'skip'),first=S.visit(state,s,T);
 first.draft='0,';
 const earlier=structuredClone(state);
 s.index=5;
 const paper=S.visit(state,s,T+10);paper.help=T+11;paper.revealed=true;
 s.ended=s.updated=T+20;
 const ended=plus(state,earlier);
 assert.equal(ended.sessions[0].ended,T+20);
 const goBack=structuredClone(ended),open=goBack.sessions[0];
 open.ended=0;open.index=0;S.visit(goBack,open,T+31).draft='0,5';
 const resumed=plus(ended,goBack);
 assert.equal(resumed.sessions[0].ended,0);
 assert.equal(row(resumed.sessions[0]).draft,'0,5');
 assert.equal(resumed.sessions[0].work[s.ids[5]].revealed,true);
 assert.deepEqual(M.conflicts(resumed,earlier),['skip']);
});
test('pre-answer help removes delayed status but genuinely later help only refreshes exposure',()=>{
 const old=studied(),at=row(old.sessions[1]).at;
 for(const [when,eligible] of [[at-1,false],[at,false],[at+2,true]]){
  const other=structuredClone(old),s=other.sessions[1],a=row(s);
  delete a.at;delete a.correct;delete a.later;
  a.help=s.updated=when;a.revealed=true;
  const result=plus(old,other),b=row(result.sessions[1]);
  assert.equal(b.at,at);assert.equal(b.correct,true);assert.equal(b.later,eligible);
  assert.equal(b.help,eligible?undefined:when);
  assert.equal(b.review,eligible?when:undefined);
  assert.deepEqual(plus(result,other),result);
  assert.deepEqual(M.conflicts(result,other),[s.id]);
 }
});
test('later incoming mixed result cannot establish an unseen probe if another device already opened the same item',()=>{
 const state=studied(),other=studied(false),s=create(other,'old-draft','mix',T+1000);
 S.visit(other,s,T+1000).draft='3';
 assert.equal(s.ids[0],state.sessions[1].ids[0]);
 for(const merged of [plus(other,state),plus(state,other)]){
  const a=row(merged.sessions.find(x=>x.id==='mix-one'));
  assert.ok(a.repeat);assert.equal(a.later,false);
  assert.deepEqual(plus(merged,state),merged);
 }
 const noHistory={version:1,sessions:[state.sessions[1]]};
 assert.equal(row(plus(null,noHistory).sessions[0]).later,false);
});
test('an exposure before or during a question can block 72-hour credit, a later review cannot',()=>{
 const old=studied(),at=row(old.sessions[1]).at;
 for(const offset of [-500,-1,0,500]){
  const other=studied(false);row(other.sessions[0]).review=at+offset;
  const changed=plus(old,other);
  assert.equal(row(changed.sessions[1]).later,offset>0);
 }
 const duplicate=structuredClone(old);duplicate.sessions[1].id='simultaneous';
 const both=plus(old,duplicate).sessions.filter(s=>s.unit==='mix');
 assert.ok(both.every(s=>row(s).repeat&&!row(s).later));
});
test('practice merge preserves multiplicity, dated scope and partial results, idempotent on reconnect',()=>{
 const a=sat(),b=sat(630),c=sat(650,T+10);
 const part={...a,exam:'science',focus:'physics',scope:'subject',results:{physics:{right:12,blank:null,total:22}}};
 const left=results(a,a,b,part),right=results(a,b,b,c);
 const out=M.merge(EXAM,left,right);
 assert.equal(out.items.length,6);
 assert.deepEqual(out.items[0],c);
 assert.equal(out.items.filter(x=>x.results.math?.score===610).length,2);
 assert.deepEqual(out.items.find(x=>x.exam==='science'),part);
 assert.deepEqual(M.merge(EXAM,right,left),out);
 assert.deepEqual(M.merge(EXAM,out,left),out);
 assert.deepEqual(M.merge(EXAM,out,right),out);
});
test('practice log accepts only bounded aggregate fields and established choices',()=>{
 assert.deepEqual(M.validate(EXAM,results(sat())),results(sat()));
 for(const row of [{...sat(),raw:'draft'},{...sat(),gap:'unknown'},sat(990),{...sat(),date:'2026-12-30'},
  {...sat(),results:{math:{score:610,extra:'x'},rw:{score:670}}}]){
  assert.throws(()=>M.merge(EXAM,null,results(row)));
 }
});
test('out-of-order visits converge byte for byte without reviving an obsolete draft',()=>{
 const state=fresh(),s=create(state,'later');
 s.index=4;S.visit(state,s,T+10).draft='0,';
 const obsolete=structuredClone(state);
 s.index=0;write(state,s,T+40);
 s.index=4;write(state,s,T+60);
 s.ended=s.updated=T+70;
 const revision=plus(null,state);
 assert.equal(JSON.stringify(plus(revision,state)),JSON.stringify(revision));
 assert.equal(JSON.stringify(plus(revision,obsolete)),JSON.stringify(revision));
 assert.equal(JSON.stringify(plus(obsolete,state)),JSON.stringify(revision));
 assert.equal(JSON.stringify(plus(revision,revision)),JSON.stringify(revision));
 assert.equal(row(revision.sessions[0]).correct,true);
 assert.equal(revision.sessions[0].ended,T+70);
});
test('a later review on one device cannot hide an earlier review just before an answer on another',()=>{
 const state=studied(),other=studied(false),time=row(state.sessions[1]).at;
 row(state.sessions[0]).review=time+50;
 row(other.sessions[0]).review=time-3;
 for(const combined of [plus(state,other),plus(other,state)]){
  assert.equal(row(combined.sessions[0]).review,time+50);
  assert.equal(row(combined.sessions[1]).later,false);
  assert.equal(JSON.stringify(plus(combined,state)),JSON.stringify(combined));
  assert.equal(JSON.stringify(plus(state,combined)),JSON.stringify(combined));
 }
});
