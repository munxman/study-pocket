const test=require('node:test'),assert=require('node:assert/strict');
const O=require('../src/official-practice.js'),M=require('../src/medical-plan.js'),I=require('../src/ielts-engine.js'),E=require('../src/exam-plan.js');
const S=require('../src/sat-official-model.js'),V=require('../src/video-engine.js'),B=require('../src/video-content.js');
const NOW=Date.parse('2026-11-18T10:00:00Z'),DAY=86400000;
function modules(){const en=I.fresh(),a=I.start(en,{kind:'writing',taskIds:['synthetic'],title:'Synthetic'},NOW-2000);a.texts={synthetic:'My own response.'};I.submit(en,[],NOW-1000);return {[I.KEY]:en,'hendrik-chemistry-v1':{sessions:[{id:'chem-synthetic',completedAt:NOW-500,correct:false,checkCorrect:false}]}};}
test('recent self-authored IELTS work suggests one authentic sample, no accuracy threshold or history write',()=>{
 const m=modules(),before=structuredClone(m);assert.equal(O.suggest(m,NOW,{model:M}).id,'ielts');assert.deepEqual(m,before);
 for(const mutation of [a=>a.participant='guest',a=>a.completedAt=NOW+DAY,a=>a.status='empty',a=>{a.texts={};a.wordCount=0;}]){const m=modules();mutation(m[I.KEY].sessions[0]);assert.equal(O.suggest(m,NOW,{model:M}),null);}
});

