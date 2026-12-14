const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/medical-plan.js');
const V = require('../src/video-engine.js');
const B = require('../src/video-content.js');
const I = require('../src/ielts-engine.js');
const R = require('../src/ielts-improvement-model.js');
const DAY = 86400000;
const NOW = Date.parse('2026-11-16T20:00:00Z');
const KEYS = {biology: 'hendrik-imat-bio-v1', chemistry: 'hendrik-chemistry-v1', physics: 'hendrik-physics-v1', ielts: I.KEY, sat: V.MODULE_ID};
const chemistry = {concept: 'concentration_dilution', skill: 'dilution_amount_conservation', lastEvidenceAt: NOW - 2 * DAY, dueAt: NOW - DAY, eligible: true, reason: 'unresolved-skill'};
let serial = 0;
function ordinary(subject, at, overrides = {}) {
  return {id: subject + '-' + (++serial), kind: subject === 'biology' ? 'imat' : 'quantitative',
    concept: subject === 'chemistry' ? 'concentration_dilution' : subject === 'physics' ? 'pressure' : 'transport',
    stage: 'done', startedAt: at - 5000, answeredAt: at - 3000, checkAnsweredAt: at,
    completedAt: at, correct: true, checkCorrect: true, confidence: 'sure', independent: true,
    ...overrides};
}
function moduleOf(sessions, activeId = null) { return {version: 1, serial: sessions.length, sessions, cards: {}, activeId}; }
function ielts(kind, at, {empty = false, recorded = false} = {}) {
  const state = I.fresh(), a = I.start(state, {kind, title: 'Synthetic sample', taskIds: ['synthetic-' + kind], mode: 'short'}, at - 5000);
  if (!empty) a.texts = {task: 'My own short practice response, without any automatic assessment.'};
  if (recorded) a.recorded = true;
  I.submit(state, [], at);
  return a;
}
function readyCore() {
  return {
    [KEYS.biology]: moduleOf([ordinary('biology', NOW - DAY)]),
    [KEYS.chemistry]: moduleOf([ordinary('chemistry', NOW - 2 * DAY)]),
    [KEYS.ielts]: {...I.fresh(), sessions: [ielts('writing', NOW - 8 * DAY), ielts('speaking', NOW - 7 * DAY)]}
  };
}
const build = (modules = {}, options = {}, now = NOW) => M.build(modules, now, {bank: B, chemistry, ...options});

test('IELTS is the first daily suggestion even after yesterday’s productive practice, never a gate',()=>{
 const modules=readyCore();modules[KEYS.ielts].sessions=[ielts('writing',NOW-DAY),ielts('speaking',NOW-2*DAY)];
 modules[KEYS.chemistry].sessions=[ordinary('chemistry',NOW-8*DAY)];
 const first=build(modules);assert.equal(first.primary.subject,'ielts');
 const next=build(modules,{prefs:{deferred:{ielts:NOW+DAY}}});assert.equal(next.primary.subject,'chemistry');
});

