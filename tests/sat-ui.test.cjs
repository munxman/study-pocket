const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const B = require('../src/video-content.js');
const E = require('../src/video-engine.js');
const L = require('../src/video-links.js');
const M = require('../src/sat-practice-model.js');
const O = require('../src/sat-official-model.js');
const MedicalPlan = require('../src/medical-plan.js');
const OfficialPractice = require('../src/official-practice.js');
const NOW = Date.UTC(2026, 10, 16, 10);
const HTML = fs.readFileSync(require.resolve('../src/sat.html'), 'utf8');
const SCRIPT = fs.readFileSync(require.resolve('../src/sat.js'), 'utf8');

// This fixture executes the actual handlers with the real engine/content/model.
// It checks saved state and navigation, not physical-device rendering or focus.
function screen({search = '', initial = {}, online = true, encouragement, medicalNext, failWrites = false, failPreferenceWrites = false} = {}) {
  const rows = new Map(Object.entries(initial).map(([key, value]) => [key,
    typeof value === 'string' ? value : JSON.stringify(value)]));
  const writes = [], subscribers = new Map(), globalEvents = {};
  const elements = new Map([...HTML.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, {
    id, innerHTML: '', hidden: /^(geometry-calc-toggle|geometry-calc-panel)$/.test(id), events: {}, attrs: {},
    addEventListener(type, callback) { this.events[type] = callback; },
    setAttribute(key, value) { this.attrs[key] = String(value); },
    focus() { this.focused = true; }
  }]));
  const main = elements.get('sat-coach');
  let url = new URL('https://example.test/study-pocket/sat.html' + search);
  const store = {
    getItem: key => rows.get(key) ?? null,
    setItem(key, value) {
      if (failWrites) throw Error('Simulated storage unavailable');
      writes.push(key); rows.set(key, value);
    }
  };
  class Clock extends Date { static now() { return NOW; } }
  const context = {
    VIDEO_CONTENT: B, VideoEngine: E, VideoLinks: L, SatPracticeModel: M, SatOfficial: O, MedicalPlan, OfficialPractice, StudyEncouragement:encouragement, MedicalNext:medicalNext,
    localStorage: {getItem: key => rows.get(key) ?? null, setItem(key, value) { if (failPreferenceWrites) throw Error('Preference storage unavailable'); writes.push(key); rows.set(key, value); }},
    StudySync: { storage: store, subscribe(key, callback) { subscribers.set(key, callback); } },
    document: { getElementById: id => elements.get(id) || null },
    location: { get search() { return url.search; } },
    history: { replaceState(_state, _title, path) { url = new URL(path, url); } },
    navigator: { onLine: online }, URLSearchParams, Date: Clock,
    addEventListener(type, callback) { globalEvents[type] = callback; }
  };
  context.window = context;
  vm.runInNewContext(SCRIPT, context, {filename: 'sat.js'});
  return {
    main, rows, writes, elements,
    state: () => JSON.parse(store.getItem(E.MODULE_ID)),
    search: () => url.search,
    active: () => {
      const state = JSON.parse(store.getItem(E.MODULE_ID));
      return state.sessions.find(a => a.id === url.searchParams.get('session'));
    },
    change(name, value) { main.events.change({target: {name, value: String(value)}}); },
    click(attribute, value) {
      const marker = value === undefined ? attribute : attribute + '="' + value + '"';
      assert.ok(main.innerHTML.includes(marker), 'visible control exists: ' + marker);
      const key = attribute.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      main.events.click({target: {closest: selector => selector === '[' + attribute + ']' ?
        {dataset: {[key]: value}} : null}});
    },
    submit() {
      assert.match(main.innerHTML, /id="sat-answer"/);
      main.events.submit({preventDefault() {}});
    },
    sync(state) { subscribers.get(E.MODULE_ID)(JSON.stringify(state)); },
    connection(online) { context.navigator.onLine = online; globalEvents[online ? 'online' : 'offline'](); }
  };
}

function answer(h, {correct = true, confidence = 'sure'} = {}) {
  const a = h.active(), q = E.question(B, a);
  h.change('choice', correct ? q.answer : (q.answer + 1) % q.options.length);
  h.change('confidence', confidence);
  h.submit();
}

