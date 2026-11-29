'use strict';
(()=>{
 const M=window.SatOfficial,main=document.getElementById('sat-official');
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const TEST='https://satsuite.collegeboard.org/practice/practice-tests/bluebook',RESULTS='https://mypractice.collegeboard.org/dashboard',DEVICES='https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices';
 const link=(href,label,primary=false)=>'<a class="'+(primary?'backup-primary':'backup-secondary')+'" href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
 const exits='<nav class="sat-official-links" aria-label="Jätka lühiharjutustega"><a href="./sat.html">Lühike SAT-i ülesanne</a><a href="./ielts.html?guided=1">IELTS · üks oma vastus</a><a href="./quant.html?subject=chemistry&from=plan">Keemia</a><a href="./imat.html?guided=8">Bioloogia</a><a href="./index.html">Peatun praegu</a></nav>';
 const privacy='<p class="backup-muted">Valikud jäävad sellesse brauserisse; tulemust ei loeta College Boardist automaatselt. See on sinu enda märge, mitte kontrollitud testitulemus. Skoori ega vastuseid siia sisestama ei pea.</p>';
 let prefs={},error='',message='',editing=false,selection=['',''];
 function read(){const raw=window.localStorage.getItem(M.PREF_KEY);if(!raw)return {};const p=JSON.parse(raw);if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid preferences');return p;}
 try{prefs=read();}catch{error='Selle brauseri valikuid ei saanud lugeda. Neid ei kirjutata üle; õppimise ja ametlike proovide lingid töötavad edasi.';}
 function selected(){const r=M.getReview(prefs,Date.now());selection=[r?.topicIds[0]||'',r?.topicIds[1]||''];}
 selected();
 // Always re-read before an explicit update so another page's preferences are
 // retained. A failed write must not turn an unsaved choice into a saved claim.
 function save(change,success){try{const next=change(read());window.localStorage.setItem(M.PREF_KEY,JSON.stringify(next));prefs=next;error='';message=success;return true;}catch{error='Valikuid ei õnnestunud salvestada. Varasemad valikud jäid alles. Võid kohe jätkata lühiharjutusega või avada ametlikud tulemused.';message='';return false;}}
 function form(){const options=value=>'<option value="">Valin soovi korral teema</option>'+M.TOPICS.map(t=>'<option value="'+esc(t.id)+'"'+(t.id===value?' selected':'')+'>'+esc(t.label)+(t.videoId?'':' · ametlik harjutus')+'</option>').join('');return '<form id="sat-official-topics"><h2>Millist üht või kaht teemat tahad harjutada?</h2><p>Vaata oma tulemusi ja vali sealt keerulisem teema. Võid selle sammu ka vahele jätta.</p><label for="sat-topic-one">Esimene teema</label><select id="sat-topic-one" name="topic1">'+options(selection[0])+'</select><label for="sat-topic-two">Teine teema · soovi korral</label><select id="sat-topic-two" name="topic2">'+options(selection[1])+'</select><p><button class="backup-primary" type="submit">Salvestan oma teemad</button></p><p><a href="./sat.html">Jätkan praegu teemavalikuta</a></p></form>';}
 function draw(){
  const stage=M.stage(prefs,Date.now()),review=M.getReview(prefs,Date.now());
  let body='<h1>SAT-i proov ja järgmine harjutus</h1><p>Pikem proov aitab näha, mida edasi harjutada. Lühiharjutustega võid alati jätkata.</p>'+exits;
  if(stage==='test')body+='<section class="backup-card"><h2>1. Vali rahulik hetk täisprooviks</h2><p>Vali Bluebookis test, mida sa pole veel lahendanud ega läbi vaadanud. Hoia teine selline test hilisemaks võrdluseks.</p><p>Bluebook vajab toetatud Windowsi või Maci arvutit, iPadi või kooli hallatavat Chromebooki; iPhone selle täisproovi jaoks ei sobi. Välislingid ja tulemuste vaatamine vajavad internetti.</p>'+link(TEST,'Ava ametlik Bluebooki proov',true)+'<p>'+link(DEVICES,'Kontrollin toetatud seadmeid')+'</p><p>Kui oled proovi juba teinud, saad kohe liikuda tulemuste juurde.</p><button class="backup-secondary" data-action="done">Olen proovi teinud</button></section>';
  else if(stage==='review'||editing)body+='<section class="backup-card"><h2>2. Vaata, milline mõte vajab järgmist katset</h2><p>Ava My Practice’is oma Bluebooki tulemus. „Get Tailored Practice” pakub sinu tegeliku proovitulemusega seotud ametlikke harjutusi. Õpitasku sinu College Boardi kontot ega vastuseid ei loe.</p>'+link(RESULTS,'Ava My Practice · tulemused',true)+form()+'</section>';
  else if(review){
   body+='<section class="backup-card"><h2>3. Proovi oma valitud teemat</h2><p>Valisid need teemad oma proovi ülevaate põhjal. See suunab harjutamist ega anna tasemehinnangut.</p>'+review.topicIds.map(id=>{const t=M.TOPICS.find(t=>t.id===id);return '<section><h3>'+esc(t.label)+'</h3>'+(t.videoId?'<p><a class="backup-primary" href="./sat.html?topic='+encodeURIComponent(t.id)+'">Proovin üht ülesannet</a></p><p class="backup-muted">Alusta oma mõttest; selgituse saad avada vajadusel. Pooleli vastus ja sobiv hilisem kordamine jäävad esimeseks.</p>':'<p>Selle teema jaoks pole Õpitaskus veel vastavat harjutuste kogu. Kasuta My Practice’is „Get Tailored Practice”.</p>'+link(RESULTS,'Harjutan ametlikus My Practice’is'))+'</section>';}).join('')+'<p><button class="backup-secondary" data-action="edit">Muudan teemavalikut</button><button class="backup-secondary" data-action="clear">Eemaldan need valikud</button></p></section>';
  }
  body+=privacy+'<section aria-label="Ametlikud SAT-i lingid"><h2>Ametlik proov ja tulemused</h2>'+link(TEST,'Bluebook · täispikk proov')+link(RESULTS,'My Practice · tulemused ja harjutused')+link(DEVICES,'Sobivad seadmed')+'</section><p><a href="./exam-plan.html">Minu eksamiplaan · Itaalia ja Tartu</a></p>'+exits;
  main.innerHTML='<p role="alert">'+esc(error)+'</p><p role="status">'+esc(message)+'</p>'+(!navigator.onLine?'<p role="status">Oled võrguühenduseta. Siinsed valikud töötavad seadmes; College Boardi lehtede avamiseks vajad internetti.</p>':'')+body;
 }
 main.addEventListener('change',e=>{if(e.target.name==='topic1')selection[0]=e.target.value;if(e.target.name==='topic2')selection[1]=e.target.value;});
 main.addEventListener('submit',e=>{e.preventDefault();const ids=[...new Set(selection.filter(Boolean))];if(!ids.length){error='Vali üks või kaks teemat või jätka praegu teemavalikuta.';message='';draw();return;}if(save(old=>M.saveReview(old,ids,Date.now()),'Teemavalik on salvestatud selles brauseris.')){editing=false;selected();}draw();main.focus();});
 main.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;
  if(action==='done'){if(save(old=>M.markTestDone(old,Date.now()),'Sinu märge on salvestatud selles brauseris.')){editing=false;selected();}}
  else if(action==='edit'){editing=true;message='';selected();}
  else if(action==='clear'){if(save(old=>M.clearReview(old),'Teemavalik eemaldatud. Muu salvestatud töö jäi alles.')){editing=true;selection=['',''];}}
  draw();main.focus();
 });
 window.addEventListener('online',draw);window.addEventListener('offline',draw);draw();
})();
