(function(root,factory){const api=factory();root.QuantEngine=api;if(typeof module==='object'&&module.exports)module.exports=api;})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 const DAY=86400000,FIRST=[0,1,4,5],ROUTING_VERSION=1;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const fresh=()=>({version:1,serial:0,cards:{},sessions:[],activeId:null});
 const active=s=>s.sessions.find(a=>a.id===s.activeId)||null;
 const topic=(b,a)=>b.topics.find(t=>t.id===a.concept);
 const time=x=>Number.isFinite(x)&&x>0?x:0;
 const route=(t,i)=>t.followupVersion===ROUTING_VERSION?t.followups?.[i]:null;
 const routeIndices=t=>Object.keys(t.followups||{}).map(Number).filter(i=>route(t,i));
 const matching=(t,r)=>[r.simpleIndex,r.applicationIndex].every(i=>Number.isInteger(i)&&t.questions[i]?.skill===r.skill);
 // Retain the original starter order, then include all remaining authored skills.
 const starters=t=>t.followups?[...new Set([...FIRST,...routeIndices(t)])].filter(i=>route(t,i)&&matching(t,route(t,i))):FIRST;
 // Signals a supplied relationship. Unit constants and molecular double
 // bonds alone are not a method. Absence of a match does not prove reasoning.
 const suppliedFormula=q=>/[a-zΔλ]\s*=\s*(?:[a-zΔλõäöü]+\s*[×÷*/+−-]|\d+\s*\(\s*[a-z])/i.test(q?.prompt||'');
 // The legacy bank ended at index 5. A newly appended item cannot
 // retroactively identify a missing or invalid historical reference.
 const authored=(t,a,i)=>Number.isInteger(i)&&(a.routingVersion===ROUTING_VERSION||i<6)?t?.questions[i]:null;
 const personal=a=>(!a.participant||['learner','hendrik'].includes(a.participant))&&!a.paper&&!String(a.id).startsWith('trial-');
 function restore(raw,b){
  if(raw==null)return fresh();const s=typeof raw==='string'?JSON.parse(raw):clone(raw);
  if(s.version!==1||!Array.isArray(s.sessions)||!s.cards||typeof s.cards!=='object'||Array.isArray(s.cards)||!Number.isSafeInteger(s.serial)||s.serial<0)throw Error('Õpiajalugu vajab kontrollimist.');
  const ids=new Set();for(const a of s.sessions){const t=topic(b,a);if(!t||typeof a.id!=='string'||ids.has(a.id)||!['question','lesson','check','done'].includes(a.stage)||!Number.isInteger(a.questionIndex)||!t.questions[a.questionIndex]||!Number.isInteger(a.checkIndex)||!t.questions[a.checkIndex])throw Error('Varasem plokk ei sobi selle õppepaketiga.');
   if(a.routingVersion!==undefined){const r=route(t,a.routeIndex);if(a.routingVersion!==ROUTING_VERSION||!r||!matching(t,r)||a.initialSkill!==r.skill||a.initialSkill!==t.questions[a.questionIndex].skill||a.checkSkill!==r.skill||a.checkSkill!==t.questions[a.checkIndex].skill||![a.routeIndex,r.simpleIndex,r.applicationIndex].includes(a.questionIndex)||![a.routeIndex,r.simpleIndex,r.applicationIndex].includes(a.checkIndex))throw Error('Selle oskuse töö vajab sobivat õppepaketti. Kontrolli uuendust.');}
   ids.add(a.id);
  }
  if(s.activeId&&!ids.has(s.activeId))throw Error('Pooleli töö viide ei sobi.');return s;
 }
 function seen(s,id){return new Set(s.sessions.filter(a=>a.concept===id&&a.answeredAt&&personal(a)).map(a=>a.questionIndex));}
 function count(s,id,index){return s.sessions.filter(a=>a.concept===id&&personal(a)).reduce((n,a)=>n+Number(!!a.answeredAt&&a.questionIndex===index)+Number(!!(a.checkAnsweredAt||a.completedAt)&&typeof a.checkCorrect==='boolean'&&a.checkIndex===index),0);}
 // Derive exact-skill evidence from immutable attempts, not a last-write-wins
 // topic card. Historical flags are never rewritten or upgraded by this view.
 function skillEvidence(s,b,concept,probes=null){
  const t=b.topics.find(t=>t.id===concept);if(!t)return {};
  const evidence={},events=[],answered=new Set();let knownExposure=0,unknownAt=Infinity;
  for(const a of s.sessions.filter(x=>x.concept===concept&&personal(x))){
   knownExposure=Math.max(knownExposure,time(a.answeredAt),time(a.taughtAt),time(a.checkAnsweredAt||a.completedAt));
   const first=authored(t,a,a.questionIndex)?.skill,check=authored(t,a,a.checkIndex)?.skill;
   if((!first||!time(a.answeredAt))&&typeof a.correct==='boolean')unknownAt=Math.min(unknownAt,time(a.answeredAt));
   if((!check||!time(a.checkAnsweredAt||a.completedAt))&&typeof a.checkCorrect==='boolean')unknownAt=Math.min(unknownAt,time(a.checkAnsweredAt||a.completedAt));
   if(first&&time(a.answeredAt)&&typeof a.correct==='boolean')events.push({at:a.answeredAt,order:0,skill:first,kind:'first',a,correct:a.correct});
   if(time(a.taughtAt)){const taught=a.routingVersion?[first]:[...new Set(t.questions.slice(0,6).map(q=>q.skill))];for(const skill of taught.filter(Boolean))events.push({at:a.taughtAt,order:1,skill,kind:'exposure',a});}
   if(check&&time(a.checkAnsweredAt||a.completedAt)&&typeof a.checkCorrect==='boolean')events.push({at:a.checkAnsweredAt||a.completedAt,order:2,skill:check,kind:'check',a,correct:a.checkCorrect});
  }
  const stored=s.cards[concept]||{},external=Math.max(time(stored.lastExternalExposure),time(stored.lastExposure)>knownExposure?time(stored.lastExposure):0);
  // A video opened on another device may sync after the answer. Replay its
  // actual saved exposure time before judging whether later recall resolved a miss.
  if(external)for(const skill of new Set(t.questions.map(q=>q.skill)))events.push({at:external,order:-1,skill,kind:'exposure',a:{id:'external-exposure'}});
  events.sort((a,b)=>a.at-b.at||a.order-b.order||a.a.id.localeCompare(b.a.id));
  for(const e of events){const c=evidence[e.skill]||(evidence[e.skill]={attempts:0,lastExposure:0,due:0,needsHelp:false,failures:0,delayedSuccesses:0,lastWrongAt:0,lastIndependentAt:0});
   const a=e.a;
   const independent=a.assisted===false&&(!time(a.helpedAt)||a.helpedAt>e.at);
   const labelled=e.kind==='first'&&a.delayedProbe===true&&independent;
   const eligible=labelled&&a.delayedEligibleAtStart===true&&c.attempts>0&&c.lastExposure>0&&time(a.startedAt)>=c.lastExposure+DAY&&a.startedAt>=c.due&&e.at>=a.startedAt;
   // Old repeated=false flags cannot erase a prior answer, including a check.
   // Classifications are derived at read time and never overwrite saved flags.
   const familiar=answered.has(a.questionIndex)||a.repeatedQuestion===true;
   const recent=c.lastExposure&&time(a.startedAt)&&(a.startedAt<c.lastExposure+DAY||e.at<c.lastExposure+DAY);
   const status=!eligible?(recent?'Recent':'Unknown'):
    familiar?'Familiar':unknownAt<=e.at?'Unknown':'Fresh';
   if(probes&&e.kind==='first'&&independent&&(labelled||recent&&a.delayedProbe===false))probes.set(a.id,status);
   if(e.kind!=='exposure'){
    answered.add(e.kind==='first'?a.questionIndex:a.checkIndex);
    c.attempts++;
    if(e.kind==='first'&&independent)c.lastUnaidedAt=e.at;
    if(!e.correct){c.needsHelp=true;c.failures++;c.delayedSuccesses=0;c.lastWrongAt=e.at;c.familiarStreak=0;}
    else if(e.kind==='first'&&a.confidence!=='sure'){c.needsHelp=true;c.delayedSuccesses=0;c.familiarStreak=0;}
    else if(e.kind==='first'&&independent){
     c.lastIndependentAt=e.at;
     if(eligible&&status==='Fresh'&&!suppliedFormula(t.questions[a.questionIndex])){c.needsHelp=false;c.failures=0;c.delayedSuccesses++;}
     if(eligible&&status==='Familiar')c.familiarStreak=(c.familiarStreak||0)+1;
    }
   }
   // A correct repeat can wait a few days. It does not repair an old gap or
   // count as success on an unfamiliar item, even if the answer was confident.
   const steps=Math.max(c.familiarStreak||0,c.needsHelp?0:c.delayedSuccesses);
   c.lastExposure=Math.max(c.lastExposure,e.at);c.due=c.lastExposure+DAY*Math.min(7,2**steps);
  }
  return evidence;
 }
 // Reconstruct visibility from submitted first questions, not cards or a
 // persisted counter that would drift when sessions merge across devices.
 const tallinn=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn',year:'numeric',month:'2-digit',day:'2-digit'});
 function pickRoute(s,b,now,exclude=null,concept=null){
  const pool=concept?b.topics.filter(t=>t.id===concept):b.topics;
  const byId=new Map(pool.map(t=>[t.id,t])),known=new Set(),due=[],fresh=[];
  let reviews=0;
  for(const a of s.sessions.filter(a=>time(a.answeredAt)&&a.answeredAt<=now&&personal(a)).sort((a,b)=>a.answeredAt-b.answeredAt||a.id.localeCompare(b.id))){
   const t=byId.get(a.concept),q=authored(t,a,a.questionIndex);if(!q)continue;
   const id=t.id+'/'+(q.skill||a.questionIndex);
   reviews=known.has(id)?reviews+1:0;known.add(id);
  }
  for(const t of pool){
   if(t.id===exclude&&pool.length>1)continue;
   const evidence=skillEvidence(s,b,t.id);
   let next;
   for(const i of starters(t)){
    const r=route(t,i),c=r?evidence[r.skill]:s.cards[t.id];
    if(!known.has(t.id+'/'+(t.questions[i].skill||i)))next??={t,i,r,c};
    if(c?.due<=now&&(!r||c.attempts))due.push({t,i,r,c,
     priority:!!c.lastWrongAt&&c.lastWrongAt>=(c.lastUnaidedAt||0)&&tallinn.format(c.lastWrongAt)<tallinn.format(now-DAY)});
   }
   if(next)fresh.push({...next,last:s.cards[t.id]?.lastExposure||0});
  }
  fresh.sort((a,b)=>a.last-b.last);
  due.sort((a,b)=>Number(b.priority)-Number(a.priority)||(a.priority&&b.priority?a.c.lastWrongAt-b.c.lastWrongAt:0)||Number(!!b.c.needsHelp)-Number(!!a.c.needsHelp)||a.c.due-b.c.due);
  // Normally alternate. Protect older unanswered misses first. Reserve
  // a new skill even in a sustained run of mistakes or very sparse use.
  if(fresh.length&&reviews>=(due[0]?.priority?5:1))return fresh[0];
  return due[0]||fresh[0]||null;
 }
 // Read-only home guidance. Only dated, attributable attempts may select a
 // skill; an unknown/future/guest record cannot become a personal difficulty.
 // Current cards do not decide what was missed: replay the immutable attempts.
 function recommendSkill(raw,b,now=Date.now()){
  if(!time(now)||!b?.topics)return null;let s;
  try{s=restore(raw,b);}catch{return null;}
  const valid=a=>a.kind==='quantitative'&&personal(a)&&time(a.startedAt)&&a.startedAt<=now&&['answeredAt','taughtAt','checkAnsweredAt','completedAt','helpedAt'].every(k=>!a[k]||time(a[k])&&a[k]>=a.startedAt&&a[k]<=now);
  // Unknown historical support must not masquerade as confirmed independent
  // success when deciding whether an old miss is still worth checking.
  s.sessions=s.sessions.filter(valid).map(a=>a.assisted===false?a:{...a,assisted:true});
  const result=[];
  for(const t of b.topics){
   const stored=s.cards[t.id];if(stored&&['lastExposure','lastExternalExposure','lastAt'].some(k=>stored[k]&&(!time(stored[k])||stored[k]>now)))continue;
   const evidence=skillEvidence(s,b,t.id),rows=s.sessions.filter(a=>a.concept===t.id);
   for(const i of routeIndices(t)){
    const r=route(t,i),c=evidence[r.skill];if(!matching(t,r)||!c?.needsHelp||!c.attempts||c.due>now||now-c.lastExposure<DAY)continue;
    let lastEvidenceAt=0;
    for(const a of rows){
     if(authored(t,a,a.questionIndex)?.skill===r.skill&&time(a.answeredAt)&&(a.correct===false||a.correct===true&&a.confidence==='unsure'))lastEvidenceAt=Math.max(lastEvidenceAt,a.answeredAt);
     if(authored(t,a,a.checkIndex)?.skill===r.skill&&a.checkCorrect===false)lastEvidenceAt=Math.max(lastEvidenceAt,time(a.checkAnsweredAt||a.completedAt));
    }
    if(lastEvidenceAt)result.push({concept:t.id,skill:r.skill,lastEvidenceAt,dueAt:c.due,eligible:true,reason:'unresolved-skill'});
   }
  }
  if(!result.length)return null;
  const pick=pickRoute(s,b,now);
  return result.find(x=>x.concept===pick?.t.id&&x.skill===pick.r?.skill)||null;
 }
 function candidate(s,b,now,exclude){
  return pickRoute(s,b,now,exclude)?.t||null;
 }
 function start(s,b,now=Date.now(),concept=null,exclude=null,preferredSkill=null){
  const waiting=s.sessions.filter(a=>a.stage!=='done');
  const resume=concept?waiting.find(a=>a.concept===concept):active(s)&&active(s).stage!=='done'?active(s):waiting.at(-1);
  if(resume){s.activeId=resume.id;return resume;}
  const pick=pickRoute(s,b,now,exclude,concept);
  const t=concept?b.topics.find(t=>t.id===concept):pick?.t;if(!t)return null;
  const requested=preferredSkill&&routeIndices(t).find(i=>route(t,i).skill===preferredSkill&&matching(t,route(t,i)));
  const used=seen(s,t.id),least=(i,j)=>count(s,t.id,i)-count(s,t.id,j)||i-j;
  const routeIndex=Number.isInteger(requested)?requested:pick?.i??[...starters(t)].sort(least)[0];
  const chosen=route(t,routeIndex),review=Number.isInteger(requested)||pick?.c?.attempts;
  const questionIndex=chosen&&review?[routeIndex,chosen.simpleIndex,chosen.applicationIndex].sort(least)[0]:routeIndex;
  const r=route(t,routeIndex),c=r?skillEvidence(s,b,t.id)[r.skill]:s.cards[t.id];
  if(r&&!matching(t,r))throw Error('Selle oskuse harjutus vajab kontrollimist.');
  s.serial++;const id='quant-v3-'+(globalThis.crypto?.randomUUID?.()||now.toString(36)+'-'+s.serial+'-'+Math.random().toString(36).slice(2));
  const a={id,kind:'quantitative',concept:t.id,startedAt:now,stage:'question',questionIndex,checkIndex:r?r.simpleIndex:2,selected:null,checkSelected:null,confidence:null,answeredAt:0,completedAt:0,assisted:false,initialProbe:r?!c?.attempts:used.size===0,delayedProbe:false,delayedEligibleAtStart:!!c&&now-c.lastExposure>=DAY&&now>=c.due,repeatedQuestion:count(s,t.id,questionIndex)>0,contentVersion:r?2:1};
  if(r)Object.assign(a,{routingVersion:ROUTING_VERSION,routeIndex,initialSkill:r.skill,checkSkill:r.skill});
  s.sessions.push(a);s.activeId=id;return a;
 }
 function startSkill(s,b,now=Date.now(),concept=null,skill=null){return start(s,b,now,concept,null,typeof skill==='string'?skill:null);}
 function help(s,now=Date.now()){const a=active(s);if(!a||a.completedAt)return;if(!a.answeredAt){a.assisted=true;a.helpedAt=a.helpedAt||now;a.delayedProbe=false;}a.taughtAt=now;a.stage='lesson';}
 function submit(s,b,now=Date.now()){
  const a=active(s);if(!a||a.stage!=='question'||a.answeredAt)return false;
  const t=topic(b,a),q=t.questions[a.questionIndex];if(a.selected!==null&&(!Number.isInteger(a.selected)||!q.options[a.selected]||!['sure','unsure'].includes(a.confidence)))return false;
  const r=a.routingVersion===ROUTING_VERSION?route(t,a.routeIndex):null,c=r?skillEvidence(s,b,a.concept)[a.initialSkill]:s.cards[a.concept];
  a.unknown=a.selected===null;a.correct=a.selected===q.answer;a.answeredAt=now;
  a.delayedProbe=a.delayedEligibleAtStart===true&&!a.initialProbe&&a.assisted===false&&!!c&&a.startedAt-c.lastExposure>=DAY&&a.startedAt>=c.due&&now>=a.startedAt;
  if(r){const choices=a.correct&&a.confidence==='sure'?[r.applicationIndex,a.routeIndex,r.simpleIndex]:[r.simpleIndex,a.routeIndex,r.applicationIndex];// A mere reordering of the same choices invites copying the answer.
   // Preserve saved routes. For new blocks prefer another example on this skill.
   const alternatives=choices.filter(i=>i!==a.questionIndex);
   const different=i=>t.questions[i].options.some(option=>!q.options.includes(option));
   a.checkIndex=(a.id.startsWith('quant-v3-')?alternatives.find(different):undefined)??alternatives[0];a.checkSkill=t.questions[a.checkIndex].skill;a.checkRepeatedQuestion=count(s,t.id,a.checkIndex)>0;}
  else a.checkIndex=a.correct&&a.confidence==='sure'?3:2;
  a.stage='lesson';a.taughtAt=now;return true;
 }
 function beginCheck(s){const a=active(s);if(!a||a.stage!=='lesson'||a.completedAt)return false;a.stage=a.answeredAt?'check':'question';return true;}
 function check(s,b,now=Date.now()){
  const a=active(s);if(!a||a.stage!=='check'||a.completedAt)return false;const q=topic(b,a).questions[a.checkIndex];
  if(!Number.isInteger(a.checkSelected)||!q.options[a.checkSelected])return false;
  a.checkCorrect=a.checkSelected===q.answer;a.checkAnsweredAt=now;a.completedAt=now;a.stage='done';
  const old=s.cards[a.concept]||{},good=a.delayedProbe&&a.correct&&a.confidence==='sure'&&a.checkCorrect;
  const streak=good?(old.delayedSuccesses||0)+1:!a.correct||!a.checkCorrect?0:old.delayedSuccesses||0;
  const evidence=Object.values(skillEvidence(s,b,a.concept)).filter(c=>c.attempts);
  s.cards[a.concept]={lastExposure:now,lastAt:now,...(old.lastExternalExposure?{lastExternalExposure:old.lastExternalExposure}:{}),due:evidence.length?Math.min(...evidence.map(c=>c.due)):now+DAY*(good?Math.min(7,2**streak):1),delayedSuccesses:evidence.length?Math.min(...evidence.map(c=>c.delayedSuccesses)):streak,needsHelp:evidence.length?evidence.some(c=>c.needsHelp):!a.correct||!a.checkCorrect,failures:evidence.length?evidence.reduce((n,c)=>n+c.failures,0):!a.correct||!a.checkCorrect?(old.failures||0)+1:0};return true;
 }
 function lesson(b,a){const t=topic(b,a);return a.routingVersion===ROUTING_VERSION?route(t,a.routeIndex)||t:t;}
 function more(s,b,now=Date.now()){
  const a=active(s);if(a?.stage!=='done')return a;if(a)a.moreChosen=true;s.activeId=null;
  const next=start(s,b,now,null,a?.concept);if(next)return next;
  // The learner explicitly asked for more. Exhausting currently fresh/due
  // items must not turn that choice into a stop or an extra topic-selection step.
  // Keep candidate() unchanged so home guidance does not prescribe repeats.
  const different=b.topics.filter(t=>t.id!==a?.concept),choices=different.length?different:b.topics;
  const last=t=>Math.max(0,...s.sessions.filter(x=>x.concept===t.id).map(x=>Math.max(time(x.startedAt),time(x.answeredAt),time(x.taughtAt),time(x.checkAnsweredAt||x.completedAt))));
  const repeat=choices.slice().sort((x,y)=>last(x)-last(y)||x.id.localeCompare(y.id))[0];
  return repeat?start(s,b,now,repeat.id):null;
 }
 return {DAY,FIRST,ROUTING_VERSION,suppliedFormula,fresh,restore,active,topic,start,startSkill,recommendSkill,help,submit,beginCheck,check,more,candidate,seen,skillEvidence,lesson};
});
