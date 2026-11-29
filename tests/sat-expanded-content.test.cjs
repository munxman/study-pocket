const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),vm=require('node:vm');
const B=require('../src/video-content.js');
const get=id=>B.videos.find(v=>v.id==='sat-'+id);
const q=(id,i)=>get(id).questions[i+2];
const correct=(id,i)=>{const a=q(id,i);return a.options[a.answer];};
const n=s=>{const [a,b]=s.replaceAll('−','-').split('/').map(Number);return b===undefined?a:a/b;};
const close=(a,b)=>Math.abs(a-b)<1e-9;

test('The append preserves all46 old question objects, video metadata and original question roles',()=>{
 const ctx={module:{exports:{}}};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(cp.execFileSync('git',['show','e60107b:src/video-content.js'],{encoding:'utf8'}),ctx);const old=ctx.module.exports;
 assert.equal(old.videos.reduce((sum,v)=>sum+v.questions.length,0),46);assert.equal(B.videos.length,old.videos.length);
 for(const oldVideo of old.videos){const current=B.videos.find(v=>v.id===oldVideo.id);assert.ok(current);assert.equal(JSON.stringify(current.questions.slice(0,oldVideo.questions.length)),JSON.stringify(oldVideo.questions));
  const {questions:oldQuestions,...oldMetadata}=oldVideo,{questions:currentQuestions,practiceQuestionIndices,...currentMetadata}=current;
  assert.equal(JSON.stringify(currentMetadata),JSON.stringify(oldMetadata));
  if(oldVideo.domain!=='sat'){assert.equal(currentQuestions.length,oldQuestions.length);assert.equal(practiceQuestionIndices,undefined);}
 }
 assert.equal(B.version,old.version);assert.equal(B.checkedAt,old.checkedAt);
});

test('Exactly32 originals append across8SAT skills:48SAT questions and78overall, with unique four-option practice',()=>{
 const sat=B.videos.filter(v=>v.domain==='sat');assert.equal(sat.length,8);assert.equal(sat.reduce((sum,v)=>sum+v.questions.length,0),48);assert.equal(B.videos.reduce((sum,v)=>sum+v.questions.length,0),78);
 const ids=new Set(),newPrompts=new Set();
 for(const v of B.videos)for(const a of v.questions){assert.ok(!ids.has(a.id));ids.add(a.id);}
 for(const v of sat){assert.equal(v.questions.length,6);assert.deepEqual(v.practiceQuestionIndices,[2,3,4,5]);
  for(const index of v.practiceQuestionIndices){const a=v.questions[index];assert.match(a.id,new RegExp('^'+v.id+'-practice-2026-11-29-[1-4]$'));assert.equal(a.options.length,4);assert.equal(new Set(a.options).size,4);assert.ok(Number.isInteger(a.answer)&&a.answer>=0&&a.answer<4);assert.ok(a.prompt.length>40);assert.ok(a.explanation.length>100);assert.ok(a.practiceFacet);assert.ok(!newPrompts.has(a.prompt));newPrompts.add(a.prompt);assert.doesNotMatch(a.explanation,/guaranteed score|official SAT question|mastered|exam.ready|calibrated/i);}
 }
 assert.equal(newPrompts.size,32);
});

test('Fractional equations and negative distribution have exactly one valid keyed solution',()=>{
 const equations=[
  {left:x=>(3*x-4)/2,right:x=>(x+8)/3,value:4,prompt:/\(3x − 4\)\/2 = \(x \+ 8\)\/3/},
  {left:x=>5-2*(3*x-4),right:x=>x-8,value:3,prompt:/5 − 2\(3x − 4\) = x − 8/},
  {left:x=>3*(x+2)/4-(x-1)/2,right:x=>5,value:12,prompt:/3\(x \+ 2\)\/4 − \(x − 1\)\/2 = 5/},
  {left:x=>(2*x+3)/5,right:x=>(x-1)/2,value:11,prompt:/\(2x \+ 3\)\/5 = \(x − 1\)\/2/}
 ];
 for(const [i,e] of equations.entries()){const a=q('linear-equation',i);assert.match(a.prompt,e.prompt);const valid=a.options.map((s,index)=>close(e.left(n(s)),e.right(n(s)))?index:-1).filter(index=>index>=0);assert.deepEqual(valid,[a.answer]);assert.equal(n(a.options[a.answer]),e.value);}
});

test('Linear models use intercepts, signed rates, equal-charge comparisons and changes in input',()=>{
 assert.equal(6+2.5*0,6);assert.match(correct('linear-model',0),/charge when the distance is 0 kilometres/);
 const model=q('linear-model',1),fns=[t=>46-6*t,t=>58+6*t,t=>18-3*t,t=>58-6*t];assert.equal((28-46)/(5-2),-6);assert.deepEqual(fns.map((f,i)=>f(2)===46&&f(5)===28?i:-1).filter(i=>i>=0),[model.answer]);
 const equality=q('linear-model',2);assert.deepEqual(equality.options.map((s,i)=>18+4*parseFloat(s)===6+7*parseFloat(s)?i:-1).filter(i=>i>=0),[equality.answer]);assert.equal(18+4*4,34);
 const delta=(18+2.4*8)-(18+2.4*3);assert.ok(close(delta,12));assert.equal(parseFloat(correct('linear-model',3)),12);
});

