const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/medical-plan.js'),N=require('../src/medical-next.js');
const O=require('../src/official-practice.js'),S=require('../src/sat-official-model.js');
const B=require('../src/video-content.js'),V=require('../src/video-engine.js');
const Q=require('../src/quant-engine.js'),C=require('../src/chemistry-content.js'),T=require('../src/quant-content.js');
const DAY=M.DAY,jan=Date.parse('2027-01-04T11:00:00Z'),start=Date.parse('2027-01-03T22:00:00Z');
const plan=(modules={},now=jan,prefs={})=>M.build(modules,now,{bank:B,officialModel:S,prefs});
const sat=(at,id='sat-inferences')=>{
 const s=V.fresh(),a=V.start(s,B,at-20,id);
 a.selected=0;a.confidence='unsure';assert.ok(V.submit(s,B,at));return a;
};
const mod={sat:V.MODULE_ID,chemistry:C.key,biology:'hendrik-imat-bio-v1',physics:T.subjects.physics.key};
test('Tallinn dates switch light holiday, SAT, spring, school, Tartu science and Italy without predicting a test date',()=>{
 assert.equal(plan({},start-1).primary.subject,'chemistry');
 assert.equal(plan({},start).primary.subject,'sat');
 for(const [date,id] of [['2027-03-06','winter'],['2027-03-07','spring'],['2027-04-17','spring'],['2027-04-18','school'],['2027-05-20','science'],['2027-07-15','italy']]){
  const n=Date.parse(date+'T09:00:00Z'),result=plan({},n);
  assert.equal(result.phase.id,id);
  assert.notEqual(result.primary.subject,'ielts');
  assert.ok(result.phase.weights.biology&&result.phase.weights.chemistry&&result.phase.weights.physics);
  assert.equal(result.focus,null);
 }
});
test('a winter visit rotates from a real SAT submission to saved chemistry and leaves the original unchanged',()=>{
 const state=Q.fresh(),a=Q.start(state,C,jan-DAY,'moles_stoichiometry');
 Q.help(state,jan-DAY+10);
 const m={[V.MODULE_ID]:{sessions:[sat(jan-10)]},[C.key]:state};
 const before=structuredClone(m),p=plan(m);
 assert.equal(p.primary.sessionId,a.id);
 assert.equal(p.primary.kind,'resume');
 assert.match(p.primary.href,/subject=chemistry.*concept=moles_stoichiometry/);
 assert.deepEqual(m,before);
 const store={getItem:k=>JSON.stringify(m[k]??null)};
 const next=N.choose(store,V.MODULE_ID,m[V.MODULE_ID],'et',jan,{QuantContent:T,MedicalPlan:M,QuantEngine:Q,ChemistryContent:C,VIDEO_CONTENT:B,SatOfficial:S});
 assert.equal(next.href,p.primary.href);
});
test('trials, unknown participants, duplicate sessions, wrong index, opens, future and expired results have no effect',()=>{
 const s=sat(jan-10);
 for(const change of [{participant:'guest'},{participant:'unknown'},{paper:true},{id:'trial-synthetic'},{questionIndex:999},{stage:'question',answeredAt:0,completedAt:0},{completedAt:jan+100,answeredAt:jan+100}]){
  assert.equal(plan({[V.MODULE_ID]:{sessions:[{...s,...change}]}}).primary.subject,'sat');
 }
 assert.equal(plan({[V.MODULE_ID]:{sessions:[s,s]}}).primary.subject,'sat');
 assert.equal(plan({[V.MODULE_ID]:{sessions:[sat(jan-14*DAY)]}}).primary.subject,'sat');
});
test('weighted subject-days, no success gate, no inflation by repeating the same day',()=>{
 const m={},sequence=[];
 for(let i=0;i<14;i++){
  const now=jan+i*DAY,subject=plan(m,now).primary.subject;
  sequence.push(subject);
  const a=subject==='sat'?sat(now):{id:'sample-'+i,completedAt:now,correct:false,checkCorrect:false};
  (m[mod[subject]]??={sessions:[]}).sessions.push(a);
 }
 for(const s of Object.keys(mod))assert.ok(sequence.includes(s),s);
 assert.ok(sequence.filter(s=>s==='sat').length>sequence.filter(s=>s==='physics').length);
 assert.ok(!sequence.includes('ielts'));
 const p=plan(m,jan+14*DAY);
 const attempts=m[V.MODULE_ID].sessions;
 for(let i=0;i<18;i++)attempts.push({...attempts.at(-1),id:'copy-'+i});
 assert.deepEqual(plan(m,jan+14*DAY).primary,p.primary);
});
test('valid review steers an outstanding local check, skips invalid and unsupported topics and preserves the later check',()=>{
 const prefs=S.saveReview({},['sat-inferences','sat-mean-median'],jan-2*DAY);
 assert.equal(plan({},jan,prefs).primary.href,'./sat.html?topic=sat-inferences');
 const answered=sat(jan-DAY);
 const m={[V.MODULE_ID]:{sessions:[answered]}};
 assert.equal(plan(m,jan,{...prefs,deferred:{chemistry:jan+DAY,biology:jan+DAY,physics:jan+DAY}}).primary.href,'./sat.html?topic=sat-mean-median');
 for(const p of [S.saveReview({},['sat-advanced-math'],jan),{satReview:{topicIds:['unsafe?']}},S.saveReview({},['sat-area-volume'],jan+1)]){
  assert.equal(plan({},jan,p).primary.href,'./sat.html');
 }
});
test('four-week preference is reversible and does not fabricate a SAT mark or completion',()=>{
 const prefs={scienceChoiceAt:jan},before=structuredClone(prefs);
 assert.equal(plan({},jan,prefs).primary.subject,'chemistry');
 assert.equal(plan({},jan+28*DAY,prefs).primary.subject,'sat');
 assert.equal(plan({},jan,{scienceChoiceAt:jan+1}).primary.subject,'sat');
 assert.equal(S.stage(prefs,jan),'test');
 assert.deepEqual(prefs,before);
});
test('Bluebook has no prior practice requirement, is optional and gives way to a Tartu sample',()=>{
 const invite=(now,prefs={})=>O.suggest({},now,{model:M,bank:B,prefs,officialModel:S});
 assert.equal(invite(start-1).id,'sat');
 assert.equal(invite(jan).stage,'test');
 assert.equal(invite(jan,S.markTestDone({},jan)).stage,'review');
 assert.equal(invite(jan,S.snooze({},jan)),null);
 assert.equal(invite(jan,{deferred:{sat:jan+3}}),null);
 assert.equal(invite(jan,S.saveReview({},['sat-linear-model'],jan)).id,'academic');
 assert.equal(invite(Date.parse('2027-03-08')).id,'academic');
 assert.equal(invite(Date.parse('2027-05-22')),null);
});
test('the exam overview does not keep a stale SAT first step through the summer',()=>{
 const E=require('../src/exam-plan.js'),C=require('../src/exam-plan-content.js');
 for(const [date,expected] of [['2027-01-20','Alusta ühest SAT-i'],['2027-03-07','eesti keelele'],['2027-04-21','Alusta matemaatikast'],['2027-06-11','Vahelda füüsikat'],['2027-08-03','IMAT-i bioloogiat']]){
  assert.ok(E.render(C,O.resources,date).includes(expected));
 }
});
