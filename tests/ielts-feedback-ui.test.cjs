'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const UI=require('../src/ielts-feedback-ui.js'),Contract=require('../src/ielts-feedback-contract.js'),E=require('../src/ielts-engine.js'),C=require('../src/ielts-content.js');
const NOW=Date.UTC(2026,10,29,17),clone=x=>JSON.parse(JSON.stringify(x));let sequence=0;
function original({multiple=false,kind='writing',recordedOnly=false}={}){
 const tasks=kind==='speaking'?[C.speaking[0]]:multiple?[C.writing.find(t=>t.kind==='task1'),C.writing.find(t=>t.kind==='task2')]:[C.writing.find(t=>t.kind==='task2')];
 const state=E.fresh(),session=E.start(state,{kind,taskIds:tasks.map(t=>t.id),title:'Synthetic practice',mode:multiple?'full':'short'},NOW-120000);
 tasks.forEach((t,i)=>session.texts[t.id]=recordedOnly?'':`My synthetic original ${i+1} explains a clear point without an example.`);if(recordedOnly)session.recorded=true;
 E.submit(state,[],NOW-60000);return {state,session,tasks};
}
function response(request){
 const current=request.revisionText||request.originalText;
 return {version:1,requestId:request.requestId,sessionId:request.sessionId,taskId:request.taskId,sourceHash:request.sourceHash,feedback:{
  strength:{quote:current.slice(0,20),comment:'The main idea is identifiable.'},
  priority:{criterion:request.kind==='speaking'?'spoken_content':request.scope.endsWith('task1')?'task_achievement':'task_response',quote:current.slice(0,20),reason:'The reason needs a concrete example.',action:'Add one example and explain its connection to the point.',selfCheck:'Does the example directly support the point?'},
  comparison:request.revisionText===null?null:{outcome:'uncertain',originalQuote:request.originalText.slice(0,20),revisionQuote:request.revisionText.slice(0,20),explanation:'Check whether the new example directly supports the original claim.'},limits:Contract.requiredLimits(request)}};
}
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
function mount({source=original(),review,rows=new Map(),writesFail=false,online=true,revision={text:'',focus:''},current=true,besideEditor=false}={}){
 const firstRequest=deferred();
 const nodes=new Map(),events={},requests=[],writes=[],timers=new Map();let timerId=0,focused=0;const focuses=[];
 const q=selector=>{if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',value:'',hidden:false,disabled:false,focus(){focused++;}});return nodes.get(selector);};
 const editorNodes=new Map(),editorEvents={},editorQ=selector=>{if(!editorNodes.has(selector))editorNodes.set(selector,{innerHTML:'',textContent:'',hidden:false,disabled:false});return editorNodes.get(selector);};
 const editor={innerHTML:'',querySelector:editorQ,addEventListener:(name,fn)=>editorEvents[name]=fn,removeEventListener:(name,fn)=>{if(editorEvents[name]===fn)delete editorEvents[name];}};
 const container={innerHTML:'',querySelector:q,addEventListener:(name,fn)=>events[name]=fn,removeEventListener:(name,fn)=>{if(events[name]===fn)delete events[name];}};
 const storage={getItem:key=>rows.get(key)||null,setItem(key,value){if(writesFail)throw Error('full');writes.push(key);rows.set(key,value);}};
 let canonical=source.session;
 const api=UI.mount({container,revisionContainer:besideEditor?editor:null,session:source.session,tasks:source.tasks,contract:Contract,storage,transport:{async reviewIELTS(request,options){requests.push({request,options});firstRequest.resolve();return review?review(request,options):response(request);}},getRevision:()=>revision,getSession:()=>canonical,isCurrent:()=>current,onFocusRevision:focus=>{focused++;focuses.push(focus);},now:()=>NOW,makeId:()=>`synthetic-review-${++sequence}`,isOnline:()=>online,setTimer:fn=>{timers.set(++timerId,fn);return timerId;},clearTimer:id=>timers.delete(id)});
 return {api,firstRequest:firstRequest.promise,container,editor,editorQ,nodes,rows,writes,requests,revision,timers,q,focused:()=>focused,focuses,setCurrent:v=>current=v,setCanonical:v=>canonical=v,failWrites:v=>writesFail=v,
  async click(action,focusMode){return (besideEditor&&['revision','cancel'].includes(action)?editorEvents:events).click?.({target:{closest:()=>({dataset:{reviewAction:action,reviewFocusMode:focusMode}})}});},
  async select(id){return events.change?.({target:{dataset:{reviewField:'task'},value:id}});},
  input(field,value){events.input?.({target:{dataset:{reviewField:field},value}});},
  changed(){api.revisionChanged();},status:()=>q('[data-review-status]').textContent,result:()=>q('[data-review-result]').innerHTML};
}

// For cancellation and navigation tests, wait only until the synthetic transport
// starts. Then await the original click after releasing the deferred response.
async function startPending(h,action){
 const finished=h.click(action);
 await Promise.race([h.firstRequest,finished]);
 assert.equal(h.requests.length,1);
 return {finished};
}

test('mount and original view never send work automatically; explicit review sends only the selected authored task',async()=>{
 const source=original(),before=clone(source.state),h=mount({source});await h.api.ready;assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);
 assert.match(h.container.innerHTML,/sent to OpenAI/);await h.click('original');assert.ok(h.result().includes('One priority'));
 assert.equal(h.requests.length,1);assert.equal(h.requests[0].request.originalText,source.session.texts[source.tasks[0].id]);assert.equal(h.requests[0].request.revisionText,null);
 assert.match(h.result(),/One priority/);assert.match(h.result(),/Try this/);assert.match(h.result(),/Check for yourself/);assert.match(h.status(),/Feedback ready/);
 assert.deepEqual(source.state,before);assert.ok(h.writes.every(k=>k===UI.CACHE_KEY));h.api.destroy();
});

