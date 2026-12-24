'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../src/science-model.js'),B=require('../src/science-content.js');
const M=require('../src/paired-work-model.js'),Plan=require('../src/medical-plan.js');
const t=Date.parse('2027-01-05T13:00:00Z'),d=86400000;
function study(state,u,i,raw,help=false){
 const s=S.create(state,u,u,3,false,t);
 s.index=i;const a=S.visit(state,s,t+1);
 if(help)a.help=t+2;
 a.draft=raw;
 if(raw)assert.ok(S.submit(state,s,t+3));
 return s;
}
test('A submitted returning-device answer informs the subject rotation. A draft, open, hint or practice-log entry alone does not.',()=>{
 const science={version:1,sessions:[]};
 const pick=()=>Plan.build({},t+20,{scienceActivity:S.activity(M.merge(M.keys[0],null,M.project(science)),t+20)}).primary.subject;
 assert.equal(pick(),'chemistry');
 const a=study(science,'moles',0,'',true);
 assert.equal(pick(),'chemistry');
 a.work[a.ids[0]].draft='0,5';
 assert.equal(pick(),'chemistry');
 S.submit(science,a,t+10);
 assert.notEqual(pick(),'chemistry');
 const entries=S.activity(science,t+60);
 assert.deepEqual(entries,[{subject:'chemistry',topic:'moles',at:t+10,correct:true,assisted:true,later:false}]);
 assert.equal(Plan.build({},t+20,{scienceActivity:Array(99).fill(entries[0])}).primary.subject,pick());
 assert.deepEqual(S.activity(science,t+5),[]);
});
test('A due topic with a miss or help takes priority for a different unlabelled problem after three days',()=>{
 for(const useHint of [false,true]){
  const state={version:1,sessions:[]};
  for(const u of B.units){
   const q=u.steps[0];
   study(state,u.id,0,String(u.id==='forces'&&!useHint?0:q.value),u.id==='forces'&&useHint);
  }
  const restored=M.merge(M.keys[0],null,state);
  const probe=S.create(restored,'mix','mix',3,true,t+3*d+10,()=>0.5);
  assert.match(probe.ids[0],/^forces-v1-mix/);
  assert.equal(new Set(probe.ids.map(id=>B.questions[id].unitId)).size,3);
  assert.ok(probe.ids.every(id=>!S.history(restored).seen.has(id)));
 }
});
