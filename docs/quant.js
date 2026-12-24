'use strict';
(()=>{
 const E=window.QuantEngine,params=new URLSearchParams(location.search),banks={...window.QuantContent.subjects,chemistry:window.ChemistryContent},subject=Object.hasOwn(banks,params.get('subject'))&&banks[params.get('subject')]?params.get('subject'):'maths',b=banks[subject],store=window.StudySync.storage,main=document.getElementById('quant-coach'),linked=b.topics.some(t=>t.id===params.get('concept'))?params.get('concept'):null,returnToBiology=params.get('from')==='biology',returnToPlan=params.get('from')==='plan';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let s,view=location.hash==='#topics'?'topics':'learn',error='',syncError='';
 try{s=E.restore(store.getItem(b.key),b);}catch(e){main.innerHTML='<h1>Hoiame varasema töö alles.</h1><p>'+esc(e.message)+'</p><a href="./progress.html">Ava varukoopia ja ühenduse olek</a>';return;}
 function save(){try{store.setItem(b.key,JSON.stringify(s));error='';return true;}catch{error='Salvestamine ei õnnestunud. Hoia leht avatuna ja salvesta varukoopia. Varasemat tööd ei kustutata.';return false;}}
 function topics(){return `<h2>Valin teema</h2><p>${b.topics.length} algusteemat, mitte kogu eksamikava. Võid alustada sobivast kohast.</p><ul class="quant-topics">`+b.topics.map(t=>{const n=s.sessions.filter(a=>a.concept===t.id&&a.completedAt).length;return `<li><button class="backup-secondary" data-action="topic" data-topic="${esc(t.id)}">${esc(t.title)}<small>${esc(t.english)} · ${n} lõpetatud plokki</small></button></li>`;}).join('')+'</ul>';}
 const button=(action,label,style='secondary')=>`<button type="button" class="backup-${style}" data-action="${action}">${label}</button>`;
 // The immutable session ID freezes presentation across reloads and devices.
 // Persist only canonical indices. Older drafts keep their original order.
 function displayOptions(q,a,check){
  const options=q.options.map((o,i)=>({o,i}));
  if(!a.id.startsWith('quant-v3-'))return options;
  let seed=check?137:37;
  for(const ch of a.id)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
  for(let i=options.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=seed%(i+1);
   [options[i],options[j]]=[options[j],options[i]];
  }
  return options;
 }
 function verdict(t,i,choice,correct,check=false){
  const q=t.questions[i],why=correct?'':window.QuantFeedback?.why(t,i,choice);
  const skipped=choice==null;
  const title=skipped?'Vastus jäi lahtiseks.':check?
   (correct?'Kontrollvastus oli õige.':'Kontrollvastus jäi seekord valeks, kuid saad ikkagi edasi minna.') :
   (correct?'Esimene vastus oli õige.':'Esimene vastus oli vale.');
  const mine=correct||skipped?'':'<div><dt>Sinu valik</dt><dd>'+esc(q.options[choice])+'</dd></div>';
  return `<section class="quant-verdict"><strong>${title}</strong><dl>${mine}<div><dt>${correct?'Sinu vastus':'Õige vastus'}</dt><dd>${esc(q.options[q.answer])}</dd></div></dl>${why?'<p class="quant-why">'+esc(why)+'</p>':''}</section>`;
 }
 function lesson(t,a){const teaching=E.lesson(b,a);return (a.answeredAt?verdict(t,a.questionIndex,a.selected,a.correct):'<p>Selgituse vaatamine on abi. Järgmine vastus ei lähe iseseisva meenutusena kirja.</p>')+`<h2>${esc(teaching.title||t.title)}</h2>${[...new Set(teaching.explanation)].filter(p=>!a.answeredAt||p!==t.questions[a.questionIndex].explanation).map(p=>'<p>'+esc(p)+'</p>').join('')}${a.answeredAt?`<p class="quant-feedback">${esc(t.questions[a.questionIndex].explanation)}</p>${window.QuestionFocus?.render(subject,t.questions[a.questionIndex])||''}`:''}<section class="quant-worked"><h3>Üks näide</h3><p>${esc(teaching.worked.prompt)}</p><ol>${teaching.worked.steps.map(p=>'<li>'+esc(p)+'</li>').join('')}</ol><p><strong>${esc(teaching.worked.answer)}</strong></p></section><details class="quant-links"><summary>Soovin lisaks lugeda</summary><ul>${t.sources.map(x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>${x.note?`<p class="backup-muted">${esc(x.note)}</p>`:""}</li>`).join('')}</ul><p class="backup-muted">Välised allikad vajavad internetti; Opiq võib vajada sinu tellimust. Õpitasku selgitused ja küsimused on meie koostatud. Opiqu tulemused ei sünkrooni siia.</p></details>`+(window.VideoLinks?.slot(window.VIDEO_CONTENT,subject,t.id,a)||'')+button('check',a.answeredAt?'Proovin teist ülesannet':'Lähen küsimuse juurde','primary');}
 function alternative(t,a){
  if(a.checkCorrect!==false)return '';
  const i=a.checkIndex, prompt=window.QuantFeedback?.bridge(t,i);
  if(!prompt)return '';
  const again=a.correct===false&&a.selected!=null&&a.checkSelected!=null&&a.answeredAt&&t.questions[a.questionIndex]?.skill===t.questions[i].skill;
  const explanation=window.QuantFeedback?.solution?.(t,i);
  const reveal=explanation?'<details><summary>Vaata mõttekäiku</summary><p>'+esc(explanation)+'</p></details>':'';
  const link=['mass_to_moles','coefficient_ratio','mass_ratio_transfer'].includes(t.questions[i].skill)?'<a href="./science.html?unit=moles">Ainehulk ja massisuhted sammhaaval</a>':
   t.questions[i].skill==='substitution_speed'?'<a href="./science.html?unit=motion">Kiirus liikumisgraafikul</a>':'';
  return `<details class="quant-alternative"${again?' open':''}><summary>Proovi teistmoodi</summary><p>${esc(prompt)}</p>${reveal}${link}</details>`;
 }
 function checkIdea(t,a){const q=t.questions[a.checkIndex],r=Object.values(t.followups||{}).find(r=>r.skill===q.skill);return r?.explanation?.[0]&&r.explanation[0]!==q.explanation?'<p>'+esc(r.explanation[0])+'</p>':'';}
 function options(q,a,check){return `<form id="quant-answer"><fieldset class="quant-options"><legend>${check?'Kontroll pärast selgitust':'Vali vastus'}</legend>${displayOptions(q,a,check).map(({o,i})=>`<label class="quant-option"><input type="radio" name="choice" value="${i}" ${(check?a.checkSelected:a.selected)===i?'checked':''}><span>${esc(o)}</span></label>`).join('')}</fieldset>${check?'':`<fieldset class="quant-options"><legend>Kui kindel oled?</legend>${[['sure','Üsna kindel'],['unsure','Pole veel kindel']].map(([v,l])=>`<label><input type="radio" name="confidence" value="${v}" ${a.confidence===v?'checked':''}> ${l}</label> `).join('')}</fieldset>`}<div class="quant-actions"><button type="submit" class="backup-primary">Kontrollin</button>${check?'':button('unknown','Ma ei tea veel')}</div></form>`;}
 function draw(){
  const a=E.active(s),t=a&&E.topic(b,a),next=returnToPlan&&a?.stage==='done'?(window.MedicalNext?.choose(store,b.key,s)||{href:'./index.html',label:'Järgmine soovitus'}):null;let body='';
  if(view==='topics')body=topics();else if(!a)body='<h2>Tänane väike samm on tehtud.</h2><p>Uusi esimese vastuse küsimusi praegu ei jäänud. Hilisem kordus aitab näha, mis päriselt meelde jäi. Soovi korral vali harjutamiseks teema.</p>'+topics();
  else if(a.stage==='lesson')body=lesson(t,a);
  else if(a.stage==='done')body=`${verdict(t,a.checkIndex,a.checkSelected,a.checkCorrect,true)}<h2>Plokk tehtud.</h2>${alternative(t,a)}${checkIdea(t,a)}<p>${esc(t.questions[a.checkIndex].explanation)}</p>${window.QuestionFocus?.render(subject,t.questions[a.checkIndex])||''}<p class="backup-muted">Selgituse järel tehtud kontroll on harjutamine. Hilisem iseseisev vastus näitab paremini, mis meelde jäi.</p>${window.VideoLinks?.slot(window.VIDEO_CONTENT,subject,t.id,a,'check')||''}<div class="quant-actions">${returnToPlan?'<a class="backup-primary" href="'+esc(next.href)+'">'+esc(next.label)+'</a>':''}${button('more','Veel üks · teine teema',returnToPlan?'secondary':'primary')}${button('topics','Valin ise')}<a class="backup-secondary" href="./index.html">Tänaseks piisab</a></div>${window.StudyEncouragement?.render({key:subject+':'+a.id,module:subject,state:s,session:a,bank:b,lang:'et'})||''}`;
  else {const check=a.stage==='check',q=t.questions[check?a.checkIndex:a.questionIndex];body=`<div class="quant-topline"><span>${esc(t.title)}</span>${button('help',check?'Vaatan selgitust uuesti':'Õpin enne vastamist')}</div>${(check?a.checkRepeatedQuestion:a.repeatedQuestion)===true?'<p class="backup-muted">Seda küsimust oled juba vastanud. See on kordusharjutus.</p>':''}<h2 class="quant-question">${esc(q.prompt)}</h2>${options(q,a,check)}<p class="backup-muted">${esc(t.english)} · Võid kasutada paberit.</p>`;}
  main.innerHTML=`<div class="quant-bar"><h1>${esc(b.title)}</h1><details><summary>Teemad ja ained</summary><nav class="quant-actions" aria-label="Aine valikud">${button('topics','Teemad')}${button('resume','Jätkan pooleli')}<a class="backup-secondary" href="./videos.html?subject=${subject}">Valikulised videod</a>${Object.entries(banks).filter(([id,bank])=>id!==subject&&bank).map(([id,bank])=>`<a class="backup-secondary" href="./quant.html?subject=${id}">${esc(bank.title)}</a>`).join('')}${returnToBiology?'<a class="backup-secondary" href="./imat.html#learn">Tagasi bioloogia juurde</a>':''}</nav></details></div><p class="quant-error" role="alert">${esc([error,syncError].filter(Boolean).join(' '))}</p><section class="backup-card">${body}</section>`;
 }
 function render(){
  draw();main.focus({preventScroll:true});
  main.scrollIntoView?.({block:'start',behavior:'instant'});
 }
 const requestedNext=returnToPlan&&params.get('next')==='1';
 if(view==='learn'&&(linked||requestedNext||!E.active(s))){const opened=linked&&params.get('skill')?E.startSkill(s,b,Date.now(),linked,params.get('skill')):E.start(s,b,Date.now(),linked);if(requestedNext&&!opened)s.activeId=null;const saved=save();if(saved&&(linked||requestedNext))window.history?.replaceState(null,'','./quant.html?subject='+subject+(returnToBiology?'&from=biology':returnToPlan?'&from=plan':'')+(view==='topics'?'#topics':''));}draw();
 main.addEventListener('change',e=>{const a=E.active(s);if(!a)return;if(e.target.name==='choice')a[a.stage==='check'?'checkSelected':'selected']=Number(e.target.value);if(e.target.name==='confidence')a.confidence=e.target.value;save();});
 main.addEventListener('submit',e=>{e.preventDefault();const a=E.active(s);if(!a)return;const ok=a.stage==='check'?E.check(s,b):a.selected!==null&&E.submit(s,b);if(!ok){error=a.stage==='check'?'Vali kõigepealt vastus.':'Vali vastus ja kindlus või vajuta „Ma ei tea veel”.';render();return;}const saved=save();if(saved&&a.stage==='done')window.StudyEncouragement?.completed(subject+':'+a.id);render();});
 main.addEventListener('click',e=>{const x=e.target.closest('[data-action]');if(!x)return;const a=E.active(s);switch(x.dataset.action){case'topics':view='topics';break;case'resume':view='learn';if(!a||a.stage==='done')E.start(s,b);break;case'topic':view='learn';E.start(s,b,Date.now(),x.dataset.topic);break;case'help':E.help(s);break;case'check':E.beginCheck(s);break;case'unknown':if(a?.stage!=='question')return;a.selected=null;a.confidence=null;E.submit(s,b);break;case'more':E.more(s,b);break;default:return;}save();render();});
 window.StudySync.subscribe(b.key,data=>{
  const displayedId=E.active(s)?.id;
  try{
   const next=E.restore(data,b);
   if(displayedId&&!next.sessions.some(a=>a.id===displayedId))throw Error('Displayed attempt missing');
   // Sync may choose another device's active task. Keep this page on its own
   // attempt, while accepting the merged answers, help history and saved stage.
   if(displayedId)next.activeId=displayedId;
   s=next;syncError='';
  }catch{syncError='Ühendatud õpiajalugu vajab kontrollimist. Praegune töö jääb avatuks; vaata „Minu töö ja varukoopia”.';}
  draw();
 });
})();
