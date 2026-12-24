'use strict';
(function(root){
 const KEY='hendrik-imat-bio-v1',DAY=86400000,HOUR=3600000;
 const ERRORS=['Ei teadnud','Lugesin valesti','Arvutasin valesti','Pakkusin'];
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const num=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(x)&&x>=0&&x<=max;
 const fresh=()=>({version:1,serial:0,sessions:[],cards:{},activeId:null});
 const card=()=>({attempts:0,successes:0,failures:0,due:0,lastAt:0,lastExposure:0,interval:0,highPending:false,highAt:0,correctedAt:0,rememberedAt:0,recalls:0});
 function restore(value,bank){
   if(!obj(value)||value.version!==1||!Array.isArray(value.sessions)||!obj(value.cards)||!num(value.serial))throw Error('IMAT salvestuse vorming ei sobi.');
   const s=fresh(),ids=new Set(bank.concepts.map(c=>c.id)),seen=new Set();s.serial=value.serial;
   for(const [id,v] of Object.entries(value.cards)){
     if(!ids.has(id))continue;
     if(!obj(v))throw Error('IMAT mõisteandmed on vigased.');
     const c=card();for(const k of Object.keys(c)){if(k==='highPending'){if(typeof v[k]!=='boolean')throw Error('IMAT kordusandmed on vigased.');c[k]=v[k];}else{if(k==='recalls'&&v[k]===undefined){c[k]=0;continue;}if(!num(v[k]))throw Error('IMAT kordusandmed on vigased.');c[k]=v[k];}}s.cards[id]=c;
   }
   for(const v of value.sessions){
     if(!obj(v)||typeof v.id!=='string'||seen.has(v.id)||!ids.has(v.concept)||!['basic','application'].includes(v.level)||!['lesson','question','feedback','retry','done'].includes(v.stage)||!num(v.startedAt)||!Array.isArray(v.retryAnswers)||!Array.isArray(v.retryErrors))throw Error('Poolelioleva IMAT ploki andmed on vigased.');
     const c=bank.concepts.find(c=>c.id===v.concept);
     for(const k of ['questionIndex','retryIndex'])if(v[k]!==undefined&&(!Number.isInteger(v[k])||!c.questions[v[k]]))throw Error('Invalid question reference');
     if(v.targetedPractice!==undefined&&typeof v.targetedPractice!=='boolean')throw Error('Invalid targeted flag');
     const q=question(bank,v);
     const choice=x=>x===null||Number.isInteger(x)&&x>=0&&x<5;
     if(!choice(v.selected)||!choice(v.retrySelected)||![null,'sure','unsure'].includes(v.confidence)||![null,...ERRORS].includes(v.error)||!num(v.answeredAt)||!num(v.completedAt)||!v.retryAnswers.every(x=>Number.isInteger(x)&&x>=0&&x<5)||v.retryErrors.length!==v.retryAnswers.length||!v.retryErrors.every(x=>x===null||ERRORS.includes(x)))throw Error('IMAT vastus on vigane.');
     for(const k of ['paraphrased','retryParaphrased','assisted','scaffold','englishHelp','moreChosen','review','closed','retrySubmitted'])if(typeof v[k]!=='boolean')throw Error('IMAT olek on vigane.');
     if(['feedback','retry','done'].includes(v.stage)&&(v.selected===null||!v.confidence||!v.answeredAt))throw Error('IMAT vastus puudub.');
     if(v.stage==='done'&&(!v.completedAt||v.retryAnswers.length===0||(!v.targetedPractice&&v.retryAnswers.at(-1)!==retryQuestion(bank,v).answer)))throw Error('IMAT lõpetamine on vigane.');
     if(v.answeredAt&&!s.cards[v.concept])throw Error('IMAT korduskaart puudub.');
     const clean={};for(const k of ['id','concept','level','stage','startedAt','selected','confidence','paraphrased','retryParaphrased','retrySelected','error','answeredAt','completedAt','assisted','scaffold','englishHelp','moreChosen','review','closed','retrySubmitted'])clean[k]=v[k];
     for(const k of ['questionIndex','retryIndex','targetedPractice'])if(v[k]!==undefined)clean[k]=v[k];
     if(v.concept==='xlinked'&&v.familyExampleSeen===true)clean.familyExampleSeen=true;
     if(v.concept==='xlinked'&&v.familyPedigree==='maternal-grandfather'&&[3,4].includes(v.questionIndex))clean.familyPedigree=v.familyPedigree;
     if(v.targetedPractice&&v.completedAt)clean.checkCorrect=v.retryAnswers.at(-1)===retryQuestion(bank,v).answer;
     clean.delayedProbe=typeof v.delayedProbe==='boolean'?v.delayedProbe:null;clean.retryAnswers=[...v.retryAnswers];clean.retryErrors=[...v.retryErrors];clean.correct=clean.answeredAt?clean.selected===q.answer:null;s.sessions.push(clean);seen.add(v.id);
   }
   s.activeId=seen.has(value.activeId)?value.activeId:null;return s;
 }
 function active(s){return s.sessions.find(v=>v.id===s.activeId)||null;}
 function question(bank,a){
   const c=bank.concepts.find(c=>c.id===a.concept);
   const base=a.questionIndex===undefined?c.questions.find(q=>q.level===a.level):c.questions[a.questionIndex];
   if(a.concept!=='xlinked'||a.familyPedigree!=='maternal-grandfather'||![3,4].includes(a.questionIndex))return base;
   // Keep the original option order and key so older clients can read the same session.
   const family='In a fictional family, a grandfather has an X-linked recessive trait. His daughter inherits his variant and a usual allele from her mother. Her partner does not carry the variant. Assume the simple XX/XY model and full penetrance.';
   const ask=a.questionIndex===3?'Among this couple’s SONS, what proportion are expected to show the trait?':'Assume sons and daughters are equally likely. What is the probability that their next CHILD is a son who shows the trait?';
   return {...base,prompt:family+' '+ask};
 }
 const retryQuestion=(bank,a)=>bank.concepts.find(c=>c.id===a.concept).questions[a.retryIndex??2];
 function leastRecent(s,c,pool,exclude=null){const used=new Map();for(const a of s.sessions.filter(a=>a.concept===c.id)){if(a.answeredAt)used.set(a.questionIndex??(a.level==='application'?1:0),Math.max(used.get(a.questionIndex??(a.level==='application'?1:0))||0,a.answeredAt));if(a.completedAt)used.set(a.retryIndex??2,Math.max(used.get(a.retryIndex??2)||0,a.completedAt));}return pool.filter(i=>i!==exclude).sort((a,b)=>(used.get(a)||0)-(used.get(b)||0))[0];}
 // A successful familiar item only earns a diagnostic challenge. This replay
 // uses explicit item references; old inferred indices and topic totals cannot
 // establish a skill. Checks after teaching never count as independent success.
 const challengeRoute=(c,index)=>c.challengeRoutes?.find(r=>r.challengeIndices.includes(index))||null;
 const matchedRoute=(c,index)=>c.matchedRoutes?.find(r=>[...r.sourceIndices,r.probeIndex,r.laterIndex].includes(index))||null;
 // Keep first and retry exposures in the same chronological history.
 // Old versions sometimes have no index or no retry timestamp. They can
 // establish a prior attempt, never that a later question must be new.
 function probeHistory(s,concept,now=Infinity,questions=null){
   const probes=new Map(),events=[],answered=new Set(),ids=new Set();
   const valid=t=>Number.isFinite(t)&&t>0&&t<=now;
   const known=i=>Number.isInteger(i)&&i>=0&&(!questions||!!questions[i]);
   let exposure=0,uncertainAt=Infinity,attempts=0;
   for(const a of s.sessions){
     if(a.concept!==concept||ids.has(a.id)||a.paper||String(a.id).startsWith('trial-')||a.participant&&!['learner','hendrik'].includes(a.participant))continue;
     ids.add(a.id);
     if(valid(a.answeredAt))events.push({at:a.answeredAt,a,index:a.questionIndex,first:true});
     else if(typeof a.correct==='boolean'&&!(a.answeredAt>now))uncertainAt=0;
     if(a.retryAnswers?.length){
       if(valid(a.completedAt))events.push({at:a.completedAt,a,index:a.retryIndex});
       else if(!(a.completedAt>now))uncertainAt=Math.min(uncertainAt,valid(a.answeredAt)?a.answeredAt:0);
     }
   }
   const external=s.cards?.[concept]?.lastExternalExposure;
   if(valid(external))events.push({at:external});
   events.sort((a,b)=>a.at-b.at||Number(!!a.first)-Number(!!b.first));
   for(const {a,index,at,first} of events){
     if(a){
       if(first&&a.assisted===false&&(!a.helpedAt||a.helpedAt>at)){
         const recent=exposure>0&&valid(a.startedAt)&&(a.startedAt-exposure<DAY||at-exposure<DAY);
         if(recent&&typeof a.delayedProbe==='boolean')probes.set(a.id,'Recent');
         else if(a.delayedProbe===true){
           const verified=attempts&&valid(a.startedAt)&&a.startedAt<=at&&known(index);
           probes.set(a.id,!verified?'Unknown':answered.has(index)||a.repeatedQuestion===true?'Familiar':uncertainAt<=at?'Unknown':'Fresh');
         }
       }
       if(known(index))answered.add(index);else uncertainAt=Math.min(uncertainAt,at);
       attempts++;
     }
     exposure=at;
   }
   return probes;
 }
 // Replay the exact item, not the topic card. A successful prerequisite check
 // cannot settle a probability miss, and immediate taught checks cannot settle
 // it either. This only selects an invitation; it creates no mastery record.
 function matchedChoice(s,c,now=Date.now()){
   if(!c.matchedRoutes?.length||!Number.isFinite(now))return null;
   const events=[],seen=new Set();
   for(const a of s.sessions.filter(a=>a.concept===c.id)){
     if(seen.has(a.id)||a.participant&&!['hendrik','learner'].includes(a.participant))continue;seen.add(a.id);
     if(!Number.isFinite(a.startedAt)||a.startedAt<=0||a.startedAt>now)return null;
     for(const at of [a.answeredAt,a.completedAt])if(at&&(!Number.isFinite(at)||at<a.startedAt||at>now))return null;
     if(a.answeredAt){const index=Number.isInteger(a.questionIndex)?a.questionIndex:null;events.push({kind:'first',at:a.answeredAt,index,correct:index!==null&&c.questions[index]&&Number.isInteger(a.selected)?a.selected===c.questions[index].answer:null,a});}
     if(a.completedAt){const index=Number.isInteger(a.retryIndex)?a.retryIndex:null;events.push({kind:'check',at:a.completedAt,index,correct:index!==null&&c.questions[index]&&a.retryAnswers?.length?a.retryAnswers.at(-1)===c.questions[index].answer:null,a});}
   }
   events.sort((a,b)=>a.at-b.at||(a.kind==='first'?0:1)-(b.kind==='first'?0:1)||String(a.a.id).localeCompare(String(b.a.id)));
   const probes=probeHistory(s,c.id,now,c.questions);
   for(const r of c.matchedRoutes){
     const indices=[...r.sourceIndices,r.probeIndex,r.supportIndex,r.laterIndex];
     let needed=false,exposure=0,probed=false;
     for(const e of events){
       if(indices.includes(e.index)){
         if(e.correct===false)needed=true;
         // Both the opening and answer must be a day after prior exposure.
         // All same-concept exposure is conservatively considered here.
         if(e.kind==='first'&&e.correct===true&&e.a.assisted===false&&e.a.confidence==='sure'&&e.a.delayedProbe===true&&exposure>0&&e.a.startedAt-exposure>=DAY&&e.at-exposure>=DAY&&probes.get(e.a.id)==='Fresh')needed=false;
         if(e.kind==='first'&&[r.probeIndex,r.laterIndex].includes(e.index))probed=true;
       }
       exposure=Math.max(exposure,e.at);
     }
     if(!needed)continue;
     // A persistent gap must not monopolise every deliberate visit to this
     // topic. After two route probes, allow the ordinary rotating question
     // pool to offer another facet; the miss itself remains in the replay.
     const recent=events.filter(e=>e.kind==='first').slice(-2);
     if(recent.length===2&&recent.every(e=>[r.probeIndex,r.laterIndex].includes(e.index)))continue;
     // One new matched problem can repair the old mismatched route now. Its
     // second variant remains reserved for a later eligible visit. Explicit
     // ordinary/familiar practice remains available while it is not due.
     if(!probed)return {skill:r.skill,index:r.probeIndex,route:r};
     const card=s.cards[c.id];
     if(!card||!Number.isFinite(card.due)||card.due>now||!Number.isFinite(card.lastExposure)||now-Math.max(exposure,card.lastExposure)<DAY)continue;
     return {skill:r.skill,index:leastRecent(s,c,[r.probeIndex,r.laterIndex]),route:r};
   }
   return null;
 }
 function challengeChoice(s,c,now=Date.now()){
   const card=s.cards[c.id];
   if(!c.challengeRoutes?.length||!Number.isFinite(now)||!card||!Number.isFinite(card.due)||card.due>now||!Number.isFinite(card.lastExposure)||card.lastExposure<=0||now-card.lastExposure<DAY)return null;
   const events=[],unresolvedChecks=[],ids=new Set();
   for(const a of s.sessions.filter(a=>a.concept===c.id)){
     if(ids.has(a.id))continue;ids.add(a.id);
     if(a.participant&& !['hendrik','learner'].includes(a.participant))continue;
     if(!Number.isFinite(a.startedAt)||a.startedAt<=0||a.startedAt>now)return null;
     for(const at of [a.answeredAt,a.completedAt])if(at&&(!Number.isFinite(at)||at<a.startedAt||at>now))return null;
     if(a.answeredAt){
       const index=Number.isInteger(a.questionIndex)?a.questionIndex:null;
       events.push({at:a.answeredAt,kind:'first',index,correct:a.correct,a});
     }
     // An escaped legacy retry has no completion time. Do not invent one or
     // let the absent timestamp hide a wrong (or unidentifiable) saved check.
     if(!a.completedAt){
       const index=Number.isInteger(a.retryIndex)&&c.questions[a.retryIndex]?a.retryIndex:null;
       if(a.checkCorrect===false||a.retryAnswers?.length&&(index===null||a.retryAnswers.at(-1)!==c.questions[index].answer))unresolvedChecks.push(index);
     }
     if(a.completedAt){
       const index=Number.isInteger(a.retryIndex)?a.retryIndex:null;
       const correct=typeof a.checkCorrect==='boolean'?a.checkCorrect:index!==null&&a.retryAnswers?.length?a.retryAnswers.at(-1)===c.questions[index]?.answer:null;
       events.push({at:a.completedAt,kind:'check',index,correct,a});
     }
   }
   events.sort((a,b)=>a.at-b.at||(a.kind==='first'?0:1)-(b.kind==='first'?0:1)||String(a.a.id).localeCompare(String(b.a.id)));
   for(const r of c.challengeRoutes){
     const indices=[...r.relatedIndices,...r.challengeIndices,r.supportIndex,r.applicationIndex];
     if(unresolvedChecks.some(index=>index===null||indices.includes(index)))continue;
     let exposure=0,confirmations=[],passed=new Set();
     for(const e of events){
       const related=e.index===null||indices.includes(e.index);
       if(related&&(e.correct===false||e.kind==='first'&&e.a.confidence!=='sure')){confirmations=[];passed.clear();}
       const independent=e.kind==='first'&&e.correct===true&&e.a.assisted===false&&e.a.confidence==='sure'&&e.a.delayedProbe===true&&exposure>0&&e.a.startedAt-exposure>=DAY&&e.at-exposure>=DAY;
       if(independent){
         if(r.baselineIndices.includes(e.index)&&(!confirmations.length||e.a.startedAt-confirmations.at(-1)>=DAY))confirmations.push(e.a.startedAt);
         if(confirmations.length>=2&&r.challengeIndices.includes(e.index)){
           // The second distinct challenge cannot promote itself without the first.
           if(e.index===r.challengeIndices[0]||passed.has(r.challengeIndices[0]))passed.add(e.index);
         }
       }
       exposure=Math.max(exposure,e.at);
     }
     if(confirmations.length>=2){const index=r.challengeIndices.find(i=>!passed.has(i));if(index!==undefined&&c.questions[index])return {skill:r.skill,index,route:r};}
   }
   return null;
 }
 function recommend(s,bank,now=Date.now()){
   const last=[...s.sessions].filter(a=>a.completedAt).sort((a,b)=>b.completedAt-a.completedAt)[0];
   const available=c=>c.targeted?(!bank.concepts.find(x=>x.id===last?.concept)?.targeted&&!(s.cards[c.id]?.lastExposure>now-DAY)):!c.questionFirst||!(s.cards[c.id]?.lastExposure>now-DAY);
   const due=bank.concepts.filter(c=>s.cards[c.id]&&s.cards[c.id].due<=now&&available(c)).sort((a,b)=>s.cards[a.id].due-s.cards[b.id].due);
   const matchedFocus=bank.concepts.find(c=>available(c)&&matchedChoice(s,c,now));
   const focus=due.find(c=>c.targeted&&(s.cards[c.id].failures>0||s.cards[c.id].highPending));
   const unseen=bank.concepts.find(c=>!s.cards[c.id]&&available(c));
   // A completed review must not let the due backlog consume every short block.
   if(last?.review&&unseen)return unseen;
   return matchedFocus||focus||due[0]||unseen||null;
 }
 // Legacy questions 0 and 2 have identical choice sets. Where an
 // application tests the same relationship, use it for the immediate
 // supported check. Never reinterpret an old session or a different facet.
 const applyAfterBasic=new Set(['ribosome','prokaryote','transport','osmosis','glycolysis','replication','mendel','homeostasis','adh','immunity']);
 function ordinaryPair(c,level){
   const first=c.questions.findIndex(q=>q.level===level);
   if(first<0||c.questions.length!==3)return null;
   const check=first===0&&applyAfterBasic.has(c.id)?1:2;
   return {questionIndex:first,retryIndex:check};
 }
 function start(s,bank,now=Date.now(),preferred=null,allowPractice=false){
   const old=active(s);if(old&&!old.closed){if(old.stage!=='done'||now-old.completedAt<12*HOUR)return old;old.closed=true;s.activeId=null;}
   const concept=bank.concepts.find(c=>c.id===preferred)||recommend(s,bank,now)||(allowPractice?bank.concepts.filter(c=>s.cards[c.id]&&!c.targeted).sort((a,b)=>s.cards[a.id].lastExposure-s.cards[b.id].lastExposure)[0]:null);if(!concept)return null;const c=s.cards[concept.id],review=!!c,scaffold=!!c&&c.failures>=2;
   const session={id:'i'+(++s.serial)+'-v3-'+(root.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)),concept:concept.id,level:c?.recalls>=2?'application':'basic',stage:review&&!scaffold?'question':'lesson',startedAt:now,selected:null,confidence:null,paraphrased:false,retryParaphrased:false,retrySelected:null,error:null,answeredAt:0,completedAt:0,correct:null,delayedProbe:null,retryAnswers:[],retryErrors:[],retrySubmitted:false,assisted:!review||scaffold,scaffold,englishHelp:false,moreChosen:false,review,closed:false};
   if(concept.targeted||concept.questionFirst){session.targetedPractice=true;session.stage='question';session.assisted=false;session.scaffold=false;session.questionIndex=leastRecent(s,concept,concept.probeQuestions);session.retryIndex=concept.supportQuestions[0];}
   else Object.assign(session,ordinaryPair(concept,session.level));
   const challenge=challengeChoice(s,concept,now);
   if(challenge){session.targetedPractice=true;session.stage='question';session.assisted=false;session.scaffold=false;session.level='application';session.questionIndex=challenge.index;session.retryIndex=challenge.route.supportIndex;}
   if(concept.id==='xlinked'&&c&&now-c.lastExposure>=DAY&&now>=c.due){
     const history=s.sessions.filter(a=>a.concept===concept.id);
     if(history.some(a=>a.familyExampleSeen)&&!history.some(a=>a.familyPedigree)){
       session.familyPedigree='maternal-grandfather';
       session.questionIndex=leastRecent(s,concept,[3,4]);
     }
   }
   const matched=matchedChoice(s,concept,now);
   if(matched){session.questionIndex=matched.index;session.level='application';delete session.familyPedigree;}
   const route=matchedRoute(concept,session.questionIndex);
   // The appended support reference also freezes the new routing contract.
   // An old unfinished first answer with its original retryIndex keeps the
   // historical selection behaviour; feedback/retry stages are never changed.
   if(route)session.retryIndex=route.supportIndex;
   s.sessions.push(session);s.activeId=session.id;return session;
 }
 function expose(s,now=Date.now()){const a=active(s);if(!a)return;if(!a.answeredAt)a.assisted=true;const c=s.cards[a.concept];if(c)c.lastExposure=now;}
 // A generic topic rotation can steer an ion-entry miss to a synapse
 // question. Keep subsequent practice on the nearest authored relationship.
 const relatedChecks={
   division:{3:6,5:6,10:11},
   'nephron-filtration':{0:3,1:3,2:4},
   'nerve-signals':{0:4,1:3,2:5},
   'cell-cycle-control':{0:4,1:3,2:9}
 };
 function submit(s,bank,now=Date.now()){
   const a=active(s);if(!a||a.stage!=='question'||a.selected===null||!a.confidence)return false;
   const concept=bank.concepts.find(c=>c.id===a.concept),q=question(bank,a),c=s.cards[a.concept]||card();
   const delayed=c.attempts>0&&a.startedAt-c.lastExposure>=DAY&&now>=a.startedAt&&a.assisted===false;
   const eligible=delayed&&a.startedAt>=c.due,previousDue=c.due;
   a.delayedProbe=eligible;a.correct=a.selected===q.answer;a.answeredAt=now;
   const freshProbe=eligible&&probeHistory(s,a.concept,now,concept.questions).get(a.id)==='Fresh';
   if(a.targetedPractice){
     const matched=matchedRoute(concept,a.questionIndex),r=challengeRoute(concept,a.questionIndex),advance=a.correct&&a.confidence==='sure';
     const close=relatedChecks[concept.id]?.[a.questionIndex];
     if(matched&&(a.retryIndex===matched.supportIndex||[matched.probeIndex,matched.laterIndex].includes(a.questionIndex)))a.retryIndex=matched.supportIndex;
     else if(r)a.retryIndex=advance?r.applicationIndex:r.supportIndex;
     else if(!advance&&/^i\d+-v3-/.test(a.id)&&Number.isInteger(close)&&concept.questions[close])a.retryIndex=close;
     else a.retryIndex=leastRecent(s,concept,advance?concept.transferQuestions:concept.supportQuestions,a.questionIndex);
   }
   a.stage='feedback';c.attempts++;
   if(a.correct){
     c.failures=0;c.successes=a.confidence==='sure'?c.successes+1:0;
     if(a.confidence==='sure'){if(eligible)c.recalls++;c.interval=eligible?Math.min((freshProbe?60:7)*DAY,Math.max(DAY,c.interval*2)):Math.max(DAY,c.interval);}else{c.recalls=0;c.interval=4*HOUR;}
     if(a.assisted){c.recalls=0;c.interval=Math.min(c.interval,DAY);}
     if(delayed){c.rememberedAt=now;if(freshProbe&&c.highPending&&a.confidence==='sure'&&now-c.highAt>=DAY){c.highPending=false;c.correctedAt=now;}}
   }else{
     c.failures++;c.successes=0;c.recalls=0;c.interval=HOUR/6;
     if(a.confidence==='sure'){c.highPending=true;c.highAt=now;c.correctedAt=0;}
     c.rememberedAt=0;
   }
   c.due=a.correct&&previousDue>now?Math.min(previousDue,now+c.interval):now+c.interval;c.lastAt=now;c.lastExposure=now;s.cards[a.concept]=c;return true;
 }
 function classify(s,label){const a=active(s);if(a?.answeredAt&&a.correct===false&&ERRORS.includes(label))a.error=label;}
 function beginRetry(s){const a=active(s);if(a?.stage==='feedback')a.stage='retry';}
 function retry(s,bank,now=Date.now()){
   const a=active(s);if(!a||a.stage!=='retry'||a.retrySelected===null||a.retrySubmitted)return false;
   const c=bank.concepts.find(c=>c.id===a.concept);a.retryAnswers.push(a.retrySelected);a.retryErrors.push(null);a.retrySubmitted=true;s.cards[a.concept].lastExposure=now;
   if(a.targetedPractice)a.checkCorrect=a.retrySelected===retryQuestion(bank,a).answer;
   if(a.retrySelected===retryQuestion(bank,a).answer){a.stage='done';a.completedAt=now;}else{a.scaffold=true;const schedule=s.cards[a.concept];schedule.interval=HOUR/6;schedule.due=now+schedule.interval;schedule.recalls=0;schedule.successes=0;schedule.rememberedAt=0;if(schedule.correctedAt===a.answeredAt){schedule.correctedAt=0;schedule.highPending=true;}if(a.retryAnswers.length===1)schedule.failures++;}
   if(a.targetedPractice){a.stage='done';a.completedAt=now;}
   return true;
 }
 function retryAgain(s){const a=active(s);if(a?.stage==='retry'){a.retrySelected=null;a.retryParaphrased=false;a.retrySubmitted=false;}}
 function classifyRetry(s,label){const a=active(s);if(a?.stage==='retry'&&a.retrySubmitted&&ERRORS.includes(label))a.retryErrors[a.retryErrors.length-1]=label;}
 function stop(s){const a=active(s);if(a)a.closed=true;s.activeId=null;}
 function more(s,bank,now=Date.now()){const a=active(s);if(!a||a.stage!=='done')return null;a.moreChosen=true;a.closed=true;s.activeId=null;return start(s,bank,now,null,true);}
 function progress(s,bank){return {starts:s.sessions.length,completions:s.sessions.filter(a=>a.completedAt).length,more:s.sessions.filter(a=>a.moreChosen).length,reading:s.sessions.filter(a=>a.error==='Lugesin valesti').length+s.sessions.reduce((n,a)=>n+a.retryErrors.filter(x=>x==='Lugesin valesti').length,0),remembered:Object.values(s.cards).filter(c=>c.rememberedAt).length,corrected:Object.values(s.cards).filter(c=>c.correctedAt&&!c.highPending).length,areas:bank.areas.map(area=>({...area,encountered:new Set(s.sessions.filter(a=>bank.concepts.find(c=>c.id===a.concept)?.area===area.id).map(a=>a.concept)).size,total:bank.concepts.filter(c=>c.area===area.id).length}))};}
 const api={KEY,DAY,HOUR,ERRORS,probeHistory,fresh,restore,active,start,expose,submit,classify,beginRetry,retry,retryAgain,classifyRetry,stop,more,progress,recommend,question,retryQuestion,challengeChoice,matchedChoice,matchedRoute};root.ImatEngine=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
