'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const B=require('../src/quant-content.js'),chemistry=require('../src/chemistry-content.js');
const E=require('../src/quant-engine.js'),F=require('../src/quant-feedback.js');
const subjects={...B.subjects,chemistry};

test('Each original distractor has its own feedback and each skill has an alternative with a solution',()=>{
 let checked=0;
 const prompts=new Map(), answers=new Set();
 for(const b of Object.values(subjects))for(const t of b.topics)t.questions.forEach((q,i)=>{
  const reasons=new Set();
  for(const choice of [q.answer,null,undefined,-1,4,0.5,'1'])assert.equal(F.why(t,i,choice),'');
  q.options.forEach((option,j)=>{
   if(j===q.answer)return;
   const why=F.why(t,i,j);
   assert.ok(why.trim().length>20,[t.id,i,option].join(' '));
   assert.ok(!reasons.has(why),why);
   reasons.add(why); checked++;
  });
  const prompt=F.bridge(t,i),solution=F.solution(t,i);
  assert.ok(prompt.length>20&&solution.length>14,q.skill);
  assert.equal(prompts.get(q.skill)||prompt,prompt);
  prompts.set(q.skill,prompt);answers.add(solution);
 });
 assert.equal(checked,702);
 assert.equal(prompts.size,78);
 assert.equal(answers.size,78);
});

test('Reasons address the physics, chemistry and maths implications of the option actually chosen',()=>{
 function reason(subject,id,choice){
  const t=subjects[subject].topics.find(t=>t.id===id);
  const i=t.questions.findIndex(q=>q.options.includes(choice)&&q.options[q.answer]!==choice);
  assert.ok(i>=0,choice);
  return F.why(t,i,t.questions[i].options.indexOf(choice));
 }
 assert.match(reason('chemistry','atomic_structure_ions','10 protons, 13 neutrons, 11 electrons'),/10 prootoniga tuum/);
 assert.match(reason('chemistry','moles_stoichiometry','1620 mol'),/korrutamine/);
 assert.match(reason('chemistry','moles_stoichiometry','6.4 g'),/kahele Mg/);
 assert.match(reason('physics','energy_power','20 W'),/korrut/i);
 assert.match(reason('physics','energy_power','0,2 W'),/sekundid/);
 assert.match(reason('physics','atomic_photons','3,0492 × 10⁻⁵² Hz'),/korrutisele/);
 assert.match(reason('maths','formulas_units','m = rho / V'),/mõlemad pooled/);
});

function page(state){
 const main={focus(){},addEventListener(){}};
 const saved=JSON.stringify(state);
 const ctx={QuantContent:B,ChemistryContent:chemistry,QuantEngine:E,URLSearchParams,location:{search:'?subject=chemistry'},document:{getElementById:()=>main},
  StudySync:{storage:{getItem:key=>key===chemistry.key?saved:null,setItem:()=>assert.fail('Showing feedback must not write progress')},subscribe(){}}};
 ctx.window=ctx;vm.createContext(ctx);
 for(const script of ['quant-feedback','quant'])vm.runInContext(fs.readFileSync('src/'+script+'.js','utf8'),ctx);
 return main.innerHTML;
}
test('Both attempts show only the selected canonical reason, with an optional alternative after two misses and unrestricted continuation',()=>{
 const s=E.fresh(),now=Date.now(),a=E.startSkill(s,chemistry,now,'moles_stoichiometry','mass_ratio_transfer');
 const t=E.topic(chemistry,a),q=t.questions[a.questionIndex];
 const before=page(s);
 assert.doesNotMatch(before,/quant-why|quant-alternative/);
 a.selected=(q.answer+1)%4;a.confidence='sure';
 assert.ok(E.submit(s,chemistry,now+1));
 const lesson=page(s);
 assert.ok(lesson.includes(F.why(t,a.questionIndex,a.selected)));
 assert.ok(lesson.indexOf('quant-why')<lesson.indexOf('quant-worked'));
 assert.doesNotMatch(lesson,/quant-alternative/);
 E.beginCheck(s);
 const check=t.questions[a.checkIndex];
 a.checkSelected=(check.answer+1)%4;
 assert.ok(E.check(s,chemistry,now+2));
 const html=page(s);
 assert.ok(html.includes(F.why(t,a.checkIndex,a.checkSelected)));
 assert.match(html,/class="quant-alternative" open>/);
 assert.ok(html.includes(F.bridge(t,a.checkIndex)));
 assert.ok(html.includes(F.solution(t,a.checkIndex)));
 assert.match(html,/science\.html\?unit=moles/);
 for(const action of ['more','topics'])assert.ok(html.includes('data-action="'+action+'"'));
 assert.match(html,/Tänaseks piisab/);
 assert.equal(a.correct,false);assert.equal(a.checkCorrect,false);
});
test('A successful check keeps the original miss, with no second-miss prompt or reason',()=>{
 const s=E.fresh(),now=Date.now(),a=E.start(s,chemistry,now),t=E.topic(chemistry,a);
 a.selected=(t.questions[a.questionIndex].answer+1)%4;a.confidence='unsure';
 E.submit(s,chemistry,now+1);E.beginCheck(s);
 a.checkSelected=t.questions[a.checkIndex].answer;E.check(s,chemistry,now+2);
 assert.doesNotMatch(page(s),/quant-why|quant-alternative/);
 assert.equal(a.correct,false);assert.equal(a.checkCorrect,true);
});
test('A skipped first question gets no invented choice diagnosis, and a single missed check offers the alternative folded',()=>{
 const s=E.fresh(),now=Date.now(),a=E.start(s,chemistry,now),t=E.topic(chemistry,a);
 assert.ok(E.submit(s,chemistry,now+1));
 assert.equal(a.unknown,true);
 const lesson=page(s);
 assert.match(lesson,/Vastus jäi lahtiseks/);
 assert.doesNotMatch(lesson,/quant-why|quant-alternative|Sinu valik/);
 E.beginCheck(s);
 a.checkSelected=(t.questions[a.checkIndex].answer+1)%4;
 assert.ok(E.check(s,chemistry,now+2));
 const html=page(s);
 assert.match(html,/class="quant-alternative">/);
 assert.doesNotMatch(html,/class="quant-alternative" open>/);
 assert.match(html,/data-action="more"/);
});
