const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=require('../src/ielts-improvement-model.js');
const FeedbackUI=require('../src/ielts-feedback-ui.js'),FeedbackContract=require('../src/ielts-feedback-contract.js');
const E=require('../src/ielts-engine.js'),C=require('../src/ielts-content.js'),L=require('../src/ielts-listening.js');
const NOW=Date.UTC(2026,10,16,21),copy=x=>JSON.parse(JSON.stringify(x));
const SCRIPT=fs.readFileSync(require.resolve('../src/ielts.js'),'utf8');

// Executes the actual IELTS UI handlers and engine with simulated DOM nodes.
// It does not claim physical-device rendering, speech, microphone or browser QA.
async function screen({search='',hash='',initial=null,medicalNext,encouragement,practiceCue,notebook=null,revisionModel=true,localWritesFail=false,localReadsFail=false,directTransport=null,clock=NOW}={}){
 const rows=new Map(initial===null?[]:[[E.KEY,typeof initial==='string'?initial:JSON.stringify(initial)]]),writes=[],events={},subscribers={},nodes=new Map();
 const localRows=new Map(notebook===null?[]:[[R.KEY,typeof notebook==='string'?notebook:JSON.stringify(notebook)]]),localWrites=[],copied=[];
 const localStore={getItem(key){if(localReadsFail)throw Error('storage denied');return localRows.get(key)||null;},setItem(key,value){if(localWritesFail)throw Error('storage full');localWrites.push(key);localRows.set(key,value);}};
 let url=new URL('https://example.test/study-pocket/ielts.html'+search+hash);
 const directMounts=[];let reviewSequence=0;
 const node=id=>({id,innerHTML:'',textContent:'',events:{},focus(){},scrollIntoView(options){this.scrolls=(this.scrolls||[]).concat(options);},insertAdjacentHTML(){},querySelector(selector){if(!directTransport)return null;const key=id+':'+selector;if(!nodes.has(key))nodes.set(key,node(key));return nodes.get(key);},querySelectorAll(){return [];},addEventListener(type,fn){this.events[type]=fn;},removeEventListener(type,fn){if(this.events[type]===fn)delete this.events[type];}});
 const main=node('english-main');nodes.set('english-main',main);
 const store={getItem:key=>rows.get(key)||null,setItem(key,value){writes.push(key);rows.set(key,value);}};
 const location={get search(){return url.search;},get hash(){return url.hash;},set hash(value){url.hash=value;events.hashchange?.();}};
 class Clock extends Date{static now(){return clock;}}
 const engine={...E,start:(s,args)=>E.start(s,args,clock),resume:(s,id)=>E.resume(s,id,clock),pause:s=>E.pause(s,clock),submit:(s,q,now,timed)=>E.submit(s,q,now??clock,timed),edit:(s,k,v)=>E.edit(s,k,v,clock)};
 const context={IELTSImprovementModel:revisionModel?R:undefined,localStorage:localStore,IELTSEngine:engine,IELTS_CONTENT:C,IELTS_LISTENING:L,MedicalNext:medicalNext,StudyEncouragement:encouragement,
  StudySync:{storage:store,subscribe(key,fn){subscribers[key]=fn;}},
  ...(directTransport?{PocketSync:{reviewIELTS:directTransport},IELTSFeedbackContract:FeedbackContract,IELTSFeedbackUI:{...FeedbackUI,mount(options){const api=FeedbackUI.mount({...options,now:()=>NOW,makeId:()=>`synthetic-integrated-${++reviewSequence}`});directMounts.push(api);return api;}}}:{}),
  IELTSAudioStorage:{createRecordingStore(){return {purgeExpired:async()=>{},record:async()=>null,keys:async()=>[]};}},
  document:{hidden:false,activeElement:null,getElementById(id){if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id);},querySelectorAll(){return [];},querySelector(){return null;},addEventListener(){},dispatchEvent(){return true;}},
  location,history:{replaceState(_s,_t,path){url=new URL(path,url);}},navigator:{clipboard:{async writeText(text){copied.push(text);}}},Date:Clock,Intl,URL,URLSearchParams,Blob,
  setInterval(fn,ms){if(ms===1000)events.tick=fn;},clearTimeout(){},setTimeout(){return 1;},addEventListener(type,fn){events[type]=fn;},removeEventListener(){}};
 // Model the browser replacing child nodes and losing textarea focus on a
 // whole-session redraw. Editing just the cue leaves its siblings intact.
 let markup='';
 Object.defineProperty(main,'innerHTML',{get:()=>markup,set(html){
  markup=html;
  if(nodes.get('speaking-text')===context.document.activeElement)context.document.activeElement=null;
  for(const id of ['speaking-text','en-speaking-cue'])nodes.delete(id);
  const field=html.match(/<textarea id="speaking-text"[^>]*data-text="([^"]+)"[^>]*>([^<]*)<\/textarea>/);
  if(field)nodes.set('speaking-text',{...node('speaking-text'),dataset:{text:field[1]},value:field[2],matches:s=>s.includes('textarea')});
  const cue=html.match(/id="en-speaking-cue" data-session="([^"]+)" data-task="([^"]+)"/);
  if(cue)nodes.set('en-speaking-cue',{...node('en-speaking-cue'),dataset:{session:cue[1],task:cue[2]}});
 }});
 context.window=context;
 context.PracticeCue=practiceCue;
 await vm.runInNewContext(SCRIPT,context,{filename:'ielts.js'});
 return {main,rows,writes,nodes,directMounts,
  tickAt(now){clock=now;events.tick();},focusTranscript(){return context.document.activeElement=nodes.get('speaking-text');},focused:()=>context.document.activeElement,
  async reviewClick(action,editor=false,focusMode){const holder=nodes.get(editor?'en-direct-revision-feedback':'en-direct-feedback');return holder.events.click?.({target:{closest:()=>({dataset:{reviewAction:action,reviewFocusMode:focusMode}})}});},
  reviewNode(selector,editor=false){return nodes.get(editor?'en-direct-revision-feedback':'en-direct-feedback').querySelector(selector);},localRows,localWrites,copied,localStore,failLocalWrites(value=true){localWritesFail=value;},notebook:()=>JSON.parse(localRows.get(R.KEY)||'null'),state:()=>JSON.parse(rows.get(E.KEY)||'null'),url:()=>url,
  async click(action,data={}){await main.events.click({target:{closest:selector=>selector==='button[data-action]'?{dataset:{action,...data}}:null}});},
  focusRevision(field='text'){context.document.activeElement={matches:selector=>selector==='[data-revision-field]'||selector==='input,textarea,select'};},blur(){context.document.activeElement=null;},
  revisionInput(field,value){const el=context.document.getElementById(field==='text'?'en-revision-text':'en-revision-focus');el.value=value;main.events.input({target:{dataset:{revisionField:field},value}});},
  input(taskId,value){main.events.input({target:{dataset:{text:taskId},value}});},
  answer(questionId,value){main.events.input({target:{dataset:{question:questionId},value}});},
  sync(state){subscribers[E.KEY](state);},windowEvent(name,extra={}){const event={preventDefault(){this.prevented=true;},returnValue:'',...extra};events[name]?.(event);return event;},active(){const s=this.state();return s?.sessions.find(a=>a.id===s.activeId)||null;}};
}
function attempt(state,kind,extra={}){
 const task=kind==='writing'?C.writing.find(t=>t.kind==='task2'):kind==='speaking'?C.speaking[0]:C.reading[0];
 return E.start(state,{kind,taskIds:[task.id],title:'Synthetic '+kind,minutes:8,mode:'short',...extra},NOW-60000);
}

test('guided Writing opens one original short task without submitting, writing or assigning a band',async()=>{
 const h=await screen({search:'?guided=1&skill=writing'}),s=h.state(),a=h.active();
 assert.equal(s.sessions.length,1);assert.equal(a.kind,'writing');assert.equal(a.mode,'short');assert.equal(a.timed,false);
 assert.deepEqual(a.texts,{});assert.equal(a.completedAt,0);assert.deepEqual(s.evaluations,[]);
 assert.match(h.url().search,/session=/);assert.equal(h.url().hash,'#session');
 assert.match(h.main.innerHTML,/This short block/);assert.match(h.main.innerHTML,/will not establish a Writing band/);
 assert.ok(h.writes.every(k=>k===E.KEY));
});

