(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.MedicalPlan=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const DAY=86400000,IELTS='hendrik-ielts-v1',CHEM='hendrik-chemistry-v1',BIO='hendrik-imat-bio-v1',BASICS='hendrik-bio-basics-v1';
 const IELTS_SKILLS=['writing','speaking','reading','listening'];
 // A bounded planning assumption from the learner's approximate date, not an
 // exam booking, countdown or claim about readiness. Dates use Tallinn time.
 const IELTS_FOCUS={subject:'ielts',label:'IELTS on praegu esikohal',startsOn:'2026-11-30',endsOn:'2026-12-21',timeZone:'Europe/Tallinn',planningAssumption:true};
 const satParts={maths:['sat-linear-equation','sat-linear-model','sat-area-volume','sat-mean-median'],english:['sat-inferences','sat-quantitative-evidence','sat-transitions','sat-sentence-boundaries']};
 // Existing foundation blocks practise these skills. They are not IMAT scores.
 const reasoningIds=new Set(['reading_evidence','reading_percent','reading_inter_intra','reasoning_data','reasoning_experiment','reasoning_correlation','reasoning_proportion']);
 const stamp=t=>Number.isSafeInteger(t)&&t>0;
 const calendar=new Intl.DateTimeFormat('en-CA',{timeZone:IELTS_FOCUS.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 function day(t){
  const parts=Object.fromEntries(calendar.formatToParts(t).map(p=>[p.type,p.value]));
  return [parts.year,parts.month,parts.day].join('-');
 }
 const allowed=a=>a&&(a.participant==null||['learner','hendrik'].includes(a.participant))&&!a.paper&&!a.paperId&&!String(a.kind||'').includes('trial')&&!String(a.id||'').startsWith('trial-');
 function rows(module,now){
  const raw=Array.isArray(module?.sessions)?module.sessions:[],counts=new Map();
  for(const a of raw)if(a?.id)counts.set(a.id,(counts.get(a.id)||0)+1);
  return raw.filter(a=>allowed(a)&&typeof a.id==='string'&&a.id&&counts.get(a.id)===1&&
   ['startedAt','answeredAt','checkAnsweredAt','completedAt','updatedAt','taughtAt'].every(k=>a[k]==null||a[k]===0||stamp(a[k])&&a[k]<=now)&&
   (!a.startedAt||!a.completedAt||a.completedAt>=a.startedAt));
 }
 const productive=a=>['writing','speaking'].includes(a.kind)&&
  (Number.isFinite(a.wordCount)&&a.wordCount>0||a.recorded===true||Object.values(a.texts||{}).some(x=>typeof x==='string'&&x.trim()));
 const submittedEnglish=a=>!a.closed&&(!a.status||a.status==='submitted')&&IELTS_SKILLS.includes(a.kind)&&
  (!['writing','speaking'].includes(a.kind)||a.recorded===true||Object.values(a.texts||{}).some(x=>typeof x==='string'&&x.trim()));
 function completed(a,isEnglish=false){return stamp(a.completedAt)&&a.status!=='empty'&&(isEnglish?
  productive(a)||['reading','listening','drill'].includes(a.kind)&&(Object.values(a.answers||{}).some(x=>String(x??'').trim())||(a.results||[]).some(x=>x.blank===false)):
  typeof a.correct==='boolean'||typeof a.checkCorrect==='boolean');}
 const max=items=>Math.max(0,...items);
 const last=(items,kind)=>max(items.filter(a=>!kind||a.kind===kind).map(a=>a.completedAt));
 const worked=a=>stamp(a.answeredAt)||stamp(a.taughtAt)||Number.isInteger(a.selected)||Object.values(a.answers||{}).some(x=>String(x??'').trim())||Object.values(a.texts||{}).some(x=>typeof x==='string'&&x.trim())||a.recorded===true;
 const workTime=a=>max(['answeredAt','checkAnsweredAt','taughtAt','updatedAt','startedAt'].map(k=>stamp(a[k])?a[k]:0));
 const deferred=(prefs,key,now)=>stamp(prefs?.deferred?.[key])&&prefs.deferred[key]>now;
 function resumeChoices(modules,now){
  const config={
   [BIO]:{subject:'biology',title:'Jätkan pooleli bioloogiat',href:'./imat.html#learn'},
   [BASICS]:{subject:'biology',title:'Jätkan pooleli bioloogia alust',href:'./basics.html'},
   [CHEM]:{subject:'chemistry',title:'Jätkan pooleli keemiat',href:'./quant.html?subject=chemistry&from=plan'},
   [IELTS]:{subject:'ielts',title:'Jätkan IELTS-i vastust',href:'./ielts.html?guided=1'},
   'hendrik-physics-v1':{subject:'physics',title:'Jätkan pooleli füüsikat',href:'./quant.html?subject=physics&from=plan'},
   'hendrik-maths-v1':{subject:'maths',title:'Jätkan pooleli matemaatikat',href:'./quant.html?subject=maths&from=plan'}
  },result=[];
  for(const [key,c]of Object.entries(config))for(const a of rows(modules[key],now)){
   if(a.closed||a.completedAt||a.stage==='done'||a.status==='empty'||!worked(a)||workTime(a)>now)continue;
   if([BIO,BASICS].includes(key)&&modules[key]?.activeId!==a.id)continue;
   if(key===IELTS&&!['writing','speaking','reading','listening'].includes(a.kind))continue;
   let href=c.href,title=c.title;
   if(key===IELTS){
    if(a.timed){href='./ielts.html#progress';title='Vaata salvestatud IELTS-i ajaproovi';}
    else href+='&skill='+a.kind+'&session='+encodeURIComponent(a.id);
   }
   else if(['chemistry','physics','maths'].includes(c.subject)){
    if(typeof a.concept!=='string'||!/^[a-z0-9_-]+$/.test(a.concept))continue;
    href+='&concept='+encodeURIComponent(a.concept);
   }
   result.push({...c,title,key:'resume:'+key+':'+a.id,module:key,sessionId:a.id,concept:a.concept,skill:a.kind,kind:'resume',timed:key===IELTS&&a.timed===true,href,at:workTime(a),reason:'Sinu pooleli vastus on alles. Jätka sellest sammust; võid ka valida teise aine.'});
  }
  return result.sort((a,b)=>b.at-a.at||a.key.localeCompare(b.key));
 }
 function satPrompt(modules,bank,now,prefs={}){
  if(stamp(prefs.satUntil)&&prefs.satUntil>now||stamp(prefs.satDoneAt)&&prefs.satDoneAt<=now)return null;
  const valid=rows(modules['hendrik-video-practice-v1'],now),dates=new Set(),items={maths:new Set(),english:new Set()};
  for(const a of valid){
   const part=Object.keys(satParts).find(k=>satParts[k].includes(a.videoId)),v=bank?.videos?.find(v=>v.id===a.videoId&&v.domain==='sat');
   if(!part||!v||a.kind!=='video-practice'||a.stage!=='done'||!stamp(a.answeredAt)||a.completedAt!==a.answeredAt||typeof a.correct!=='boolean'||!Number.isInteger(a.questionIndex)||v.questions?.[a.questionIndex]?.id!==a.questionId)continue;
   dates.add(day(a.answeredAt));items[part].add(a.questionId);
  }
  // A modest navigation heuristic, not an ability/readiness threshold. Answers
  // with help count as familiarity; accuracy never gates access to a baseline.
  if(dates.size<3||items.maths.size<2||items.english.size<2)return null;
  return {kind:'sat-baseline',title:'Leia rahulik aeg ametlikuks SAT-i prooviks',href:'https://satsuite.collegeboard.org/practice/practice-tests/bluebook',deviceHref:'https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices',reason:'Oled proovinud mõlema SAT-i osa ülesandeid mitmel päeval. Ametlik pikem proov aitab valida edasist harjutamist; see soovitus ei tähenda eksamivalmidust. Vali varem lahendamata ja läbi vaatamata test.',deviceNote:'Planeeri pikem katkestusteta aeg toetatud arvutis või sobivas iPadis. iPhone’is saad jätkata Õpitasku lühiharjutustega.'};
 }
 // These are relative suggestion weights, never a timer, quota or a booking.
 // The spring school and Tartu windows are planning boundaries. The summer
 // handoff is provisional and must be revisited against the actual calendar.
 function season(today){
  if(today<=IELTS_FOCUS.endsOn)return null;
  if(today<'2027-01-04')return {id:'break',label:'Lühike kordamine',weights:{chemistry:1,biology:1}};
  if(today<='2027-03-06')return {id:'winter',label:'Loodusained ja SAT',weights:{chemistry:30,physics:20,biology:20,satMath:15,satReading:15}};
  if(today<='2027-04-17')return {id:'spring',label:'Kevad ja Tartu',weights:{maths:35,chemistry:20,physics:15,biology:15,sat:15}};
  if(today<='2027-05-19')return {id:'school',label:'Matemaatika ja teadus',weights:{maths:35,physics:25,chemistry:25,biology:15}};
  if(today<='2027-07-14')return {id:'science',label:'Füüsika ja keemia',weights:{physics:35,chemistry:30,biology:15}};
  return {id:'italy',label:'IMAT · Itaalia',weights:{biology:45,chemistry:25,physics:20,maths:10}};
 }
 function quantOptions(modules,now,deps){
  const result={};
  for(const [subject,bank] of Object.entries(deps.QuantContent?.subjects||{})){
   if(!['maths','physics'].includes(subject)||!deps.QuantEngine)continue;
   try{
    const engine=deps.QuantEngine,state=engine.restore(modules[bank.key],bank);
    result[subject]={available:!!engine.candidate(state,bank,now),match:engine.recommendSkill(state,bank,now)};
   }catch{result[subject]={available:false};}
  }
  return result;
 }
 function satAnswers(modules,now,bank){
  return rows(modules['hendrik-video-practice-v1'],now).filter(a=>{
   const v=bank?.videos?.find(v=>v.id===a.videoId&&v.domain==='sat');
   return v&&Object.values(satParts).some(ids=>ids.includes(v.id))&&a.kind==='video-practice'&&a.concept===a.videoId&&
    a.stage==='done'&&stamp(a.startedAt)&&a.answeredAt>=a.startedAt&&a.answeredAt===a.completedAt&&
    typeof a.correct==='boolean'&&['sure','unsure'].includes(a.confidence)&&Number.isInteger(a.questionIndex)&&typeof a.questionId==='string'&&
    v.questions?.[a.questionIndex]?.id===a.questionId;
  });
 }
 // Use distinct subject-days over two weeks. Ten taps on one afternoon
 // must not crowd a subject out for weeks. There is no catch-up debt.
 function rotate(phase,options,histories,today,now,prefs){
  const weights=phase.weights;
  if(phase.id==='winter'&&stamp(prefs.scienceChoiceAt)&&prefs.scienceChoiceAt<=now&&now-Math.max(prefs.scienceChoiceAt,Date.parse('2027-01-03T22:00:00Z'))<28*DAY){
   Object.assign(weights,{chemistry:35,physics:25,biology:20,satMath:10,satReading:10});
   phase.scienceChoice=true;
  }
  const cutoff=new Date(Date.parse(today+'T00:00:00Z')-13*DAY).toISOString().slice(0,10);
  // Both SAT routes honour the same subject deferral, but their evidence
  // and weights are independent. One answer contributes to one route only.
  const active=options.filter(c=>weights[c.route||c.subject]&&!deferred(prefs,c.key,now)&&!deferred(prefs,c.subject,now));
  const counts=active.map(c=>{
   const route=c.route||c.subject;
   const days=new Set(histories[route].filter(a=>a.completedAt>=now-15*DAY).map(a=>day(a.completedAt)).filter(d=>d>=cutoff));
   return {c,days:days.size,today:days.has(today),weight:weights[route]};
  });
  const units=1+counts.reduce((sum,x)=>sum+x.days,0),total=counts.reduce((sum,x)=>sum+x.weight,0);
  const balance=x=>x.weight*units-x.days*total;
  counts.sort((a,b)=>Number(a.today)-Number(b.today)||
   (a.today||phase.id==='break'?a.c.last-b.c.last:balance(b)-balance(a))||(a.days||b.days?a.c.last-b.c.last:0));
  return counts[0]?.c;
 }
 function build(modules={},now=Date.now(),{chemistry=null,chemistryAvailable=true,prefs={},fallback=null,bank=null,ieltsReview=null,ieltsReviewAt=0,quant={},officialModel=null,scienceActivity=[]}={}){
  if(!stamp(now))return {primary:null,resumes:[],sat:null,focus:null};
  const today=day(now),afterFocus=today>IELTS_FOCUS.endsOn;
  const focus=today>=IELTS_FOCUS.startsOn&&!afterFocus?{...IELTS_FOCUS}:null;
  const phase=season(today);
  const resumes=resumeChoices(modules,now),english=rows(modules[IELTS],now).filter(a=>completed(a,true)&&(!focus||submittedEnglish(a))),chem=rows(modules[CHEM],now).filter(a=>completed(a));
  const basics=rows(modules[BASICS],now).filter(a=>completed(a));
  const reasoning=a=>phase?.id==='winter'&&reasoningIds.has(a.concept);
  const bio=[...rows(modules[BIO],now).filter(a=>completed(a)),...basics.filter(a=>!reasoning(a))];
  for(const resume of resumes)if(resume.module===BASICS&&reasoning(resume)){
   resume.subject='reasoning';resume.title='Jätkan pooleli mõtlemisülesannet';
  }
  const production=english.filter(productive),productionToday=production.some(a=>day(a.completedAt)===today);
  // A local revision is only a navigation choice, never a canonical completion,
  // score, mastery judgement or evidence that the learner improved.
  const reviewAt=stamp(ieltsReviewAt)&&ieltsReviewAt<=now?ieltsReviewAt:0;
  const reviewDoneToday=!!reviewAt&&day(reviewAt)===today;
  const urgentEnglish=!productionToday&&!reviewDoneToday;
  const reviewSource=production.find(a=>a.id===ieltsReview?.sessionId&&a.kind===ieltsReview?.kind);
  const review=reviewSource&&['draft','feedback','self-check'].includes(ieltsReview?.reason)?ieltsReview:null;
  const productionResume=resumes.find(r=>r.subject==='ielts'&&!r.timed&&['writing','speaking'].includes(r.skill));
  const englishResume=focus&&!urgentEnglish?resumes.find(r=>r.subject==='ielts'&&!r.timed):productionResume;
  // Self-check invitations are useful outside the focus, but must not keep
  // unpractised skills behind a new writing/speaking review. A local revision
  // done today releases the next route; it never advances skill recency.
  const unfinishedReview=review&&(review.reason==='feedback'||review.reason==='draft'&&review.entry&&!review.entry.completedAt&&typeof review.entry.text==='string'&&review.entry.text.trim());
  const nextReview=focus?(unfinishedReview&&!reviewDoneToday?review:null):review;
  // Familiar scored practice must not displace a first productive response of
  // the day. After a response or own revision, the four-skill rotation returns.
  // This changes a suggestion only; saved work and every study route stay open.
  const productionKind=['writing','speaking'].sort((a,b)=>last(english,a)-last(english,b))[0];
  const kinds=urgentEnglish?['writing','speaking']:IELTS_SKILLS;
  const englishKind=englishResume?.skill||nextReview?.kind||kinds.slice().sort((a,b)=>last(english,a)-last(english,b)||kinds.indexOf(a)-kinds.indexOf(b))[0];
  const candidates=[
   {subject:'ielts',kind:'ielts-sample',key:'ielts:'+englishKind,title:englishKind==='writing'?'Üks oma vastus · IELTS Writing':englishKind==='speaking'?'Üks mõte oma sõnadega · IELTS Speaking':englishKind==='reading'?'Leian tekstist tõendi · IELTS Reading':'Kuulan ja kontrollin · IELTS Listening',href:'./ielts.html?guided=1&skill='+englishKind+(focus?'&practice=next':''),skill:englishKind,last:last(english),reason:focus&&urgentEnglish?'Alustame täna sinu enda Writing- või Speaking-vastusest. Pakun neist seda, mille salvestatud vastus on vanem või veel puudub. Pärast saad siin küsida tagasisidet ja proovida üht parandust. Võid alati valida teise sammu.':focus?'IELTS on praegu esikohal. Nelja oskuse seast pakun seda, mille salvestatud vastus on vanim või veel puudub. See on lühike harjutus; võid alati valida teise sammu või lõpetada.':urgentEnglish?'Võtame ühe väikese kirjutamis- või rääkimisnäite. Vastuse kirjutad või ütled ise; seejärel saad siin äpis küsida tagasisidet ja proovida üht parandust.':'Järgmine IELTS-i oskus valitakse sinu salvestatud töö järgi. See on lühike harjutus, mitte tasemehinnang.'},
   {subject:'chemistry',kind:chemistry?.eligible?'chemistry-skill':'chemistry-practice',key:chemistry?.eligible?'chemistry:'+chemistry.concept+':'+chemistry.skill:'chemistry',title:chemistry?.eligible?'Proovin keerulisemat keemiaseost uuesti':'Üks keemia alusmõte',href:'./quant.html?subject=chemistry&from=plan'+(chemistry?.eligible?'&concept='+encodeURIComponent(chemistry.concept)+'&skill='+encodeURIComponent(chemistry.skill):'&next=1'),module:CHEM,concept:chemistry?.concept,skill:chemistry?.skill,last:last(chem),reason:chemistry?.eligible?'Varasem vastus või kontroll jäi selles oskuses valeks või ebakindlaks. Proovi teist ülesannet; selgituse ja kalkulaatori saad vajadusel avada.':'Keemia alused toetavad nii IMAT-i kui ka Tartu ettevalmistust. Alusta ühest küsimusest ja peatu, kui soovid.'},
   {subject:'biology',kind:'biology-practice',key:'biology',title:'Jätkan bioloogia seoste harjutamist',href:'./imat.html?guided=8',last:last(bio),reason:'Bioloogia jääb Itaalia meditsiiniõppe ettevalmistuses kesksele kohale. Meenuta, proovi uut rakendust ja jätka soovi korral.'}
  ].filter(c=>c.subject!=='chemistry'||chemistryAvailable!==false||chemistry?.eligible||resumes.some(r=>r.subject==='chemistry'));
  const englishCandidate=candidates.find(c=>c.subject==='ielts');
  if(afterFocus&&['writing','speaking'].includes(englishKind))englishCandidate.href+='&practice=next';
  englishCandidate.last=Math.max(englishCandidate.last,reviewAt);
  if(nextReview&&!englishResume){Object.assign(englishCandidate,{kind:'ielts-revision',key:'ielts-review:'+nextReview.sessionId,sessionId:nextReview.sessionId,title:nextReview.reason==='draft'?'Jätkan oma IELTS-i parandust':nextReview.kind==='writing'?'Tagasiside ja parandus · IELTS Writing':'Tagasiside ja parandus · IELTS Speaking',href:'./ielts.html?guided=1&session='+encodeURIComponent(nextReview.sessionId)+'&review=1#improve',reason:nextReview.reason==='feedback'?'Sinu salvestatud tagasiside on vastuse kõrval. Vali üks soovitus ja paranda oma vastust; originaal jääb alles.':'Küsi siin äpis üht parandussoovitust, täpsusta oma vastust ja kontrolli muutust. Võid alati jätkata uue ülesande või teise ainega.'});}
  const histories={biology:bio,chemistry:chem};
  if(phase?.weights.satMath){
   const sat=satAnswers(modules,now,bank);
   // The section parameter lets the SAT page resume an unfinished question
   // in that section and apply Bluebook preferences to new questions.
   for(const [route,section] of [['satMath','maths'],['satReading','english']]){
    const answers=histories[route]=sat.filter(a=>satParts[section].includes(a.videoId));
    const math=section==='maths';
    candidates.push({subject:'sat',route,kind:'sat-practice',key:'sat:'+section,section,last:last(answers),
     title:math?'SAT · Math':'SAT · Reading and Writing',href:'./sat.html?section='+section,
     reason:math?'Proovi esmalt paberil leida seos. Kalkulaatorit saad kasutada kohe, kui soovid.':
      'Loe küsimust ja leia sõna, arv või lauseosa, mis toetab sinu valikut.'});
   }
  }else if(phase?.weights.sat){
   const sat=histories.sat=satAnswers(modules,now,bank);
   const review=officialModel?.getReview?.(prefs,now);
   const ids=officialModel?.preferredVideoIds?.(prefs,now)||[];
   const topic=review&&ids.find(id=>!sat.some(a=>a.videoId===id&&a.answeredAt>=review.reviewedAt));
   candidates.push({subject:'sat',kind:'sat-practice',key:'sat',title:'SAT · lühiharjutus',last:last(sat),
    href:'./sat.html'+(topic?'?topic='+encodeURIComponent(topic):''),
    reason:topic?'Proovi tulemuste ülevaatest valitud teemat. Pooleli töö ja kordamine jäävad esimeseks.':'Leia kõigepealt, mida küsitakse. Pärast vastust saad oma mõttekäiku kontrollida.'});
  }
  // English evidence and inference now practise inside SAT Reading and Writing.
  // Offer older reading drafts without allocating them new practice days.
  const readingDraft=resumes.find(r=>r.subject==='reasoning');
  if(readingDraft)candidates.push({...readingDraft,last:last(basics.filter(reasoning))});
  for(const subject of ['physics','maths']){
   if(!phase?.weights[subject])continue;
   const module='hendrik-'+subject+'-v1',info=quant[subject],match=info?.match;
   if(info?.available===false&&!match&&!resumes.some(r=>r.subject===subject))continue;
   histories[subject]=rows(modules[module],now).filter(a=>completed(a));
   const query=match?.eligible?'&concept='+encodeURIComponent(match.concept)+'&skill='+encodeURIComponent(match.skill):'&next=1';
   candidates.push({subject,module,key:subject,kind:'quant-practice',last:last(histories[subject]),
    title:subject==='physics'?'Füüsika':'Matemaatika',href:'./quant.html?subject='+subject+'&from=plan'+query,
    reason:match?.eligible?'Proovi sama seost teises ülesandes. Selgituse saad avada siis, kui soovid.':
     subject==='physics'?'Millist suurust küsitakse? Vali seos ja kontrolli ka ühikut.':'Proovi üht arvutusülesannet ja kontrolli, mida vastus tähendab.'});
  }
  for(let i=0;i<candidates.length;i++){
   const c=candidates[i],resume=resumes.find(r=>r.subject===c.subject&&(c.subject!=='ielts'||!r.timed&&r.skill===englishKind));
   if(resume)candidates[i]={...c,...resume,last:c.last};
  }
  const available=candidates.filter(c=>!deferred(prefs,c.key,now)&&!deferred(prefs,c.subject,now));
  let primary;
  if(phase){
   // The home rotation counts subject days only. Never convert optional
   // science work into a normal block, score, trial or completion.
   if(Array.isArray(scienceActivity))for(const subject of ['chemistry','physics']){
    if(!histories[subject])continue;
    const moments=scienceActivity.filter(a=>a?.subject===subject&&stamp(a.at)&&a.at<=now&&typeof a.correct==='boolean');
    if(!moments.length)continue;
    histories[subject]=histories[subject].concat(moments.map(a=>({completedAt:a.at})));
    for(const c of available)if(c.subject===subject)c.last=moments.reduce((t,a)=>Math.max(t,a.at),c.last||0);
   }
   primary=rotate(phase,available,histories,today,now,prefs);
   // A saved draft remains reachable even if every active subject is deferred.
   if(!primary)primary=available.find(r=>r.kind==='resume');
  }else{
   const doneToday=c=>!!c.last&&day(c.last)===today;
   const priority=c=>c.subject==='ielts'&&(focus||urgentEnglish)?-1:0;
   available.sort((a,b)=>priority(a)-priority(b)||Number(doneToday(a))-Number(doneToday(b))||a.last-b.last);
   primary=available[0];
   if(candidates.every(doneToday)&&!focus){const other=resumes.find(r=>!['ielts','biology','chemistry'].includes(r.subject)&&!deferred(prefs,r.key,now)&&!deferred(prefs,r.subject,now));if(other)primary=other;}
  }
  if(!primary)primary={kind:'choice',key:'choice',subject:'choice',title:'Vali praegu endale sobiv samm',href:'./index.html#subject-choices',reason:'Varasem töö jääb alles. Vali ise aine või lõpeta tänaseks.'};
  // A new-feature invitation is a route to existing work, not a second daily
  // recommendation or a completion. Respect productive drafts before reviews.
  const feedbackKind=production.slice().sort((a,b)=>b.completedAt-a.completedAt)[0]?.kind==='writing'?'speaking':'writing';
  const ieltsFeedbackHref=productionResume?.href||(nextReview?'./ielts.html?guided=1&session='+encodeURIComponent(nextReview.sessionId)+'&review=1#improve':'./ielts.html?guided=1&skill='+feedbackKind+'&practice=next');
  const freshProduction=primary.subject==='ielts'&&['resume','ielts-revision'].includes(primary.kind)?{skill:productionKind,title:'Proovin uut '+(productionKind==='writing'?'Writing':'Speaking')+'-ülesannet',href:'./ielts.html?guided=1&skill='+productionKind+'&practice=new'}:null;
  return {primary,resumes:resumes.filter(r=>r.key!==primary.key),sat:satPrompt(modules,bank,now,prefs),ieltsFeedbackHref,focus,freshProduction,phase};
 }
 return {DAY,day,rows,completed,build,satPrompt,season,quantOptions,ieltsFocus:Object.freeze({...IELTS_FOCUS})};
});