test('checking a change uses current own revision and focus without canonical score or evaluation mutation',async()=>{
 const source=original(),before=clone(source.state),revision={text:'My own revised point has one specific example.',focus:'Link an example to the claim'},h=mount({source,revision});
 await h.click('revision');assert.ok(h.result().includes('effect of this change'));
 assert.equal(h.requests[0].request.revisionText,revision.text);assert.equal(h.requests[0].request.focus,revision.focus);assert.match(h.result(),/Original:/);assert.match(h.result(),/Revision:/);
 assert.deepEqual(source.state,before);assert.equal(source.state.evaluations.length,0);assert.equal(source.state.sessions.length,1);await h.click('focus');assert.equal(h.focused(),1);h.api.destroy();
});

test('only an explicit focus click hands off the validated action, never answer text or another request',async()=>{
 const source=original(),before=clone(source.state),revision={text:'My own draft passage.',focus:''},h=mount({source,revision});
 await h.api.ready;assert.deepEqual(h.focuses,[]);assert.equal(h.requests.length,0);
 await h.click('original');assert.ok(h.result().includes('One priority'));assert.deepEqual(h.focuses,[]);
 await h.click('focus','original');
 assert.deepEqual(h.focuses,['Add one example and explain its connection to the point.']);
 assert.deepEqual(revision,{text:'My own draft passage.',focus:''});assert.deepEqual(source.state,before);assert.equal(h.requests.length,1);
 h.api.destroy();
 const cached=mount({source,rows:h.rows,revision});await cached.api.ready;assert.ok(cached.result().includes('One priority'));assert.equal(cached.requests.length,0);assert.deepEqual(cached.focuses,[]);
 await cached.click('focus','original');assert.deepEqual(cached.focuses,h.focuses);assert.equal(cached.requests.length,0);cached.api.destroy();
});

