const test=require('node:test'),assert=require('node:assert/strict');
const N=require('../src/medical-next.js'),M=require('../src/medical-plan.js'),Q=require('../src/quant-engine.js'),C=require('../src/chemistry-content.js'),I=require('../src/ielts-engine.js');
const NOW=Date.parse('2026-11-18T10:00:00Z'),DAY=86400000;
const deps={MedicalPlan:M,QuantEngine:Q,ChemistryContent:C};
const R=require('../src/ielts-improvement-model.js');
const english=()=>{const s=I.fresh(),a=I.start(s,{kind:'writing',taskIds:['synthetic'],title:'Synthetic'},NOW-1000);a.texts={synthetic:'My own answer.'};I.submit(s,[],NOW-500);return s;};
const store=(modules,prefs={})=>({getItem:k=>JSON.stringify(k==='opitasku-medical-guidance-v1'?prefs:modules[k]??null),setItem(){throw Error('No write allowed');}});
test('finished IELTS links straight to chemistry, then chemistry links to biology without creating sessions',()=>{
 const en=english(),modules={[I.KEY]:en},s=store(modules),before=structuredClone(modules);
 const next=N.choose(s,I.KEY,en,'en',NOW,deps);assert.match(next.href,/subject=chemistry.*next=1/);assert.equal(next.label,'Next: one chemistry skill');
 const chem=Q.fresh(),a=Q.start(chem,C,NOW-400);let q=Q.topic(C,a).questions[a.questionIndex];a.selected=q.answer;a.confidence='sure';Q.submit(chem,C,NOW-300);Q.beginCheck(chem);q=Q.topic(C,a).questions[a.checkIndex];a.checkSelected=q.answer;Q.check(chem,C,NOW-100);
 const frozen=structuredClone(chem),bio=N.choose(s,C.key,chem,'et',NOW,deps);assert.match(bio.href,/imat\.html\?guided=8/);assert.deepEqual(chem,frozen);assert.deepEqual(modules,before);
});
test('direct continuation respects the same local subject preference as home',()=>{
 const modules={[I.KEY]:english()},s=store(modules),localStorage=store({}, {deferred:{chemistry:NOW+DAY}});
 assert.match(N.choose(s,I.KEY,modules[I.KEY],'en',NOW,{...deps,localStorage}).href,/imat\.html/);
});
test('unreadable newer history falls back to home without writing or deleting work',()=>{
 for(const value of ['broken','{"version":2,"sessions":{}}']){
 const s={getItem:()=>value,setItem(){throw Error('No write');}};
 assert.equal(N.choose(s,I.KEY,english(),'en',NOW,deps).href,'./index.html');
 }
});

test('a biology result names the existing IELTS skill and the next submitted response resumes saved chemistry',()=>{
 const en=I.fresh();
 for(const [i,kind] of ['writing','speaking'].entries()){
  const a=I.start(en,{kind,taskIds:['synthetic-'+kind],title:'Synthetic '+kind},NOW-5*DAY+i*1000);
  a.texts[a.taskIds[0]]='My own synthetic response.';I.submit(en,[],NOW-5*DAY+i*1000+100);
 }
 const opened=I.start(en,{kind:'writing',taskIds:['synthetic-opened'],title:'Synthetic saved writing'},NOW-DAY);
 I.pause(en,NOW-DAY+100);
 const chem=Q.fresh(),a=Q.startSkill(chem,C,NOW-3*DAY,'atomic_structure_ions','anion_and_neutrons');
 const q=Q.topic(C,a).questions[a.questionIndex];a.selected=(q.answer+1)%q.options.length;a.confidence='sure';Q.submit(chem,C,NOW-3*DAY+100);Q.beginCheck(chem);
 const modules={[I.KEY]:en,[C.key]:chem},storage=store(modules),before=structuredClone(modules);
 const next=N.choose(storage,'hendrik-imat-bio-v1',{version:1,sessions:[]},'et',NOW,deps);
 assert.match(next.href,/ielts\.html\?guided=1&skill=writing/);
 assert.equal(next.label,'Edasi: lühike IELTS Writing');assert.deepEqual(modules,before);
 // The IELTS entry already reuses opened-only matching untimed drafts. Here
 // submit that exact saved draft and pass its new state ahead of stale storage.
 const response=structuredClone(en);I.resume(response,opened.id,NOW);
 response.sessions.find(x=>x.id===opened.id).texts[opened.taskIds[0]]='One small own response without a feedback gate.';
 I.submit(response,[],NOW+100);
 const after=N.choose(storage,I.KEY,response,'en',NOW+200,deps);
 assert.match(after.href,/subject=chemistry&from=plan&concept=atomic_structure_ions/);
 assert.equal(after.label,'Continue your saved chemistry step');
 const resume=Q.start(chem,C,NOW+300,'atomic_structure_ions');
 assert.equal(resume.id,a.id);assert.equal(resume.stage,'check');
 assert.deepEqual(modules,before,'navigation does not edit earlier answers or start an extra task');
 // A wrong chemistry check still completes the block and permits biology.
 const check=Q.topic(C,resume).questions[resume.checkIndex];resume.checkSelected=(check.answer+1)%check.options.length;
 Q.check(chem,C,NOW+400);
 const following=N.choose(store({...modules,[I.KEY]:response}),C.key,chem,'et',NOW+500,deps);
 assert.match(following.href,/imat\.html/);
 assert.equal(resume.checkCorrect,false);assert.equal(resume.stage,'done');
});

test('continuation uses a real local revision draft, then releases chemistry with original history untouched',()=>{
 const en=english(),a=en.sessions[0];a.startedAt-=DAY;a.completedAt-=DAY;a.updatedAt-=DAY;
 const local=new Map(),localStorage={getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)};
 const saved=R.save(localStorage,a,{text:'A specific reason makes this claim clearer.'},NOW-1000);
 assert.equal(saved.ok,true);
 const modules={[I.KEY]:en},before=structuredClone(modules),storage=store(modules),d={...deps,IELTSImprovementModel:R,localStorage};
 let next=N.choose(storage,'hendrik-imat-bio-v1',{version:1,sessions:[]},'en',NOW,d);
 assert.match(next.href,/session=.*&review=1#improve/);assert.match(next.label,/Feedback and one IELTS improvement/);
 const done=R.save(localStorage,a,{text:'A specific reason makes this claim clearer.'},NOW,{expectedUpdatedAt:saved.entry.updatedAt,complete:true});assert.equal(done.ok,true);
 next=N.choose(storage,I.KEY,en,'en',NOW,d);assert.match(next.href,/subject=chemistry/);
 assert.deepEqual(modules,before);
});