test('guided Speaking offers a short Part2 response with optional audio and no microphone request',async()=>{
 const h=await screen({search:'?guided=1&skill=speaking'}),a=h.active();
 assert.equal(a.kind,'speaking');assert.equal(a.part,2);assert.equal(a.phase,'prep');assert.equal(a.timed,false);
 assert.equal(a.recorded,undefined);assert.deepEqual(a.texts,{});
 assert.match(h.main.innerHTML,/Optional recording · listen back or share for outside feedback/);assert.match(h.main.innerHTML,/submit it on its own/);
 assert.equal(h.state().sessions.length,1);
});

test('the home recommendation replaces yesterday’s empty Speaking opening with an unseen prompt and a full prep minute',async()=>{
 const plan=require('../src/medical-plan.js'),state=E.fresh();
 // Both openings fall on the same UTC date, on opposite sides of midnight in Tallinn.
 const clock=Date.UTC(2026,11,13,22,1),beforeMidnight=clock-120000;
 const writing=E.start(state,{kind:'writing',taskIds:[C.writing[0].id],mode:'short'},clock-E.DAY);
 writing.texts[writing.taskIds[0]]='Synthetic writing sample.';E.submit(state,[],clock-E.DAY+1000);
 const original=copy(writing);
 const old=E.start(state,{kind:'speaking',taskIds:[C.speaking[0].id],mode:'short',part:2},beforeMidnight);
 const {primary}=plan.build({[E.KEY]:state},clock),search=new URL(primary.href,'https://example.test/').search;
 assert.equal(primary.skill,'speaking');assert.match(search,/practice=next/);
 const h=await screen({initial:state,search,clock}),a=h.active();
 assert.notEqual(a.id,old.id);assert.notEqual(a.taskIds[0],old.taskIds[0]);assert.equal(a.phase,'prep');
 assert.equal(a.phaseDeadline,clock+60000);assert.match(h.main.innerHTML,/prepare for one minute/);
 assert.deepEqual(h.state().sessions[0],original);assert.equal(h.state().sessions[1].completedAt,0);
 assert.equal(h.state().sessions[1].startedAt,beforeMidnight);assert.deepEqual(h.state().sessions[1].taskIds,old.taskIds);
 // A repeat tap on the home suggestion or a reload of its resulting link stays on that prep clock.
 for(const link of [{search},h.url()]){
  const again=await screen({initial:h.state(),search:link.search,hash:link.hash,clock:clock+15000});
  assert.equal(again.active().id,a.id);assert.equal(again.active().phaseDeadline,a.phaseDeadline);assert.equal(again.state().sessions.length,3);
 }
});

test('after all speaking prompts have been opened, a next-day repeat is labelled and still gets its prep minute',async()=>{
 const state=E.fresh(),search='?guided=1&skill=speaking&practice=next';
 for(const [i,t] of C.speaking.entries()){
  E.start(state,{kind:'speaking',taskIds:[t.id],mode:'short',part:2},NOW-2*E.DAY+i*1000);
 }
 const h=await screen({search,initial:state}),a=h.active();
 assert.equal(a.phase,'prep');assert.equal(a.phaseDeadline,NOW+60000);assert.match(h.main.innerHTML,/opened this task before/);
 assert.equal(h.state().sessions.length,C.speaking.length+1);assert.ok(h.state().sessions.every(x=>!x.completedAt));
 const reload=await screen({search:h.url().search,hash:h.url().hash,initial:h.state(),clock:NOW+5000});
 assert.equal(reload.active().id,a.id);assert.equal(reload.state().sessions.length,h.state().sessions.length);
});

test('next production preserves worked drafts and recordings, explicit resumes, old links and selected subtypes',async()=>{
 for(const kind of ['writing','speaking']){
  const state=E.fresh(),pool=kind==='writing'?C.writing:C.speaking,search='?guided=1&skill='+kind;
  const old=E.start(state,{kind,taskIds:[pool[0].id],mode:'short'},NOW-2*E.DAY);
  E.pause(state,old.startedAt+10000);
  for(const link of [search,search+'&practice=next&session='+old.id]){
   const exact=await screen({search:link,initial:state});
   assert.equal(exact.active().id,old.id);assert.equal(exact.state().sessions.length,1);
  }
  const next=await screen({search:search+'&practice=next'+(kind==='writing'?'&taskkind=task2':'&part=3'),initial:state});
  assert.notEqual(next.active().taskIds[0],old.taskIds[0]);
  if(kind==='writing')assert.equal(pool.find(t=>t.id===next.active().taskIds[0]).kind,'task2');
  else assert.equal(next.active().phase,'part3');
  if(kind==='writing')old.texts[old.taskIds[0]]='A saved paragraph in progress.';
  else old.recorded=true;
  const kept=await screen({search:search+'&practice=next',initial:state});
  assert.equal(kept.active().id,old.id);assert.deepEqual(kept.active().texts,old.texts);assert.equal(kept.active().recorded,old.recorded);
  assert.equal(kept.state().sessions.length,1);
 }
});

test('explicit new production bypasses a worked draft without changing its words or requiring review',async()=>{
 for(const kind of ['writing','speaking']){
  const state=E.fresh(),draft=attempt(state,kind);draft.texts[draft.taskIds[0]]='My own saved unfinished words.';
  const before=copy(draft),h=await screen({search:'?guided=1&skill='+kind+'&practice=new',initial:state}),next=h.active();
  assert.notEqual(next.id,draft.id);assert.notEqual(next.taskIds[0],draft.taskIds[0]);assert.equal(next.timed,false);assert.equal(next.completedAt,0);assert.deepEqual(next.texts,{});
  const kept=h.state().sessions.find(a=>a.id===draft.id);assert.equal(kept.status,'paused');assert.deepEqual(kept.texts,before.texts);assert.deepEqual(kept.taskIds,before.taskIds);assert.equal(kept.startedAt,before.startedAt);assert.equal(kept.completedAt,0);
  assert.match(h.url().search,/session=/);assert.doesNotMatch(h.url().search,/practice=new/);
  const reload=await screen({search:h.url().search,hash:h.url().hash,initial:h.state()});assert.equal(reload.state().sessions.length,2);assert.equal(reload.active().id,next.id);
 }
});

test('default new Writing includes unexposed Task1 while explicit subtype, prompt and Speaking part remain honoured',async()=>{
 const state=E.fresh();for(const t of C.writing.filter(t=>t.kind==='task2')){const a=attempt(state,'writing',{taskIds:[t.id]});a.texts[t.id]='Saved partial response.';E.pause(state,NOW-1000);}
 const fresh=await screen({search:'?guided=1&skill=writing&practice=new',initial:state});assert.equal(C.writing.find(t=>t.id===fresh.active().taskIds[0]).kind,'task1');
 const explicit=await screen({search:'?guided=1&skill=writing&practice=new&taskkind=task2',initial:state});assert.equal(C.writing.find(t=>t.id===explicit.active().taskIds[0]).kind,'task2');assert.match(explicit.main.innerHTML,/opened this task before/);
 const chosen=C.writing.find(t=>t.kind==='task2');await fresh.click('start',{kind:'writing',taskkind:'task2',id:chosen.id});assert.deepEqual(fresh.active().taskIds,[chosen.id]);
 const speaking=await screen({search:'?guided=1&skill=speaking&practice=new&part=3'});assert.equal(speaking.active().part,3);assert.equal(speaking.active().phase,'part3');assert.equal(speaking.active().timed,false);
});

test('opened production prompts are labelled repeats after exhaustion and never stop further voluntary attempts',async()=>{
 for(const kind of ['writing','speaking']){
  const state=E.fresh(),pool=kind==='writing'?C.writing:C.speaking;
  for(const t of pool){const a=attempt(state,kind,{taskIds:[t.id]});E.pause(state,NOW-1000);}
  const before=copy(state),h=await screen({search:'?guided=1&skill='+kind+'&practice=new',initial:state});assert.match(h.main.innerHTML,/opened this task before/);
  for(let i=0;i<4;i++){await h.click('start',{kind});assert.ok(h.active());assert.equal(h.active().completedAt,0);assert.match(h.main.innerHTML,/practise it again or choose another task/);}
  assert.equal(h.state().sessions.length,before.sessions.length+5);assert.equal(h.state().sessions.filter(a=>a.completedAt).length,0);assert.deepEqual(h.state().evaluations,[]);
  for(const old of before.sessions)assert.deepEqual(h.state().sessions.find(a=>a.id===old.id).texts,old.texts);
 }
});

