'use strict';
// Build-only checks on authored questions. No learner storage or network access.
// This checks arithmetic, grading and reviewed content integrity. It cannot
// certify the teaching quality of a new explanation or replace subject review.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {evaluate,answer}=require('../src/science-model.js');
const bank=require('../src/science-content.js');
const norm=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/gu,' '):'';
const distinct=xs=>new Set(xs.map(norm)).size===xs.length;
const rounded=x=>Number(x.toFixed(9));
const et=x=>String(rounded(x)).replace('.',',').replace('-','−');
const given=q=>(q.ask.match(/[+−-]?\d+(?:[.,]\d+)?/gu)||[]).map(n=>Number(n.replace(',','.').replace('−','-')));
const has=(q,text,...tokens)=>tokens.forEach(t=>assert.ok(text.includes(t),q.id+' explanation missing '+t));
function numeric(q,expected,unit=''){
 assert.equal(q.unit,unit,'unit '+q.id);
 assert.equal(q.value,rounded(expected),'calculation '+q.id);
 assert.equal(evaluate(q,et(expected)),true,'decimal entry '+q.id);
 assert.equal(evaluate(q,String(expected+1)),false,'wrong value '+q.id);
 if(unit)assert.notEqual(evaluate(q,et(expected)+' other'),true,'wrong unit '+q.id);
}
function choice(q,key){
 assert.equal(answer(q),key,'choice key '+q.id);
 q.choices.forEach((v,i)=>assert.equal(evaluate(q,String(i)),v===key,'choice grading '+q.id));
}
function formula(q,groups){
 const forward=groups.join(''),reverse=groups.slice().reverse().join('');
 assert.equal(q.formula,true,'formula type '+q.id);
 assert.deepEqual(q.value,[forward,reverse],'structural formula '+q.id);
 for(const s of q.value)assert.equal(evaluate(q,s),true,'orientation '+q.id);
 assert.equal(evaluate(q,forward+'H'),false,'extra atom '+q.id);
}
function organic({steps:s,reserve:r}){
 numeric(s[0],s[0].ask.match(/C/g).length);
 choice(s[1],'CH₃COCH₃');
 formula(s[2],['CH3','CH2','CH2','CH2','O','H']);
 // Reverse condensed writing requires OHC– or HOOC– at the left end.
 const aldehyde=(q,count)=>formula(q,['CH3',...Array(count-2).fill('CH2'),'C','H','O']);
 aldehyde(s[3],4);aldehyde(r[1],3);
 formula(r[2],['CH3','C','O','O','H']);
 choice(s[4],'Ainult etanool');
 has(s[5],s[5].model,'CH₃CH₂COOH on karboksüülhape, jah','CH₃COOCH₃ on ester, ei','C₃H₆O₂','O–H');
 choice(r[0],'An ester');choice(r[3],'CH₃CH(OH)CH₃');
 has(s[2],s[2].worked.join(' '),'CH₃–CH₂–CH₂–OH','vesiniksideme');
}
function moles({steps:s,reserve:r}){
 // ASCII numbers in each stem are the coefficients and givens in order.
 // Unicode subscripts in the chemical formulae are not coefficients.
 const [mass,molar]=given(s[0]);numeric(s[0],mass/molar,'mol');
 const [mg,,amount]=given(s[1]);choice(s[1],amount/mg+' mol');
 const [n,M]=given(s[2]);numeric(s[2],n*M,'g');
 has(s[2],s[2].worked.join(' '),et(mass/molar*M)+' g MgO');
 const [al,,oxide,g,a,b]=given(s[3]);numeric(s[3],g/a*oxide/al*b,'g');
 const limit=q=>{const [fuel,product,x,y]=given(q);numeric(q,Math.min(x/fuel,y)*product,'mol');};
 limit(s[4]);limit(r[1]);
 const [sample,yieldPct,mm,vm]=given(s[5]);
 has(s[5],s[5].model,et(sample/mm*vm*yieldPct/100)+' dm³');
 const [h,nh3,grams,mh,mn]=given(r[0]);numeric(r[0],grams/mh*nh3/h*mn,'g');
 const [,water,w,mw,mo]=given(r[2]);numeric(r[2],w/mw/water*mo,'g');
 const [cao,loss,mc,mp]=given(r[3]);numeric(r[3],cao/mc*mp*(1-loss/100),'g');
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
function balance(q,species){
 // Independent atom counts per species, reactants then products.
 const co=q.value;
 assert.equal(co.length,species.length,'coefficient count '+q.id);
 assert.ok(co.every(x=>Number.isSafeInteger(x)&&x>0)&&co.reduce(gcd)===1,'lowest whole coefficients '+q.id);
 for(const element of new Set(species.flatMap(Object.keys))){
  const delta=species.reduce((sum,m,i)=>sum+(i<2?1:-1)*co[i]*(m[element]||0),0);
  assert.equal(delta,0,'atom balance '+element+' '+q.id);
 }
 assert.equal(evaluate(q,co.join(' ')),true,'coefficients '+q.id);
 assert.equal(evaluate(q,co.map(x=>2*x).join(',')),false,'multiple '+q.id);
}
function redox({steps:s,reserve:r}){
 const [h,o]=given(s[0]);numeric(s[0],-(2*h+4*o));
 choice(s[1],'Zinc');numeric(s[2],2*3/2);
 has(s[2],s[2].worked.join(' '),'Fe₂O₃ + 3 CO → 2 Fe + 3 CO₂');
 has(s[2],s[2].why,'2 Al + 6 HCl → 2 AlCl₃ + 3 H₂');
 const Al={Al:1},Fe={Fe:1},alOx={Al:2,O:3},feOx={Fe:2,O:3};
 balance(s[3],[Al,{Cu:1,Cl:2},{Al:1,Cl:3},{Cu:1}]);
 choice(s[4],'2 Mg + O₂ → 2 MgO');
 has(s[5],s[5].model,'2 Al + 3 CuSO₄ → Al₂(SO₄)₃ + 3 Cu','Al loovutab elektrone ja on redutseerija','Cu²⁺ võtab elektrone vastu ja on oksüdeerija');
 balance(r[0],[Al,feOx,alOx,Fe]);
 numeric(r[1],-1-3*o);numeric(r[2],2*3);
 balance(r[3],[feOx,{H:2},Fe,{H:2,O:1}]);
}
function graph(q,axis){
 const points=q.figure?.points;
 assert.equal(q.figure?.axis,axis,'axis '+q.id);
 assert.ok(points?.length>=2&&points.every((p,i)=>p.length===2&&p.every(Number.isFinite)&&(i?p[0]>points[i-1][0]:p[0]===0)),'time series '+q.id);
 return points;
}
const slope=([t,y],[u,z])=>(z-y)/(u-t);
function area(q,distance=false){
 const pts=graph(q,'v');
 return pts.slice(1).reduce((sum,[u,b],i)=>{
  const [t,a]=pts[i],dt=u-t;
  if(!distance)return sum+dt*(a+b)/2;
  // Split opposite signs at the zero crossing before adding distances.
  return sum+dt/2*(a*b<0?(a*a+b*b)/Math.abs(a-b):Math.abs(a+b));
 },0);
}
function motion({steps:s,reserve:r}){
 numeric(s[0],slope(...graph(s[0],'x')),'m/s');
 const [,from,to]=graph(s[1],'x');
 assert.equal(slope(from,to),0,'stationary interval');
 choice(s[1],'Remaining at rest');
 numeric(s[2],area(s[2]),'m');
 has(s[2],s[2].worked.join(' '),et((4/2+6)*12)+' m');
 numeric(s[3],area(s[3]),'m');
 assert.deepEqual(s[4].figure,s[3].figure,'distance and displacement diagrams');
 numeric(s[4],area(s[4],true),'m');
 const end=graph(s[5],'v').slice(-2);
 has(s[5],s[5].model,et(slope(...end))+' m/s²',et(area(s[5]))+' m.');
 numeric(r[0],slope(...graph(r[0],'v').slice(-2)),'m/s²');
 numeric(r[1],area(r[1]),'m');
 const path=graph(r[2],'x');
 numeric(r[2],path.slice(1).find(p=>p[1]===path[0][1])?.[0],'s');
 numeric(r[3],slope(...graph(r[3],'x').slice(-2)),'m/s');
}
function forces({steps:s,reserve:r}){
 numeric(s[0],given(s[0])[0]/3.6,'m');
 choice(s[1],'Exactly '+given(s[1])[1]+' N');
 for(const q of [s[2],r[1]]){
  const [left,right]=q.figure.arrows;
  numeric(q,(right-left)/given(q)[0],'m/s²');
 }
 has(s[2],s[2].worked.join(' '),et(1200*1.5+400)+' N');
 const [mass,time,speed]=given(s[3]);numeric(s[3],-mass*speed/time,'N');
 const [box,pull,g]=given(s[4]);numeric(s[4],box*g-pull,'N');
 const [m,a,drive]=given(s[5]);has(s[5],s[5].model,'F = '+et(drive-m*a)+' N');
 const [person,up,gravity]=given(r[0]);numeric(r[0],person*(gravity+up),'N');
 const [jumper,field]=given(r[2]);numeric(r[2],jumper*field,'N');
 const [cart,start,finish,seconds,drag]=given(r[3]);numeric(r[3],cart*(finish-start)/seconds+drag,'N');
}
const solve={moles,redox,organic,motion,forces};
const source={
 chemistry:'https://sisu.ut.ee/arst-sisseastumiseksam/keemia-sisseastumiseksam/',
 physics:'https://sisu.ut.ee/arst-sisseastumiseksam/fuusika-sisseastumiseksam/'
};
// Preserve v1 prompts, diagrams, options (including their order), reasons and
// worked solutions together. Numerical checks above also run independently.
function seal(u){
 const rows=[...u.steps,...u.reserve].map(q=>[q.id,q.ask,q.figure,q.choices,q.reasons,q.why,q.worked,q.model,q.points]);
 return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
const reviewed={
 "moles": "57ebdbaa9d6802827ff3f4af5202ae300348d90f60004e95c53c683d59b2e83d",
 "redox": "cd15bdd62365c23921eeedc8bbae7fe2d69c5edacb16e4630ab247c815fd1806",
 "organic": "610ac7abba1a1502dba43f6ead8c18d6a2030bf81b4f2215aefd274410b5e504",
 "motion": "f6f4107b20da2d14b15551084a0f1e0f8ac0fc20afe8649c5f9fda1cf775e6d7",
 "forces": "4e9e34aba7982747716ace9980d263ee983174819540c25ed733272eaf96f18c"
};
function validate(input=bank){
 const {units,questions,sources,stages}=input;
 assert.equal(stages.length,6);assert.ok(distinct(stages)&&stages.every(norm));
 assert.deepEqual(units.map(u=>u.id).sort(),Object.keys(solve).sort(),'unit inventory');
 assert.match(sources.italy,/^https:\/\/www\.unict\.it\//);
 const prompts=new Set(),ids=new Set(),explanations=new Set();
 const counts={number:0,choice:0,structure:0,coefficients:0,paper:0,mixed:0};
 for(const u of units){
  const subject=['motion','forces'].includes(u.id)?'physics':'chemistry';
  assert.equal(u.subject,subject);assert.equal(sources[subject],source[subject]);
  assert.ok([u.name,u.tag,u.hint,u.terms,u.idea].every(norm),'unit text '+u.id);
  assert.equal(u.steps.length,6);assert.equal(u.reserve.length,4);
  for(const [i,q] of [...u.steps,...u.reserve].entries()){
   const mixed=i>=6,id=u.id+'-v1-'+(mixed?'mix'+(i-6):'step'+i);
   assert.ok(q.id===id&&!ids.has(id),'id '+id);ids.add(id);
   assert.deepEqual(questions[id],q,'question lookup '+id);
   assert.ok(q.unitId===u.id&&q.subject===subject&&q.mixed===mixed,'routing '+id);
   const language=i===1||i===6?'en':'et';
   assert.equal(q.lang||'et',language,'language '+id);
   assert.deepEqual(q.review,{version:1,scope:'original',skill:u.id,level:mixed?'mixed':stages[i],language,source:source[subject],status:'internal',calculator:'optional'},'metadata '+id);
   const prompt=norm(q.ask).toLowerCase();
   assert.ok(prompt&&!prompts.has(prompt),'duplicate or empty prompt '+id);prompts.add(prompt);
   if(mixed)counts.mixed++;
   if(i===2)assert.ok(q.worked?.length>=3&&q.worked.every(norm)&&distinct(q.worked),'worked example '+id);
   if(i===5){
    assert.ok(norm(q.model).length>40&&q.points?.length===3&&q.points.every(norm)&&distinct(q.points),'rubric '+id);
    assert.ok(q.value===undefined&&!q.choices&&evaluate(q,q.model)===null,'ungraded paper '+id);
    counts.paper++;continue;
   }
   const explanation=norm(q.why);
   assert.ok(explanation.length>=20&&explanation!==norm(q.ask)&&!explanations.has(explanation),'specific explanation '+id);
   explanations.add(explanation);
   assert.equal(evaluate(q,''),null,'blank '+id);
   if(q.choices){
    const size=language==='en'?5:3;
    assert.ok(q.choices.length===size&&q.choices.every(norm)&&distinct(q.choices),'distractors '+id);
    assert.ok(q.reasons?.length===size&&distinct(q.reasons),'distinct feedback '+id);
    for(const text of q.reasons){
     const reason=norm(text);
     assert.ok(reason.length>=20&&reason!==explanation&&!explanations.has(reason),'specific distractor reason '+id);
     explanations.add(reason);
    }
    counts.choice++;
   }else{
    assert.equal(evaluate(q,answer(q)),true,'displayed answer '+id);
    counts[q.formula?'structure':Array.isArray(q.value)?'coefficients':'number']++;
   }
  }
  solve[u.id](u);
  assert.equal(seal(u),reviewed[u.id],'v1 text, diagram or feedback changed '+u.id);
 }
 assert.equal(Object.keys(questions).length,ids.size,'unregistered question');
 return counts;
}
module.exports={validate};
if(require.main===module)console.log('Science items checked',validate());
