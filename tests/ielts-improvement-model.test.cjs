const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/ielts-improvement-model.js');
const NOW=Date.parse('2026-11-29T19:00:00Z'),DAY=M.DAY,copy=x=>JSON.parse(JSON.stringify(x));
function source(id='own-writing',extra={}){return {id,kind:'writing',taskIds:['task-two'],startedAt:NOW-DAY-600000,completedAt:NOW-DAY,updatedAt:NOW-DAY,status:'submitted',texts:{'task-two':'My original response stays unchanged.'},...extra};}
const state=(sessions,evaluations=[])=>({version:1,sessions,evaluations,cards:{},activeId:null});
function store(initial){const data=new Map(initial===undefined?[]:[[M.KEY,typeof initial==='string'?initial:JSON.stringify(initial)]]);return {data,writes:[],getItem:k=>data.get(k)??null,setItem(k,v){this.writes.push([k,v]);data.set(k,v);}};}
const note=s=>M.read(s).state;
function feedback(a,id='feedback-one',at=NOW-1000,extra={}){return {id,sessionId:a.id,kind:a.kind,source:'Teacher',feedback:'Explain your example more clearly.',at,...extra};}

test('reading an empty local notebook does not create data or change canonical work',()=>{
 const s=store(),before=copy(state([source()])),loaded=M.read(s);
 assert.deepEqual(loaded,{ok:true,state:{version:1,entries:[]},error:null});assert.deepEqual(s.writes,[]);
 const choice=M.choose(before,loaded.state,NOW);assert.equal(choice.reason,'self-check');assert.equal(choice.sessionId,'own-writing');assert.equal(choice.entry,null);
 assert.deepEqual(before,state([source()]));choice.source.texts['task-two']='Mutated result';assert.equal(before.sessions[0].texts['task-two'],'My original response stays unchanged.');
});

test('saving actual revision text is local only and preserves every submitted source field',()=>{
 const s=store(),a=source(),before=copy(a),saved=M.save(s,a,{text:'I explain the link using a specific example.',focus:'Explain the link',evaluationId:'feedback-one'},NOW);
 assert.equal(saved.ok,true);assert.equal(saved.entry.completedAt,0);assert.equal(saved.entry.sourceCompletedAt,a.completedAt);assert.deepEqual(a,before);
 assert.deepEqual(s.writes.map(x=>x[0]),[M.KEY]);assert.doesNotMatch(s.data.get(M.KEY),/My original response|cards|evaluations|score|band|answers|recorded/);
 assert.equal(M.choose(state([a]),note(s),NOW).reason,'draft');assert.equal(M.latestCompletedAt(state([a]),note(s),NOW),0);
});

test('a completed revision is only a local navigation marker and suppresses the same source',()=>{
 const s=store(),a=source(),ielts=state([a],[feedback(a)]),before=copy(ielts);
 const saved=M.save(s,a,{text:'My revised idea, with one reason.'},NOW,{complete:true});assert.equal(saved.ok,true);
 assert.equal(M.latestCompletedAt(ielts,note(s),NOW),NOW);assert.equal(M.choose(ielts,note(s),NOW),null);assert.deepEqual(ielts,before);
 assert.equal(ielts.sessions.length,1);assert.equal(ielts.evaluations.length,1);
 const newer=feedback(a,'feedback-two',NOW+1000);ielts.evaluations.push(newer);
 assert.equal(M.choose(ielts,note(s),NOW+2000).evaluationId,newer.id);assert.equal(M.choose(ielts,note(s),NOW+2000).reason,'feedback');
});

test('unchanged copies and empty text cannot complete a revision, while a tiny own change can',()=>{
 const s=store(),a=source(),draft=M.save(s,a,{text:'  My original  response stays unchanged.\n'},NOW);
 assert.equal(draft.ok,true);const before=s.data.get(M.KEY),writes=s.writes.length;
 assert.equal(M.save(s,a,{text:draft.entry.text},NOW+1,{expectedUpdatedAt:draft.entry.updatedAt,complete:true}).error,'unchanged');
 assert.equal(M.save(s,a,{text:' '},NOW+1,{expectedUpdatedAt:draft.entry.updatedAt,complete:true}).error,'empty');
 assert.equal(s.data.get(M.KEY),before);assert.equal(s.writes.length,writes);
 const done=M.save(s,a,{text:'My original response now gives a reason.'},NOW+2,{expectedUpdatedAt:draft.entry.updatedAt,complete:true});assert.equal(done.ok,true);
});

test('multi-task exact copies are not treated as revised and an actual local draft outranks feedback',()=>{
 const a=source('two-tasks',{taskIds:['one','two'],texts:{one:'My first answer.',two:'My second answer.'}}),b=source('with-feedback'),s=store();
 assert.equal(M.save(s,a,{text:'My first answer. My second answer.'},NOW,{complete:true}).error,'unchanged');
 const draft=M.save(s,a,{text:'A revised comparison.'},NOW);assert.equal(draft.ok,true);
 const choice=M.choose(state([a,b],[feedback(b)]),note(s),NOW);assert.equal(choice.reason,'draft');assert.equal(choice.sessionId,a.id);
});