function completed(state, videoId, at, correct = true) {
  const a = E.start(state, B, at, videoId), q = E.question(B, a);
  a.selected = correct ? q.answer : (q.answer + 1) % q.options.length;
  a.confidence = 'sure'; E.submit(state, B, at);
  return a;
}

test('SAT opens one question before help and preserves the other subjects and their records', () => {
  const untouched = {'hendrik-imat-v1': {sentinel: 'biology'}, 'hendrik-chemistry-v1': {sentinel: 'chemistry'}, 'hendrik-ielts-v1': {sentinel: 'IELTS'}};
  const h = screen({initial: untouched}), a = h.active();
  assert.equal(M.getSection(a.videoId), 'maths');
  assert.equal(h.state().sessions.length, 1);
  assert.equal(a.answeredAt, 0); assert.equal(a.assisted, false); assert.equal(a.selected, null);
  assert.deepEqual(a.exposures, []);
  assert.doesNotMatch(h.main.innerHTML, /class="video-support"|data-video-open/);
  assert.ok(!h.main.innerHTML.includes(E.video(B, a.videoId).title), 'external video title does not cue the first answer');
  assert.match(h.main.innerHTML, /href="\.\/imat.html\?guided=8"/);
  assert.match(h.main.innerHTML, /href="\.\/quant.html\?subject=chemistry"/);
  assert.match(h.main.innerHTML, /href="\.\/ielts.html"/);
  for (const [key, value] of Object.entries(untouched)) assert.equal(h.rows.get(key), JSON.stringify(value));
  assert.ok(h.writes.every(key => key === E.MODULE_ID));
});

test('SAT answer and confidence selections survive pause and exact-session reload without creating another attempt', () => {
  const h = screen(); h.change('choice', 1); h.change('confidence', 'unsure');
  const before = h.state(), a = h.active();
  const reloaded = screen({search: h.search(), initial: Object.fromEntries(h.rows)});
  assert.equal(reloaded.active().id, a.id);
  assert.deepEqual(reloaded.state(), before);
  assert.match(reloaded.main.innerHTML, /name="choice" value="1" checked/);
  assert.match(reloaded.main.innerHTML, /name="confidence" value="unsure" checked/);
  assert.deepEqual(reloaded.writes, []);
});

test('SAT requires answer and confidence, freezes submission, and never grants ordinary block or chain credit', () => {
  const h = screen(); h.submit();
  assert.equal(h.active().answeredAt, 0);
  assert.match(h.main.innerHTML, /Vali vastus ja kindlus/);
  answer(h, {correct: false});
  const first = h.active();
  assert.equal(first.correct, false); assert.equal(first.independent, true); assert.equal(first.assisted, false);
  assert.equal(first.ordinaryBlockCredit, false); assert.equal(first.chainCredit, false); assert.equal(first.masteryCredit, false);
  assert.equal(first.delayedProbe, false); assert.equal(h.state().sessions.length, 1);
  h.change('choice', E.question(B, first).answer);
  h.main.events.submit({preventDefault() {}}); // A queued second tap must be harmless.
  assert.deepEqual(h.active(), first, 'a completed answer cannot be edited through the change handler');
  const reloaded = screen({search: h.search(), initial: Object.fromEntries(h.rows)});
  for (const key of ['id', 'selected', 'confidence', 'correct', 'answeredAt', 'completedAt', 'assisted', 'independent', 'delayedProbe']) {
    assert.equal(reloaded.active()[key], first[key], 'redisplaying feedback preserves ' + key);
  }
  assert.equal(reloaded.active().exposures.length, first.exposures.length + 1);
  const redisplayed = reloaded.active(); reloaded.connection(false); reloaded.connection(true);
  assert.deepEqual(reloaded.active(), redisplayed, 'ordinary redraw does not manufacture more feedback exposure');
  assert.match(reloaded.main.innerHTML, /Vaatame mõtte läbi/);
  assert.doesNotMatch(reloaded.main.innerHTML, /id="sat-answer"/);
  assert.equal(reloaded.state().sessions.length, 1);
});