test('guided Reading and Listening open original short samples without playing audio or submitting answers',async()=>{
 for(const kind of ['reading','listening']){
  const h=await screen({search:'?guided=1&skill='+kind}),a=h.active();
  assert.equal(a.kind,kind);assert.equal(a.mode,'short');assert.equal(a.timed,false);assert.equal(a.completedAt,0);
  assert.deepEqual(a.answers,{});assert.deepEqual(a.audioProgress,{});assert.equal(h.state().sessions.length,1);
  const source=(kind==='reading'?C.reading:L.short).find(t=>t.id===a.taskIds[0]);assert.ok(source);
  h.answer(source.questions[0].id,source.questions[0].answer);await h.click('submit');
  const result=h.state().sessions[0];assert.equal(result.total,source.questions.length);assert.equal(result.score,1);
  assert.equal(result.results.filter(r=>r.blank).length,source.questions.length-1);
  assert.match(h.main.innerHTML,/My next study step/);assert.match(h.main.innerHTML,/not calibrated to IELTS bands/);
  assert.equal(h.state().sessions.length,1);
 }
});

test('guided Reading restores selected answers and guided Listening preserves playback position',async()=>{
 for(const kind of ['reading','listening']){
  const state=E.fresh(),source=(kind==='reading'?C.reading:L.short)[0];
  const a=E.start(state,{kind,taskIds:[source.id],title:'Synthetic '+kind,mode:'short'},NOW-50000);
  E.answer(state,source.questions[0].id,'Own saved answer',NOW-40000);
  if(kind==='listening')a.audioProgress[source.id]={position:45,started:true,ended:false};
  E.pause(state,NOW-30000);
  const h=await screen({search:'?guided=1&skill='+kind,initial:state});
  assert.equal(h.active().id,a.id);assert.deepEqual(h.active().answers,a.answers);assert.deepEqual(h.active().audioProgress,a.audioProgress);
  assert.equal(h.state().sessions.length,1);assert.equal(h.active().completedAt,0);
 }
});

test('guided entry resumes a worked matching draft ahead of a newer untouched task and preserves another skill',async()=>{
 const state=E.fresh(),draft=attempt(state,'writing');draft.texts[draft.taskIds[0]]='My own synthetic draft';E.pause(state,NOW-50000);
 const opened=attempt(state,'writing');opened.updatedAt=NOW-10000;E.pause(state,NOW-9000);
 const other=attempt(state,'speaking');other.texts[other.taskIds[0]]='Separate synthetic speaking response';
 const h=await screen({search:'?guided=1&skill=writing',initial:state});
 assert.equal(h.active().id,draft.id);assert.equal(h.state().sessions.length,3);
 assert.equal(h.active().texts[draft.taskIds[0]],'My own synthetic draft');
 const savedOther=h.state().sessions.find(a=>a.id===other.id);assert.equal(savedOther.status,'paused');assert.deepEqual(savedOther.texts,other.texts);
 assert.equal(h.state().sessions.find(a=>a.id===opened.id).completedAt,0);
});

test('a suggested Writing step reuses an opened-only short task without inventing work or another attempt',async()=>{
 const state=E.fresh(),opened=attempt(state,'writing');E.pause(state,NOW-50000);
 const before=copy(opened),h=await screen({search:'?guided=1&skill=writing',initial:state}),resumed=h.active();
 assert.equal(resumed.id,opened.id);assert.equal(h.state().sessions.length,1);
 assert.equal(h.url().searchParams.get('session'),opened.id);assert.equal(h.url().hash,'#session');
 for(const field of ['taskIds','startedAt','texts','answers','audioProgress','completedAt','results','wordCount'])assert.deepEqual(resumed[field],before[field]);
 assert.equal(resumed.completedAt,0);assert.deepEqual(resumed.texts,{});assert.deepEqual(h.state().evaluations,[]);
 assert.match(h.main.innerHTML,/Your own response/);assert.match(h.main.innerHTML,/draft saved as you type/);
 const again=await screen({search:'?guided=1&skill=writing',initial:h.state()});
 assert.equal(again.active().id,opened.id);assert.equal(again.state().sessions.length,1);assert.equal(again.active().completedAt,0);
});

test('saved selections and submitted result survive exact guided URL reload without another attempt',async()=>{
 const h=await screen({search:'?guided=1&skill=writing'}),a=h.active();
 h.input(a.taskIds[0],'This is a synthetic paragraph in the learner’s own words.');
 const draft=await screen({search:h.url().search,hash:h.url().hash,initial:h.state()});
 assert.equal(draft.state().sessions.length,1);assert.equal(draft.active().id,a.id);assert.equal(draft.active().texts[a.taskIds[0]],h.active().texts[a.taskIds[0]]);
 await draft.click('submit');const submitted=draft.state().sessions[0];assert.ok(submitted.completedAt);assert.equal(submitted.total,0);
 assert.match(draft.main.innerHTML,/My next study step/);assert.match(draft.main.innerHTML,/Copy review prompt/);assert.match(draft.main.innerHTML,/not required to continue/);
 const result=await screen({search:draft.url().search,hash:draft.url().hash,initial:draft.state()});
 assert.equal(result.state().sessions.length,1);assert.deepEqual(result.state().sessions[0],submitted);assert.equal(result.writes.length,0);
 assert.match(result.main.innerHTML,/No automatic band has been assigned/);assert.match(result.main.innerHTML,/My next study step/);
});

test('submitting an empty guided response neither creates completion nor requires a recording',async()=>{
 const h=await screen({search:'?guided=1&skill=speaking'});await h.click('submit');
 assert.equal(h.active().completedAt,0);assert.equal(h.state().sessions.length,1);
 assert.match(h.nodes.get('english-message').textContent,/Write a response or save a recording/);
 h.input(h.active().taskIds[0],'A synthetic typed answer, without an audio file.');await h.click('submit');
 const a=h.state().sessions[0];assert.ok(a.completedAt);assert.equal(a.recorded,undefined);
 assert.match(h.main.innerHTML,/Short writing or typed speaking/);
});

test('invalid skill and absent opt-in leave history untouched and do not start a fallback task',async()=>{
 for(const search of ['?guided=1&skill=unknown','?skill=writing','?guided=0&skill=speaking']){
  const initial=E.fresh(),h=await screen({search,initial});
  assert.deepEqual(h.state(),initial);assert.deepEqual(h.writes,[]);assert.match(h.main.innerHTML,/Think clearly/);
 }
});

test('malformed or future-version saved history and missing guided sessions are preserved without overwrite',async()=>{
 for(const raw of ['{broken',JSON.stringify({version:2,sessions:[]})]){
  const h=await screen({search:'?guided=1&skill=writing',initial:raw});
  assert.equal(h.rows.get(E.KEY),raw);assert.deepEqual(h.writes,[]);assert.match(h.main.innerHTML,/earlier work is safe/);
 }
 const initial=E.fresh(),h=await screen({search:'?guided=1&session=missing',hash:'#session',initial});
 assert.deepEqual(h.state(),initial);assert.deepEqual(h.writes,[]);assert.match(h.main.innerHTML,/not available here yet/);
});

test('guided short practice neither expires nor changes the deadline of a separate timed Writing attempt',async()=>{
 const state=E.fresh(),full=attempt(state,'writing',{mode:'full'});full.deadline=NOW-1000;full.texts[full.taskIds[0]]='A full timed draft';
 const h=await screen({search:'?guided=1&skill=writing',initial:state});
 assert.equal(h.state().sessions.length,2);assert.equal(h.active().timed,false);
 const kept=h.state().sessions.find(a=>a.id===full.id);assert.equal(kept.deadline,full.deadline);assert.equal(kept.completedAt,0);assert.deepEqual(kept.texts,full.texts);
 const exact=await screen({search:'?guided=1&session='+full.id,hash:'#session',initial:state});
 assert.deepEqual(exact.state(),state);assert.equal(exact.writes.length,0);assert.match(exact.main.innerHTML,/does not start or finish it/);
});

test('incoming sync preserves the guided attempt rather than jumping to another skill and displays submitted result',async()=>{
 const h=await screen({search:'?guided=1&skill=writing'}),id=h.active().id;
 h.input(h.active().taskIds[0],'Saved own draft');const incoming=copy(h.state());
 const other=attempt(incoming,'speaking');h.sync(incoming);
 assert.match(h.main.innerHTML,/Ready to continue/);assert.equal(h.url().searchParams.get('session'),id);await h.click('resume',{id});assert.match(h.main.innerHTML,/Saved own draft/);
 const done=copy(incoming);done.activeId=id;E.submit(done,[],NOW);done.activeId=other.id;h.sync(done);
 assert.match(h.main.innerHTML,/Your response is saved/);assert.equal(h.url().hash,'#result');assert.match(h.main.innerHTML,/My next study step/);
});

