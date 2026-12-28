'use strict';
(()=>{
  const el=id=>document.getElementById(id);
  function install({guard,book,subject,showScope}){
    const reader=window.SatScreenshotReader,F=window.ResultFocus;
    if(!reader||!window.ResultReaderModel||!F)return;
    const files=el('photo-files'),message=el('photo-message'),stop=el('photo-stop'),exam=el('exam');
    const suggestion=el('photo-suggestion'),keep=el('photo-use'),go=el('photo-try');
    let task,tip=null;
    const prefilled=new Map();
    function cancel(){
      task?.abort();task=null;stop.hidden=true;files.value='';
    }
    function forget(){
      tip=null;suggestion.hidden=true;keep.checked=false;go.removeAttribute('href');
      el('photo-why').textContent='';
    }
    function reset(){
      cancel();forget();prefilled.clear();message.textContent='';
      for(const field of el('parts').querySelectorAll('[data-photo]'))delete field.dataset.photo;
      el('photo-hint').hidden=false;
      el('photo-hint').textContent=exam.value==='sat'?
        'Lisa ühe testi osaskoorid ja soovi korral „Knowledge and Skills”. Sobib kuni 4 pilti korraga.':
        'Jäta pildile osa nimetus, õigete ja kõigi ülesannete arv ning võimalusel veaga teema. Sobib kuni 4 pilti ühest proovist.';
    }
    function present(data){
      const lines=[],fields=[];
      let conflict=false;
      for(const [id,row] of Object.entries(data.results)){
        for(const [part,n] of Object.entries(row)){
          if(n==null)continue;
          const input=el(id+'-'+part);
          if(!input||!Number.isInteger(n))continue;
          if(input.value&&input.value!==String(n))conflict=true;
          fields.push({input,value:String(n)});
        }
      }
      // Never splice two sittings into a partially filled form. Each new
      // image selection is a separate proposal, even when some values match.
      const existing=[...el('parts').querySelectorAll('input')].filter(i=>i.value);
      if(existing.some(i=>!fields.some(f=>f.input===i))||conflict){
        message.textContent='Väljad on juba täidetud. Jätsin need alles. Uue pildi jaoks tühjenda numbriväljad või salvesta see proov.';return;
      }
      for(const {input,value} of fields){
        if(!input.value){input.value=value;input.dataset.photo='1';}
      }
      if(fields.length){
        showScope();
        lines.push('Kontrolli kuupäeva, mahtu ja loetud numbreid. Saad kõike parandada.');
        if(data.focus&&!el('focus').value){
          el('focus').value=data.focus;prefilled.set('focus',data.focus);
        }
        if(data.gap!=='none'&&el('gap').value==='none'){
          el('gap').value=data.gap;prefilled.set('gap',data.gap);
          el('gap').closest('details').open=true;
        }
        if(!data.target&&data.gap==='none')lines.push('Skoorist üksi ei selgu, milline teema vajab harjutamist.');
      }
      lines.push(...data.warnings);
      const t=data.target;
      if(t){
        tip=t;keep.checked=!t.external;
        el('photo-use-label').hidden=!!t.external;
        el('photo-why').textContent=(data.note?data.note+' · ':'')+'Esimene kontroll võiks olla „'+t.label+'”.'+
          (t.external?' Ava My Practice’is „Get Tailored Practice”.':'');
        go.textContent=t.external?'Avan My Practice’i':fields.length?'Proovin kohe tulemust salvestamata':'Proovin seda teemat';
        go.href=t.href;suggestion.hidden=false;
        if(t.external){go.target='_blank';go.rel='noreferrer noopener';}
        else go.removeAttribute('target');
      }
      if(t&&!fields.length)el('photo-import').append(suggestion);
      else el('error').before(suggestion);
      el('photo-hint').hidden=!!fields.length;
      message.textContent=lines.join(' ');
    }
    function clearAuto(except){
      for(const [id,value] of prefilled){
        if(id!==except&&el(id).value===value)el(id).value=id==='gap'?'none':'';
      }
      prefilled.clear();
    }
    function invalidate(e){
      if(e.target.matches('#parts input,#focus,#gap')){
        if(e.target.dataset.photo)delete e.target.dataset.photo;
        if(task||tip||prefilled.size){
          clearAuto(e.target.id);
          cancel();forget();message.textContent='Lähtun sinu parandustest. Numbrid saad ise üle vaadata.';
        }
      }
    }
    el('entry').addEventListener('input',invalidate);
    el('entry').addEventListener('change',invalidate);
    el('photo-select').addEventListener('click',()=>files.click());
    stop.addEventListener('click',()=>{cancel();message.textContent='Peatatud. Võid tulemuse ise lisada või edasi õppida.';});
    files.addEventListener('change',async()=>{
      const images=Array.from(files.files||[]);
      if(!images.length)return;
      cancel();forget();clearAuto();
      if(!guard())return;
      if(images.length>4){message.textContent='Vali korraga kuni neli pilti ühest proovist.';return;}
      const own=task=new AbortController(),pages=[],kind=exam.value,part=subject();
      stop.hidden=false;
      try{
        for(let i=0;i<images.length;i++){
          message.textContent='Loen pilti '+(i+1)+'/'+images.length+'… Võid alati edasi õppida.';
          const page=await reader.read(images[i],{signal:own.signal});
          if(task!==own||kind!==exam.value||!guard())return;
          pages.push(page);
        }
        present(F.analyse(window,pages,kind,part));
      }catch{
        if(task===own)message.textContent='Lugemine ei õnnestunud. Proovi selget JPG-, PNG- või WebP-pilti või sisesta tulemus ise. Esimene lugemine vajab internetti.';
      }finally{
        images.length=0;pages.length=0;
        if(task===own)cancel();
      }
    });
    function confirm(){
      if(!tip||(!keep.checked&&!tip.external))return null;
      const t=tip;
      try{if(!t.external&&guard())F.remember(window.localStorage,book,t,Date.now());}catch{/* The confirmed score is already safe. */}
      return t;
    }
    // A one-off exercise link never saves the score.
    go.addEventListener('click',e=>{
      if(!guard()){e.preventDefault();return;}
      confirm();
    });
    window.addEventListener('pagehide',()=>{if(task){cancel();message.textContent='Pildi lugemine peatati.';}});
    reset();el('photo-import').hidden=false;
    return {reset,confirm};
  }
  window.ResultPhoto={install};
})();