test('SAT offers voluntary one-click continuation beyond two steps and preserves reserved later questions', () => {
  let h = screen();
  const frozen = [];
  for (let i = 0; i < 52; i++) {
    assert.equal(M.getSection(h.active().videoId), i % 2 === 0 ? 'maths' : 'english');
    assert.equal(h.state().sessions.length, i + 1);
    assert.equal(h.active().assisted, false);
    assert.notEqual(h.active().questionIndex, 1, 'the later question is not consumed by same-visit continuation');
    assert.equal(h.active().questionIndex === 0, i < 8, 'all eight baselines precede extra practice');
    assert.equal(h.active().repeatedQuestion, i >= 40);
    assert.equal(h.active().delayedEligibleAtStart, false);
    if (i >= 40) assert.match(h.main.innerHTML, /varem vastatud küsimuse kordus/);
    answer(h, {correct: i % 3 !== 0});
    const a = h.active();
    assert.equal(a.delayedProbe, false);
    frozen.push({id: a.id, selected: a.selected, answeredAt: a.answeredAt, correct: a.correct});
    assert.match(h.main.innerHTML, /data-action="next"/);
    assert.match(h.main.innerHTML, /data-section="maths"/);
    assert.match(h.main.innerHTML, /data-section="english"/);
    assert.match(h.main.innerHTML, /Peatun praegu/);
    assert.doesNotMatch(h.main.innerHTML, /Praeguseks piisab|Kaks õppesammu|samm \d+\/2/);
    assert.equal(h.state().sessions.length, i + 1, 'showing a result never autostarts another attempt');
    if (i === 1 || i === 39 || i === 51) {
      const oldId = h.active().id;
      h = screen({search: h.search(), initial: Object.fromEntries(h.rows)});
      assert.equal(h.active().id, oldId, 'step=2 and later bookmarks reload the exact completed result');
      assert.equal(new URLSearchParams(h.search()).get('step'), String(i + 1));
      assert.equal(h.state().sessions.length, i + 1);
      assert.match(h.main.innerHTML, /data-action="next"/);
    }
    if (i < 51) h.click('data-action', 'next');
  }
  assert.equal(new Set(h.state().sessions.map(a => a.questionId)).size, 40, 'all 32 extra variants were used before repeating');
  for (const old of frozen) {
    const a = h.state().sessions.find(a => a.id === old.id);
    assert.deepEqual({id: a.id, selected: a.selected, answeredAt: a.answeredAt, correct: a.correct}, old);
  }
});

test('optional SAT help marks support before the answer while later help cannot rewrite an independent answer', () => {
  const h = screen(); h.click('data-action', 'help');
  assert.equal(h.active().assisted, true); assert.equal(h.active().openedAt, 0);
  assert.match(h.main.innerHTML, /class="video-support"/);
  h.click('data-video-open'); assert.equal(h.active().openedAt, NOW);
  answer(h);
  assert.equal(h.active().independent, false); assert.equal(h.active().delayedProbe, false);
  assert.match(h.main.innerHTML, /toetatud harjutus/);
  const independent = screen(); answer(independent);
  const answerBefore = independent.active(); independent.click('data-action', 'help');
  const answerAfter = independent.active();
  for (const key of ['selected', 'correct', 'answeredAt', 'assisted', 'independent', 'delayedProbe']) {
    assert.equal(answerAfter[key], answerBefore[key], 'post-answer help preserves ' + key);
  }
});

test('SAT returns to the exact due missed skill without autohelp and preserves the different later question', () => {
  const state = E.fresh(), first = completed(state, 'sat-linear-model', NOW - 2 * E.DAY, false);
  const h = screen({search: '?section=maths', initial: {[E.MODULE_ID]: state}}), a = h.active();
  assert.equal(a.videoId, first.videoId); assert.notEqual(a.questionId, first.questionId);
  assert.equal(a.delayedEligibleAtStart, true); assert.equal(a.assisted, false);
  assert.equal(a.answeredAt, 0); assert.doesNotMatch(h.main.innerHTML, /class="video-support"/);
  answer(h); assert.equal(h.active().delayedProbe, true);
});

