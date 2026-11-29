const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../src/ielts-engine.js'),C=require('../src/ielts-content.js'),L=require('../src/ielts-listening.js');
const R=require('../src/ielts-improvement-model.js');
const NOW=Date.UTC(2026,10,30,12),copy=x=>JSON.parse(JSON.stringify(x));
const question=(id,skill)=>({id,skill,type:'completion',answer:'right'});
const pool=[{id:'prior',questions:[question('q-prior','evidence'),question('q-other','other')]},{id:'neutral',questions:[question('q-neutral','other')]},{id:'matched',questions:[question('q-matched','evidence')]}];
function attempt(state,task,{kind='reading',at=NOW-E.DAY,answers=null}={}){
 const a=E.start(state,{kind,taskIds:[task.id],title:task.title||task.id,mode:'short'},at);
 if(answers){for(const [id,value]of Object.entries(answers))E.answer(state,id,value,at+1);E.submit(state,task.questions,at+2);}
 return a;
}

test('fresh Reading and Listening outrank due repeats without changing the state or drill scheduler',()=>{
 for(const [kind,tasks]of [['reading',C.reading],['listening',L.short]]){
  const state=E.fresh(),prior=attempt(state,tasks[0],{kind,at:NOW-3*E.DAY,answers:{[tasks[0].questions[0].id]:'wrong'}}),before=copy(state);
  assert.equal(E.choose(tasks,state,NOW).id,prior.taskIds[0],'legacy due-first choice still works');
  assert.notEqual(E.chooseFresh(tasks,state,NOW).id,prior.taskIds[0]);
  assert.deepEqual(state,before);
 }
});

test('opened tasks and saved question exposure are excluded before calling a set fresh',()=>{
 const state=E.fresh();attempt(state,pool[0]);
 assert.equal(E.chooseFresh(pool,state,NOW).id,'neutral');
 state.sessions[0].taskIds=['older-task-id'];state.sessions[0].answers={'q-prior':'saved choice'};
 assert.equal(E.chooseFresh(pool,state,NOW).id,'neutral','a renamed set with a saved question is still exposed');
 state.sessions[0].answers={};state.sessions[0].completedAt=NOW-1000;
 state.sessions[0].results=[{id:'q-prior',at:NOW-2000}];
 assert.equal(E.chooseFresh(pool,state,NOW).id,'neutral','question results also preserve exposure');
});

test('guest, ambiguous duplicate, malformed and future sessions do not establish learner exposure',()=>{
 const base=E.fresh();attempt(base,pool[0]);
 const variants=[
  state=>{state.sessions[0].participant='guest';},
  state=>{state.sessions[0].participant=null;},
  state=>{state.sessions[0].paper=true;},
  state=>{state.sessions[0].id='trial-synthetic-reading';},
  state=>{state.sessions.push(copy(state.sessions[0]));},
  state=>{state.sessions[0].startedAt=NOW+1;},
  state=>{state.sessions[0].updatedAt=NOW+1;},
  state=>{state.sessions[0].completedAt=NOW+1;},
  state=>{state.sessions[0].completedAt=state.sessions[0].startedAt-1;},
  state=>{state.sessions[0].answers=null;},
  state=>{state.sessions[0].taskIds.push('prior');},
 ];
 for(const mutate of variants){const state=copy(base);mutate(state);const before=copy(state);assert.equal(E.chooseFresh(pool,state,NOW).id,'prior');assert.deepEqual(state,before);}
 const orphan=E.fresh();orphan.cards['q-prior']={lastAt:NOW-E.DAY,due:NOW-1};
 assert.equal(E.chooseFresh(pool,orphan,NOW).id,'prior','unattributed cards cannot stand in for learner history');
});

test('only recent nonblank wrong first-recorded answers steer the unseen set',()=>{
 const state=E.fresh();attempt(state,pool[0],{answers:{'q-prior':'wrong','q-other':'right'}});
 assert.equal(E.chooseFresh(pool,state,NOW).id,'matched');
 const variants=[
  s=>{s.sessions[0].results[0].blank=true;},
  s=>{s.sessions[0].answers['q-prior']='';},
  s=>{s.sessions[0].results[0].repeated=true;},
  s=>{delete s.sessions[0].results[0].repeated;},
  s=>{s.sessions[0].results[0].correct=true;},
  s=>{s.sessions[0].results[0].at=NOW+1;},
  s=>{s.sessions[0].results.push(copy(s.sessions[0].results[0]));},
  s=>{const a=s.sessions[0];for(const key of ['startedAt','updatedAt','completedAt'])a[key]-=22*E.DAY;for(const r of a.results)r.at-=22*E.DAY;},
 ];
 for(const mutate of variants){const s=copy(state);mutate(s);assert.equal(E.chooseFresh(pool,s,NOW).id,'neutral');}
});