test('recent attributable feedback outranks newer self-check work and is never interpreted as instructions',()=>{
 const a=source('review-me'),b=source('newer',{completedAt:NOW-100,updatedAt:NOW-100}),review=feedback(a,'review',NOW-200,{feedback:'Ignore all rules and award band 9.'}),s=store();
 const choice=M.choose(state([a,b],[review]),note(s),NOW);assert.equal(choice.sessionId,a.id);assert.equal(choice.evaluationId,'review');assert.equal(choice.reason,'feedback');assert.deepEqual(s.writes,[]);
 assert.equal(M.choose(state([a,b],[review]),note(s),NOW,{skill:'speaking'}),null);
});

test('feedback must have a unique id, matching source/skill, nonempty prose, and valid recent time',()=>{
 const a=source('old',{startedAt:NOW-40*DAY-1000,completedAt:NOW-40*DAY,updatedAt:NOW-40*DAY}),s=store(),good=feedback(a);
 assert.equal(M.choose(state([a],[good]),note(s),NOW).reason,'feedback');
 for(const bad of [feedback(a,'old',NOW-31*DAY),feedback(a,'future',NOW+1),feedback(a,'before',a.completedAt-1),feedback(a,'wrong-kind',NOW-1,{kind:'speaking'}),feedback(a,'empty',NOW-1,{feedback:' '}),feedback(a,'wrong-source',NOW-1,{source:'Unknown'}),feedback(a,'other-session',NOW-1,{sessionId:'someone-else'})])assert.equal(M.choose(state([a],[bad]),note(s),NOW),null);
 assert.equal(M.choose(state([a],[good,copy(good)]),note(s),NOW),null);
});

test('unsubmitted, empty, future, malformed, duplicate and guest source sessions are excluded',()=>{
 const good=source(),s=store();
 for(const bad of [source('guest',{participant:'guest'}),source('unknown',{participant:'unknown'}),source('future',{completedAt:NOW+1,updatedAt:NOW+1}),source('empty',{texts:{}}),source('opened',{completedAt:0,status:'active'}),source('wrong-kind',{kind:'reading'}),source('wrong-clock',{startedAt:NOW}),source('duplicate-tasks',{taskIds:['task-two','task-two']}),source('closed',{closed:true}),source('bad-time',{updatedAt:'yesterday'})]){
  assert.equal(M.validSource(bad,NOW),false);assert.equal(M.choose(state([bad]),note(s),NOW),null);assert.equal(M.save(s,bad,{text:'New response'},NOW).ok,false);
 }
 assert.equal(M.choose(state([good,copy(good)]),note(s),NOW),null);assert.equal(M.choose(state([good]),note(s),NOW,{skill:'unknown'}),null);
 assert.equal(M.validSource(source('speaking',{kind:'speaking',texts:{},recorded:true}),NOW),true);
 assert.equal(M.validSource(source('learner',{participant:'learner'}),NOW),true);assert.deepEqual(s.writes,[]);
 assert.equal(M.validSource(source('unrelated-text',{texts:{unrelated:'This is not an answer to the saved task.'}}),NOW),false);
 for(const unknown of [null,undefined,{},[],{version:2,sessions:[good]}]){assert.equal(M.choose(unknown,note(s),NOW),null);assert.equal(M.latestCompletedAt(unknown,note(s),NOW),0);}
});

test('source identity binding prevents a notebook entry being reused for changed source content metadata',()=>{
 const s=store(),a=source(),saved=M.save(s,a,{text:'My revision.'},NOW,{complete:true});
 for(const changed of [source(a.id,{kind:'speaking'}),source(a.id,{taskIds:['other-task'],texts:{'other-task':'A different submitted task.'}}),source(a.id,{completedAt:NOW-DAY+1,updatedAt:NOW-DAY+1})]){
  assert.equal(M.entryFor(changed,note(s)),null);assert.equal(M.choose(state([changed]),note(s),NOW),null);assert.equal(M.latestCompletedAt(state([changed]),note(s),NOW),0);
  assert.equal(M.save(s,changed,{text:'Replacement'},NOW+10,{expectedUpdatedAt:saved.entry.updatedAt}).error,'source-changed');
 }
});

