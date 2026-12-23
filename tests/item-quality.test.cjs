const test=require('node:test');
const assert=require('node:assert/strict');
const {banks,validate}=require('../scripts/validate-items.cjs');
function check(fn,why){const input=structuredClone(banks());fn(input);assert.throws(()=>validate(input),why);}
test('bundled banks keep their historical positions, references, feedback and source coverage',()=>{
 const n=validate();
 assert.ok(n.biology>=114&&n.maths>=84&&n.physics>=84&&n.chemistry>=66&&n.applications>=78);
});
test('reject invalid keys, duplicate items/options and changes to prior question identities',()=>{
 check(b=>b.chemistry[0].questions[0].answer=-1,/key out of range/);
 check(b=>b.maths[0].questions[1].prompt=b.maths[0].questions[0].prompt,/duplicate prompt/);
 check(b=>b.physics[0].questions[0].options[0]=b.physics[0].questions[0].options[1],/options/);
 check(b=>b.biology[0].questions.reverse(),/references changed/);
 check(b=>b.applications.pop(),/missing historical/);
});
test('independent chemistry checks catch numerical, unit and same-skill errors',()=>{
 check(b=>b.chemistry[2].questions[12].answer=1,/computed answer/);
 check(b=>b.chemistry[2].questions[12].options[3]='21.3 mol',/unit mismatch/);
 check(b=>b.chemistry[2].followups[5].applicationIndex=2,/mismatched/);
});
test('new questions require review evidence and explicit numeric checks before packaging',()=>{
 const b=structuredClone(banks()),q={prompt:'Synthetic conversion',skill:'mass_to_moles',options:['2 mol','1 mol','4 mol','3 mol'],answer:0,explanation:'6 / 3'};
 b.chemistry[2].questions.push(q);
 assert.throws(()=>validate(b),/review metadata/);
 q.review={status:'reviewed',version:1,language:'en',skill:q.skill,calculator:false,seconds:20,source:'https://example.org/',level:'application',kind:'numeric',unit:'mol',given:[6,3],formula:'divide'};
 assert.equal(validate(b).chemistry,67);
 q.review.given=[6,2];assert.throws(()=>validate(b),/computed answer/);
});