test('manual continuation clears the old guided URL and navigation does not reopen a completed task',async()=>{
 const h=await screen({search:'?guided=1&skill=writing'});h.input(h.active().taskIds[0],'Saved own draft');await h.click('submit');
 await h.click('start',{kind:'speaking'});
 assert.equal(h.state().sessions.length,2);assert.equal(h.active().kind,'speaking');assert.equal(h.url().search,'');
 const before=h.state(),home=await screen({search:'?guided=1&session='+before.sessions[0].id,hash:'#home',initial:before});
 assert.deepEqual(home.state(),before);assert.equal(home.writes.length,0);assert.match(home.main.innerHTML,/Think clearly/);
});

test('malformed and future sync updates preserve the typed draft and suspend writes including pagehide',async()=>{
 for(const bad of ['{broken',{version:2,sessions:[]},null,{version:1,sessions:[{id:'broken',kind:'writing'}]}]){
  const h=await screen({search:'?guided=1&skill=writing'}),id=h.active().taskIds[0];
  h.input(id,'My saved synthetic draft');const before=copy(h.state()),writes=h.writes.length,html=h.main.innerHTML;
  assert.doesNotThrow(()=>h.sync(bad));
  assert.deepEqual(h.state(),before);assert.equal(h.main.innerHTML,html);assert.match(h.nodes.get('english-message').textContent,/history needs checking/);
  h.input(id,'My newer synthetic draft while waiting');await h.click('submit');h.windowEvent('pagehide');
  assert.deepEqual(h.state(),before);assert.equal(h.writes.length,writes);
  h.sync(JSON.stringify(before));
  assert.match(h.main.innerHTML,/My newer synthetic draft while waiting/);
  h.input(id,'My final recovered synthetic draft');
  assert.equal(h.active().texts[id],'My final recovered synthetic draft');assert.equal(h.state().sessions.length,1);
 }
});

test('a sync missing the exact guided session cannot replace it with a fresh history',async()=>{
 const h=await screen({search:'?guided=1&skill=reading'}),a=h.active(),q=C.reading.find(t=>t.id===a.taskIds[0]).questions[0];
 h.answer(q.id,'A saved choice');const before=copy(h.state()),writes=h.writes.length;
 h.sync(E.fresh());h.windowEvent('pagehide');
 assert.deepEqual(h.state(),before);assert.equal(h.writes.length,writes);assert.equal(h.url().searchParams.get('session'),a.id);
 h.sync(before);await h.click('submit');
 assert.ok(h.state().sessions[0].completedAt);assert.equal(h.state().sessions.length,1);
});

test('sync cannot rewrite a frozen submitted response but legitimate external feedback remains readable',async()=>{
 const h=await screen({search:'?guided=1&skill=writing'}),id=h.active().taskIds[0];
 h.input(id,'My original completed response');await h.click('submit');const before=copy(h.state()),writes=h.writes.length;
 const tampered=copy(before);tampered.sessions[0].texts[id]='A different replacement answer';tampered.sessions[0].updatedAt=NOW+100;
 h.sync(tampered);h.windowEvent('pagehide');
 assert.deepEqual(h.state(),before);assert.equal(h.writes.length,writes);assert.match(h.main.innerHTML,/My original completed response/);
 const reviewed=copy(before);E.addEvaluation(reviewed,{sessionId:reviewed.sessions[0].id,source:'Teacher',band:'',feedback:'Explain one example more precisely.'},NOW+100);
 h.sync(reviewed);
 assert.match(h.main.innerHTML,/Explain one example more precisely/);assert.doesNotMatch(h.main.innerHTML,/A different replacement answer/);
 h.windowEvent('pagehide');assert.equal(h.state().sessions[0].texts[id],'My original completed response');assert.equal(h.state().evaluations.length,1);
});

test('Writing self-review offers one task-matched improvement while preserving the submitted response',async()=>{
 for(const kind of ['task1','task2']){
  const state=E.fresh(),task=C.writing.find(t=>t.kind===kind),a=attempt(state,'writing',{taskIds:[task.id]});
  a.texts[task.id]='An original synthetic response, kept exactly as submitted.';E.submit(state,[],NOW-1000);
  const before=copy(state.sessions[0]);
  const h=await screen({search:'?guided=1&session='+a.id,hash:'#result',initial:state});
  assert.match(h.main.innerHTML,/data-self-review><summary>Try one small improvement · optional/);
  assert.match(h.main.innerHTML,/Check the task/);
  const review=h.main.innerHTML.split('data-self-review>')[1].split('</details>')[0];
  if(kind==='task1'){
   assert.match(review,/accurate figures, units, stages or locations/);
   assert.match(review,/Do not invent a cause/);
   assert.doesNotMatch(review,/support your claim|make your position clear/);
  }else{
   assert.match(review,/answer it and make your position clear/);
   assert.match(review,/reason and a concrete example/);
  }
  assert.match(review,/aloud or on paper/);assert.match(review,/not graded and adds no result or band/);
  assert.match(h.main.innerHTML,/Optional outside feedback/);
  assert.match(h.main.innerHTML,new RegExp('data-taskkind="'+kind+'"'));
  h.input(task.id,'A later edit must not replace the frozen response');
  assert.deepEqual(h.state().sessions[0],before);assert.deepEqual(h.state().evaluations,[]);
  assert.deepEqual(h.writes,[],'viewing self-review creates no response, evaluation or extra storage');
 }
});

test('Speaking self-review works from typed words without requiring audio or asserting spoken performance',async()=>{
 const h=await screen({search:'?guided=1&skill=speaking'}),a=h.active();
 assert.doesNotMatch(h.main.innerHTML,/data-self-review/);
 h.input(a.taskIds[0],'One synthetic point in my own words.');await h.click('submit');
 const before=copy(h.state()),review=h.main.innerHTML.split('data-self-review>')[1].split('</details>')[0];
 assert.match(review,/Check the cue/);assert.match(review,/Say it again with a reason and one specific example/);
 assert.match(review,/Typed text cannot show pronunciation or spoken fluency/);
 assert.match(h.main.innerHTML,/No recording is required to continue/);
 assert.match(h.main.innerHTML,/Another short Speaking task/);
 assert.equal(before.sessions[0].recorded,undefined);assert.deepEqual(before.evaluations,[]);
 const reloaded=await screen({search:h.url().search,hash:h.url().hash,initial:before});
 assert.deepEqual(reloaded.state().sessions,before.sessions);assert.deepEqual(reloaded.writes,[]);
 assert.ok(h.writes.every(key=>key===E.KEY),'no raw note, audio or review telemetry store is introduced');
});

test('Writing can continue for ten voluntary short responses without completing self-review or requesting feedback',async()=>{
 const h=await screen({search:'?guided=1&skill=writing'}),frozen=[];
 for(let i=0;i<10;i++){
  const a=h.active();assert.equal(a.kind,'writing');assert.equal(a.completedAt,0);
  h.input(a.taskIds[0],'Synthetic learner-written response number '+i+'.');await h.click('submit');
  frozen.push(copy(h.state().sessions.find(x=>x.id===a.id)));
  assert.equal(h.state().sessions.length,i+1,'saving never starts the next task automatically');
  assert.match(h.main.innerHTML,/Another short Writing task/);
  assert.match(h.main.innerHTML,/Choose another IELTS skill/);
  assert.match(h.main.innerHTML,/Finish for now/);
  assert.deepEqual(h.state().evaluations,[]);
  if(i<9)await h.click('start',{kind:'writing',taskkind:'task2'});
 }
 for(const a of frozen)assert.deepEqual(h.state().sessions.find(x=>x.id===a.id),a);
 assert.equal(h.state().sessions.filter(a=>a.completedAt).length,10);
});

test('guided IELTS result links directly to the shared next recommendation using the just-submitted state',async()=>{
 const calls=[],medicalNext={choose(storage,key,state,language){calls.push({key,state:copy(state),language});assert.equal(typeof storage.getItem,'function');return {href:'./quant.html?subject=chemistry&concept=concentration_dilution',label:'Continue · chemistry'};}};
 const h=await screen({search:'?guided=1&skill=writing',medicalNext}),a=h.active();
 assert.equal(calls.length,0);
 h.input(a.taskIds[0],'My own synthetic paragraph.');await h.click('submit');
 assert.equal(calls.length,1);assert.equal(calls[0].key,E.KEY);assert.equal(calls[0].language,'en');
 assert.ok(calls[0].state.sessions[0].completedAt);
 assert.match(h.main.innerHTML,/href="\.\/quant.html\?subject=chemistry&amp;concept=concentration_dilution">Continue · chemistry/);
 assert.match(h.main.innerHTML,/Another short Writing task/);
 assert.equal(h.state().sessions.length,1,'recommending chemistry does not create another subject attempt');
});

