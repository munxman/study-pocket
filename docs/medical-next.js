(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.MedicalNext=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const keys=['hendrik-ielts-v1','hendrik-chemistry-v1','hendrik-imat-bio-v1','hendrik-bio-basics-v1','hendrik-physics-v1','hendrik-maths-v1'];
 const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function choose(storage,currentKey,currentState,lang='et',now=Date.now(),deps=root){
  const fallback={href:'./index.html',label:lang==='en'?'My next study step':'Järgmine soovitus'};
  try{
   if(!deps.MedicalPlan||!deps.QuantEngine||!deps.ChemistryContent)return fallback;
   const modules={};
   for(const key of [...keys,'hendrik-video-practice-v1']){
    const value=key===currentKey?currentState:JSON.parse(storage.getItem(key)||'null');
    if(value!=null&&(!record(value)||!Array.isArray(value.sessions)))return fallback;
    if(value)modules[key]=value;
   }
   const chem=deps.QuantEngine.restore(modules['hendrik-chemistry-v1'],deps.ChemistryContent);
   const chemistry=deps.QuantEngine.recommendSkill(chem,deps.ChemistryContent,now);
   const chemistryAvailable=!!deps.QuantEngine.candidate(chem,deps.ChemistryContent,now);
   const prefs=JSON.parse((deps.localStorage||storage).getItem('opitasku-medical-guidance-v1')||'{}');
   const improvement=deps.IELTSImprovementModel,notebook=improvement?.read(deps.localStorage||storage);
   const ieltsState=modules['hendrik-ielts-v1'];
   const ieltsReview=notebook?.ok?improvement.choose(ieltsState,notebook.state,now):null;
   const ieltsReviewAt=notebook?.ok?improvement.latestCompletedAt(ieltsState,notebook.state,now):0;
   const next=deps.MedicalPlan.build(modules,now,{chemistry,chemistryAvailable,prefs:record(prefs)?prefs:{},ieltsReview,ieltsReviewAt,
    quant:deps.MedicalPlan.quantOptions?.(modules,now,deps),bank:deps.VIDEO_CONTENT,officialModel:deps.SatOfficial}).primary;
   if(!next||!/^\.\/[a-z0-9-]+\.html(?:[?#][a-z0-9_=&%#-]*)?$/i.test(next.href))return fallback;
   const labels=lang==='en'?{ielts:'Next: a short IELTS step',chemistry:'Next: one chemistry skill',biology:'Next: biology practice',physics:'Next: your physics step',maths:'Next: your maths step'}:{ielts:'Edasi: lühike IELTS-i samm',chemistry:'Edasi: üks keemiaoskus',biology:'Edasi: bioloogia',physics:'Edasi: pooleli füüsika',maths:'Edasi: pooleli matemaatika'};
   let label=labels[next.subject]||fallback.label;
   if(next.subject==='sat')label=lang==='en'?'Next: one SAT question':'Edasi: üks SAT-i ülesanne';
   if(next.section==='maths'||next.section==='english')label=(lang==='en'?'Next · ':'Edasi · ')+next.title;
   if(next.subject==='reasoning')label=lang==='en'?'Next: read and reason':'Edasi · loe ja järelda';
   if(next.kind==='quant-practice')label=lang==='en'?(next.subject==='physics'?'Next: physics':'Next: maths'):(next.subject==='physics'?'Edasi: füüsika':'Edasi: matemaatika');
   if(next.kind==='ielts-revision'){
    label=lang==='en'?'Feedback and one IELTS improvement':'Tagasiside ja üks IELTS-i parandus';
   }else if(next.subject==='ielts'&&['writing','speaking','reading','listening'].includes(next.skill)){
    const skill=next.skill[0].toUpperCase()+next.skill.slice(1);
    label=lang==='en'?'Next: a short IELTS '+skill+' step':'Edasi: lühike IELTS '+skill;
   }else if(next.kind==='resume'&&next.subject==='chemistry'){
    label=lang==='en'?'Continue your saved chemistry step':'Jätkan pooleli keemia sammu';
   }
   return {href:next.href,label};
  }catch{return fallback;}
 }
 return {choose};
});