test('a valid review recommendation leads directly to the frozen response without creating work',()=>{
 const modules=readyCore(),source=modules[KEYS.ielts].sessions[0],before=structuredClone(modules);
 const r=build(modules,{ieltsReview:{sessionId:source.id,kind:'writing',reason:'feedback'}});
 assert.equal(r.primary.kind,'ielts-revision');assert.equal(r.primary.sessionId,source.id);
 assert.match(r.primary.href,/review=1#improve$/);assert.equal(r.primary.skill,'writing');assert.deepEqual(modules,before);
});

test('worked productive draft takes precedence over a review of a different IELTS skill',()=>{
 const modules=readyCore(),source=modules[KEYS.ielts].sessions[0],s=modules[KEYS.ielts];
 const draft=I.start(s,{kind:'speaking',taskIds:['speech'],title:'Own draft'},NOW-1000);draft.texts={speech:'A saved thought to finish.'};
 const r=build(modules,{ieltsReview:{sessionId:source.id,kind:'writing',reason:'feedback'}});
 assert.equal(r.primary.kind,'resume');assert.equal(r.primary.sessionId,draft.id);assert.equal(r.primary.skill,'speaking');
});

test('finishing a local revision lets chemistry follow without manufacturing an IELTS block',()=>{
 const modules=readyCore(),before=structuredClone(modules),count=modules[KEYS.ielts].sessions.length;
 const r=build(modules,{ieltsReviewAt:NOW-500});assert.equal(r.primary.subject,'chemistry');
 assert.equal(modules[KEYS.ielts].sessions.length,count);assert.deepEqual(modules,before);
 assert.equal(build(modules,{ieltsReviewAt:NOW+DAY}).primary.subject,'ielts');
});

test('missing, guest, duplicated or mismatched source cannot become a revision recommendation',()=>{
 for(const change of [a=>{a.participant='guest';},a=>{a.kind='reading';},a=>{a.completedAt=0;},a=>{a.completedAt=NOW+DAY;}]){
  const modules=readyCore(),a=modules[KEYS.ielts].sessions[0];change(a);
  assert.notEqual(build(modules,{ieltsReview:{sessionId:a.id,kind:'writing',reason:'feedback'}}).primary.kind,'ielts-revision');
 }
 const modules=readyCore(),a=modules[KEYS.ielts].sessions[0];modules[KEYS.ielts].sessions.push(structuredClone(a));
 assert.notEqual(build(modules,{ieltsReview:{sessionId:a.id,kind:'writing',reason:'feedback'}}).primary.kind,'ielts-revision');
 assert.notEqual(build(readyCore(),{ieltsReview:{sessionId:'missing',kind:'writing',reason:'feedback'}}).primary.kind,'ielts-revision');
});
function satAnswer(state, videoId, at, {help = false, correct = true} = {}) {
  const a = V.start(state, B, at - 1000, videoId), q = V.question(B, a);
  if (help) V.expose(state, 'gist', at - 500);
  a.selected = correct ? q.answer : (q.answer + 1) % q.options.length;
  a.confidence = 'sure'; V.submit(state, B, at); return a;
}
function satReady({correct = true, help = false} = {}) {
  const state = V.fresh();
  satAnswer(state, 'sat-linear-equation', NOW - 3 * DAY, {correct, help});
  satAnswer(state, 'sat-inferences', NOW - 3 * DAY + 1000, {correct, help});
  satAnswer(state, 'sat-linear-model', NOW - 2 * DAY, {correct, help});
  satAnswer(state, 'sat-transitions', NOW - DAY, {correct, help});
  return state;
}

test('an old worked physics check cannot indefinitely starve overdue IELTS production', () => {
  const modules = readyCore(), unfinished = ordinary('physics', NOW - 1000, {id: 'pressure-draft', stage: 'check', completedAt: 0, checkAnsweredAt: 0, checkCorrect: null});
  modules[KEYS.physics] = moduleOf([unfinished], unfinished.id);
  const r = build(modules);
  assert.equal(r.primary.subject, 'ielts');
  assert.match(r.primary.href, /ielts\.html\?guided=1&skill=writing/);
  assert.ok(r.resumes.some(x => x.href.includes('subject=physics') && x.href.includes('concept=pressure')));
});

test('a genuinely worked IELTS draft resumes within the chosen subject rather than creating another task', () => {
  const modules = readyCore();
  const state = modules[KEYS.ielts], a = I.start(state, {kind: 'writing', title: 'Draft', taskIds: ['draft'], mode: 'short'}, NOW - 1000);
  a.texts = {draft: 'An unfinished response that must remain saved.'};
  I.pause(state, NOW - 500);
  const before = structuredClone(modules), r = build(modules);
  assert.equal(r.primary.subject, 'ielts');
  assert.equal(r.primary.kind, 'resume');
  assert.match(r.primary.href, /ielts\.html/);
  assert.deepEqual(modules, before);
});

test('meaningful IELTS completion leads to due chemistry, then biology after chemistry completes', () => {
  const modules = readyCore();
  let r = build(modules); assert.equal(r.primary.subject, 'ielts');
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 1000));
  r = build(modules);
  assert.equal(r.primary.subject, 'chemistry');
  assert.match(r.primary.href, /subject=chemistry/);
  assert.match(r.primary.href, /concept=concentration_dilution/);
  assert.match(r.primary.href, /skill=dilution_amount_conservation/);
  assert.match(r.primary.href, /from=plan/);
  modules[KEYS.chemistry].sessions.push(ordinary('chemistry', NOW - 500));
  r = build(modules);
  assert.equal(r.primary.subject, 'biology');
  assert.match(r.primary.href, /imat\.html\?guided=8/);
});

test('an empty IELTS submit, opened task or SAT English answer does not satisfy IELTS production', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 1000, {empty: true}));
  const s = I.start(modules[KEYS.ielts], {kind: 'speaking', taskIds: ['open'], title: 'Only open'}, NOW - 500);
  assert.equal(s.completedAt, 0);
  modules[KEYS.sat] = satReady();
  assert.equal(build(modules).primary.subject, 'ielts');
});

test('recent IELTS reading/listening and drills do not reset the productive-skills gap', () => {
  const modules = readyCore();
  for (const [i, kind] of ['reading', 'listening', 'drill'].entries()) modules[KEYS.ielts].sessions.push({
    id: 'recent-' + kind, kind, startedAt: NOW - 5000 + i * 100,
    completedAt: NOW - 2000 + i * 100, status: 'submitted',
    answers: {q: 'learner response'}, results: [{blank: false, correct: true}]
  });
  const r = build(modules);
  assert.equal(r.primary.subject, 'ielts');
  assert.match(r.primary.href, /skill=writing/);
});

test('a missing productive IELTS skill is suggested without forcing both productive tasks on one day', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions = [ielts('speaking', NOW - DAY)];
  assert.match(build(modules).primary.href, /skill=writing/);
  modules[KEYS.ielts].sessions.push(ielts('speaking', NOW - 1000));
  assert.notEqual(build(modules).primary.subject, 'ielts', 'one real productive sample today allows science to return');
});

test('a successful supported chemistry check does not hide a supplied unresolved exact-skill recommendation', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 1000));
  modules[KEYS.chemistry].sessions = [ordinary('chemistry', NOW - 2 * DAY, {correct: false, checkCorrect: true, independent: true})];
  const r = build(modules);
  assert.equal(r.primary.subject, 'chemistry');
  assert.match(r.primary.href, /skill=dilution_amount_conservation/);
});