// The optional presentation hook must not fire for opening, typing or sync.
test('encouragement follows a saved IELTS submission and leaves further study available',async()=>{
 const calls=[], renders=[],encouragement={completed:key=>calls.push(key),render:args=>{renders.push(args.session.id);return '<p>Synthetic encouragement</p>';}};
 const h=await screen({search:'?guided=1&skill=writing',encouragement}),a=h.active();
 assert.deepEqual(calls,[]);assert.deepEqual(renders,[]);
 h.input(a.taskIds[0],'My own synthetic paragraph for practice.');assert.deepEqual(calls,[]);
 await h.click('submit');
 assert.deepEqual(calls,['ielts:'+a.id]);assert.ok(h.active().completedAt);
 assert.match(h.main.innerHTML,/Synthetic encouragement/);assert.match(h.main.innerHTML,/Another short Writing task/);
 assert.match(h.main.innerHTML,/Choose another IELTS skill/);
 h.sync(h.state());assert.deepEqual(calls,['ielts:'+a.id]);
 const before=h.state(),reload=await screen({initial:before,hash:'#result',encouragement});
 assert.deepEqual(calls,['ielts:'+a.id]);assert.deepEqual(reload.state(),before);
 await h.click('start',{kind:'writing',taskkind:'task2'});
 assert.equal(h.active().completedAt,0);assert.equal(h.state().sessions.length,2);
 assert.deepEqual(calls,['ielts:'+a.id]);
});

function submittedProduction(kind='writing',{feedback=false,taskId}={}){
 const state=E.fresh(),a=attempt(state,kind,taskId?{taskIds:[taskId]}:{});
 a.texts[a.taskIds[0]]='My original synthetic response: a claim without a specific example.';
 E.submit(state,[],NOW-30000);
 if(feedback)E.addEvaluation(state,{sessionId:a.id,source:'Teacher',band:'',feedback:'Explain how your example supports the claim. <script>untrusted()</script>'},NOW-20000);
 return {state,a};
}
function reviewOptions(state,a,other={}){return {search:'?guided=1&session='+a.id+'&review=1',hash:'#improve',initial:state,...other};}

test('IELTS home prioritises worked production, then feedback, then least-recent production without auto-starting',async()=>{
 const empty=await screen({initial:E.fresh()});assert.match(empty.main.innerHTML,/Start a short Writing answer/);assert.equal(empty.state().sessions.length,0);
 const {state,a}=submittedProduction('writing',{feedback:true});
 const review=await screen({initial:state});assert.match(review.main.innerHTML,/Use feedback · improve one answer/);assert.equal(review.writes.length,0);
 const draft=attempt(state,'speaking');draft.texts[draft.taskIds[0]]='A saved speaking draft';E.pause(state,NOW-1000);
 const resume=await screen({initial:state});assert.match(resume.main.innerHTML,/Continue my Speaking answer/);
 assert.ok(resume.main.innerHTML.indexOf('Continue my Speaking answer')<resume.main.innerHTML.indexOf('Just 2 minutes'));assert.equal(resume.writes.length,0);
 const local=new Map(),storage={getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)};
 R.save(storage,a,{text:'A new own revision with a specific example.'},NOW,{complete:true});
 // Use the same bound source, rather than carrying a revision to an unrelated new session.
 const same=await screen({initial:{...state,sessions:[a]},notebook:JSON.parse(local.get(R.KEY))});
 assert.match(same.main.innerHTML,/Start a short Speaking answer/);assert.equal(same.writes.length,0);
});

test('revision entry shows actual feedback before work and leaves original response, task and history unchanged',async()=>{
 const {state,a}=submittedProduction('writing',{feedback:true}),before=JSON.stringify(state),h=await screen(reviewOptions(state,a));
 assert.match(h.main.innerHTML,/Make one useful change/);assert.match(h.main.innerHTML,/Your saved feedback · use one point/);
 assert.ok(h.main.innerHTML.indexOf('Your saved feedback')<h.main.innerHTML.indexOf('Your original answer'));
 assert.match(h.main.innerHTML,/entered manually, unverified/);assert.match(h.main.innerHTML,/&lt;script&gt;untrusted\(\)&lt;\/script&gt;/);assert.doesNotMatch(h.main.innerHTML,/<script>untrusted/);
 assert.match(h.main.innerHTML,/Task and source information/);assert.match(h.main.innerHTML,/My original synthetic response/);
 assert.match(h.main.innerHTML,/<textarea[^>]*id="en-revision-text"[^>]*><\/textarea>/);
 assert.equal(h.rows.get(E.KEY),before);assert.deepEqual(h.writes,[]);assert.deepEqual(h.localWrites,[]);
 assert.match(h.main.innerHTML,/You can continue without revising/);assert.match(h.main.innerHTML,/Choose another IELTS skill/);
});

test('local revision autosaves and reloads without canonical changes, submissions, bands or encouragement',async()=>{
 const {state,a}=submittedProduction(),observations=[];
 const h=await screen(reviewOptions(state,a,{encouragement:{afterCompletion(...args){observations.push(args);}}}));
 h.revisionInput('focus','Explain one concrete example');h.revisionInput('text','For example, a weekly plan gives a student a clear next task.');
 const draft=h.notebook().entries[0];assert.equal(draft.completedAt,0);assert.equal(draft.text,'For example, a weekly plan gives a student a clear next task.');
 assert.deepEqual(h.state(),state);assert.equal(h.writes.length,0);assert.ok(h.localWrites.every(k=>k===R.KEY));
 const reload=await screen(reviewOptions(state,a,{notebook:h.notebook()}));assert.match(reload.main.innerHTML,/a weekly plan gives a student/);assert.match(reload.main.innerHTML,/Explain one concrete example/);
 await reload.click('revision-save');assert.equal(reload.notebook().entries[0].completedAt,NOW);
 assert.deepEqual(reload.state(),state);assert.equal(reload.writes.length,0);assert.deepEqual(observations,[]);
 assert.match(reload.main.innerHTML,/has not been graded/);assert.equal(reload.state().sessions.length,1);assert.deepEqual(reload.state().evaluations,[]);
 reload.windowEvent('pagehide');assert.equal(reload.writes.length,0);
});

test('a fresh matched task starts only on request and remains available without completing the revision',async()=>{
 for(const kind of ['writing','speaking']){
  const {state,a}=submittedProduction(kind),before=copy(a),h=await screen(reviewOptions(state,a));
  assert.equal(h.state().sessions.length,1);assert.match(h.main.innerHTML,new RegExp('Try a different '+(kind==='writing'?'Writing':'Speaking')+' task'));
  await h.click('revision-fresh');const next=h.active();assert.equal(next.kind,kind);assert.ok(!a.taskIds.includes(next.taskIds[0]));
  assert.equal(next.completedAt,0);assert.equal(next.mode,'short');assert.deepEqual(next.texts,{});assert.equal(h.state().sessions.length,2);
  assert.deepEqual(h.state().sessions.find(s=>s.id===a.id),before);assert.equal(h.notebook(),null);assert.equal(h.url().hash,'#session');
 }
});

test('a different task after revision avoids another already opened prompt and preserves its worked draft',async()=>{
 for(const kind of ['writing','speaking']){
  const {state,a}=submittedProduction(kind),pool=kind==='writing'?C.writing.filter(t=>t.kind==='task2'):C.speaking,other=pool.find(t=>!a.taskIds.includes(t.id));
  const draft=attempt(state,kind,{taskIds:[other.id]});draft.texts[other.id]='Keep this earlier worked draft.';E.pause(state,NOW-1000);
  const before=copy(draft),h=await screen(reviewOptions(state,a));await h.click('revision-fresh');
  assert.ok(![...a.taskIds,...draft.taskIds].includes(h.active().taskIds[0]));assert.equal(h.active().mode,'short');
  const kept=h.state().sessions.find(s=>s.id===draft.id);for(const field of ['texts','answers','taskIds','startedAt','completedAt','deadline'])assert.deepEqual(kept[field],before[field]);assert.equal(kept.status,'paused');assert.deepEqual(h.state().sessions.find(s=>s.id===a.id),a);
 }
});

