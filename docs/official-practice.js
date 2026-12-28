(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.OfficialPractice=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const DAY=86400000;
 const resources=[
  {id:'ielts',title:'Järgmine pikem võimalus: ametlik IELTS-i näidis',action:'Ava ametlik IELTS-i harjutus',href:'https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test',reason:'Proovi üht Academic Readingu või Listeningu osa enne vastuste vaatamist. Märgi, milline küsimusetüüp jäi raskeks. Kirjutamise ja rääkimise jaoks küsi oma vastusele tagasisidet.',note:'Vali üks osa, kui sul on rahulikum hetk. Siin saad alati jätkata lühiharjutustega; näidise tulemus ei ole ametlik IELTS-i band.'},
  {id:'sat',title:'Leia rahulik aeg ametlikuks SAT-i prooviks',action:'Vaata ametlikku SAT-i proovi',href:'https://satsuite.collegeboard.org/practice/practice-tests/bluebook',deviceHref:'https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices',reason:'Tee üks seni lahendamata ja läbi vaatamata Bluebooki täistest. Tulemuse oskuste ülevaade aitab valida järgmist harjutamist. Hoia teine test hilisemaks võrdluseks.',note:'Planeeri pikem katkestusteta aeg toetatud arvutis või sobivas iPadis. iPhone’is saad jätkata Õpitasku lühiharjutustega.'},
  {id:'science',title:'Tartu · füüsika ja keemia ajaga proov',action:'Avan TÜ eksamilehe',href:'https://sisu.ut.ee/arst-sisseastumiseksam/',reason:'Kui näidistöö on sulle uus, hoia see ajaga prooviks. Vali füüsika või keemia ja lahenda kogu selle aine näidistöö enne vastuste vaatamist.',note:'Kui oled mõnda ülesannet varem näinud, kasuta tööd harjutamiseks ja märgi see tulemuse juures tuttavaks. Kui praegu on vähe aega, jäta näidis hilisemaks.'},
  {id:'imat',title:'IMAT · täisproov inglise keeles',action:'Avan 2024. aasta IMAT-i arhiivi',href:'https://accessoprogrammato.mur.gov.it/2024/index.php?pag=IMT',reason:'Hoia uusimad seni nägemata testid ajaga täisproovideks. Kui mõni küsimus on juba tuttav, märgi see proovi juures. 2025. aasta bioloogiaküsimusi võib olla ka Õpitaskus.',note:'2024. aasta ametlikus failis on õiged vastused alati samal kohal. Täisprooviks vali kontrollitud variant, kus valikud on segatud. Kui sa pole kindel, jäta test hilisemaks.'},
  {id:'academic',title:'Tartu · akadeemilise testi näidis',action:'Avan TÜ näidise PDF-i',href:'https://ut.ee/sites/default/files/2023-02/Akadeemilise%20testi%20n%C3%A4idis%C3%BClesanded.pdf',answersHref:'https://ut.ee/sites/default/files/2023-03/Akadeemilise%20testi%20n%C3%A4idis%C3%BClesanded_vastused.pdf',reason:'Kui näidis on uus, ava see siis, kui saad kõik ülesanded korraga läbi teha. Võta aega ja vaata vastuseid alles lõpus.',note:'Tuttav näidis sobib kordamiseks. Näidis ei anna tervikliku adaptiivse testi tulemust ega vastuvõtupunkte.'}
 ];
 function satSuggestion(modules,now,{model,bank,prefs={},officialModel=root.SatOfficial}={}){
  if(!Number.isSafeInteger(now)||now<=0)return null;
  if([prefs.officialUntil,prefs.satUntil,prefs.official?.sat?.until].some(t=>Number.isSafeInteger(t)&&t>now))return null;
  const prior=officialModel?.stage(prefs,now)||'test';
  const stage=prior==='test'&&root.BaselineGuide?.logged(root,now).sat?'review':prior;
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
   const sample=id=>{
    const p=pref(id);
    if((Number.isSafeInteger(p.doneAt)&&p.doneAt>0&&p.doneAt<=now)||p.until>now)return null;
    return resources.find(r=>r.id===id)||null;
   };
   const today=model.day(now);
   if(phase.id==='spring')return sample('academic');
   if(phase.id==='science'&&today<='2027-07-05')return sample('science');
   if(phase.id==='italy'||(phase.id==='science'&&today>'2027-07-09'))return sample('imat');
   if(!['break','winter'].includes(phase.id))return null;
   const invitation=prefs.deferred?.sat>now?null:satSuggestion(modules,now,{model,bank,prefs,officialModel});
   if(phase.id==='break')return invitation;
   // The optional invitation rotates independently of the short study step.
   // Use local calendar days. Never infer completion from an opened resource.
   const week=Math.floor((Date.parse(today)-Date.parse('2027-01-04'))/(7*DAY));
   const id=['sat','science','imat','academic'][week%4];
   if(id!=='sat'){
    if(id==='science'){
     const saved=root.BaselineGuide?.logged(root,now);
     if(saved?.chemistry&&saved?.physics)return null;
    }
    return sample(id);
   }
   return invitation?.stage==='targets'?sample('academic'):invitation;
  }
  const sat=satSuggestion(modules,now,{model,bank,prefs,officialModel});
  if(sat)return sat;
  return resources.find(r=>eligible[r.id]&&!(Number.isSafeInteger(pref(r.id).doneAt)&&pref(r.id).doneAt>0&&pref(r.id).doneAt<=now)&&!(Number.isSafeInteger(pref(r.id).until)&&pref(r.id).until>now))||null;
 }
 return {resources,suggest,satSuggestion};
});
