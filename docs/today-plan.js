(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TodayPlan=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const routes={
  'hendrik-imat-bio-v1':{title:'Jätkan pooleli IMAT-bioloogiat',href:'./imat.html#learn'},
  'hendrik-bio-basics-v1':{title:'Jätkan pooleli bioloogia alust',href:'./basics.html'},
  'hendrik-maths-v1':{title:'Jätkan pooleli matemaatikat',href:'./quant.html?subject=maths'},
  'hendrik-physics-v1':{title:'Jätkan pooleli füüsikat',href:'./quant.html?subject=physics'},
  'hendrik-chemistry-v1':{title:'Jätkan pooleli keemiat',href:'./quant.html?subject=chemistry'},
  'hendrik-ielts-v1':{title:'Jätkan English-praktikat',href:'./ielts.html'}
 };
 const time=s=>Math.max(...['updatedAt','answeredAt','checkAnsweredAt','startedAt'].map(k=>Number.isFinite(s[k])?s[k]:0));
 const worked=s=>!!(s.answeredAt||s.taughtAt||s.assisted||Number.isInteger(s.selected)||Object.keys(s.answers||{}).length||Object.values(s.texts||{}).some(x=>String(x).trim()));
 function recommend(modules={},bridge=null,now=Date.now(),video=null){
  const unfinished=[];
  for(const [key,route] of Object.entries(routes))for(const s of modules[key]?.sessions||[]){
   if(!s||s.closed||(s.participant&&!['learner','hendrik'].includes(s.participant))||s.completedAt||s.stage==='done'||!worked(s)||time(s)>now)continue;
   if(['hendrik-imat-bio-v1','hendrik-bio-basics-v1','hendrik-ielts-v1'].includes(key)&&modules[key].activeId!==s.id)continue;
   unfinished.push({key,s,route});
  }
  unfinished.sort((a,b)=>time(b.s)-time(a.s)||a.key.localeCompare(b.key));
  if(unfinished.length){const {key,s,route}=unfinished[0];return {kind:'resume',title:route.title,href:route.href+(key.includes('maths')||key.includes('physics')||key.includes('chemistry')?'&concept='+encodeURIComponent(s.concept):''),reason:'Sinu varasem samm on alles. Jätka sealt või vali allpool teine aine.',module:key,concept:s.concept};}
  if(video)return video;
  if(bridge){return {kind:'bridge',title:bridge.title,href:bridge.href,reason:bridge.reason,returnHref:'./imat.html#learn'};}
  if(!(modules['hendrik-chemistry-v1']?.sessions||[]).some(s=>s.answeredAt||s.completedAt))return {kind:'start',title:'Proovin keemia esimest alusplokki',href:'./quant.html?subject=chemistry',reason:'Aatomid ja ioonid aitavad mõista nii bioloogiat kui ka mõlema ülikooli keemiaülesandeid. Selgituse võid avada kohe.'};
  return {kind:'practice',title:'Jätkan IMAT-i kolme lühikese sammuga',href:'./imat.html?guided=8',reason:'Meenutan, harjutan üht keerukamat mõtet ja vahetan teemat. Peatuda võib igal ajal.'};
 }
 function visibleHelp(help,prefs={},now=Date.now()){
  if(!help)return null;const d=prefs.deferVideo;
  return d&&d.videoId===help.videoId&&d.evidenceAt===help.evidenceAt&&Number.isFinite(d.until)&&d.until>now?null:help;
 }
 return {recommend,visibleHelp};
});
if(typeof window!=='undefined'&&window.document){(()=>{
 const target=document.getElementById('today-plan');if(!target)return;
 const options=document.getElementById('home-options');
 const welcome=document.getElementById('video-welcome'),prefKey='opitasku-video-guidance-v1';let prefs={};
 const feedbackNotice=document.getElementById('ielts-feedback-notice'),feedbackNoticeKey='opitasku-ielts-feedback-notice-v1';let feedbackNoticeDismissed=false;
 const planKey='opitasku-medical-guidance-v1';let planPrefs={},planError='';
 try{const raw=JSON.parse(localStorage.getItem(prefKey)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))prefs=raw;}catch{}
 try{const raw=JSON.parse(localStorage.getItem(planKey)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))planPrefs=raw;}catch{}
 const element=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
 const savePrefs=()=>{try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{}};
 const readPlan=()=>{const latest=JSON.parse(localStorage.getItem(planKey)||'{}');if(!latest||typeof latest!=='object'||Array.isArray(latest))throw Error('Invalid preferences');return latest;};
 const savePlan=change=>{try{const next=change(readPlan());localStorage.setItem(planKey,JSON.stringify(next));planPrefs=next;planError='';return true;}catch{planError='Valikut ei saanud salvestada. Varasem töö jääb alles; õppimise lingid on avatud.';return false;}};
 function introduction(){if(!welcome)return;welcome.replaceChildren();welcome.hidden=!!prefs.welcomeDismissed;if(welcome.hidden)return;
  const title=element('h2','Videoselgitused');
  const note=element('p','Kui mõni seos vajab tuge, pakun sinu vastuste põhjal sobivat videot. Pärast saad proovida uut näidet. Video on alati vabatahtlik.');
  const close=element('button','Selge','backup-secondary');close.type='button';close.addEventListener('click',()=>{prefs.welcomeDismissed=true;savePrefs();introduction();target.querySelector('a')?.focus();});
  welcome.append(title,note,close);
 }
 function feedbackIntroduction(href='./ielts.html'){
  if(!feedbackNotice)return;
  let saved;try{saved=localStorage.getItem(feedbackNoticeKey);}catch{}
  feedbackNotice.hidden=feedbackNoticeDismissed||saved==='dismissed';feedbackNotice.replaceChildren();if(feedbackNotice.hidden)return;
  const dismiss=()=>{feedbackNoticeDismissed=true;try{const latest=localStorage.getItem(feedbackNoticeKey);if(latest===null||latest==='dismissed')localStorage.setItem(feedbackNoticeKey,'dismissed');}catch{}};
  const title=element('h2','IELTS-i tagasiside siin äpis');
  const note=element('p','Salvesta Writing- või kirja pandud Speaking-vastus. Küsi üht soovitust ja proovi parandust samas äpis.');
  const open=element('a','Proovin IELTS-i tagasisidet','backup-secondary');open.href=href;open.addEventListener('click',dismiss);
  const close=element('button','Selge · peida teade','backup-secondary');close.type='button';close.addEventListener('click',()=>{dismiss();feedbackNotice.hidden=true;target.querySelector('a')?.focus();});
  feedbackNotice.append(title,note,open,close,element('p','Tagasiside vajab internetti. Võid alati edasi õppida või valida teise aine.','backup-muted'));
 }
 // Navigation never writes guidance preferences. Only the labelled 24-hour
 // control can defer a subject. Read the latest preferences on each click.
 const names={ielts:'IELTS',sat:'SAT',biology:'Bioloogia',chemistry:'Keemia',physics:'Füüsika',maths:'Matemaatika',reasoning:'Loe ja järelda'};
 const sample={
  speaking:['Räägi oma sõnadega. Tagasiside saamiseks dikteeri või kirjuta vastus.','Alustan rääkimist'],
  writing:['Kirjuta oma vastus. Soovi korral saad ühe soovituse ja proovid parandust kohe.','Alustan kirjutamist'],
  reading:['Loe lühikest teksti ja leia vastust toetav koht.','Alustan lugemist'],
  listening:['Kuula lõiku ja kontrolli vastust.','Alustan kuulamist']
 };
 function homeCopy(r){
  if(r.kind==='ielts-sample'&&Object.hasOwn(sample,r.skill)){
   const [note,action]=sample[r.skill];
   return ['IELTS '+r.skill[0].toUpperCase()+r.skill.slice(1),note,action];
  }
  if(r.kind==='sat-practice')return [r.title,r.reason,'Alustan ühe ülesandega'];
  if(r.kind==='resume'&&r.subject==='chemistry'&&r.concept==='moles_stoichiometry')return ['Keemia · moolarvutused','Jätka salvestatud sammust. Seejärel saad proovida sama seost teises ülesandes.','Jätkan keemiat'];
  if(r.kind==='resume')return [r.title,'Sinu senine töö on alles. Võid jätkata või valida teise aine.',r.timed?'Vaatan ajaproovi':'Jätkan'];
  if(r.kind==='biology-practice')return ['IMAT · Biology','Proovi üht ülesannet ja vaata selgitust. Võid igal ajal peatuda.','Alustan bioloogiat'];
  if(r.kind==='chemistry-skill')return ['Keemia','Proovi sama oskust teises ülesandes. Vajadusel ava selgitus või kalkulaator.','Proovin ülesannet'];
  if(r.kind==='chemistry-practice')return ['Keemia','Alusta ühest küsimusest. Soovi korral saad vaadata näidet.','Alustan keemiat'];
  return [r.title,r.reason,r.kind==='ielts-revision'?'Parandan üht mõtet':r.kind==='video-help'?'Vaatan selgitust':'Proovin seda sammu'];
 }
 function preferences(box,r,now){
  const change=fn=>{
   savePlan(latest=>{
    if(latest.deferred!==undefined&&(!latest.deferred||typeof latest.deferred!=='object'||Array.isArray(latest.deferred)))throw Error('Invalid deferral');
    const deferred={...latest.deferred};fn(deferred);return {...latest,deferred};
   });
   draw();target.querySelector('a')?.focus();
  };
  if(Object.hasOwn(names,r.subject)){
   const delay=element('button',names[r.subject]+' · peidan soovituse 24 tunniks','home-postpone');
   delay.type='button';
   delay.addEventListener('click',()=>change(d=>{d[r.subject]=Date.now()+86400000;}));
   box.append(delay);
  }
  for(const [subject,name] of Object.entries(names)){
   const until=planPrefs.deferred?.[subject];
   if(!Number.isSafeInteger(until)||until<=now)continue;
   const show=element('button','Taastan soovituse · '+name,'backup-secondary');
   show.type='button';
   show.addEventListener('click',()=>change(d=>{
    if(d[subject]!==until)return;
    delete d[subject];
    // Older home versions also stored a matching per-step timestamp.
    for(const key of Object.keys(d))if(d[key]===until&&(
     key.startsWith(subject+':')||key.startsWith('resume:hendrik-'+subject+'-')||
     (subject==='ielts'&&key.startsWith('ielts-review:'))||
     (subject==='biology'&&/^resume:hendrik-(?:imat-bio|bio-basics)-/.test(key))
    ))delete d[key];
   }));
   box.append(show);
  }
 }
 function resumeList(box,items){
  if(!items.length)return;
  const list=element('section',null,'home-resumes');
  list.append(element('h2','Pooleli'));
  const more=element('details',null,'home-older');more.append(element('summary','Veel pooleli töid'));
  items.forEach((item,i)=>{
   const a=element('a',item.title,'home-resume '+item.subject);a.href=item.href;
   (i<2?list:more).append(a);
  });
  if(items.length>2)list.append(more);
  box.append(list);
 }
 function draw(){introduction();try{planPrefs=readPlan();}catch{planPrefs={};}const store=window.BackupStore;if(!store||store.corrupt()){options?.replaceChildren();target.hidden=true;feedbackIntroduction();return;}
  const now=Date.now(),modules=store.snapshot().modules,bridge=window.ConceptLinks?.recommend(modules),bank=window.VIDEO_CONTENT;
  const due=bank&&window.VideoLinks?.recommendation(modules,bank,now);
  const help=window.TodayPlan.visibleHelp(bank&&window.VideoLinks?.suggestedHelp(modules,bank,now),prefs,now);
  const video=due||(help?{...help,kind:'video-help'}:null),fallback=window.TodayPlan.recommend(modules,bridge,now,video);
  let chemistry=null,chemistryAvailable=true;try{const chem=window.QuantEngine.restore(modules['hendrik-chemistry-v1'],window.ChemistryContent);chemistry=window.QuantEngine.recommendSkill(chem,window.ChemistryContent,now);chemistryAvailable=!!window.QuantEngine.candidate(chem,window.ChemistryContent,now);}catch{}
  const improvement=window.IELTSImprovementModel,notebook=improvement?.read(localStorage),ieltsState=modules['hendrik-ielts-v1'];
  const ieltsReview=notebook?.ok?improvement.choose(ieltsState,notebook.state,now):null,ieltsReviewAt=notebook?.ok?improvement.latestCompletedAt(ieltsState,notebook.state,now):0;
  const quant=window.MedicalPlan?.quantOptions?.(modules,now,window);
  let scienceActivity=[];
  try{const S=window.ScienceModel;if(S)scienceActivity=S.activity(S.open(localStorage).state,now);}catch{/* Existing storage remains untouched. */}
  const plan=window.MedicalPlan?.build(modules,now,{scienceActivity,chemistry,chemistryAvailable,prefs:planPrefs,fallback,bank,ieltsReview,ieltsReviewAt,quant,officialModel:window.SatOfficial}),choice=plan?.primary||fallback;
  const r=window.ResultFocus?.adjust(window,choice,modules,now)||choice;target.replaceChildren();
  const satLink=document.getElementById('sat-home-title');
  if(satLink&&window.ResultFocus){
   const check=window.ResultFocus.read(window,'sat',modules,now);
   satLink.href=check?.href||'./sat.html';
  }
  if(plan?.phase&&feedbackNotice){feedbackNotice.hidden=true;feedbackNotice.replaceChildren();}
  else feedbackIntroduction(plan?.ieltsFeedbackHref);
  const openPanels=Array.from(options?.querySelectorAll?.('details[open]')||[],d=>d.className);
  options?.replaceChildren();
  const copy=homeCopy(r),label=element('p',plan?.focus&&r.subject==='ielts'?'IELTS ON PRAEGU ESIKOHAL':plan?.phase?.label||'SOOVITUS','home-label');
  const title=element('h2',copy[0]),reason=element('p',copy[1]),start=element('a',copy[2],'backup-primary');start.href=r.href;
  if(r.kind==='choice'){
   start.textContent='Valin aine';
   start.addEventListener('click',event=>{
    const picker=document.getElementById('subject-choices');
    if(!picker)return;
    event?.preventDefault?.();picker.open=true;
    picker.querySelector('summary')?.focus?.();
   });
  }
  const city=document.getElementById('home-milan')?.content;
  if(city)target.append(city.cloneNode(true));
  target.append(label,title,reason,start);
  const extra=options||target;
  if(plan?.freshProduction){
   const fresh=element('a',plan.freshProduction.title,'backup-secondary');fresh.href=plan.freshProduction.href;
   extra.append(fresh,element('p','Pooleli vastus ja tagasiside jäävad alles.','backup-muted'));
  }
  if(planError){const warning=element('p',planError);warning.setAttribute('role','alert');extra.append(warning);}
  if(plan){
   resumeList(extra,plan.resumes);
   const more=element('details',null,'home-more');
   more.append(element('summary','Soovituse valikud'));
   if(plan.focus){
    if(!window.HomeExams)more.append(element('p','Valmistume esialgu 21. detsembri IELTS-iks. Täpne broneering ja eksami vorm on veel kinnitamata.','backup-muted'));
   }
   if(plan.phase){
    const text=plan.phase.id==='break'?'Praegu sobib üks lühike keemia- või bioloogiasamm. SAT-i saad valida kohe.':
     'Soovitus arvestab eksamite ajakava ja seda, milliseid aineid oled viimasel kahel nädalal siin harjutanud. Vahele jäänud päevi pole vaja tasa teha.';
    more.append(element('p',text,'backup-muted'));
    if(['break','winter','spring'].includes(plan.phase.id)&&window.SatOfficial?.stage(planPrefs,now)==='targets'){
     const results=element('a','Bluebook · lisan tulemuse või muudan harjutusi','home-practice');
     results.href='./sat-official.html';more.append(results);
    }
    if(plan.phase.scienceChoice)more.append(element('p','Sinu valikul pakun praegu sagedamini loodusaineid. Seda saad muuta SAT-i proovi lehel.','backup-muted'));
   }
   preferences(more,r,now);
   extra.append(more);
   if(plan.focus){
    const practice=element('a','Pikemad IELTS-i proovid ja kõik neli oskust','home-practice');practice.href='./ielts.html#practice';extra.append(practice);
   }
   // Once installed, the January guide replaces only the optional weekly
   // invitation. Older cached builds continue to use their existing fallback.
   const january=window.BaselineHome?.active(window.MedicalPlan.day(now));
   if(window.BaselineHome)window.dispatchEvent(new Event('baseline-refresh'));
   const official=january?null:window.OfficialPractice?.suggest(modules,now,{model:window.MedicalPlan,bank,prefs:planPrefs,officialModel:window.SatOfficial,focus:plan.focus})||(!window.OfficialPractice&&!plan.focus&&plan.sat?{...plan.sat,id:'sat',action:'Vaata ametlikku SAT-i proovi',note:plan.sat.deviceNote}:null);
   if(official){const box=element('details',null,'today-sat-baseline'),title=element('summary',official.title),reason=element('p',official.reason),note=element('p',official.note,'backup-muted'),link=element('a',official.action,'backup-secondary');link.href=official.href;if(!official.local){link.target='_blank';link.rel='noopener noreferrer';}box.append(title,reason,note,link);
    if(official.deviceHref){const devices=element('a','Milline seade sobib?');devices.href=official.deviceHref;devices.target='_blank';devices.rel='noopener noreferrer';box.append(devices);}
    if(official.answersHref){const details=element('details',null,'home-official-answers'),summary=element('summary','Pärast lahendamist: vastused'),answers=element('a','Võrdlen TÜ vastustega');answers.href=official.answersHref;answers.target='_blank';answers.rel='noopener noreferrer';details.append(summary,answers);box.append(details);}
    if(['sat','science','academic','imat'].includes(official.id)){
     const log=element('a','Panen proovi tulemuse kirja','home-practice');
     log.href='./practice-log.html?exam='+official.id;box.append(log);
    }
    const remember=(done)=>{if(official.id==='sat'&&window.SatOfficial){
      try{const latest=JSON.parse(localStorage.getItem(planKey)||'{}');if(!latest||typeof latest!=='object'||Array.isArray(latest))throw Error('Invalid preferences');
       const next=done?window.SatOfficial.markTestDone(latest,Date.now()):window.SatOfficial.snooze(latest,Date.now());localStorage.setItem(planKey,JSON.stringify(next));planPrefs=next;
      }catch{const warning=element('p','Valikut ei saanud salvestada. Varasem töö jääb alles; proovi ja õppimise lingid on endiselt avatud.');warning.setAttribute('role','alert');box.append(warning);return;}
      if(done){window.location.href='./sat-official.html';return;}
     }else{savePlan(latest=>{
       if(latest.official!==undefined&&(!latest.official||typeof latest.official!=='object'||Array.isArray(latest.official)))throw Error('Invalid practice preferences');
       return {...latest,official:{...latest.official,[official.id]:done?{doneAt:Date.now()}:{until:Date.now()+7*86400000}},officialUntil:Date.now()+86400000};
     });}draw();};
    const later=element('button','Tuleta hiljem meelde','backup-secondary');later.type='button';later.addEventListener('click',()=>remember(false));
    const done=element('button','Olen proovi juba teinud','backup-secondary');done.type='button';done.addEventListener('click',()=>remember(true));
    box.append(later);if(official.id!=='sat'||official.stage==='test')box.append(done);box.append(element('p',official.id==='sat'?'Proov, tulemuste ülevaade ja harjutuste valik jäävad alati SAT-i lehele. Linki avades ei märgita testi tehtuks.':'Lingid vajavad internetti. Valikud peidavad kutse selles brauseris; linki avades ega siin kinnitades ei salvestata testitulemust. Kõik ametlikud harjutused jäävad eksamiplaani.','backup-muted'));extra.append(box);
    if(plan.phase)extra.prepend?.(box);
   }
  }
  // Guided quantitative pages provide help for the exact selected skill.
  // A broad topic match on home must not attach another skill's explanation.
  const sameResume=!plan&&help&&r.kind==='resume'&&r.concept===help.concept&&r.module==='hendrik-'+(help.domain==='biology'?'imat-bio':help.domain)+'-v1';
  if(r.kind==='video-help'||sameResume){
   const box=element('div',null,'today-video-help');
   if(sameResume){box.append(element('p','Soovi korral aitab selle seose videoselgitus. Praegune samm jääb alles.'));const link=element('a','Vaatan sobivat selgitust','backup-secondary');link.href=help.href;box.append(link);}
   const later=element('button','Praegu jätkan õppimist','backup-secondary');later.type='button';later.addEventListener('click',()=>{prefs.deferVideo={videoId:help.videoId,evidenceAt:help.evidenceAt,until:Date.now()+86400000};savePrefs();draw();target.querySelector('a')?.focus();});box.append(later);extra.append(box);
  }
  for(const panel of options?.querySelectorAll?.('details')||[])if(panel.className&&openPanels.includes(panel.className))panel.open=true;
  target.hidden=false;
  window.HomeExams?.refresh();
 }
 function ready(){draw();for(const key of window.BackupModel?.keys||[])window.StudySync?.subscribe(key,draw);}
 if(window.BackupStore)ready();else window.addEventListener('backup-ready',ready,{once:true});window.addEventListener('backup-changed',draw);
 window.addEventListener('paired-work-received',draw);
 window.addEventListener('storage',event=>{if(event.key?.startsWith('study-science:v1:')||event.key?.startsWith('opitasku-practice-log:')||event.key?.startsWith('opitasku-result-focus:')||event.key===window.PracticeLog?.connection||event.key===planKey||event.key===feedbackNoticeKey||event.key===window.IELTSImprovementModel?.KEY)draw();});window.addEventListener('pageshow',draw);
 document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)draw();});
})();}
