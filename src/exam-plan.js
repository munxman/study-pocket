(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.ExamPlan = api;
    var target = root.document && root.document.getElementById('exam-plan');
    if (target && root.ExamPlanContent) {
      const content = root.ExamPlanContent;
      const jump = () => api.openDate(root.document,root.location?.hash);
      let marker;
      function refresh() {
        const now = Date.now(), today = api.tallinnDay(now);
        const value = today + '|' + api.publishedDates(content, today, now).length;
        if (value === marker) return;
        const first = !marker;
        marker = value;
        if (first) {
          target.innerHTML = api.render(content,root.OfficialPractice?.resources,today,now);
          jump();
        } else {
          // Date rollover must not close unrelated study panels.
          const box = root.document.getElementById('exam-dates');
          if (!box) return;
          const expanded = [...box.querySelectorAll('details[open]')].map(d => d.className);
          box.outerHTML = api.renderDates(content,today,now);
          for (const panel of root.document.getElementById('exam-dates').querySelectorAll('details')) {
            if (expanded.includes(panel.className)) panel.open = true;
          }
        }
      }
      refresh();
      root.addEventListener?.('hashchange', jump);
      root.addEventListener?.('pageshow', refresh);
      root.document.addEventListener?.('visibilitychange', () => { if (!root.document.hidden) refresh(); });
      root.setInterval?.(() => { if (!root.document.hidden) refresh(); }, 60000);
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var statuses = {option: 'Võimalus', family: 'Otsustage kodus', 'school-deadline': 'Kooli ülesanne', deadline: 'Sinu samm', confirmed: 'Kinnitatud', planning: 'Planeerimiseesmärk', awaiting: 'Info ootel', 'previous-year': '2026. aasta reeglid'};
  function escape(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function safeHref(url) { return /^https:\/\/[^\s]+$/.test(url || '') || /^\.\/[a-z0-9-]+\.html(?:\?[a-z0-9_=&-]+)?(?:#[a-z0-9_-]+)?$/i.test(url || '') ? escape(url) : '#'; }
  function checked(date) { var p = String(date).split('-'); return /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? p[2] + '.' + p[1] + '.' + p[0] : escape(date); }
  function source(content, id) {
    var s = content.sources[id];
    if (!s) return '<small class="exam-plan-source">Allikas vajab kontrolli.</small>';
    return '<small class="exam-plan-source"><a href="' + safeHref(s.url) + '" rel="noopener noreferrer">' + escape(s.title) + '</a> · ' + escape(s.year) + ' · kontrollitud ' + checked(s.checkedAt) + '</small>';
  }
  function badge(status) { return '<span class="exam-plan-badge" data-status="' + escape(status) + '">' + escape(statuses[status] || 'Vajab kontrolli') + '</span>'; }
  // Keep the list current in Tallinn without reading or changing learner state.
  function tallinnDay(now = Date.now()) {
    try { return new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Tallinn'}).format(new Date(now)); }
    catch { return ''; }
  }
  function openDate(doc, hash) {
    if (hash !== '#applications' && !/^#date-[a-z0-9-]+$/.test(hash)) return;
    const item = doc.getElementById(hash.slice(1));
    const more = item?.closest('details');
    if (more) more.open = true;
    (item || doc.getElementById('exam-dates'))?.scrollIntoView?.();
  }
  function renderDate(content, item, today = '') {
    // Unknown/planning dates remain text; no estimated day or countdown is created.
    var value = item.status === 'confirmed' && !item.startsOn && /^\d{4}-\d{2}-\d{2}$/.test(item.date || '') ? '<time datetime="' + escape(item.date) + '">' + escape(item.label) + '</time>' : escape(item.label);
    var status = item.family ? 'family' : item.kind === 'exam' ? item.status : item.kind;
    var suggestion = item.prepareBy && today <= item.prepareBy ? '<p class="exam-plan-suggestion">' + escape(item.preparation) + '</p>' : '';
    return '<li id="date-' + escape(item.id) + '"><div class="exam-plan-date-title"><strong>' + escape(item.title) + '</strong>' + badge(status) + '</div><p class="exam-plan-date">' + value + '</p>' + suggestion + '<p>' + escape(item.note) + '</p>' + source(content, item.sourceId) + (item.extraSourceId ? source(content, item.extraSourceId) : '') + '</li>';
  }
  function publishedDates(content, today, now) {
    return content.dates.filter(d => d.status === 'confirmed' && d.date >= today &&
      (!d.closesAt || now == null || now < Date.parse(d.closesAt)));
  }
  function renderApplications(published, waiting, today) {
    const actions = published.filter(d => d.application).sort((a,b) => a.date.localeCompare(b.date));
    const pending = waiting.filter(d => d.application);
    if (!actions.length && !pending.length) return '';
    // Date links lead to the full instructions and their sources below.
    const active = d => (!d.remindFrom || today >= d.remindFrom) &&
      (!d.after || !actions.some(other => other.id === d.after)) &&
      (d.remindFrom || Date.parse(d.prepareBy || d.startsOn || d.date) - Date.parse(today) <= 21 * 86400000);
    let near = actions.filter(active);
    if (!near.length) near = actions.filter(d => !d.remindFrom || today >= d.remindFrom).slice(0,1);
    const later = actions.filter(d => !near.includes(d));
    const link = d => '<a href="#date-' + escape(d.id) + '">' + escape(d.homeLabel || d.title) + '</a>';
    const row = d => '<li>' + link(d) + ' ' + badge(d.family ? 'family' : d.kind) +
      '<strong>' + escape(d.label) + '</strong>' +
      (d.prepareBy && today <= d.prepareBy ? '<p class="exam-prep">' + escape(d.preparation) + '</p>' : '') +
      '<p>' + escape(d.application) + '</p></li>';
    return '<section id="applications" aria-labelledby="applications-heading"><h3 id="applications-heading">Kandideerimine ja registreerimine</h3>' +
      '<p class="backup-muted">Vali tähtaeg, et näha juhiseid ja allikat. Tasulised valikud arutage kodus läbi. Äpp ei registreeri sind eksamitele.</p>' +
      (near.length ? '<ul>' + near.map(row).join('') + '</ul>' : '') +
      (later.length ? '<details class="exam-applications-later"><summary>Muud kandideerimise tähtajad</summary><ul>' + later.map(row).join('') + '</ul></details>' : '') +
      pending.map(d => '<p class="exam-undated">' + link(d) + ' · ' + escape(d.application) + '</p>').join('') +
      '</section>';
  }
  function renderDates(content, today, now) {
    var published = publishedDates(content, today, now);
    var visible = 2;
    // Keep the SAT / Tartu timing decision visible even when the spring dates are folded.
    var march = published.slice(visible).find(d => d.id === 'academic-register');
    var reminder = march ? '<aside class="exam-plan-suggestion"><a href="#date-academic-register">TÜ test · ' + escape(march.label) + '</a><p>' + escape(march.note) + '</p>' + source(content, march.extraSourceId) + '</aside>' : '';
    var waiting = content.dates.filter(d => d.status === 'awaiting');
    var list = rows => '<ul class="exam-plan-dates">' + rows.map(d => renderDate(content, d, today)).join('') + '</ul>';
    return '<section class="backup-card" id="exam-dates"><h2>Eksamid ja tähtajad</h2>' +
      renderApplications(published, waiting, today) +
      (published.length ? '<h3>Järgmised sündmused</h3>' + list(published.slice(0, visible)) : '') +
      reminder +
      (published.length > visible ? '<details><summary>Järgmised kuupäevad</summary>' + list(published.slice(visible)) + '</details>' : '') +
      (waiting.length ? '<details class="exam-pending"><summary>Millist 2027. aasta infot veel ootame?</summary>' + list(waiting) + '</details>' : '') +
      '</section>';
  }
  function renderSat(content, today='') {
    var sat = content.sat;
    if (!sat) return '';
    var rules = sat.tartuRules, format = sat.format;
    var conversions = rules.conversions.map(function (row) { return '<tr><td>' + escape(row.sat) + '</td><td>' + escape(row.academic) + '</td></tr>'; }).join('');
    var dates = sat.possibleDates.filter(row => row.date >= today).map(function (row) { return '<li><strong>' + escape(row.label) + '</strong> · ' + (row.registration < today ? 'tavaregistreerimine lõppenud' : 'tavaregistreerimise lõpp ' + escape(row.registrationLabel)) + (row.late && row.late >= today ? ' · hiline registreerimine lisatasuga kuni ' + escape(row.lateLabel) : '') + ' · tulemused ' + escape(row.resultLabel) + '</li>'; }).join('');
    return '<section class="backup-card" id="sat-route"><h2>' + escape(sat.title) + '</h2><p>' + escape(sat.intro) + '</p>' +
      '<a class="backup-primary" href="' + safeHref(sat.href) + '">' + escape(sat.action) + '</a>' +
      '<details><summary>Kuidas alustada ja mida tulemus näitab?</summary><ol>' + sat.steps.map(function (step) { return '<li>' + escape(step) + '</li>'; }).join('') + '</ol><p>' + escape(sat.practiceNote) + '</p>' + source(content, 'academicSample') + source(content, 'bluebook') + '</details>' +
      '<details><summary>SAT-i formaat</summary><p>Reading and Writing: ' + escape(format.readingQuestions) + ' küsimust, ' + escape(format.readingMinutes) + ' minutit. Matemaatika: ' + escape(format.mathQuestions) + ' küsimust, ' + escape(format.mathMinutes) + ' minutit. Osade vahel on ' + escape(format.breakMinutes) + '-minutine paus.</p><p>' + escape(sat.formatNote) + '</p>' + source(content, format.sourceId) + '</details>' +
      '<details><summary>SAT ja Tartu: mida praegu teame?</summary>' + badge(rules.status) + '<p>' + escape(rules.note) + '</p><p>' + escape(rules.attemptsNote) + '</p><p>' + escape(rules.eligibilityNote) + '</p>' +
      '<table><caption>Valitud näited TÜ ' + escape(rules.applicableYear) + '. aasta SAT-i teisendustabelist</caption><thead><tr><th scope="col">SAT-i tulemus</th><th scope="col">Akadeemilise testi punktid</th></tr></thead><tbody>' + conversions + '</tbody></table><p>Need on ametliku tabeli näited, mitte selle äpi lühiharjutuste teisendus ega vastuvõtugarantii.</p>' + source(content, rules.sourceId) + source(content, 'tartu') + '</details>' +
      (dates ? '<details><summary>Võimalikud SAT-i päevad, mitte broneeringud</summary><ul>' + dates + '</ul><p>' + escape(sat.datesNote) + '</p><p>' + escape(sat.bookingNote) + '</p>' + source(content, 'satDates') + source(content, 'satScores') + '</details>' : '') + '</section>';
  }
  function renderOfficial(resources=[]) {
    if(!resources.length)return '';
    var ordered = resources.filter(r => r.id !== 'ielts').concat(resources.filter(r => r.id === 'ielts'));
    return '<section class="backup-card" id="official-practice"><h2>Ametlikud harjutused · üks korraga</h2><p>Uue näidise esimene katse aitab sul hiljem võrrelda, mis on muutunud. Tuttava näidisega võid harjutada nii palju kui soovid.</p><p><a class="backup-secondary" href="./practice-log.html">Minu proovitulemused</a></p>'+ordered.map(function(r){
      var short={'science':'./quant.html?subject=chemistry','imat':'./imat.html','academic':'./basics.html#reading'}[r.id];
      var choice=short?'<p><a class="practice-entry" href="'+safeHref(short)+'">Jätan proovi hilisemaks ja harjutan lühidalt</a></p>':'';
      return '<details><summary>'+escape(r.id==='ielts' ? 'Soovi korral · IELTS-i näidis' : r.title)+'</summary><p>'+escape(r.reason)+'</p><p>'+escape(r.note)+'</p><a class="backup-secondary" href="'+safeHref(r.href)+'" target="_blank" rel="noopener noreferrer">'+escape(r.action)+'</a>'+choice+(r.answersHref?'<details><summary>Pärast lahendamist: vastused</summary><a href="'+safeHref(r.answersHref)+'" target="_blank" rel="noopener noreferrer">TÜ vastused</a></details>':'')+(r.id!=='ielts'?'<p><a class="practice-entry" href="./practice-log.html?exam='+encodeURIComponent(r.id)+'">Panen proovitulemuse kirja</a></p>':'')+(r.deviceHref?'<p><a href="'+safeHref(r.deviceHref)+'" target="_blank" rel="noopener noreferrer">Bluebooki sobivad seadmed</a></p>':'')+(r.id==='sat'?'<p><a href="./sat-official.html">Proovi tulemusest järgmise harjutuseni</a></p>':'')+'</details>';}).join('')+'<p>Välislingid vajavad internetti. Avamine ei salvesta tulemust ega tähenda, et proov on tehtud. <a href="./ielts.html">IELTS-i harjutused ja tagasiside</a> jäävad sulle soovi korral alles.</p></section>';
  }
  function render(content,resources=[],today='',now) {
    var italy = content.italy, tartu = content.tartu;
    var weights = tartu.components.map(function (c) { return '<tr><th scope="row">' + escape(c.title) + '</th><td>' + escape(c.weight) + '%</td></tr>'; }).join('');
    var focus = content.focus.slice();
    if (today && today >= '2026-12-22' && today < '2027-01-04') focus[0] = 'Soovi korral vali üks lühike keemia- või bioloogiaülesanne. SAT ja Bluebook on samuti avatud.';
    else if (today > '2027-07-14') focus[0] = 'Proovi IMAT-i bioloogiat inglise keeles. Vahelduseks lahenda ka üks keemia-, füüsika- või matemaatikaülesanne.';
    else if (today > '2027-05-19') focus[0] = 'Vahelda füüsikat ja keemiat. Proovi sama arvutust hiljem uute andmetega.';
    else if (today > '2027-04-17') focus[0] = 'Alusta matemaatikast ja hoia füüsikat ning keemiat töös.';
    else if (today > '2027-03-06') focus[0] = 'Kevadel jäta aega eesti keelele. TÜ akadeemilise testi uue näidise saad jätta ajaga proovimiseks.';
    const step = today > '2027-03-06' ? '<a class="backup-primary" href="./index.html">Valin tänase sammu</a>' :
      '<a class="backup-primary" href="./sat-official.html">Bluebooki proov või tulemuse ülevaade</a> <a class="backup-secondary" href="./index.html">Tagasi õppima</a>';
    var fields = italy.sections.map(function (s) { return escape(s.name) + ' ' + escape(s.questions); }).join(' · ');
    return '<p class="exam-plan-eyebrow">Meditsiiniõpe ' + escape(content.intakeYear) + '</p><h1>Itaalia sihiks.<br>Tartu võimalus avatuks.</h1>' +
      '<p>Ühised alusteadmised aitavad mõlemal teel. Siin on järgmised rõhuasetused ja ametlikest allikatest kontrollitud tähtajad.</p>' +
      '<section class="backup-card"><h2>Praegune fookus</h2><ul>' + focus.map(function (s) { return '<li>' + escape(s) + '</li>'; }).join('') + '</ul>' + step + '</section>' +
      renderDates(content, today, now) + renderSat(content, today) + renderOfficial(resources) +
      '<section class="backup-card"><h2>' + escape(italy.title) + '</h2><p>' + escape(italy.intro) + '</p><details><summary>IMAT-i formaat ja ainevalik</summary>' + badge(italy.status) + '<p>' + escape(italy.questions) + ' küsimust · ' + escape(italy.minutes) + ' minutit · kuni ' + escape(italy.maximum) + ' punkti.</p><p>' + fields + '.</p><p>Õige +1,5 · vale −0,4 · vastamata 0.</p><p>' + escape(italy.note) + '</p>' + source(content, italy.sourceId) + '</details></section>' +
      '<section class="backup-card"><h2>' + escape(tartu.title) + '</h2><p>Harjuta ka eesti keeles. Kui alustad Tartus ja kandideerid hiljem Itaaliasse, planeeri uut sisseastumist. Varasemate õpingute arvestamise otsustab ülikool eraldi.</p><details><summary>Millest Tartu tulemus koosneb?</summary>' + badge(tartu.status) + '<table><caption>Tartu arstiteaduse ' + escape(tartu.applicableYear) + '. aasta konkursipunktide osakaalud</caption><thead><tr><th scope="col">Tulemus</th><th scope="col">Osakaal</th></tr></thead><tbody>' + weights + '</tbody></table><p>' + escape(tartu.note) + '</p>' + source(content, tartu.sourceId) + '</details></section>' +
      '<section class="backup-card"><h2>Mida selles õppepakis harjutada saab?</h2><p>See on alusteadmiste ja valitud seoste õpe, mitte kogu eksamite ainekava. Teemade arv ei näita sinu läbimist ega oskust.</p><details><summary>Vaata aineid ja järgmisi lünki</summary><ul class="exam-plan-coverage">' + content.coverage.map(function (c) { return '<li><h3><a href="' + safeHref(c.href) + '">' + escape(c.title) + '</a> · ' + escape(c.topics) + ' teemat</h3><p>' + escape(c.scope) + '</p><p class="backup-muted">' + escape(c.gap) + '</p></li>'; }).join('') + '</ul><p>' + escape(content.later) + '</p></details></section>' +
      '<p class="backup-muted">Plaan uuendatud ' + checked(content.checkedAt) + '. Välislingid vajavad internetti.</p><a class="backup-secondary" href="./index.html">Valin järgmise sammu</a>';
  }
  return {tallinnDay, openDate, escape, safeHref, renderDate, renderDates, publishedDates, renderSat, renderOfficial, render};
});
