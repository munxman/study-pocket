const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const O = require('../src/sat-official-model.js');
const M = require('../src/sat-practice-model.js');
const E = require('../src/video-engine.js');
const B = require('../src/video-content.js');
const NOW = Date.parse('2026-11-29T14:00:00Z'), DAY = E.DAY;
const validReview = (topicIds = ['sat-linear-equation']) => ({version: 1, reviewedAt: NOW - 1000,
  topicIds, source: 'self_reported_bluebook_review'});
const freeze = value => { if (value && typeof value === 'object') { Object.freeze(value); Object.values(value).forEach(freeze); } return value; };

function answer(state, id, at, correct = true) {
  const a = E.start(state, B, at, id), q = E.question(B, a);
  a.selected = correct ? q.answer : (q.answer + 1) % q.options.length;
  a.confidence = 'sure'; E.submit(state, B, at + 1); return a;
}

test('the browser and CommonJS pure APIs match; topic labels only route supported themes', () => {
  const context = {window: {}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/sat-official-model.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.window.SatOfficial), Object.keys(O));
  assert.equal(O.PREF_KEY, 'opitasku-medical-guidance-v1');
  assert.equal(O.TOPICS.length, 12);
  assert.equal(new Set(O.TOPICS.map(t => t.id)).size, 12);
  const supported = O.TOPICS.filter(t => t.videoId);
  assert.deepEqual(supported.map(t => t.videoId).sort(), Object.values(M.sections).flat().sort());
  for (const t of supported) assert.equal(t.section, M.getSection(t.videoId));
  assert.deepEqual(O.TOPICS.filter(t => !t.videoId).map(t => t.id),
    ['sat-advanced-math', 'sat-craft-structure', 'sat-other-maths', 'sat-other-english']);
  assert.equal(Object.isFrozen(O.TOPICS), true);
  assert.ok(O.TOPICS.every(t => Object.isFrozen(t) && t.label.length > 0));
});

test('an optional local review records only self-reported selected themes and keeps other preferences intact', () => {
  const prefs = freeze({other: {keep: true}, satUntil: NOW + DAY, satDoneAt: NOW - DAY,
    officialUntil: NOW + 1000, official: {ielts: {until: NOW + DAY}, sat: {until: NOW + 7 * DAY, note: 'keep'}}});
  const before = JSON.stringify(prefs), ids = ['sat-area-volume', 'sat-craft-structure'];
  const saved = O.saveReview(prefs, ids, NOW);
  assert.equal(JSON.stringify(prefs), before);
  assert.deepEqual(saved.satReview, {version: 1, reviewedAt: NOW, topicIds: ids, source: 'self_reported_bluebook_review'});
  assert.deepEqual(Object.keys(saved.satReview).sort(), ['reviewedAt', 'source', 'topicIds', 'version']);
  assert.equal(saved.satDoneAt, NOW); assert.equal(saved.official.sat.doneAt, NOW);
  assert.equal('satUntil' in saved, false); assert.equal('until' in saved.official.sat, false);
  assert.equal(saved.officialUntil, prefs.officialUntil); assert.equal(saved.official.sat.note, 'keep');
  assert.deepEqual(saved.other, prefs.other); assert.deepEqual(saved.official.ielts, prefs.official.ielts);
  ids[0] = 'sat-other-maths';
  assert.equal(saved.satReview.topicIds[0], 'sat-area-volume', 'caller arrays are not retained');
  assert.equal(O.stage(saved, NOW), 'targets');
  assert.deepEqual(O.preferredVideoIds(saved, NOW), ['sat-area-volume'], 'unsupported craft/structure receives no false app route');
});

test('invalid or future reviews remain unknown and never manufacture a done stage', () => {
  for (const review of [null, [], {}, {...validReview(), version: 2}, {...validReview(), source: 'automatic'},
    {...validReview(), reviewedAt: NOW + 1}, {...validReview(), reviewedAt: 'yesterday'},
    {...validReview(), reviewedAt: 0}, validReview([]), validReview(['made-up']),
    validReview(['sat-inferences', 'sat-inferences']), validReview(['sat-inferences', 'sat-transitions', 'sat-other-maths'])]) {
    const prefs = {satReview: review};
    assert.equal(O.getReview(prefs, NOW), null);
    assert.equal(O.stage(prefs, NOW), 'test');
    assert.deepEqual(O.preferredVideoIds(prefs, NOW), []);
  }
  assert.equal(O.getReview({satReview: validReview()}, NaN), null);
  assert.equal(O.stage({satDoneAt: NOW + 1, official: {sat: {doneAt: NOW + 1}}}, NOW), 'test');
  assert.equal(O.stage({satDoneAt: '2026-11-29'}, NOW), 'test');
  assert.equal(O.stage(null, NOW), 'test');
  assert.equal(O.stage({official: []}, NOW), 'test');
});