function satModules(){
 const state=V.fresh();
 for(const [i,id] of ['sat-linear-equation','sat-inferences','sat-linear-model','sat-transitions'].entries()){
  const at=NOW-[3,3,2,1][i]*DAY+i*1000,a=V.start(state,B,at-10,id);
  a.selected=(V.question(B,a).answer+1)%4;a.confidence='unsure';V.expose(state,'gist',at-5);V.submit(state,B,at);
 }
 return {...modules(),[V.MODULE_ID]:state};
}
test('temporary IELTS focus changes only the optional invitation and honours prior dismissal',()=>{
 const focus={subject:'ielts'},m=satModules(),before=structuredClone(m),options={model:M,bank:B,officialModel:S,focus};
 assert.equal(O.suggest(m,NOW,options).id,'ielts');
 assert.equal(O.suggest({},NOW,options).id,'ielts','an official sample is not locked behind completion counts');
 for(const prefs of [{official:{ielts:{doneAt:NOW-1}}},{official:{ielts:{until:NOW+DAY}}},{officialUntil:NOW+DAY}])assert.equal(O.suggest(m,NOW,{...options,prefs}),null);
 assert.equal(O.satSuggestion(m,NOW,options).id,'sat','SAT remains available on its own page');
 assert.deepEqual(m,before);assert.equal(O.resources.length,5);
});
test('SAT invitation is not starved by eligible IELTS external practice and never changes the medical primary',()=>{
 const m=satModules(),before=structuredClone(m),primary=M.build(m,NOW,{bank:B}).primary;
 const r=O.suggest(m,NOW,{model:M,bank:B,officialModel:S});
 assert.equal(r.id,'sat');assert.equal(r.stage,'test');assert.equal(r.href,'./sat-official.html');assert.equal(r.local,true);
 assert.deepEqual(m,before);assert.deepEqual(M.build(m,NOW,{bank:B}).primary,primary);
 assert.equal(O.suggest({},NOW,{model:M,bank:B,officialModel:S}),null);
});
test('legacy already-done and new review preferences lead onward without scores or canonical completion',()=>{
 for(const prefs of [{satDoneAt:NOW-1000},{official:{sat:{doneAt:NOW-1000}}}]){
  const before=structuredClone(prefs),r=O.satSuggestion({},NOW,{model:M,bank:B,prefs,officialModel:S});
  assert.equal(r.stage,'review');assert.equal(r.href,'./sat-official.html');assert.deepEqual(prefs,before);
 }
 const prefs=S.saveReview({},['sat-linear-equation','sat-advanced-math'],NOW-10);
 assert.equal(O.satSuggestion({},NOW,{model:M,bank:B,prefs,officialModel:S}).stage,'targets');
 assert.deepEqual(S.preferredVideoIds(prefs,NOW),['sat-linear-equation']);
 assert.equal(M.build({},NOW,{bank:B,prefs}).primary.subject,'ielts');
});
test('SAT snooze suppresses only optional cards while resources and all study routes remain open',()=>{
 const prefs=S.snooze(S.markTestDone({},NOW-10),NOW);
 assert.equal(O.satSuggestion({},NOW,{model:M,bank:B,prefs,officialModel:S}),null);
 assert.equal(O.suggest(satModules(),NOW,{model:M,bank:B,prefs,officialModel:S}),null);
 assert.equal(O.satSuggestion({},NOW+8*DAY,{model:M,bank:B,prefs,officialModel:S}).stage,'review');
 assert.ok(M.build({},NOW,{bank:B,prefs}).primary.href);
 assert.match(E.renderOfficial(O.resources),/sat-official\.html/);
});
test('local preferences rotate to UT only after current English and chemistry participation; recent Later does not pile up another invitation',()=>{
 const m=modules(),before=structuredClone(m),prefs={official:{ielts:{doneAt:NOW-100}},officialUntil:NOW+DAY};
 assert.equal(O.suggest(m,NOW,{model:M,prefs}),null);
 prefs.officialUntil=NOW-1;assert.equal(O.suggest(m,NOW,{model:M,prefs}).id,'academic');
 delete m['hendrik-chemistry-v1'];assert.equal(O.suggest(m,NOW,{model:M,prefs}),null);
 assert.equal(before[I.KEY].sessions[0].completedAt,m[I.KEY].sessions[0].completedAt);
});
test('all official routes stay available without eligibility and answers remain behind a deliberate review disclosure',()=>{
 assert.equal(O.suggest({},NOW,{model:M}),null);
 const html=E.renderOfficial(O.resources);
 for(const r of O.resources)assert.ok(html.includes(r.href));
 assert.match(html,/Pärast lahendamist: vastused/);assert.match(html,/ei salvesta tulemust/);
 assert.doesNotMatch(html,/disabled|onclick|autoplay/);
});
test('winter rotates a single external option by Tallinn day, respecting choice and protected papers',()=>{
 const show=(date,prefs={})=>O.suggest({},Date.parse(date),{model:M,bank:B,prefs,officialModel:S});
 for(const [date,id] of [['2027-01-10T21:59Z','sat'],['2027-01-10T22:00Z','science'],['2027-01-18','imat'],['2027-01-25','academic'],['2027-02-01','sat'],['2027-03-08','academic'],['2027-05-22','science'],['2027-07-15','imat']]){
  assert.equal(show(date).id,id);
  if(id!=='sat'){
   assert.equal(show(date,{official:{[id]:{doneAt:NOW}}}),null);
   assert.equal(show(date,{official:{[id]:{until:Date.parse(date)+1}}}),null);
  }
  assert.equal(show(date,{officialUntil:Date.parse(date)+1}),null);
 }
 const review=S.markTestDone({},Date.parse('2027-01-17'));
 assert.equal(show('2027-01-18',review).id,'imat','a SAT review cannot preempt a whole winter rotation');
 assert.equal(show('2027-02-01',review).stage,'review');
 const html=E.renderOfficial(O.resources);
 assert.match(html,/õiged vastused alati samal kohal/);
 assert.match(html,/segatud/);
 for(const id of ['sat','imat','science','academic'])assert.ok(html.includes('practice-log.html?exam='+id));
 assert.ok(!html.includes('exam=ielts'));
});
test('a scarce sample is first offered as an intact attempt, never as an opening exercise or an admission estimate',()=>{
 for(const id of ['science','academic','imat']){
  const r=O.resources.find(r=>r.id===id);
  const html=E.renderOfficial([r]);
  assert.match(r.reason,/ajaga|Võta aega/);assert.match(r.note+r.reason,/tuttav|Tuttav/);
  assert.doesNotMatch(r.title+r.reason+r.note,/üht ametlikku|üks arvutus|ühest tabeli|ühest ülesandest/i);
  assert.match(html,/Jätan proovi hilisemaks/);
  assert.doesNotMatch(html,/href="#"|disabled/);
  assert.ok(html.indexOf(r.reason)<html.indexOf(r.href));
  if(id==='academic')assert.ok(html.indexOf(r.answersHref)>html.indexOf('Pärast lahendamist'));
  if(id==='imat')assert.match(r.reason,/2025.*Õpitaskus/);
 }
});
