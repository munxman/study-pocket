const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/exam-plan-content.js');
const E = require('../src/exam-plan.js');

test('confirmed 2027 SAT substitution and spring choices remain separate from prior medicine weights', () => {
  const r = C.sat.tartuRules;
  assert.equal(r.applicableYear, 2027);
  assert.equal(r.status, 'confirmed');
  assert.equal(r.betterResultCounts, true);
  assert.equal(r.attemptsPerYear, 1);
  assert.equal(r.weight, undefined);
  assert.equal(C.tartu.applicableYear, 2027);
  assert.deepEqual(r.academicDates, ['2027-04-03', '2027-04-17', '2027-07-02']);
  assert.deepEqual([r.acceptedSatFrom, r.acceptedSatThrough, r.officialScoreDeadline], ['2026-04-03', '2027-06-05', '2027-06-28']);
  const html = E.renderSat(C);
  assert.match(html, /2\. juuli/);
  assert.match(html, /paremat tulemust/);
  assert.match(html, /28\.06\.2027/);
  assert.match(html, /2027\. aasta SAT-i teisendustabelist/);
  assert.doesNotMatch(html, /ainult kevadel|juulis ei saa testi teha|2026\. aasta SAT-i/);
});

test('selected conversions reproduce UT non-linear table and never convert short app answers', () => {
  assert.deepEqual(C.sat.tartuRules.conversions, [
    {sat: 1030, academic: 51}, {sat: 1330, academic: 70}, {sat: 1400, academic: 75},
    {sat: 1450, academic: 80}, {sat: 1500, academic: 88}, {sat: 1530, academic: 93}
  ]);
  const html = E.renderSat(C);
  assert.match(html, /lühiharjutused ei anna SAT-i skaalapunkte/);
  assert.match(html, /mitte selle äpi lühiharjutuste teisendus/);
  assert.doesNotMatch(html, /<input|<form|countdown/);
});

test('confirmed College Board dates remain optional and do not promise a June UT result', () => {
  assert.deepEqual(C.sat.possibleDates.map(d => [d.date, d.registration]), [
    ['2027-03-06', '2027-02-19'],
    ['2027-05-01', '2027-04-16'], ['2027-06-05', '2027-05-21']
  ]);
  const html = E.renderSat(C);
  assert.match(html, /mitte broneeringud/);
  assert.match(html, /21\. juunil ja see ei pruugi 28\. juuniks TÜ-sse jõuda/);
  assert.match(html, /USA idaranniku aja järgi/);
  assert.match(html, /ei registreeri ega maksa/);
});

test('route offers a current sample and original skills while reserving unseen Bluebook assessments', () => {
  assert.equal(C.sat.href, './sat.html');
  assert.equal(C.sources.academicSample.url, 'https://ut.ee/sites/default/files/2023-02/Akadeemilise%20testi%20n%C3%A4idis%C3%BClesanded.pdf');
  assert.deepEqual(C.sat.format, {readingQuestions: 54, readingMinutes: 64, mathQuestions: 44, mathMinutes: 70, breakMinutes: 10, sourceId: 'satFormat'});
  const html = E.renderSat(C);
  assert.match(html, /href="\.\/sat\.html"/);
  assert.match(html, /seni tegemata ametlik Bluebooki täistest/);
  assert.match(html, /teine seni nägemata test/);
  assert.match(html, /väljaspool seda äppi/);
  assert.doesNotMatch(html, /Bluebooki.*test nr/);
});

test('SAT content remains safely escaped and shows no unsupported private state', () => {
  const copy = JSON.parse(JSON.stringify(C));
  copy.sat.title = '<script>bad()</script>';
  copy.sat.href = 'javascript:alert(1)';
  copy.sat.steps[0] = '<img src=x onerror=alert(1)>';
  copy.sat.possibleDates[0].label = '<svg onload=alert(1)>';
  copy.sat.tartuRules.conversions[0].sat = '<iframe>';
  const html = E.renderSat(copy);
  assert.doesNotMatch(html, /<script|<img|<svg|<iframe|href="javascript:/);
  assert.match(html, /&lt;script/);
  assert.equal(E.renderSat({}), '');
});

test('Bluebook and result review precede optional IELTS without exposing scores or past booking assumptions', () => {
  const resources = require('../src/official-practice.js').resources;
  const before = structuredClone(resources);
  const html = E.render(C, resources, '2026-12-22');
  assert.match(html, /sat-official\.html/);
  assert.match(html, /My Practice/);
  assert.match(html, /href="\.\/ielts\.html"/);
  assert.ok(html.indexOf('sat-official.html') < html.indexOf('Soovi korral · IELTS'));
  assert.doesNotMatch(html, /Ingmar|jaanuari keskpaik|eksamiaeg vajab|7\.0\+|broneeritud/i);
  assert.match(html, /San Raffaele/);
  assert.match(html, /19\. märtsil/);
  assert.deepEqual(resources, before);
});

test('the March sign-up is visible before SAT results even when more distant dates are folded', () => {
  const row = C.dates.find(d => d.id === 'academic-register');
  assert.deepEqual([row.startsOn, row.date], ['2027-03-01', '2027-03-10']);
  for (const day of ['2026-12-22','2027-03-01','2027-03-10']) {
    const dates = E.render(C, [], day).split('id="exam-dates"')[1].split('<details>')[0];
    assert.match(dates, /1\.–10\. märts 2027/);
    assert.ok(dates.includes(C.sources.satScores.url));
    assert.match(dates, /3\. või 17\. aprill/);
  }
  assert.doesNotMatch(E.render(C, [], '2027-03-11'), /1\.–10\. märts 2027|6\. märts 2027|19\. veebruar 2027/);
  assert.match(E.renderSat(C,'2027-02-20'), /tavaregistreerimine lõppenud/);
  assert.doesNotMatch(E.renderSat(C,'2027-06-06'), /Võimalikud SAT-i päevad/);
});
