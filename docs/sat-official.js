'use strict';
(() => {
 const M=window.SatOfficial,R=window.SatResultModel,main=document.getElementById('sat-official');
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const TEST='https://satsuite.collegeboard.org/practice/practice-tests/bluebook',RESULTS='https://mypractice.collegeboard.org/dashboard',DEVICES='https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices';
 const link=(href,label,primary=false)=>'<a class="'+(primary?'backup-primary':'backup-secondary')+'" href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
 const exits='<nav class="sat-official-links" aria-label="Jätka lühiharjutustega"><a href="./sat.html">Lühike SAT-i ülesanne</a><a href="./ielts.html?guided=1">IELTS</a><a href="./quant.html?subject=chemistry&from=plan">Keemia</a><a href="./imat.html?guided=8">Bioloogia</a><a href="./index.html">Peatun praegu</a></nav>';
 const privacy='<p class="backup-muted">Valikud jäävad sellesse brauserisse; tulemust ei loeta College Boardist automaatselt. Pildilt loetud ülevaade või sinu teemavalik ei ole kontrollitud testitulemus. Skoori ega vastuseid siia sisestama ei pea.</p>';
 let prefs={},error='',message='',editing=false,selection=['',''];
 let logged=false,reading=false,progress='',importError='',generation=0,controller=null;
 function read(){const raw=window.localStorage.getItem(M.PREF_KEY);if(!raw)return {};const p=JSON.parse(raw);if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid preferences');return p;}
 try{prefs=read();}catch{error='Selle brauseri valikuid ei saanud lugeda. Neid ei kirjutata üle; õppimise ja ametlike proovide lingid töötavad edasi.';}
 function selected(){const r=M.getReview(prefs,Date.now());selection=[r?.topicIds[0]||'',r?.topicIds[1]||''];}
 selected();
 // Re-read before every write. Raw images and OCR text never enter preferences.
 function save(change,success){try{const next=change(read());window.localStorage.setItem(M.PREF_KEY,JSON.stringify(next));prefs=next;error='';message=success;return true;}catch{error='Valikuid ei õnnestunud salvestada. Varasemad valikud jäid alles. Võid kohe jätkata lühiharjutusega või avada ametlikud tulemused.';message='';return false;}}
 function form(){const options=value=>'<option value="">Valin soovi korral teema</option>'+M.TOPICS.map(t=>'<option value="'+esc(t.id)+'"'+(t.id===value?' selected':'')+'>'+esc(t.label)+(t.videoId?'':' · ametlik harjutus')+'</option>').join('');return '<details'+(editing?' open':'')+'><summary>Valin teemad soovi korral ise</summary><form id="sat-official-topics"><h2>Millist üht või kaht teemat tahad harjutada?</h2><p>Pildi lisamisel valib äpp harjutussuuna sinu eest. Võid ka ise valida või selle sammu vahele jätta.</p><label for="sat-topic-one">Esimene teema</label><select id="sat-topic-one" name="topic1">'+options(selection[0])+'</select><label for="sat-topic-two">Teine teema · soovi korral</label><select id="sat-topic-two" name="topic2">'+options(selection[1])+'</select><p><button class="backup-primary" type="submit">Salvestan oma teemad</button></p><p><a href="./sat.html">Jätkan praegu teemavalikuta</a></p></form></details>';}
 function upload(){return '<section class="backup-card" aria-labelledby="sat-upload-title"><h2 id="sat-upload-title">Tulemus olemas? Lisa ekraanipilt</h2><p>Äpp loeb teemade tasemed ja valib järgmise lühikese kontrolli. Sina ei pea teemasid välja mõtlema.</p><p class="sat-upload-hint">My Practice’is ava oma testi <strong>Knowledge and Skills</strong> ülevaade. Pildile jäta teemade nimed ja nende <strong>Difficulty level</strong> või <strong>Performance</strong> näidud. Kui need ei mahu ühele pildile, lisa mitu. Ainult koguskoorist ei piisa.</p><label for="sat-result-image">SAT-i tulemuse ekraanipildid · kuni 4</label><input id="sat-result-image" name="satResultImages" type="file" accept="image/png,image/jpeg,image/webp" multiple><p class="backup-muted">Pildid loetakse sinu seadmes. Faili ega selle teksti ei salvestata ega saadeta serverisse; sellesse brauserisse jäävad ainult harjutussuuna valimiseks loetud teemade näidud. Esimesel korral vajab pildilugeja internetti.</p><p id="sat-image-progress" role="status" aria-live="polite">'+esc(progress)+'</p>'+(reading?'<button class="backup-secondary" type="button" data-action="cancel-image">Katkestan pildi lugemise</button>':'')+'<p role="alert">'+esc(importError)+'</p>'+link(RESULTS,'Ava My Practice · tulemused')+'<p><a href="./sat.html">Jätkan kohe lühiharjutusega</a></p></section>';}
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
  let body='<h1>SAT · Bluebook</h1>'+
    (stage==='test'?'<a class="sat-jump" href="#sat-upload-title">Tulemus juba olemas? Lisa ekraanipilt ↓</a>':'');
  if(stage==='test')body+='<section class="backup-card"><h2>1. Vali täispikk proov</h2><p><strong>Bluebook on College Boardi ametlik äpp SAT-i täisprooviks.</strong> Vaja on toetatud Windowsi või Maci arvutit, iPadi või kooli hallatavat Chromebooki. iPhone selle täisproovi jaoks ei sobi. <a href="./sat.html">Telefonis proovin üht ülesannet</a>.</p><p>Paigalda Bluebook ja logi sisse College Boardi kontoga. Vali „Practice and Prepare” → „Full-Length Practice” ja sealt SAT, mida sa pole veel lahendanud ega läbi vaadanud. Koos 10-minutilise pausiga kulub umbes 2 tundi ja 24 minutit. Hoia teine selline test hilisemaks võrdluseks.</p>'+link(TEST,'Ava ametlik Bluebooki proov',true)+'<p>'+link(DEVICES,'Kontrollin toetatud seadmeid')+'</p><p>Kui oled proovi juba teinud, saad kohe liikuda tulemuste juurde või lisada allpool tulemuse ekraanipildi.</p><button class="backup-secondary" data-action="done">Olen proovi teinud</button></section>';
  if(stage==='targets'&&review&&!editing)body+=targets(review);
  if(stage==='review'||editing)body+='<section class="backup-card"><h2>2. Tulemusest järgmise harjutuseni</h2><p>Ava My Practice’is oma Bluebooki tulemus ja lisa allpool teemade ülevaate ekraanipilt. Äpp valib lühikese kontrolli sinu eest. „Get Tailored Practice” pakub sinu tegeliku proovitulemusega seotud ametlikke harjutusi. Õpitasku sinu College Boardi kontot ega vastuseid ei loe.</p>'+link(RESULTS,'Ava My Practice · tulemused',true)+'</section>';
  if(review&&!editing&&Date.now()-review.reviewedAt>=21*86400000){
   body+='<p>Kui sul on aega, proovi teist seni lahendamata Bluebooki testi. Võrdle samu oskusi ja lisa soovi korral uus ülevaade.</p>';
  }
  body+=upload()+balance(stage,Date.now());
  if(stage!=='targets'||editing)body+=form();
  body+=privacy+(saved?'<p><a class="sat-jump" href="./practice-log.html?exam=sat#history">Vaatan salvestatud proove</a></p>':'<p><a class="sat-jump" href="./practice-log.html?exam=sat&amp;baseline=sat">Panen Bluebooki punktid kirja</a></p>')+'<section aria-label="Ametlikud SAT-i lingid"><h2>Ametlik proov ja tulemused</h2>'+link(TEST,'Bluebook · täispikk proov')+link(RESULTS,'My Practice · tulemused ja harjutused')+link(DEVICES,'Sobivad seadmed')+'</section><p><a href="./exam-plan.html">Minu eksamiplaan · Itaalia ja Tartu</a></p>'+exits;
  main.innerHTML='<p role="alert">'+esc(error)+'</p><p role="status">'+esc(message)+'</p>'+(!navigator.onLine?'<p role="status">Oled võrguühenduseta. Salvestatud valikud ja lühiharjutused töötavad edasi; esimest korda pildi lugemiseks ning College Boardi lehtedeks vajad internetti.</p>':'')+body;
 }
 function cancelReading(){generation++;controller?.abort();controller=null;reading=false;progress='';}
 async function readImages(files){
  cancelReading();importError='';message='';
  if(!files.length)return;
  if(files.length>4){importError='Lisa kuni neli ekraanipilti korraga. Võid kohe edasi õppida.';draw();return;}
  if(!window.SatScreenshotReader||!R){importError='Pildilugeja pole praegu saadaval. Ava ametlik tulemus või jätka lühiharjutusega.';draw();return;}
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
   const result=R.analyse({pages});if(own!==generation)return;
   if(result.status!=='ready')importError=result.status==='ambiguous'?'Pildil olevad näidud ei olnud üheselt loetavad. Lisa selgem pilt ühe testi Knowledge and Skills ülevaatest; varasemat harjutussuunda ei muudetud.':'Pildilt ei leitud piisavalt teemade tasemeid. Ava My Practice’is Knowledge and Skills ning pildista teemade nimed koos Difficulty level või Performance näitudega. Ainult koguskoori järgi äpp puudujääke ei arva.';
   else if(save(old=>M.saveScreenshotReview(old,result.domains,Date.now()),'Pilt loetud. Valisin järgmise harjutussuuna; see salvestati sellesse brauserisse.')){editing=false;selected();}
  }catch{if(own===generation)importError='Seda pilti ei õnnestunud lugeda. Proovi selget PNG-, JPEG- või WebP-ekraanipilti; esimene lugemine vajab internetti. Varasem töö jäi alles ja saad kohe edasi õppida.';}
  finally{pages.length=0;files.length=0;if(own===generation){controller=null;reading=false;progress='';draw();}}
 }
 main.addEventListener('change',e=>{
  if(e.target.name==='satResultImages')return readImages(Array.from(e.target.files||[]));
  if(e.target.name==='topic1'){cancelReading();selection[0]=e.target.value;}
  if(e.target.name==='topic2'){cancelReading();selection[1]=e.target.value;}
 });
 main.addEventListener('submit',e=>{e.preventDefault();cancelReading();const ids=[...new Set(selection.filter(Boolean))];if(!ids.length){error='Vali üks või kaks teemat või jätka praegu teemavalikuta.';message='';draw();return;}if(save(old=>M.saveReview(old,ids,Date.now()),'Teemavalik on salvestatud selles brauseris.')){editing=false;selected();}draw();main.focus();});
 main.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;cancelReading();
  if(action==='done'){if(save(old=>M.markTestDone(old,Date.now()),'Sinu märge on salvestatud selles brauseris.')){editing=false;selected();}}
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
  if(e.key===M.PREF_KEY||e.key===null)refresh();
  else if(e.key===window.PracticeLog?.connection||e.key?.startsWith('opitasku-practice-log:'))checkLog();
 });
 window.addEventListener('online',draw);window.addEventListener('offline',draw);draw();
})();
