const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../src/exam-plan-content.js');
const E = require('../src/exam-plan.js');

test('every date has a source, applicable year and check date; only confirmed dates have a precise day', () => {
  for (const d of C.dates) {
    assert.ok(d.year && C.sources[d.sourceId]);
    assert.match(C.sources[d.sourceId].checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(C.sources[d.sourceId].url, /^https:\/\//);
    if (d.status !== 'confirmed') {
      assert.equal(d.date, null, d.id);
      assert.doesNotMatch(E.renderDate(C, d), /<time|datetime=|countdown/i);
    }
    assert.ok(E.renderDate(C, d).includes('kontrollitud '+C.sources[d.sourceId].checkedAt.split('-').reverse().join('.')));
  }
  assert.equal(C.dates.find(d => d.id === 'estonian-exam').date, '2027-04-12');
  assert.equal(C.dates.find(d => d.id === 'maths-exam').date, '2027-05-19');
  assert.equal(C.dates.find(d => d.id === 'school-certificate').date, '2027-01-20');
  assert.equal(C.dates.find(d => d.id === 'harno-certificate').date, '2027-02-01');
});

test('Tartu gates belong to the correct combined result, and rules reflect the published 2027 information', () => {
  assert.equal(C.tartu.applicableYear, 2027);
  assert.equal(C.tartu.status, 'confirmed');
  assert.deepEqual(C.tartu.components.map(c => c.weight), [30, 20, 30, 20]);
  assert.deepEqual(C.tartu.components.filter(c => c.minimum !== null).map(c => c.id), ['academic', 'science', 'interview']);
  assert.equal(C.tartu.components.find(c => c.id === 'science').parts.reduce((n, p) => n + p.maximum, 0), 100);
  assert.equal(C.tartu.components.find(c => c.id === 'science').minimum, 51);
  assert.ok(C.tartu.components.find(c => c.id === 'science').parts.every(p => !('minimum' in p)));
  assert.equal(C.tartu.eligibilityMinimum, 66);
  assert.match(C.tartu.note, /lubab konkureerida/);
  assert.match(C.tartu.note, /paremusjärjestus/);
});

test('whole-exam coverage is not inferred from short modules or a biology simulation', () => {
  assert.equal(C.italy.applicableYear, 2026);
  assert.equal(C.italy.sections.reduce((n, s) => n + s.questions, 0), 60);
  assert.deepEqual(C.coverage.map(c => c.topics), [30, 4, 5, 5]);
  assert.ok(C.coverage.every(c => c.gap));
  const html = E.render(C);
  assert.match(html, /mitte kogu eksamite ainekava/);
  assert.match(html, /Teemade arv ei näita sinu läbimist ega oskust/);
  assert.match(html, /Lühike bioloogiaproov ei näita kogu IMAT-i tulemust/);
});

test('coverage counts follow the actual bundled content, not completion counts', () => {
  const quant = require('../src/quant-content.js').subjects;
  const chemistry = require('../src/chemistry-content.js');
  const biology = require('../src/imat-content.js');
  const actual = {biology: biology.concepts.length, chemistry: chemistry.topics.length, maths: quant.maths.topics.length, physics: quant.physics.topics.length};
  for (const field of C.coverage) assert.equal(field.topics, actual[field.id], field.id);
});

test('source text and hrefs cannot introduce markup or executable links', () => {
  const copy = JSON.parse(JSON.stringify(C));
  copy.dates[0].title = '<img src=x onerror=alert(1)>';
  copy.sources.english.url = 'javascript:alert(1)';
  copy.sources.english.title = '<script>bad()</script>';
  const html = E.render(copy);
  assert.doesNotMatch(html, /<img|<script|href="javascript:/);
  assert.match(html, /&lt;img/);
  assert.equal(E.safeHref('./quant.html?subject=chemistry'), './quant.html?subject=chemistry');
  assert.equal(E.safeHref('https://example.org/" onclick="x'), '#');
});

test('browser rendering needs no learner storage and does not make requests or record progress', () => {
  const target = {innerHTML: ''};
  const context = vm.createContext({ExamPlanContent: C, document: {getElementById: id => id === 'exam-plan' ? target : null}});
  Object.defineProperty(context, 'localStorage', {get() { throw new Error('Plan must not access learner storage'); }});
  context.fetch = () => { throw new Error('Plan must not make a request'); };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/exam-plan.js'), 'utf8'), context);
  assert.match(target.innerHTML, /Tartu võimalus avatuks/);
  assert.match(target.innerHTML, /<details>/);
  assert.match(target.innerHTML, /Bluebook/);
  assert.doesNotMatch(target.innerHTML, /<form|type="submit"/);
});
test('Tartu science, interview, fresh intake and SAT releases retain separate meanings',()=>{
 const html=E.render(C,[], '2026-12-23');
 for(const s of ['5. juuli 2027','8. või 9. juuli 2027','120 minutit','19. märts 2027','14. mai 2027','21. juuni 2027','eestikeelne arstiteadus','uut sisseastumist','ülikool eraldi'])assert.ok(html.includes(s),s);
 assert.doesNotMatch(html,/2026\. aasta konkursipunktide|intervjuu ajad vajavad/);
 assert.match(E.render(C,[],'2027-07-09'),/8\. või 9\. juuli/);
 assert.doesNotMatch(E.render(C,[],'2027-07-10'),/8\. või 9\. juuli/);
});

test('school actions, family decisions, conditional requests and the official application dates are distinct',()=>{
  const html=E.renderDates(C,'2026-12-29');
  const current=html.split('<details>')[0];
  assert.match(current,/15\. jaanuar 2027/);
  assert.match(current,/Ainult eritingimuste taotlemisel/);
  assert.match(current,/Sinu samm.*20\. jaanuar 2027.*EIS-is.*matemaatika.*IELTS-i tunnistus/);
  assert.match(current,/1\.–10\. märts 2027.*19\. märtsil/);
  assert.equal(current.match(/<li id="date-/g).length,2);
  assert.match(html,/Kooli ülesanne.*1\. veebruar 2027/);
  assert.match(html,/Otsustage kodus.*12\. veebruar 2027 kell 13.00.*Soovitus.*5\. veebruariks.*vähemalt viis päeva.*koolidokumendid läbi vaadanud/);
  assert.match(html,/20\. veebruar 2027.*SAT ja San Raffaele teine voor.*6\. märts 2027/);
  for(const date of ['11. märts 2027 kell 13.00','18. või 19. märts 2027','1. aprill 2027 kell 13.00','8. või 9. aprill 2027'])assert.ok(html.includes(date));
  for(const key of ['satArrangements','stateRegistration','english','uniSrPortal','humanitas','milanIntake','paviaIntake'])assert.ok(html.includes(C.sources[key].url));
  assert.doesNotMatch(E.renderDates(C,'2027-02-06'),/5\. veebruariks|date-school-certificate|date-harno-certificate|date-sat-arrangements/);
  assert.match(E.renderDates(C,'2027-02-06'),/vähemalt viis päeva/);
  assert.doesNotMatch(E.renderDates(C,'2027-04-10'),/date-humanitas-(first|second|register)|date-unisr-(first|register)/);
  assert.match(E.renderDates(C,'2027-04-10'),/date-humanitas-offer.*date-unisr-interest/);
});

test('precise Italian deadlines expire in the plan and home on Tallinn time, even across daylight saving',()=>{
  const home=require('../src/home-exams.js');
  const cutoffs={ 'unisr-register':'2027-02-12T11:00:00Z','humanitas-register':'2027-03-11T11:00:00Z','humanitas-second-register':'2027-04-01T10:00:00Z' };
  for (const [id,iso] of Object.entries(cutoffs)){
    const at = Date.parse(iso),day=E.tallinnDay(at);
    for(const now of [at-1,at,at+1]){
      assert.equal(E.renderDates(C,day,now).includes('id="date-'+id+'"'),now<at);
      assert.equal(home.notices(C.dates,day,now).some(d=>d.id===id),now<at);
    }
  }
});

test('calendar deep links open folded entries and fall back to current dates after expiry',()=>{
  const panel={open:false};
  const calls=[];
  const doc={getElementById:id=>id==='date-humanitas-register'?{closest:()=>panel,scrollIntoView:()=>calls.push('date')}:id==='exam-dates'?{scrollIntoView:()=>calls.push('dates')}:null};
  E.openDate(doc,'#date-humanitas-register');
  assert.equal(panel.open,true);
  E.openDate(doc,'#date-school-certificate');
  E.openDate(doc,'#other');
  assert.deepEqual(calls,['date','dates']);
});

test('application index links to active instructions, follow-ups and a genuinely undated IMAT',()=>{
  const html=E.renderDates(C,'2027-03-09',Date.parse('2027-03-09T08:00:00Z'));
  const box=html.split('id="applications"')[1].split('</section>')[0];
  const visible=box.split('<details')[0];
  assert.match(visible,/Kandideerimine ja registreerimine.*SAIS-is.*19\. märtsil.*Humanitas.*11\. märts/);
  assert.match(box,/kood|avaldu[s]|avaldus/i);
  assert.match(box,/IMAT-i registreerimisaeg on veel kinnitamata/);
  for(const [,id] of box.matchAll(/href="#(date-[a-z-]+)"/g)) {
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
  assert.match(html,/20\. aprill – 20\. mai.*olenemata kohast pingereas/);
  assert.match(html,/tulemus.*6424.*e-kirjaga/);
  assert.match(html,/15\. juuli 2027.*kaks kalendripäeva/);
  assert.match(html,/Confirm and Close/);
  assert.doesNotMatch(html,/<form|<input|type="submit"/);
  let jumps=0;
  E.openDate({getElementById:id=>id==='applications'?{closest:()=>null,scrollIntoView:()=>jumps++}:null},'#applications');
  assert.equal(jumps,1);
});

test('offer cutoffs expire on both surfaces at the precise Tallinn minute',()=>{
  const home=require('../src/home-exams.js');
  const end={'humanitas-offer':'2027-04-28T10:00:00Z','unisr-interest':'2027-05-20T13:00:00Z',
    'unisr-offer':'2027-07-19T13:00:00Z','tartu-late':'2027-08-19T13:00:00Z'};
  for(const [id,iso] of Object.entries(end)){
    const at=Date.parse(iso),day=E.tallinnDay(at);
    for(const now of [at-1,at]){
      assert.equal(E.renderDates(C,day,now).includes('date-'+id+'"'),now<at,id);
      assert.equal(home.notices(C.dates,day,now).some(d=>d.id===id),now<at,id);
    }
  }
});
