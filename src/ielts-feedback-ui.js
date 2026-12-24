(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.IELTSFeedbackUI=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const unsavedScopes=new Map();
 const CACHE_KEY='opitasku-ielts-direct-feedback-v1',SCOPED_KEY='opitasku-ielts-task-revisions-v1',MAX_CACHE=40,MAX_SCOPED=80;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clone=x=>JSON.parse(JSON.stringify(x)),record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 function localRead(storage,key){try{const raw=storage?.getItem(key);if(raw===null||raw===undefined)return {ok:true,entries:[]};const parsed=JSON.parse(raw);if(!record(parsed)||parsed.version!==1||!Array.isArray(parsed.entries)||parsed.entries.length>100||parsed.entries.some(e=>!record(e)))return {ok:false,entries:[]};return {ok:true,entries:parsed.entries};}catch{return {ok:false,entries:[]};}}
 function localWrite(storage,key,entries){try{const raw=JSON.stringify({version:1,entries});storage.setItem(key,raw);return storage.getItem(key)===raw;}catch{return false;}}
 function mount(options){
  const {container,revisionContainer=null,session,tasks,contract,transport,storage,getRevision=()=>({text:'',focus:''}),getSession=()=>session,isCurrent=()=>true,onFocusRevision=()=>{},now=()=>Date.now(),makeId=()=>globalThis.crypto?.randomUUID?.()||'ielts-feedback-'+Date.now()+'-'+Math.random().toString(16).slice(2),isOnline=()=>typeof navigator==='undefined'||navigator.onLine!==false,setTimer=setTimeout,clearTimer=clearTimeout}=options;
  if(!container||!session||!Array.isArray(tasks)||!tasks.length||!contract?.prepare||!contract?.validateResponse||!transport?.reviewIELTS)return {destroy(){},revisionChanged(){}};
  const source=clone(session),items=tasks.filter(t=>source.taskIds?.includes(t.id)),multiple=items.length>1;
  const revisionRoot=!multiple?revisionContainer:null;
  let statusMode='original',hasRevisionResult=false;
  let selected=multiple?'':items[0]?.id||'',disposed=false,serial=0,pending=null,displayed=null,scopedText='',scopedFocus='',scopedDirty=false,scopedToken=0,scopeBinding='',cacheWarning='';
  const focusReviews=new Map();
  const q=selector=>container.querySelector(selector),rq=selector=>(revisionRoot||container).querySelector(selector);
  const resultNode=mode=>revisionRoot&&mode==='revision'?rq('[data-review-comparison]'):q('[data-review-result]');
  const status=text=>{const n=statusMode==='revision'&&revisionRoot?rq('[data-review-status]'):q('[data-review-status]');if(n)n.textContent=text;};
  const validView=()=>!disposed&&isCurrent();
  const activeTask=()=>items.find(t=>t.id===selected);
  const currentRevision=()=>multiple?{text:scopedText,focus:scopedFocus}:getRevision()||{text:'',focus:''};
  const originalMatches=()=>{const current=getSession();return current&&current.id===source.id&&current.completedAt===source.completedAt&&current.startedAt===source.startedAt&&current.kind===source.kind&&current.mode===source.mode&&current.part===source.part&&JSON.stringify(current.taskIds)===JSON.stringify(source.taskIds)&&items.every(t=>(current.texts?.[t.id]||'')===(source.texts?.[t.id]||''));};
  const snapshot=(mode)=>JSON.stringify({task:selected,original:source.texts?.[selected]||'',mode,revision:mode==='revision'?currentRevision().text||'':'',focus:mode==='revision'?currentRevision().focus||'':''});
  function buttons(){const busy=!!pending;for(const mode of ['original','revision']){const b=(mode==='revision'?rq:q)('[data-review-action="'+mode+'"]');if(b)b.disabled=busy||!selected;}for(const node of [container,revisionRoot].filter(Boolean)){const cancel=node.querySelector('[data-review-action="cancel"]');if(cancel)cancel.hidden=!busy;}}
  function cancel(message='Request cancelled. You can keep studying.'){
   serial++;if(pending){pending.controller.abort();clearTimer(pending.timer);pending=null;}buttons();if(message&&validView())status(message);
  }
  function renderResult(feedback,mode){
   if(!validView())return;if(mode==='revision')hasRevisionResult=true;else if(!revisionRoot)hasRevisionResult=false;displayed={feedback,mode};const f=feedback,p=f.priority,c=f.comparison;
   focusReviews.set(mode,{taskId:selected,identity:snapshot(mode),action:p.action});
   const html=`<div class="en-correct"><p class="en-note">AI feedback on this ${mode==='revision'?'revision':'answer'} · check it against the task</p>${f.strength?`<h3>One thing that works</h3><blockquote>${esc(f.strength.quote)}</blockquote><p>${esc(f.strength.comment)}</p>`:''}<h3>One priority · ${esc(({task_achievement:'describing the task',task_response:'answering the question',spoken_content:'relevant ideas',coherence:'clear organisation',vocabulary:'word choice',grammar:'grammar'})[p.criterion]||p.criterion)}</h3>${p.quote?`<blockquote>${esc(p.quote)}</blockquote>`:''}<p>${esc(p.reason)}</p><p><strong>Try this:</strong> ${esc(p.action)}</p><p><strong>Check for yourself:</strong> ${esc(p.selfCheck)}</p>${c?`<h3>${c.outcome==='improved'?'This particular change looks stronger':c.outcome==='not_yet'?'This change needs another try':'The effect of this change is uncertain'}</h3><p><strong>Original:</strong> “${esc(c.originalQuote)}”</p><p><strong>Revision:</strong> “${esc(c.revisionQuote)}”</p><p>${esc(c.explanation)}</p>`:''}<button class="en-button" data-review-action="focus" data-review-focus-mode="${mode}">Work on this point</button>${f.limits?.length?`<p class="en-note">${f.limits.map(esc).join(' ')}</p>`:''}<p class="en-note">This is guidance on this response, not an IELTS band or proof of mastery.</p></div>`;
   const result=resultNode(mode);if(result)result.innerHTML=html;
  }
  async function prepare(mode){
   if(!activeTask())return {ok:false,error:'select_task'};
   if(!originalMatches())return {ok:false,error:'source_changed'};
   const r=currentRevision();if(mode==='revision'&&!String(r.text||'').trim())return {ok:false,error:'empty_revision'};
   return contract.prepare({session:clone(source),task:clone(activeTask()),requestId:makeId(),revisionText:mode==='revision'?String(r.text||''):null,focus:mode==='revision'?String(r.focus||''):''},now());
  }
  function explain(error){
   const code=error?.code||error?.error||error?.message||error;
   return ({request_too_large:'This response is too large for direct feedback. Your saved answer remains available; use a shorter practice task or optional external review.',select_task:'Choose the task you want feedback on.',empty_revision:'Write your own revision first, or ask for feedback on the original answer.',offline:'You are offline. Your work stays here; try feedback again when you have a connection.',not_connected:'Direct feedback is not available in this browser yet. Your saved work and other practice remain available.',feedback_unavailable:'Direct feedback is not available yet. Your answer is safe and you can keep studying.',source_pending:'This submitted answer has not reached your study account yet. Keep studying, then try again after the normal sync.',source_changed:'The saved original no longer matches this review. Your revision stays here; reopen the saved answer before requesting feedback.',invalid_review:'The review could not be verified against your answer. No feedback was saved. You can try again.',timeout:'The feedback request took too long. Your work is safe; you can retry when you want.',review_busy:'Feedback is temporarily busy. You can keep studying and ask again later.',review_timeout:'The feedback request took too long. Your work is safe; you can retry when you want.',rate_limited:'Feedback is temporarily busy. You can keep studying and ask again later.',invalid_source:'This response cannot be reviewed yet. Your saved work is unchanged.','invalid-source':'This response cannot be reviewed yet. Your saved work is unchanged.','text-required':'This review needs typed words or a transcript. It does not listen to recordings. You can keep studying without adding one.','hash-unavailable':'This browser could not prepare a verified review. Your work is safe and other practice remains available.'})[code]||'Feedback could not be obtained. Your work is safe; retry when you want or keep studying.';
  }
  function cacheReview(review,request){
   const loaded=localRead(storage,CACHE_KEY);if(!loaded.ok)return false;
   const entries=loaded.entries.filter(e=>e.sourceHash!==review.sourceHash);
   entries.push({sourceHash:review.sourceHash,requestId:request.requestId,sessionId:source.id,taskId:selected,at:now(),review:clone(review)});
   return localWrite(storage,CACHE_KEY,entries.slice(-MAX_CACHE));
  }
  async function loadCached(){
   const ticket=serial,taskId=selected;if(!taskId)return;const loaded=localRead(storage,CACHE_KEY);if(!loaded.ok){cacheWarning='Saved local feedback could not be read; it has been left untouched.';return;}
   for(const mode of currentRevision().text?.trim()?['revision','original']:['original']){
    const identity=snapshot(mode);let prepared;try{prepared=await prepare(mode);}catch{continue;}
    if(!validView()||ticket!==serial||taskId!==selected||!originalMatches())return;
    // A changed or unavailable revision does not invalidate the saved original.
    if(identity!==snapshot(mode)||!prepared.ok)continue;
    const entry=loaded.entries.filter(e=>e.sourceHash===prepared.request.sourceHash&&e.sessionId===source.id&&e.taskId===selected&&Number.isFinite(e.at)&&e.at<=now()).sort((a,b)=>b.at-a.at)[0];if(!entry)continue;
    const validation=contract.validateResponse(entry.review,{...prepared.request,requestId:entry.requestId});
    if(validation.ok){
     statusMode=mode;renderResult(validation.feedback,mode);status('Saved feedback on this exact '+(mode==='revision'?'revision':'answer')+' · kept in this browser.');
     // Only separate result panels can show both reviews at once.
     if(!revisionRoot||mode==='original')return;
    }
   }
  }
  async function request(mode){
   if(!validView())return;statusMode=mode;cancel('');const ticket=serial,identity=snapshot(mode);let prepared;
   try{prepared=await prepare(mode);}catch{status('Feedback could not be prepared. Your work is unchanged.');return;}
   if(!validView()||ticket!==serial||identity!==snapshot(mode))return;
   if(!prepared.ok){status(explain(prepared));return;}
   if(new TextEncoder().encode(JSON.stringify(prepared.request)).length>40000){status(explain('request_too_large'));return;}
   if(!isOnline()){status(explain('offline'));return;}
   const controller=new AbortController();pending={controller,mode,identity,timer:null};
   pending.timer=setTimer(()=>{if(pending?.controller===controller){cancel('');status(explain('timeout'));}},35000);buttons();status('Checking this '+(mode==='revision'?'change':'answer')+'… You can cancel or keep studying.');
   try{
    const response=await transport.reviewIELTS(prepared.request,{signal:controller.signal});
    if(!validView()||ticket!==serial||controller.signal.aborted||identity!==snapshot(mode)||!originalMatches())return;
    const validation=contract.validateResponse(response,prepared.request);if(!validation.ok){status(explain('invalid_review'));return;}
    const saved=cacheReview(response,prepared.request);renderResult(validation.feedback,mode);
    status(saved?'Feedback ready · saved in this browser.':'Feedback is shown here, but it could not be saved locally. Your answer is unchanged.');
   }catch(error){if(validView()&&ticket===serial&&!controller.signal.aborted)status(explain(error));}
   finally{if(pending?.controller===controller){clearTimer(pending.timer);pending=null;buttons();}}
  }
  const scopedKey=()=>JSON.stringify([source.id,source.completedAt,selected]);
  async function chooseTask(){
   cancel('');displayed=null;focusReviews.clear();hasRevisionResult=false;const result=q('[data-review-result]');if(result)result.innerHTML='';scopedText='';scopedFocus='';scopedDirty=false;scopedToken=0;scopeBinding='';
   const label=q('[data-selected-task]');if(label)label.textContent=activeTask()?.title||'Choose one task above.';
   if(multiple){
    const loaded=localRead(storage,SCOPED_KEY),entry=loaded.entries.find(e=>e.key===scopedKey());
    if(loaded.ok&&entry&&typeof entry.text==='string'&&entry.text.length<=15000&&typeof entry.focus==='string'&&entry.focus.length<=500&&Number.isFinite(entry.at)&&entry.at<=now()+1000){scopedText=entry.text;scopedFocus=entry.focus;scopedToken=entry.at;}
    scopeBinding=scopedKey();const kept=unsavedScopes.get(scopeBinding);if(kept){scopedText=kept.text;scopedFocus=kept.focus;scopedToken=kept.token;scopedDirty=true;}const text=q('[data-review-field="revision"]');if(text){text.value=scopedText;text.disabled=!selected;}const focus=q('[data-review-field="focus"]');if(focus){focus.value=scopedFocus;focus.disabled=!selected;}
    if(!loaded.ok)status('Local task revisions cannot be read. They are unchanged; new text can be kept on this page.');
   }
   buttons();if(selected)await loadCached();
  }
  function saveScoped(){
   const loaded=localRead(storage,SCOPED_KEY),key=scopedKey(),existing=loaded.entries.find(e=>e.key===key);
   if(!loaded.ok||scopeBinding!==key||(existing?.at||0)!==scopedToken){status('This task revision could not be saved, or a newer copy exists in another tab. Your text remains here; copy it before leaving.');return false;}
   if(!existing&&loaded.entries.length>=MAX_SCOPED){status('Local revision storage is full. Your text remains here; copy it before leaving.');return false;}
   const at=Math.max(now(),scopedToken+1);const entries=loaded.entries.filter(e=>e.key!==key).concat({key,text:scopedText,focus:scopedFocus,at});
   if(!localWrite(storage,SCOPED_KEY,entries)){status('Your task revision could not be saved. Keep or copy the text on this page before leaving.');return false;}
   scopedToken=at;scopedDirty=false;unsavedScopes.delete(key);status('Task revision saved in this browser only.');return true;
  }
  function revisionChanged(){
   if(pending?.mode==='revision'&&pending.identity!==snapshot('revision'))cancel('Your revision changed. Ask to check the new version when you are ready.');
   focusReviews.delete('revision');
   if(hasRevisionResult){hasRevisionResult=false;if(displayed?.mode==='revision')displayed=null;statusMode='revision';const result=resultNode('revision');if(result)result.innerHTML='';status('Your revision changed; the earlier comparison does not describe these new words.');}
  }
  function click(event){const button=event.target.closest?.('[data-review-action]');if(!button)return;const action=button.dataset.reviewAction;
   if(action==='cancel'){cancel();return;}if(action==='original'||action==='revision')return request(action);
   if(action==='focus'){
    const mode=button.dataset.reviewFocusMode||displayed?.mode,review=focusReviews.get(mode);
    if(!validView()||!originalMatches()||!review||review.taskId!==selected||review.identity!==snapshot(mode)){status('This feedback belongs to an earlier version. Your own words are kept; use your own focus or request a new review.');return;}
    // The chosen action is a revision focus, never text inserted into an answer.
    const actionText=review.action.replace(/\s+/g,' ').trim(),focus=actionText.length<=500?actionText:actionText.slice(0,499).replace(/[\uD800-\uDBFF]$/,'').replace(/\s+\S*$/,'')+'…';
    if(multiple){if(!scopedFocus.trim()){scopedFocus=focus;const field=q('[data-review-field="focus"]');if(field)field.value=focus;scopedDirty=true;unsavedScopes.set(scopedKey(),{text:scopedText,focus:scopedFocus,token:scopedToken});revisionChanged();saveScoped();}q('[data-review-field="revision"]')?.focus();}
    else onFocusRevision(focus);
   }
  }
  function change(event){if(event.target.dataset.reviewField==='task'){selected=event.target.value;return chooseTask();}}
  function input(event){const field=event.target.dataset.reviewField;if(!multiple||!selected||!['revision','focus'].includes(field))return;if(field==='revision')scopedText=event.target.value.slice(0,15000);else scopedFocus=event.target.value.slice(0,500);scopedDirty=true;unsavedScopes.set(scopedKey(),{text:scopedText,focus:scopedFocus,token:scopedToken});revisionChanged();saveScoped();}
  container.innerHTML=`<section class="en-card en-section en-request"><h2>One suggestion</h2>${multiple?`<label>Choose one submitted task <select class="en-input" data-review-field="task"><option value="">Choose a task…</option>${items.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select></label><p data-selected-task>Choose one task above.</p>`:`<p class="en-note">${esc(items[0]?.title||'This submitted response')}</p>`}<p class="en-note">When you ask, the selected task and your answer are sent to OpenAI. Checking a change also sends your revision and focus. Feedback stays in this browser.</p><div class="en-row"><button class="en-button main" data-review-action="original">Get feedback on my answer</button><button class="en-button" data-review-action="cancel" hidden>Cancel request</button></div><p role="status" aria-live="polite" data-review-status></p><div data-review-result></div>${multiple?`<h3>Revision for the selected task only</h3><p class="en-note">The combined revision below is separate. Nothing is copied from it automatically.</p><label>One focus · optional<input class="en-input" data-review-field="focus" maxlength="500" disabled></label><label>Your own revised passage<textarea class="en-text" data-review-field="revision" maxlength="15000" disabled></textarea></label>`:''}${revisionRoot?'':'<div class="en-row"><button class="en-button" data-review-action="revision">Check my change</button></div>'}<p class="en-note">You can study something else at any time. A review never creates a score or completed block.</p></section>`;
  if(revisionRoot){revisionRoot.innerHTML='<p class="en-note">To compare, send the task, original, focus and your revision to OpenAI.</p><div class="en-row"><button class="en-button main" data-review-action="revision">Check my change</button><button class="en-button" data-review-action="cancel" hidden>Cancel request</button></div><p role="status" aria-live="polite" data-review-status></p><div data-review-comparison></div>';revisionRoot.addEventListener('click',click);}
  container.addEventListener('click',click);container.addEventListener('change',change);container.addEventListener('input',input);buttons();
  const cached=selected?loadCached():null;
  // A deliberate request from the saved-answer screen can reuse an existing
  // review. Navigation, cancellation or another request invalidates this one.
  async function requestOriginal(){
   const ticket=serial;
   await cached;
   if(!validView()||ticket!==serial||multiple||pending||displayed?.mode==='original')return;
   return request('original');
  }
  return {ready:cached,requestOriginal,destroy(){disposed=true;cancel('');container.removeEventListener('click',click);container.removeEventListener('change',change);container.removeEventListener('input',input);revisionRoot?.removeEventListener('click',click);},revisionChanged,isPending:()=>!!pending,matchesSource:originalMatches,hasUnsavedWork:()=>scopedDirty};
 }
 return {mount,CACHE_KEY,SCOPED_KEY,hasUnsavedWork:()=>unsavedScopes.size>0};
});