test('a later repeated mistake cannot replace the first correct or blank answer as a baseline',()=>{
 for(const firstAnswer of ['right','']){
  const state=E.fresh();attempt(state,pool[0],{at:NOW-2*E.DAY,answers:{'q-prior':firstAnswer,'q-other':'right'}});
  const repeat=attempt(state,pool[0],{answers:{'q-prior':'wrong','q-other':'right'}});
  repeat.results[0].repeated=false; // Even a stale saved flag cannot redefine the first result.
  state.sessions.reverse();
  assert.equal(E.chooseFresh(pool,state,NOW).id,'neutral');
 }
});

test('exhaustion keeps selecting least recently exposed tasks without marking another completion',()=>{
 const state=E.fresh();for(let i=0;i<pool.length;i++)attempt(state,pool[i],{at:NOW-(4-i)*E.DAY});
 const before=copy(state);assert.equal(E.chooseFresh(pool,state,NOW).id,'prior');assert.deepEqual(state,before);
 attempt(state,pool[0],{at:NOW-1000});assert.equal(E.chooseFresh(pool,state,NOW).id,'neutral');
 assert.equal(state.sessions.filter(a=>a.completedAt).length,0);
 assert.equal(E.chooseFresh([],state,NOW),undefined);
});

// Execute the real handlers against synthetic storage. This does not exercise
// a physical browser, microphone or provider, and contains no learner data.
async function screen({kind='reading',initial=E.fresh(),search='?guided=1&skill='+kind,notebook=null}={}){
 const rows=new Map([[E.KEY,JSON.stringify(initial)]]),localRows=new Map(notebook?[[R.KEY,JSON.stringify(notebook)]]:[]),nodes=new Map(),events={};let url=new URL('https://example.test/ielts.html'+search);
 const node=id=>({id,innerHTML:'',textContent:'',events:{},focus(){},scrollIntoView(){},querySelector(){return null;},querySelectorAll(){return [];},addEventListener(type,fn){this.events[type]=fn;}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id);},main=get('english-main');
 class Clock extends Date{static now(){return NOW;}}
 const context={IELTSEngine:{...E,start:(s,args)=>E.start(s,args,NOW),resume:(s,id)=>E.resume(s,id,NOW),pause:s=>E.pause(s,NOW),chooseFresh:(items,s)=>E.chooseFresh(items,s,NOW)},IELTS_CONTENT:C,IELTS_LISTENING:L,IELTSImprovementModel:R,
  localStorage:{getItem:key=>localRows.get(key)||null,setItem:(key,value)=>localRows.set(key,value)},
  StudySync:{storage:{getItem:key=>rows.get(key)||null,setItem:(key,value)=>rows.set(key,value)},subscribe(){}},
  IELTSAudioStorage:{createRecordingStore:()=>({purgeExpired:async()=>{},record:async()=>null,keys:async()=>[]})},
  document:{hidden:false,activeElement:null,getElementById:get,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}},navigator:{},
  location:{get search(){return url.search;},get hash(){return url.hash;},set hash(value){url.hash=value;events.hashchange?.();}},history:{replaceState(_s,_t,path){url=new URL(path,url);}},
  Date:Clock,Intl,URL,URLSearchParams,setInterval(){},setTimeout(){return 1;},clearTimeout(){},addEventListener(type,fn){events[type]=fn;},removeEventListener(){}};
 context.window=context;await vm.runInNewContext(fs.readFileSync(require.resolve('../src/ielts.js'),'utf8'),context);
 return {main,state:()=>JSON.parse(rows.get(E.KEY)),async click(action,data={}){await main.events.click({target:{closest:()=>({dataset:{action,...data}})}});}};
}

test('guided Reading and Listening open an unexposed set while retaining exact choice and full sections',async()=>{
 for(const [kind,tasks,full]of [['reading',C.reading,C.readingFull.passages],['listening',L.short,L.full.parts]]){
  const initial=E.fresh(),prior=attempt(initial,tasks[0],{kind,at:NOW-3*E.DAY,answers:{[tasks[0].questions[0].id]:'wrong'}}),before=copy(prior),h=await screen({kind,initial});
  const opened=E.active(h.state());assert.notEqual(opened.taskIds[0],prior.taskIds[0]);assert.equal(opened.timed,false);
  assert.deepEqual(opened.answers,{});assert.deepEqual(opened.audioProgress,{});assert.deepEqual(h.state().sessions[0],before);
  await h.click('start',{kind,id:prior.taskIds[0]});assert.deepEqual(E.active(h.state()).taskIds,prior.taskIds);
  await h.click('start',{kind,mode:'full'});assert.deepEqual(E.active(h.state()).taskIds,full.map(t=>t.id));assert.equal(E.active(h.state()).timed,true);
 }
});

