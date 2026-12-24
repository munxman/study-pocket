'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const bank=require('../src/science-content.js');
const {validate}=require('../scripts/validate-science.cjs');
function reject(id,edit,pattern){
 const b=structuredClone(bank);
 edit(b.questions[id],b);
 assert.throws(()=>validate(b),pattern,id);
}
test('checks every original lesson, held-back question and paper rubric without changing any content',()=>{
 const original=structuredClone(bank);
 assert.deepEqual(validate(),{number:29,choice:9,structure:4,coefficients:3,paper:5,mixed:20});
 assert.deepEqual(bank,original);
});

test('each of the 45 scored questions fails if rekeyed, including all formula variants and mixed items',()=>{
 for(const q of Object.values(bank.questions)){
  if(q.model)continue;
  reject(q.id,x=>{
   if(x.choices)x.value=(x.value+1)%x.choices.length;
   else if(x.formula)x.value[1]+='H';
   else if(Array.isArray(x.value))x.value[0]++;
   else x.value+=1;
  },/choice key|structural formula|atom balance|coefficients|calculation/);
 }
});

test('recalculates from prompt values and diagrams, including direction and areas',()=>{
 reject('moles-v1-step3',q=>q.ask=q.ask.replace('10,8','15,8'),/calculation/);
 reject('moles-v1-mix3',q=>q.ask=q.ask.replace('12%','10%'),/calculation/);
 reject('forces-v1-mix1',q=>q.figure.arrows.reverse(),/calculation/);
 reject('motion-v1-step3',q=>q.figure.points[2][1]=-6,/calculation/);
 reject('motion-v1-step4',q=>q.value=0,/calculation/);
 reject('motion-v1-mix1',q=>q.figure.points[1][1]=9,/calculation/);
 reject('motion-v1-step0',q=>q.figure.axis='v',/axis/);
 reject('motion-v1-step2',q=>q.figure.points[1][0]=0,/time series/);
 reject('forces-v1-step3',q=>q.unit='kg',/unit/);
});

test('preserves smallest whole-number atom balance, ungraded paper work and keyed explanations',()=>{
 reject('redox-v1-step3',q=>q.value=q.value.map(n=>n*2),/lowest whole coefficients/);
 reject('redox-v1-mix0',q=>q.value[1]=2,/atom balance/);
 reject('moles-v1-step5',q=>q.model=q.model.replace('4,48','5,60'),/explanation/);
 reject('organic-v1-step5',q=>q.points.pop(),/rubric/);
 reject('motion-v1-step5',q=>q.value=30,/ungraded paper/);
 reject('organic-v1-step1',q=>q.choices[0]=q.choices[1],/distractors/);
 reject('forces-v1-step1',q=>q.reasons[2]=q.reasons[1],/distinct feedback/);
 reject('redox-v1-step1',q=>q.reasons.reverse(),/feedback changed/);
 reject('motion-v1-mix1',q=>q.why='Wrong.',/specific explanation/);
});

test('protects ID, original source, review scope, held-back separation and prompt uniqueness',()=>{
 reject('moles-v1-step0',q=>q.id='new',/id moles/);
 reject('moles-v1-step0',q=>q.review.status='external',/metadata/);
 reject('moles-v1-step0',q=>q.review.source='https://invalid.example/',/metadata/);
 reject('forces-v1-mix0',q=>q.mixed=false,/routing/);
 reject('organic-v1-mix3',(q,b)=>q.ask=b.questions['organic-v1-step1'].ask,/duplicate or empty prompt/);
 reject('moles-v1-step1',(_,b)=>delete b.questions['moles-v1-step1'],/question lookup/);
});
