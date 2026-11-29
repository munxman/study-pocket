(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.IELTSImprovementModel=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 // This notebook bound limits stored revision working, never access to study.
 // Existing entries are never evicted; browser quota failures remain explicit.
 const KEY='opitasku-ielts-improvements-v1',DAY=86400000,MAX_ENTRIES=512,MAX_TEXT=15000,MAX_FOCUS=500;
 const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x),stamp=x=>Number.isFinite(x)&&x>0;
 const id=x=>typeof x==='string'&&x.length>0&&x.length<=200&&/^[a-zA-Z0-9._:-]+$/.test(x);
 const clone=x=>JSON.parse(JSON.stringify(x)),fresh=()=>({version:1,entries:[]});
 const ownWork=a=>a.recorded===true||record(a.texts)&&a.taskIds.some(k=>typeof a.texts[k]==='string'&&a.texts[k].trim());
 function validSource(a,now=Date.now()){
  return stamp(now)&&record(a)&&id(a.id)&&['writing','speaking'].includes(a.kind)&&
   (!Object.hasOwn(a,'participant')||['hendrik','learner'].includes(a.participant))&&
   !a.closed&&(!a.status||a.status==='submitted')&&stamp(a.startedAt)&&stamp(a.completedAt)&&
   a.startedAt<=a.completedAt&&a.completedAt<=now&&
   (a.updatedAt==null||stamp(a.updatedAt)&&a.updatedAt>=a.startedAt&&a.updatedAt<=now)&&
   Array.isArray(a.taskIds)&&a.taskIds.length>0&&a.taskIds.length<=8&&a.taskIds.every(id)&&new Set(a.taskIds).size===a.taskIds.length&&
   (!a.texts||record(a.texts)&&Object.values(a.texts).every(t=>typeof t==='string'))&&ownWork(a);
 }
 const entryFields=['sessionId','kind','taskIds','sourceCompletedAt','text','focus','evaluationId','updatedAt','completedAt','deferredUntil'];
 function validEntry(e){
  return record(e)&&Object.keys(e).every(k=>entryFields.includes(k))&&id(e.sessionId)&&['writing','speaking'].includes(e.kind)&&
   Array.isArray(e.taskIds)&&e.taskIds.length>0&&e.taskIds.length<=8&&e.taskIds.every(id)&&new Set(e.taskIds).size===e.taskIds.length&&
   stamp(e.sourceCompletedAt)&&typeof e.text==='string'&&e.text.length<=MAX_TEXT&&typeof e.focus==='string'&&e.focus.length<=MAX_FOCUS&&
   (e.evaluationId===null||id(e.evaluationId))&&stamp(e.updatedAt)&&e.updatedAt>=e.sourceCompletedAt&&
   (e.completedAt===0||stamp(e.completedAt)&&e.completedAt>=e.sourceCompletedAt&&e.completedAt<=e.updatedAt&&!!e.text.trim())&&
   (e.deferredUntil===0||stamp(e.deferredUntil)&&e.deferredUntil>e.updatedAt&&e.deferredUntil<=e.updatedAt+7*DAY);
 }
 function validState(s){return record(s)&&Object.keys(s).every(k=>['version','entries'].includes(k))&&s.version===1&&Array.isArray(s.entries)&&s.entries.length<=MAX_ENTRIES&&s.entries.every(validEntry)&&new Set(s.entries.map(e=>e.sessionId)).size===s.entries.length;}
 function read(storage){
  try{const raw=storage.getItem(KEY);if(raw===null)return {ok:true,state:fresh(),error:null};if(typeof raw!=='string'||raw.length>9000000)return {ok:false,state:null,error:'unreadable'};const state=JSON.parse(raw);return validState(state)?{ok:true,state,error:null}:{ok:false,state:null,error:'unreadable'};}
  catch(error){return {ok:false,state:null,error:error instanceof SyntaxError?'unreadable':'storage-unavailable'};}
 }
 function entryFor(source,state){
  if(!record(source)||!validState(state))return null;
  const e=state.entries.find(e=>e.sessionId===source.id);
  return e&&e.kind===source.kind&&e.sourceCompletedAt===source.completedAt&&JSON.stringify(e.taskIds)===JSON.stringify(source.taskIds)?clone(e):null;
 }
 function sources(ielts,now){
  if(!record(ielts)||ielts.version!==1||!Array.isArray(ielts.sessions))return [];
  const counts=new Map();for(const a of ielts.sessions)if(a?.id)counts.set(a.id,(counts.get(a.id)||0)+1);
  return ielts.sessions.filter(a=>counts.get(a?.id)===1&&validSource(a,now));
 }
 function latestCompletedAt(ielts,state,now=Date.now()){
  if(!validState(state)||!stamp(now))return 0;
  return Math.max(0,...sources(ielts,now).map(a=>entryFor(a,state)).filter(e=>e&&e.completedAt&&e.completedAt<=now&&e.updatedAt<=now+1000).map(e=>e.completedAt));
 }
 function choose(ielts,state,now=Date.now(),{skill}={}){
  if(!stamp(now)||!record(ielts)||ielts.version!==1||!Array.isArray(ielts.sessions)||!validState(state)||skill!==undefined&&!['writing','speaking'].includes(skill))return null;
  const eligible=sources(ielts,now).filter(a=>!skill||a.kind===skill),evaluations=Array.isArray(ielts.evaluations)?ielts.evaluations:[];
  const counts=new Map();for(const e of evaluations)if(e?.id)counts.set(e.id,(counts.get(e.id)||0)+1);
  const choices=[];
  for(const a of eligible){
   const entry=entryFor(a,state),stored=state.entries.find(e=>e.sessionId===a.id);
   if(stored&&!entry||entry&&(entry.updatedAt>now+1000||entry.completedAt>now||entry.deferredUntil>now))continue;
   const feedback=evaluations.filter(e=>record(e)&&id(e.id)&&counts.get(e.id)===1&&e.sessionId===a.id&&e.kind===a.kind&&['ChatGPT','Teacher','Official result'].includes(e.source)&&typeof e.feedback==='string'&&e.feedback.trim()&&stamp(e.at)&&e.at>=a.completedAt&&e.at<=now&&now-e.at<=30*DAY).sort((x,y)=>y.at-x.at||x.id.localeCompare(y.id))[0];
   let reason,at;
   if(entry&&!entry.completedAt&&entry.text.trim()){reason='draft';at=entry.updatedAt;}
   else if(feedback&&(!entry?.completedAt||feedback.at>entry.completedAt)){reason='feedback';at=feedback.at;}
   else if(!entry?.completedAt&&now-a.completedAt<=30*DAY){reason='self-check';at=a.completedAt;}
   else continue;
   choices.push({sessionId:a.id,kind:a.kind,source:clone(a),entry,evaluationId:feedback?.id||null,reason,at});
  }
  const order={draft:0,feedback:1,'self-check':2};
  choices.sort((a,b)=>order[a.reason]-order[b.reason]||b.at-a.at||a.sessionId.localeCompare(b.sessionId));
  if(!choices.length)return null;const {at,...choice}=choices[0];return choice;
 }
 function sameText(source,text){const normalize=t=>String(t).replace(/\s+/g,' ').trim();const original=source.taskIds.map(k=>source.texts?.[k]||'').filter(t=>t.trim()).join('\n\n');return !!original&&normalize(original)===normalize(text);}
 function change(storage,source,values,now,options,deferOnly){
  const fail=(error,state=null,entry=null)=>({ok:false,state,entry,error});
  if(!validSource(source,now))return fail('invalid-source');
  const loaded=read(storage);if(!loaded.ok)return {...loaded,entry:null};
  const state=loaded.state,existing=state.entries.find(e=>e.sessionId===source.id),bound=entryFor(source,state);
  if(existing&&!bound)return fail('source-changed',state,existing);
  const expected=options.expectedUpdatedAt??0;
  if(!Number.isFinite(expected)||expected<0||(existing?.updatedAt||0)!==expected)return fail('conflict',state,bound);
  if(existing&&(existing.updatedAt>now+1000||existing.completedAt>now))return fail('invalid-time',state,bound);
  if(!existing&&state.entries.length>=MAX_ENTRIES)return fail('notebook-full',state);
  // updatedAt is only a local optimistic-concurrency token. Same-ms edits advance
  // it by one millisecond; completedAt stays the actual local action time.
  const updatedAt=Math.max(now,(existing?.updatedAt||0)+1);
  if(updatedAt>now+1000)return fail('invalid-time',state,bound);
  let entry;
  if(deferOnly){
   const hours=options.hours??24;if(!Number.isFinite(hours)||hours<=0||hours>168)return fail('invalid-values',state,bound);
   entry={...(bound||{sessionId:source.id,kind:source.kind,taskIds:[...source.taskIds],sourceCompletedAt:source.completedAt,text:'',focus:'',evaluationId:null,completedAt:0}),updatedAt,deferredUntil:updatedAt+hours*3600000};
  }else{
   if(!record(values)||Object.keys(values).some(k=>!['text','focus','evaluationId'].includes(k))||typeof values.text!=='string'||values.text.length>MAX_TEXT||values.focus!==undefined&&(typeof values.focus!=='string'||values.focus.length>MAX_FOCUS)||values.evaluationId!=null&&!id(values.evaluationId))return fail('invalid-values',state,bound);
   const complete=options.complete===true;
   if(complete&&!values.text.trim())return fail('empty',state,bound);
   if(complete&&sameText(source,values.text))return fail('unchanged',state,bound);
   entry={sessionId:source.id,kind:source.kind,taskIds:[...source.taskIds],sourceCompletedAt:source.completedAt,text:values.text,focus:values.focus||'',evaluationId:values.evaluationId||null,updatedAt,completedAt:complete?now:0,deferredUntil:0};
  }
  const next={version:1,entries:state.entries.map(e=>e.sessionId===source.id?entry:e)};if(!existing)next.entries.push(entry);
  if(!validState(next))return fail('invalid-values',state,bound);
  const raw=JSON.stringify(next);
  try{storage.setItem(KEY,raw);if(storage.getItem(KEY)!==raw)return fail('save-failed',state,bound);}
  catch{return fail('save-failed',state,bound);}
  return {ok:true,state:clone(next),entry:clone(entry),error:null};
 }
 const save=(storage,source,values,now=Date.now(),options={})=>change(storage,source,values,now,options,false);
 const defer=(storage,source,now=Date.now(),options={})=>change(storage,source,null,now,options,true);
 return {KEY,DAY,MAX_ENTRIES,MAX_TEXT,MAX_FOCUS,read,save,defer,choose,entryFor,validSource,latestCompletedAt};
});