test('a chosen chemistry step preserves its worked unfinished concept instead of overriding it with another gap', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 1000));
  const a = ordinary('chemistry', NOW - 500, {id: 'saved-polarity', concept: 'bonding_polarity', stage: 'check', completedAt: 0, checkAnsweredAt: 0, checkCorrect: null});
  modules[KEYS.chemistry].sessions.push(a); modules[KEYS.chemistry].activeId = a.id;
  const r = build(modules);
  assert.equal(r.primary.subject, 'chemistry');
  assert.equal(r.primary.kind, 'resume');
  assert.match(r.primary.href, /concept=bonding_polarity/);
  assert.doesNotMatch(r.primary.href, /skill=dilution_amount_conservation/);
});

test('after all three core areas have submitted work today, a remaining physics check can be offered without creating activity', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 3000));
  modules[KEYS.chemistry].sessions.push(ordinary('chemistry', NOW - 2000));
  modules[KEYS.biology].sessions.push(ordinary('biology', NOW - 1000));
  const a = ordinary('physics', NOW - DAY, {id: 'pressure-check', stage: 'check', completedAt: 0, checkAnsweredAt: 0, checkCorrect: null});
  modules[KEYS.physics] = moduleOf([a], a.id);
  const before = structuredClone(modules), r = build(modules);
  assert.equal(r.primary.subject, 'physics');
  assert.equal(r.primary.kind, 'resume');
  assert.deepEqual(modules, before);
  const second = {...a, id: 'older-pressure-check', startedAt: a.startedAt - 1000, answeredAt: a.answeredAt - 1000};
  modules[KEYS.physics].sessions.push(second);
  const deferred = build(modules, {prefs: {deferred: {[r.primary.key]: NOW + DAY, physics: NOW + DAY}}});
  assert.notEqual(deferred.primary.subject, 'physics', 'choosing another subject must not immediately offer a second physics draft');
});

test('local Later preferences change navigation without mutating learning history or creating credit', () => {
  const modules = readyCore(), before = structuredClone(modules), first = build(modules);
  const prefs = {deferred: {[first.primary.key]: NOW + DAY}};
  const next = build(modules, {prefs});
  assert.notEqual(next.primary.key, first.primary.key);
  assert.deepEqual(modules, before);
  assert.deepEqual(prefs, {deferred: {[first.primary.key]: NOW + DAY}});
  assert.equal(build(modules, {prefs}, NOW + DAY + 1).primary.subject, 'ielts');
});

test('deferring the currently offered core choices never leaves the learner without a usable action', () => {
  const modules = readyCore(), prefs = {deferred: {}}, seen = new Set();
  for (let i = 0; i < 6; i++) {
    const r = build(modules, {prefs});
    assert.equal(typeof r.primary.title, 'string');
    assert.ok(r.primary.href.startsWith('./'), 'a local study entry remains available');
    if (seen.has(r.primary.key)) break;
    seen.add(r.primary.key); prefs.deferred[r.primary.key] = NOW + DAY;
  }
  assert.ok(seen.size >= 2);
});

test('future, guest and duplicate submissions cannot falsely make overdue IELTS current', () => {
  for (const mutate of [
    a => { a.completedAt = NOW + DAY; a.startedAt = NOW + DAY - 1000; },
    a => { a.participant = 'guest'; },
    a => { a.participant = 'unknown'; }
  ]) {
    const modules = readyCore(), a = ielts('writing', NOW - 1000); mutate(a); modules[KEYS.ielts].sessions.push(a);
    assert.equal(build(modules).primary.subject, 'ielts');
  }
  const modules = readyCore(), a = ielts('writing', NOW - 1000);
  modules[KEYS.ielts].sessions.push(a, structuredClone(a));
  assert.equal(build(modules).primary.subject, 'ielts');
});

test('SAT diagnostic suggestion requires both sections, multiple authored items and three Tallinn study dates', () => {
  const modules = {[KEYS.sat]: satReady({correct: false, help: true})};
  const before = structuredClone(modules), r = build(modules);
  assert.ok(r.sat, 'a diagnostic is useful without an accuracy or unsupported-mastery gate');
  assert.equal(r.sat.href, 'https://satsuite.collegeboard.org/practice/practice-tests/bluebook');
  assert.equal(r.sat.deviceHref, 'https://bluebook.collegeboard.org/students/prepare-your-device/approved-devices');
  assert.deepEqual(modules, before);
  const onlyMaths = V.fresh();
  for (let i = 0; i < 3; i++) satAnswer(onlyMaths, ['sat-linear-equation', 'sat-linear-model', 'sat-area-volume'][i], NOW - (3 - i) * DAY);
  assert.equal(build({[KEYS.sat]: onlyMaths}).sat, null);
  const oneDay = V.fresh();
  for (const [i, id] of ['sat-linear-equation', 'sat-inferences', 'sat-linear-model', 'sat-transitions'].entries()) satAnswer(oneDay, id, NOW - 10000 + i * 1000);
  assert.equal(build({[KEYS.sat]: oneDay}).sat, null);
});

