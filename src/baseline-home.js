// Optional January guide, independent of the primary study action and timers.
(() => {
  'use strict';
  const G=window.BaselineGuide, M=window.PracticeLog, S=window.SatOfficial;
  const byId=id=>document.getElementById(id);
  const panel=byId('baseline-guide'), summary=byId('baseline-summary'), body=byId('baseline-content');
  const slot=byId('baseline-slot'), library=byId('baseline-library');
  if (!G || !M || !S || !panel || !summary || !body || !slot || !library) return;
  const subjects={
    sat:{name:'SAT', hint:'Bluebook · arvutis või iPadis', log:'./practice-log.html?exam=sat&baseline=sat'},
    chemistry:{name:'Keemia', hint:'TÜ näidistöö · 60 min',
      pdf:'https://sisu.ut.ee/wp-content/uploads/sites/900/231208Keemia_sisseastumiseksam_naidistoo_EST.pdf',
      sheet:'https://sisu.ut.ee/wp-content/uploads/sites/900/Perioodilisusetabel_Lahustuvusetabel_EST.pdf',
      sheetName:'Keemiatabelid', review:'https://sisu.ut.ee/arst-sisseastumiseksam/keemia-sisseastumiseksam/',
      tip:'Vali üks kõhklus. Kontrolli näiteks, kas kasutasid võrrandi kordajaid või ainete masse.'},
    physics:{name:'Füüsika', hint:'TÜ näidistöö · 60 min',
      pdf:'https://sisu.ut.ee/wp-content/uploads/sites/748/Fuusika-eksam-2023.pdf',
      sheet:'https://sisu.ut.ee/wp-content/uploads/sites/748/Fuusika_valemite_leht.pdf',
      sheetName:'Valemileht', review:'https://sisu.ut.ee/arst-sisseastumiseksam/fuusika-sisseastumiseksam/',
      tip:'Vali üks kõhklus. Mis suurust küsiti ja milline seos selle annab? Kontrolli ühikut.'}
  };
  const make=(tag,text,cls='')=>{
    const el=document.createElement(tag);el.className=cls;
    if (text) el.textContent=text;
    return el;
  };
  function link(label,href,primary=false) {
    const a=make('a',label,primary?'baseline-action':'');a.href=href;
    if (href.startsWith('https://')) { a.target='_blank'; a.rel='noopener noreferrer'; }
    return a;
  }
  function button(label,fn) {
    const b=make('button',label);b.type='button';b.addEventListener('click',fn);return b;
  }
  const muted=text=>make('p',text,'backup-muted');
  function science(id,info,review) {
    const paper=make('details'), label=make('summary','Näidistöö ja abivahendid');
    paper.append(label,make('p','Ava töö siis, kui sul on terve tund. Võta paber, pliiats ja kalkulaator. Jäta isikukood tühjaks.'),
      link(info.sheetName+' · PDF',info.sheet),link('Avan näidistöö · PDF',info.pdf,true));
    const note=id==='physics'?'Näidises on 35 küsimust, päriseksamil 20–25. ':'';
    paper.append(muted(note+'Märgi 60 minuti järel, kuhu jõudsid. Võid ülejäänu hiljem lõpetada. Kontrolli vastuseid alles lõpus.'));
    if (!review) paper.open=true;
    return paper;
  }
  let selected, scope, lastDay, fingerprint;
  function refresh(force=false) {
    const now=Date.now(), day=M.day(now);
    lastDay=day;
    if (!G.active(day)) {panel.hidden=true; panel.open=false; selected=null; fingerprint=null;return;}
    let log, data={}, prefs={}, local={}, valid=false;
    try {
      log=M.open(localStorage);
      data=G.records(log,now);
      prefs=JSON.parse(localStorage.getItem(S.PREF_KEY)??'{}');
      local=G.readChoices(localStorage,log.guidanceKey);
      valid=!!prefs && typeof prefs==='object' && !Array.isArray(prefs);
    } catch { /* No storage repair or guessing a new account. */ }
    if (scope!==log?.guidanceKey) { panel.open=false;selected=null;scope=log?.guidanceKey;fingerprint=null; }
    const stage=S.stage(prefs,now);
    const suggestion=valid ? G.next(day,now,data,prefs,local,stage) : null;
    const id=(panel.open && selected) || suggestion || 'sat';
    const signature=JSON.stringify([day,suggestion,id,Object.keys(data),stage,local,valid,navigator.onLine]);
    if (force!==true && signature===fingerprint) return;
    fingerprint=signature;
    const info=subjects[id],sat=id==='sat',logged=!!data[id];
    const review=logged || (sat && stage!=='test');
    const parent=suggestion?slot:library;
    // Do not move an open guide or change the selected paper mid-read.
    if (!panel.open && panel.parentElement!==parent) parent.append(panel);
    panel.hidden=false;
    summary.textContent=suggestion?'Jaanuari proov · '+info.name:'Jaanuari proovid';
    if (suggestion) summary.append(make('span',info.hint,'baseline-hint'));
    const picker=make('div',null,'baseline-picker');
    picker.setAttribute('role','group');picker.setAttribute('aria-label','Vali proov');
    for (const key of G.subjects) {
      const b=button(subjects[key].name,()=>{selected=key;refresh(true);body.querySelector('[aria-pressed="true"]').focus({preventScroll:true});});
      b.setAttribute('aria-pressed',String(key===id));picker.append(b);
    }
    body.replaceChildren(picker);
    if (logged) body.append(muted('Terve proovi tulemus on päevikus. Võid kohe valida järgmise harjutuse.'));
    if (!navigator.onLine) body.append(muted('Ametlikud materjalid vajavad internetti. Lühiharjutusi saad teha ka siin.'));
    if (sat) {
      if (!review) body.append(make('p','Vali Bluebookis „Practice and Prepare” → „Full-Length Practice” ja üks seni nägemata SAT. Koos pausiga kulub umbes 2 tundi ja 24 minutit.'),
        link('Vaata, kuidas Bluebookis alustada','./sat-official.html',true));
    } else {
      body.append(science(id,info,review));
    }
    const after=make('details');
    after.open=review;
    after.append(make('summary','Pärast proovi · vaatan tulemust'));
    if (sat) {
      after.append(make('p','Leia My Practice’is üks keeruline teema. Võid lisada teemade pildi või valida ise.'),
        link('Ava My Practice','https://mypractice.collegeboard.org/dashboard'),
        link('Valin harjutuse tulemuse järgi','./sat-official.html#sat-upload-title'));
    } else {
      after.append(make('p',info.tip),link('Võrdlen TÜ ülesannetega',info.review),
        muted('Otsi ülesannet teksti järgi. Kõiki lahendusi ei pruugi olla. Kui tulemus pole teada, jäta see lisamata.'));
    }
    if (!logged) after.append(muted('Märgi, kas lahendasid ajaga ja kas olid ülesandeid varem näinud. Ka tuttav proov sobib harjutamiseks.'));
    if (!logged) after.append(link(sat?'Lisan mõlema osa punktid':'Lisan kontrollitud vastuste arvu',
      info.log||'./practice-log.html?exam=science&baseline='+id,true));
    else after.append(link('Minu proovitulemused','./practice-log.html#history'));
    after.append(link('Proovin üht lühikest ülesannet',sat?'./sat.html':'./quant.html?subject='+id+'&from=plan'));
    body.append(after);
    const msg=muted('');msg.setAttribute('role','status');
    function act(key) {
      try {
        G.choose(localStorage, log, key, Date.now());
        selected=null;panel.open=false;refresh(true);
        if (panel.parentElement===library) library.closest('details').querySelector('summary').focus({preventScroll:true});
        else summary.focus({preventScroll:true});
      } catch {msg.textContent='Valikut ei saanud salvestada. Saad ikka edasi õppida.';}
    }
    if (valid) {
      const controls=make('div',null,'baseline-controls');
      if (!logged) controls.append(button(local[id]?'Taastan selle soovituse':'Juba tehtud või jätan vahele',()=>act(id)));
      const paused=local.until>now;
      controls.append(button(paused?'Näita proove jälle':'Peida proovid nädalaks',()=>act(paused?'restore':'later')));
      body.append(controls,muted('Valikud jäävad siia brauserisse. Peidetud proovid leiad jaotisest „Kõik harjutused ja proovid”.'));
    } else msg.textContent='Päevikut ei saanud kontrollida. Kõik proovid on ikka avatud.';
    body.append(msg);
    if (panel.open) selected=id;
  }
  panel.addEventListener('toggle',()=>{if (!panel.open) selected=null; refresh(true);});
  for (const e of ['pageshow','paired-work-received','online','offline']) window.addEventListener(e,refresh);
  window.addEventListener('storage',e=>{
    if (!e.key || e.key===S.PREF_KEY || e.key===M.connection || e.key.startsWith('opitasku-practice-log:') || e.key===scope) refresh();
  });
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) refresh();});
  window.addEventListener('baseline-refresh',refresh);
  window.setInterval(()=>{if (!document.hidden && M.day()!==lastDay) refresh();},60000);
  refresh();
  window.BaselineHome={active:G.active};
})();
