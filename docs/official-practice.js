(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.OfficialPractice=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const DAY=86400000;
 const resources=[
  {id:'ielts',title:'Järgmine pikem võimalus: ametlik IELTS-i näidis',action:'Ava ametlik IELTS-i harjutus',href:'https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test',reason:'Proovi üht Academic Readingu või Listeningu osa enne vastuste vaatamist. Märgi, milline küsimusetüüp jäi raskeks. Kirjutamise ja rääkimise jaoks küsi oma vastusele tagasisidet.',note:'Vali üks osa, kui sul on rahulikum hetk. Siin saad alati jätkata lühiharjutustega; näidise tulemus ei ole ametlik IELTS-i band.'},
  {id:'sat',title:'Leia rahulik aeg ametlikuks SAT-i prooviks',action:'Vaata ametlikku SAT-i proovi',href:'https://satsuite.collegeboard.org/practice/practice-tests/bluebook',deviceHref:'https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices',reason:'Tee üks seni lahendamata ja läbi vaatamata Bluebooki täistest. Tulemuse oskuste ülevaade aitab valida järgmist harjutamist. Hoia teine test hilisemaks võrdluseks.',note:'Planeeri pikem katkestusteta aeg toetatud arvutis või sobivas iPadis. iPhone’is saad jätkata Õpitasku lühiharjutustega.'},
  {id:'academic',title:'Tartu varuvariandiks: proovi üht ametlikku näidist',action:'Ava TÜ näidisülesanded',href:'https://ut.ee/sites/default/files/2023-02/Akadeemilise%20testi%20n%C3%A4idis%C3%BClesanded.pdf',answersHref:'https://ut.ee/sites/default/files/2023-03/Akadeemilise%20testi%20n%C3%A4idis%C3%BClesanded_vastused.pdf',reason:'Alusta ühest tabeli või diagrammi ülesandest. Lahenda ise, siis võrdle vastusega ja vaata, milline arutlussamm vajas abi.',note:'See on näidis, mitte terve adaptiivne test ega vastuvõtupunktide hinnang. Vastuseid vaata pärast oma katset.'}
 ];
 function satSuggestion(modules,now,{model,bank,prefs={},officialModel=root.SatOfficial}={}){
  if(!Number.isSafeInteger(now)||now<=0)return null;
  if([prefs.officialUntil,prefs.satUntil,prefs.official?.sat?.until].some(t=>Number.isSafeInteger(t)&&t>now))return null;
  const stage=officialModel?.stage(prefs,now)||'test';
  const phase=model?.season?.(model.day(now));
  if(stage==='test'&&!['break','winter'].includes(phase?.id)&&!model?.satPrompt(modules,bank,now,prefs))return null;
  const base={...resources.find(r=>r.id==='sat'),href:'./sat-official.html',local:true,stage,deviceHref:undefined};
  if(stage==='review')return {...base,title:'SAT-i proov tehtud? Võtame tulemusest järgmise sammu',action:'Lisan tulemuse ekraanipildi',reason:'Lisa My Practice’i teemade ülevaate ekraanipilt. Äpp loeb näidud sinu seadmes ja valib järgmise lühikese kontrolli; teemasid ei pea ise välja mõtlema.',note:'Ainult koguskoorist ei piisa. Ametlik Get Tailored Practice kasutab sinu Bluebooki vastuseid.'};
  if(stage==='targets'&&officialModel?.getReview(prefs,now)?.source==='unverified_sat_screenshot')return {...base,title:'Järgmine SAT-i kontroll tulemuse pildi põhjal',action:'Ava minu SAT-i järgmine samm',reason:'Äpp valis pildilt loetud teematasemete põhjal harjutussuuna. Sinu järgmine vastus aitab täpsustada, mida harjutada.',note:'Pildilt loetud kokkuvõte ei tõenda täpset puudujääki ega eksamivalmidust. Võid alati valida teise aine.'};
  if(stage==='targets')return {...base,title:'Jätkan SAT-i tulemuse järgi valitud teemasid',action:'Ava minu SAT-i järgmine samm',reason:'Lühiharjutused lähtuvad teemadest, mille sa tulemuse ülevaatest valisid. Ametlik Get Tailored Practice kasutab sinu Bluebooki vastuseid.',note:'Need on sinu valitud harjutussuunad, mitte kinnitatud oskuse või eksamivalmiduse hinnang.'};
  return {...base,title:phase?'Bluebook · SAT-i täisproov ja tulemused':base.title,action:'Vaata SAT-i proovi ja järgmist sammu'};
 }
 function suggest(modules,now,{model,bank,prefs={},officialModel=root.SatOfficial,focus=null}={}){
  if(!model||!Number.isSafeInteger(now)||now<=0)return null;
  const valid=key=>model.rows(modules[key],now);
  const english=valid('hendrik-ielts-v1').filter(a=>model.completed(a,true));
  const recent=items=>items.some(a=>a.completedAt>=now-7*DAY);
  const production=english.filter(a=>['writing','speaking'].includes(a.kind));
  const chemistry=valid('hendrik-chemistry-v1').filter(a=>model.completed(a));
  const eligible={ielts:recent(production),academic:recent(production)&&recent(chemistry)};
  // One optional invitation at a time. Familiarity is a navigation cue, never
  // a readiness threshold or a prerequisite to accessing the official links.
  const pref=id=>prefs.official?.[id]||{};
  if(Number.isSafeInteger(prefs.officialUntil)&&prefs.officialUntil>now)return null;
  // The near-term IELTS priority changes the optional home invitation only.
  // It never removes SAT/UT resources, marks a test done or starts a timed test.
  if(focus?.subject==='ielts'){
   const p=pref('ielts');
   if(Number.isSafeInteger(p.doneAt)&&p.doneAt>0&&p.doneAt<=now||Number.isSafeInteger(p.until)&&p.until>now)return null;
   return resources.find(r=>r.id==='ielts');
  }
  // Keep one optional card and today's medical-study priorities unchanged.
  // A qualifying SAT invitation or its result review must not be starved by
  // an undismissed IELTS external-test invitation.
  const phase=model.season?.(model.day(now));
  if(phase){
   const academic=resources.find(r=>r.id==='academic'),p=pref('academic');
   const offerTartu=!((Number.isSafeInteger(p.doneAt)&&p.doneAt>0&&p.doneAt<=now)||p.until>now);
   if(phase.id==='spring'&&offerTartu)return academic;
   if(!['break','winter','spring'].includes(phase.id))return null;
   if(prefs.deferred?.sat>now)return null;
   const invitation=satSuggestion(modules,now,{model,bank,prefs,officialModel});
   if(phase.id==='winter'&&offerTartu&&invitation?.stage==='targets')return academic;
   return invitation;
  }
  const sat=satSuggestion(modules,now,{model,bank,prefs,officialModel});
  if(sat)return sat;
  return resources.find(r=>eligible[r.id]&&!(Number.isSafeInteger(pref(r.id).doneAt)&&pref(r.id).doneAt>0&&pref(r.id).doneAt<=now)&&!(Number.isSafeInteger(pref(r.id).until)&&pref(r.id).until>now))||null;
 }
 return {resources,suggest,satSuggestion};
});