test('priority handoff is bounded and stale source, task or revision feedback cannot supply a focus',async()=>{
 const longAction='Explain one relevant reason clearly. '.repeat(16).trim(),h=mount({review:r=>{const out=response(r);out.feedback.priority.action=longAction;return out;}});
 await h.click('original');await h.click('focus','original');assert.equal(h.focuses.length,1);assert.ok(h.focuses[0].length<=500);assert.ok(h.focuses[0].endsWith('…'));assert.equal(h.requests.length,1);
 h.setCanonical({...original().session,texts:{}});await h.click('focus','original');assert.equal(h.focuses.length,1);h.api.destroy();
 const revision={text:'My first revision has a concrete example.',focus:''},stale=mount({revision});await stale.click('revision');revision.text='My different revision.';
 await stale.click('focus','revision');assert.equal(stale.focuses.length,0);assert.match(stale.status(),/earlier version/);assert.equal(stale.requests.length,1);stale.api.destroy();
 const scopedSource=original({multiple:true}),scoped=mount({source:scopedSource});await scoped.select(scopedSource.tasks[0].id);await scoped.click('original');
 await scoped.select(scopedSource.tasks[1].id);await scoped.click('focus','original');assert.equal(scoped.q('[data-review-field="focus"]').value,'');assert.equal(scoped.requests.length,1);scoped.api.destroy();
});

test('task-scoped focus fills only an empty focus and preserves existing revision words',async()=>{
 const source=original({multiple:true}),h=mount({source});await h.select(source.tasks[1].id);
 h.input('revision','These are my own revision words.');await h.click('original');await h.click('focus','original');
 assert.equal(h.q('[data-review-field="focus"]').value,'Add one example and explain its connection to the point.');
 let saved=JSON.parse(h.rows.get(UI.SCOPED_KEY)).entries[0];assert.equal(saved.text,'These are my own revision words.');assert.equal(saved.focus,h.q('[data-review-field="focus"]').value);assert.equal(h.requests.length,1);
 h.input('focus','My chosen grammar point');await h.click('focus','original');saved=JSON.parse(h.rows.get(UI.SCOPED_KEY)).entries[0];assert.equal(saved.focus,'My chosen grammar point');assert.equal(saved.text,'These are my own revision words.');assert.equal(h.requests.length,1);h.api.destroy();
});

test('empty revision and recorded-only response fail honestly without provider traffic',async()=>{
 const h=mount();await h.click('revision');assert.match(h.status(),/Write your own revision first/);assert.equal(h.requests.length,0);h.api.destroy();
 const audio=mount({source:original({kind:'speaking',recordedOnly:true})});await audio.click('original');assert.match(audio.status(),/needs typed words or a transcript/);assert.equal(audio.requests.length,0);audio.api.destroy();
});

test('multi-task review requires explicit selection and never sends the generic combined revision',async()=>{
 const source=original({multiple:true}),h=mount({source,revision:{text:'COMBINED REVISION FOR BOTH TASKS',focus:'combined'}});
 await h.click('original');assert.match(h.status(),/Choose the task/);assert.equal(h.requests.length,0);
 await h.select(source.tasks[1].id);assert.equal(h.q('[data-review-field="revision"]').value,'');await h.click('revision');assert.equal(h.requests.length,0);
 h.input('revision','My revision for task two only.');h.input('focus','Explain the reason');await h.click('revision');assert.ok(h.result().includes('One priority'));
 const request=h.requests[0].request;assert.equal(request.taskId,source.tasks[1].id);assert.equal(request.originalText,source.session.texts[source.tasks[1].id]);assert.equal(request.revisionText,'My revision for task two only.');assert.doesNotMatch(JSON.stringify(request),/COMBINED/);
 await h.select(source.tasks[0].id);assert.equal(h.q('[data-review-field="revision"]').value,'');await h.select(source.tasks[1].id);assert.equal(h.q('[data-review-field="revision"]').value,'My revision for task two only.');h.api.destroy();
});

test('multi-task scoped drafts survive remount and do not rewrite the generic improvement notebook',async()=>{
 const source=original({multiple:true}),rows=new Map(),h=mount({source,rows});await h.select(source.tasks[0].id);h.input('revision','One locally saved task one revision.');h.api.destroy();
 const again=mount({source,rows});await again.select(source.tasks[0].id);assert.equal(again.q('[data-review-field="revision"]').value,'One locally saved task one revision.');assert.ok(h.writes.every(k=>k===UI.SCOPED_KEY));assert.equal(again.requests.length,0);again.api.destroy();
});

