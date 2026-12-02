const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/ielts-engine.js'),C=require('../src/ielts-content.js');
const NOW=Date.UTC(2026,11,3,12),copy=x=>JSON.parse(JSON.stringify(x));
function open(state,task,kind,at=NOW-E.DAY,options={}){
 return E.start(state,{kind,taskIds:[task.id],title:task.title,mode:'short',...options},at);
}
function choose(pool,state,kind,extra={}){return E.chooseProduction(pool,state,{kind,now:NOW,...extra});}

test('Writing and Speaking prefer unexposed prompts over submitted, worked and opened-only attempts without changing work',()=>{
 for(const [kind,pool]of [['writing',C.writing],['speaking',C.speaking]]){
  const state=E.fresh(),first=open(state,pool[0],kind,NOW-3*E.DAY);
  first.texts[pool[0].id]='Synthetic original response.';E.submit(state,[],NOW-3*E.DAY+1);
  const second=open(state,pool[1],kind,NOW-E.DAY);second.texts[pool[1].id]='Synthetic unfinished response.';
  const before=copy(state),result=choose(pool,state,kind);
  assert.equal(result.task.id,pool[2].id);assert.equal(result.repeated,false);assert.equal(result.exposedAt,0);assert.equal(result.exhausted,false);
  assert.deepEqual(state,before);
  second.texts={};second.status='empty';state.activeId=null;
  assert.equal(choose(pool,state,kind).task.id,pool[2].id,'even an empty submitted opening is exposure, not learning');
 }
});

test('all Writing subtypes are available, while explicit subtype and caller pool stay matched',()=>{
 const state=E.fresh(),task1=C.writing.filter(t=>t.kind==='task1'),task2=C.writing.filter(t=>t.kind==='task2');
 for(const t of task1)open(state,t,'writing',NOW-2*E.DAY);
 assert.equal(choose(C.writing,state,'writing').task.id,task2[0].id);
 assert.equal(choose(C.writing,state,'writing',{taskKind:'task1'}).task.kind,'task1');
 assert.equal(choose(C.writing,state,'writing',{taskKind:'task2'}).task.id,task2[0].id);
 const different=task2.slice(1);assert.equal(choose(different,state,'writing',{taskKind:'task2'}).task.id,different[0].id);
 assert.equal(choose(task1,state,'writing',{taskKind:'task2'}),null);
 assert.equal(choose(C.writing,state,'speaking'),null);
 assert.equal(choose(C.speaking,state,'speaking',{taskKind:'task1'}),null);
});

test('exhausted production pools continue indefinitely with seen labels and least-recent exposure, without grading or rewriting originals',()=>{
 for(const [kind,pool]of [['writing',C.writing.filter(t=>t.kind==='task2')],['speaking',C.speaking]]){
  const state=E.fresh(),frozen=[];
  for(let i=0;i<12;i++){
   const now=NOW+i*1000,result=E.chooseProduction(pool,state,{kind,now});
   assert.ok(result);assert.equal(result.task.id,pool[i%pool.length].id);
   assert.equal(result.repeated,i>=pool.length);assert.equal(result.exhausted,i>=pool.length);
   const a=open(state,result.task,kind,now);a.texts[result.task.id]='Synthetic own response '+i;E.submit(state,[],now+1);
   frozen.push(copy(a));
  }
  assert.deepEqual(state.sessions,frozen);assert.deepEqual(state.evaluations,[]);assert.deepEqual(state.cards,{});
  assert.equal(state.sessions.length,12);
 }
});

test('opened-only exhaustion is marked seen practice without claiming any completed work',()=>{
 const state=E.fresh(),pool=C.speaking;
 for(const [i,t]of pool.entries())open(state,t,'speaking',NOW-(pool.length-i)*E.DAY);
 const before=copy(state),result=choose(pool,state,'speaking');
 assert.equal(result.task.id,pool[0].id);assert.equal(result.repeated,true);assert.equal(result.exhausted,true);
 assert.equal(result.exposedAt,before.sessions[0].updatedAt);
 assert.equal(state.sessions.filter(a=>a.completedAt).length,0);assert.deepEqual(state,before);
});

test('guest, unconfirmed, duplicate, paper, future and malformed attempts cannot steer production prompts',()=>{
 const base=E.fresh(),pool=C.writing.filter(t=>t.kind==='task2');open(base,pool[0],'writing');
 const variants=[
  s=>{s.sessions[0].participant='guest';},s=>{s.sessions[0].participant='unknown';},s=>{s.sessions[0].participant=null;},
  s=>{s.sessions.push(copy(s.sessions[0]));},s=>{s.sessions[0].paper=true;},s=>{s.sessions[0].id='trial-55bc072e-c425-49c5-b007-62e90c5c4dc2';},
  s=>{s.sessions[0].kind='speaking';},s=>{s.sessions[0].startedAt=NOW+1;},s=>{s.sessions[0].updatedAt=NOW+1;},
  s=>{s.sessions[0].updatedAt=s.sessions[0].startedAt-1;},s=>{s.sessions[0].completedAt=NOW+1;},
  s=>{s.sessions[0].completedAt=s.sessions[0].startedAt-1;},s=>{s.sessions[0].completedAt=s.sessions[0].updatedAt+1;},
  s=>{delete s.sessions[0].completedAt;},s=>{s.sessions[0].taskIds.push(pool[0].id);},s=>{s.sessions[0].taskIds=[null];},
  s=>{s.sessions[0].texts=null;},s=>{s.sessions[0].texts[pool[0].id]=42;}
 ];
 for(const mutate of variants){const state=copy(base);mutate(state);const before=copy(state),result=choose(pool,state,'writing');
  assert.equal(result.task.id,pool[0].id);assert.equal(result.repeated,false);assert.deepEqual(state,before);
 }
 for(const participant of ['learner','hendrik']){const state=copy(base);state.sessions[0].participant=participant;assert.equal(choose(pool,state,'writing').task.id,pool[1].id);}
});

test('timed, paused, closed and empty openings remain exposure but selection never resumes a clock or starts a session',()=>{
 const pool=C.speaking;
 for(const status of ['active','paused','empty','closed']){
  const state=E.fresh(),a=open(state,pool[0],'speaking',NOW-E.DAY,{mode:'full'});a.status=status;a.closed=status==='closed';
  const before=copy(state);assert.equal(choose(pool,state,'speaking').task.id,pool[1].id);assert.deepEqual(state,before);
 }
});

test('cards, feedback and scores cannot stand in for attributed production exposure; invalid pools return no selection',()=>{
 const state=E.fresh(),pool=C.writing;
 state.cards[pool[0].id]={due:NOW-1,lastAt:NOW-2};state.evaluations=[{sessionId:'not-an-attempt',band:9,at:NOW-1}];
 const before=copy(state);assert.equal(choose(pool,state,'writing').task.id,pool[0].id);assert.deepEqual(state,before);
 assert.equal(choose([],state,'writing'),null);assert.equal(choose(null,state,'writing'),null);
 assert.equal(choose([pool[0],copy(pool[0])],state,'writing'),null);
 assert.equal(choose(pool,state,'reading'),null);assert.equal(choose(pool,state,'writing',{taskKind:'invalid'}),null);
 assert.equal(choose(pool,state,'writing',{now:NaN}),null);
});
