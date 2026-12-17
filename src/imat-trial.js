(()=>{'use strict';
const E=window.ImatTrialEngine,official=window.IMAT_TRIAL,transfer=window.IMAT_TRIAL_TRANSFER;
const papers=[transfer,official].filter(Boolean),store=window.StudySync.storage,main=document.getElementById('trial');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(!window.StudySyncModel.keys.includes(E.KEY)||(window.BackupModel&&!window.BackupModel.keys.includes(E.KEY))){main.innerHTML='<h1>Proov vajab väikest uuendust.</h1><p>Telefonis on veel eelmine õppepakett. Vajuta üleval „Kontrolli uuendust” ja siis „Rakenda valmis uuendus”. Senine töö jääb alles. Pärast uuendamist ava proov uuesti.</p>';return;}
let saveFailed=false,state;
try{state=E.restore(JSON.parse(store.getItem(E.KEY)||'null'));}catch{main.innerHTML='<h1>Salvestust ei saanud avada</h1><p>Varasemat tööd ei kirjutatud üle. Ava õpiülevaade ja salvesta varukoopia.</p>';return;}
const requestedPaper=new URLSearchParams(window.location.search).get('paper');
let selectedPaper=E.resolvePaper(papers,requestedPaper)||transfer||null,participantChoice=null,guestName='';
const active=()=>E.active(state),bankFor=a=>E.resolvePaper(papers,a);
const title=b=>b?.title||(b?.id===official?.id?'Ametlik IMAT 2025 · bioloogiavalim':'Bioloogia proov');
const participant=a=>a?.participant==='guest'?'Külalise katse'+(E.normalizeParticipantName(a.participantName)?': '+E.normalizeParticipantName(a.participantName):'')+' (ise märgitud)':a?.participant==='learner'?'Minu õpikatse (ise märgitud)':'Osaleja pole eraldi märgitud';
const participantReady=()=>participantChoice==='learner'||participantChoice==='guest'&&!!E.normalizeParticipantName(guestName);
const origin=b=>b?.id===official?.id?'Valik ametlikust 2025. aasta eksamist':'Meie koostatud IMAT-vormis harjutus';
const result=x=>`${x.correct}/${x.total} õiget · ${x.wrong} valet · ${x.blank} vastamata · ${x.points} / ${x.total*1.5} punkti`;
const indexFor=(a,b)=>Math.max(0,Math.min(b.questions.length-1,Number.isInteger(a.index)?a.index:0));
function save(){try{store.setItem(E.KEY,JSON.stringify(state));saveFailed=false;return true;}catch{saveFailed=true;const el=document.getElementById('trial-save');if(el)el.textContent='Salvestamine ei õnnestunud. Hoia see leht avatuna.';return false;}}
function clock(){const a=active();if(a?.status!=='timed')return;const b=bankFor(a);if(!b)return;const ms=Math.max(0,a.deadline-Date.now()),el=document.getElementById('trial-clock');if(el)el.textContent=`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;if(!ms&&E.freeze(a,b,Date.now())){save();render();}}
function history(){if(!state.sessions.length)return '';return `<section class="trial-history"><h2>Varasemad salvestatud katsed</h2><p>Erinevad küsimusekomplektid ei ole raskuselt kalibreeritud. Nende punktivahe ei mõõda üksi õppimise kasvu.</p><ul>${[...state.sessions].sort((a,b)=>b.startedAt-a.startedAt).map(a=>{const b=bankFor(a);return `<li><strong>${esc(b?title(b):a.paperTitle||a.paper)}</strong><br><time>${esc(new Date(a.startedAt).toLocaleString('et-EE',{timeZone:'Europe/Tallinn',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}))}</time> · ${a.status==='review'&&a.timedResult?esc(result(a.timedResult)):a.status==='timed'?'pooleli':'vastused esitatud, selgitused veel avamata'}${a.repeated?' · korduskatse':''}<br>${esc(participant(a))}<br><button data-history="${esc(a.id)}">${a.status==='review'?'Vaatan seda katset':'Jätkan seda katset'}</button></li>`;}).join('')}</ul></section>`;}
function beforePractice(){
 // The learner can always start directly. The optional controls never appear for guests.
 return participantChoice==='learner'?`<details class="trial-before" data-before-practice>
  <summary>Hetk enne proovi · soovi korral</summary>
  <p>Meenuta üht head hetke. Sina valid, millist. Kui midagi kohe ei meenu, võid rahulikult alustada.</p>
 </details>`:'';
}
function landing(){
 const pending=E.unfinished(state);
 if(!selectedPaper)return `<h1>Uus proov vajab uuendust.</h1><p>Vajuta „Kontrolli uuendust” ja rakenda valmis pakett. Varasemad katsed jäävad alles.</p>${pending?`<button data-history="${esc(pending.id)}">Jätkan pooleliolevat proovi</button>`:''}${history()}`;
 const b=selectedPaper,old=b.id===official?.id,submitted=state.sessions.some(a=>a.paper===b.id&&a.timedSubmittedAt);
 return `<p class="eyebrow">VALIKULINE · ${b.questions.length} KÜSIMUST · ${b.minutes} MINUTIT</p><h1>${old?'Proovime ametliku IMAT-i valimit.':'Uued küsimused. Rahulik järgmine proov.'}</h1><p class="trial-paper-label"><strong>${esc(title(b))}</strong><br>${esc(origin(b))}</p><p>${old?'See on väike bioloogiavalim 2025. aasta eksamist. Küsimuste sisu on säilitatud, vastusevariantide järjekord on muudetud.':'See on uus bioloogiasimulatsioon: tuttavad mõisted uutes olukordades. Küsimused on meie koostatud, mitte varasemast eksamist ega ametlikult raskuse järgi kalibreeritud.'} See ei ole kogu IMAT ega hinnang sisseastumisvalmidusele.</p><ul><li>Küsimused on inglise keeles. Võid jätta vastamata ja tagasi tulla.</li><li>Õige +1,5; vale −0,4; tühi 0. Kokku kuni ${b.questions.length*1.5} punkti.</li><li>Taimer jätkub ka lehe sulgemisel. Võid senise töö igal ajal esitada.</li><li>Tulemus ja selgitused avanevad pärast esitamist. Enne neid saad soovi korral ilma ajapiiranguta uuesti mõelda.</li><li>Proovi ilma abimaterjalideta. See aitab valida järgmise õppesammu.</li></ul>${pending?`<aside class="trial-notice"><p>Üks varasem proov on veel pooleli. Jätkame kõigepealt seda, et selle vastused ja algne ajapiir säiliksid.</p><button class="primary" data-history="${esc(pending.id)}">Jätkan pooleliolevat proovi</button></aside>`:`<fieldset class="trial-participant"><legend>Kas oled Hendrik?</legend><button data-participant="learner" aria-pressed="${participantChoice==='learner'}">Jah, olen Hendrik</button><button data-participant="guest" aria-pressed="${participantChoice==='guest'}">Ei, olen külaline</button>${participantChoice==='guest'?`<p><label for="trial-guest-name">Sinu nimi või hüüdnimi</label><input id="trial-guest-name" type="text" maxlength="60" autocomplete="off" value="${esc(guestName)}" required aria-describedby="trial-guest-note"><small id="trial-guest-note">Hüüdnimest piisab. Nii saame sinu tulemuse õppija tulemustest eraldi hoida. Näed pärast oma tulemust ja selgitusi.</small></p>`:''}<p>Külalise tulemus jääb katsete ajalukku, kuid ei lähe õppija tulemuste ega õppepäevade arvestusse.</p></fieldset><button data-do="start" class="primary" ${participantReady()?'':'disabled'}>${submitted?'Alustan selle komplekti korduskatset':'Alustan uut 20-minutilist proovi'}</button>${beforePractice()}`}${submitted?'<p>Selle komplekti vastused on kontol juba esitatud. Järgmine katse saab korduse märke; varasem vastaja ei pruugi olla sama inimene.</p>':''}<details class="trial-paper-picker"><summary>Valin teise küsimusekomplekti</summary>${papers.filter(p=>p.id!==b.id).map(p=>`<button data-paper="${esc(p.id)}">${esc(title(p))}</button><p>${esc(origin(p))}. ${p.id===official?.id?'See on varasem komplekt; juba tehtud katse kordamine ei ole värske proov.':'Uus algupärane simulatsioon, eraldi ametlikust valimist.'}</p>`).join('')}</details>${history()}`;
}
function questions(a,b){
 const index=indexFor(a,b),q=b.questions[index],answers=a.status==='timed'?a.answers:a.secondAnswers;
 return `<p class="trial-paper-label">${esc(title(b))} · ${esc(origin(b))}</p><div class="trial-top"><span>${a.status==='timed'?'Aega jäänud <strong id="trial-clock"></strong>':'Teine katse · ajapiiranguta'}</span><span>Küsimus ${index+1} / ${b.questions.length}</span></div><p>${a.status==='timed'?'Võid küsimuse vahele jätta ja hiljem tagasi tulla.':'Ajaga tehtud vastused on eraldi alles. Õigeid vastuseid pole veel näidatud.'}</p><h1 class="trial-question" lang="en">${esc(q.prompt)}</h1><div class="trial-options" lang="en">${q.options.map((o,i)=>`<button data-answer="${i}" aria-pressed="${answers[q.id]===i}"><strong>${String.fromCharCode(65+i)}.</strong> ${esc(o)}</button>`).join('')}</div><button data-do="clear" class="quiet">Jätan vastamata / tühjendan valiku</button>${a.status==='timed'?`<fieldset><legend>Kui kindel oled? (valikuline)</legend>${['sure','unsure'].map((v,i)=>`<button data-confidence="${v}" aria-pressed="${a.confidence[q.id]===v}">${i?'Ebakindel':'Kindel'}</button>`).join('')}</fieldset>`:''}<nav class="trial-nav" aria-label="Küsimuste vahel"><button data-do="prev" ${!index?'disabled':''}>Eelmine</button><button data-do="next" ${index===b.questions.length-1?'disabled':''}>Järgmine</button></nav><nav class="trial-numbers" aria-label="Kõik küsimused">${b.questions.map((q,i)=>`<button data-index="${i}" aria-current="${index===i?'step':'false'}" aria-label="Küsimus ${i+1}${Number.isInteger(answers[q.id])?', vastus valitud':', vastamata'}">${i+1}${Number.isInteger(answers[q.id])?' ✓':''}</button>`).join('')}</nav><p>${b.questions.filter(q=>Number.isInteger(answers[q.id])).length}/${b.questions.length} vastust valitud</p><button data-do="submit" class="primary">${a.status==='timed'?'Esitan ajaga tehtud vastused':'Lõpetan teise katse ja vaatan selgitusi'}</button><div id="confirm-submit"></div>`;
}
function choice(a,b){return `<p class="trial-paper-label">${esc(title(b))}</p><h1>Esimene katse on salvestatud.</h1><p>${a.expired?`${b.minutes} minutit sai täis. `:''}Õigeid vastuseid pole veel näidatud. Soovi korral mõtle küsimused rahulikult veel läbi — esialgne tulemus ei muutu.</p><button data-do="second" class="primary">Mõtlen veel ilma ajapiiranguta</button><button data-do="review">Vaatan tulemusi ja selgitusi</button>`;}
function review(a,b){
 const weak=b.questions.filter(q=>a.timedAnswers[q.id]!==q.answer),extension=b.questions.filter(q=>q.extension),old=b.id===official?.id;
 return `<p class="eyebrow">JÄRGMISE ÕPPESAMMU LÄHTEKOHT</p><h1>Proovi tulemus.</h1><p class="trial-paper-label"><strong>${esc(title(b))}</strong><br>${esc(origin(b))}</p><p>${esc(participant(a))}</p>${a.participant==='guest'?'<p>Külalise katse jääb eraldi: see ei näita õppija edenemist.</p>':''}<h2>Ajaga tehtud katse</h2><p>${esc(result(a.timedResult))}</p><p>${a.repeated?'Sama komplekt on kontol varem esitatud. Korduse märge ei tõenda, et vastaja oli sama inimene.':'Esimene salvestatud katse selles komplektis; varasemat kokkupuudet väljaspool äppi ei teata.'}</p>${a.secondResult?`<h2>Ajapiiranguta teine katse, enne selgitusi</h2><p>${esc(result(a.secondResult))}</p><p>See on sama komplekti uus läbimõtlemine, mitte hilisem iseseisev meenutus ega uus lõpetatud õppeplokk.</p>`:''}<p>See ${b.questions.length} küsimuse valim ei anna kogu IMAT-i prognoosskoori ega ülikooli pääsemise tõenäosust. Erinevad komplektid ei ole raskuselt kalibreeritud.</p><h2>Järgmine väike samm</h2><p>${weak.length?'Vali üks neist teemadest ja põhjenda endale vastust: '+esc(weak.slice(0,3).map(q=>q.topic).join(', '))+'. Hiljem proovi uut küsimust samal teemal.':'Selles valimis vastasid kõik õigesti. Järgmine kasulik samm on uus rakendus või hilisem iseseisev meenutamine.'}</p>${extension.length?`<p>Lisateemad, mida see õppepakett veel eraldi ei õpeta: ${esc(extension.map(q=>q.topic).join(', '))}. Nende lünk ei tähenda õpitu unustamist.</p>`:''}<div>${b.questions.map((q,i)=>`<details><summary>${i+1}. ${esc(q.topic)} · ${!Number.isInteger(a.timedAnswers[q.id])?'vastamata':a.timedAnswers[q.id]===q.answer?'õige':'vale'}</summary><p lang="en">${esc(q.prompt)}</p><p>Ajaga valitud: ${Number.isInteger(a.timedAnswers[q.id])?esc(q.options[a.timedAnswers[q.id]]):'vastamata'}${a.secondResult?'<br>Teises katses: '+(Number.isInteger(a.secondAnswers[q.id])?esc(q.options[a.secondAnswers[q.id]]):'vastamata'):''}</p><p lang="en"><strong>Correct:</strong> ${esc(q.options[q.answer])}</p><p lang="en">${esc(q.explanation)}</p><small>${old?'IMAT 2025 · küsimus '+esc(q.number)+'. Selgitus on meie koostatud.':'Meie koostatud IMAT-vormis küsimus '+esc(q.number||i+1)+'.'}${a.exposure?.[q.id]?' Seotud teemat oled äpis varem kohanud; see ei tõenda kogu küsitud detaili õppimist.':''}</small></details>`).join('')}</div>${b.source?`<p><a href="${esc(b.source)}" target="_blank" rel="noopener">${old?'Ametlik 2025. aasta küsimustik ja vastused':esc(b.sourceLabel||'Õppesisu alusallikas')}</a></p>`:''}<p>2026. aasta ametlik paber jääb hilisemaks uueks prooviks.</p><a class="primary" href="./imat.html">Tagasi lühikese õppeploki juurde</a><button data-do="leave">Proovide avaleht ja varasemad katsed</button>`;
}
function render(){
 const a=active(),b=bankFor(a);let html;
 if(!a)html=landing();
 else if(!b)html=`<h1>Selle katse küsimusepaketti ei saanud avada.</h1><p>Salvestatud vastused jäävad alles. Neid ei hinnata teise komplekti järgi. Kontrolli uuendust või salvesta õpiülevaates varukoopia.</p><p>${esc(a.paperTitle||a.paper)}</p><a href="./progress.html">Minu töö ja varukoopia</a>`;
 else if(['timed','untimed'].includes(a.status))html=questions(a,b);
 else if(a.status==='choice')html=choice(a,b);
 else html=review(a,b);
 if(a&&b&&selectedPaper&&a.paper!==selectedPaper.id&&a.status!=='review')html='<aside class="trial-notice"><p>Varasem proov on veel pooleli. Jätkame selle algsete küsimuste ja tähtajaga. Uue komplekti saad valida pärast selle katse lõpetamist.</p></aside>'+html;
 main.innerHTML=html+'<p id="trial-save" role="status">'+(saveFailed?'Salvestamine ei õnnestunud. Hoia see leht avatuna; ära praegu uuenda ega sulge.':'')+'</p>';clock();
 if(!a&&participantChoice==='learner')window.PracticeCue?.mount(main.querySelector('[data-before-practice]'));
 if(a?.status==='review'&&a.participant==='learner'&&b)window.PracticeCue?.check(main,a.id);
}
main.addEventListener('input',event=>{
 if(event.target.id!=='trial-guest-name'||active()||participantChoice!=='guest')return;
 guestName=String(event.target.value||'').slice(0,60);const start=main.querySelector('[data-do="start"]');if(start)start.disabled=!participantReady();
});
main.addEventListener('click',event=>{
 const btn=event.target.closest('button');if(!btn||btn.disabled)return;
 if(btn.dataset.cue)return;
 if(btn.dataset.paper||btn.dataset.participant||btn.dataset.history||btn.dataset.do==='leave')window.PracticeCue?.reset();
 let fresh=null,reviewed=false;
 const a=active(),b=bankFor(a);
 if(a?.status==='timed'&&Date.now()>=a.deadline){clock();return;}
 if(btn.dataset.paper){const selected=E.resolvePaper(papers,btn.dataset.paper);if(selected&&!a){selectedPaper=selected;participantChoice=null;guestName='';}render();return;}
 if(btn.dataset.participant){if(!a&&['learner','guest'].includes(btn.dataset.participant)){participantChoice=btn.dataset.participant;if(participantChoice==='learner')guestName='';render();}return;}
 if(btn.dataset.history){const previous=state.sessions.find(x=>x.id===btn.dataset.history);if(previous){state.activeId=previous.id;save();render();}return;}
 if(btn.dataset.answer!==undefined){if(!b||!['timed','untimed'].includes(a.status))return;E.answer(a,b.questions[indexFor(a,b)].id,Number(btn.dataset.answer),Date.now());save();render();return;}
 if(btn.dataset.confidence){if(!b||a.status!=='timed'||!['sure','unsure'].includes(btn.dataset.confidence))return;a.confidence[b.questions[indexFor(a,b)].id]=btn.dataset.confidence;a.updatedAt=Date.now();save();render();return;}
 if(btn.dataset.index!==undefined){const index=Number(btn.dataset.index);if(!b||!['timed','untimed'].includes(a.status)||!Number.isInteger(index)||index<0||index>=b.questions.length)return;a.index=index;save();render();return;}
 switch(btn.dataset.do){
  case 'start':{
   if(!selectedPaper||!participantReady())return;
   let cards={};try{cards=JSON.parse(store.getItem('hendrik-imat-bio-v1')||'{}').cards||{};}catch{}
   const count=state.sessions.length;
   const started=E.start(state,selectedPaper,Date.now(),Object.fromEntries(selectedPaper.questions.map(q=>[q.id,!!cards[q.concept]])),{participant:participantChoice,participantName:participantChoice==='guest'?E.normalizeParticipantName(guestName):undefined});
   if(state.sessions.length>count&&started.participant==='learner')fresh=started.id;
   participantChoice=null;guestName='';break;
  }
  case 'clear':if(b)E.answer(a,b.questions[indexFor(a,b)].id,null,Date.now());break;
  case 'prev':if(b)a.index=Math.max(0,indexFor(a,b)-1);break;
  case 'next':if(b)a.index=Math.min(b.questions.length-1,indexFor(a,b)+1);break;
  case 'submit':if(!b||!['timed','untimed'].includes(a.status))return;document.getElementById('confirm-submit').innerHTML='<p>Kas lõpetame selle katse? Vastamata küsimused jäävad tühjaks.</p><button data-do="confirm">Jah, lõpetan</button><button data-do="cancel">Jätkan vastamist</button>';return;
  case 'cancel':render();return;
  case 'confirm':if(!b)return;if(a.status==='timed')E.freeze(a,b,Date.now());else reviewed=E.review(a,b,Date.now());break;
  case 'second':E.second(a,Date.now());break;
  case 'review':if(b)reviewed=E.review(a,b,Date.now());break;
  case 'leave':if(a?.status==='review'){state.activeId=null;participantChoice=null;guestName='';}break;
  default:return;
 }
 if(a)a.updatedAt=Date.now();
 const saved=save();
 if(btn.dataset.do==='start')window.PracticeCue?.start(saved?fresh:null);
 if(reviewed&&saved&&a.participant==='learner'&&(a.completedAt||a.secondResult?.blank<a.secondResult?.total))
  window.PracticeCue?.complete(a.id);
 render();
});
window.StudySync.subscribe(E.KEY,remote=>{try{state=E.restore(remote);render();}catch{}});
setInterval(clock,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)clock();});
if(active()?.status==='review'&&selectedPaper&&active().paper!==selectedPaper.id){state.activeId=null;save();}
render();
})();