test('SAT offers familiar same-day repetition explicitly instead of silently consuming another question', () => {
  const state = E.fresh();
  for (const id of M.sections.maths) for (let i = 0; i < 5; i++) completed(state, id, NOW - 1000 + i);
  const h = screen({search: '?section=maths', initial: {[E.MODULE_ID]: state}});
  assert.equal(h.state().sessions.length, 20); assert.equal(h.writes.length, 0);
  assert.match(h.main.innerHTML, /data-action="repeat"/);
  assert.doesNotMatch(h.main.innerHTML, /järgmiseks päevaks|oota homseni/);
  h.click('data-action', 'repeat');
  assert.equal(h.state().sessions.length, 21);
  assert.equal(h.active().questionIndex, 2); assert.equal(h.active().repeatedQuestion, true);
  assert.equal(h.active().delayedEligibleAtStart, false);
});

test('explicit SAT section choice can start familiar practice immediately after a result', () => {
  const state = E.fresh();
  for (const id of M.sections.maths) for (let i = 0; i < 5; i++) completed(state, id, NOW - 1000 + i);
  const english = completed(state, M.sections.english[0], NOW - 500);
  const h = screen({search: '?session=' + english.id + '&step=2', initial: {[E.MODULE_ID]: state}});
  h.click('data-section', 'maths');
  assert.equal(h.state().sessions.length, 22);
  assert.equal(h.active().repeatedQuestion, true);
  assert.equal(h.active().questionIndex, 2);
  assert.equal(h.active().answeredAt, 0);
  assert.match(h.main.innerHTML, /id="sat-answer"/);
  assert.doesNotMatch(h.main.innerHTML, /data-action="repeat"/);
});

test('SAT continuation safely falls back when the other section has future records without rewriting them', () => {
  const state = E.fresh();
  const future = M.sections.english.map((id, i) => completed(state, id, NOW + 1000 + i));
  const a = completed(state, M.sections.maths[0], NOW - 500);
  const h = screen({search: '?session=' + a.id + '&step=2', initial: {[E.MODULE_ID]: state}});
  h.click('data-action', 'next');
  assert.equal(M.getSection(h.active().videoId), 'maths');
  assert.equal(h.active().videoId, M.sections.maths[1]);
  for (const original of future) assert.deepEqual(h.state().sessions.find(x => x.id === original.id), original);
});

test('unavailable SAT records show the actual recovery issue without overwriting history or claiming study is enough', () => {
  const state = E.fresh();
  for (const id of [...M.sections.maths, ...M.sections.english]) completed(state, id, NOW + 1000);
  const before = JSON.stringify(state), h = screen({initial: {[E.MODULE_ID]: before}});
  assert.equal(h.rows.get(E.MODULE_ID), before);
  assert.deepEqual(h.writes, []);
  assert.match(h.main.innerHTML, /salvestus või küsimused vajavad kontrollimist/);
  assert.match(h.main.innerHTML, /Minu töö ja varukoopia/);
  assert.doesNotMatch(h.main.innerHTML, /Praeguseks piisab|järgmiseks päevaks/);
});

test('SAT switching sections preserves the unfinished selection and shows the calculator only for Maths', () => {
  const h = screen(); h.change('choice', 2); h.change('confidence', 'sure');
  const id = h.active().id, toggle = h.elements.get('geometry-calc-toggle'), panel = h.elements.get('geometry-calc-panel');
  assert.equal(toggle.hidden, false); panel.hidden = false;
  h.click('data-section', 'english');
  assert.equal(toggle.hidden, true); assert.equal(panel.hidden, true); assert.equal(toggle.attrs['aria-expanded'], 'false');
  assert.equal(h.state().sessions.find(a => a.id === id).selected, 2);
  h.click('data-section', 'maths');
  assert.equal(h.active().id, id); assert.equal(h.state().sessions.length, 2);
  assert.equal(toggle.hidden, false); answer(h); assert.equal(toggle.hidden, false, 'maths calculator remains usable while reviewing feedback');
});

