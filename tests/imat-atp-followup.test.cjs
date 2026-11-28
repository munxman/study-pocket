const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),vm=require('node:vm');
const B=require('../src/imat-english.js')(require('../src/imat-content.js')),E=require('../src/imat-engine.js');
const id='respiration-coupling',c=B.concepts.find(c=>c.id===id),r=c.matchedRoutes[0],T=Date.UTC(2026,10,28,17),DAY=E.DAY;
function finish(s,a,at,{right=false,assisted=false,checkIndex,checkRight=true}={}){
 a.assisted=assisted;a.selected=right?E.question(B,a).answer:(E.question(B,a).answer+1)%5;a.confidence='sure';assert.equal(E.submit(s,B,at),true);
 if(checkIndex!==undefined)a.retryIndex=checkIndex;
 E.beginRetry(s);a.retrySelected=checkRight?E.retryQuestion(B,a).answer:(E.retryQuestion(B,a).answer+1)%5;assert.equal(E.retry(s,B,at+1),true);E.stop(s);return a;
}
function legacyMiss({checkRight=true}={}){const s=E.fresh(),a=E.start(s,B,T,id);a.questionIndex=2;a.retryIndex=4;finish(s,a,T+1,{checkIndex:4,checkRight});return s;}
test('ATP repair appends exactly three items and preserves all166 previously published question objects',()=>{
 const ctx={module:{exports:{}}};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(cp.execFileSync('git',['show','cdb41d2:src/imat-content.js'],{encoding:'utf8'}),ctx);const old=ctx.module.exports;ctx.module={exports:{}};
 vm.runInContext(cp.execFileSync('git',['show','cdb41d2:src/imat-english.js'],{encoding:'utf8'}),ctx);ctx.module.exports(old);
 assert.equal(old.concepts.reduce((n,c)=>n+c.questions.length,0),166);
 for(const oldC of old.concepts){const now=B.concepts.find(c=>c.id===oldC.id);assert.equal(JSON.stringify(now.questions.slice(0,oldC.questions.length)),JSON.stringify(oldC.questions));}
 assert.equal(B.concepts.reduce((n,c)=>n+c.questions.length,0),169);assert.deepEqual([r.probeIndex,r.supportIndex,r.laterIndex],[11,12,13]);assert.deepEqual(r.sourceIndices,[2]);
 const frozen=JSON.stringify(B);require('../src/imat-english.js')(B);assert.equal(JSON.stringify(B),frozen);
});
test('Matched content distinguishes gradient, proton movement and ATP-synthase catalysis',()=>{
 for(const index of [r.probeIndex,r.supportIndex,r.laterIndex]){const q=c.questions[index];assert.equal(q.skill,r.skill);assert.equal(q.options.length,5);assert.equal(new Set(q.options.map(o=>o.en)).size,5);assert.ok(q.options[q.answer]);assert.ok(!c.probeQuestions.includes(index));assert.ok(!c.supportQuestions.includes(index));assert.ok(!c.transferQuestions.includes(index));}
 assert.match(c.questions[r.probeIndex].options[c.questions[r.probeIndex].answer].en,/ATP synthase; protons flowing down/);
 assert.match(c.questions[r.supportIndex].options[c.questions[r.supportIndex].answer].en,/proton flow through ATP synthase is needed/);
 assert.match(c.questions[r.laterIndex].options[c.questions[r.laterIndex].answer].en,/does not couple that flow/);
 assert.match(r.matchedHelp.canonical,/ADP and inorganic phosphate/);assert.match(r.matchedHelp.scaffold,/Gradient.*H⁺ flow.*ATP synthase.*ATP/);
 assert.equal(E.matchedRoute(c,4),null);assert.equal(E.matchedRoute(c,3),null);assert.equal(E.matchedRoute(c,2),r);
});
test('Newly started original proton-flow item freezes the matched follow-up for either first outcome',()=>{
 for(const right of [false,true]){const s=E.fresh();for(let i=0;i<2;i++){const a=E.start(s,B,T+i*100,id);assert.equal(a.questionIndex,i);finish(s,a,T+i*100+1,{right:true});}
  const a=E.start(s,B,T+200,id);assert.equal(a.questionIndex,2);assert.equal(a.retryIndex,r.supportIndex);finish(s,a,T+201,{right});assert.equal(a.retryIndex,r.supportIndex);assert.equal(E.restore(s,B).sessions.at(-1).retryIndex,r.supportIndex);
 }
});
test('Historical proton-flow miss remains unresolved whether the unrelated glycolysis check was right or wrong',()=>{
 for(const checkRight of [false,true]){const s=legacyMiss({checkRight}),before=JSON.stringify(s),choice=E.matchedChoice(s,c,T+2*DAY);assert.equal(choice.index,r.probeIndex);assert.equal(JSON.stringify(s),before);
  const a=E.start(s,B,T+2*DAY,id);assert.equal(a.questionIndex,r.probeIndex);assert.equal(a.retryIndex,r.supportIndex);
 }
});
test('A wrong proton-flow check after another correct first also identifies the mechanism need',()=>{
 const s=E.fresh(),a=E.start(s,B,T,id);finish(s,a,T+1,{right:true,checkIndex:2,checkRight:false});assert.equal(E.matchedChoice(s,c,T+2*DAY).index,r.probeIndex);
});
test('Unrelated later glycolysis success and successful supported mechanism check cannot erase the original need',()=>{
 const s=legacyMiss(),a=E.start(s,B,T+100,id);a.questionIndex=0;a.retryIndex=4;finish(s,a,T+101,{right:true,checkIndex:4});assert.equal(E.matchedChoice(s,c,T+2*DAY).index,r.probeIndex);
 const probe=E.start(s,B,T+2*DAY,id);finish(s,probe,T+2*DAY+1);assert.equal(probe.checkCorrect,true);assert.equal(E.matchedChoice(s,c,T+4*DAY).index,r.laterIndex);
});
test('Unfinished historical question, feedback and retry keep their saved references and answers',()=>{
 for(const stage of ['question','feedback','retry']){const s=E.fresh(),a=E.start(s,B,T,id);a.questionIndex=2;a.retryIndex=4;
  if(stage!=='question'){a.selected=0;a.confidence='sure';E.submit(s,B,T+1);a.retryIndex=4;if(stage==='retry')E.beginRetry(s);}
  const restored=E.restore(s,B),before=JSON.stringify(restored),old=E.start(restored,B,T+2*DAY,id);assert.equal(old.id,a.id);assert.equal(old.retryIndex,4);assert.equal(old.stage,stage);assert.equal(JSON.stringify(restored),before);
  if(stage==='question'){
   const baseline=structuredClone(restored),legacyBank={...B,concepts:structuredClone(B.concepts)};delete legacyBank.concepts.find(c=>c.id===id).matchedRoutes;
   const previous=E.active(baseline);previous.selected=0;previous.confidence='sure';E.submit(baseline,legacyBank,T+2*DAY+1);
   old.selected=0;old.confidence='sure';E.submit(restored,B,T+2*DAY+1);assert.equal(old.retryIndex,previous.retryIndex);assert.notEqual(old.retryIndex,r.supportIndex);
  }
 }
});
test('Wrong matched check completes truthfully and retains more-study, subject choice and repeats',()=>{
 const s=legacyMiss(),a=E.start(s,B,T+2*DAY,id);finish(s,a,T+2*DAY+1,{checkRight:false});assert.equal(a.stage,'done');assert.equal(a.checkCorrect,false);assert.equal(a.retryAnswers.length,1);
 const restored=E.restore(s,B);restored.activeId=a.id;restored.sessions.at(-1).closed=false;assert.ok(E.more(restored,B,T+2*DAY+3));E.stop(restored);assert.ok(E.start(restored,B,T+2*DAY+4,id));E.stop(restored);assert.ok(E.start(restored,B,T+2*DAY+5,'ribosome'));assert.equal(restored.sessions.find(x=>x.id===a.id).checkCorrect,false);
});
test('Persistent mechanism mistakes allow other respiration facets without erasing the need',()=>{
 const s=legacyMiss(),seen=[];for(let i=1;i<=3;i++){const a=E.start(s,B,T+2*i*DAY,id);seen.push(a.questionIndex);finish(s,a,T+2*i*DAY+1,{checkRight:false});}
 assert.deepEqual(seen.slice(0,2),[r.probeIndex,r.laterIndex]);assert.ok(c.probeQuestions.includes(seen[2]));assert.ok(E.matchedChoice(s,c,T+8*DAY));
});
test('Different later application is reserved until due and at least24h after exposure',()=>{
 const s=legacyMiss(),a=E.start(s,B,T+2*DAY,id);finish(s,a,T+2*DAY+1,{right:true,assisted:true});assert.equal(E.matchedChoice(s,c,T+2*DAY+3),null);assert.equal(E.matchedChoice(s,c,T+3*DAY+1),null);assert.equal(E.matchedChoice(s,c,T+4*DAY).index,r.laterIndex);
 for(const mutate of [s=>s.cards[id].due=T+5*DAY,s=>s.cards[id].lastExposure=T+4*DAY-1]){const x=structuredClone(s);mutate(x);assert.equal(E.matchedChoice(x,c,T+4*DAY),null);assert.ok(E.start(x,B,T+4*DAY,id));}
});
test('Only an eligible later unaided exact-skill first answer can reduce the invitation',()=>{
 for(const assisted of [false,true]){const s=legacyMiss(),a=E.start(s,B,T+2*DAY,id);finish(s,a,T+2*DAY+1,{right:true,assisted});assert.equal(a.delayedProbe,!assisted);assert.equal(E.matchedChoice(s,c,T+4*DAY)?.index,assisted?r.laterIndex:undefined);}
});
test('Guest, unknown-index or malformed future evidence cannot create a targeted invitation',()=>{
 for(const mutate of [s=>delete s.sessions[0].questionIndex,s=>s.sessions[0].participant='guest',s=>s.sessions[0].participant='unknown',s=>s.sessions[0].answeredAt=T+5*DAY]){const s=legacyMiss();mutate(s);assert.equal(E.matchedChoice(s,c,T+2*DAY),null);}
});
test('Early opening and newly supplied help cannot earn later retrieval resolution',()=>{
 for(const kind of ['early','help']){const s=legacyMiss(),a=E.start(s,B,T+2*DAY,id);if(kind==='early')a.startedAt=T+3;else E.expose(s,T+2*DAY+1);finish(s,a,T+2*DAY+2,{right:true,assisted:kind==='help'});assert.equal(a.delayedProbe,false);assert.ok(E.matchedChoice(s,c,T+4*DAY));}
});
test('New mechanism misses also withhold broader ATP challenges',()=>{
 const challenge=c.challengeRoutes[0];for(const index of [r.probeIndex,r.supportIndex,r.laterIndex])assert.ok(challenge.relatedIndices.includes(index));
 const s=E.fresh();function prior(index,at,options={}){E.stop(s);const a=E.start(s,B,at,id);a.questionIndex=index;return finish(s,a,at+1,{right:true,...options});}
 prior(1,T,{assisted:true});prior(1,T+8*DAY);prior(1,T+16*DAY);assert.ok(E.challengeChoice(s,c,T+30*DAY));prior(r.probeIndex,T+24*DAY,{right:false});assert.equal(E.challengeChoice(s,c,T+30*DAY),null);
});