test('offline and unavailable feedback never invent a result or change submitted work',async()=>{
 const h=mount({online:false});await h.click('original');assert.match(h.status(),/offline/);assert.equal(h.requests.length,0);assert.equal(h.result(),'');h.api.destroy();
 for(const code of ['feedback_unavailable','not_connected','source_pending']){
  const source=original(),before=clone(source.state),x=mount({source,review:()=>Promise.reject(Object.assign(Error('not available'),{code}))});await x.click('original');assert.ok(x.q('[data-review-action="cancel"]').hidden);
  assert.equal(x.result(),'');assert.equal(x.writes.length,0);assert.deepEqual(source.state,before);assert.match(x.status(),/not available|not reached/);x.api.destroy();
 }
});

test('cancel ignores a provider response that arrives after abort',async()=>{
 const wait=deferred(),h=mount({review:()=>wait.promise});const {finished}=await startPending(h,'original');await h.click('cancel');
 assert.equal(h.requests[0].options.signal.aborted,true);wait.resolve(response(h.requests[0].request));await finished;assert.equal(h.result(),'');assert.equal(h.writes.length,0);assert.match(h.status(),/cancelled/);h.api.destroy();
});

test('timeout allows continued practice and ignores the eventual response',async()=>{
 const wait=deferred(),h=mount({review:()=>wait.promise});const {finished}=await startPending(h,'original');[...h.timers.values()][0]();assert.match(h.status(),/too long/);
 wait.resolve(response(h.requests[0].request));await finished;assert.equal(h.result(),'');assert.equal(h.writes.length,0);assert.equal(h.q('[data-review-action="original"]').disabled,false);h.api.destroy();
});

test('navigation, source change and destruction reject late reviews and never cache them',async()=>{
 for(const action of ['navigate','source','destroy']){
  const source=original(),wait=deferred(),h=mount({source,review:()=>wait.promise});const {finished}=await startPending(h,'original');
  if(action==='navigate')h.setCurrent(false);else if(action==='source')h.setCanonical({...source.session,texts:{...source.session.texts,[source.tasks[0].id]:'Changed original'}});else h.api.destroy();
  wait.resolve(response(h.requests[0].request));await finished;assert.equal(h.result(),'');assert.equal(h.writes.length,0);h.api.destroy();
 }
});

test('revision edits abort an in-flight comparison and a stale reply cannot replace new words',async()=>{
 const wait=deferred(),revision={text:'My first revision.',focus:''},h=mount({revision,review:()=>wait.promise});const {finished}=await startPending(h,'revision');
 revision.text='My later revised sentence.';h.changed();assert.equal(h.requests[0].options.signal.aborted,true);wait.resolve(response(h.requests[0].request));await finished;assert.equal(h.result(),'');assert.equal(h.writes.length,0);assert.match(h.status(),/revision changed/);h.api.destroy();
});

test('a wrong response hash, invalid quote or band claim is rejected without caching',async()=>{
 for(const fault of ['hash','quote','band']){
  const h=mount({review:request=>{const r=response(request);if(fault==='hash')r.sourceHash='a'.repeat(64);if(fault==='quote')r.feedback.priority.quote='invented quote absent from answer';if(fault==='band')r.feedback.priority.action='Your band is 8.';return r;}});
  await h.click('original');assert.ok(h.status().includes('could not be verified'));assert.equal(h.result(),'');assert.equal(h.writes.length,0);h.api.destroy();
 }
});

test('exact local cached feedback is restored without sending work; a different revision does not reuse its comparison',async()=>{
 const source=original(),rows=new Map(),revision={text:'The first own revision.',focus:''},h=mount({source,rows,revision});await h.click('revision');assert.ok(h.result().includes('One priority'));h.api.destroy();
 const restored=mount({source,rows,revision});await restored.api.ready;assert.ok(restored.result().includes('One priority'));assert.equal(restored.requests.length,0);assert.match(restored.status(),/Saved feedback/);restored.api.destroy();
 const changed=mount({source,rows,revision:{text:'A different revision.',focus:''}});await changed.api.ready;assert.equal(changed.requests.length,0);assert.equal(changed.result(),'');changed.api.destroy();
});

test('untrusted feedback text is escaped and a local cache write failure is reported honestly',async()=>{
 const h=mount({writesFail:true,review:request=>{const r=response(request);r.feedback.priority.reason='<img src=x onerror=alert(1)> is untrusted text.';return r;}});await h.click('original');assert.ok(h.result().includes('One priority'));
 assert.match(h.result(),/&lt;img/);assert.doesNotMatch(h.result(),/<img/);assert.match(h.status(),/could not be saved locally/);assert.equal(h.rows.size,0);h.api.destroy();
});