test('SAT home resumes an unfinished English attempt before suggesting a fresh Maths question', () => {
  const state = E.fresh(), a = E.start(state, B, NOW - 1000, 'sat-transitions');
  a.selected = 2; a.confidence = 'unsure';
  const h = screen({initial: {[E.MODULE_ID]: state}});
  assert.equal(h.active().id, a.id); assert.equal(h.active().selected, 2);
  assert.equal(h.state().sessions.length, 1);
  assert.equal(h.elements.get('geometry-calc-toggle').hidden, true);
});

test('SAT first Maths choice uses a recent exact ordinary skill miss as a probe without teaching first', () => {
  const maths = {sessions: [{id: 'ordinary-geometry-miss', concept: 'plane_geometry', questionIndex: 0,
    answeredAt: NOW - 100, correct: false, confidence: 'sure'}]};
  const h = screen({initial: {'hendrik-maths-v1': maths}});
  assert.equal(h.active().videoId, 'sat-area-volume');
  assert.equal(h.active().assisted, false); assert.equal(h.active().answeredAt, 0);
  assert.deepEqual(h.active().exposures, []);
  assert.match(h.main.innerHTML, /seostub ühe varasema matemaatikaülesandega/);
  assert.equal(h.rows.get('hendrik-maths-v1'), JSON.stringify(maths));
  for (const change of [{questionIndex: null}, {answeredAt: NOW - 8 * E.DAY}, {participant: 'guest'}]) {
    const ignored = screen({initial: {'hendrik-maths-v1': {sessions: [{...maths.sessions[0], ...change}]}}});
    assert.equal(ignored.active().videoId, 'sat-linear-equation');
    assert.doesNotMatch(ignored.main.innerHTML, /seostub ühe varasema matemaatikaülesandega/);
  }
});

test('incoming canonical sync keeps the URL-selected attempt even when another session is active elsewhere', () => {
  const h = screen(); h.change('choice', 1); h.change('confidence', 'unsure');
  const id = h.active().id, incoming = h.state();
  E.start(incoming, B, NOW, 'sat-inferences');
  h.sync(incoming);
  assert.match(h.main.innerHTML, /Math · matemaatika/);
  assert.match(h.main.innerHTML, /name="choice" value="1" checked/);
  assert.equal(new URLSearchParams(h.search()).get('session'), id);
  const unchanged = [...h.rows]; h.sync(E.fresh());
  assert.match(h.main.innerHTML, /Ühendatud salvestuses pole seda sammu veel/);
  assert.deepEqual([...h.rows], unchanged);
  assert.match(h.main.innerHTML, /name="choice" value="1" checked/);
});

test('SAT preserves malformed history and stale session links instead of overwriting or silently restarting', () => {
  const raw = '{broken-json';
  const bad = screen({initial: {[E.MODULE_ID]: raw}});
  assert.equal(bad.rows.get(E.MODULE_ID), raw); assert.deepEqual(bad.writes, []);
  assert.match(bad.main.innerHTML, /Hoiame varasema töö alles/);
  const state = E.fresh(), stale = screen({search: '?session=does-not-exist', initial: {[E.MODULE_ID]: state}});
  assert.deepEqual(stale.state(), state); assert.deepEqual(stale.writes, []);
  assert.match(stale.main.innerHTML, /See õppesamm pole selles brauseris veel saadaval/);
});

test('offline SAT still saves a local answer and reconnect rendering does not start a new step', () => {
  const h = screen({online: false});
  assert.match(h.main.innerHTML, /Oled võrguühenduseta/);
  answer(h); const result = h.active();
  h.connection(true);
  assert.deepEqual(h.active(), result); assert.equal(h.state().sessions.length, 1);
  assert.doesNotMatch(h.main.innerHTML, /Oled võrguühenduseta/);
});

test('SAT storage failure is explicit and preserves the existing stored history', () => {
  const state = E.fresh(), h = screen({initial: {[E.MODULE_ID]: state}, failWrites: true});
  assert.match(h.main.innerHTML, /Salvestamine ei õnnestunud/);
  assert.deepEqual(h.state(), state); assert.deepEqual(h.writes, []);
});