test('SAT viewing, repeated item copies and unknown authored references cannot create baseline eligibility', () => {
  const repeated = V.fresh();
  for (let day = 3; day > 0; day--) {
    satAnswer(repeated, 'sat-linear-equation', NOW - day * DAY);
    satAnswer(repeated, 'sat-inferences', NOW - day * DAY + 100);
  }
  // Make each submission refer to the same actual authored item per section.
  for (const a of repeated.sessions) { const v = V.video(B, a.videoId); a.questionIndex = 0; a.questionId = v.questions[0].id; }
  assert.equal(build({[KEYS.sat]: repeated}).sat, null);
  for (const change of [
    a => { a.answeredAt = 0; a.completedAt = 0; a.stage = 'question'; a.openedAt = NOW - 100; },
    a => { a.questionId = 'not-an-authored-item'; },
    a => { a.participant = 'guest'; },
    a => { a.answeredAt = NOW + DAY; a.completedAt = a.answeredAt; }
  ]) {
    const state = satReady(); change(state.sessions.at(-1));
    assert.equal(build({[KEYS.sat]: state}).sat, null);
  }
  const state = satReady(); state.sessions.push(structuredClone(state.sessions.at(-1)));
  assert.equal(build({[KEYS.sat]: state}).sat, null);
});

test('SAT distinct-day evidence uses Europe/Tallinn midnight rather than UTC', () => {
  const state = V.fresh();
  satAnswer(state, 'sat-linear-equation', Date.parse('2026-11-13T21:50:00Z'));
  satAnswer(state, 'sat-inferences', Date.parse('2026-11-13T22:10:00Z'));
  satAnswer(state, 'sat-linear-model', Date.parse('2026-11-14T22:10:00Z'));
  satAnswer(state, 'sat-transitions', Date.parse('2026-11-14T22:11:00Z'));
  assert.ok(build({[KEYS.sat]: state}).sat, 'three Tallinn dates even though only two UTC dates');
});

test('SAT Later and already-done self-report suppress only the invitation, not canonical answers or study guidance', () => {
  const modules = {[KEYS.sat]: satReady()}, before = structuredClone(modules);
  for (const prefs of [{satUntil: NOW + DAY}, {satDoneAt: NOW - 1000}]) {
    const r = build(modules, {prefs});
    assert.equal(r.sat, null); assert.ok(r.primary.href);
    assert.deepEqual(modules, before);
  }
  assert.ok(build(modules, {prefs: {satUntil: NOW - 1}}).sat);
});

test('home skips unavailable automatic chemistry without labelling it finished or creating learning evidence', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 1000));
  const before = structuredClone(modules);
  const result = build(modules, {chemistry: null, chemistryAvailable: false});
  assert.equal(result.primary.subject, 'biology');
  assert.doesNotMatch(result.primary.href, /subject=chemistry/);
  assert.deepEqual(modules, before);
  assert.equal(build(modules, {chemistry: null}).primary.subject, 'chemistry', 'the availability option defaults to the existing behavior');
});

test('a saved chemistry step or eligible exact skill remains reachable when generic chemistry is unavailable', () => {
  const modules = readyCore();
  modules[KEYS.ielts].sessions.push(ielts('writing', NOW - 1000));
  assert.equal(build(modules, {chemistryAvailable: false}).primary.kind, 'chemistry-skill');
  const draft = ordinary('chemistry', NOW - 500, {id: 'saved-chemistry-check', stage: 'check', completedAt: 0, checkAnsweredAt: 0, checkCorrect: null});
  modules[KEYS.chemistry].sessions.push(draft);
  const before = structuredClone(modules), result = build(modules, {chemistry: null, chemistryAvailable: false});
  assert.equal(result.primary.subject, 'chemistry');
  assert.equal(result.primary.kind, 'resume');
  assert.equal(result.primary.sessionId, draft.id);
  assert.deepEqual(modules, before);
});

test('a short IELTS recommendation resumes the exact untimed draft it names', () => {
  const modules = readyCore(), state = modules[KEYS.ielts];
  const draft = I.start(state, {kind: 'writing', taskIds: ['specific-draft'], title: 'Saved short response', mode: 'short'}, NOW - 2000);
  draft.texts = {'specific-draft': 'My own response is still in progress.'};
  I.pause(state, NOW - 1000);
  const before = structuredClone(modules), result = build(modules), url = new URL(result.primary.href, 'https://example.test/');
  assert.equal(result.primary.kind, 'resume');
  assert.equal(url.searchParams.get('guided'), '1');
  assert.equal(url.searchParams.get('skill'), 'writing');
  assert.equal(url.searchParams.get('session'), draft.id);
  assert.deepEqual(modules, before);
});

test('timed IELTS work remains a separate recovery link and is never replaced by a guided short sample', () => {
  const modules = readyCore(), state = modules[KEYS.ielts];
  const timed = I.start(state, {kind: 'writing', taskIds: ['timed-draft'], title: 'Saved timed response', minutes: 35, mode: 'full'}, NOW - 2000);
  timed.texts = {'timed-draft': 'My own timed response must remain untouched.'};
  const before = structuredClone(modules), result = build(modules), recovery = result.resumes.find(r => r.sessionId === timed.id);
  assert.equal(result.primary.subject, 'ielts');
  assert.equal(result.primary.kind, 'ielts-sample');
  assert.equal(recovery.timed, true);
  assert.equal(recovery.href, './ielts.html#progress');
  assert.match(recovery.title, /ajaproovi/);
  assert.doesNotMatch(recovery.href, /guided|session=/);
  assert.deepEqual(modules, before);
  assert.equal(timed.deadline, before[KEYS.ielts].sessions.find(a => a.id === timed.id).deadline);
});