test('when all matched Writing tasks have been used the offered task is labelled practice and remains available',async()=>{
 const state=E.fresh();let original;
 for(const t of C.writing.filter(t=>t.kind==='task2')){const a=attempt(state,'writing',{taskIds:[t.id]});a.texts[t.id]='Synthetic original '+t.id;E.submit(state,[],NOW-1000);original||=a;}
 const h=await screen(reviewOptions(state,original));assert.match(h.main.innerHTML,/Practise another Writing task/);assert.doesNotMatch(h.main.innerHTML,/Try a different Writing task/);
 await h.click('revision-fresh');assert.ok(h.active());assert.equal(h.active().completedAt,0);assert.notEqual(h.active().taskIds[0],original.taskIds[0]);
});

test('unchanged original cannot become a completed local revision and never gates further study',async()=>{
 const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a));h.revisionInput('text',a.texts[a.taskIds[0]]);
 await h.click('revision-save');assert.equal(h.notebook().entries[0].completedAt,0);assert.match(h.nodes.get('en-revision-status').textContent,/same text as your original/);
 await h.click('revision-fresh');assert.equal(h.state().sessions.length,2);assert.deepEqual(h.state().sessions[0],a);
});

test('unavailable or unreadable local storage keeps typed revision visible and other study open',async()=>{
 for(const options of [{localWritesFail:true},{localReadsFail:true},{notebook:'{broken'}]){
  const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a,options));h.revisionInput('text','My unsaved own revision');
  assert.match(h.nodes.get('en-revision-status').textContent,/could not be saved/);assert.equal(h.nodes.get('en-revision-text').value,'My unsaved own revision');
  h.windowEvent('pageshow');assert.equal(h.nodes.get('en-revision-text').value,'My unsaved own revision');assert.deepEqual(h.state(),state);
  assert.equal(h.windowEvent('beforeunload').prevented,true);assert.equal(h.writes.length,0);
  await h.click('revision-fresh');assert.equal(h.state().sessions.length,2);
 }
});

test('conflicting local revision is preserved while unsaved typing survives sync and back-cache refresh',async()=>{
 const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a));
 const other=R.save(h.localStore,a,{text:'A revision saved in another tab'},NOW);assert.equal(other.ok,true);
 h.revisionInput('text','My in-progress version');assert.match(h.nodes.get('en-revision-status').textContent,/newer saved revision exists/);
 const before=copy(h.notebook()),updated=copy(state);E.addEvaluation(updated,{sessionId:a.id,source:'Teacher',feedback:'One new useful point.',band:''},NOW-100);
 h.sync(updated);h.windowEvent('storage',{key:R.KEY});h.windowEvent('pageshow');
 assert.equal(h.nodes.get('en-revision-text').value,'My in-progress version');assert.deepEqual(h.notebook(),before);
 await h.click('revision-copy-prompt');assert.match(h.copied[0],/My in-progress version/);assert.doesNotMatch(h.copied[0],/A revision saved in another tab/);
 assert.deepEqual(h.state().sessions,state.sessions);assert.equal(h.writes.length,0);
});

test('a failed local write can be retried without resetting typed text or creating a duplicate entry',async()=>{
 const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a,{localWritesFail:true}));h.revisionInput('text','My revised point with an example');
 h.failLocalWrites(false);await h.click('revision-save');assert.equal(h.notebook().entries.length,1);assert.equal(h.notebook().entries[0].text,'My revised point with an example');assert.equal(h.notebook().entries[0].completedAt,NOW);
 assert.equal(h.writes.length,0);assert.deepEqual(h.state(),state);
});

test('Later defers the optional revision without delaying access to any skill or changing study results',async()=>{
 const {state,a}=submittedProduction('writing',{feedback:true}),h=await screen(reviewOptions(state,a));
 h.revisionInput('text','A saved unfinished revision');await h.click('revision-later');
 assert.ok(h.notebook().entries[0].deferredUntil>=NOW+86400000);assert.equal(h.notebook().entries[0].completedAt,0);
 assert.equal(h.url().hash,'#home');assert.match(h.main.innerHTML,/Start a short Speaking answer/);assert.match(h.main.innerHTML,/Just 2 minutes/);
 assert.deepEqual(h.state(),state);assert.equal(h.writes.length,0);
 await h.click('start',{kind:'writing'});assert.equal(h.active().kind,'writing');assert.equal(h.active().completedAt,0);
});

test('guided skill resumes worked response before revision, while an explicit session keeps its own identity',async()=>{
 const {state,a}=submittedProduction('writing',{feedback:true}),empty=attempt(state,'writing');E.pause(state,NOW-1000);
 const suggested=await screen({search:'?guided=1&skill=writing',initial:state});assert.equal(suggested.url().searchParams.get('session'),a.id);assert.equal(suggested.url().hash,'#improve');assert.equal(suggested.writes.length,0);
 const explicit=await screen({search:'?guided=1&session='+empty.id,initial:state});assert.equal(explicit.active().id,empty.id);
 empty.texts[empty.taskIds[0]]='My worked unfinished response';
 const worked=await screen({search:'?guided=1&skill=writing',initial:state});assert.equal(worked.active().id,empty.id);assert.equal(worked.url().hash,'#session');
});

test('revision comparison prompt includes chosen task, frozen original and latest local words only after deliberate copy',async()=>{
 const {state,a}=submittedProduction('speaking'),h=await screen(reviewOptions(state,a));
 assert.deepEqual(h.copied,[]);h.revisionInput('focus','Give a specific example');h.revisionInput('text','I learned to organise a weekly study plan.');
 await h.click('revision-copy-prompt');const prompt=h.copied[0];
 assert.match(prompt,/Describe a useful skill/);assert.match(prompt,/ORIGINAL SUBMITTED RESPONSE/);assert.match(prompt,/My original synthetic response/);
 assert.match(prompt,/Give a specific example/);assert.match(prompt,/I learned to organise a weekly study plan/);assert.match(prompt,/Do not rewrite the answer/);assert.match(prompt,/Do not assign an IELTS band/);assert.match(prompt,/Typed Speaking cannot establish pronunciation/);
 assert.deepEqual(h.state(),state);assert.equal(h.writes.length,0);assert.equal(h.notebook().entries[0].completedAt,0);
});

test('pages without the new model retain normal IELTS study and explicit results',async()=>{
 const {state,a}=submittedProduction(),h=await screen({initial:state,revisionModel:false});assert.match(h.main.innerHTML,/Start a short Speaking answer/);
 await h.click('start',{kind:'speaking'});assert.equal(h.active().kind,'speaking');
 const result=await screen({initial:state,search:'?guided=1&session='+a.id,hash:'#result',revisionModel:false});assert.match(result.main.innerHTML,/Your response is saved/);assert.equal(result.writes.length,0);
});


test('unsaved revision survives choosing another task and returning; fresh task URL cannot reopen the old review',async()=>{
 const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a,{localWritesFail:true}));h.revisionInput('text','This unsaved revision remains available.');
 await h.click('revision-fresh');const next=h.active();assert.notEqual(next.id,a.id);assert.equal(h.url().searchParams.get('review'),null);assert.equal(h.url().searchParams.get('session'),next.id);
 await h.click('improve',{id:a.id});assert.match(h.main.innerHTML,/This unsaved revision remains available/);assert.match(h.main.innerHTML,/could not be saved/);
 h.failLocalWrites(false);await h.click('revision-save');assert.equal(h.notebook().entries[0].text,'This unsaved revision remains available.');assert.deepEqual(h.state().sessions[0],a);
});


test('background sync, storage and back-cache refresh preserve focus while the saved revision editor is in use',async()=>{
 const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a));h.revisionInput('text','My own saved revision');h.focusRevision();const html=h.main.innerHTML;
 const incoming=copy(state);E.addEvaluation(incoming,{sessionId:a.id,source:'Teacher',feedback:'A newer specific comment.',band:''},NOW-100);h.sync(incoming);
 const prior=h.notebook().entries[0],other=R.save(h.localStore,a,{text:'A newer version from another tab'},NOW,{expectedUpdatedAt:prior.updatedAt});assert.equal(other.ok,true);
 h.windowEvent('storage',{key:R.KEY});h.windowEvent('pageshow');assert.equal(h.main.innerHTML,html);assert.equal(h.nodes.get('en-revision-text').value,'My own saved revision');
 h.revisionInput('text','My new words after the sync');assert.match(h.nodes.get('en-revision-status').textContent,/newer saved revision exists/);assert.equal(h.notebook().entries[0].text,'A newer version from another tab');
 h.blur();h.windowEvent('pageshow');assert.equal(h.nodes.get('en-revision-text').value,'My new words after the sync');
});

