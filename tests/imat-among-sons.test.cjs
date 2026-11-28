const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),vm=require('node:vm');
const B=require('../src/imat-english.js')(require('../src/imat-content.js')),E=require('../src/imat-engine.js');
const c=B.concepts.find(c=>c.id==='xlinked'),r=c.matchedRoutes[0],T=Date.UTC(2026,10,21,10),DAY=E.DAY;
function answer(s,a,at,{right=false,assisted=false,checkIndex,checkRight=true}={}){
 a.assisted=assisted;a.selected=right?E.question(B,a).answer:(E.question(B,a).answer+1)%5;a.confidence='sure';assert.equal(E.submit(s,B,at),true);
 if(checkIndex!==undefined)a.retryIndex=checkIndex;
 E.beginRetry(s);a.retrySelected=checkRight?E.retryQuestion(B,a).answer:(E.retryQuestion(B,a).answer+1)%5;assert.equal(E.retry(s,B,at+1),true);E.stop(s);return a;
}
function legacyMiss(){const s=E.fresh(),a=E.start(s,B,T,'xlinked');a.questionIndex=3;a.retryIndex=6;answer(s,a,T+1,{checkIndex:6});return s;}
test('All 163 earlier question objects keep their indices and meanings; the three among-sons originals remain appended',()=>{
 const ctx={module:{exports:{}}};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(cp.execFileSync('git',['show','823cfbc1:src/imat-content.js'],{encoding:'utf8'}),ctx);const old=ctx.module.exports;ctx.module={exports:{}};
 vm.runInContext(cp.execFileSync('git',['show','823cfbc1:src/imat-english.js'],{encoding:'utf8'}),ctx);ctx.module.exports(old);
 for(const oldC of old.concepts){const current=B.concepts.find(c=>c.id===oldC.id);assert.equal(JSON.stringify(current.questions.slice(0,oldC.questions.length)),JSON.stringify(oldC.questions));}
 assert.equal(B.concepts.reduce((n,c)=>n+c.questions.length,0),169);assert.deepEqual([r.probeIndex,r.supportIndex,r.laterIndex],[13,14,15]);
 for(const index of [r.probeIndex,r.supportIndex,r.laterIndex]){const q=c.questions[index];assert.equal(q.skill,r.skill);assert.equal(q.options.length,5);assert.equal(new Set(q.options.map(o=>o.en)).size,5);assert.ok(q.options[q.answer]);assert.ok(!c.probeQuestions.includes(index));assert.ok(!c.transferQuestions.includes(index));}
 assert.equal(c.questions[r.probeIndex].options[c.questions[r.probeIndex].answer].en.startsWith('1/2'),true);
 assert.match(c.questions[r.supportIndex].options[c.questions[r.supportIndex].answer].en,/40/);
 assert.match(c.questions[r.laterIndex].options[c.questions[r.laterIndex].answer].en,/Use 1:/);
 const frozen=JSON.stringify(B);require('../src/imat-english.js')(B);assert.equal(JSON.stringify(B),frozen);
});
test('A newly started old index3 gets a matched numerical/group check for either result',()=>{
 for(const right of [false,true]){const s=E.fresh(),a=E.start(s,B,T,'xlinked');assert.equal(a.questionIndex,3);assert.equal(a.retryIndex,r.supportIndex);answer(s,a,T+1,{right});assert.equal(a.retryIndex,r.supportIndex);assert.equal(E.retryQuestion(B,a).skill,r.skill);assert.equal(E.restore(s,B).sessions[0].retryIndex,r.supportIndex);}
});
test('The historical wrong among-sons answer remains a need despite correct parent-source or denominator-only checks',()=>{
 for(const checkIndex of [6,7]){const s=legacyMiss();s.sessions[0].retryIndex=checkIndex;s.sessions[0].retryAnswers=[c.questions[checkIndex].answer];
  const before=JSON.stringify(s),choice=E.matchedChoice(s,c,T+DAY);assert.equal(choice.index,r.probeIndex);assert.equal(JSON.stringify(s),before);
  const next=E.start(s,B,T+DAY,'xlinked');assert.equal(next.questionIndex,r.probeIndex);assert.equal(next.retryIndex,r.supportIndex);assert.equal(next.assisted,false);
 }
});
test('Correct supported full-skill check cannot erase the original first-answer miss',()=>{const s=E.fresh(),a=E.start(s,B,T,'xlinked');answer(s,a,T+1);assert.equal(a.checkCorrect,true);assert.equal(E.matchedChoice(s,c,T+DAY).index,r.probeIndex);});
test('Exact need can guide a later biology choice even when unrelated success cleared the topic card',()=>{
 const s=legacyMiss(),other=E.start(s,B,T+100,'ribosome');other.stage='question';answer(s,other,T+101,{right:true});s.cards.xlinked.failures=0;s.cards.xlinked.highPending=false;s.cards.xlinked.due=T+8*DAY;
 // The topic card alone cannot establish that the conditional-probability
 // mistake is resolved. Existing recent-topic and variety rules still apply.
 assert.notEqual(E.recommend(s,B,T+200)?.id,'xlinked');
 assert.equal(E.recommend(s,B,T+2*DAY)?.id,'xlinked');
 s.sessions.at(-1).review=true;assert.notEqual(E.recommend(s,B,T+2*DAY)?.id,'xlinked');
});
test('Unfinished historical question, feedback and retry keep their original route',()=>{
 for(const stage of ['question','feedback','retry']){const s=E.fresh(),a=E.start(s,B,T,'xlinked');a.retryIndex=6;
  if(stage!=='question'){a.selected=0;a.confidence='sure';E.submit(s,B,T+1);a.retryIndex=6;if(stage==='retry')E.beginRetry(s);}
  const restored=E.restore(s,B),before=JSON.stringify(restored),old=E.start(restored,B,T+2*DAY,'xlinked');assert.equal(old.id,a.id);assert.equal(old.retryIndex,6);assert.equal(old.stage,stage);assert.equal(JSON.stringify(restored),before);
  if(stage==='question'){old.selected=0;old.confidence='sure';E.submit(restored,B,T+2*DAY+1);assert.equal(old.retryIndex,6);}
 }
});
test('Wrong matched check completes truthfully and still allows more study and explicit repeats',()=>{
 const s=legacyMiss(),a=E.start(s,B,T+DAY,'xlinked');answer(s,a,T+DAY+1,{checkRight:false});assert.equal(a.stage,'done');assert.equal(a.checkCorrect,false);assert.equal(a.retryAnswers.length,1);
 const restored=E.restore(s,B);restored.activeId=a.id;restored.sessions.at(-1).closed=false;assert.ok(E.more(restored,B,T+DAY+3));E.stop(restored);assert.ok(E.start(restored,B,T+DAY+4,'xlinked'));assert.equal(restored.sessions.find(x=>x.id===a.id).checkCorrect,false);
});
test('Persistent matched mistakes do not starve the other X-linked question facets',()=>{
 const s=legacyMiss(),seen=[];
 for(let i=1;i<=3;i++){const a=E.start(s,B,T+2*i*DAY,'xlinked');seen.push(a.questionIndex);answer(s,a,T+2*i*DAY+1,{checkRight:false});}
 assert.deepEqual(seen.slice(0,2),[r.probeIndex,r.laterIndex]);assert.equal(seen[2],4);
 assert.ok(E.matchedChoice(s,c,T+8*DAY),'variety does not erase the original need');
});
test('Later changed-genotype application stays reserved until due and at least24h after exposure',()=>{
 const s=legacyMiss(),a=E.start(s,B,T+DAY,'xlinked');answer(s,a,T+DAY+1,{assisted:true,right:true});
 assert.equal(E.matchedChoice(s,c,T+DAY+3),null);assert.equal(E.matchedChoice(s,c,T+2*DAY+1),null);
 assert.equal(E.matchedChoice(s,c,T+3*DAY).index,r.laterIndex);
 for(const mutate of [s=>s.cards.xlinked.due=T+4*DAY,s=>s.cards.xlinked.lastExposure=T+3*DAY-1]){const x=structuredClone(s);mutate(x);assert.equal(E.matchedChoice(x,c,T+3*DAY),null);assert.ok(E.start(x,B,T+3*DAY,'xlinked'));}
});
test('Only a matched later eligible unaided first answer settles the routing need',()=>{
 for(const assisted of [false,true]){const s=legacyMiss(),a=E.start(s,B,T+2*DAY,'xlinked');answer(s,a,T+2*DAY+1,{right:true,assisted});assert.equal(a.delayedProbe,!assisted);const choice=E.matchedChoice(s,c,T+4*DAY);assert.equal(choice?.index,assisted?r.laterIndex:undefined);}
 const s=legacyMiss(),a=E.start(s,B,T+DAY,'xlinked');a.questionIndex=5;a.retryIndex=6;answer(s,a,T+DAY+1,{right:true,checkIndex:6});assert.equal(E.matchedChoice(s,c,T+3*DAY).index,r.probeIndex);
});
test('Unknown indices, guests and malformed chronology cannot invent an exact-skill route',()=>{
 for(const mutate of [s=>delete s.sessions[0].questionIndex,s=>s.sessions[0].participant='guest',s=>s.sessions[0].participant='unknown',s=>s.sessions[0].answeredAt=T+4*DAY]){const s=legacyMiss();mutate(s);assert.equal(E.matchedChoice(s,c,T+DAY),null);}
});
test('Opening early or newer same-concept teaching cannot earn later independent resolution',()=>{
 for(const change of ['early','exposure']){const s=legacyMiss(),a=E.start(s,B,T+2*DAY,'xlinked');
  if(change==='early')a.startedAt=T+3;else E.expose(s,T+2*DAY+1);
  answer(s,a,T+2*DAY+2,{right:true,assisted:change==='exposure'});assert.equal(a.delayedProbe,false);assert.ok(E.matchedChoice(s,c,T+4*DAY));
 }
});