test('legacy self-reported done opens review while unsupported selected gaps remain valid without fake routes', () => {
  for (const prefs of [{satDoneAt: NOW - 1}, {official: {sat: {doneAt: NOW - 1}}}]) {
    assert.equal(O.stage(prefs, NOW), 'review');
    assert.deepEqual(O.preferredVideoIds(prefs, NOW), []);
    assert.equal(O.stage({...prefs, satReview: {...validReview(), reviewedAt: NOW + 1}}, NOW), 'review');
  }
  const onlyUnsupported = {satReview: validReview(['sat-advanced-math', 'sat-other-english'])};
  assert.equal(O.stage(onlyUnsupported, NOW), 'targets');
  assert.deepEqual(O.preferredVideoIds(onlyUnsupported, NOW), []);
  const normalized = O.getReview({satReview: {...validReview(), extra: 'ignored'}}, NOW);
  assert.equal('extra' in normalized, false);
  normalized.topicIds.push('sat-transitions');
  assert.equal(O.getReview({satReview: validReview()}, NOW).topicIds.length, 1);
});

test('invalid saves fail before changing previous preferences or creating a review', () => {
  const prefs = freeze({untouched: true, satDoneAt: NOW - DAY, satReview: validReview()});
  const before = JSON.stringify(prefs);
  for (const ids of [null, [], 'sat-inferences', ['unknown'], ['sat-inferences', 'sat-inferences'],
    ['sat-inferences', 'sat-transitions', 'sat-other-english']]) assert.throws(() => O.saveReview(prefs, ids, NOW));
  for (const at of [0, -1, NaN, Infinity, 'today', 1.5]) {
    assert.throws(() => O.saveReview(prefs, ['sat-inferences'], at));
    assert.throws(() => O.markTestDone(prefs, at));
    assert.throws(() => O.snooze(prefs, at));
  }
  assert.throws(() => O.snooze(prefs, Number.MAX_SAFE_INTEGER));
  assert.equal(JSON.stringify(prefs), before);
});

test('mark done, clear review and later are reversible preferences, preserving unrelated data and all answer records', () => {
  const canonical = E.fresh(); answer(canonical, 'sat-linear-equation', NOW - DAY, false);
  const original = structuredClone(canonical);
  const prefs = freeze({canonical, other: 'unchanged', officialUntil: NOW + 1000,
    official: {ielts: {doneAt: NOW - DAY}, sat: {until: NOW + DAY}}, satUntil: NOW + DAY,
    satReview: validReview()});
  const marked = O.markTestDone(prefs, NOW);
  assert.equal(marked.officialUntil, prefs.officialUntil);
  assert.equal(marked.satDoneAt, NOW); assert.equal(marked.official.sat.doneAt, NOW);
  assert.deepEqual(marked.satReview, prefs.satReview);
  const cleared = O.clearReview(marked);
  assert.equal('satReview' in cleared, false);
  assert.equal(O.stage(cleared, NOW), 'review');
  const later = O.snooze(marked, NOW);
  assert.equal(later.satUntil, NOW + 7 * DAY); assert.equal(later.official.sat.until, NOW + 7 * DAY);
  assert.equal(later.officialUntil, NOW + DAY); assert.equal(later.satDoneAt, NOW);
  assert.deepEqual(later.satReview, prefs.satReview);
  for (const result of [marked, cleared, later]) {
    assert.equal(result.other, 'unchanged'); assert.deepEqual(result.official.ielts, prefs.official.ielts);
    assert.deepEqual(result.canonical, original);
  }
});

test('chosen fresh SAT themes precede general unseen work within the requested section, without writing history', () => {
  const state = E.fresh(), prefs = O.saveReview({}, ['sat-area-volume', 'sat-transitions'], NOW);
  const options = {section: 'maths', preferredVideoIds: O.preferredVideoIds(prefs, NOW)};
  const before = structuredClone(state);
  assert.deepEqual(M.choose(state, B, NOW, options), {videoId: 'sat-area-volume', section: 'maths',
    reason: 'official-target', repeat: false, resume: false});
  assert.deepEqual(state, before);
  assert.equal(M.choose(state, B, NOW, {...options, section: 'english'}).videoId, 'sat-transitions');
  answer(state, 'sat-area-volume', NOW);
  assert.equal(M.choose(state, B, NOW + 10, options).reason, 'official-target');
  assert.equal(M.choose(state, B, NOW + 10, options).videoId, 'sat-area-volume');
  assert.equal(M.choose(state, B, NOW + 10, {section: 'maths'}).videoId, 'sat-linear-equation', 'without the local preference existing variety is unchanged');
});

test('preferred themes never displace pending attempts or eligible due retrieval', () => {
  const state = E.fresh(), options = {section: 'maths', preferredVideoIds: ['sat-area-volume']};
  const pending = E.start(state, B, NOW - 1000, 'sat-linear-model'); pending.selected = 2; pending.confidence = 'unsure';
  const before = structuredClone(state);
  assert.equal(M.choose(state, B, NOW, options).sessionId, pending.id);
  assert.deepEqual(state, before);
  for (const correct of [false, true]) {
    const dueState = E.fresh(); answer(dueState, 'sat-linear-model', NOW - 2 * DAY, correct);
    const result = M.choose(dueState, B, NOW, options);
    assert.equal(result.videoId, 'sat-linear-model'); assert.equal(result.reason, correct ? 'due' : 'weak-due');
  }
});

