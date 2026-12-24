'use strict';
(function(root){
 const B=typeof module==='object'&&module.exports?require('./science-content.js'):root.ScienceBank;
 const threeDays=72*3600000,connection='study-pocket:connection:v1';
 const get=id=>B.units.find(u=>u.id===id);
 const validTime=t=>Number.isSafeInteger(t)&&t>0&&t<=8640000000000000;
 const knownKeys=(obj,keys)=>Object.keys(obj).every(k=>keys.includes(k));
 const numbers='₀₁₂₃₄₅₆₇₈₉';
 function evaluate(q,raw){
  if(q.model)return null;
  let s=String(raw??'').trim().replace(/[−–]/g,'-');
  if(q.choices)return /^[0-4]$/.test(s)&&Number(s)<q.choices.length?Number(s)===q.value:null;
  if(q.formula){
   s=s.replace(/[₀-₉]/g,n=>numbers.indexOf(n)).replace(/[\s-]/g,'');
   if(!s||!/^[CHO0-9]+$/.test(s))return null;
   return q.value.includes(s);
  }
  if(Array.isArray(q.value)){
   const a=s.split(/[\s,;]+/);
   if(a.length!==q.value.length||!a.every(x=>/^\d+$/.test(x)))return null;
   return a.every((x,i)=>Number(x)===q.value[i]);
  }
  if(q.unit){
   s=s.replace(/³/g,'3').replace(/²/g,'2');
   const end=q.unit.replace(/³/g,'3').replace(/²/g,'2');
   if(s.endsWith(end))s=s.slice(0,-end.length).trim();
  }
  s=s.replace(',','.');
  if(!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s))return null;
  return Number(s)===q.value;
 }
 function answer(q){
   if(q.choices)return q.choices[q.value];
   if(q.formula)return q.value[0].replace(/[0-9]/g,x=>numbers[x]);
   if(Array.isArray(q.value))return q.value.join(', ');
   return (q.lang==='en'?String(q.value):String(q.value).replace('.',','))+(q.unit?' '+q.unit:'');
 }
 function history(state){
   const times={},seen=new Set(),done=new Set();
   for(const s of state.sessions)for(const [id,a] of Object.entries(s.work)){
    const q=B.questions[id];if(!q)continue;
    seen.add(id);
    if(a.at||a.help)done.add(q.unitId);
    times[q.unitId]=Math.max(times[q.unitId]||0,a.seen,a.at||0,a.help||0,a.review||0);
   }
   return {times,seen,done};
 }
 // Only actual submitted answers affect recent subject days. Opening a
 // question, looking at a model or entering an external mark never does.
 function activity(state,now=Date.now()){
   const out=[];
   for(const s of validate(state).sessions)for(const [id,a] of Object.entries(s.work)){
    if(!a.at||a.at>now||a.at<a.seen)continue;
    const q=B.questions[id];
    out.push({subject:q.subject,topic:q.unitId,at:a.at,correct:a.correct,assisted:!!(q.worked||a.help),later:a.later===true});
   }
   return out;
 }
 function mixed(state,count,now,random=Math.random){
   const {times,seen,done}=history(state);
   const used={},list=[],follow=new Map();
   // Prefer an unfamiliar delayed application in a topic where a response
   // needed help or went wrong. A familiar success cannot retire this cue.
   for(const a of activity(state,now).sort((a,b)=>a.at-b.at)){
    if(!a.correct||a.assisted)follow.set(a.topic,a.at);
    else if(a.later)follow.delete(a.topic);
   }
   const pool=B.units.flatMap(u=>u.reserve.map(q=>({q,r:random(),repeat:seen.has(q.id),due:done.has(u.id)&&now-times[u.id]>=threeDays})));
   while(list.length<count&&pool.length){
    const rank=x=>(x.repeat?100:0)+(used[x.q.unitId]||0)*5+(x.due?(follow.has(x.q.unitId)?0:1):2)+x.r;
    pool.sort((a,b)=>rank(a)-rank(b));
    const q=pool.shift().q;
    used[q.unitId]=(used[q.unitId]||0)+1;
    list.push(q.id);
   }
   return list;
 }
 function create(state,unit,id,count=3,defer=false,now=Date.now(),random=Math.random){
   if(!validTime(now)||state.sessions.some(s=>s.id===id))throw Error('session');
   if(unit==='mix'?![3,6,12].includes(count):!get(unit))throw Error('unit');
   const ids=unit==='mix'?mixed(state,count,now,random):get(unit).steps.map(q=>q.id);
   const session={id,unit,ids,defer:unit==='mix'&&!!defer,created:now,updated:now,index:0,work:{},ended:0};
   state.sessions.push(session);return session;
 }
 function visit(state,s,now=Date.now()){
   const id=s.ids[s.index],q=B.questions[id];
   if(s.ended||!q)return;
   if(!s.work[id]){
     const h=history(state),last=h.times[q.unitId]||0;
     s.work[id]={seen:now,previous:last,studied:h.done.has(q.unitId),repeat:h.seen.has(id),draft:''};
   }else{
     const a=s.work[id];
     if(a.at||a.help||q.worked)a.review=now;
   }
   s.updated=now;
   return s.work[id];
 }
 function submit(state,s,now=Date.now()){
   const id=s.ids[s.index],q=B.questions[id],a=s.work[id];
   if(s.ended||!a||a.at||a.revealed||q.model||!validTime(now)||now<Math.max(s.created,a.seen,a.help||0))return false;
   const result=evaluate(q,a.draft);if(result===null)return false;
   const last=history(state).times[q.unitId];
   // A local, first-seen mixed application only. Other apps, paper and help
   // outside this page remain unknown. Opening early disqualifies this attempt.
   a.later=!!(q.mixed&&!a.repeat&&!a.help&&a.studied&&a.previous>0&&a.previous<=s.created-threeDays&&
    a.previous<=a.seen-threeDays&&a.previous<=now-threeDays&&last===a.seen&&now>=a.seen&&a.seen>=s.created);
   a.at=now;a.correct=result;s.updated=now;return true;
 }
 function summary(s){
   const rows=Object.values(s.work).filter(a=>a.at&&typeof a.correct==='boolean');
   function pair(sub){return [sub.filter(a=>a.correct).length,sub.length];}
   return {all:pair(rows),repeat:pair(rows.filter(a=>a.repeat)),fresh:pair(rows.filter(a=>!a.repeat)),later:pair(rows.filter(a=>a.later)),help:pair(rows.filter(a=>a.help&&a.help<=a.at))};
 }
 function scope(storage){
  const pair=storage.getItem(connection),prefix='study-science:v1:';
  if(pair===null)return prefix+'local';
  const p=JSON.parse(pair);
  if(p?.confirmed!==true||!/^[a-f0-9]{64}$/.test(p.invitationHash))throw Error('connection');
  return prefix+p.invitationHash;
 }
 function validate(state){
  if(state?.version!==1||!Array.isArray(state.sessions)||!knownKeys(state,['version','sessions']))throw Error('format');
  const ids=new Set();
  for(const s of state.sessions){
   if(!s||!knownKeys(s,['id','unit','ids','defer','created','updated','index','work','ended'])||!validTime(s.created)||!validTime(s.updated)||typeof s.id!=='string'||!/^[a-zA-Z0-9-]{1,90}$/.test(s.id)||ids.has(s.id)||!Array.isArray(s.ids)||new Set(s.ids).size!==s.ids.length||
     (s.unit==='mix'?![3,6,12].includes(s.ids.length):!get(s.unit)||s.ids.length!==get(s.unit).steps.length)||
     !s.ids.every((id,i)=>typeof id==='string'&&Object.hasOwn(B.questions,id)&&(s.unit==='mix'?B.questions[id].mixed:get(s.unit).steps[i].id===id))||
     !Number.isInteger(s.index)||!s.ids[s.index]||!s.work||Array.isArray(s.work)||typeof s.work!=='object'||typeof s.defer!=='boolean'||(s.ended!==0&&!validTime(s.ended)))throw Error('session');
   ids.add(s.id);
   for(const [key,a] of Object.entries(s.work)){
    if(!s.ids.includes(key)||!validTime(a?.seen)||!knownKeys(a,['seen','previous','studied','repeat','draft','at','help','revealed','correct','later','review'])||
      (a.revealed!==undefined&&(!a.help||a.revealed!==true))||(!a.at&&(a.later!==undefined||a.correct!==undefined))||
      (a.later&&(!B.questions[key].mixed||a.repeat||!a.studied||!a.previous||a.help||a.previous+threeDays>Math.min(s.created,a.seen,a.at)))||typeof a.draft!=='string'||a.draft.length>120||typeof a.repeat!=='boolean'||typeof a.studied!=='boolean'||
      (a.previous!==0&&!validTime(a.previous))||[a.help,a.at,a.review].some(t=>t!==undefined&&!validTime(t))||
      (a.at&&(a.at<Math.max(s.created,a.seen,a.help||0)||a.revealed||typeof a.later!=='boolean'||typeof a.correct!=='boolean'||evaluate(B.questions[key],a.draft)!==a.correct)))throw Error('answer');
   }
  }
  return state;
 }
 function open(storage){
  const key=scope(storage);
  let snapshot=storage.getItem(key);
  const state=snapshot===null?{version:1,sessions:[]}:validate(JSON.parse(snapshot));
  function guard(){
   let same=false;
   try{same=key===scope(storage);}catch{}
   if(!same)throw Error('scope');
   if(snapshot!==storage.getItem(key))throw Error('stale');
  }
  function save(){
   guard();const value=JSON.stringify(validate(state));
   storage.setItem(key,value);
   if(value!==storage.getItem(key))throw Error('save');
   snapshot=value;
  }
  // A file selected explicitly by the learner. It never contains connection data
  // or gets added to the progress payload. Use a one-way, file-specific scope tag.
  const format='science-exercises-v1';
  async function scopeTag(salt){
   if(key.endsWith(':local'))return 'local';
   const data=new TextEncoder().encode(format+'|'+salt+'|'+key);
   const digest=await globalThis.crypto.subtle.digest('SHA-256',data);
   return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function exportFile(){
   guard();
   const salt=globalThis.crypto.randomUUID(),tag=await scopeTag(salt);
   guard();
   if(!state.sessions.length)throw Error('empty');
   return JSON.stringify({format,salt,tag,state:validate(state)});
  }
  async function preview(text){
   guard();
   if(typeof text!=='string'||text.length>16000000)throw Error('file');
   const data=JSON.parse(text);
   if(data?.format!==format||typeof data.salt!=='string'||!/^[a-f0-9-]{36}$/.test(data.salt)||
     data.tag!==await scopeTag(data.salt))throw Error('file');
   guard();
   const incoming=validate(data.state),existing=new Map(state.sessions.map(x=>[x.id,x]));
   const added=[],before=JSON.stringify(state);
   let same=0,conflict=0;
   for(const a of incoming.sessions){
    const previous=existing.get(a.id);
    if(!previous)added.push(a);
    else if(JSON.stringify(previous)===JSON.stringify(a))same++;
    else conflict++;
   }
   function confirm(){
    guard();
    if(JSON.stringify(state)!==before)throw Error('stale');
    if(!added.length)return 0;
    const merged=validate({version:1,sessions:state.sessions.concat(added)});
    const value=JSON.stringify(merged);
    storage.setItem(key,value);
    if(value!==storage.getItem(key))throw Error('save');
    snapshot=value;state.sessions=merged.sessions;
    return added.length;
   }
   return {count:added.length,same,conflict,confirm};
  }
  return {state,save,guard,key,exportFile,preview};
 }
 function suggest(state,now=Date.now()){
  const pending=state.sessions.filter(s=>!s.ended).sort((a,b)=>b.updated-a.updated)[0];
  if(pending)return {text:'Jätkan pooleli · '+(get(pending.unit)?.name||'segaharjutus'),href:'./science.html?resume='+pending.id};
  const h=history(state);
  if(B.units.some(u=>h.done.has(u.id)&&now-h.times[u.id]>=threeDays&&u.reserve.some(q=>!h.seen.has(q.id))))return {text:'Proovin kolme eri teema ülesannet',href:'./science.html?mix=3'};
  const next=B.units.find(u=>!h.done.has(u.id));
  return next?{text:'Proovin ise · '+next.name,href:'./science.html?unit='+next.id}:{text:'Keemia ja füüsika · segaharjutus',href:'./science.html'};
 }
 const api={evaluate,answer,history,create,visit,submit,get,activity,summary,validate,open,suggest,connection,scope};
 if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.ScienceModel=api;
})(globalThis);