test('fresh SAT variants resume offline with original selection and retain practice labels after reload', () => {
  const state = E.fresh();
  for (const id of M.sections.maths) completed(state, id, NOW - 1000);
  const h = screen({search: '?section=maths', initial: {[E.MODULE_ID]: state}, online: false});
  assert.equal(h.active().questionIndex, 2); assert.equal(h.active().repeatedQuestion, false);
  assert.match(h.main.innerHTML, /Uus ülesanne selle SAT-i teema harjutamiseks/);
  h.change('choice', 1); h.change('confidence', 'unsure');
  const pending = h.active();
  const reload = screen({search: h.search(), initial: Object.fromEntries(h.rows), online: false});
  assert.deepEqual(reload.active(), pending);
  assert.match(reload.main.innerHTML, /Uus ülesanne selle SAT-i teema harjutamiseks/);
  answer(reload, {correct: false});
  assert.equal(reload.active().delayedProbe, false);
  assert.match(reload.main.innerHTML, /data-action="next"/);
  const frozen = reload.active(); reload.connection(true);
  assert.deepEqual(reload.active(), frozen);
  reload.click('data-action', 'next');
  assert.equal(M.getSection(reload.active().videoId), 'english');
  assert.ok(reload.state().sessions.find(a => a.id === frozen.id).answeredAt);
});

test('next continues fresh Maths when English is exhausted, while explicit English remains available', () => {
  const state = E.fresh();
  for (const id of M.sections.english) for (let i = 0; i < 5; i++) completed(state, id, NOW - 1000 + i);
  const a = completed(state, M.sections.maths[0], NOW - 500);
  const h = screen({search: '?session=' + a.id, initial: {[E.MODULE_ID]: state}});
  h.click('data-action', 'next');
  assert.equal(M.getSection(h.active().videoId), 'maths');
  assert.equal(h.active().videoId, M.sections.maths[1]);
  answer(h); h.click('data-section', 'english');
  assert.equal(h.active().repeatedQuestion, true);
  assert.match(h.main.innerHTML, /varem vastatud küsimuse kordus/);
  assert.notEqual(h.active().questionIndex, 1);
});


test('official SAT link is always available while its optional invitation waits until after a submitted answer', () => {
  const h = screen({initial: {[O.PREF_KEY]: {satDoneAt: NOW - 100}}});
  assert.match(h.main.innerHTML, /href="\.\/sat-official.html"/);
  assert.doesNotMatch(h.main.innerHTML, /data-action="official-later"/);
  answer(h); assert.match(h.main.innerHTML, /data-action="official-later"/);
  assert.ok(h.main.innerHTML.indexOf('data-action="next"') < h.main.innerHTML.indexOf('data-action="official-later"'));
  const frozen = h.active(), prefsBefore = h.rows.get(O.PREF_KEY);
  h.click('data-action', 'official-later');
  assert.notEqual(h.rows.get(O.PREF_KEY), prefsBefore);
  assert.equal(JSON.parse(h.rows.get(O.PREF_KEY)).satUntil, NOW + 7 * E.DAY);
  assert.deepEqual(h.active(), frozen);
  assert.doesNotMatch(h.main.innerHTML, /data-action="official-later"/);
  assert.match(h.main.innerHTML, /href="\.\/sat-official.html"/);
  h.click('data-action', 'next'); assert.equal(h.active().answeredAt, 0);
});

test('a failed optional invitation snooze hides it for this page and leaves further study available', () => {
  const prefs = {satDoneAt: NOW - 100}, h = screen({initial: {[O.PREF_KEY]: prefs}, failPreferenceWrites: true});
  answer(h); const frozen = h.active(); h.click('data-action', 'official-later');
  assert.equal(h.rows.get(O.PREF_KEY), JSON.stringify(prefs)); assert.deepEqual(h.active(), frozen);
  assert.match(h.main.innerHTML, /7 päeva valikut ei saanud salvestada/);
  assert.doesNotMatch(h.main.innerHTML, /data-action="official-later"/);
  h.click('data-action', 'next'); assert.equal(h.active().answeredAt, 0);
});

