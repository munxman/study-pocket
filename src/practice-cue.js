// Only a symbol code and check-in preferences persist. No session or answer history.
(function(root){
 'use strict';
 const KEY='opitasku.practice-symbol.v1',DAY=86400000;
 const symbols=['circle','diamond','square','triangle'];
 // Stable component order for saved designs. Never accept arbitrary text or SVG.
 const motifs=[
  'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20 M12 7l5 3.6-2 5.4H9l-2-5.4Z M12 7V2 M7 10.6 2.5 9 M17 10.6 21.5 9 M9 16l-3 4 M15 16l3 4',
  'M6 3h12v5c0 5-3 8-6 8S6 13 6 8Z M6 5H2q0 7 5 7 M18 5h4q0 7-5 7 M12 16v5 M7 21h10',
  'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10 M12 1v2.5 M12 20.5V23 M1 12h2.5 M20.5 12H23 M4.2 4.2 6 6 M18 18l1.8 1.8 M4.2 19.8 6 18 M18 6l1.8-1.8',
  'M2 9Q7 5 12 9T22 9 M2 14q5-4 10 0t10 0 M2 19q5-4 10 0t10 0',
  'M12 21C9 18 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-7 10-10 13Z',
  'M10 4Q11 12 19 13 11 14 10 22 9 14 1 13 9 12 10 4Z M19 2v6 M16 5h6'
 ];
 const colors=['#096257','#2555a1','#7e418d','#a44032','#895606'];
 const frames=[
  'M20 1a19 19 0 1 1 0 38a19 19 0 1 1 0-38',
  'M10 2h20q8 0 8 8v20q0 8-8 8H10q-8 0-8-8V10q0-8 8-8Z',
  'M20 1 37 10.5v19L20 39 3 29.5v-19Z',
  'M20 1Q29 5 37 5v11Q37 31 20 39 3 31 3 16V5Q11 5 20 1Z'
 ];
 const parts=[motifs,colors,frames];
 function decode(code){
  if(typeof code!=='string'||!/^own-[0-9]{3}$/.test(code))return null;
  const indexes=code.slice(4).split('').map(Number);
  return indexes.every((n,i)=>n<parts[i].length)?indexes:null;
 }
 const valid=s=>symbols.includes(s)||!!decode(s);
 function suggest(previous,component=-1,random=Math.random){
  const old=decode(previous);
  const indexes=parts.map((choices,i)=>{
   if(!old)return Math.floor(random()*choices.length);
   if(component>=0)return (old[i]+Number(component===i))%choices.length;
   return (old[i]+1+Math.floor(random()*(choices.length-1)))%choices.length;
  });
  return 'own-'+indexes.join('');
 }
 function create(storage,now=Date.now){
  let pending=null,active=null,finished=null;
  const reset=()=>{pending=active=finished=null;};
  function read(){
   try{
    const p=JSON.parse(storage.getItem(KEY));
    if(valid(p?.symbol)&&Number.isSafeInteger(p.afterDay)&&p.afterDay>=0&&[0,1,2].includes(p.quiet))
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
   if(!valid(symbol))return false;
   const p=read();
   if(!save({symbol,afterDay:p?.afterDay||0,quiet:p?.quiet||0}))return false;
   reset();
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
 if(typeof module==='object'&&module.exports){module.exports={KEY,create,decode,suggest};return;}
 // The original folded note and all study controls work without this enhancement.
 let cue;
 try{
  if(new URLSearchParams(root.location.search).has('demo'))return;
  cue=create(root.localStorage);
 }catch{return;}
 const et=document.documentElement.lang==='et';
 const t=(en,ee)=>et?ee:en;
 const names=t(['Circle','Diamond','Square','Triangle'],['Ring','Romb','Ruut','Kolmnurk']);
 const iconNames=t(['Football','Trophy','Sun','Waves','Heart','Stars'],['Jalgpall','Karikas','Päike','Lained','Süda','Tähed']);
 const colorNames=t(['Teal','Blue','Purple','Red','Ochre'],['Mereroheline','Sinine','Lilla','Punane','Ooker']);
 const frameNames=t(['Circle','Square','Hexagon','Shield'],['Ring','Ruut','Kuusnurk','Kilp']);
 const paths=['M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20','M12 1L23 12 12 23 1 12Z','M3 3H21V21H3Z','M12 2L23 21H1Z'];
 function mark(el,shape){
  const own=decode(shape);
  if(own){
   const [m,c,f]=own;
   el.innerHTML='<svg class="cue-badge" aria-hidden="true" focusable="false" width="36" height="36" viewBox="0 0 40 40">'+
    '<path fill="'+colors[c]+'" d="'+frames[f]+'"/>'+
    '<path transform="translate(2.4 2.4) scale(.88)" fill="none" stroke="#fff" stroke-opacity=".48" stroke-width=".7" d="'+frames[f]+'"/>'+
    '<path transform="translate(8 8)" fill="none" stroke="white" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" d="'+motifs[m]+'"/></svg>';
   return [iconNames[m],colorNames[c],frameNames[f]].join(' · ');
  }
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
  return b;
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
  const {panel,text,row,tools,note}=controls(host,'div');
  // Preview and tweak locally. Only an explicit keep can replace a symbol or arm a check-in.
  function make(p,keep){
   let draft=decode(p?.symbol)?p.symbol:suggest();
   panel.classList.add('cue-maker');
   row.replaceChildren();tools.replaceChildren();
   text.textContent=t('Like this one? Try another or change one detail.','Kas see sobib? Proovi teist või muuda üht detaili.');
   const preview=document.createElement('span'),art=document.createElement('span'),name=document.createElement('span');
   preview.className='cue-preview';
   preview.setAttribute('role','status');
   preview.append(art,name);row.append(preview);
   function show(){name.textContent=mark(art,draft);}
   function change(i){draft=suggest(draft,i);show();}
   show();
   const edits=document.createElement('div');
   edits.className='cue-edits';row.append(edits);
   const labels=t(['Icon','Colour','Shape'],['Ikoon','Värv','Kuju']);
   const descriptions=t(['Change icon','Change colour','Change shape'],['Muuda ikooni','Muuda värvi','Muuda kuju']);
   ['motif','color','frame'].forEach((key,i)=>{
    button(edits,key,labels[i],()=>change(i)).setAttribute('aria-label',descriptions[i]);
   });
   button(row,'shuffle',t('Try another','Proovin teist'),()=>change(-1));
   button(row,'keep',t('Save & use','Salvestan ja kasutan'),()=>keep(draft));
   button(tools,'back',t('Back to symbols','Tagasi märkide juurde'),()=>{
    draw(!!p);
    tools.querySelector('[data-cue="make"]').focus({preventScroll:true});
   });
   note.textContent=t('Only the symbol you save stays in this browser.','Siia brauserisse jääb ainult see märk, mille salvestad.');
   edits.firstElementChild.focus({preventScroll:true});
  }
  function draw(change=false){
   panel.classList.remove('cue-maker');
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
    const makeLabel=decode(p?.symbol)?t('Edit my symbol','Muudan oma märki'):t('Make my own symbol','Loon oma märgi');
    button(tools,'make',makeLabel,()=>make(p,use));
    if(p)button(tools,'cancel',t('Cancel','Tühista'),()=>draw());
    return;
   }
   if(armed){
    const selected=document.createElement('span');
    selected.className='cue-selected';
    const name=mark(selected,p.symbol);
    const own=decode(p.symbol);
    selected.append(own?iconNames[own[0]]:name);
    if(own){selected.setAttribute('role','img');selected.setAttribute('aria-label',name);}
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