test('reviewing a submitted full Speaking rehearsal displays all original parts without starting another timer',async()=>{
 const state=E.fresh(),a=attempt(state,'speaking',{mode:'full'});a.texts[a.taskIds[0]]='Synthetic completed full speaking transcript';E.submit(state,[],NOW-1000);
 const h=await screen(reviewOptions(state,a)),t=C.speaking.find(t=>t.id===a.taskIds[0]);
 assert.ok(h.main.innerHTML.includes(t.part1[0]));assert.ok(h.main.innerHTML.includes(t.part2.prompt));assert.ok(h.main.innerHTML.includes(t.part3[0]));assert.equal(h.writes.length,0);assert.deepEqual(h.state(),state);
});


test('manually selectable revision review prompt follows text and focus edits without copying or rerendering',async()=>{
 const {state,a}=submittedProduction(),h=await screen(reviewOptions(state,a));h.revisionInput('text','My latest local revision with a concrete example.');h.revisionInput('focus','Connect example to claim');
 const prompt=h.nodes.get('en-revision-review-prompt').value;assert.match(prompt,/My latest local revision with a concrete example/);assert.match(prompt,/Connect example to claim/);assert.doesNotMatch(prompt,/\[Not written yet\]/);assert.deepEqual(h.copied,[]);assert.deepEqual(h.state(),state);assert.equal(h.writes.length,0);
});


test('direct feedback is discoverable from a submitted answer and comparison controls follow the revision editor',async()=>{
 const {state,a}=submittedProduction(),result=await screen({initial:state,search:'?guided=1&session='+a.id,hash:'#result'});
 assert.match(result.main.innerHTML,/Get feedback & improve/);
 assert.match(result.main.innerHTML,/<details class="en-card en-section"><summary>Optional outside feedback<\/summary>/);
 const h=await screen(reviewOptions(state,a,{directTransport:async()=>{throw Error('not requested');}}));
 const html=h.main.innerHTML;assert.ok(html.indexOf('id="en-revision-text"')<html.indexOf('id="en-direct-revision-feedback"'));
 assert.match(h.nodes.get('en-direct-feedback').innerHTML,/Get feedback on my answer/);
 assert.doesNotMatch(h.nodes.get('en-direct-feedback').innerHTML,/data-review-action="revision"/);
 assert.match(h.nodes.get('en-direct-revision-feedback').innerHTML,/Check my change/);
 assert.match(html,/Choose another IELTS skill/);assert.match(html,/Try a different Writing task/);
});

test('chosen direct feedback becomes an optional local focus only after a click and never writes an answer',async()=>{
 for(const kind of ['writing','speaking']){
  const {state,a}=submittedProduction(kind),before=copy(a),requests=[];
  const h=await screen(reviewOptions(state,a,{directTransport:async request=>{requests.push(request);return syntheticDirectReview(request);}}));
  assert.equal(h.notebook(),null);assert.equal(requests.length,0);
  await h.reviewClick('original');assert.equal(h.notebook(),null);assert.equal(requests.length,1);
  await h.reviewClick('focus',false,'original');const entry=h.notebook().entries[0];
  assert.equal(entry.focus,'Explain one example and connect it to your point.');assert.equal(entry.text,'');assert.equal(entry.completedAt,0);assert.equal(requests.length,1);assert.deepEqual(h.state().sessions[0],before);
  h.revisionInput('text','My own revised explanation uses a specific example.');await h.reviewClick('revision',true);
  assert.equal(requests.length,2);assert.equal(requests[1].focus,entry.focus);assert.equal(requests[1].revisionText,'My own revised explanation uses a specific example.');assert.deepEqual(h.state().sessions[0],before);
  for(const api of h.directMounts)api.destroy();
 }
});

test('choosing feedback preserves an existing learner focus and revision, including unavailable local saving',async()=>{
 for(const localWritesFail of [false,true]){
  const {state,a}=submittedProduction(),before=copy(a),requests=[];
  const h=await screen(reviewOptions(state,a,{localWritesFail,directTransport:async request=>{requests.push(request);return syntheticDirectReview(request);}}));
  h.revisionInput('focus','My selected focus');h.revisionInput('text','Keep my own draft intact.');
  await h.reviewClick('original');await h.reviewClick('focus',false,'original');
  assert.equal(h.nodes.get('en-revision-focus').value,'My selected focus');assert.equal(h.nodes.get('en-revision-text').value,'Keep my own draft intact.');assert.equal(requests.length,1);assert.deepEqual(h.state().sessions[0],before);
  await h.click('revision-fresh');assert.equal(h.state().sessions.length,2);assert.deepEqual(h.state().sessions[0],before);
  for(const api of h.directMounts)api.destroy();
 }
});

function syntheticDirectReview(request){
 const words=request.revisionText||request.originalText;
 return {version:1,requestId:request.requestId,sessionId:request.sessionId,taskId:request.taskId,sourceHash:request.sourceHash,feedback:{strength:null,
  priority:{criterion:request.kind==='speaking'?'spoken_content':request.scope.endsWith('task1')?'task_achievement':'task_response',quote:words.slice(0,20),reason:'The idea could be connected to an example.',action:'Explain one example and connect it to your point.',selfCheck:'Does the example support your point?'},
  comparison:request.revisionText===null?null:{outcome:'uncertain',originalQuote:request.originalText.slice(0,20),revisionQuote:request.revisionText.slice(0,20),explanation:'Check that the example explains your point.'},limits:FeedbackContract.requiredLimits(request)}};
}

test('valid background history and back-cache refresh preserve an active feedback request; source identity change cancels it',async()=>{
 const {state,a}=submittedProduction();let requestSignal,release,started;
 const pending=new Promise(resolve=>release=resolve),transportStarted=new Promise(resolve=>started=resolve);
 const h=await screen(reviewOptions(state,a,{directTransport:async(_request,options)=>{requestSignal=options.signal;started();return pending;}}));
 const finished=h.reviewClick('original');await Promise.race([transportStarted,finished]);assert.ok(requestSignal);assert.equal(requestSignal.aborted,false);assert.equal(h.directMounts.length,1);
 const incoming=copy(state);E.addEvaluation(incoming,{sessionId:a.id,source:'Teacher',feedback:'A useful new comment.',band:''},NOW-100);
 h.sync(incoming);h.windowEvent('pageshow');h.windowEvent('storage',{key:R.KEY});
 assert.equal(h.directMounts.length,1);assert.equal(requestSignal.aborted,false);
 const changed=copy(incoming);changed.sessions[0].mode='full';h.sync(changed);
 assert.equal(requestSignal.aborted,true);assert.equal(h.directMounts.length,2);
 release({});await finished;
 assert.equal(h.reviewNode('[data-review-result]').innerHTML,'');
 for(const api of h.directMounts)api.destroy();
});

test('failed direct feedback leaves a saved revision, next IELTS task and chemistry continuation available',async()=>{
 const {state,a}=submittedProduction();const before=copy(a);
 const h=await screen(reviewOptions(state,a,{medicalNext:{choose:()=>({href:'./quant.html?subject=chemistry',label:'Next: one chemistry skill'})},directTransport:async()=>{throw Object.assign(Error('unavailable'),{code:'feedback_unavailable'});}}));
 h.revisionInput('text','My separate own revision keeps one clearer example.');await h.reviewClick('revision',true);
 assert.match(h.reviewNode('[data-review-status]',true).textContent,/not available/);
 assert.equal(h.notebook().entries[0].text,'My separate own revision keeps one clearer example.');
 assert.match(h.main.innerHTML,/Next: one chemistry skill/);assert.match(h.main.innerHTML,/Choose another IELTS skill/);
 await h.click('revision-fresh');assert.equal(h.state().sessions.length,2);assert.deepEqual(h.state().sessions[0],before);
 assert.equal(h.notebook().entries[0].text,'My separate own revision keeps one clearer example.');
 for(const api of h.directMounts)api.destroy();
});