test('selected official themes guide fresh questions without help or recording the preference as a result', () => {
  const prefs = O.saveReview({}, ['sat-area-volume'], NOW - 100);
  const h = screen({initial: {[O.PREF_KEY]: prefs}});
  assert.equal(h.active().videoId, 'sat-area-volume'); assert.equal(h.active().assisted, false);
  assert.equal(h.active().answeredAt, 0); assert.deepEqual(h.active().exposures, []);
  assert.equal(h.rows.get(O.PREF_KEY), JSON.stringify(prefs));
  assert.match(h.main.innerHTML, /See on sinu järgmine SAT-i harjutussuund/);
  assert.ok(h.writes.every(key => key === E.MODULE_ID));
});

test('direct supported topic links respect saved attempts and due retrieval before a fresh selected theme', () => {
  const fresh = screen({search: '?topic=sat-transitions'});
  assert.equal(fresh.active().videoId, 'sat-transitions');
  assert.match(fresh.main.innerHTML, /See on sinu järgmine SAT-i harjutussuund/);
  assert.doesNotMatch(fresh.main.innerHTML, /Valisid selle teema oma ametliku proovi ülevaate põhjal/);
  assert.equal(fresh.rows.get(O.PREF_KEY), undefined, 'a URL is not a saved official review');
  const state = E.fresh(), pending = E.start(state, B, NOW - 1000, 'sat-linear-model'); pending.selected = 1;
  const resumed = screen({search: '?topic=sat-transitions', initial: {[E.MODULE_ID]: state}});
  assert.equal(resumed.active().id, pending.id); assert.equal(resumed.active().selected, 1);
  assert.equal(resumed.state().sessions.length, 1);
  const due = E.fresh(); completed(due, 'sat-inferences', NOW - 2 * E.DAY, false);
  const reviewed = screen({search: '?topic=sat-transitions', initial: {[E.MODULE_ID]: due}});
  assert.equal(reviewed.active().videoId, 'sat-inferences'); assert.equal(reviewed.active().delayedEligibleAtStart, true);
  const exact = screen({search: '?session=' + pending.id + '&topic=sat-transitions', initial: {[E.MODULE_ID]: state}});
  assert.equal(exact.active().id, pending.id); assert.deepEqual(exact.writes, []);
});

test('unsupported and malformed local topic requests do not invent coverage or overwrite preferences', () => {
  for (const topic of ['sat-advanced-math', 'not-a-topic', '%3Cscript%3E']) {
    const h = screen({search: '?topic=' + topic, initial: {[O.PREF_KEY]: '{broken'}});
    assert.equal(h.active().videoId, 'sat-linear-equation');
    assert.equal(h.rows.get(O.PREF_KEY), '{broken');
    answer(h); assert.match(h.main.innerHTML, /data-action="next"/);
    assert.match(h.main.innerHTML, /href="\.\/sat-official.html"/);
  }
});

test('only a fresh saved SAT completion signals the existing greeting and next practice remains available',()=>{
 const events=[],encouragement={completed:key=>events.push(key),render:()=>''};
 const medicalNext={choose:()=>({label:'Edasi: füüsika',href:'./quant.html?subject=physics&from=plan&next=1'})};
 const h=screen({encouragement,medicalNext});
 assert.deepEqual(events,[]);
 answer(h);
 assert.deepEqual(events,['video:'+h.active().id]);
 assert.match(h.main.innerHTML,/Edasi: füüsika/);
 h.connection(false);h.connection(true);assert.equal(events.length,1);
 h.click('data-action','next');assert.equal(h.active().answeredAt,0);
 const failed=screen({encouragement,failWrites:true});
 failed.change('choice',0);failed.change('confidence','sure');failed.submit();
 assert.match(failed.main.innerHTML,/Salvestamine ei õnnestunud/);
 assert.equal(events.length,1);
});

