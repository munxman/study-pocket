// Only a neutral symbol and check-in preferences persist. No session or answer history.
(function(root){
 'use strict';
 const KEY='opitasku.practice-symbol.v1',DAY=86400000;
 const symbols=['circle','diamond','square','triangle'];
 function create(storage,now=Date.now){
  let pending=null,active=null,finished=null;
  const reset=()=>{pending=active=finished=null;};
  function read(){
   try{
    const p=JSON.parse(storage.getItem(KEY));
    if(symbols.includes(p?.symbol)&&Number.isSafeInteger(p.afterDay)&&p.afterDay>=0&&[0,1,2].includes(p.quiet))
     return {symbol:p.symbol,afterDay:p.afterDay,quiet:p.quiet};
   }catch{}
   return null;
  }
  function save(p){
   try{storage.setItem(KEY,JSON.stringify(p));return true;}catch{return false;}
  }
  function forget(){
   reset();
   try{storage.removeItem(KEY);return true;}catch{return false;}
  }
  function choose(symbol){
   reset();
   if(!symbols.includes(symbol))return false;
   const p=read();
   if(!save({symbol,afterDay:p?.afterDay||0,quiet:p?.quiet||0}))return false;
   pending={symbol,at:now()};
   return true;
  }
  function toggle(){
   const p=read();
   if(!p)return false;
   return save({...p,quiet:p.quiet===2?0:2});
  }
  function start(id){
   const use=pending;
   reset();
   if(!use||!id)return;
   const age=now()-use.at;
   if(age>=0&&age<10*60000)active={id,symbol:use.symbol};
  }
  function complete(id){
   const attempt=active;
   reset();
   if(id&&attempt?.id===id)finished=attempt;
  }
  // Consume the one-shot invitation only after the actual local result has rendered.
  function offer(id){
   const attempt=finished;
   finished=null;
   if(!id||attempt?.id!==id)return null;
   const p=read(),day=Math.floor(now()/DAY);
   if(p?.symbol!==attempt.symbol||p.quiet===2||day<p.afterDay)return null;
   p.afterDay=day+5;
   if(!save(p))return null;
   let open=true;
   return answer=>{
   if(!open)return;
    open=false;
    const latest=read();
    if(!latest||latest.symbol!==p.symbol||latest.afterDay!==p.afterDay||latest.quiet!==p.quiet)return;
    if(answer==='skip')return;
    if(!['helped','same','distracted','off'].includes(answer))return;
    const quiet=answer==='off'?2:answer==='distracted'?p.quiet+1:0;
    return save({...p,quiet})?quiet:null;
   };
  }
  return {read,choose,forget,toggle,start,complete,offer,reset,armed:()=>pending?.symbol};
 }
 if(typeof module==='object'&&module.exports){module.exports={KEY,create};return;}
 // The original folded note and all study controls work without this enhancement.
 let cue;
 try{
  if(new URLSearchParams(root.location.search).has('demo'))return;
  cue=create(root.localStorage);
 }catch{return;}
 const et=document.documentElement.lang==='et';
 const t=(en,ee)=>et?ee:en;
 const names=t(['Circle','Diamond','Square','Triangle'],['Ring','Romb','Ruut','Kolmnurk']);
 const paths=['M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20','M12 1L23 12 12 23 1 12Z','M3 3H21V21H3Z','M12 2L23 21H1Z'];
 function mark(el,shape){
  const i=symbols.indexOf(shape);
  el.innerHTML='<svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
  return names[i];
 }
 function button(row,action,label,handler,shape){
  const b=document.createElement('button');
  b.type='button';b.dataset.cue=action;
  if(shape)b.setAttribute('aria-label',(label?label+' · ':'')+mark(b,shape));
  b.append(label);
  b.addEventListener('click',e=>{e.stopPropagation();handler();});
  row.append(b);
 }
 function controls(host,tag){
  const panel=document.createElement(tag);
  panel.className='practice-cue';
  const text=document.createElement('p'),row=document.createElement('div'),tools=document.createElement('div'),note=document.createElement('p');
  text.setAttribute('role','status');
  row.className='cue-row';tools.className='cue-tools';note.className='cue-note';
  panel.append(text,row,tools,note);host.append(panel);
  return {panel,text,row,tools,note};
 }
 const unavailable=t('Couldn’t save that in this browser. You can keep practising.','Seda valikut ei saanud brauseris salvestada. Võid edasi õppida.');
 let prompt=null;
 function reset(){
  cue.reset();
  prompt?.panel.remove();
  prompt=null;
 }
 function addHint(host){
  if(host.querySelector('.cue-hint'))return;
  const hint=document.createElement('details'),label=document.createElement('summary'),example=document.createElement('p');
  hint.className='cue-hint';
  label.textContent=t('Need an idea?','Soovid vihjet?');
  example.textContent=t('Maybe a great pass in a game, a shared laugh or a quiet view. What could you see or hear? One detail is enough.','Võib-olla mõni hea sööt mängus, ühine naer või ilus vaade. Mida sa siis nägid või kuulsid? Ühest detailist piisab.');
  hint.append(label,example);
  host.append(hint);
 }
 function mount(host){
  if(!host||host.querySelector('.practice-cue'))return;
  if(prompt)reset();
  addHint(host);
  const {text,row,tools,note}=controls(host,'div');
  function draw(change=false){
   const p=cue.read(),armed=p&&cue.armed()===p.symbol;
   row.replaceChildren();tools.replaceChildren();
   text.textContent=change||!p?
    t('Tap a symbol to remind you of that moment for this practice.','Vali märk, mis sulle seda hetke enne harjutust meenutab.'):
    armed?t('Ready. Now focus on the first instruction.','Valmis. Nüüd keskendu esimesele juhisele.'):
    t('Want to use your symbol this time?','Kas soovid seekord oma märki kasutada?');
   note.textContent=t('Only the symbol and settings stay in this browser. Your memory is yours alone.','Siia brauserisse jäävad vaid märk ja seaded. Mälestus jääb sulle.');
   if(!p)note.textContent+=t(' Sometimes you can say if it helped.',' Vahel saad öelda, kas see aitas.');
   const use=s=>{if(cue.choose(s))draw();else text.textContent=unavailable;};
   if(!p||change){
    for(const s of symbols)button(row,s,'',()=>use(s),s);
    if(p)button(tools,'cancel',t('Cancel','Tühista'),()=>draw());
    return;
   }
   if(armed){
    const selected=document.createElement('span');
    selected.className='cue-selected';
    const name=mark(selected,p.symbol);
    selected.append(name);
    row.append(selected);
    button(row,'undo',t('Undo','Võta tagasi'),()=>{cue.reset();draw();});
   }
   else button(row,'use',t('Use this time','Kasutan seekord'),()=>use(p.symbol),p.symbol);
   button(tools,'change',t('Change','Muudan'),()=>draw(true));
   button(tools,'forget',t('Forget symbol','Kustutan märgi'),()=>cue.forget()?draw():text.textContent=unavailable);
   button(tools,'toggle',p.quiet===2?t('Allow check-ins','Luba jälle küsida'):t('Turn off check-ins','Ära küsi enam'),()=>cue.toggle()?draw():text.textContent=unavailable);
  }
  draw();
 }
 function check(host,id){
  if(!host)return;
  // A normal progress merge can repaint the same result. Keep the same invitation.
  if(prompt?.id===id){host.append(prompt.panel);return;}
  if(prompt)reset();
  const answer=cue.offer(id);
  if(!answer)return;
  const {panel,text,row,tools,note}=controls(host,'aside');
  prompt={id,panel};
  panel.dataset.cueCheck='';
  text.textContent=t('Did remembering that moment help you focus?','Kas oma hetke meenutamine aitas sul keskenduda?');
  note.textContent=t('Optional. Your choice only adjusts check-ins in this browser.','Soovi korral. Valik mõjutab ainult selle brauseri küsimusi.');
  function respond(option){
   if(prompt?.panel!==panel)return;
   prompt=null;
   const quiet=answer(option);
   if(option==='skip'){panel.remove();return;}
   row.replaceChildren();tools.remove();note.remove();
   text.textContent=quiet===null?unavailable:quiet===2?
    t('Check-ins are off. You can turn them back on before practice.','Rohkem ei küsi. Soovi korral saad küsimuse enne harjutust uuesti sisse lülitada.'):
    option==='distracted'?t('You can leave it out next time.','Järgmine kord võid selle vahele jätta.'):
    t('Thanks.','Aitäh!');
  }
  button(row,'helped',t('It helped','Aitas'),()=>respond('helped'));
  button(row,'same',t('No difference','Ei muutnud midagi'),()=>respond('same'));
  button(row,'distracted',t('It distracted me','Pigem segas'),()=>respond('distracted'));
  button(tools,'skip',t('Skip','Jätan vahele'),()=>respond('skip'));
  button(tools,'off',t('Don’t ask again','Ära küsi enam'),()=>respond('off'));
 }
 function refresh(){
  reset();
  document.querySelectorAll('[data-cue-check], [data-before-practice] .practice-cue').forEach(el=>el.remove());
  mount(document.querySelector('[data-before-practice]'));
 }
 const optional=fn=>(...args)=>{try{fn(...args);}catch{cue.reset();prompt=null;}};
 root.addEventListener('pagehide',optional(reset));
 root.addEventListener('pageshow',optional(e=>{if(e.persisted)refresh();}));
 root.addEventListener('storage',optional(e=>{if(e.key===KEY||e.key===null)refresh();}));
 root.PracticeCue={start:optional(cue.start),complete:optional(cue.complete),reset:optional(reset),mount:optional(mount),check:optional(check)};
})(typeof window!=='undefined'?window:null);
