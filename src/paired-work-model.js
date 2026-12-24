// Shared by the paired client and the private progress service. No storage,
// identity, network or time-of-upload assumptions enter this model.
(function(root,factory){
 const cjs=typeof module==='object'&&module.exports;
 const api=cjs?factory(require('./science-content.js'),require('./science-model.js'),require('./practice-log-model.js'))
   :factory(root.ScienceBank,root.ScienceModel,root.PracticeLog);
 if(cjs)module.exports=api;
 if(root)root.PairedWorkModel=api;
})(globalThis,(B,M,P)=>{
 'use strict';
 const keys=Object.freeze(['science-exercises-v1','practice-results-v1']);
 const [science,practice]=keys,delay=72*3600000;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const check=ok=>{if(!ok)throw Error('paired_work');};
 const empty=key=>key===science?{version:1,sessions:[]}:{version:1,items:[]};
 const index=state=>new Map(state.sessions.map(s=>[s.id,s]));
 const sameSession=(a,b)=>a.created===b.created&&a.unit===b.unit&&a.defer===b.defer&&
   a.ids.length===b.ids.length&&a.ids.every((id,i)=>b.ids[i]===id);
 // Drafts can contain arbitrary pasted text. Only the item's structured input
 // alphabet (including decimal commas and a partial unit) may leave the device.
 function safe(q,raw){
  if(raw==='')return true;
  if(q.model)return false;
  const s=raw.trim().replace(/[−–]/g,'-');
  if(q.choices)return /^[0-4]$/.test(s)&&Number(s)<q.choices.length;
  if(q.formula)return /^[CHO0-9₀-₉\s-]+$/.test(s);
  if(Array.isArray(q.value))return /^[0-9,;\s]+$/.test(s)&&s.split(/[\s,;]+/).filter(Boolean).length<=q.value.length;
  const m=/^([+-]?\d*(?:[.,]\d*)?)\s*([a-zA-Z/²³23]*)$/.exec(s);
  if(!m)return false;
  const unit=x=>x.replace(/²/g,'2').replace(/³/g,'3');
  return !m[2]||(/\d/.test(m[1])&&unit(q.unit||'').startsWith(unit(m[2])));
 }
 function project(state){
  const copy=clone(M.validate(state));
  for(const s of copy.sessions)for(const [id,a] of Object.entries(s.work)){
   if(!safe(B.questions[id],a.draft)){
    // Submitted answers already passed the very same item grammar. Fail
    // closed if a future item introduces a new format without wire support.
    check(!a.at);a.draft='';
   }
  }
  return copy;
 }
 // Canonical key order also matters for revision checks. Visit order can
 // differ from item order after jumping to a skipped question.
 function ordered(state){
  const sessions=state.sessions.map(({id,unit,ids,defer,created,updated,index,work,ended})=>{
   const fields={};
   for(const name of ids){
    const value=work[name];
    if(!value)continue;
    const a=fields[name]={};
    for(const k of ['seen','previous','studied','repeat','draft','help','revealed','later','at','correct','review']){
     if(Object.hasOwn(value,k))a[k]=value[k];
    }
   }
   return {id,unit,ids,defer,created,updated,index,work:fields,ended};
  });
  return {version:1,sessions:sessions.sort((x,y)=>x.created-y.created||compare(x.id,y.id))};
 }
 function validate(key,data){
  if(key===science){
   const copy=clone(M.validate(data));
   for(const s of copy.sessions){
    check(!s.defer||s.unit==='mix');
    for(const [id,a] of Object.entries(s.work)){
     check(safe(B.questions[id],a.draft));
     check(a.seen>=s.created&&(!a.help||a.help>=a.seen)&&(!a.review||a.review>=a.seen));
    }
   }
   return ordered(copy);
  }
  check(key===practice&&data?.version===1&&Array.isArray(data.items)&&Object.keys(data).length===2);
  return {version:1,items:data.items.map(row=>P.stored(row))};
 }
 // A legacy file contains no row IDs. Equal entries in both histories are
 // usually the same save. Keep the larger count at each exact timestamp.
 function practiceUnion(a,b){
  const counts=new Map(),items=a.items.slice();
  for(const row of items){
   const key=JSON.stringify(row);
   counts.set(key,(counts.get(key)||0)+1);
  }
  for(const row of b.items){
   const key=JSON.stringify(row),n=counts.get(key)||0;
   if(n)counts.set(key,n-1);else items.push(row);
  }
  items.sort((x,y)=>y.date.localeCompare(x.date)||y.at-x.at||compare(JSON.stringify(x),JSON.stringify(y)));
  return {version:1,items};
 }
 function compare(x,y){return x<y?-1:x===y?0:1;}
 function combineAnswer(old,next,newer){
  // A submitted answer or a revealed solution freezes that attempt. Never
  // transplant another device's choice or score into its recorded outcome.
  const a={...(old.at||old.revealed?old:next.at||next.revealed||newer?next:old)};
  a.seen=Math.min(old.seen,next.seen);
  if(old.seen===next.seen)a.previous=Math.max(old.previous,next.previous);
  a.repeat=old.repeat||next.repeat;
  // A stale device cannot re-award credit withdrawn on another after sync.
  if(old.at&&old.at===next.at&&old.draft===next.draft)a.later=old.later&&next.later;
  const help=[old.help,next.help].filter(Boolean).sort((a,b)=>a-b);
  if(help.length&&(!a.at||help[0]<=a.at))a.help=help[0];
  const review=Math.max(old.review||0,next.review||0,...help.filter(t=>a.at&&t>a.at));
  if(review)a.review=review;
  if(a.at&&(a.repeat||a.help))a.later=false;
  return a;
 }
 function combineSession(old,next){
  if(!sameSession(old,next))return old;
  const newer=next.updated>old.updated;
  const s={...(newer?next:old),work:{}};
  for(const id of s.ids){
   const a=old.work[id],b=next.work[id];
   if(a&&b)s.work[id]=combineAnswer(a,b,newer);
   else if(a||b)s.work[id]=a||b;
  }
  return s;
 }
 // Only downgrade local independence. A newly discovered old attempt can
 // make a question familiar, but merging devices never manufactures a win.
 // Group simultaneous exposure by unit to avoid relying on array order.
 function replay(state,prior){
  const groups=new Map(),first=new Map();
  for(const s of state.sessions)for(const [id,a] of Object.entries(s.work)){
   const unit=B.questions[id].unitId;
   if(!groups.has(unit))groups.set(unit,[]);
   const list=groups.get(unit);
   for(const kind of ['seen','help','at','review'])if(a[kind])list.push({s,id,a,kind,t:a[kind]});
   // The persisted record stores only the latest review. Consider both
   // branches before that newer timestamp can hide an intervening review.
   for(const previous of prior){
    const branch=previous.get(s.id),b=branch?.work[id];
    if(!b||!sameSession(branch,s))continue;
    for(const kind of ['seen','help','review']){
     if(b[kind]&&b[kind]!==a[kind])list.push({s,id,a,kind:'review',t:b[kind]});
    }
   }
   const head=first.get(id);
   if(!head||head.t>a.seen)first.set(id,{t:a.seen,tie:false});
   else if(head.t===a.seen)head.tie=true;
  }
  for(const list of groups.values()){
   list.sort((a,b)=>a.t-b.t);
   let last=0,studied=false;
   for(let i=0;i<list.length;){
    const t=list[i].t;
    let j=i+1,shared=false;
    while(j<list.length&&list[j].t===t){
     if(list[j].a!==list[i].a)shared=true;
     j++;
    }
    for(let k=i;k<j;k++){
     const {s,id,a,kind}=list[k];
     if(kind==='seen'){
      const earliest=first.get(id);
      a.repeat=a.repeat||earliest.tie||earliest.t<t;
      a.studied=studied;
      a.previous=Math.max(a.previous,last,shared?t:0);
     }
     if(a.later&&(kind==='at'||kind==='seen')){
      a.later=!!(a.studied&&!a.repeat&&!a.help&&!shared&&a.previous>0&&
       a.previous+delay<=Math.min(a.seen,s.created,a.at)&&
       (kind!=='at'||last<=a.seen));
     }
    }
    for(let k=i;k<j;k++)if(list[k].kind==='at'||list[k].kind==='help')studied=true;
    last=t;i=j;
   }
  }
  return state;
 }
 function merge(key,canonical,incoming){
  const a=validate(key,canonical??empty(key)),b=validate(key,incoming??empty(key));
  if(key===practice)return practiceUnion(a,b);
  const sessions=index(a);
  for(const s of b.sessions){
   const old=sessions.get(s.id);
   sessions.set(s.id,old?combineSession(old,s):s);
  }
  const rows=[...sessions.values()];
  return ordered(M.validate(replay({version:1,sessions:rows},[index(a),index(b)])));
 }
 // Keep an unstructured local draft on this device. The paired representation
 // intentionally cannot contain it. Never replace a frozen submitted answer.
 function local(merged,current){
  const result=validate(science,merged),byId=index(M.validate(current??empty(science)));
  for(const s of result.sessions){
   const old=byId.get(s.id);
   if(!old||!sameSession(s,old))continue;
   for(const [id,a] of Object.entries(s.work)){
    const prev=old.work[id];
    if(!a.at&&prev&&!prev.at&&!safe(B.questions[id],prev.draft)&&!a.draft)a.draft=prev.draft;
   }
  }
  return M.validate(result);
 }
 // The caller should keep a private recovery copy before overwriting a losing
 // branch. No conflicting entry is counted as another study session.
 function conflicts(merged,current){
  const byId=index(local(merged,current));
  return (current?.sessions||[]).filter(s=>{
   const dest=byId.get(s.id);
   if(!dest||!sameSession(dest,s))return true;
   return Object.entries(s.work).some(([id,a])=>{
    const b=dest.work[id];
    return !b||!!(a.at&&(a.at!==b.at||a.correct!==b.correct))||
      !!(a.revealed&&!b.revealed)||!!(a.draft&&a.draft!==b.draft);
   });
  }).map(s=>s.id);
 }
 return {keys,validate,merge,project,local,conflicts};
});
