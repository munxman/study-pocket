'use strict';
// Build-only inspection of authored content. Never opens a progress store.
// This adds the browser's English overlay and foundations to validate-items.cjs.
// Warnings are review leads, not proof that the learner can guess an answer.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const {suppliedFormula}=require('../src/quant-engine.js');
const quant=new Set(['maths','physics','chemistry']);

function banks(){
 // The English overlay installs additional questions on the shared window.
 // Keep this separate from the CJS module cache used by the base validator.
 const scope=vm.createContext({window:{}});
 for(const name of ['imat-content','imat-english','basics-content']){
  const path=join(__dirname,'..','src',name+'.js');
  vm.runInContext(readFileSync(path,'utf8'),scope,{filename:path});
 }
 const {IMAT_CONTENT:bio,BASICS_CONTENT:basic}=scope.window;
 const support=Object.entries(basic.supports).map(([id,t])=>({id,questions:[t.question],explanation:t.explanation}));
 const {chemistry,physics,maths,applications}=require('./validate-items.cjs').banks();
 return JSON.parse(JSON.stringify({biology:bio.concepts,foundations:basic.concepts,support,chemistry,physics,maths,applications}));
}
const clean=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/gu,' '):'';
const label=o=>typeof o==='string'?o:o?.en;
const identity=q=>[q.id??null,q.skill??null,q.passage??null,q.prompt,q.options.map(label),q.answer,Boolean(q.explanation)];
const digest=qs=>createHash('sha256').update(JSON.stringify(qs.map(identity))).digest('hex');
const tokens=s=>new Set(clean(s).toLowerCase().match(/\p{L}{5,}/gu)||[]);
function warnings(q){
 const labels=q.options.map(o=>clean(label(o)));
 const key=labels[q.answer],others=labels.filter((_,i)=>i!==q.answer),flags=[];
 const lengths=others.map(s=>[...s].length);
 if(Math.min(...lengths)>20&&[...key].length>=1.25*Math.max(...lengths))flags.push('longKey');
 if(suppliedFormula(q))flags.push('formula');
 // Flag a significant word shared only by the key and the stem, not the
 // context passage. Shared vocabulary in a passage is often intentional.
 const stem=tokens(q.prompt),common=tokens(others.join(' '));
 if([...tokens(key)].some(w=>stem.has(w)&&!common.has(w)))flags.push('echo');
 // Equal nonzero givens conceal an inverted ratio. Skip digits inside
 // chemical formulae and use a unit result or explicit division as evidence.
 const ordinary=q.prompt.replace(/(?:\d+(?:[.,]\d+)?\s*[×·]\s*)?10[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu,' ');
 const values=(ordinary.match(/(?<![\p{L}\d])[+−-]?\d+(?:[.,]\d+)?(?![\p{L}\d])/gu)||[])
  .map(s=>Number(s.replace(',','.').replace('−','-'))).filter(Boolean);
 if(new Set(values).size<values.length&&(/^(?:1(?:[.,]0+)?)(?:\s|$)/.test(key)||/=\s*\p{L}+\s*[÷/]/u.test(q.prompt)))flags.push('equalOperands');
 return flags;
}
function validateRoutes(t,ref){
 const check=(field,arr)=>assert.ok(Array.isArray(arr)&&arr.every(i=>Number.isInteger(i)&&t.questions[i]),'route '+ref+' '+field);
 for(const [field,arr] of Object.entries(t))if(field.endsWith('Questions'))check(field,arr);
 for(const route of [...(t.matchedRoutes||[]),...(t.challengeRoutes||[])]){
  for(const [field,value] of Object.entries(route)){
   if(field.endsWith('Indices'))check(field,value);
   if(field.endsWith('Index'))check(field,[value]);
  }
 }
}
function inspect(input,feedback){
 const topics={},issues={},counts={},ids=new Set(),stems=new Set();
 let reasons=0;
 for(const [bank,collection] of Object.entries(input)){
  counts[bank]=0;
  for(const t of collection){
   const ref=bank+'/'+t.id;
   assert.ok(clean(t.id)&&!Object.hasOwn(topics,ref)&&t.questions?.length,'topic '+ref);
   if(bank==='foundations'||bank==='biology')validateRoutes(t,ref);
   if(bank==='foundations')assert.ok(clean(t.lesson)&&clean(t.example||t.anchor),'lesson '+ref);
   if(bank==='biology')assert.ok(clean(t.canonical)&&clean(t.scaffold),'lesson '+ref);
   for(const [i,q] of t.questions.entries()){
    const at=ref+'#'+i,opts=q.options?.map(o=>clean(label(o)));
    assert.ok(clean(q.prompt),'stem '+at);
    assert.ok(opts?.length>=2&&opts.every(Boolean)&&new Set(opts).size===opts.length,'options '+at);
    assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<opts.length,'key '+at);
    const stem=JSON.stringify([bank,clean(q.passage),clean(q.prompt),[...opts].sort()]);
    assert.ok(!stems.has(stem),'duplicated item '+at);stems.add(stem);
    if(bank==='biology'){
     assert.ok(clean(q.id)&&!ids.has(q.id),'question id '+at);ids.add(q.id);
     assert.equal(opts.length,5,'IMAT options '+at);
     assert.ok(clean(q.explanation),'English feedback '+at);
     assert.ok(q.options.every(o=>clean(o.why)),'option feedback '+at);
    }else if(bank==='foundations'){
     assert.equal(opts.length,3,'foundation options '+at);
     // Early foundation items use the topic's lesson and example. Reading
     // items, and any item with an explanation field, must carry actual text.
     if(q.passage||Object.hasOwn(q,'explanation'))assert.ok(clean(q.explanation),'feedback '+at);
    }else if(bank==='support')assert.ok(clean(t.explanation),'support feedback '+at);
    else assert.ok(clean(q.explanation),'feedback '+at);
    if(quant.has(bank)){
     const distinct=new Set();
     for(let choice=0;choice<opts.length;choice++)if(choice!==q.answer){
      const reason=clean(feedback.why(t,i,choice));
      assert.ok(reason&&reason!==clean(q.explanation),'missing wrong-option reason '+at+' option '+choice);
      assert.ok(!distinct.has(reason),'identical distractor feedback '+at);
      distinct.add(reason);reasons++;
     }
    }
    for(const flag of warnings(q))(issues[flag]??=[]).push(at);
    counts[bank]++;
   }
   topics[ref]={count:t.questions.length,sha256:digest(t.questions)};
  }
 }
 return {topics,issues,counts,reasons};
}
function validate(input=banks(),index=require('./item-audit.json'),feedback=require('../src/quant-feedback.js')){
 const {issues,counts,reasons}=inspect(input,feedback);
 // Historical keys, option ordering, passages and prompt text are immutable.
 // For an intentional correction use a new reviewed ID, preserving the old one.
 const current=new Map(Object.entries(input).flatMap(([bank,ts])=>ts.map(t=>[bank+'/'+t.id,t.questions])));
 for(const [ref,old] of Object.entries(index.topics)){
  const qs=current.get(ref);
  assert.ok(qs&&qs.length>=old.count,'missing historical items '+ref);
  assert.equal(digest(qs.slice(0,old.count)),old.sha256,'stored item references changed '+ref);
 }
 // A removed warning cannot subsidise another warning elsewhere.
 for(const [flag,refs] of Object.entries(issues)){
  const known=new Set(index.issues[flag]);
  const added=refs.filter(ref=>!known.has(ref));
  assert.equal(added.length,0,'new '+flag+' review needed '+added.join(', '));
 }
 return {counts,reasons,warnings:Object.fromEntries(Object.entries(issues).map(([k,v])=>[k,v.length]))};
}
module.exports={banks,warnings,inspect,validate};
if(require.main===module)console.log('Runtime item audit',validate());
