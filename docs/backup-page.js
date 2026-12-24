'use strict';
(()=>{
 const M=window.BackupModel,S=window.BackupStore;let incoming=null;
 // Clip expiry can be applied the next time this browser opens the home or progress page.
 if (window.IELTSAudioStorage) {
   for (const db of ['study-biology-reasoning-audio-v1', 'study-english-audio-v1']) {
     window.IELTSAudioStorage.createRecordingStore(db).purgeExpired().catch(() => {});
   }
 }
 const date=t=>new Intl.DateTimeFormat('et-EE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Tallinn'}).format(t);
 function verify(snapshot){for(const[k,v]of Object.entries(snapshot.modules)){if(k==='hendrik-bio-basics-v1')window.BasicsEngine.restore(v,window.BASICS_CONTENT);else if(k==='hendrik-imat-bio-v1')window.ImatEngine.restore(v,window.IMAT_CONTENT);else if(k==='hendrik-video-practice-v1'&&window.VideoEngine&&window.VIDEO_CONTENT)window.VideoEngine.restore(v,window.VIDEO_CONTENT);else if(k==='hendrik-ielts-v1'){if(!v.sessions.every(a=>typeof a.kind==='string'))throw Error('English history is incomplete');window.IELTSEngine.restore(v);}}return snapshot;}
 window.BackupValidation=verify;
 const target=document.getElementById('backup-progress');
 let summarize=null;
 const rows=d=>M.progressRows(d);
 function drawScope(){
  const scope=document.getElementById('progress-scope');
  if(!scope)return;
  const title=document.getElementById('progress-source-title'),note=document.getElementById('progress-source-note');
  const retry=document.getElementById('progress-sync'),d=window.PocketSync?.diagnostics();
  const unreadable=S.corrupt(),auth=d?.error==='authorization';
  retry.hidden=!d?.connected||unreadable||auth;
  retry.disabled=!!d?.busy;
  scope.dataset.warning=String(unreadable||!!(d?.connected&&d.error));
  let heading='Selle brauseri õpiajalugu',message='Ühenduse olek pole teada. Võid õppimist jätkata.';
  if(unreadable){
   heading='Salvestust ei saanud lugeda';
   message='Hoia see leht avatuna ja salvesta algne varukoopia. Ära kustuta brauseri andmeid.';
  }else if(auth){
   heading='Ühendus vajab uuendamist';
   message='Näed siin selle brauseri andmeid. Konto ühendamiseks on vaja uut privaatset seadistuslinki.';
  }else if(d&&!d.connected){
   heading='See brauser ei ole kontoga ühendatud';
   message='Näed ainult sellesse brauserisse salvestatud tööd. Teisi tulemusi vaata oma tavalisest äpist või brauserist. Isikliku seadme ühendamiseks kasuta privaatset seadistuslinki.';
  }else if(d?.connected){
   heading='Brauser on ühendatud';
   if(d.busy)message='Sünkroonin õpiajalugu. Seni näed selles brauseris olevat tööd.';
   else if(d.error)message='Sünkroonimine ei õnnestunud. Hoia leht avatuna ja salvesta vajadusel varukoopia.';
   else if(d.pending)message='Osa tööst ootab veel saatmist. Võid edasi õppida.';
   else if(d.lastAcknowledged&&Number.isFinite(d.lastAcknowledged))message='Viimane kinnitatud sünkroonimine · '+date(d.lastAcknowledged);
   else message='Kontrollin, kas õpiajalugu on sünkroonitud.';
  }
  if(title.textContent!==heading)title.textContent=heading;
  if(note.textContent!==message)note.textContent=message;
 }
 function paragraph(text,style){
  const p=document.createElement('p');if(style)p.className=style;p.textContent=text;target.append(p);
 }
 function details(snapshot){
  if(!summarize)return;
  let report;
  try{report=summarize(snapshot.modules,'all');}catch{
   paragraph('Täpsemat ülevaadet ei saanud praegu koostada.','backup-muted');return;
  }
  const names={basics:'Bioloogia alused',imat:'Biology · IMAT',maths:'Matemaatika',physics:'Füüsika',chemistry:'Keemia'};
  for(const m of report.modules){
   const parts=[];
   if(m.attempts)parts.push('esimesed vastused '+m.correct+'/'+m.attempts);
   if(m.checks)parts.push('selgitusejärgsed kontrollid '+m.checkCorrect+'/'+m.checks);
   if(m.assisted)parts.push('abiga esimesed vastused '+m.assistedCorrect+'/'+m.assisted);
   if(m.recent)parts.push('alla ööpäeva pärast eelmist harjutust või abi '+m.recentCorrect+'/'+m.recent);
   if(m.id==='basics'&&m.delayed)parts.push('hilisem iseseisev meenutamine '+m.delayedCorrect+'/'+m.delayed);
   if(m.delayedFresh)parts.push('hiljem abita · selles ajaloos uus küsimus '+m.delayedFreshCorrect+'/'+m.delayedFresh+(m.delayedFormula?' (neist valemiga '+m.delayedFormulaCorrect+'/'+m.delayedFormula+')':''));
   if(m.delayedFamiliar)parts.push('hiljem abita · varem vastatud küsimus '+m.delayedFamiliarCorrect+'/'+m.delayedFamiliar);
   if(m.delayedUnknown)parts.push('varasem kokkupuude ebaselge '+m.delayedUnknownCorrect+'/'+m.delayedUnknown);
   if(parts.length)paragraph(names[m.id]+' · '+parts.join(' · '));
  }
  const skills={reading:'Reading',listening:'Listening',writing:'Writing',speaking:'Speaking',drill:'Harjutus'};
  for(const sk of report.english?.skills||[]){
   if(!sk.completed)continue;
   const parts=['IELTS '+skills[sk.kind],sk.completed+(sk.completed===1?' plokk':' plokki')];
   if(sk.answers)parts.push('õigesti '+sk.correct+'/'+sk.answers);
   if(sk.firstSeen)parts.push('esmakordsed '+sk.firstSeenCorrect+'/'+sk.firstSeen);
   paragraph(parts.join(' · '));
  }
 }
 function draw(){
  const snapshot=S.snapshot();
  const home=document.getElementById('backup-home-summary');
  if(home){
   const count=M.summary(snapshot).reduce((n,x)=>n+x.completed,0);
   home.textContent=!S.corrupt()&&count?'Selles brauseris lõpetatud plokke kokku '+count+'.':'';
  }
  if(!target)return;
  drawScope();
  target.replaceChildren();
  const copy=document.getElementById('copy-summary');
  if(copy)copy.hidden=S.corrupt();
  const chain=document.getElementById('progress-chain');
  if(chain&&window.StudyChain){
   chain.hidden=S.corrupt()||!window.StudyChain.summarize(snapshot.modules).total;
   // The calendar subscribes to later changes itself. Keep its month and focus.
   if(!chain.hidden&&!chain.firstElementChild)chain.insertAdjacentHTML('beforeend',window.StudyChain.html(window.StudySync.storage,{lang:'et',compact:false}));
  }
  if(S.corrupt())return;
  const lines=rows(snapshot);
  const latest=(snapshot.modules['hendrik-ielts-v1']?.sessions||[])
   .filter(a=>a.kind==='writing'&&Number.isSafeInteger(a.completedAt)&&a.completedAt>0&&a.completedAt<=Date.now())
   .reduce((last,a)=>!last||last.completedAt<a.completedAt?a:last,null);
  if(latest){
   const words=Number.isSafeInteger(latest.wordCount)&&latest.wordCount>0?' · '+latest.wordCount+' sõna':'';
   paragraph('Viimane IELTS Writing · '+date(latest.completedAt)+words,'last-writing');
  }
  if(lines.length){
   const list=document.createElement('ul');
   for(const row of lines){const li=document.createElement('li');li.textContent=row;list.append(li);}
   target.append(list);
  }else paragraph('Selles brauseris pole veel õpitööd näha.');
  for(const a of snapshot.modules['hendrik-imat-trial-v1']?.sessions||[]){if(!a.timedResult)continue;const p=document.createElement('p');p.textContent=`${a.paperTitle||(a.paper==='imat-2025-biology-taster-1'?'Ametlik IMAT 2025 · valim':a.paper||'Bioloogiaproov')} · ${a.participant==='guest'?'Külaline: '+(a.participantName||'nimi märkimata')+' (õppija arvestusest väljas)':a.participant==='learner'?'Minu õpikatse (ise märgitud)':'Osaleja pole eraldi märgitud'} · ${date(a.timedSubmittedAt)}: ${a.timedResult.correct}/${a.timedResult.total} õigesti, ${a.timedResult.blank} vastamata, ${a.timedResult.points}/18 punkti${a.repeated?' (korduskatse)':''}.`+(a.secondResult?` Ajapiiranguta teine katse: ${a.secondResult.correct}/${a.secondResult.total}.`:'');target.append(p);}
  details(snapshot);
 }
 function download(text,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 async function exportBackup(){
   window.requestStudyPersistence?.();
   await S.flush();
   download(S.corrupt()&&S.raw()?S.raw():JSON.stringify(S.snapshot(),null,2),(S.corrupt()?'opitasku-taastamiseks-':'opitasku-varukoopia-')+new Date().toISOString().slice(0,10)+'.json');
 }
 for(const id of ['progress-save','export-backup'])document.getElementById(id)?.addEventListener('click',exportBackup);
 document.getElementById('copy-summary')?.addEventListener('click',async()=>{const text='Õpitasku · '+date(Date.now())+'\n'+rows(S.snapshot()).join('\n')+'\nSelles brauseris kättesaadav ajalugu. Kontole jõudmist näitab sünkroonimise olek. Toorvastuseid, tekste ega helisalvestisi selles kokkuvõttes ei ole.';const el=document.getElementById('copy-status');try{await navigator.clipboard.writeText(text);el.textContent='Kokkuvõte kopeeritud.';}catch{const box=document.createElement('textarea');box.value=text;box.readOnly=true;el.replaceChildren(box);box.focus();box.select();}});
 document.getElementById('backup-file')?.addEventListener('change',async e=>{incoming=null;document.getElementById('confirm-import').hidden=true;const preview=document.getElementById('import-preview'),file=e.target.files[0];if(!file)return;try{if(file.size>20000000)throw Error('Fail on liiga suur.');incoming=verify(M.parse(await file.text()));preview.textContent='Salvestatud '+date(incoming.updatedAt)+'. '+rows(incoming).join(' ');document.getElementById('confirm-import').hidden=false;}catch(error){preview.textContent='Faili ei taastatud: '+error.message;}});
 document.getElementById('confirm-import')?.addEventListener('click',async e=>{if(!incoming)return;e.target.disabled=true;const status=document.getElementById('import-status');try{await S.importData(incoming);status.textContent='Töö ühendatud ja salvestatud. Samu plokke ei lisatud topelt.';incoming=null;e.target.hidden=true;draw();}catch(error){status.textContent='Taastamine ei õnnestunud: '+error.message;}finally{e.target.disabled=false;}});
 let scheduled=false;
 function refresh(){
  if(scheduled)return;
  scheduled=true;
  queueMicrotask(()=>{scheduled=false;draw();});
 }
 draw();for(const key of M.keys)window.StudySync.subscribe(key,refresh);
 if(S.corrupt()){const error=document.getElementById('save-error');if(error)error.textContent='Varasem fail vajab parandamist. „Salvesta varukoopia“ säilitab selle algkujul; seda ei asendata tühja ajalooga.';}
 if(target){
  window.addEventListener('pocket-sync-state',drawScope);
  document.getElementById('progress-sync')?.addEventListener('click',()=>window.PocketSync?.sync());
  import('./lib/overview-model.js').then(model=>{summarize=model.summarize;refresh();}).catch(()=>{});
 }
})();