test('Area and volume keys derive from the specified shapes and preserve distinct subfacets',()=>{
 assert.equal(parseFloat(correct('area-volume',0)),8*5*3);assert.match(correct('area-volume',0),/cm³$/);
 assert.equal(parseFloat(correct('area-volume',1)),12*7-(4*3)/2);assert.match(correct('area-volume',1),/cm²$/);
 assert.equal(parseFloat(correct('area-volume',2)),150/((10/2)**2));assert.match(q('area-volume',2).prompt,/Using V = πr²h/);
 assert.equal(parseFloat(correct('area-volume',3)),6**3/3**3);
 assert.equal(new Set(get('area-volume').questions.slice(2).map(a=>a.practiceFacet)).size,4);
});

test('Mean and median keys account for all observations and changed middle positions',()=>{
 const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length,median=a=>{const s=[...a].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
 for(const [i,data] of [[0,[4,6,7,9,12,16]],[2,[6,8,11,12,13,100]],[3,[0,0,2,2,2,5]]]){const a=q('mean-median',i);const valid=a.options.map((s,index)=>{const parts=s.match(/^Mean ([\d./]+), median ([\d.]+)$/);return parts&&close(n(parts[1]),mean(data))&&close(n(parts[2]),median(data))?index:-1;}).filter(index=>index>=0);assert.deepEqual(valid,[a.answer]);}
 const known=[8,11,16,19],missing=14*5-known.reduce((s,x)=>s+x,0);assert.equal(missing,16);assert.equal(n(correct('mean-median',1)),missing);
 assert.notEqual(median([6,8,11,12,13]),median([6,8,11,12,13,100]));
});

test('Quantitative evidence matches the precise claim rather than an unrelated true number',()=>{
 assert.equal((3000-2000)/2000*100,50);assert.equal((10000-8000)/8000*100,25);assert.equal(correct('quantitative-evidence',0),'Museum B’s attendance rose by 50%, compared with Museum A’s 25%.');
 assert.equal(70-40,30);assert.equal(80-60,20);assert.match(correct('quantitative-evidence',1),/30 percentage points in cool conditions and by 20 points in warm/);
 assert.deepEqual([54-42,40-34,28-26],[12,6,2]);assert.equal(correct('quantitative-evidence',2),'Bus journeys became 12 minutes shorter, compared with 6 minutes for tram journeys and 2 for bicycle journeys.');
 assert.deepEqual([18/20,36/50,45/60].map(x=>Math.round(x*100)),[90,72,75]);assert.equal(correct('quantitative-evidence',3),'Course A’s completion rate was 90%, compared with 72% for B and 75% for C.');
 for(let i=0;i<4;i++)assert.match(q('quantitative-evidence',i).explanation,/compar|difference|decrease|denominator/i);
});

test('Original inference passages support bounded conclusions without invented causes, dates or certainty',()=>{
 const expected=[
  'Nighttime visitors probably contributed to seed production in these flowers.',
  'The artist had developed at least part of the installation’s design by 2012.',
  'The increase in detected species could reflect the improved recording method rather than a change in which species lived in the park.',
  'The novelist treated the reconstructed speech as more open to revision than the documented order of events.'
 ];
 for(const [i,s]of expected.entries())assert.equal(correct('inferences',i),s);
 assert.match(q('inferences',0).prompt,/otherwise identical/);assert.match(q('inferences',0).explanation,/neither identifies an insect species/);
 assert.match(q('inferences',1).prompt,/notebook dated 2012/);assert.match(q('inferences',1).explanation,/does not establish an earlier exhibition/);
 assert.match(q('inferences',2).prompt,/All eight additional species.*outside the older recorder/);assert.match(q('inferences',2).explanation,/does not establish their absence/);
 assert.match(q('inferences',3).prompt,/dialogue was reconstructed/);assert.match(q('inferences',3).explanation,/not turn reconstructed dialogue into a verified transcript/);
});

test('Transition keys express example, concession, addition and summary relationships',()=>{
 assert.deepEqual([0,1,2,3].map(i=>correct('transitions',i)),['For instance','Nevertheless','In addition','In short']);
 assert.match(q('transitions',0).explanation,/specific example/);assert.match(q('transitions',1).explanation,/despite its greater length/);assert.match(q('transitions',2).explanation,/adds another measurement/);assert.match(q('transitions',3).explanation,/summarises the combined benefits/);
});

test('Boundary keys distinguish coordinating conjunctions, explanatory colons, however and dependent clauses',()=>{
 assert.equal(correct('sentence-boundaries',0),'overnight, but');assert.match(q('sentence-boundaries',0).explanation,/two independent clauses/);
 assert.equal(correct('sentence-boundaries',1),'during testing:');assert.match(q('sentence-boundaries',1).explanation,/following clause explains that cause/);
 assert.equal(correct('sentence-boundaries',2),'; however,');assert.match(q('sentence-boundaries',2).explanation,/conjunctive adverb, not a coordinating conjunction/);
 assert.equal(correct('sentence-boundaries',3),'Although the road was flooded, the footbridge remained open.');assert.match(q('sentence-boundaries',3).explanation,/opening clause dependent/);
});