const FOCUS_NOW = Date.parse('2026-11-30T12:00:00Z');
const focusBuild = (modules = {}, options = {}, now = FOCUS_NOW) => build(modules, options, now);
function focusSample(kind, at, {correct = false} = {}) {
  if (['writing', 'speaking'].includes(kind)) {
    const a = ielts(kind, at); a.texts = {[a.taskIds[0]]: a.texts.task}; return a;
  }
  const state = I.fresh(), a = I.start(state, {kind, title: 'Synthetic short practice', taskIds: ['synthetic-' + kind]}, at - 5000);
  const q = {id: 'synthetic-' + kind + '-question', answer: 'evidence', type: 'short-answer'};
  I.answer(state, q.id, correct ? 'evidence' : 'own attempt', at - 1000);
  I.submit(state, [q], at);
  return a;
}
function focusModules(samples = []) {
  return {
    [KEYS.ielts]: {...I.fresh(), sessions: samples},
    [KEYS.chemistry]: moduleOf([ordinary('chemistry', FOCUS_NOW - 10 * DAY)]),
    [KEYS.biology]: moduleOf([ordinary('biology', FOCUS_NOW - 5 * DAY)])
  };
}

test('IELTS priority has an inclusive Tallinn planning window, never a confirmed test date or countdown', () => {
  const start = Date.parse('2026-11-29T22:00:00Z'), end = Date.parse('2026-12-21T21:59:59.999Z');
  assert.equal(focusBuild({}, {}, start - 1).focus, null);
  for (const now of [start, FOCUS_NOW, Date.parse('2026-12-17T22:00:00Z'), end]) {
    assert.deepEqual(focusBuild({}, {}, now).focus, {
      subject: 'ielts', label: 'IELTS on praegu esikohal', startsOn: '2026-11-30', endsOn: '2026-12-21',
      timeZone: 'Europe/Tallinn', planningAssumption: true
    });
  }
  const after = end + 1, modules = focusModules([focusSample('writing', after - 1)]);
  assert.equal(focusBuild(modules, {}, after).focus, null);
  assert.equal(focusBuild(modules, {}, after).primary.subject, 'chemistry');
  assert.equal(focusBuild({}, {}, NaN).focus, null);
});

test('the Tallinn boundary works even if the browser prints month/day/year', () => {
  const {readFileSync}=require('node:fs'),vm=require('node:vm');
  const scope={Intl:{DateTimeFormat:class extends Intl.DateTimeFormat{
    constructor(locale,options){super('en-US',options);}
  }}};
  vm.runInNewContext(readFileSync(require.resolve('../src/medical-plan.js'),'utf8'),scope);
  const switchAt=Date.parse('2026-12-21T22:00:00Z');
  assert.equal(scope.MedicalPlan.build({},switchAt-1).focus?.subject,'ielts');
  assert.equal(scope.MedicalPlan.build({},switchAt).primary.subject,'chemistry');
});

test('after the focus, short visits rotate sciences even without daily English or correct answers', () => {
  const now = Date.parse('2026-12-22T13:00:00Z');
  const modules = focusModules([]);
  const saved = ordinary('chemistry', now-12*DAY, {id:'chem-step',concept:'moles_stoichiometry',
    stage:'lesson',correct:false,checkAnsweredAt:0,checkCorrect:null,completedAt:0});
  modules[KEYS.chemistry].sessions.push(saved);
  const before = structuredClone(modules);
  const first = build(modules, {}, now);
  assert.equal(first.primary.sessionId,saved.id);
  assert.match(first.primary.href,/subject=chemistry.*concept=moles_stoichiometry/);
  assert.deepEqual(modules,before);
  Object.assign(saved,{stage:'done',checkAnsweredAt:now,checkCorrect:false,completedAt:now});
  assert.equal(build(modules,{},now+DAY).primary.subject,'biology');
  modules[KEYS.biology].sessions.push(ordinary('biology',now+DAY));
  assert.equal(build(modules,{},now+2*DAY).primary.subject,'chemistry');
  assert.equal(build(modules,{},now+2*DAY).focus,null);
});

test('after the focus, deferring science can go directly to a saved IELTS draft, with timers intact', () => {
  const now = Date.parse('2026-12-23T09:00:00Z'), modules=focusModules();
  const english=modules[KEYS.ielts];
  const draft=I.start(english,{kind:'writing',taskIds:['sample'],title:'Short draft'},now-DAY);
  draft.texts.sample='A draft to continue.';
  I.pause(english,now-DAY+1000);
  const timed=I.start(english,{kind:'speaking',mode:'full',taskIds:['other'],title:'Timed'},now-1000);
  timed.texts.other='A separate sample.';
  const before=structuredClone(modules),prefs={deferred:{chemistry:now+DAY,biology:now+DAY}};
  const normal=build(modules,{},now);
  assert.equal(normal.primary.subject,'chemistry');
  assert.ok(normal.resumes.some(r=>r.sessionId===draft.id));
  const alternative=build(modules,{prefs},now);
  assert.equal(alternative.primary.sessionId,draft.id);
  assert.ok(alternative.resumes.some(r=>r.sessionId===timed.id&&r.timed));
  assert.deepEqual(modules,before);
});