test('direct Part 2 opens on the cue and phase clock, with a timer-only choice and separate dictation',async()=>{
 const h=await screen({search:'?guided=1&skill=speaking&practice=next'}),a=h.active(),html=h.main.innerHTML;
 assert.equal(h.main.scrolls?.[0]?.block,'start');
 assert.match(html,/Start 2-minute timer/);
 assert.match(html,/timer does not record/);
 assert.ok(html.indexOf('en-phase-time')<html.indexOf('Start 2-minute timer'));
 assert.ok(html.indexOf('<study-dictation')<html.indexOf('id="speaking-text"'));
 assert.ok(html.indexOf('en-phase-time')<html.indexOf('data-recording-panel'));
 const reload=await screen({search:h.url().search,hash:h.url().hash,initial:h.state(),clock:NOW+9000});
 assert.equal(reload.active().phaseDeadline,a.phaseDeadline);assert.equal(reload.main.scrolls?.length,1);
 await h.click('next-phase');
 assert.equal(h.active().phase,'talk');assert.equal(h.active().phaseDeadline,NOW+120000);
 assert.equal(!!h.active().recorded,false);assert.equal(h.main.scrolls.length,1);
 assert.equal(h.nodes.get('en-phase-time').scrolls.at(-1).block,'nearest');
});
test('automatic Speaking phases retain the focused transcript and selection in short and full practice',async()=>{
 for(const full of [false,true]){
  const h=await screen(full?{}:{search:'?guided=1&skill=speaking&practice=next'});
  if(full)await h.click('start',{kind:'speaking',mode:'full'});
  const first=h.active(),field=h.focusTranscript(),scrolls=h.main.scrolls?.length;
  field.value='One synthetic idea';field.selectionStart=4;field.selectionEnd=13;
  h.main.events.input({target:field});
  const phases=full?[['prep',60,/prepare for one minute/],['talk',120,/speak for up to two minutes/],['part3',240,/develop your ideas/]]:[['talk',120,/speak for up to two minutes/]];
  for(const [phase,duration,prompt] of phases){
   const boundary=h.active().phaseDeadline;
   h.tickAt(boundary);
   assert.equal(h.active().phase,phase);
   assert.equal(h.focused(),field,'the timer must not remove focus from the transcript');
   assert.equal(h.nodes.get('speaking-text'),field);
   assert.deepEqual([field.selectionStart,field.selectionEnd],[4,13]);
   assert.equal(h.active().texts[first.taskIds[0]],field.value);
   assert.equal(h.active().phaseDeadline,boundary+duration*1000);
   assert.equal(h.active().deadline,first.deadline);
   const cue=h.nodes.get('en-speaking-cue').innerHTML;
   assert.match(cue,prompt);
   assert.equal(cue.includes('Start 2-minute timer'),phase==='prep');
   assert.equal(cue.includes('Next part'),full&&phase==='talk');
   assert.ok(h.nodes.get('en-phase-time').textContent.includes(duration/60+':00 remaining.'));
   assert.equal(h.nodes.get('en-phase-time').scrolls,undefined);
   assert.equal(h.main.scrolls?.length,scrolls);
  }
  field.value+=' after the phase change';h.main.events.input({target:field});
  assert.equal(h.active().texts[first.taskIds[0]],field.value);
  if(full){
   h.tickAt(first.deadline);
   const saved=h.state().sessions.find(a=>a.id===first.id);
   assert.equal(saved.timedOut,true);assert.equal(saved.completedAt,first.deadline);
   assert.equal(saved.texts[first.taskIds[0]],field.value);
  }else{
   h.tickAt(first.deadline+1000);
   assert.equal(h.active().status,'active');assert.equal(h.focused(),field);
   await h.click('pause');h.tickAt(first.deadline+2000);
   assert.equal(h.active().status,'paused');assert.equal(h.active().texts[first.taskIds[0]],field.value);
  }
 }
});
test('a stale Speaking cue cannot advance another session or task',async()=>{
 for(const key of ['session','task']){
  const h=await screen({search:'?guided=1&skill=speaking&practice=next'}),first=h.active(),writes=h.writes.length;
  h.nodes.get('en-speaking-cue').dataset[key]='unrelated';
  await h.click('next-phase');
  h.tickAt(first.phaseDeadline);
  assert.deepEqual(h.active(),first);assert.equal(h.writes.length,writes);
  assert.equal(h.nodes.get('en-phase-time').scrolls,undefined);
 }
});
test('single saved text has one explicit feedback request, a self-revision path and immediate exits',async()=>{
 for(const kind of ['writing','speaking']){
  const {state,a}=submittedProduction(kind),requests=[];
  const h=await screen({initial:state,search:'?guided=1&session='+a.id,hash:'#result',directTransport:async request=>{requests.push(request);return syntheticDirectReview(request);}});
  const html=h.main.innerHTML;
  assert.match(html,/data-action="ask-feedback"/);assert.match(html,/Revise on my own/);
  assert.ok(html.indexOf('OpenAI')>=0&&html.indexOf('OpenAI')<html.indexOf('data-action="ask-feedback"'));
  assert.match(html,/Finish for now/);assert.match(html,/My next study step/);
  assert.equal((html.split('Review your own work')[0].match(/en-button main/g)||[]).length,1);
  assert.equal(requests.length,0);
  await h.click('ask-feedback',{id:a.id});
  assert.equal(requests.length,1);assert.equal(requests[0].revisionText,null);
  assert.match(h.reviewNode('[data-review-result]').innerHTML,/One priority/);
  const review=h.main.innerHTML;
  assert.ok(review.indexOf('en-direct-feedback')<review.indexOf('Choose another IELTS skill'));
  assert.match(review,/Finish for now/);assert.match(review,/My next study step/);
  assert.match(review,/details[^>]*><summary>Your original answer/);
  assert.deepEqual(h.state(),state);
  const self=await screen({initial:state,search:'?guided=1&session='+a.id,hash:'#result',directTransport:async request=>requests.push(request)});
  await self.click('improve',{id:a.id});assert.equal(requests.length,1);
  assert.match(self.main.innerHTML,/en-revision-text/);
 }
});

test('reloading the active link after a deliberate Speaking pause keeps both clocks',async()=>{
 const initial=E.fresh(),a=E.start(initial,{kind:'speaking',taskIds:[C.speaking[0].id],part:2},NOW-60000);
 E.pause(initial,NOW-30000);
 const search='?guided=1&session='+a.id;
 const first=await screen({initial,search});
 assert.equal(first.active().phaseDeadline,NOW+30000);
 const reload=await screen({initial:first.state(),search,clock:NOW+9000});
 assert.equal(reload.active().phaseDeadline,first.active().phaseDeadline);
 assert.equal(reload.active().deadline,first.active().deadline);
});

test('only fresh picker practice binds a check-in and only a local completed submission can offer it',async()=>{
 let active=null,completed=[];
 const practiceCue={mount(){},reset(){active=null;},start(id){active=id;},complete(id){completed.push(id);},check(){}};
 const guided=await screen({practiceCue,search:'?guided=1&skill=writing'});
 assert.ok(guided.active());assert.equal(active,null);
 const h=await screen({practiceCue,hash:'#practice'});
 await h.click('start',{kind:'writing',mode:'short'});
 const a=h.active();
 assert.equal(active,a.id);
 await h.click('submit');assert.deepEqual(completed,[]);
 h.input(a.taskIds[0],'Synthetic response.');
 await h.click('submit');
 assert.deepEqual(completed,[a.id]);
 assert.match(h.main.innerHTML,/Keep going/);
 await h.click('navigate',{page:'practice'});
 assert.equal(active,null);
 await h.click('start',{kind:'reading',mode:'full'});
 h.tickAt(h.active().deadline+10);
 assert.deepEqual(completed,[a.id]);
});
test('the fallback IELTS note is independent of every clock and has no input or storage',async()=>{
 for(const [kind,minutes] of [['reading',60],['listening',30],['writing',40],['speaking',11]]){
  const h=await screen({hash:'#practice'});
  const tip=h.main.innerHTML.match(/<details class="en-before" data-before-practice>([\s\S]*?)<\/details>/);
  assert.ok(tip);
  assert.match(tip[1],/first instruction/);
  assert.doesNotMatch(tip[1],/<(?:img|audio|input|textarea|button|a |form|script)|autofocus|data-action/);
  assert.equal(h.writes.length,0); assert.equal(h.localWrites.length,0);
  await h.click('start',{kind,mode:'full',taskkind:'task2'});
  const a=h.active();
  assert.equal(a.timed,true);assert.equal(a.startedAt,NOW);
  assert.equal(a.deadline,NOW+minutes*60000);
  assert.doesNotMatch(h.main.innerHTML,/data-before-practice/);
  const resumed=await screen({hash:'#practice',initial:h.state()});
  assert.doesNotMatch(resumed.main.innerHTML,/data-before-practice/);
  assert.equal(resumed.active().deadline,a.deadline);
 }
});
test('direct guided IELTS remains one step without a cue or new acknowledgement',async()=>{
 for(const kind of ['writing','speaking']){
  const h=await screen({search:'?guided=1&skill='+kind});
  assert.equal(h.active().kind,kind);
  assert.doesNotMatch(h.main.innerHTML,/data-before-practice|Picture a moment/);
 }
});
