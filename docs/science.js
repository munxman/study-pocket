'use strict';
(()=>{
 const M=window.ScienceModel,B=window.ScienceBank,area=document.getElementById('science'),notice=document.getElementById('local-status');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const btn=(name,act,value='',cl='')=>'<button type="button" data-do="'+act+'" data-value="'+esc(value)+'" class="'+cl+'">'+esc(name)+'</button>';
 const tile=(title,desc,act,value)=>'<button type="button" data-do="'+act+'" data-value="'+esc(value)+'" class="tile"><span>'+esc(title)+'<small>'+esc(desc)+'</small></span></button>';
 const intro='<a href="./index.html">Valin aine</a>';
 let book,state,s,scopeKey,selection=0;
 const changed=()=>window.dispatchEvent(new Event('paired-work-changed'));
 function temporary(){notice.textContent='Praegu jääb uus töö ainult sellele avatud lehele. Varasemat koopiat ei kirjutata üle. Võid harjutada edasi.';}
 function read(){
   try{scopeKey=M.scope(localStorage);book=M.open(localStorage);state=book.state;notice.textContent='';}
   catch{book=null;state={version:1,sessions:[]};temporary();}
 }
 function detach(){
   book=null;scopeKey=null;s=null;state={version:1,sessions:[]};
   menu();notice.textContent='Brauseri ühendus muutus. Senine töö jäi oma kohale. Uue ühendusega salvestamiseks ava harjutus uuesti.';
 }
 function save(){
   if(!book)return;
   try{book.save();changed();}catch(e){if(e.message==='scope'){detach();return;}
     book=null;temporary();}
 }
 function checkView(){
  if(!book){
   if(scopeKey){try{if(scopeKey===M.scope(localStorage))return;}catch{}detach();}
   return;
  }
  try{book.guard();}catch(e){
   if(e.message==='scope'){detach();return;}
   if(e.message==='stale'){
    // Keep an active input and keyboard in place when only an unrelated
    // session or its historical evidence changed.
    const current=s;
    let latest;
    try{latest=M.open(localStorage);}catch{book=null;temporary();return;}
    if(latest.key!==book.key){detach();return;}
    if(!current){
     book=latest;state=book.state;
     if(!area.querySelector('#copies[open]'))menu();
     return;
    }
    const match=latest.state.sessions.find(a=>a.id===current.id);
    if(match){
     const key=current.ids[current.index],before=current.work[key],after=match.work[key];
     book=latest;state=book.state;s=match;
     if(s.ended){results();return;}
     if(!after||after.at!==before?.at||after.draft!==before?.draft||after.help!==before?.help||
       s.index!==current.index||current.ended||after.revealed!==before?.revealed){
      if(!s.work[s.ids[s.index]])visit();else draw();
     }
     return;
    }
   }
   book=null;temporary();
  }
 }
 window.addEventListener('storage',e=>{
   if(e.key===M.connection||e.key===null||e.key===book?.key)checkView();
 });
 window.addEventListener('pageshow',checkView);
 window.addEventListener('paired-work-received',checkView);
 function show(html){
   selection++;
   area.innerHTML='<div class="stack">'+html+'</div>';
   const h=area.querySelector('h1,.result h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
   window.scrollTo({top:0,behavior:'instant'});
 }
 function route(text){history.replaceState(null,'','./science.html'+text);}
 const title=a=>a.unit==='mix'?a.ids.length+' segaülesannet':M.get(a.unit).name;
 function fileTools(){
  if(!book)return '';
  return '<details id="copies"><summary>Harjutuste varukoopia</summary><div class="stack"><p>Failis on sinu lahendused ja mustandid. Hoia fail enda teada. Taasta see sama ühendusega brauseris. Ühendamata brauseri faili saad avada ühendamata brauseris.</p>'+
    (state.sessions.length?btn('Salvestan harjutuste faili','export'):'')+
    '<label class="stack">Valin oma harjutuste faili<input type="file" accept=".json,application/json" id="import"></label>'+
    '<p role="status" id="preview"></p><div id="confirm"></div></div></details>';
 }
 area.addEventListener('change',async e=>{
  if(e.target.id!=='import'||!book)return;
  const file=e.target.files[0],actions=area.querySelector('#confirm'),msg=area.querySelector('#preview'),source=book;
  actions.replaceChildren();msg.textContent='';
  const token=++selection;
  if(!file)return;
  try{
   if(file.size>16000000)throw Error('file');
   const pending=await source.preview(await file.text());
   if(source!==book||token!==selection||!msg.isConnected)return;
   msg.textContent='Uusi harjutusi '+pending.count+'. Juba siin '+pending.same+'.'+(pending.conflict?' Erinevaid versioone '+pending.conflict+'. Jätan need lisamata. Hoia fail alles.':'');
   if(!pending.count)return;
   actions.innerHTML=btn('Lisan ainult uued harjutused','merge','','main');
   actions.firstChild.onclick=()=>{
    if(token!==selection||source!==book)return;
    actions.replaceChildren();
    try{
     const total=pending.confirm();changed();
     menu();notice.textContent='Lisatud harjutusi '+total+'. Varasem töö jäi alles.'+(pending.conflict?' Eri versioonid jäid faili. Hoia see alles.':'');
    }catch{msg.textContent='Lisamine ei õnnestunud. Hoia fail alles. Võid edasi õppida.';}
   };
  }catch{
   if(token===selection)msg.textContent='Kontrolli, kas fail on sinu harjutuste varukoopia ja brauseril on sama ühendus. Senine töö jäi alles.';
  }
 });
 async function download(){
   const source=book;
   if(!source)return;
   try{
    const text=await source.exportFile();
    if(source!==book)return;
    const link=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    link.href=url;link.download='minu-loodusained-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   }catch{notice.textContent='Faili salvestamine ei õnnestunud. Võid harjutada edasi.';}
 }
 function menu(){
  s=null;route('');
  const pending=state.sessions.filter(a=>!a.ended).sort((a,b)=>b.updated-a.updated),past=state.sessions.filter(a=>a.ended).sort((a,b)=>b.ended-a.ended);
  const rec=M.suggest(state);
  const unitId=new URL(rec.href,location.href).searchParams.get('unit');
  const next=pending[0];
  const lead=next?title(next):unitId?M.get(unitId).name:'Eri teemad koos';
  const sub=next?'Jätka samast kohast või vali alt teine teema.':unitId?M.get(unitId).hint+' Proovi üht ülesannet ja võta soovi korral näide appi.':'Proovi kolme ülesannet. Kui mõni on varasemast tuttav, näed seda tagasisides.';
  show('<section class="panel feature stack"><span class="eyebrow">'+(next?'Pooleli':'Keemia ja füüsika')+'</span><h1>'+esc(lead)+'</h1><p>'+esc(sub)+'</p>'+
   btn(next?'Jätkan':unitId?'Proovin üht ülesannet':'Proovin kolme ülesannet',next?'resume':unitId?'unit':'mix',next?.id||unitId||3,'main light')+'</section>'+
   (pending.length>1?'<details><summary>Teised pooleli harjutused ('+(pending.length-1)+')</summary><div class="stack">'+pending.slice(1).map(a=>tile(title(a),'Jätka · '+(a.index+1)+'/'+a.ids.length,'resume',a.id)).join('')+'</div></details>':'')+
   '<h2>Vali teema</h2>'+B.units.map(u=>tile(u.name,u.tag+' · '+u.hint,'unit',u.id)).join('')+
   '<section id="mixed" class="panel stack"><h2>Proovin pikemalt</h2><p>Siin on õppenäidetest eraldi ülesanded. Vali, kui palju korraga proovida. Võid alati pausi teha.</p><div class="row">'+
   [3,6,12].map(k=>btn(String(k),'mix',k)).join('')+'</div><label class="check"><input type="checkbox" id="defer" checked> Vaatan vastuseid alles lõpus</label><p class="muted">Vali 3, 6 või 12 ülesannet. Varasemad küsimused võivad korduda.</p></section>'+
   (past.length?'<details><summary>Minu harjutused ('+past.length+')</summary><div class="stack">'+past.map(a=>tile(title(a),new Date(a.ended).toLocaleDateString('et-EE')+' · vaatan üle','resume',a.id)).join('')+'</div></details>':'')+
   fileTools()+'<details><summary>Kuidas tulemust lugeda?</summary><p>Harjutused on meie koostatud. Uus tähendab esimest avamist selles harjutusajaloos. Muus kohas õpitu ja kõrvaline abi pole teada. Hilisem katse on uus segaülesanne vähemalt 72 tundi pärast sama teema harjutamist siin.</p><p><a href="'+B.sources.italy+'">Itaalia õppekava · 2026</a> · <a href="./exam-plan.html">Eksamiplaan</a></p></details>'+intro);
 }
 function resume(id){
  s=state.sessions.find(a=>a.id===id);if(!s)return menu();
  route('?resume='+s.id);
  if(s.ended)return results();
  visit();
 }
 function openUnit(id,fresh=false){
  if(!M.get(id))return menu();
  const prior=state.sessions.find(a=>a.unit===id&&!a.ended);
  if(prior&&!fresh)return resume(prior.id);
  start(id);
 }
 function start(id,count){
  const token=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const defer=document.getElementById('defer')?.checked??true;
  M.create(state,id,token,count,defer);resume(token);
 }
 function diagram(fig){
  if(!fig)return '';
  if(fig.arrows){
   const [l,r]=fig.arrows,k=105/Math.max(l,r);
   return '<svg viewBox="0 0 320 95" role="img" aria-label="Vasakule '+l+' N, paremale '+r+' N"><rect x="131" y="33" width="58" height="45" rx="8" fill="#166051"/>'+
    [[-1,l],[1,r]].map(([dir,v])=>{
     const x=160+dir*29,end=x+dir*k*v;
     return '<path d="M'+x+' 55H'+end+' m'+(-dir*9)+' -7L'+end+' 55l'+(-dir*9)+' 7" fill="none" stroke="#154f45" stroke-width="3"/><text x="'+(x+end)/2+'" y="24" font-size="16" text-anchor="middle" fill="#154f45">'+v+' N</text>';
    }).join('')+'</svg>';
  }
  const points=fig.points,xs=points.map(p=>p[0]),ys=[...new Set([0,...points.map(p=>p[1])])];
  const top=Math.max(...ys),bottom=Math.min(...ys),X=t=>44+238*t/Math.max(...xs),Y=v=>29+118*(top-v)/(top-bottom);
  const label=fig.axis==='x'?'x (m)':'v (m/s)';
  const text=(x,y,t,align='middle')=>'<text x="'+x+'" y="'+y+'" font-size="13" text-anchor="'+align+'" fill="#21483c">'+t+'</text>';
  return '<svg viewBox="0 0 330 189" role="img" aria-label="'+label+' · '+points.map(([x,y])=>x+' s, '+y+(fig.axis==='x'?' m':' m/s')).join(' / ')+'">'+
   xs.map(x=>'<path d="M'+X(x)+' 29V148" stroke="#c6dbd3" stroke-dasharray="3 3"/>'+text(X(x),166,x)).join('')+
   ys.map(y=>'<path d="M44 '+Y(y)+'H292" stroke="#c6dbd3"/>'+text(34,Y(y)+4,y,'end')).join('')+
   '<path d="M44 21V148 M44 '+Y(0)+'H296" fill="none" stroke="#153a31" stroke-width="1.5"/>'+text(9,14,label,'start')+text(320,166,'t (s)','end')+
   '<polyline fill="none" stroke="#116c58" stroke-width="3.5" points="'+points.map(([x,y])=>X(x)+','+Y(y)).join(' ')+'"/>'+
   points.map(([x,y])=>'<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="4" fill="#116c58"/>').join('')+'</svg>';
 }
 function response(q,a){
  if(q.model)return '<div class="stack result"><h2>Võrdle oma lahendust</h2><p>'+esc(q.model)+'</p><ul>'+q.points.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul><p class="muted">Kontrollid ise. Punktisummat see ei muuda.</p></div>';
  if(!a.at)return '<div class="result stack"><strong>Näidislahendus · vastamata</strong><p>'+esc(M.answer(q))+'</p><p>'+esc(q.why)+'</p></div>';
  const choice=q.choices?q.choices[Number(a.draft)]:a.draft;
  const why=q.choices&&!a.correct?q.reasons[Number(a.draft)]:'';
  const first=a.repeat?'Sama ülesanne on siin varem avatud.':'Selles harjutusajaloos esimest korda.';
  return '<div class="result stack '+(a.correct?'':'try')+'"><h2>'+(a.correct?'Õige vastus':q.formula?'Võrdle struktuurivalemit':'Vastus vajab parandust')+'</h2><p>Sinu vastus · <strong>'+esc(choice)+'</strong></p>'+
   (!a.correct?'<p>Õige vastus · <strong>'+esc(M.answer(q))+'</strong></p>':'')+
   (why?'<p>'+esc(why)+'</p>':'')+'<p>'+esc(q.why)+'</p><p class="muted">'+(a.help?'Kasutasid selgitust. ':q.worked?'Näite järel. ':'')+first+(a.later?' Hilisem katse siin ilma vihjeta.':'')+'</p></div>';
 }
 function fields(q,a){
  if(q.model)return '<p>Kirjuta lahendus paberile. Võrdle valmis tööd näidisega.</p>'+btn('Võrdlen lahendust','reveal','','main');
  if(q.choices)return '<div class="choices" lang="'+(q.lang||'et')+'">'+q.choices.map((t,i)=>'<label class="choice"><input required type="radio" name="choice" value="'+i+'" '+(a.draft===String(i)?'checked':'')+'>'+esc(t)+'</label>').join('')+'</div>';
  const multi=Array.isArray(q.value);
  const label=q.formula?'Lühendatud struktuurivalem (C, H, O suurtähtedega)':multi?'Kordajad, eralda tühikutega':'Sinu vastus'+(q.unit?' ('+q.unit+')':'');
  return '<label class="stack">'+label+'<input autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" maxlength="120" type="text" name="entry" required value="'+esc(a.draft)+'" '+(multi||q.subject==='physics'?'':'inputmode="decimal"')+'></label>';
 }
 function visit(){
  M.visit(state,s);save();if(s)draw();
 }
 function draw(){
  const q=B.questions[s.ids[s.index]],a=s.work[q.id],u=M.get(q.unitId),mixed=s.unit==='mix',answered=!!(a.at||a.revealed);
  const label=mixed?'Segaharjutus':u.name;
  const question='<h1 class="ask" lang="'+(q.lang||'et')+'">'+esc(q.ask)+'</h1>'+diagram(q.figure);
  const example=q.worked?'<section class="worked stack"><h2>Näide</h2><ol>'+q.worked.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol></section>':'';
  const nav='<div class="bar"><span class="pill">'+esc(label)+' · '+(s.index+1)+'/'+s.ids.length+'</span>'+btn('Paus','menu','','plain')+'</div><div class="meter" aria-hidden="true">'+s.ids.map((id,i)=>'<b class="'+(s.index===i?'here':s.work[id]?.at||s.work[id]?.revealed?'done':'')+'"></b>').join('')+'</div>';
  const more=s.index+1===s.ids.length?'Vaatan kokkuvõtet':mixed?'Järgmine ülesanne':B.stages[s.index+1]+' →';
  const concept=a.help&&!answered?'<section class="worked stack"><h2>'+esc(u.tag)+'</h2><p>'+esc(u.idea)+'</p><p class="muted">'+esc(u.terms)+'</p></section>':'';
  const work='<form class="stack" id="attempt">'+fields(q,a)+(q.model?'':'<p class="warn" id="invalid" role="alert"></p><button class="main" type="submit">'+(s.defer?'Kinnitan ja jätkan':'Kontrollin vastust')+'</button>')+'</form>';
  const result=s.defer&&a.at?'<p>Vastus on kirjas. Võrdleme lõpus.</p>':response(q,a);
  const next=btn(more,'next','','main');
  const assistance=answered?'':(a.help?'':btn('Vajan vihjet','hint','','plain'))+(!q.model?btn('Võrdlen paberil tehtut','reveal','','plain'):'');
  const options='<details><summary>Valin teise sammu</summary><div class="stack">'+s.ids.map((id,i)=>btn((i+1)+'. '+(mixed?'Ülesanne':B.stages[i])+(s.work[id]?.at||s.work[id]?.revealed?' · vaadatud':''),'jump',i)).join('')+'</div></details>';
  show(nav+'<section class="panel stack">'+(mixed?'':'<p class="eyebrow">'+B.stages[s.index]+'</p>')+
   (answered?result+next+'<details><summary>Vaata küsimust</summary>'+question.replace('<h1','<h2').replace('</h1>','</h2>')+'</details>':example+question+concept+work)+
   (answered&&!mixed&&(s.index===1||a.correct===false)?'<div class="worked stack"><strong>'+esc(u.tag)+'</strong><p>'+esc(u.idea)+'</p><p class="muted">'+esc(u.terms)+'</p></div>':'')+
   '</section><div class="bar">'+assistance+'</div>'+(!answered?btn('Jätan vahele','next','','plain'):'')+options+
   '<div class="bar">'+btn('Kõik teemad','menu','','plain')+intro+'</div>');
 }
 function finish(){
   if(!s.ended)s.ended=Date.now();s.updated=s.ended;
   for(const a of Object.values(s.work))if(a.at&&s.defer&&!a.review)a.review=s.ended;
   save();if(s)results();
 }
 function results(){
  const r=M.summary(s),mixed=s.unit==='mix';
  const pair=([a,b])=>a+' / '+b;
  const lines=[['Esmakordsel avamisel',r.fresh],['Varem avatud',r.repeat],['Neist hiljem uuel ülesandel',r.later],['Vihjega',r.help]].filter(x=>x[1][1]);
  const cards=s.ids.map((id,i)=>{
    const a=s.work[id],q=B.questions[id];
    if(!a||!a.at&&!a.revealed)return '<p class="muted">'+(i+1)+'. Vastamata</p>';
    return '<details data-review="'+id+'"><summary>'+(i+1)+'. '+(a.at?(a.correct?'Õige':'Vaata selgitust'):'Enesekontroll')+'</summary><p lang="'+(q.lang||'et')+'">'+esc(q.ask)+'</p>'+diagram(q.figure)+response(q,a)+'</details>';
  }).join('');
  const first=s.ids.find(id=>s.work[id]?.correct===false);
  const extra=first?M.get(B.questions[first].unitId):null;
  const next=B.units.find(u=>!state.sessions.some(x=>x.unit===u.id&&x.ended));
  show('<section class="panel stack"><span class="eyebrow">'+esc(title(s))+'</span><h1>'+(r.all[1]?'Õigeid vastuseid '+pair(r.all):'Harjutuse kokkuvõte')+'</h1>'+
    (mixed?lines.map(x=>'<p>'+x[0]+' · '+pair(x[1])+'</p>').join('')+'<p class="muted">Hilisem katse on uuel ülesandel vähemalt 72 tundi pärast sama teema harjutamist siin. Vihjega vastused võivad kuuluda ka teistesse rühmadesse.</p>':'<p>Kontrollisid oma vastuseid. Hiljem tasub proovida sama seost teises olukorras.</p>')+
    (s.ids.some(id=>!s.work[id]?.at&&!s.work[id]?.revealed)?btn('Jätkan vahelejäänud ülesannetest','return'):'')+
    (extra?btn('Võtan uuesti · '+extra.name,'unit',extra.id,'main'):next?btn('Proovin · '+next.name,'unit',next.id,'main'):'')+
    '<div class="row">'+btn('Veel kolm','mix',3)+btn('Valin teema','menu')+'</div>'+intro+'</section><section class="panel stack"><h2>Vastused ja selgitused</h2>'+cards+'</section>');
 }
 function advance(){
   if(s.index+1<s.ids.length){s.index++;visit();}else finish();
 }
 function noteDraft(target){
   if(!s||s.ended||!['choice','entry'].includes(target?.name))return;
   const a=s.work[s.ids[s.index]];
   if(a.at||a.revealed)return;
   a.draft=target.value;s.updated=Date.now();save();
 }
 area.addEventListener('input',e=>noteDraft(e.target));
 area.addEventListener('toggle',e=>{
   const id=e.target.dataset?.review;
   if(id&&e.target.open&&s?.work[id]){s.work[id].review=Date.now();save();}
 },true);
 area.addEventListener('submit',e=>{
   e.preventDefault();
   if(!s||s.ended)return;
   const input=e.target.querySelector('input:checked')||e.target.querySelector('input[name=entry]');
   if(input)noteDraft(input);
   if(!s)return;
   if(!M.submit(state,s)){
     const msg=area.querySelector('#invalid');
     if(msg)msg.textContent='Kontrolli kirjaviisi. Sisesta vastus ilma lisatekstita või võrdle lahendust paberil.';
     return;
   }
   save();if(!s)return;
   if(s.defer)advance();else draw();
 });
 area.addEventListener('click',e=>{
   const b=e.target.closest('button[data-do]');if(!b)return;
   const action=b.dataset.do,v=b.dataset.value;
   if(action==='export')return download();
   if(action==='menu')return menu();
   if(action==='unit')return openUnit(v);
   if(action==='mix')return start('mix',Number(v));
   if(action==='resume')return resume(v);
   if(s?.ended&&action==='return'){
     const i=s.ids.findIndex(id=>!s.work[id]?.at&&!s.work[id]?.revealed);
     if(i!==-1){s.ended=0;s.index=i;visit();}
     return;
   }
   if(!s||s.ended)return;
   if(action==='jump'){s.index=Number(v);visit();return;}
   if(action==='next')return advance();
   const a=s.work[s.ids[s.index]];
   if(a.at||a.revealed)return;
   if(action==='hint'||action==='reveal'){
     a.help=Date.now();s.updated=a.help;
     if(action==='reveal')a.revealed=true;
     save();if(s)draw();
   }
 });
 read();
 const params=new URLSearchParams(location.search);
 if(params.has('resume'))resume(params.get('resume'));
 else if(M.get(params.get('unit')))openUnit(params.get('unit'));
 else if(['3','6','12'].includes(params.get('mix')))start('mix',Number(params.get('mix')));
 else menu();
})();