test('focus covers all four IELTS skills using submitted-work recency before repeating one', () => {
  const modules = focusModules(), seen = [];
  for (let i = 0; i < 4; i++) {
    const before = structuredClone(modules), result = focusBuild(modules);
    assert.equal(result.primary.subject, 'ielts');
    assert.equal(result.primary.kind, 'ielts-sample');
    assert.match(result.primary.href, /guided=1&skill=/);
    assert.equal(new URL(result.primary.href, 'https://example.test/').searchParams.get('practice'), 'next');
    assert.doesNotMatch(result.primary.href, /full|timed/);
    assert.deepEqual(modules, before);
    seen.push(result.primary.skill);
    modules[KEYS.ielts].sessions.push(focusSample(result.primary.skill, FOCUS_NOW - 4000 + i * 1000));
  }
  assert.deepEqual(seen, ['writing', 'speaking', 'reading', 'listening']);
  assert.equal(focusBuild(modules).primary.skill, 'writing');
});

test('focus keeps IELTS primary after production today and when every core subject has worked today', () => {
  const modules = focusModules([focusSample('writing', FOCUS_NOW - 1000), focusSample('speaking', FOCUS_NOW - DAY)]);
  assert.equal(focusBuild(modules).primary.skill, 'reading');
  modules[KEYS.chemistry].sessions.push(ordinary('chemistry', FOCUS_NOW - 500));
  modules[KEYS.biology].sessions.push(ordinary('biology', FOCUS_NOW - 200));
  const physics = ordinary('physics', FOCUS_NOW - DAY, {id: 'focus-physics-check', stage: 'check', completedAt: 0, checkAnsweredAt: 0, checkCorrect: null});
  modules[KEYS.physics] = moduleOf([physics], physics.id);
  const result = focusBuild(modules);
  assert.equal(result.primary.subject, 'ielts');
  assert.equal(result.primary.skill, 'reading');
  assert.ok(result.resumes.some(r => r.sessionId === physics.id));
});

test('focus skill choice ignores repeated correct scores, cards, evaluations and mere task opens', () => {
  const kinds = ['writing', 'speaking', 'reading', 'listening'];
  const modules = focusModules(kinds.map((kind, i) => focusSample(kind, FOCUS_NOW - (4 - i) * DAY)));
  const before = focusBuild(modules).primary;
  modules[KEYS.ielts].cards = {anything: {correct: true, due: FOCUS_NOW + DAY, interval: 30 * DAY}};
  modules[KEYS.ielts].evaluations = [{sessionId: modules[KEYS.ielts].sessions[0].id, band: 9, at: FOCUS_NOW}];
  for (const a of modules[KEYS.ielts].sessions) { a.score = 100; a.total = 100; for (const r of a.results || []) { r.correct = true; r.repeated = true; } }
  I.start(modules[KEYS.ielts], {kind: 'writing', taskIds: ['opened-only'], title: 'Only opened'}, FOCUS_NOW - 100);
  assert.equal(focusBuild(modules).primary.key, before.key);
  assert.equal(before.skill, 'writing');
  modules[KEYS.ielts].sessions.push(focusSample('writing', FOCUS_NOW - 50));
  assert.equal(focusBuild(modules).primary.skill, 'speaking', 'a real new response changes recency independently of its score');
});

test('focus resumes productive drafts first and retains scored drafts until production or revision today', () => {
  for (const skill of ['writing', 'speaking', 'reading', 'listening']) {
    const source = focusSample('writing', FOCUS_NOW - DAY), modules = focusModules([source]);
    const draft = I.start(modules[KEYS.ielts], {kind: skill, taskIds: ['focus-draft'], title: 'Saved own work'}, FOCUS_NOW - 2000);
    if (['reading', 'listening'].includes(skill)) I.answer(modules[KEYS.ielts], 'question', 'My answer', FOCUS_NOW - 1500);
    else draft.texts = {'focus-draft': 'My unfinished own response.'};
    I.pause(modules[KEYS.ielts], FOCUS_NOW - 1000);
    const before = structuredClone(modules), result = focusBuild(modules, {ieltsReview: {sessionId: source.id, kind: 'writing', reason: 'feedback'}});
    const scored = ['reading', 'listening'].includes(skill);
    if (scored) {
      assert.equal(result.primary.kind, 'ielts-revision');
      assert.ok(result.resumes.some(r => r.sessionId === draft.id));
      const after = focusBuild(modules, {ieltsReviewAt: FOCUS_NOW - 100});
      assert.equal(after.primary.kind, 'resume');
      assert.equal(after.primary.sessionId, draft.id);
      assert.doesNotMatch(result.ieltsFeedbackHref, /skill=(reading|listening)/);
    } else {
      assert.equal(result.primary.kind, 'resume');
      assert.equal(result.primary.sessionId, draft.id);
      const url = new URL(result.primary.href, 'https://example.test/');
      assert.equal(url.searchParams.get('skill'), skill);
      assert.equal(url.searchParams.get('session'), draft.id);
    }
    assert.doesNotMatch(result.primary.href, /practice=next/);
    assert.equal(result.freshProduction.skill, 'speaking');
    assert.match(result.freshProduction.href, /practice=new$/);
    assert.deepEqual(modules, before);
  }
});

