'use strict';
(()=>{
  const M=window.PracticeLog,el=id=>document.getElementById(id);
  const form=el('entry'),exam=el('exam'),history=el('history'),saved=el('saved');
  const error=el('error'),warning=el('storage-warning');
  const options=values=>Object.entries(values).map(([v,label])=>new Option(label,v));
  const tag=(type,text)=>{const node=document.createElement(type);node.textContent=text;return node;};
  const link=(text,url)=>{const a=tag('a',text);a.href=url;return a;};
  for(const [k,v] of Object.entries(M.exams))exam.add(new Option(v.name,k));
  el('scope').append(...options(M.extent));
  el('seen').append(...options(M.familiarity));
  el('gap').append(...options(M.gaps));
  const requested=new URLSearchParams(location.search).get('exam');
  if(requested&&Object.hasOwn(M.exams,requested))exam.value=requested;
  const number=(id,label,hint)=>{
    const l=tag('label',label),input=document.createElement('input');
    input.type='text';input.inputMode='numeric';input.id=id;input.placeholder=hint;
    l.append(input);return l;
  };
  const draft=new Map();
  let active;
  function showFields(){
    const area=el('parts'),focus=el('focus');
    if(active)draft.set(active,{inputs:Array.from(area.querySelectorAll('input'),i=>[i.id,i.value]),focus:focus.value,gap:el('gap').value,seen:el('seen').value,scope:el('scope').value,timed:el('timed').checked,date:el('date').value});
    active=exam.value;
    const sat=active==='sat',parts=M.exams[active].parts;
    el('review').hidden=!sat;
    el('format').textContent=sat?'Lisa Bluebooki osaskoorid. Ühe osa puhul jäta teine tühjaks.':
      'Täida ainult tehtud osad. „Kokku” sisaldab ka vastamata ülesandeid. Tühjade arvu võid jätta märkimata.';
    area.replaceChildren();area.className=sat?'columns':'';
    focus.replaceChildren(new Option('Valin hiljem',''),...options(parts));
    for(const [id,title] of Object.entries(parts)){
      if(sat)area.append(number(id+'-score',title,'200–800'));
      else{
        const row=document.createElement('fieldset');
        row.append(tag('legend',title),number(id+'-right','Õiged','Arv'),number(id+'-total','Kokku','Arv'),number(id+'-blank','Tühjad','–'));
        area.append(row);
      }
    }
    const last=draft.get(active);
    el('date').max=M.day();el('date').value=last?.date??M.day();
    el('scope').value=last?.scope||'part';el('timed').checked=last?.timed||false;
    el('gap').value=last?.gap||'none';el('seen').value=last?.seen||'unknown';focus.value=last?.focus||'';
    for(const [k,v] of last?.inputs||[])el(k).value=v;
    error.textContent='';
  }
  function collect(){
    const results={};
    for(const k of Object.keys(M.exams[active].parts)){
      const get=field=>el(k+'-'+field).value.trim();
      results[k]=active==='sat'?{score:get('score')}:{right:get('right'),total:get('total'),blank:get('blank')};
    }
    return {exam:active,results,date:el('date').value,scope:el('scope').value,seen:el('seen').value,gap:el('gap').value,
      timed:el('timed').checked,focus:el('focus').value};
  }
  function report(card,item){
    const step=M.next(item);
    const detail=[M.extent[item.scope],item.seen==='unknown'?'':M.familiarity[item.seen],item.timed?'Ajapiiranguga':'',item.focus?M.exams[item.exam].parts[item.focus]:'',item.gap!=='none'?M.gaps[item.gap]:''].filter(Boolean).join(' · ');
    card.append(tag('p',detail),tag('strong',M.summary(item).join(' · ')),tag('p',step.tip),link(step.label,step.href));
  }
  let book;
  function stop(){
    history.hidden=saved.hidden=form.hidden=true;el('records').replaceChildren();saved.replaceChildren();form.reset();
    warning.textContent='Päevik pole selles brauseris praegu kättesaadav. Varasemad kirjed jäävad alles. Võid õppimist jätkata.';
    book=null;draft.clear();
  }
  function list(){
    if(!book)return;
    try{
      const data=book.list();
      warning.textContent=data.unreadable?'Mõni kirje ei avanenud. Algne salvestus jäi alles.':'';
      const box=el('records');box.replaceChildren();history.hidden=!data.items.length;
      for(const row of data.items){
        const d=document.createElement('details');
        d.append(tag('summary',row.date.split('-').reverse().join('.')+' · '+M.exams[row.exam].name));
        report(d,row);box.append(d);
      }
    }catch{stop();}
  }
  function guard(){
    if(!book)return false;
    try{book.guard();return true;}catch{stop();return false;}
  }
  exam.addEventListener('change',showFields);
  form.addEventListener('submit',e=>{
    e.preventDefault();if(!guard())return;
    let item;
    try{item=M.normalize(collect());}
    catch(err){error.textContent=err.message;return;}
    try{book.save(item,crypto.randomUUID());}
    catch{error.textContent='Proovi ei saanud salvestada. Sinu sisestus on siin alles ja saad ikka edasi õppida.';return;}
    draft.delete(active);active=null;showFields();form.hidden=true;
    const add=tag('button','Lisan veel ühe proovi');add.className='backup-secondary';add.type='button';
    add.addEventListener('click',()=>{form.hidden=false;saved.hidden=true;exam.focus();});
    saved.replaceChildren(tag('h2','Proov salvestatud siia brauserisse'));report(saved,item);
    if(item.exam==='sat'&&item.focus)saved.append(tag('br',''),link('Valin teema tulemuse pildi järgi','./sat-official.html'));
    saved.append(tag('br',''),add);saved.hidden=false;saved.focus();list();
  });
  el('export').addEventListener('click',()=>{
    if(!guard())return;
    try{
      const items=book.list().items;
      if(!items.length)return;
      const blob=new Blob([JSON.stringify({format:'practice-summary-v1',items},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=link('Minu proovid',url);
      a.download='minu-proovid-'+M.day()+'.json';document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{warning.textContent='Faili loomine ei õnnestunud. Proovid jäävad siia.';}
  });
  try{book=M.open(window.localStorage);showFields();form.hidden=false;list();}
  catch{stop();}
  window.addEventListener('storage',e=>{if(e.key===M.connection||e.key===null||e.key.startsWith('opitasku-practice-log:'))list();});
  window.addEventListener('pageshow',list);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)list();});
})();
