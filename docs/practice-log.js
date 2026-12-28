'use strict';
(()=>{
  const M=window.PracticeLog,el=id=>document.getElementById(id);
  const form=el('entry'),exam=el('exam'),history=el('history'),saved=el('saved');
  const changed=()=>window.dispatchEvent(new Event('paired-work-changed'));
  const error=el('error'),warning=el('storage-warning');
  const options=values=>Object.entries(values).map(([v,label])=>new Option(label,v));
  const tag=(type,text)=>{const node=document.createElement(type);node.textContent=text;return node;};
  const link=(text,url)=>{const a=tag('a',text);a.href=url;return a;};
  for(const [k,v] of Object.entries(M.exams))exam.add(new Option(v.name,k));
  el('seen').append(...options(M.familiarity));
  el('gap').append(...options(M.gaps));
  const params=new URLSearchParams(location.search),requested=params.get('exam');
  const pick=params.get('baseline');
  const guided=requested==='sat'&&pick==='sat'||requested==='science'&&['chemistry','physics'].includes(pick);
  if(requested&&Object.hasOwn(M.exams,requested))exam.value=requested;
  const number=(id,label,hint)=>{
    const l=tag('label',label),input=document.createElement('input');
    input.type='text';input.inputMode='numeric';input.id=id;input.placeholder=hint;
    l.append(input);return l;
  };
  const draft=new Map();
  let photo,active,initial=guided,showBoth=false;
  function showFields(){
    const area=el('parts'),focus=el('focus');
    if(active)draft.set(active,{inputs:Array.from(area.querySelectorAll('input'),i=>[i.id,i.value]),focus:focus.value,gap:el('gap').value,seen:el('seen').value,scope:el('scope').value,timed:el('timed').checked,date:el('date').value});
    photo?.reset();active=exam.value;
    el('scope').replaceChildren(...options(M.scopes(active)));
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
    // Preselect only the form and subject. Timing, familiarity and results
    // are always explicit. Changing forms restores the actual draft.
    if(initial && !last){
      initial=false;
      el('scope').value=sat?'full':'subject';
      el('seen').closest('details').open=true;
    }
    el('date').max=M.day();el('date').value=last?.date??M.day();
    if(last)el('scope').value=last.scope;
    el('timed').checked=last?.timed||false;
    el('gap').value=last?.gap||'none';el('seen').value=last?.seen||'unknown';if(last)focus.value=last.focus;
    for(const [k,v] of last?.inputs||[])el(k).value=v;
    showScope();
    error.textContent='';
  }
  function showScope(){
    const subject=active==='science'&&el('scope').value==='subject';
    const guidedScience=active==='science'&&requested==='science'&&guided;
    const isolate=guidedScience && !showBoth && el('scope').value!=='full';
    const toggle=el('both-subjects');
    toggle.hidden=!isolate;
    for(const field of el('parts').querySelectorAll('fieldset')){
      const id=field.querySelector('input').id.split('-')[0];
      // Never hide or discard anything the learner has already typed.
      field.hidden=isolate&&id!==pick&&![...field.querySelectorAll('input')].some(i=>i.value!=='');
      if(!field.hidden&&id!==pick)toggle.hidden=true;
    }
    if(active==='science'){
      el('format').textContent=subject?
        'Loenda ülesandeid, mitte punkte. Kui tegid ainult osa või jõudsid 60 minutiga poole peale, vali „Üks osa või valik”.':
        'Sisesta kontrollitud ülesannete arv, mitte punktid. Arvesta ka tühje vastuseid. Kui tulemus pole teada, võid selle hiljem lisada.';
    }
  }
  el('scope').addEventListener('change',showScope);
  el('both-subjects').addEventListener('click',()=>{showBoth=true;showScope();});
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
    const detail=[M.scopes(item.exam)[item.scope],item.seen==='unknown'?'Varasem kokkupuude teadmata':M.familiarity[item.seen],item.timed?'Ajapiiranguga':'Aega pole märgitud',item.focus?M.exams[item.exam].parts[item.focus]:'',item.gap!=='none'?M.gaps[item.gap]:''].filter(Boolean).join(' · ');
    card.append(tag('p',detail),tag('strong',M.summary(item).join(' · ')),tag('p',step.tip),link(step.label,step.href));
  }
  let book,pending=null,sequence=0;
  const restore=el('restore'),fileInput=el('restore-file'),status=el('restore-status'),actions=el('restore-actions');
  function clearPreview(message=''){
    sequence++;pending=null;actions.hidden=true;fileInput.value='';status.textContent=message;
  }
  function stop(){
    restore.hidden=true;clearPreview();
    history.hidden=saved.hidden=form.hidden=true;el('records').replaceChildren();saved.replaceChildren();form.reset();
    warning.textContent='Päevik pole selles brauseris praegu kättesaadav. Varasemad kirjed jäävad alles. Võid õppimist jätkata.';
    book=null;draft.clear();photo?.reset();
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
    try{book.save(item,crypto.randomUUID());changed();}
    catch{error.textContent='Proovi ei saanud salvestada. Sinu sisestus on siin alles ja saad ikka edasi õppida.';return;}
    const target=photo?.confirm();
    draft.delete(active);active=null;showBoth=true;showFields();form.hidden=true;
    const add=tag('button','Lisan veel ühe proovi');add.className='backup-secondary';add.type='button';
    add.addEventListener('click',()=>{form.hidden=false;saved.hidden=true;exam.focus();});
    saved.replaceChildren(tag('h2','Proov salvestatud'));report(saved,item);
    if(target){
      const a=link('Proovin · '+target.label,target.href);a.className='backup-primary';
      if(target.external){a.target='_blank';a.rel='noopener noreferrer';}
      saved.insertBefore(a,saved.querySelector('a'));
    }
    if(!target&&item.exam==='sat'&&item.focus)saved.append(tag('br',''),link('Valin teema tulemuse pildi järgi','./sat-official.html'));
    if(!target&&(item.exam==='science'||item.exam==='sat')){
      saved.append(tag('p','Tulemus on sinu enda märgitud. Vali üks keeruline koht ja proovi seda enne selgituse vaatamist uuesti.'),link('Tagasi õppima','./index.html'));
    }
    saved.append(tag('br',''),add);saved.hidden=false;saved.focus();list();
  });
  el('export').addEventListener('click',()=>{
    if(!guard())return;
    try{
      const {text,unreadable}=book.exportFile();
      if(unreadable)warning.textContent='Failis on ainult loetavad kirjed. Siia jäi avamata kirjeid ('+unreadable+'). Hoia selle brauseri andmed alles.';
      const blob=new Blob([text],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=link('Minu proovid',url);
      a.download='minu-proovid-'+M.day()+'.json';document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{warning.textContent='Faili loomine ei õnnestunud. Proovid jäävad siia.';}
  });
  fileInput.addEventListener('change',async()=>{
    const file=fileInput.files[0];
    clearPreview();
    if(!file||!guard())return;
    if(file.size>M.fileLimit){status.textContent='See fail on suurem kui 16 MB. Vali oma proovitulemuste fail.';return;}
    const ticket=sequence;
    status.textContent='Kontrollin faili…';
    try{
      const text=await file.text();
      if(ticket!==sequence||!guard())return;
      const data=book.preview(text);
      const parts=Object.entries(data.counts).map(([id,count])=>M.exams[id].name+' ('+count+')');
      const message=['Uusi proove '+data.newCount+'. Juba siin '+data.existing+'.'];
      if(parts.length)message.push(parts.join(', ')+'.');
      if(data.rejected)message.push('Kontrollimata kirjeid '+data.rejected+'. Need jäävad ainult algfaili. Hoia fail alles.');
      if(data.newCount){
        message.push(book.paired?'Lisan proovid praeguse ühenduse päevikusse ja sünkroonin need kontoga.':'Lisan proovid ainult selle ühendamata brauseri päevikusse.');
        pending=data;actions.hidden=false;
      }
      status.textContent=message.join('\n');
    }catch{
      if(ticket===sequence&&guard())clearPreview('See fail ei avanenud. Vali Õpitasku proovitulemuste JSON-fail. Praegused kirjed jäid alles.');
    }
  });
  el('restore-cancel').addEventListener('click',()=>{clearPreview('Ühtegi kirjet ei lisatud.');fileInput.focus();});
  restore.addEventListener('toggle',()=>{if(!restore.open)clearPreview();});
  el('restore-confirm').addEventListener('click',async()=>{
    if(!pending||!guard())return;
    const plan=pending;
    clearPreview('Lisan proove…');
    const ticket=sequence;
    const apply=()=>{
      if(ticket!==sequence||!guard())return;
      const {added,remaining}=plan.confirm();
      if(added)changed();
      let message='Lisatud proove '+added+'. Varasemad kirjed jäid alles.';
      if(remaining)message+=' Lisamata jäi '+remaining+'. Hoia fail alles ja proovi uuesti. Juba lisatud proove ei dubleerita.';
      if(plan.rejected)message+=' Kontrollimata kirjeid '+plan.rejected+'. Need jäid algfaili. Hoia see alles.';
      clearPreview(message);list();
    };
    try{
      // Recheck the file against the current store inside the lock. A second
      // tab restoring the same file will then see all entries just imported.
      if(navigator.locks?.request)await navigator.locks.request('opitasku-practice-restore',apply);
      else apply();
    }catch{
      if(ticket===sequence&&guard()){clearPreview('Taastamine jäi pooleli. Hoia fail alles ja vali see uuesti.');list();}
    }
  });
  try{book=M.open(window.localStorage);showFields();form.hidden=false;restore.hidden=false;list();}
  catch{stop();}
  try{
    if(book)photo=window.ResultPhoto?.install({guard,book,showScope,
      subject:()=>active==='science'&&!el('both-subjects').hidden?pick:''});
  }catch{el('photo-import').hidden=true;}
  window.addEventListener('paired-work-received',list);
  window.addEventListener('storage',e=>{if(e.key===M.connection||e.key===null||e.key.startsWith('opitasku-practice-log:'))list();});
  window.addEventListener('pageshow',list);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)list();});
})();