test('focus unfinished revisions precede practice, while self-check invitations cannot starve missing skills', () => {
  const source = focusSample('writing', FOCUS_NOW - DAY), modules = focusModules([source, focusSample('speaking', FOCUS_NOW - 2 * DAY)]);
  for (const review of [
    {sessionId: source.id, kind: 'writing', reason: 'feedback'},
    {sessionId: source.id, kind: 'writing', reason: 'draft', entry: {text: 'A saved revision in progress.', completedAt: 0}}
  ]) {
    const before = structuredClone(modules), result = focusBuild(modules, {ieltsReview: review});
    assert.equal(result.primary.kind, 'ielts-revision');
    assert.equal(result.primary.sessionId, source.id);
    assert.doesNotMatch(result.primary.href, /practice=next/);
    assert.equal(focusBuild(modules, {ieltsReview: review, ieltsReviewAt: FOCUS_NOW + DAY}).primary.kind, 'ielts-revision');
    assert.deepEqual(modules, before);
    const done = focusBuild(modules, {ieltsReview: review, ieltsReviewAt: FOCUS_NOW - 100});
    assert.equal(done.primary.subject, 'ielts');
    assert.equal(done.primary.kind, 'ielts-sample');
    assert.equal(done.primary.skill, 'reading');
    assert.match(done.primary.href, /practice=next/);
    modules[KEYS.ielts].sessions.push(focusSample('reading', FOCUS_NOW - 50));
    assert.equal(focusBuild(modules, {ieltsReview: review, ieltsReviewAt: FOCUS_NOW - 100}).primary.skill, 'listening');
    modules[KEYS.ielts].sessions.pop();
    assert.deepEqual(modules, before, 'local review completion never writes a submitted sample or score');
  }
  for (const review of [
    {sessionId: source.id, kind: 'writing', reason: 'self-check'},
    {sessionId: source.id, kind: 'writing', reason: 'draft'},
    {sessionId: source.id, kind: 'writing', reason: 'draft', entry: {text: ' ', completedAt: 0}},
    {sessionId: source.id, kind: 'writing', reason: 'draft', entry: {text: 'Already done.', completedAt: FOCUS_NOW - 100}}
  ]) assert.equal(focusBuild(modules, {ieltsReview: review}).primary.skill, 'speaking');
  const allFour = focusModules(['writing', 'speaking', 'reading', 'listening'].map((kind, i) => focusSample(kind, FOCUS_NOW - (4 - i) * DAY)));
  assert.equal(focusBuild(allFour, {ieltsReviewAt: FOCUS_NOW - 100}).primary.skill, 'writing', 'local done does not make the source skill recently submitted');
});

test('real local review completion releases another pending review for four-skill practice without altering submitted work', () => {
  const writing = focusSample('writing', FOCUS_NOW - DAY), speaking = focusSample('speaking', FOCUS_NOW - 2 * DAY);
  const modules = focusModules([writing, speaking]), state = modules[KEYS.ielts];
  state.evaluations = [writing, speaking].map((a, i) => ({id: 'focus-feedback-' + a.kind, sessionId: a.id, kind: a.kind,
    source: 'Teacher', feedback: 'Clarify one reason in your own response.', at: FOCUS_NOW - 5000 - i * 1000}));
  const saved = new Map(), storage = {getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value)};
  const before = structuredClone(modules), review = R.choose(state, R.read(storage).state, FOCUS_NOW);
  assert.equal(review.sessionId, writing.id);
  assert.equal(focusBuild(modules, {ieltsReview: review}).primary.kind, 'ielts-revision');
  assert.equal(R.save(storage, writing, {text: 'My revised reason gives one concrete example.'}, FOCUS_NOW - 100, {complete: true}).ok, true);
  const notebook = R.read(storage).state, otherReview = R.choose(state, notebook, FOCUS_NOW);
  assert.equal(otherReview.sessionId, speaking.id);
  assert.equal(otherReview.reason, 'feedback');
  const result = focusBuild(modules, {ieltsReview: otherReview, ieltsReviewAt: R.latestCompletedAt(state, notebook, FOCUS_NOW)});
  assert.equal(result.primary.skill, 'reading');
  assert.equal(result.primary.kind, 'ielts-sample');
  assert.match(result.primary.href, /practice=next/);
  assert.deepEqual(modules, before);
});

