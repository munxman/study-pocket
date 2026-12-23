'use strict';
// Build-only checks. Never read a progress store or place the review manifest in docs.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const banks=()=>({
  biology:require('../src/imat-content.js').concepts,
  chemistry:require('../src/chemistry-content.js').topics,
  physics:require('../src/quant-content.js').subjects.physics.topics,
  maths:require('../src/quant-content.js').subjects.maths.topics,
  applications:require('../src/video-content.js').videos
});
const clean=s=>String(s??'').normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
const label=o=>typeof o==='string'?o:o?.en;
const identity=q=>[q.id||null,q.skill||null,q.prompt,q.options.map(label),q.answer];
const digest=questions=>createHash('sha256').update(JSON.stringify(questions.map(identity))).digest('hex');
// Protect the meaning of persisted question and option indices. Append reviewed
// items instead of replacing questions already used by an earlier release.
function baseline(input){
 const index={};
 for(const [bank,topics] of Object.entries(input))for(const t of topics)
   index[bank+'/'+t.id]={count:t.questions.length,sha256:digest(t.questions)};
 return index;
}
function numeric(q,expected,unit){
 const same=q.options.map(label).map(s=>s.trim().split(/\s+/)).map(([n,u,...other])=>
   !other.length&&u===unit&&Math.abs(Number(n.replace(',','.'))-expected)<1e-8);
 assert.ok(same[q.answer]&&same.filter(Boolean).length===1,'computed answer or unit mismatch: '+q.prompt);
}
function ratio([grams,fromMolar,fromCount,toCount,toMolar]){
 return grams/fromMolar*toCount/fromCount*toMolar;
}
// Independently recompute from the authored givens. The three mass questions
// require applying the coefficients to moles before converting back to mass.
const moleKeys=[9/180,.30*2,36/18,.020*6,.40*2,ratio([4.8,24,2,1,32]),12/60,1*2,.60*2/3,.50*4,.30*3,ratio([4,2,2,1,32]),ratio([5.4,27,2,3,71]),1*6,.040*6];
function validate(input=banks(),index=require('./item-baseline.json')){
 const ids=new Set(),counts={},visited=new Set();
 for(const [bank,topics] of Object.entries(input)){
  let total=0;const keys=new Map(),stems=new Set();
  for(const t of topics){
   const key=bank+'/'+t.id,original=index[key];
   assert.ok(clean(t.id)&&!visited.has(key)&&t.questions?.length,'topic '+key);
   visited.add(key);
   const source=t.source||t.url||t.sources?.[0]?.url;
   assert.match(source||'',/^https:\/\//,key+' source');
   for(const [i,q] of t.questions.entries()){
    const where=key+' #'+i,ref=q.id||where;
    assert.ok(!ids.has(ref),'duplicate id '+ref);ids.add(ref);
    const stem=clean(q.prompt);
    assert.ok(stem&&!stems.has(stem),'empty or duplicate prompt '+where);stems.add(stem);
    // Case distinguishes genetic alleles (Aa, AA, aa) and some SI units.
    const labels=q.options.map(o=>String(label(o)??'').normalize('NFC').trim().replace(/\s+/gu,' '));
    assert.ok(labels.length>=2&&labels.every(Boolean)&&new Set(labels).size===labels.length,'options '+where);
    assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<labels.length,'key out of range '+where);
    assert.ok(clean(q.explanation)||q.options.every(o=>clean(o.why)),'feedback '+where);
    if(['maths','physics','chemistry'].includes(bank))assert.ok(clean(q.skill),'missing skill '+where);
    else assert.ok(clean(q.id),'missing id '+where);
    if(i>=(original?.count||0)){
     // New exercises require evidence of subject review independently of automation.
     const r=q.review;
     assert.ok(r?.status==='reviewed'&&clean(r.version)&&clean(r.skill)&&clean(r.level)&&clean(r.language)&&
       typeof r.calculator==='boolean'&&Number.isInteger(r.seconds)&&r.seconds>0&&/^https:\/\//.test(r.source),'review metadata '+where);
     assert.ok(['choice','numeric'].includes(r.kind),'review type '+where);
     if(r.kind==='numeric'){
      const {given,unit,formula}=r;
      assert.ok(Array.isArray(given)&&given.every(Number.isFinite)&&clean(unit),'numeric evidence '+where);
      const f={massRatio:[5,ratio],multiply:[2,([a,b])=>a*b],divide:[2,([a,b])=>a/b]}[formula];
      assert.ok(Array.isArray(f)&&given.length===f[0],'unsupported formula '+where);
      numeric(q,f[1](given),unit);
     }
    }
    keys.set(q.answer,(keys.get(q.answer)||0)+1);total++;
   }
   for(const [i,path] of Object.entries(t.followups||{})){
    const refs=[Number(i),path.simpleIndex,path.applicationIndex];
    assert.ok(new Set(refs).size===3&&refs.every(j=>Number.isInteger(j)&&t.questions[j]?.skill===path.skill),'mismatched follow-up '+key+' '+i);
   }
   if(key==='chemistry/moles_stoichiometry')moleKeys.forEach((v,i)=>numeric(t.questions[i],v,[5,11,12].includes(i)?'g':'mol'));
   if(original)assert.equal(digest(t.questions.slice(0,original.count)),original.sha256,'stored item references changed '+key);
  }
  if(total>=40)assert.ok(Math.max(...keys.values())<=.35*total,'answer position bias '+bank);
  counts[bank]=total;
 }
 for(const key of Object.keys(index))assert.ok(visited.has(key),'missing historical topic '+key);
 return counts;
}
module.exports={banks,baseline,validate};
if(require.main===module)console.log('Validated questions',validate());
