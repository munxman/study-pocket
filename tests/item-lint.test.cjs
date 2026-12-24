'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const lint=require('../scripts/item-lint.cjs');
const index=require('../scripts/item-audit.json');
const fixture={why:(_t,_i,choice)=>'Synthetic reason for '+choice};
function question(prompt,options,answer=0){return {prompt,options,answer,explanation:'Synthetic explanation.'};}

test('runtime audit sees English extensions, foundations, SAT and all wrong-option reasons without mutating base questions',()=>{
 const base=require('../scripts/validate-items.cjs'),before=base.baseline(base.banks());
 const out=lint.validate();
 assert.ok(out.counts.biology>=169&&out.counts.foundations>=354&&out.counts.support>=3);
 assert.ok(out.counts.applications>=78&&out.reasons>=702);
 assert.deepEqual(base.baseline(base.banks()),before);
 assert.ok(index.issues.equalOperands.includes('physics/electricity#13'));
});

test('flags long correct options, disclosed formulas, distinct stem echoes and identical operands',()=>{
 const labels=['a'.repeat(30),'b'.repeat(24),'c'.repeat(21)];
 assert.deepEqual(lint.warnings(question('Choose.',labels)),['longKey']);
 assert.deepEqual(lint.warnings(question('Choose.',labels,1)),[]);
 assert.deepEqual(lint.warnings(question('Choose.',[...labels,'short'])),[]);
 assert.deepEqual(lint.warnings(question('Kasuta I = U / R. 5 V ja 5 oomi.',['1 A','25 A'])),['formula','equalOperands']);
 assert.deepEqual(lint.warnings(question('6,6 × 10⁻¹⁹ J ning 6,6 × 10⁻³⁴ J·s.',['1 A','25 A'])),[]);
 assert.deepEqual(lint.warnings(question('Oxygen dissolves in water.',['Oxygen','Carbon'])),['echo']);
 assert.deepEqual(lint.warnings(question('Oxygen dissolves in water.',['Oxygen atom','Oxygen molecule'])),[]);
});

test('invalid keys and incomplete feedback fail even when the prompts are unchanged',()=>{
 const b=lint.banks();
 const bio=b.biology.find(t=>t.id==='respiration-coupling');
 const q=bio.questions.at(-1),key=q.answer;
 q.answer=5;
 assert.throws(()=>lint.inspect(b,fixture),/key biology/);
 q.answer=key;q.options[1].why='  ';
 assert.throws(()=>lint.inspect(b,fixture),/option feedback biology/);
 const basics=lint.banks().foundations;
 const reading=basics.flatMap(t=>t.questions).find(q=>q.passage);
 reading.explanation='';
 assert.throws(()=>lint.inspect({foundations:basics},fixture),/feedback foundations/);
 const t=b.maths[0],wrong=(t.questions[0].answer+1)%4;
 assert.throws(()=>lint.inspect({maths:[t]},{why:()=>'One response for all.'}),/identical distractor feedback/);
 for(const missing of [undefined,' ',t.questions[0].explanation]){
  assert.throws(()=>lint.inspect({maths:[t]},{why:(_,i,c)=>i===0&&c===wrong?missing:'Valid test feedback'}),/wrong-option reason/);
 }
});

test('an in-range rekey, English extension removal or a new issue at another index fails',()=>{
 const b=lint.banks(),q=b.foundations[0].questions[0];
 q.answer=(q.answer+1)%q.options.length;
 assert.throws(()=>lint.validate(b,index,fixture),/stored item references changed foundations/);
 const clean=lint.banks(),atp=clean.biology.find(t=>t.questions.some(q=>q.id.startsWith('atp-proton-flow-')));
 const route=atp.matchedRoutes[0];
 const old=route.laterIndex;route.laterIndex=999;
 assert.throws(()=>lint.validate(clean,index,fixture),/route biology/);
 route.laterIndex=old;atp.questions.pop();
 assert.throws(()=>lint.validate(clean,index,fixture),/missing historical items biology|route biology/);
 const unit={id:'synthetic',questions:[question('Oxygen or another?', ['Oxygen','Carbon','Helium'])]};
 const input={foundations:[{...unit,lesson:'Synthetic.',example:'Synthetic.'}]};
 const audit=lint.inspect(input,fixture);
 // Preserve warning count while moving the known warning to a different index.
 audit.issues.echo=['foundations/synthetic#99'];
 assert.throws(()=>lint.validate(input,audit,fixture),/new echo/);
});