function modelMiss(){
  const s=E.fresh(),id='sat-linear-model';
  completed(s,id,NOW-7*E.DAY);
  const a=E.start(s,B,NOW-3*E.DAY,id);
  assert.equal(a.questionIndex,1);
  E.expose(s,'gist',a.startedAt+1);
  a.selected=0;a.confidence='sure';
  E.submit(s,B,a.startedAt+2);
  E.expose(s,'explanation',a.startedAt+3);
  return s;
}
test('SAT direct, Math and ordinary entry offer the fresh two-point problem unaided and check both observations after submission',()=>{
  for(const search of ['','?section=maths','?topic=sat-linear-model']){
    const s=modelMiss(),h=screen({search,initial:{[E.MODULE_ID]:s}});
    assert.equal(h.active().questionIndex,3);
    assert.equal(h.active().assisted,false);
    assert.match(h.main.innerHTML,/tank drains/i);
    assert.doesNotMatch(h.main.innerHTML,/sat-model-example|sat-model-check|Rattalaenutus|video-support/);
    answer(h);
    assert.equal(h.active().independent,true);
    assert.equal(h.active().delayedProbe,false);
    assert.deepEqual(h.state().sessions.slice(0,2),s.sessions);
    assert.match(h.main.innerHTML,/sat-model-check/);
    assert.match(h.main.innerHTML,/58 − 6 × 2 = 46 l/);
    assert.match(h.main.innerHTML,/58 − 6 × 5 = 28 l/);
    h.click('data-action','help');
    assert.equal(h.active().assisted,false);
    assert.equal(h.active().independent,true);
    assert.match(h.main.innerHTML,/data-action="next"/);
    h.click('data-action','next');
    assert.equal(M.getSection(h.active().videoId),'english');
  }
});
test('two-row example is opt-in, uses other numbers offline and retains the draft and support status on resume',()=>{
  const h=screen({initial:{[E.MODULE_ID]:modelMiss()},online:false});
  h.change('choice',0);h.change('confidence','unsure');
  h.click('data-action','help');
  const body=h.main.innerHTML;
  assert.match(body,/Näita|Peidan selgituse/);
  const table=body.match(/<table class="sat-model-example">[\s\S]*?<\/table>/)[0];
  assert.equal(table.match(/<th scope="row">/g).length,2);
  assert.match(table,/Rattalaenutus/);
  assert.match(table,/7 €/);assert.match(table,/19 €/);
  assert.doesNotMatch(body.split('<section class="video-support">')[1].split('</section>')[0],/46|28|58/);
  assert.equal(h.active().assisted,true);
  assert.equal(h.active().exposures[0].kind,'gist');
  h.click('data-action','help');
  assert.doesNotMatch(h.main.innerHTML,/sat-model-example/);
  const resumed=screen({search:'?topic=sat-linear-model',initial:Object.fromEntries(h.rows)});
  assert.equal(resumed.active().id,h.active().id);
  assert.equal(resumed.active().selected,0);
  assert.equal(resumed.active().confidence,'unsure');
  resumed.submit();
  assert.equal(resumed.active().independent,false);
  assert.equal(resumed.active().delayedProbe,false);
  assert.equal(resumed.active().correct,false);
  assert.match(resumed.main.innerHTML,/46 liitrit mõõdeti teisel minutil/);
  assert.match(resumed.main.innerHTML,/data-action="next"/);
  assert.match(resumed.main.innerHTML,/Peatun praegu/);
});
test('saved work takes precedence over a direct request for linear model practice and completed models receive relevant feedback',()=>{
  const s=modelMiss();
  const old=screen({search:'?session='+s.sessions[1].id,initial:{[E.MODULE_ID]:s}});
  assert.match(old.main.innerHTML,/18 € on tasu nulli tunni korral/);
  assert.match(old.main.innerHTML,/18 \+ 8 × 3 = 42 €/);
  const pending=E.start(s,B,NOW-1000,'sat-inferences');
  pending.selected=2;
  const h=screen({search:'?topic=sat-linear-model',initial:{[E.MODULE_ID]:s}});
  assert.equal(h.active().id,pending.id);
  assert.equal(h.active().selected,2);
  assert.equal(h.state().sessions.length,s.sessions.length);
});