test('guided exhausted banks still start another attempt and guided saved work is resumed first',async()=>{
 for(const [kind,tasks]of [['reading',C.reading],['listening',L.short]]){
  const initial=E.fresh();for(let i=0;i<tasks.length;i++)attempt(initial,tasks[i],{kind,at:NOW-(tasks.length+2-i)*E.DAY,answers:{[tasks[i].questions[0].id]:'wrong'}});
  const prior=copy(initial.sessions),h=await screen({kind,initial});assert.equal(h.state().sessions.length,tasks.length+1);assert.equal(E.active(h.state()).completedAt,0);assert.deepEqual(h.state().sessions.slice(0,-1),prior);
  const saved=E.active(h.state());saved.answers[tasks[0].questions[0].id]='A saved answer';saved.audioProgress[saved.taskIds[0]]={position:42,started:true};
  const withDraft=h.state();withDraft.sessions[withDraft.sessions.length-1]=saved;
  const resumed=await screen({kind,initial:withDraft});assert.equal(resumed.state().sessions.length,withDraft.sessions.length);assert.equal(E.active(resumed.state()).id,saved.id);
  assert.deepEqual(E.active(resumed.state()).answers,saved.answers);assert.deepEqual(E.active(resumed.state()).audioProgress,saved.audioProgress);
 }
});

test('Speaking gives an aloud practice routine and states that in-app feedback cannot hear audio',async()=>{
 const h=await screen({kind:'speaking'}),a=E.active(h.state());
 assert.match(h.main.innerHTML,/Note a few keywords, then speak aloud/);assert.match(h.main.innerHTML,/listen back and choose one explanation/);
 assert.match(h.main.innerHTML,/does not listen to recordings or assess pronunciation or spoken fluency/);
 assert.match(h.main.innerHTML,/You can submit it on its own/);assert.equal(a.recorded,undefined);assert.deepEqual(a.texts,{});
});

test('explicit next practice bypasses an old optional self-review but keeps saved production and exact reviews',async()=>{
 for(const kind of ['writing','speaking']){
  const initial=E.fresh(),writing=C.writing.find(t=>t.kind==='task2');let original;
  for(const [i,[skill,t]]of [['writing',writing],['speaking',C.speaking[0]],['reading',C.reading[0]],['listening',L.short[0]]].entries()){
   const a=attempt(initial,t,{kind:skill,at:NOW-(4-i)*E.DAY,answers:t.questions?{[t.questions[0].id]:'wrong'}:null});
   if(!t.questions){a.texts[t.id]='My own earlier answer with a point to explain.';E.submit(initial,[],a.startedAt+2);}
   if(skill===kind)original=a;
  }
  const before=copy(original),legacy=await screen({kind,initial});
  assert.match(legacy.main.innerHTML,/Make one useful change/);assert.equal(legacy.state().sessions.length,4);
  const next=await screen({kind,initial,search:'?guided=1&skill='+kind+'&practice=next'});
  assert.equal(E.active(next.state()).kind,kind);assert.equal(E.active(next.state()).completedAt,0);assert.notEqual(E.active(next.state()).id,original.id);
  assert.equal(next.state().sessions.length,5);assert.deepEqual(next.state().sessions.find(a=>a.id===original.id),before);
  for(const worked of [false,true]){
   const saved=copy(initial),a=attempt(saved,kind==='writing'?writing:C.speaking[0],{kind,at:NOW-1000});
   if(worked)a.texts[a.taskIds[0]]='My unfinished own answer';
   const resumed=await screen({kind,initial:saved,search:'?guided=1&skill='+kind+'&practice=next'});
   assert.equal(resumed.state().sessions.length,5);assert.equal(E.active(resumed.state()).id,a.id);assert.deepEqual(E.active(resumed.state()).texts,a.texts);
  }
  const exact=await screen({kind,initial,search:'?guided=1&session='+original.id+'&review=1&practice=next#improve'});
  assert.match(exact.main.innerHTML,/Make one useful change/);assert.deepEqual(exact.state(),initial);
 }
});
