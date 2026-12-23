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
const mod={sat:V.MODULE_ID,chemistry:C.key,biology:'hendrik-imat-bio-v1',physics:T.subjects.physics.key,reasoning:'hendrik-bio-basics-v1'};
test('Tallinn dates switch light holiday, SAT, spring, school, Tartu science and Italy without predicting a test date',()=>{
 assert.equal(plan({},start-1).primary.subject,'chemistry');
 assert.equal(plan({},start).primary.subject,'chemistry');
 assert.deepEqual(plan({},start).phase.weights,{chemistry:30,physics:20,biology:20,satMath:15,satReading:10,reasoning:5});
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
const satOnly={deferred:{chemistry:jan+DAY,biology:jan+DAY,physics:jan+DAY,reasoning:jan+DAY}};
test('trials, unknown participants, duplicate sessions, wrong index, opens, future and expired results have no effect',()=>{
 const s=sat(jan-10,'sat-linear-model');
 const pick=sessions=>plan({[V.MODULE_ID]:{sessions}},jan,satOnly).primary.section;
 for(const change of [{participant:'guest'},{participant:'unknown'},{paper:true},{id:'trial-synthetic'},{questionIndex:999},{stage:'question',answeredAt:0,completedAt:0},{completedAt:jan+100,answeredAt:jan+100}]){
  assert.equal(pick([{...s,...change}]),'maths');
 }
 assert.equal(pick([s,s]),'maths');
 assert.equal(pick([sat(jan-14*DAY,'sat-linear-model')]),'maths');
 assert.equal(pick([s]),'english');
});
test('twenty one-step days balance six routes, and repeated answers that day do not claim extra days',()=>{
 const m={},counts={};
 for(let i=0;i<20;i++){
  const now=jan+i*DAY,r=plan(m,now).primary,route=r.route||r.subject;
  counts[route]=(counts[route]||0)+1;
  if(r.subject==='sat')assert.equal(r.href,'./sat.html?section='+r.section);
  if(r.subject==='reasoning')assert.equal(r.href,'./basics.html#reading');
  const a=r.subject==='sat'?sat(now,r.section==='maths'?'sat-linear-model':'sat-inferences'):
   {id:'sample-'+i,completedAt:now,correct:false,checkCorrect:false,concept:r.subject==='reasoning'?'reading_evidence':'x'};
  (m[mod[r.subject]]??={sessions:[]}).sessions.push(a);
 }
 assert.deepEqual(counts,{chemistry:6,physics:4,biology:4,satMath:3,satReading:2,reasoning:1});
 const p=plan(m,jan+20*DAY),attempts=m[V.MODULE_ID].sessions;
 for(let i=0;i<18;i++)attempts.push({...attempts.at(-1),id:'copy-'+i});
 assert.deepEqual(plan(m,jan+20*DAY).primary,p.primary);
});
test('winter SAT routes select a real section and let the existing coach use Bluebook preferences within that section',()=>{
 const coach=require('../src/sat-practice-model.js');
 const prefs={...satOnly,...S.saveReview({},['sat-inferences','sat-mean-median'],jan-2*DAY)};
 const p=plan({},jan,prefs).primary,s=V.fresh();
 assert.equal(p.href,'./sat.html?section=maths');
 const target=r=>coach.choose(s,B,jan,{section:r.section,preferredVideoIds:S.preferredVideoIds(prefs,jan)});
 assert.equal(target(p).videoId,'sat-mean-median');
 const a=V.start(s,B,jan-100,'sat-mean-median');a.confidence='unsure';a.selected=0;
 assert.ok(V.submit(s,B,jan-10));
 const q=plan({[V.MODULE_ID]:s},jan,prefs).primary;
 assert.equal(q.href,'./sat.html?section=english');
 assert.equal(target(q).videoId,'sat-inferences');
 const pending=V.start(s,B,jan-5,'sat-transitions');pending.selected=2;
 const before=structuredClone(s);
 assert.equal(target(q).sessionId,pending.id);
 assert.deepEqual(s,before);
});
test('spring retains the combined SAT coach and skips unsupported or invalid topic preferences',()=>{
 const march=Date.parse('2027-03-10T12:00Z'),deferred={maths:march+DAY,chemistry:march+DAY,physics:march+DAY,biology:march+DAY};
 const pick=p=>plan({},march,{...p,deferred}).primary.href;
 assert.equal(pick(S.saveReview({},['sat-inferences'],jan)),'./sat.html?topic=sat-inferences');
 for(const p of [S.saveReview({},['sat-advanced-math'],jan),{satReview:{topicIds:['unsafe?']}},S.saveReview({},['sat-area-volume'],march+1)]){
  assert.equal(pick(p),'./sat.html');
 }
});
test('the reading bridge resumes an active foundation attempt only once and keeps biology independent',()=>{
 const a={id:'synthetic',concept:'reading_evidence',stage:'question',startedAt:jan-20,selected:1};
 const m={[mod.reasoning]:{activeId:a.id,sessions:[a]}},before=structuredClone(m);
 const p=plan(m,jan,{deferred:{...satOnly.deferred,sat:jan+DAY,reasoning:0}});
 assert.equal(p.primary.subject,'reasoning');
 assert.equal(p.primary.sessionId,a.id);assert.equal(p.primary.href,'./basics.html');
 assert.deepEqual(p.resumes,[]);
 const bio=plan(m,jan,{deferred:{...satOnly.deferred,biology:0,sat:jan+DAY}});
 assert.equal(bio.primary.href,'./imat.html?guided=8');
 assert.equal(bio.resumes.length,1);assert.deepEqual(m,before);
});
test('four-week preference is reversible and does not fabricate a SAT mark or completion',()=>{
 const prefs={scienceChoiceAt:jan},before=structuredClone(prefs);
 const selected=plan({},jan,prefs).phase,regular=plan().phase;
 assert.equal(selected.scienceChoice,true);
 assert.equal(selected.weights.chemistry,35);
 assert.ok(selected.weights.satMath&&selected.weights.satReading&&selected.weights.reasoning);
 assert.equal(Object.values(selected.weights).reduce((a,b)=>a+b),100);
 assert.deepEqual(plan({},jan+28*DAY,prefs).phase,regular);
 assert.deepEqual(plan({},jan,{scienceChoiceAt:jan+1}).phase,regular);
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
 assert.equal(invite(Date.parse('2027-05-22')).id,'science');
});
test('the exam overview does not keep a stale SAT first step through the summer',()=>{
 const E=require('../src/exam-plan.js'),C=require('../src/exam-plan-content.js');
 for(const [date,expected] of [['2027-01-20','Harjuta keemiat ja füüsikat'],['2027-03-07','eesti keelele'],['2027-04-21','Alusta matemaatikast'],['2027-06-11','Vahelda füüsikat'],['2027-08-03','IMAT-i bioloogiat']]){
  assert.ok(E.render(C,O.resources,date).includes(expected));
 }
});