test('scoped draft write failures preserve text across task choice and remount without blocking study',async()=>{
 const source=original({multiple:true}),rows=new Map(),h=mount({source,rows,writesFail:true});await h.select(source.tasks[0].id);h.input('revision','My unsaved task-specific revision');assert.equal(h.api.hasUnsavedWork(),true);
 await h.select(source.tasks[1].id);await h.select(source.tasks[0].id);assert.equal(h.q('[data-review-field="revision"]').value,'My unsaved task-specific revision');h.api.destroy();
 const restored=mount({source,rows});await restored.select(source.tasks[0].id);assert.equal(restored.q('[data-review-field="revision"]').value,'My unsaved task-specific revision');restored.input('revision','My recovered task-specific revision');assert.equal(restored.api.hasUnsavedWork(),false);restored.api.destroy();
});


test('unsaved scoped conflicts survive remount while the newer saved revision is never overwritten',async()=>{
 const source=original({multiple:true}),rows=new Map(),h=mount({source,rows});await h.select(source.tasks[0].id);h.input('revision','My first saved version');
 const saved=JSON.parse(rows.get(UI.SCOPED_KEY));saved.entries[0].text='A newer version in another tab';saved.entries[0].at+=1;rows.set(UI.SCOPED_KEY,JSON.stringify(saved));
 h.input('revision','My unsaved conflicting revision');assert.equal(h.api.hasUnsavedWork(),true);assert.equal(JSON.parse(rows.get(UI.SCOPED_KEY)).entries[0].text,'A newer version in another tab');h.api.destroy();
 const remount=mount({source,rows});await remount.select(source.tasks[0].id);assert.equal(remount.q('[data-review-field="revision"]').value,'My unsaved conflicting revision');
 await remount.select(source.tasks[1].id);assert.equal(remount.q('[data-review-field="revision"]').value,'');await remount.select(source.tasks[0].id);assert.equal(remount.q('[data-review-field="revision"]').value,'My unsaved conflicting revision');
 assert.equal(JSON.parse(rows.get(UI.SCOPED_KEY)).entries[0].text,'A newer version in another tab');remount.api.destroy();
});

test('late source-mode changes and revision edits are checked even without an editor-change notification',async()=>{
 for(const change of ['source','revision']){
  const source=original(),revision={text:'One own revision.',focus:''},wait=deferred(),h=mount({source,revision,review:()=>wait.promise});const {finished}=await startPending(h,'revision');
  if(change==='source')h.setCanonical({...source.session,mode:'full'});else revision.text='Different words typed while the request was away.';
  wait.resolve(response(h.requests[0].request));await finished;assert.equal(h.result(),'');assert.equal(h.writes.length,0);h.api.destroy();
 }
});

test('server busy and timeout codes are explained without limiting further study',async()=>{
 for(const code of ['review_busy','review_timeout']){const h=mount({review:()=>Promise.reject(Object.assign(Error(code),{code}))});await h.click('original');assert.ok(h.q('[data-review-action="cancel"]').hidden);assert.match(h.status(),code==='review_busy'?/temporarily busy/:/too long/);assert.equal(h.q('[data-review-action="original"]').disabled,false);assert.equal(h.result(),'');h.api.destroy();}
});


test('UTF-8 request byte limit refuses oversized review without truncating the original or contacting the provider',async()=>{
 const source=original();source.session.texts[source.tasks[0].id]='õ'.repeat(14000);const before=clone(source.state),h=mount({source,revision:{text:'A'.repeat(14000),focus:''}});
 await h.click('revision');assert.match(h.status(),/too large for direct feedback/);assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);assert.deepEqual(source.state,before);h.api.destroy();
});


