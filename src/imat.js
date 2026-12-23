'use strict';
(()=>{
 const B=window.IMAT_CONTENT,E=window.ImatEngine,main=document.getElementById('coach');
 const demo=new URLSearchParams(location.search).has('demo'),key=demo?E.KEY+'-demo':E.KEY;
 if(window.innerWidth<=600){
   const nav=document.querySelector?.('.imat-header nav');
   if(nav?.parentNode){
     const menu=document.createElement('details'),label=document.createElement('summary');
     menu.className='imat-menu';label.textContent='Valikud';
     nav.parentNode.insertBefore(menu,nav);menu.append(label,nav);
     nav.addEventListener('click',()=>{menu.open=false;});
   }
 }
 let openFamilyFor=null;
 // Visual support is ephemeral: no answer, score or new completion is saved.
 let groupUi={key:'',view:'all',answer:null};
 const groupRelevant=(c,a)=>!!window.ImatGroupModel?.isRelevant(c,a);
 function groupDiagram(a){const key=a.id+':'+a.stage;if(groupUi.key!==key)groupUi={key,view:'all',answer:null};return window.ImatGroupModel.render(groupUi.view,groupUi.answer);}
 function groupVisible(c,a){return groupRelevant(c,a)&&(a.englishHelp||openFamilyFor===a.id||(a.stage==='feedback'&&!a.correct)||(a.stage==='retry'&&a.retrySubmitted)||(a.stage==='done'&&a.retryAnswers.at(-1)!==E.retryQuestion(B,a).answer));}
 let state=E.fresh(),blocked=false,storageFailed=false,raw='',pendingImport=null,importMessage='';
 try{raw=(window.StudySync?.storage||localStorage).getItem(key)||'';if(raw)state=E.restore(JSON.parse(raw),B);}catch{blocked=!!raw;storageFailed=true;}
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const highlight=x=>esc(x).replace(/(^|[^\p{L}])(MOST LIKELY|LEAST LIKELY|NOT|EXCEPT|INCORRECT|LEAST|SONS|CHILD|EI|MITTE|VALE|VÄLJA ARVATUD|KÕIGE VÄHEM|KÕIGE TÕENÄOLISEM|POEGADEST|LAPS)(?=$|[^\p{L}])/giu,'$1<mark>$2</mark>');
 const button=(label,action,cls='secondary',extra='')=>`<button class="${cls}" data-coach="${action}" ${extra}>${esc(label)}</button>`;
 // A visual aid for one round of mitosis. Match the displayed item and text,
 // not its shuffled letter, the topic card or an inferred historical index.
 const counts={
   'division-focused-0':{n:8,practice:[28,7,14],why:{
     '4':'Four is half the starting count. Normal mitosis preserves that count in each daughter nucleus.',
     '16':'Sixteen is the total across both nuclei. The question asks about one.',
     '2':'There are two nuclei. Count the chromosomes inside either one.',
     '32':'Thirty-two is four times the starting count. The cell copies its DNA once and shares the copies equally.'
   }},
   'division-focused-2':{n:6,practice:[18,36,9],why:{
     'Each nucleus has 3 chromosomes':'Three is half the starting count. The cell copied its DNA before dividing.',
     'Each nucleus has 12 chromosomes':'Twelve is the total across both nuclei. Count just one nucleus.',
     'Only one nucleus receives DNA':'Each nucleus receives one copy of every original chromosome.',
     'The resulting cells are necessarily gametes':'Normal mitosis can produce two body cells. It does not imply gametes.'
   }},
   'division-focused-3':{n:10,practice:[11,22,44],why:{
     '5 | 5':'Five is half the starting count. The cell copies its DNA before it divides.',
     '20 | 20':'Twenty is the total across both nuclei, so it cannot be the count in each.',
     '10 | 0':'That leaves one nucleus empty. Both nuclei receive a complete set.',
     '5 | 10':'Those counts are unequal. Each sister pair sends one copy to each nucleus.'
   }}
 };
 let countUi={key:'',choice:null};
 function countCase(c,a){
   if(c?.id!=='division')return null;
   const first=a.stage==='feedback';
   if(!first&&a.stage!=='done'&&!(a.stage==='retry'&&a.retrySubmitted))return null;
   const index=first?a.questionIndex:a.retryIndex,selected=first?a.selected:a.retryAnswers.at(-1);
   if(!Number.isInteger(index)||!Number.isInteger(selected))return null;
   const q=c.questions[index],item=counts[q?.id],choice=q?.options[selected]?.en;
   if(!item||selected===q.answer||!Object.hasOwn(item.why,choice))return null;
   return {...item,choice,key:a.id+':'+a.stage+':'+index+':'+a.retryAnswers.length};
 }
 function countModel(item){
   const {n,choice,key,practice,why}=item;
   if(countUi.key!==key)countUi={key,choice:null};
   const start=Math.max(...practice)/2,pick=countUi.choice;
   const response=pick===null?'':pick===start?`Yes. There are ${start} in each nucleus, ${2*start} altogether.`:
     pick===start/2?`${pick} is half of ${start}. Replication provides a complete copy for each nucleus. Try again.`:
     `${pick} counts both nuclei together. How many are in just one?`;
   const nucleus=x=>`<ellipse cx="${x}" cy="46" rx="68" ry="43"/>`+
     Array.from({length:n},(_,i)=>{
       const col=i%(n/2),top=i<n/2;
       return `<path class="imat-chromosome" d="M${x+(col-(n/2-1)/2)*21-3} ${top?21:53}l6 18"/>`;
     }).join('');
   return `<section class="imat-count-model" lang="en">
     <h2>Count one daughter nucleus</h2>
     <p>${esc(why[choice])}</p>
     <p>After DNA replication, sister chromatids separate during mitosis. Each nucleus gets one copy of every original chromosome.</p>
     <figure><svg viewBox="0 0 300 92" role="img" aria-label="Two daughter nuclei. Each contains ${n} chromosomes, one per line.">${nucleus(74)}${nucleus(226)}</svg>
     <figcaption><strong>${n} in each daughter nucleus</strong> · ${n+n} in total</figcaption></figure>
     <div class="imat-count-try"><h3>Try another cell · optional, unscored</h3>
     <p>A body cell has ${start} chromosomes before DNA replication. After normal mitosis, how many are in each new nucleus?</p>
     <div class="imat-count-choices">${practice.map(n=>button(n,'count-practice','secondary',`data-value="${n}" aria-pressed="${pick===n}"`)).join('')}</div>
     <p role="status">${response}</p></div>
   </section>`;
 }
 const revisit=demo ? null : window.TeachbackPractice?.prepare({
   concepts:B.concepts, current:()=>E.active(state), url:new URL(window.location.href),
   replaceUrl:path=>window.history.replaceState(null,'',path),
   open:(id,continued)=>{
     const old=E.active(state);
     if(continued&&old?.stage==='done')old.moreChosen=true;
     E.stop(state);
     E.start(state,B,Date.now(),id,true);
   }
 });
 let guided=null;
 if(!demo&&!blocked){try{guided=window.GuidedSession?.prepare({url:new URL(window.location.href),storage:localStorage,engine:E,bank:B,state:()=>state,onExposure:()=>save()})||null;}catch{guided=null;}}
 function leaveGuided(){if(!guided?.enabled)return;guided.leave();const url=new URL(window.location.href);url.searchParams.delete('guided');window.history.replaceState(null,'',url.pathname+url.search+url.hash);}
 function canContinueAfterCheck(a){return a?.stage==='retry'&&!a.targetedPractice&&a.retrySubmitted&&!a.completedAt&&a.retryAnswers.at(-1)!==E.retryQuestion(B,a).answer;}
 function save(){if(blocked)return false;try{(window.StudySync?.storage||localStorage).setItem(key,JSON.stringify(state));storageFailed=false;return true;}catch{storageFailed=true;return false;}}
 function navigate(hash){if(location.hash===hash)draw(true);else location.hash=hash;}
 const concept=()=>B.concepts.find(c=>c.id===E.active(state)?.concept);
 const question=(c,a)=>E.question(B,a);
 function terms(c){return `<details data-learning-help="true"><summary>Key terms · inglise keeles</summary><p lang="en">${c.terms.map(([en])=>esc(en)).join(' · ')}</p></details>`;}
 function source(c){return `<details class="imat-sources"><summary>Allikas ja harjutuse päritolu</summary><p>Meie koostatud ingliskeelne harjutus ingliskeelse õppematerjali põhjal, mitte varasema eksami küsimus. Küsimuse tõlkeversiooni siin ei kasutata. Raskus ei ole ametlikult kalibreeritud.</p><a href="${esc(c.source)}" target="_blank" rel="noopener">OpenStax: selle mõiste alus</a>${c.sourceExtra?`<p><a href="${esc(c.sourceExtra)}" target="_blank" rel="noopener">OpenStax: lisaselgitus</a></p>`:''}</details>`;}
 function breadcrumb(c){const area=B.areas.find(x=>x.id===c.area);return `<div class="imat-breadcrumb"><a href="./basics.html">← Eesti keeles aluste juurde</a><span>${String(B.areas.indexOf(area)+1).padStart(2,'0')} · ${esc(area.title)}</span></div>`;}
 function errors(a,retry=false){const value=retry?a.retryErrors.at(-1):a.error;return `<fieldset class="imat-errors"><legend>Mis vastamist takistas? Võid märkida ühe.</legend><div class="imat-twin">${E.ERRORS.map((label,i)=>button(label,retry?'retry-error':'error','',`data-value="${i}" aria-pressed="${value===label}"`)).join('')}</div><p class="imat-note">„Lugesin valesti” märgib küsimuse lugemisviga. See ei ütle, kui hästi sa teemat üldiselt oskad.</p></fieldset>`;}
 function lesson(c,a){return `${breadcrumb(c)}<span class="small-label">Üks mõte · ${a.scaffold?'väiksemate sammudega':'umbes 2 minutit'}</span><h1 tabindex="-1" lang="en">${esc(c.title)}</h1>${c.hook.text?`<div class="imat-hook" lang="en"><p>${esc(c.hook.text)}</p></div>`:""}${c.hook.limit?`<details><summary>Kus võrdlus lõpeb</summary><p>${esc(c.hook.limit)}</p></details>`:''}<section class="coach-card"><h2 lang="en">One idea to understand</h2><p class="imat-canonical" lang="en">${esc(c.canonical)}</p>${a.scaffold?`<div class="imat-scaffold"><p>${esc(c.scaffold)}</p></div>`:''}${terms(c)}${c.bridge?`<details><summary>Seos teiste ainetega</summary><p>${esc(c.bridge)}</p></details>`:""}</section>${button('Proovin vastata','begin','primary imat-submit')}<p class="imat-note">Üks põhiküsimus ja lühike meenutus. Kell ei jookse; saad igal ajal peatuda.</p>${source(c)}`;}
 function choiceOffset(){return [...(E.active(state)?.id||'')].reduce((n,c)=>(n+c.charCodeAt(0))%5,0);}
 function choices(q,selected,action,disabled){return `<div class="imat-options" aria-label="Viis vastusevarianti">${q.options.map((o,i)=>({o,i})).sort((a,b)=>((a.i+choiceOffset())%5)-((b.i+choiceOffset())%5)).map(({o,i},display)=>`<button class="imat-option" data-coach="${action}" data-value="${i}" aria-pressed="${selected===i}" ${disabled?'disabled':''}><span class="letter" aria-hidden="true">${String.fromCharCode(65+display)}</span><span lang="en">${esc(o.en)}</span></button>`).join('')}</div>`;}
 function para(q,checked,retry){return `<div class="imat-paraphrase"><p>Mida pead leidma? Soovi korral kinnita endale küsimuse eesmärk.</p>${button(q.task,retry?'retry-paraphrase':'paraphrase','',`aria-pressed="${checked}" lang="en"`)}${checked?'<p class="imat-note">Küsimuse eesmärk on kontrollitud.</p>':''}</div>`;}
 function teachingRoute(c,a){
   const route=E.matchedRoute?.(c,a.questionIndex);
   // Older attempts retain their original check. Do not explain a different
   // check as if it now measured the newly matched skill.
   return route&&(!['retry','done'].includes(a.stage)||a.retryIndex===route.supportIndex)?route:null;
 }
 function teaching(c,a){
   const route=teachingRoute(c,a);
   if(route?.matchedHelp)return {...c,canonical:route.matchedHelp.canonical,scaffold:route.matchedHelp.scaffold};
   if(c.id!=='xlinked'||!route)return c;
   return {...c,canonical:'Choose the group before calculating. If the question says “among sons”, every outcome you count is already a son: do not multiply by the chance of being male again. Each son receives Y from his father and one X from his mother. Count which of the mother’s possible X chromosomes carry the recessive allele.',scaffold:'A carrier mother has one X with the variant and one without it. Among her sons, one of the two equally likely maternal X choices carries the variant: 1/2. An affected mother with the variant on both X chromosomes passes it to every son: 1. Asking for an affected son among ALL children is a different question.'};
 }
 function help(c,q,a){const groups=groupRelevant(c,a);c=teaching(c,a);return `${button(a.englishHelp?'Peida lühiselgitus':a.stage==='question'?'Õpin enne vastamist · lühiselgitus':'Vajan lühiselgitust','help','quiet')} ${a.englishHelp?(groups?groupDiagram(a):`<div class="coach-card" lang="en"><h2>One idea to understand</h2><p>${esc(c.canonical)}</p><p>${esc(c.scaffold)}</p></div>`):''}`;}
 function reasoning(c,a){
   const route=teachingRoute(c,a),matched=c.id==='xlinked'&&!!route,example=route?.matchedHelp?.example;
   const groups=groupRelevant(c,a);
   const showExample=c.id==='xlinked'&&(!a.familyPedigree||groups)&&!a.englishHelp;
   const opened=openFamilyFor===a.id;
   const family=example?button(opened?'Peida näide':'Mõtlen ühe näite läbi','matched-example','quiet',`aria-expanded="${opened}"`):showExample?button(opened?'Peida näide':groups?'Vaata, keda loendame':'Mõtlen läbi ühe pere näite','family-example','quiet',`aria-expanded="${opened}"`):'';
   const skillWorked=example&&opened?`<aside class="imat-scaffold" lang="en"><p><strong>${esc(example.title)}</strong> ${esc(example.prompt)}</p><details><summary>See the reasoning</summary><p>${esc(example.reasoning)}</p></details></aside>`:'';
   const matchedWorked=matched?`<aside class="imat-scaffold" lang="en"><p><strong>First choose the group.</strong> A carrier mother XᴿXʳ and an unaffected father XᴿY have a son. Draw only the two possible sons: XᴿY and XʳY. Which maternal X appears in each?</p><details><summary>See the reasoning</summary><p>Both boxes already represent sons. One of the two equally likely boxes expresses the fully penetrant recessive trait, so the proportion among sons is 1/2. Multiplying by another 1/2 would instead answer the question about an affected son among all children. Always check the mother’s genotype as well as the specified group.</p></details></aside>`:'';
   const worked=showExample&&opened?(groups?groupDiagram(a):matchedWorked)||`<aside class="imat-scaffold" lang="en"><p><strong>Trace one chromosome.</strong> In a fictional family, a father has a variant on his X chromosome. He has a son and a daughter. Which child could receive that X directly from him? Why?</p><details><summary>See the reasoning</summary><p>In this XX/XY model, the father passes his Y to his son and his X to his daughter. So his daughter receives his X-linked variant. Whether she shows a recessive trait also depends on the allele on her other X.</p></details></aside>`:'';
   return `<div class="imat-reasoning">${family}${skillWorked||worked}<details><summary>Lisan oma mõtte</summary><study-thought lang="en-GB" data-session="${esc((demo?'demo:':'')+a.id)}" data-topic="${esc(c.title)}"></study-thought></details></div>`;
 }
 function prompts(c,a,q,retry){
   return `<div class="imat-hints">${reasoning(c,a)}${terms(c)}<details><summary>Kontrollin küsimuse mõtet</summary>${para(q,retry?a.retryParaphrased:a.paraphrased,retry)}</details></div>`;
 }
 function task(c,a){
   const q=question(c,a);
   return `${breadcrumb(c)}<div class="imat-topline"><span class="small-label">IMAT · ${a.level==='application'?'rakendus':'alused'}</span>${help(c,q,a)}</div><h1 class="imat-question" lang="en" tabindex="-1">${highlight(q.prompt)}</h1>${a.scaffold?`<div class="imat-scaffold"><p>${esc(teaching(c,a).scaffold)}</p></div>`:''}
   ${choices(q,a.selected,'select',false)}
   <fieldset class="imat-confidence"><legend>Kui kindel oled oma vastuses?</legend><div class="imat-twin">${button('Olen kindel','confidence','',`data-value="sure" aria-pressed="${a.confidence==='sure'}"`)}${button('Pole veel kindel','confidence','',`data-value="unsure" aria-pressed="${a.confidence==='unsure'}"`)}</div></fieldset>
   ${button('Kontrolli vastust','submit','primary imat-submit',a.selected===null||!a.confidence?'disabled':'')}
   <p class="imat-note">${a.selected===null?'Vali üks vastus. Kui teema on uus, ava lühiselgitus, sa ei pea pakkuma.':!a.confidence?'Märgi, kui kindel oled.':'Vastus ja kindlus on valitud.'}</p>
   ${prompts(c,a,q,false)}${a.review&&!a.assisted?button('Vajan mõiste seletust','explain','quiet'):''}${a.review&&a.assisted&&!a.englishHelp?`<div class="imat-scaffold"><p>${esc(teaching(c,a).canonical)}</p></div>`:''}`;
 }
 function due(a){const c=state.cards[a.concept];if(a.targetedPractice)return 'Sama sihtteema automaatne kordus tuleb kõige varem järgmisel päeval; vahele pakume muud bioloogiat. Võid jätkata või lõpetada.';const left=c.due-Date.now();if(left<=0)return 'See mõiste on järgmiseks korduseks valmis.';if(left<E.HOUR)return 'See mõiste tuleb peagi tagasi, umbes 10 minuti pärast. Praegu võid lõpetada.';if(left<E.DAY*.8)return 'See mõiste tuleb varem tagasi, umbes 4 tunni pärast.';return `Järgmine kordus: ${new Date(c.due).toLocaleDateString('et-EE',{day:'numeric',month:'long'})}.`;}
 // Small unscored applications where the indexed check is a near-repeat or
 // a prerequisite. They are read on this screen only, never added to history.
 const thinkAgain={
   biomolecules:['A straight chain of four amino acids is cut into four separate amino acids. How many peptide bonds break?', 'Three. A straight chain has one link between each adjacent pair.'],
   enzyme:['Two identical reactions run at the same temperature. Only one has an enzyme. Which needs less energy to reach the transition state?', 'The catalysed reaction follows a pathway with lower activation energy.'],
   krebs:['A cell fraction contains the fluid inside the inner mitochondrial membrane. Could this fraction contain most enzymes of the citric acid cycle?', 'Yes. This fluid is the matrix, where most of those enzymes work.'],
   photosynthesis:['Only the oxygen atoms in water are labelled. Will newly released oxygen gas carry the label?', 'Yes. During photosynthesis, splitting water releases oxygen gas.'],
   'dna-rna':['A DNA template reads 3′-AAG-5′. What is the corresponding RNA sequence?', '5′-UUC-3′. Each template A pairs with U in the RNA.'],
   translation:['A molecule carries an amino acid but its anticodon can no longer bind the matching codon. Which step fails?', 'The tRNA cannot match its amino acid to that mRNA codon at the ribosome.'],
   neuromuscular:['An enzyme breaks down the messenger released by the motor neuron. Which signal does that end?', 'The acetylcholine signal at the junction between the motor neuron and the muscle fibre.'],
   circulation:['Blood has just crossed the pulmonary valve. Which chamber did it leave and where is it going?', 'It left the right ventricle on its way to the lungs.'],
   'glucose-control':['After a meal, a signal tells the liver to store glucose as glycogen. Which hormone rose?', 'Insulin. It promotes storage when glucose is available.'],
   selection:['A few resistant insects survive a first spray and have more offspring. Must the spray have created a new mutation?', 'No. The spray favoured a heritable difference that already existed.'],
   biotech:['A tiny DNA sample contains a target sequence. Two ideal rounds of PCR double it each round. How many copies come from one?', 'Four. Each round amplifies the target, so one becomes two and then four.']
 };
 const focusAgain={
   'division:3':['One cell has 14 chromosomes before it copies its DNA. After one normal mitosis, how many are in each new nucleus?', '14 per nucleus. Copying produces sister chromatids, then each nucleus receives a complete set.'],
   'division:5':['A cell has 18 chromosomes before DNA replication. After normal mitosis, is 36 the count per nucleus or across both?', 'Across both. Each new nucleus has 18.'],
   'nephron-filtration:1':['A marker enters the tubule from nearby blood vessels, after the filtration step. Which process added it?', 'Tubular secretion adds it from blood to tubule. Reabsorption moves in the opposite direction.'],
   'cell-cycle-control:1':['A cell has left G1 and is copying nuclear DNA. Has it already entered mitosis?', 'No. It is in S phase. The copies separate later in mitosis.'],
   'nerve-signals:0':['Sodium channels open on a resting axon. Which way do sodium ions move, and what happens to the voltage inside?', 'Sodium ions enter. The inside becomes less negative during depolarisation.']
 };
 function mini(c,a){
   const item=focusAgain[c.id+':'+a.questionIndex]||(a.questionIndex===0&&a.retryIndex===2&&thinkAgain[c.id]);
   if(!item||a.correct)return '';
   return `<aside class="imat-scaffold" lang="en"><strong>Try a different case · optional, unscored</strong><p>${esc(item[0])}</p><details data-learning-help="true"><summary>Check your thinking</summary><p>${esc(item[1])}</p></details></aside>`;
 }
 function answerPair(q,index){
   const chosen=q.options[index],right=q.options[q.answer];
   const wrong=index!==q.answer;
   const why=wrong&&chosen?.why&&chosen.why!==q.explanation&&chosen.why!==right.why?chosen.why:'';
   return `<dl class="imat-pair">${wrong?`<div><dt>Sinu valik</dt><dd lang="en">${esc(chosen?.en)}</dd></div>`:''}<div><dt>${wrong?'Õige vastus':'Sinu vastus'}</dt><dd lang="en">${esc(right.en)}</dd></div></dl>${why?`<p class="imat-option-why">${esc(why)}</p>`:''}`;
 }
 function result(c,a,q,index){
   const wrong=index!==q.answer, count=countCase(c,a);
   const canonical=wrong&&a.stage==='feedback'?teaching(c,a).canonical:'';
   const explanations=[...new Set([q.explanation,canonical].filter(Boolean))];
   const detail=count?countModel(count):explanations.map(p=>`<p lang="en">${esc(p)}</p>`).join('')+
    (q.clue&&!explanations.includes(q.clue)?`<p class="imat-note" lang="en">${highlight(q.clue)}</p>`:'');
   return `<section class="coach-card ${wrong?'imat-correction':'imat-feedback'}">${answerPair(q,index)}${detail}</section>${window.QuestionFocus?.render('imat',q)||''}`;
 }
 function feedback(c,a){
   const q=question(c,a);
   return `<h1 tabindex="-1">${a.correct?'See vastus on õige.':'See vastus on vale.'}</h1>${result(c,a,q,a.selected)}
   ${!a.correct&&groupRelevant(c,a)?groupDiagram(a):''}${mini(c,a)}
   ${button('Üks lühike meenutus','retry','primary imat-submit')}
   <p class="imat-note">Kontroll pärast selgitust on harjutus. ${esc(due(a))}</p>
   ${c.familyExample?`<details><summary>Soovi korral: tuttavad nimed</summary><p lang="en">${esc(c.familyExample)}</p></details>`:''}
   ${!a.correct?errors(a):''}${!demo?(window.VideoLinks?.slot(window.VIDEO_CONTENT,'biology',c.id,a)||''):''}${source(c)}`;
 }
 function retrieval(c,a){
   const q=E.retryQuestion(B,a);
   if(a.retrySubmitted)return `<h1 tabindex="-1">Kontrollvastus oli vale.</h1>${result(c,a,q,a.retryAnswers.at(-1))}${groupRelevant(c,a)?groupDiagram(a):''}
     ${canContinueAfterCheck(a)?`<p class="imat-note">Võid sama küsimust uuesti proovida, jätkata teisega või peatuda.</p>${B.concepts.some(item=>item.id!==c.id)?button('Jätkan teise bioloogiamõttega','continue-after-check','primary imat-submit'):'<a class="imat-return" href="./index.html">Valin järgmise õppesammu</a>'}`:''}
     ${button('Proovin sama küsimust uuesti','retry-again','secondary imat-submit')}${errors(a,true)}`;
   const first=question(c,a),repeat=a.retryAnswers.length||first.options.every(o=>q.options.some(v=>v.en===o.en));
   return `${breadcrumb(c)}<div class="imat-topline"><span class="small-label">${repeat?'Kordus · tuttavad valikud':'Lühike meenutus'}</span>${help(c,q,a)}</div>
   <h1 class="imat-question" lang="en" tabindex="-1">${highlight(q.prompt)}</h1>
   ${a.scaffold&&!a.englishHelp?`<div class="imat-scaffold"><p>${esc(teaching(c,a).scaffold)}</p><p>${esc(teaching(c,a).canonical)}</p></div>`:''}
   ${choices(q,a.retrySelected,'retry-select',false)}${button('Kontrolli meenutust','retry-submit','primary imat-submit',a.retrySelected===null?'disabled':'')}
   ${prompts(c,a,q,true)}<p class="imat-note">See harjutus ei lähe iseseisva meenutamisena kirja.</p>`;
 }
 function medicalNext(){
   if(demo||guided?.enabled)return '';
   try{
     const next=window.MedicalNext?.choose(window.StudySync?.storage||localStorage,E.KEY,state,'et');
     if(!next)return '';
     return `<section class="coach-card imat-medical-next"><h2>Soovitus järgmiseks sammuks</h2><a class="primary" href="${esc(next.href)}">${esc(next.label)}</a><p class="imat-note">Võid ka bioloogiat jätkata, valida teise aine või praegu lõpetada.</p></section>`;
   }catch{return '';}
 }
 function done(c,a,invite=''){
   const r=E.retryQuestion(B,a),index=a.retryAnswers.at(-1),checkRight=index===r.answer;
   return `<h1 tabindex="-1">${checkRight?'Meenutus oli õige.':'Kontrollvastus oli vale.'}</h1>${result(c,a,r,index)}
   <p class="imat-note">${a.retryAnswers.length>1?'Proovisid uuesti pärast lisaselgitust. ':''}${esc(due(a))}</p>${!checkRight&&groupRelevant(c,a)?groupDiagram(a):''}${!demo?(window.VideoLinks?.slot(window.VIDEO_CONTENT,'biology',c.id,a,'check')||''):''}${invite}${medicalNext()}${guided?.enabled?guided.controls():`<div class="imat-finish"><div class="imat-twin">${button('Jätkan õppimist','more','primary')}${button('Lõpetan praegu','stop','secondary')}</div><p class="imat-note">Mõlemad valikud sobivad. Järgmine plokk algab ainult sinu valikul.</p></div>`}${!demo?(window.StudyEncouragement?.render({key:'biology:'+a.id,module:'biology',state,session:a,bank:B,lang:'et'})||''):''}<a class="imat-return" href="#progress">Vaata oma samme</a>`;}
 function progress(){const p=E.progress(state,B);return `<a class="imat-return" href="#learn">← Tagasi õppima</a><h1 tabindex="-1">Sinu väikesed sammud.</h1><p>Arvud kirjeldavad sinu kontoga tehtud harjutamist. Need ei ole eksamiprognoos.</p><div class="imat-tally">${[[p.starts,'alustatud plokki'],[p.completions,'lõpetatud plokki'],[p.more,'„Veel üks” valikut'],[p.reading,'märgitud küsimuse lugemisviga'],[p.remembered,'mõistet meenunud pärast viivitust'],[p.corrected,'kindlat eksiarvamust hiljem parandatud']].map(([n,l])=>`<p><strong>${n}</strong>${l}</p>`).join('')}</div><details><summary>Mida need arvud tähendavad?</summary><p>Viivitusega meenutamine: põhiküsimuse õige vastus vähemalt 24 tundi pärast viimast kokkupuudet, ilma mõiste seletuse, mõisteabi või lisatoeta. See võib olla varem nähtud küsimus ega tõesta ülekannet uude olukorda. Kindel eksiarvamus loetakse parandatuks alles hilisema iseseisva, kindla ja õige vastuse järel. Kohene kordus ei loe kummakski.</p><p>Ajastuse ja toe lävendid on esialgsed tootevalikud, mida kasutuskogemuse põhjal kohandada.</p></details><ol class="imat-map">${p.areas.map((a,i)=>`<li><h2>${i+1}. ${esc(a.title)}</h2><small>${a.encountered}/${a.total} algpaketi mõistega kokku puutunud</small></li>`).join('')}</ol><p class="imat-note">Kokkupuude ei tähenda valdamist. Algpakett ei kata kogu IMAT-i bioloogiat.</p><section class="coach-card"><h2>Jätka teises seadmes</h2><p>Logi telefonis ja arvutis sisse sama kontoga. Edenemine salvestub automaatselt ja järgmises seadmes jätkad samast kohast. Ühenduse katkemisel jääb töö siia ning sünkroonitakse ühenduse taastumisel.</p><details><summary>Lisavõimalus: failina varundamine</summary>${button('Laadi IMAT-i varukoopia alla','export','secondary')}<p><label class="imat-import">Ava IMAT-i varukoopia<input type="file" id="imat-import" accept=".json,application/json"></label></p>${importMessage?`<p role="status">${esc(importMessage)}</p>`:''}${pendingImport?`<p>Failis on ${pendingImport.sessions.length} alustatud plokki. Taastamine asendab sinu konto IMAT-i seisu; praegune seis säilib siin taastamiseelse koopiana. Teiste moodulite andmed ei muutu.</p>${button('Taasta see varukoopia','import-apply','secondary')}${button('Loobu','import-cancel','quiet')}`:''}<details><summary>Taastamiseelne koopia</summary><p>Kui oled siin varem varukoopia taastanud, saad vahetult eelnenud seisu alla laadida.</p>${button('Laadi eelmine seis alla','export-previous','quiet')}</details></details></section>`;}
 function map(){const p=E.progress(state,B);return `<a class="imat-return" href="#learn">← Tagasi õppima</a><h1 tabindex="-1">Rakust tervikuni.</h1><p><a href="./videos.html?subject=biology">Valikulised videoselgitused</a></p><p class="imat-note">Lisatud 6 uut teemat ja 42 küsimust: gaasivahetus, seedimine, neerude töö, närviimpulsid, rakutsükli kontroll ja ATP tootmine.</p><p>${B.concepts.length} algmõistet kaheksas valdkonnas. Õppimise järjekord on meie valitud; sisu on seotud ametliku 2026. aasta IMAT-i bioloogiaprogrammiga.</p><ol class="imat-map">${p.areas.map((area,i)=>`<li><h2>${i+1}. ${esc(area.title)}</h2><p>${esc(area.scope)}</p><small>${area.encountered}/${area.total} algmõistega kokku puutunud</small><p>${B.concepts.filter(c=>c.area===area.id).map(c=>esc(c.title)).join(' · ')}</p>${button('Proovi selle valdkonna algmõtet','area','secondary',`data-value="${area.id}"`)}</li>`).join('')}</ol><section class="coach-card"><h2>See on algpakett</h2><p>${B.concepts.reduce((n,c)=>n+c.questions.length,0)} küsimust: esimesed katsed, lühikesed abiküsimused ja uued rakendused. Kõik on „IMAT-vormis harjutus”; ükski pole esitatud tegeliku aasta eksamiküsimusena. See ei tõenda terviklikku IMAT-valmisolekut.</p><details><summary>Mis on veel katmata?</summary><ul class="imat-sources">${B.gaps.map(g=>`<li>${esc(g)}</li>`).join('')}</ul></details><p><a href="${B.sources.syllabus}" target="_blank" rel="noopener">MUR: DM 1005/2026</a> · <a href="${B.sources.annex}" target="_blank" rel="noopener">Ametlik programm, lisa A</a></p><p><a href="${B.sources.pastPaper}" target="_blank" rel="noopener">Ametlik IMAT 2026 küsimustik</a> · avaldatud failis on õiged vastused variandis A. Hoia see hilisemaks iseseisvaks prooviks.</p><p class="imat-note">2026. aasta programm on praegune sisualus, mitte lubadus 2027. aasta nõuete kohta.</p></section>`;}
 function focusTask(){
   const heading=main.querySelector('h1'),anchor=main.querySelector('.imat-topline')||heading;
   if(!heading)return;
   heading.focus({preventScroll:true});
   if(!storageFailed&&!guided?.enabled&&window.innerWidth<=600&&anchor?.scrollIntoView)anchor.scrollIntoView({block:'start',behavior:'instant'});
   else window.scrollTo({top:0,behavior:'instant'});
 }
 function draw(focus=false){guided?.sync();const requestedView=location.hash.slice(1),view=guided?.enabled&&guided.status==='paused'&&!['map','progress'].includes(requestedView)?'paused':requestedView,a=E.active(state),c=concept();let html='';
   const invite=!demo&&!blocked&&a&&(!view||view==='learn')?(window.TeachbackUI?.slot({module:'imat',state,session:a})||''):'';
   if(view==='progress')html=progress();else if(view==='map')html=map();else if(view==='paused')html='<span class="small-label">Paus</span><h1 tabindex="-1">Võid siit hiljem jätkata.</h1><p>Jätka samas brauseris, kui oled valmis. Teises seadmes näed sünkroonitud tööd pärast ühendamist.</p>'+button('Jätkan oma mõtet','resume','primary imat-submit')+'<a class="imat-return" href="./index.html">Avalehele</a>';else if(guided?.enabled&&guided.status==='finished')html=(a?.stage==='done'&&guided.plan.sessionIds.includes(a.id)?done(c,a,invite):'')+guided.finalSummary();else if(view==='finished')html='<span class="small-label">Plokk lõpetatud</span><h1 tabindex="-1">Samm on salvestatud.</h1><p>Võid nüüd lehe sulgeda või kohe edasi õppida.</p>'+medicalNext()+button('Jätkan õppimist','start','primary imat-submit')+'<a class="imat-return" href="./index.html">Tagasi avalehele</a>';else if(a)html=(guided?.enabled?guided.help(c,a):'')+({lesson,question:task,feedback,retry:retrieval,done}[a.stage])(c,a,invite);else if(E.recommend(state,B,Date.now()))html='<h1 tabindex="-1">Üks mõte. Üks küsimus.</h1><p>Võid õppida ühe ploki või soovi korral rohkem.</p>'+button('Tee 2 minutit','start','primary imat-submit');else {const next=Math.min(...Object.values(state.cards).map(c=>c.due));html='<h1 tabindex="-1">Soovid veel harjutada?</h1><p>Praegu ei ole ootel kordusi. Võid siiski kohe harjutada või pausi teha.</p>'+(Number.isFinite(next)?'<p>Järgmine kordus: '+new Date(next).toLocaleString('et-EE',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+'.</p>':'')+button('Jätkan õppimist','start','primary imat-submit')+'<a class="imat-return" href="#map">Vaata õpikaarti</a>';}
   const focused=document.activeElement?.dataset;
   if(!demo&&!blocked&&a&&(!view||view==='learn')){
     if(a.stage!=='done')html=a.stage==='question'?invite+html:html+invite;
     if(revisit?.pending)html='<p class="imat-note">Pärast seda plokki saad harjutada teemat „'+esc(revisit.pending.title)+'”.</p>'+html;
   }
   if(guided?.enabled&&!['progress','map'].includes(view))html=guided.context()+html;
   main.innerHTML=(demo?'<aside class="coach-alert">Testivaade · Õpilaneu tegelik edenemine jääb muutmata.</aside>':'')+(storageFailed?`<aside class="coach-alert" role="alert"><p>${blocked?'IMAT-i salvestust ei saanud lugeda. Vana salvestus jääb alles; praegune katse on ajutine.':'Brauser ei saanud edenemist salvestada. Praegune katse on lehel alles, kuid sulgemisel võib kaduda.'}</p>${blocked?button('Laadi vana IMAT-i salvestus alla','export-raw','secondary'):button('Laadi IMAT-i varukoopia alla','export','secondary')}</aside>`:'')+html+(a&&!['done'].includes(a.stage)&&!(guided?.enabled&&guided.status==='finished')&&!['progress','map','paused','finished'].includes(view)?button('Teen praegu pausi','pause','quiet imat-pause'):'');
   if(!focus&&focused?.coach){const same=[...main.querySelectorAll('[data-coach]')].find(x=>x.dataset.coach===focused.coach&&x.dataset.value===focused.value);same?.focus({preventScroll:true});}
   if(focus)focusTask();
 }
 function download(text,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
 document.addEventListener('click',ev=>{if(handleGuidedClick(ev))return;const el=ev.target.closest('[data-coach]');if(!el||el.disabled)return;const action=el.dataset.coach,v=el.dataset.value,a=E.active(state);let focus=false;
   if(action==='pause'){if(guided?.enabled)guided.pause();save();navigate('#paused');return;}
   else if(action==='resume'){if(guided?.enabled&&!guided.resume()){leaveGuided();}save();navigate('#learn');return;}
   else if(action==='start'){if(guided?.enabled){guided.status==='finished'?guided.restart():guided.next();}else if(!revisit?.resumeOrStart())E.start(state,B,Date.now(),null,true);save();navigate('#learn');return;}
   else if(action==='area'){if(a&&a.stage!=='done'&&!a.closed){navigate('#learn');return;}leaveGuided();E.stop(state);E.start(state,B,Date.now(),E.recommend(state,{concepts:B.concepts.filter(c=>c.area===v)},Date.now())?.id||B.concepts.find(c=>c.area===v)?.id);save();navigate('#learn');return;}
   else if(action==='import-cancel'){pendingImport=null;importMessage='';draw();return;}
   else if(action==='import-apply'){if(!pendingImport)return;try{(window.StudySync?.storage||localStorage).setItem(key+'-before-import',(window.StudySync?.storage||localStorage).getItem(key)||JSON.stringify(state));(window.StudySync?.storage||localStorage).setItem(key,JSON.stringify(pendingImport));state=pendingImport;pendingImport=null;blocked=false;storageFailed=false;importMessage='Varukoopia taastatud. Eelmine seis on selles brauseris alles.';}catch{importMessage='Taastamine ei õnnestunud. Praegune seis jäi alles.';}draw();return;}
   else if(action==='export-previous'){let previous;try{previous=(window.StudySync?.storage||localStorage).getItem(key+'-before-import');}catch{}if(previous)download(previous,'imat-enne-taastamist.json');else{importMessage='Selles brauseris ei ole taastamiseelset koopiat.';draw();}return;}
   else if(action==='export'){download(JSON.stringify(state,null,2),'imat-varukoopia.json');return;}
   else if(action==='export-raw'){download(raw,'imat-varasem-salvestus.json');return;}
   else if(!a)return;
   else if(action==='begin'&&a.stage==='lesson'){a.stage='question';E.expose(state);focus=true;}
   else if(action==='select'&&a.stage==='question'){const n=Number(v);if(Number.isInteger(n)&&n>=0&&n<5)a.selected=n;}
   else if(action==='paraphrase'&&a.stage==='question')a.paraphrased=true;
   else if(action==='confidence'&&a.stage==='question'&&['sure','unsure'].includes(v))a.confidence=v;
   else if(action==='count-practice'){
     const item=countCase(concept(),a);
     if(!item||item.key!==countUi.key||!item.practice.includes(Number(v)))return;
     countUi.choice=Number(v);
     // Only refresh exposure to the explanation. Never submit the example.
     E.expose(state);
   }
   else if(action==='family-example'&&a.concept==='xlinked'&&(!a.familyPedigree||groupRelevant(concept(),a))&&['question','retry'].includes(a.stage)){
     openFamilyFor=openFamilyFor===a.id?null:a.id;
     if(openFamilyFor){a.familyExampleSeen=true;E.expose(state);}
   }
   else if((action==='group-view'||action==='group-transfer')&&groupVisible(concept(),a)){
     groupDiagram(a);
     if(action==='group-view'&&['all','sons'].includes(v))groupUi.view=v;
     else if(action==='group-transfer'&&['blue','all'].includes(v))groupUi.answer=v;
     else return;
     E.expose(state);
   }
   else if(action==='matched-example'&&teachingRoute(concept(),a)?.matchedHelp?.example&&['question','retry'].includes(a.stage)){
     openFamilyFor=openFamilyFor===a.id?null:a.id;
     if(openFamilyFor)E.expose(state);
   }
   else if(action==='help'){a.englishHelp=!a.englishHelp;if(a.englishHelp)E.expose(state);}
   else if(action==='explain'){E.expose(state);}
   else if(action==='submit'){focus=E.submit(state,B);}
   else if(action==='error')E.classify(state,E.ERRORS[Number(v)]);
   else if(action==='retry-error')E.classifyRetry(state,E.ERRORS[Number(v)]);
   else if(action==='retry'){openFamilyFor=null;E.beginRetry(state);focus=true;}
   else if(action==='retry-select'&&a.stage==='retry'&&!a.retrySubmitted){const n=Number(v);if(Number.isInteger(n)&&n>=0&&n<5)a.retrySelected=n;}
   else if(action==='retry-paraphrase'&&a.stage==='retry')a.retryParaphrased=true;
   else if(action==='retry-submit'){focus=E.retry(state,B);}
   else if(action==='retry-again'){E.retryAgain(state);focus=true;}
   else if(action==='continue-after-check'){
     if(!canContinueAfterCheck(a))return;
     const others=B.concepts.filter(c=>c.id!==a.concept),now=Date.now();
     const next=E.recommend(state,{...B,concepts:others},now)||others[0];
     if(!next)return;
     // Leaving this failed check is not a completion or a successful "more"
     // event. Keep its answers, errors, times and review card unchanged.
     leaveGuided();E.stop(state);E.start(state,B,now,next.id,true);
     save();navigate('#learn');return;
   }
   else if(action==='stop'){if(guided?.enabled)guided.finish();else E.stop(state);save();navigate('#finished');return;}
   else if(action==='more'){if(guided?.enabled)guided.next();else if(!revisit?.resumeOrStart(true))E.more(state,B);focus=true;}
    const saved=save();if(saved&&!demo&&action==='retry-submit'&&focus&&a.completedAt)window.StudyEncouragement?.completed('biology:'+a.id);draw(focus);
 });
 function handleGuidedClick(ev){const el=ev.target.closest('[data-guided]');if(!el||el.disabled||!guided?.enabled)return false;const action=el.dataset.guided;
   if(action==='aim-8'||action==='aim-12'){guided.setAim(action==='aim-8'?8:12);draw();return true;}
   if(action==='help'){if(guided.showHelp())save();draw();return true;}
   if(action==='pause'){guided.pause();save();navigate('#paused');return true;}
   if(action==='finish'){guided.finish();save();navigate('#finished');return true;}
   if(action==='next')guided.next();
   else if(action==='restart')guided.restart();
   else if(action==='free'){leaveGuided();if(E.active(state)?.stage==='done')E.more(state,B);else E.start(state,B,Date.now(),null,true);}
   save();navigate('#learn');return true;
 }
 document.addEventListener('change',async ev=>{if(ev.target.id!=='imat-import')return;const file=ev.target.files?.[0];if(!file)return;try{if(file.size>2_000_000)throw Error();pendingImport=E.restore(JSON.parse(await file.text()),B);importMessage='Fail kontrollitud. Taasta ainult siis, kui soovid selle seisu kasutusele võtta.';}catch{pendingImport=null;importMessage='See fail ei ole loetav IMAT-i varukoopia. Praegune edenemine jäi alles.';}draw();});
 window.addEventListener('storage',ev=>{if(ev.key!==key||ev.newValue===null)return;try{state=E.restore(JSON.parse(ev.newValue),B);blocked=false;storageFailed=false;draw();}catch{blocked=true;storageFailed=true;raw=ev.newValue;draw();}});
 document.addEventListener('toggle',ev=>{if(ev.target.open&&ev.target.dataset?.learningHelp==='true'){E.expose(state);save();}},true);
 window.addEventListener('hashchange',()=>draw(true));
 window.StudySync?.subscribe(E.KEY,next=>{try{state=E.restore(next,B);blocked=false;storageFailed=false;draw();}catch{storageFailed=true;draw();}});
 if(!['#map','#progress','#finished','#paused'].includes(location.hash)){if(guided?.enabled)guided.ensure();else if(!revisit?.resumeOrStart())E.start(state,B);save();}draw();
 if(!guided?.enabled&&window.innerWidth<=600&&['','learn'].includes(location.hash.slice(1))&&main.querySelector('.imat-topline'))focusTask();
})();