test('focus Later respects route and subject deferral without trapping the learner in IELTS', () => {
  const source = focusSample('writing', FOCUS_NOW - DAY), modules = focusModules([source]);
  for (const options of [{}, {ieltsReview: {sessionId: source.id, kind: 'writing', reason: 'feedback'}}]) {
    const before = structuredClone(modules), first = focusBuild(modules, options);
    for (const key of [first.primary.key, 'ielts']) {
      const prefs = {deferred: {[key]: FOCUS_NOW + DAY}}, savedPrefs = structuredClone(prefs);
      const result = focusBuild(modules, {...options, prefs});
      assert.equal(result.primary.subject, 'chemistry');
      assert.deepEqual(modules, before);
      assert.deepEqual(prefs, savedPrefs);
      assert.equal(focusBuild(modules, {...options, prefs}, FOCUS_NOW + DAY + 1).primary.subject, 'ielts');
    }
  }
  const draft = I.start(modules[KEYS.ielts], {kind: 'listening', taskIds: ['draft'], title: 'Saved listening answer'}, FOCUS_NOW - 1000);
  I.answer(modules[KEYS.ielts], 'question', 'own answer', FOCUS_NOW - 500);
  const first = focusBuild(modules), prefs = {deferred: {[first.primary.key]: FOCUS_NOW + DAY}};
  const deferred = focusBuild(modules, {prefs});
  assert.equal(deferred.primary.subject, 'chemistry');
  assert.ok(deferred.resumes.some(r => r.sessionId === draft.id), 'Later keeps an explicit recovery link');
  const allLater = focusBuild(modules, {prefs: {deferred: {ielts: FOCUS_NOW + DAY, chemistry: FOCUS_NOW + DAY, biology: FOCUS_NOW + DAY}}});
  assert.equal(allLater.primary.kind, 'choice');
});

test('focus excludes future, nonlearner, paper, trial, duplicate and unsubmitted work from skill recency', () => {
  for (const mutate of [
    a => { a.participant = 'guest'; }, a => { a.participant = 'unknown'; },
    a => { a.paper = true; }, a => { a.id = 'trial-synthetic-writing'; },
    a => { a.startedAt = FOCUS_NOW + 1; }, a => { a.answeredAt = FOCUS_NOW + 1; },
    a => { a.checkAnsweredAt = FOCUS_NOW + 1; }, a => { a.completedAt = FOCUS_NOW + 1; },
    a => { a.updatedAt = FOCUS_NOW + 1; }, a => { a.taughtAt = FOCUS_NOW + 1; },
    a => { a.closed = true; }, a => { a.status = 'active'; },
    a => { a.texts = {}; a.wordCount = 500; }, a => { a.texts = {}; a.status = 'empty'; }
  ]) {
    const source = focusSample('writing', FOCUS_NOW - 1000); mutate(source);
    const modules = focusModules([source]);
    const result = focusBuild(modules, {ieltsReview: {sessionId: source.id, kind: 'writing', reason: 'feedback'}});
    assert.equal(result.primary.kind, 'ielts-sample');
    assert.equal(result.primary.skill, 'writing');
  }
  const source = focusSample('writing', FOCUS_NOW - 1000);
  assert.equal(focusBuild(focusModules([source, structuredClone(source)])).primary.skill, 'writing');
  const drill = {...focusSample('reading', FOCUS_NOW - 1000), kind: 'drill'};
  assert.equal(focusBuild(focusModules([drill])).primary.skill, 'writing');
});

test('focus keeps timed IELTS recovery separate from optional short practice', () => {
  const modules = focusModules([focusSample('writing', FOCUS_NOW - DAY), focusSample('speaking', FOCUS_NOW - 2 * DAY)]);
  const timed = I.start(modules[KEYS.ielts], {kind: 'reading', taskIds: ['timed'], title: 'Timed work', minutes: 60, mode: 'full'}, FOCUS_NOW - 1000);
  I.answer(modules[KEYS.ielts], 'question', 'saved timed answer', FOCUS_NOW - 500);
  const before = structuredClone(modules), result = focusBuild(modules);
  assert.equal(result.primary.kind, 'ielts-sample');
  assert.equal(result.primary.skill, 'speaking');
  assert.match(result.primary.href, /guided=1&skill=speaking/);
  assert.equal(result.resumes.find(r => r.sessionId === timed.id).href, './ielts.html#progress');
  assert.deepEqual(modules, before);
});


test('focus offers production before older scored-skill recency, then returns to all four skills', () => {
  const modules = focusModules([
    focusSample('listening', FOCUS_NOW - 20 * DAY),
    focusSample('reading', FOCUS_NOW - 1000, {correct: true}),
    focusSample('speaking', FOCUS_NOW - 7 * DAY),
    focusSample('writing', FOCUS_NOW - 3 * DAY)
  ]);
  const before = structuredClone(modules), first = focusBuild(modules);
  assert.equal(first.primary.skill, 'speaking');
  assert.match(first.primary.reason, /tagasisidet/);
  assert.equal(first.freshProduction, null);
  assert.deepEqual(modules, before);
  modules[KEYS.ielts].sessions.push(focusSample('speaking', FOCUS_NOW - 100));
  assert.equal(focusBuild(modules).primary.skill, 'listening');
  const tomorrow = FOCUS_NOW + DAY;
  assert.equal(focusBuild(modules, {}, tomorrow).primary.skill, 'writing');
});

test('a pending feedback point never hides direct new production or other subjects', () => {
  const source = focusSample('writing', FOCUS_NOW - DAY), modules = focusModules([source]);
  const options = {ieltsReview:{sessionId:source.id,kind:'writing',reason:'feedback'}};
  const before=structuredClone(modules), result=focusBuild(modules,options);
  assert.equal(result.primary.kind,'ielts-revision');
  assert.equal(result.freshProduction.href,'./ielts.html?guided=1&skill=speaking&practice=new');
  const later=focusBuild(modules,{...options,prefs:{deferred:{ielts:FOCUS_NOW+DAY}}});
  assert.equal(later.primary.subject,'chemistry');
  assert.equal(later.freshProduction,null);
  assert.deepEqual(modules,before);
});