test('exhausting selected fresh questions restores variety and preserves unrestricted other-section practice', () => {
  const state = E.fresh(), options = {section: 'maths', preferredVideoIds: ['sat-area-volume']};
  for (let i = 0; i < 5; i++) answer(state, 'sat-area-volume', NOW - 1000 + i, false);
  const next = M.choose(state, B, NOW, options);
  assert.equal(next.videoId, 'sat-linear-equation'); assert.equal(next.reason, 'unseen');
  for (const id of M.sections.maths.filter(id => id !== 'sat-area-volume')) {
    for (let i = 0; i < 5; i++) answer(state, id, NOW - 100 + i, false);
  }
  answer(state, 'sat-inferences', NOW - 10);
  const automatic = M.choose(state, B, NOW, {preferredVideoIds: options.preferredVideoIds});
  assert.equal(automatic.section, 'english'); assert.equal(automatic.reason, 'unseen');
  assert.equal(M.choose(state, B, NOW, options).repeat, true, 'manual Maths repeats always remain available');
  assert.equal(state.sessions.some(a => a.questionIndex === 1), false);
});

test('unsupported, malformed and excluded preferences cannot force unsafe or invented routes', () => {
  const state = E.fresh();
  for (const preferredVideoIds of [['sat-advanced-math'], ['unknown'], null, 'sat-area-volume']) {
    assert.equal(M.choose(state, B, NOW, {section: 'maths', preferredVideoIds}).videoId, 'sat-linear-equation');
  }
  const guest = answer(state, 'sat-area-volume', NOW - 1000, false); guest.participant = 'guest';
  const before = structuredClone(state);
  assert.equal(M.choose(state, B, NOW, {section: 'maths', preferredVideoIds: ['sat-area-volume']}).videoId, 'sat-linear-equation');
  assert.deepEqual(state, before);
  assert.equal(M.choose(E.fresh(), B, NOW, {section: 'maths', preferredVideoIds: ['sat-area-volume'], excludeVideoIds: ['sat-area-volume']}).videoId, 'sat-linear-equation');
});
test('screenshot review remains unverified, strips raw material by schema, and never creates test-completion credit',()=>{
 const domains=[{id:'algebra',measure:'difficulty',level:'easy'},{id:'expression-ideas',measure:'difficulty',level:'hard'}];
 const prefs=freeze({other:'keep',satUntil:NOW+DAY,official:{sat:{until:NOW+DAY},ielts:{doneAt:NOW-1}}});
 const next=O.saveScreenshotReview(prefs,domains,NOW);
 assert.deepEqual(O.preferredVideoIds(next,NOW),['sat-linear-equation','sat-transitions']);
 assert.equal(next.satReview.source,'unverified_sat_screenshot');assert.equal(next.satDoneAt,undefined);
 assert.equal(next.official.sat.doneAt,undefined);assert.equal(next.official.sat.until,undefined);
 assert.equal(next.other,'keep');assert.deepEqual(next.official.ielts,prefs.official.ielts);
 assert.deepEqual(Object.keys(next.satReview).sort(),['domains','reviewedAt','source','version']);
 domains[0].level='hard';assert.equal(O.getReview(next,NOW).domains[0].level,'easy');
 assert.throws(()=>O.saveScreenshotReview({},[{id:'algebra',measure:'difficulty',level:'easy',name:'private'},domains[1]],NOW));
 assert.throws(()=>O.saveScreenshotReview({},[],NOW));assert.throws(()=>O.saveScreenshotReview({},domains,NOW+0.5));
 const invalid=structuredClone(next);invalid.satReview.domains[0].name='private';assert.equal(O.getReview(invalid,NOW),null);
 const future=structuredClone(next);future.satReview.reviewedAt=NOW+1;assert.equal(O.getReview(future,NOW),null);
 assert.equal(O.stage(next,NOW),'targets');assert.equal(O.stage(O.clearReview(next),NOW),'test');
});
test('screenshot preferences route to existing short checks without changing bank or prior attempts',()=>{
 const domains=[{id:'algebra',measure:'difficulty',level:'easy'},{id:'advanced-math',measure:'difficulty',level:'easy'}];
 const prefs=O.saveScreenshotReview({},domains,NOW),state=E.fresh();
 const before=structuredClone(state),bank=JSON.stringify(B);
 const result=M.choose(state,B,NOW,{preferredVideoIds:O.preferredVideoIds(prefs,NOW),section:'maths'});
 assert.equal(result.videoId,'sat-linear-equation');assert.equal(result.reason,'official-target');
 assert.deepEqual(state,before);assert.equal(JSON.stringify(B),bank);
 assert.deepEqual(O.preferredVideoIds(prefs,NOW),['sat-linear-equation']);
});
