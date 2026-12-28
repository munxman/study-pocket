'use strict';
(() => {
 const M=window.SatOfficial,R=window.SatResultModel,main=document.getElementById('sat-official');
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const TEST='https://satsuite.collegeboard.org/practice/practice-tests/bluebook',RESULTS='https://mypractice.collegeboard.org/dashboard',DEVICES='https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices';
 const link=(href,label,primary=false)=>'<a class="'+(primary?'backup-primary':'backup-secondary')+'" href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
 const exits='<nav class="sat-official-links" aria-label="Jätka lühiharjutustega"><a href="./sat.html">Lühike SAT-i ülesanne</a><a href="./ielts.html?guided=1">IELTS</a><a href="./quant.html?subject=chemistry&from=plan">Keemia</a><a href="./imat.html?guided=8">Bioloogia</a><a href="./index.html">Peatun praegu</a></nav>';
 const manual='<a class="sat-jump" href="./practice-log.html?exam=sat&amp;baseline=sat">Sisestan punktid ise</a>';
 const privacy='<p class="backup-muted">Teemavalik jääb sellesse brauserisse. Sinu tulemust ei loeta College Boardist automaatselt. Pildilt loetud ülevaade või sinu teemavalik ei ole kontrollitud testitulemus. Skoori ega vastuseid siia sisestama ei pea.</p>';
 let prefs={},error='',message='',editing=false,selection=['',''];
 let logged=false,reading=false,progress='',importError='',generation=0,controller=null;
 const log=window.PracticeLog,parser=window.ResultReaderModel;
 let draft=null,scoreError='';
 const scopeChanged='Brauseri ühendus muutus. Tulemuse lisamiseks vali pilt uuesti.';
 const storageError='Punkte ei saanud salvestada. Kontrolli vaba ruumi või jätka kohe harjutamist.';
 function guarded(book){
   try{book.guard();return true;}catch{draft=null;scoreError='';importError=scopeChanged;return false;}
 }
 function scores(){
   if(!draft||!guarded(draft.book))return '';
   const field=(id,name)=>'<label>'+name+'<input autocomplete="off" name="'+id+'" type="text" inputmode="numeric" maxlength="3" placeholder="200–800" value="'+esc(draft[id])+'"></label>';
   const full='<button type="submit" class="backup-primary" value="full">Salvestan terve proovi</button>';
   const part='<button type="submit" class="backup-secondary" value="part">Salvestan ühe osa või valiku</button>';
   return '<form id="sat-scores" class="backup-card" aria-labelledby="sat-score-heading">'+
     '<h2 id="sat-score-heading" tabindex="-1">Kontrolli SAT-i punkte</h2>'+
     '<p>Pildilugeja võib eksida. Vaata üle punktid ja proovi kuupäev. Terve proovi jaoks on vaja mõlemat osa.</p>'+
     draft.warnings.map(x=>'<p>'+esc(x)+'</p>').join('')+
     '<div class="score-pair">'+field('rw','Reading and Writing')+field('math','Math')+'</div>'+
     '<label>Proovi kuupäev<input name="date" type="date" value="'+esc(draft.date)+'" max="'+log.day()+'"></label>'+
     '<label><input name="timed" type="checkbox"'+(draft.timed?' checked':'')+'> Tegin ajapiiranguga</label>'+
     (draft.review?'<label><input name="useReview" type="checkbox"'+(draft.useReview?' checked':'')+'> Kasutan siin brauseris pildi põhjal valitud harjutusteemasid</label><p class="backup-muted">'+
       draft.review.topicIds.map(id=>esc(M.TOPICS.find(t=>t.id===id)?.label)).join(' · ')+'</p>':'')+
     '<details><summary>Kas ülesanded olid tuttavad? · soovi korral</summary><label>Varasem kokkupuude<select name="seen">'+
      Object.entries(log.familiarity).map(([v,label])=>'<option value="'+esc(v)+'"'+(draft.seen===v?' selected':'')+'>'+esc(label)+'</option>').join('')+
     '</select></label></details><p class="backup-muted">'+(draft.book.paired?'Kinnitatud punktid sünkroonitakse koos päevikuga.':'Praegu salvestub tulemus ainult sellesse brauserisse.')+'</p>'+
     '<p class="score-error" role="alert">'+esc(scoreError)+'</p>'+full+part+
     '<button type="button" class="backup-secondary" data-action="discard-score">Jätkan punkte salvestamata</button></form>';
 }
 function track(e){
   const el=e.target;
   if(draft&&el.form?.id==='sat-scores'&&['rw','math','date','timed','seen','useReview'].includes(el.name))
     draft[el.name]=el.name==='timed'||el.name==='useReview'?el.checked:el.value;
 }
 function saveScore(e){
   if(!draft||!guarded(draft.book)){draw();return;}
   const scope=e.submitter?.value;
   if(!['full','part'].includes(scope)){scoreError='Vali, kas salvestad terve proovi või ühe osa.';draw();return;}
   for(const el of Array.from(e.target.elements||[]))track({target:el});
   const {book,rw,math,date,seen,timed,review,useReview}=draft;
   let item;
   try{item=log.normalize({exam:'sat',date,scope,timed,seen,gap:'none',focus:'',results:{rw:{score:rw},math:{score:math}}});}
   catch(err){scoreError=err.message;draw();return;}
   try{book.save(item,crypto.randomUUID());}
   catch{if(guarded(book))scoreError=storageError;draw();return;}
   draft=null;scoreError='';importError='';
   // No preference changes while a score is under review. The log write
   // stands even if this optional, browser-only preference cannot be saved.
   if(review&&useReview&&guarded(book)){
     if(save(old=>M.saveScreenshotReview(old,review.domains,Date.now()),'')){editing=false;selected();}
   }
   message=scope==='full'?'Terve SAT-i proovi punktid on päevikus.':'SAT-i osa punktid on päevikus.';
   window.dispatchEvent(new Event('paired-work-changed'));
   draw();main.focus();
 }
 function read(){const raw=window.localStorage.getItem(M.PREF_KEY);if(!raw)return {};const p=JSON.parse(raw);if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid preferences');return p;}
 try{prefs=read();}catch{error='Selle brauseri valikuid ei saanud lugeda. Neid ei kirjutata üle; õppimise ja ametlike proovide lingid töötavad edasi.';}
 function selected(){const r=M.getReview(prefs,Date.now());selection=[r?.topicIds[0]||'',r?.topicIds[1]||''];}
 selected();
 // Re-read before every write. Raw images and OCR text never enter preferences.
 function save(change,success){try{const next=change(read());window.localStorage.setItem(M.PREF_KEY,JSON.stringify(next));prefs=next;error='';message=success;return true;}catch{error='Valikuid ei õnnestunud salvestada. Varasemad valikud jäid alles. Võid kohe jätkata lühiharjutusega või avada ametlikud tulemused.';message='';return false;}}
 function form(){const options=value=>'<option value="">Valin soovi korral teema</option>'+M.TOPICS.map(t=>'<option value="'+esc(t.id)+'"'+(t.id===value?' selected':'')+'>'+esc(t.label)+(t.videoId?'':' · ametlik harjutus')+'</option>').join('');return '<details'+(editing?' open':'')+'><summary>Valin teemad soovi korral ise</summary><form id="sat-official-topics"><h2>Millist üht või kaht teemat tahad harjutada?</h2><p>Pildi lisamisel valib äpp harjutussuuna sinu eest. Võid ka ise valida või selle sammu vahele jätta.</p><label for="sat-topic-one">Esimene teema</label><select id="sat-topic-one" name="topic1">'+options(selection[0])+'</select><label for="sat-topic-two">Teine teema · soovi korral</label><select id="sat-topic-two" name="topic2">'+options(selection[1])+'</select><p><button class="backup-primary" type="submit">Salvestan oma teemad</button></p><p><a href="./sat.html">Jätkan praegu teemavalikuta</a></p></form></details>';}
 function upload(){if(draft)return '';return '<section class="backup-card" aria-labelledby="sat-upload-title"><h2 id="sat-upload-title">Lisa ühe proovi pilt või foto</h2><p>Jäta pildile <strong>Reading and Writing</strong> ja <strong>Math</strong> koos punktidega. Enne päevikusse lisamist saad punkte parandada.</p><p class="sat-upload-hint">Harjutuse valimiseks lisa ka <strong>Knowledge and Skills</strong> teemad koos <strong>Difficulty level</strong> või <strong>Performance</strong> näitudega. Ainult koguskoorist ei piisa.</p><label for="sat-result-image">SAT-i tulemuse pildid · kuni 4</label><input id="sat-result-image" name="satResultImages" type="file" accept="image/png,image/jpeg,image/webp" multiple><p class="backup-muted">Pildid loetakse sinu seadmes. Pildid ja nende tekst jäävad salvestamata. Teemade näidud jäävad sellesse brauserisse. Päevikusse jõuavad ainult sinu kinnitatud tulemused. Esimesel korral vajab pildilugeja internetti.</p><p id="sat-image-progress" role="status" aria-live="polite">'+esc(progress)+'</p>'+(reading?'<button class="backup-secondary" type="button" data-action="cancel-image">Katkestan pildi lugemise</button>':'')+'<p role="alert">'+esc(importError)+'</p>'+manual+'<br>'+link(RESULTS,'Ava My Practice · tulemused')+'<p><a href="./sat.html">Jätkan kohe lühiharjutusega</a></p></section>';}
 function targets(review){
  const screenshot=review.source==='unverified_sat_screenshot';
  let html='<section class="backup-card"><h2>'+(screenshot?'3. Järgmine kontroll pildi põhjal':'3. Proovi oma valitud teemat')+'</h2><p>'+(screenshot?'Valisin pildilt loetud teematasemete põhjal harjutussuuna. See on lähtekoht: lühikese ülesande vastus aitab täpsustada, mida harjutada. Pildilugeja võib eksida.':'Valisid need teemad oma proovi ülevaate põhjal. See suunab harjutamist ega anna tasemehinnangut.')+'</p>';
  html+=review.topicIds.map(id=>{const t=M.TOPICS.find(t=>t.id===id);return '<section><h3>'+esc(t.label)+'</h3>'+(t.videoId?'<p><a class="backup-primary" href="./sat.html?topic='+encodeURIComponent(t.id)+'">Proovin üht ülesannet</a></p><p class="backup-muted">Alusta oma mõttest; selgituse saad avada vajadusel. Pooleli vastus ja sobiv hilisem kordamine jäävad esimeseks.</p>':'<p>Selle teema jaoks pole Õpitaskus veel vastavat harjutuste kogu. Kasuta My Practice’is „Get Tailored Practice”.</p>'+link(RESULTS,'Harjutan ametlikus My Practice’is'))+'</section>';}).join('');
  if(screenshot)html+='<details><summary>Mida pildilt loeti?</summary><p>Need on pildilt loetud üldised teematasemed, mitte kinnitatud vead või täpsed puudujäägid.</p><ul>'+review.domains.map(d=>'<li>'+esc(d.label||d.id)+': '+esc(d.measure==='difficulty'?({easy:'Easy',medium:'Medium',hard:'Hard'}[d.level]):d.low+'–'+d.high)+'</li>').join('')+'</ul></details>';
  return html+'<p><button class="backup-secondary" data-action="edit">Muudan teemavalikut</button><button class="backup-secondary" data-action="clear">Eemaldan need valikud</button></p></section>';
 }
 function balance(stage,now){
  if(stage==='test'||now<Date.parse('2026-12-21T22:00:00Z')||now>=Date.parse('2027-03-06T22:00:00Z'))return '';
  const active=Number.isSafeInteger(prefs.scienceChoiceAt)&&prefs.scienceChoiceAt>0&&prefs.scienceChoiceAt<=now&&now-Math.max(prefs.scienceChoiceAt,Date.parse('2027-01-03T22:00:00Z'))<28*86400000;
  return '<details class="backup-card"><summary>'+(active?'Rohkem loodusaineid · muudan valikut':'Kas SAT-i täisproov läks juba hästi?')+
   '</summary><p>Kui said ajaga tehtud täisproovis vähemalt 1400 punkti, võid valida rohkem keemiat, bioloogiat ja füüsikat. SAT jääb alati avatuks.</p>'+
   '<p>Valik mõjutab soovitusi selles brauseris 4 nädalat SAT-i harjutusperioodil. Punktisummat ei salvestata.</p>'+
   '<button type="button" class="backup-secondary" data-action="'+(active?'usual-plan':'science-plan')+'">'+
    (active?'Taastan tavapärase soovituse':'Soovin sagedamini loodusaineid')+'</button></details>';
 }
 function draw(){
  const now=Date.now(), saved=window.BaselineGuide?.logged(window,now).sat;
  const previous=M.stage(prefs,now),stage=previous==='test'&&saved?'review':previous,review=M.getReview(prefs,now);
  logged=!!saved;
  let body='<h1>SAT · Bluebook</h1>'+scores()+
    (stage==='test'&&!draft?'<a class="sat-jump" href="#sat-upload-title">Tulemus juba olemas? Lisa ekraanipilt ↓</a>':'');
  if(stage==='test'&&!draft)body+='<section class="backup-card"><h2>1. Vali täispikk proov</h2><p><strong>Bluebook on College Boardi ametlik äpp SAT-i täisprooviks.</strong> Vaja on toetatud Windowsi või Maci arvutit, iPadi või kooli hallatavat Chromebooki. iPhone selle täisproovi jaoks ei sobi. <a href="./sat.html">Telefonis proovin üht ülesannet</a>.</p><p>Paigalda Bluebook ja logi sisse College Boardi kontoga. Vali „Practice and Prepare” → „Full-Length Practice” ja sealt SAT, mida sa pole veel lahendanud ega läbi vaadanud. Koos 10-minutilise pausiga kulub umbes 2 tundi ja 24 minutit. Hoia teine selline test hilisemaks võrdluseks.</p>'+link(TEST,'Ava ametlik Bluebooki proov',true)+'<p>'+link(DEVICES,'Kontrollin toetatud seadmeid')+'</p><p>Kui oled proovi juba teinud, saad kohe liikuda tulemuste juurde või lisada allpool tulemuse ekraanipildi.</p><button class="backup-secondary" data-action="done">Olen proovi teinud</button></section>';
  if(stage==='targets'&&review&&!editing&&!draft)body+=targets(review);
  if((stage==='review'||editing)&&!draft)body+='<section class="backup-card"><h2>2. Tulemusest järgmise harjutuseni</h2><p>Ava My Practice’is oma Bluebooki tulemus ja lisa allpool teemade ülevaate ekraanipilt. Äpp valib lühikese kontrolli sinu eest. „Get Tailored Practice” pakub sinu tegeliku proovitulemusega seotud ametlikke harjutusi. Õpitasku sinu College Boardi kontot ega vastuseid ei loe.</p>'+link(RESULTS,'Ava My Practice · tulemused',true)+'</section>';
  if(review&&!editing&&Date.now()-review.reviewedAt>=21*86400000){
   body+='<p>Kui sul on aega, proovi teist seni lahendamata Bluebooki testi. Võrdle samu oskusi ja lisa soovi korral uus ülevaade.</p>';
  }
  body+=upload()+(draft?'':balance(stage,Date.now()));
  if(!draft&&(stage!=='targets'||editing))body+=form();
  body+=privacy+(saved?'<p><a class="sat-jump" href="./practice-log.html?exam=sat#history">Vaatan salvestatud proove</a></p>':draft?manual:'')+'<section aria-label="Ametlikud SAT-i lingid"><h2>Ametlik proov ja tulemused</h2>'+link(TEST,'Bluebook · täispikk proov')+link(RESULTS,'My Practice · tulemused ja harjutused')+link(DEVICES,'Sobivad seadmed')+'</section><p><a href="./exam-plan.html">Minu eksamiplaan · Itaalia ja Tartu</a></p>'+exits;
  main.innerHTML='<p role="alert">'+esc(error)+'</p><p role="status">'+esc(message)+'</p>'+(!navigator.onLine?'<p role="status">Oled võrguühenduseta. Salvestatud valikud ja lühiharjutused töötavad edasi; esimest korda pildi lugemiseks ning College Boardi lehtedeks vajad internetti.</p>':'')+body;
 }
 function cancelReading(){generation++;controller?.abort();controller=null;reading=false;progress='';}
 async function readImages(files){
  cancelReading();importError='';message='';
  if(!files.length)return;
  if(files.length>4){importError='Lisa kuni neli ekraanipilti korraga. Võid kohe edasi õppida.';draw();return;}
  if(!window.SatScreenshotReader||!R){importError='Pildilugeja pole praegu saadaval. Ava ametlik tulemus või jätka lühiharjutusega.';draw();return;}
  let book;
  if(log&&parser)try{book=log.open(window.localStorage);}catch{importError=storageError;draw();return;}
  const own=generation;controller=new AbortController();const signal=controller.signal;
  reading=true;progress='Avan pildilugejat…';draw();const pages=[];
  try{
   for(let i=0;i<files.length;i++){
    const page=await window.SatScreenshotReader.read(files[i],{signal,onProgress:()=>{
     if(own!==generation)return;progress='Loen pilti '+(i+1)+'/'+files.length+'… Võid vahepeal edasi õppida.';
     const status=document.getElementById('sat-image-progress');if(status)status.textContent=progress;
    }});
    if(own!==generation)return;pages.push(page);
   }
   if(book&&!guarded(book))return;
   const result=R.analyse({pages});if(own!==generation)return;
   if(book){
     const {results,warnings}=parser.analyse({exam:'sat',pages});
     if(results.rw||results.math){
       draft={book,date:log.day(),rw:results.rw?.score??'',math:results.math?.score??'',timed:false,seen:'unknown',warnings};
       if(result.status==='ready'){draft.review=result;draft.useReview=true;}
       else warnings.push('Täpsema harjutussuuna jaoks võid hiljem lisada Knowledge and Skills ülevaate.');
       scoreError='';return;
     }
   }
   if(result.status!=='ready')importError=result.status==='ambiguous'?'Pildil olevad näidud ei olnud üheselt loetavad. Lisa selgem pilt ühe testi Knowledge and Skills ülevaatest; varasemat harjutussuunda ei muudetud.':'Pildilt ei leitud piisavalt teemade tasemeid. Ava My Practice’is Knowledge and Skills ning pildista teemade nimed koos Difficulty level või Performance näitudega. Ainult koguskoori järgi äpp puudujääke ei arva.';
   else if(save(old=>M.saveScreenshotReview(old,result.domains,Date.now()),'Pilt loetud. Valisin järgmise harjutussuuna; see salvestati sellesse brauserisse.')){editing=false;selected();}
  }catch{if(own===generation)importError='Seda pilti ei õnnestunud lugeda. Proovi selget PNG-, JPEG- või WebP-ekraanipilti; esimene lugemine vajab internetti. Varasem töö jäi alles ja saad kohe edasi õppida.';}
  finally{pages.length=0;files.length=0;if(own===generation){controller=null;reading=false;progress='';draw();if(draft)document.getElementById('sat-score-heading')?.focus();}}
 }
 main.addEventListener('input',track);
 main.addEventListener('change',e=>{
  track(e);
  if(e.target.name==='satResultImages')return readImages(Array.from(e.target.files||[]));
  if(e.target.name==='topic1'){cancelReading();selection[0]=e.target.value;}
  if(e.target.name==='topic2'){cancelReading();selection[1]=e.target.value;}
 });
 main.addEventListener('submit',e=>{e.preventDefault();cancelReading();if(e.target?.id==='sat-scores')return saveScore(e);const ids=[...new Set(selection.filter(Boolean))];if(!ids.length){error='Vali üks või kaks teemat või jätka praegu teemavalikuta.';message='';draw();return;}if(save(old=>M.saveReview(old,ids,Date.now()),'Teemavalik on salvestatud selles brauseris.')){editing=false;selected();}draw();main.focus();});
 main.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;cancelReading();
  if(action==='discard-score'){draft=null;scoreError='';message='Punkte ei salvestatud. Võid kohe edasi õppida.';}
  else if(action==='done'){if(save(old=>M.markTestDone(old,Date.now()),'Sinu märge on salvestatud selles brauseris.')){editing=false;selected();}}
  else if(action==='edit'){editing=true;message='';selected();}
  else if(action==='science-plan'||action==='usual-plan'){
   const science=action==='science-plan';
   save(old=>{
    const next={...old};
    if(science)next.scienceChoiceAt=Date.now();else delete next.scienceChoiceAt;
    return next;
   },science?'Pakun SAT-i harjutusperioodil sagedamini loodusaineid.':'Tavapärane soovitus on taastatud.');
  }
  else if(action==='clear'){if(save(old=>M.clearReview(old),'Teemavalik eemaldatud. Muu salvestatud töö jäi alles.')){editing=true;selection=['',''];}}
  else if(action==='cancel-image')message='Pildi lugemine katkestatud. Võid kohe edasi õppida.';
  draw();main.focus();
 });
 window.addEventListener('pagehide',cancelReading);
 function refresh(){cancelReading();try{prefs=read();selected();error='';}catch{error='Selle brauseri valikuid ei saanud lugeda. Neid ei kirjutata üle; õppimise lingid töötavad edasi.';}draw();}
 window.addEventListener('pageshow',refresh);
 function checkLog(){
  if(!reading&&!editing&&!selection.some(Boolean)&&logged!==!!window.BaselineGuide?.logged(window,Date.now()).sat)draw();
 }
 window.addEventListener('paired-work-received',checkLog);
 window.addEventListener('storage',e=>{
  if((e.key===log?.connection||e.key===null)&&(reading||draft)){
   cancelReading();draft=null;scoreError='';importError=scopeChanged;draw();return;
  }
  if(e.key===M.PREF_KEY&&draft?.review)draft.useReview=false;
  if(e.key===M.PREF_KEY||e.key===null)refresh();
  else if(e.key===window.PracticeLog?.connection||e.key?.startsWith('opitasku-practice-log:'))checkLog();
 });
 window.addEventListener('online',draw);window.addEventListener('offline',draw);draw();
})();