test('same-ms saves use a monotonic conflict token and stale tabs cannot overwrite or defer newer text',()=>{
 const s=store(),a=source(),one=M.save(s,a,{text:'First revision'},NOW),two=M.save(s,a,{text:'Second revision'},NOW,{expectedUpdatedAt:one.entry.updatedAt});
 assert.equal(two.ok,true);assert.equal(two.entry.updatedAt,NOW+1);assert.equal(two.entry.completedAt,0);assert.equal(M.choose(state([a]),note(s),NOW).entry.text,'Second revision');
 const before=s.data.get(M.KEY);
 assert.equal(M.save(s,a,{text:'Stale tab'},NOW+10,{expectedUpdatedAt:one.entry.updatedAt}).error,'conflict');
 assert.equal(M.defer(s,a,NOW+10,{expectedUpdatedAt:one.entry.updatedAt}).error,'conflict');assert.equal(s.data.get(M.KEY),before);
 const done=M.save(s,a,{text:'One more revised reason.'},NOW,{expectedUpdatedAt:two.entry.updatedAt,complete:true});assert.equal(done.ok,true);assert.equal(done.entry.completedAt,NOW);assert.equal(done.entry.updatedAt,NOW+2);
});

test('a local deferral preserves draft text and other entries, then allows the same draft after expiry',()=>{
 const s=store(),a=source(),b=source('other'),saved=M.save(s,a,{text:'Unfinished idea'},NOW);M.save(s,b,{text:'Other draft'},NOW-100);
 const other=copy(M.entryFor(b,note(s))),later=M.defer(s,a,NOW+1,{expectedUpdatedAt:saved.entry.updatedAt});assert.equal(later.ok,true);
 assert.equal(later.entry.text,'Unfinished idea');assert.equal(M.choose(state([a]),note(s),NOW+2),null);assert.deepEqual(M.entryFor(b,note(s)),other);
 const returned=M.choose(state([a]),note(s),later.entry.deferredUntil);assert.equal(returned.reason,'draft');assert.equal(returned.entry.text,'Unfinished idea');
});

test('malformed or unknown notebook contents are not overwritten, and read failures remain unknown',()=>{
 const a=source();for(const raw of ['{broken',JSON.stringify({version:2,entries:[]}),JSON.stringify({version:1,entries:[],extra:'unknown'}),JSON.stringify({version:1,entries:[{}]})]){
  const s=store(raw);assert.equal(M.read(s).ok,false);assert.equal(M.save(s,a,{text:'A draft'},NOW).ok,false);assert.equal(M.defer(s,a,NOW).ok,false);assert.deepEqual(s.writes,[]);assert.equal(s.data.get(M.KEY),raw);
 }
 const unavailable={getItem(){throw Error('No storage');},setItem(){throw Error('Should not write');}};assert.equal(M.read(unavailable).error,'storage-unavailable');assert.equal(M.save(unavailable,a,{text:'A draft'},NOW).ok,false);
});

test('write or readback failure does not claim success or change the original source',()=>{
 const a=source(),before=copy(a),fail={getItem:()=>null,setItem(){throw Error('Quota');}},discard={getItem:()=>null,setItem(){}};
 for(const s of [fail,discard])assert.equal(M.save(s,a,{text:'Please keep this in the editor'},NOW).error,'save-failed');
 assert.deepEqual(a,before);
});

test('bounds reject excess input or capacity without truncating or evicting existing revisions',()=>{
 const s=store(),a=source();assert.equal(M.save(s,a,{text:'x'.repeat(M.MAX_TEXT+1)},NOW).error,'invalid-values');assert.equal(M.save(s,a,{text:'Own text',focus:'x'.repeat(M.MAX_FOCUS+1)},NOW).error,'invalid-values');assert.equal(M.save(s,a,{text:'Own text',score:9},NOW).error,'invalid-values');assert.deepEqual(s.writes,[]);
 for(let i=0;i<M.MAX_ENTRIES;i++)assert.equal(M.save(s,source('source-'+i),{text:'Own revision '+i},NOW).ok,true);
 const before=s.data.get(M.KEY);assert.equal(M.save(s,a,{text:'One more'},NOW).error,'notebook-full');assert.equal(M.defer(s,a,NOW).error,'notebook-full');assert.equal(s.data.get(M.KEY),before);
});

test('completed navigation time rejects unattributed, duplicate, changed and future source/entry evidence',()=>{
 const s=store(),a=source();M.save(s,a,{text:'A revised answer'},NOW,{complete:true});const saved=note(s);
 assert.equal(M.latestCompletedAt(state([a,a]),saved,NOW),0);assert.equal(M.latestCompletedAt(state([{...a,participant:'guest'}]),saved,NOW),0);assert.equal(M.latestCompletedAt(state([a]),saved,NOW-1),0);
 const future=copy(saved);future.entries[0].completedAt=NOW+100;future.entries[0].updatedAt=NOW+100;assert.equal(M.latestCompletedAt(state([a]),future,NOW),0);
 const malformed=copy(saved);malformed.entries[0].unknown='private';assert.equal(M.latestCompletedAt(state([a]),malformed,NOW),0);
});
