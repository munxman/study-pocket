(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.ResultFocus=api;
})(typeof window==='undefined'?null:window,()=>{
  'use strict';
  // This is a short-lived navigation preference. Never count it as a session,
  // keep the source image, or accept a destination supplied by OCR or storage.
  const units={
    moles:['chemistry','Moolarvutused'],redox:['chemistry','Redoksreaktsioonid'],
    organic:['chemistry','Orgaaniline keemia'],motion:['physics','Liikumisgraafikud'],
    forces:['physics','Jõud ja kiirendus']
  };
  function route(id,official){
    if(typeof id!=='string')return null;
    if(Object.hasOwn(units,id)){
      const [subject,label]=units[id];
      return {id,subject,label,href:'./science.html?unit='+id};
    }
    const topic=official?.TOPICS.find(t=>t.id===id);
    if(!topic)return null;
    return {id,subject:'sat',section:topic.section,label:topic.label,external:!topic.videoId,
      href:topic.videoId?'./sat.html?topic='+encodeURIComponent(id):'https://mypractice.collegeboard.org/dashboard'};
  }
  function analyse(win,pages,exam,subject){
    const proposal=win.ResultReaderModel.analyse({pages,exam,subject});
    const domains=exam==='sat'?win.SatResultModel?.analyse({pages}):null;
    const target=route(domains?.status==='ready'?domains.topicIds[0]:proposal.topic,win.SatOfficial);
    let note='';
    if(domains?.status==='ready'){
      const id=target?.section==='maths'?'math':'rw';
      if(proposal.results[id])proposal.focus=id;
      const d=domains.domains.find(x=>x.id===domains.domainIds[0]);
      if(d)note=d.label+' · '+(d.measure==='difficulty'?d.level:d.low+'–'+d.high);
    }else if(domains?.status==='ambiguous')proposal.warnings.push('Teematasemed polnud üheselt loetavad.');
    return {...proposal,target,note};
  }
  const key=(book,subject)=>'opitasku-result-focus:v1:'+subject+':'+book.guidanceKey;
  function remember(storage,book,target,now){
    if(!target||target.external)return false;
    book.guard();
    const k=key(book,target.subject),v=JSON.stringify({id:target.id,at:now});
    storage.setItem(k,v);
    return storage.getItem(k)===v;
  }
  function read(win,subject,modules,now){
    try{
      const book=win.PracticeLog.open(win.localStorage);
      const val=JSON.parse(win.localStorage.getItem(key(book,subject)));
      if(!Number.isSafeInteger(val?.at)||val.at<=0||val.at>now||now-val.at>=14*86400000)return null;
      const t=route(val.id,win.SatOfficial);
      if(!t||t.subject!==subject||t.external)return null;
      if(subject==='sat'){
        const rows=win.MedicalPlan.rows(modules['hendrik-video-practice-v1'],now);
        if(rows.some(a=>a.videoId===t.id&&a.kind==='video-practice'&&a.answeredAt>=val.at&&a.stage==='done'&&typeof a.correct==='boolean'))return null;
      }else{
        const state=win.ScienceModel.open(win.localStorage).state;
        for(const s of state.sessions){
          if(!s.ended)return null; // keep the saved science continuation first
          for(const [id,a] of Object.entries(s.work)){
            if(win.ScienceBank.questions[id]?.unitId===t.id&&a.at>=val.at&&a.at<=now)return null;
          }
        }
      }
      book.guard();
      return {...t,at:val.at};
    }catch{return null;}
  }
  function adjust(win,r,modules,now){
    if(!['chemistry-practice','quant-practice','sat-practice'].includes(r?.kind)||
      !['sat','physics','chemistry'].includes(r.subject)||r.href.includes('&skill='))return r;
    const t=read(win,r.subject,modules,now);
    if(!t||r.section&&t.section!==r.section)return r;
    return {...r,kind:'result-check',title:t.label,href:t.href,
      reason:'Proovitulemuse põhjal valitud teema. Proovi üht ülesannet ja vaata siis selgitust.'};
  }
  return {route,analyse,remember,read,adjust};
});