test('single-task comparison result and status stay beside its editor, restore on reload and clear after new edits',async()=>{
 const source=original(),rows=new Map(),revision={text:'My own revision explains a specific example.',focus:''},h=mount({source,rows,revision,besideEditor:true});
 assert.doesNotMatch(h.container.innerHTML,/data-review-action="revision"/);assert.match(h.editor.innerHTML,/Check my change/);
 await h.click('revision');assert.ok(h.editorQ('[data-review-comparison]').innerHTML.includes('One priority'));
 assert.equal(h.result(),'');assert.match(h.editorQ('[data-review-status]').textContent,/Feedback ready/);h.api.destroy();
 const again=mount({source,rows,revision,besideEditor:true});await again.api.ready;assert.ok(again.editorQ('[data-review-comparison]').innerHTML.includes('One priority'));
 assert.equal(again.requests.length,0);assert.match(again.editorQ('[data-review-status]').textContent,/Saved feedback/);
 revision.text='A newly edited version.';again.changed();assert.equal(again.editorQ('[data-review-comparison]').innerHTML,'');assert.match(again.editorQ('[data-review-status]').textContent,/revision changed/);again.api.destroy();
});


test('opening a saved answer restores both exact reviews beside the editor without another request',async()=>{
 const source=original(),rows=new Map(),revision={text:'My revision explains a concrete example.',focus:'Explain the example'};
 const first=mount({source,revision,rows,besideEditor:true});
 await first.click('original');assert.ok(first.result().includes('One priority'));
 await first.click('revision');assert.ok(first.editorQ('[data-review-comparison]').innerHTML.includes('One priority'));
 assert.equal(first.requests.length,2);first.api.destroy();
 const h=mount({source,revision,rows,besideEditor:true});
 await h.api.requestOriginal();
 assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);
 assert.match(h.result(),/AI feedback on this answer/);assert.match(h.status(),/Saved feedback on this exact answer/);
 assert.match(h.editorQ('[data-review-comparison]').innerHTML,/AI feedback on this revision/);
 assert.match(h.editorQ('[data-review-status]').textContent,/Saved feedback on this exact revision/);
 revision.text='A different example.';h.changed();
 assert.equal(h.editorQ('[data-review-comparison]').innerHTML,'');assert.match(h.result(),/One priority/);h.api.destroy();
});

test('an edit during cache lookup does not hide a matching original or send it again',async()=>{
 const source=original(),rows=new Map(),revision={text:'First draft.',focus:''};
 const first=mount({source,revision,rows,besideEditor:true});await first.api.requestOriginal();first.api.destroy();
 const h=mount({source,revision,rows,besideEditor:true});
 revision.text='Rewritten during lookup.';h.changed();await h.api.requestOriginal();
 assert.equal(h.requests.length,0);assert.match(h.result(),/AI feedback on this answer/);
 assert.equal(h.editorQ('[data-review-comparison]').innerHTML,'');h.api.destroy();
});

test('an original review does not leave an old editor comparison visible after later revision edits',async()=>{
 const revision={text:'A first own revision.',focus:''},h=mount({revision,besideEditor:true});
 await h.click('revision');assert.ok(h.editorQ('[data-review-comparison]').innerHTML.includes('One priority'));
 await h.click('original');assert.ok(h.result().includes('One priority'));
 revision.text='A later own revision.';h.changed();assert.equal(h.editorQ('[data-review-comparison]').innerHTML,'');assert.match(h.result(),/One priority/);h.api.destroy();
});

test('explicit result shortcut reuses exact cached feedback, avoids stale and duplicate sends and never selects a full test task',async()=>{
 const source=original(),h=mount({source});
 await Promise.all([h.api.requestOriginal(),h.api.requestOriginal()]);
 assert.equal(h.requests.length,1);assert.match(h.result(),/One priority/);h.api.destroy();
 const cached=mount({source,rows:h.rows});await cached.api.requestOriginal();
 assert.equal(cached.requests.length,0);assert.match(cached.result(),/One priority/);cached.api.destroy();
 const multiple=mount({source:original({multiple:true})});
 await multiple.api.requestOriginal();assert.equal(multiple.requests.length,0);multiple.api.destroy();
 const gone=mount({source}),waiting=gone.api.requestOriginal();gone.api.destroy();await waiting;
 assert.equal(gone.requests.length,0);
 const offline=mount({source,online:false});await offline.api.requestOriginal();
 assert.equal(offline.requests.length,0);assert.match(offline.status(),/offline/);offline.api.destroy();
});
