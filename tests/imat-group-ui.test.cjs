const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const B = require('../src/imat-english.js')(require('../src/imat-content.js'));
const E = require('../src/imat-engine.js');
const NOW = Date.UTC(2026, 11, 7, 0, 0);
const c = B.concepts.find(x => x.id === 'xlinked');

// Synthetic-only state, storage and DOM. These tests are not phone rendering QA.
function freshAt(index = 3) {
  const s = E.fresh(), a = E.start(s, B, NOW - 1000, 'xlinked');
  a.questionIndex = index;
  if (index === 4) a.retryIndex = 8;
  return s;
}
function screen(initial = freshAt()) {
  let saved = JSON.stringify(initial), tick = NOW;
  const events = {}, main = {innerHTML: '', querySelector: () => null, querySelectorAll: () => []};
  class Clock extends Date {static now() {return tick;}}
  const ctx = {
    IMAT_CONTENT: B,
    ImatEngine: {...E, expose: s => E.expose(s, tick)},
    MedicalNext: {choose: () => ({href: './ielts.html?skill=writing', label: 'Edasi: lühike IELTS Writing'})},
    Date: Clock, URLSearchParams, location: {search: '', hash: '#learn'},
    document: {activeElement: null, getElementById: () => main,
      addEventListener: (name, fn) => events[name] = fn},
    localStorage: {getItem: () => saved, setItem: (_key, value) => saved = value},
    addEventListener() {}, scrollTo() {}
  };
  ctx.window = ctx; vm.createContext(ctx);
  for (const file of ['imat-group-model.js', 'imat.js'])
    vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), ctx, {filename: file});
  return {main, read: () => JSON.parse(saved), click(action, value) {
    assert.ok(main.innerHTML.includes('data-coach="' + action + '"'), 'visible ' + action);
    tick += 100;
    events.click({target: {closest: () => ({dataset: {coach: action, value}, disabled: false})}});
  }};
}
function answerFirst(h, right = true) {
  const a = E.active(h.read()), q = E.question(B, a);
  h.click('select', String(right ? q.answer : (q.answer + 1) % q.options.length));
  h.click('confidence', 'sure'); h.click('submit');
}
function withoutExposure(s) {
  const copy = structuredClone(s);
  for (const card of Object.values(copy.cards)) delete card.lastExposure;
  return copy;
}

test('legacy next-child first4 then wrong sons-only check8 shows the group model and keeps IELTS and more study available', () => {
  const h = screen(freshAt(4));
  answerFirst(h); const first = E.active(h.read());
  assert.equal(first.questionIndex, 4); assert.equal(first.correct, true); assert.equal(first.retryIndex, 8);
  h.click('retry');
  assert.equal(E.active(h.read()).retryIndex, 8);
  h.click('retry-select', String((c.questions[8].answer + 1) % c.questions[8].options.length));
  h.click('retry-submit');
  const complete = h.read(), done = E.active(complete);
  assert.equal(done.stage, 'done'); assert.equal(done.checkCorrect, false);
  assert.match(h.main.innerHTML, /data-coach="group-view"/);
  assert.match(h.main.innerHTML, /Edasi: lühike IELTS Writing/);
  assert.match(h.main.innerHTML, /ielts\.html\?skill=writing/);
  assert.match(h.main.innerHTML, /data-coach="stop"/);
  h.click('group-view', 'sons');
  assert.match(h.main.innerHTML, /data-value="sons"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-value="sons"/);
  assert.deepEqual(E.active(h.read()), done, 'viewing post-answer support does not rewrite either response');
  h.click('more');
  const continued = h.read(), old = continued.sessions.find(x => x.id === done.id);
  assert.equal(continued.sessions.length, complete.sessions.length + 1);
  assert.equal(old.checkCorrect, false); assert.equal(old.moreChosen, true);
  assert.equal(old.questionIndex, 4); assert.equal(old.retryIndex, 8);
  assert.notEqual(E.active(continued).id, done.id);
});

test('group help is optional before the first answer and hiding it cannot restore independent credit', () => {
  for (const action of ['help', 'family-example']) {
    const h = screen();
    assert.doesNotMatch(h.main.innerHTML, /data-coach="group-view"/);
    assert.equal(E.active(h.read()).assisted, false);
    h.click(action);
    assert.match(h.main.innerHTML, /data-coach="group-view"/);
    const supported = E.active(h.read());
    assert.equal(supported.assisted, true); assert.equal(supported.answeredAt, 0); assert.equal(supported.selected, null);
    h.click(action);
    assert.doesNotMatch(h.main.innerHTML, /data-coach="group-view"/);
    assert.equal(E.active(h.read()).assisted, true);
    answerFirst(h);
    assert.equal(E.active(h.read()).correct, true);
    assert.equal(E.active(h.read()).delayedProbe, false);
  }
});

test('group toggles and optional transfer remain support: no answer, score, chain or completion is saved', () => {
  const h = screen(); h.click('help');
  const before = h.read();
  for (const [action, value] of [['group-view', 'sons'], ['group-view', 'all'], ['group-transfer', 'all'], ['group-transfer', 'blue']]) {
    h.click(action, value);
    assert.deepEqual(withoutExposure(h.read()), withoutExposure(before));
    assert.equal(E.active(h.read()).selected, null); assert.equal(E.active(h.read()).answeredAt, 0);
    assert.equal(h.read().sessions.length, 1);
  }
  assert.doesNotMatch(JSON.stringify(h.read()), /groupUi|groupTransfer|groupView/);
});

test('retry help follows the displayed sons check even when the first next-child item has no matched route', () => {
  const h = screen(freshAt(4)); answerFirst(h); h.click('retry');
  const frozen = E.active(h.read());
  assert.equal(frozen.assisted, false); assert.equal(frozen.retryIndex, 8);
  h.click('help');
  assert.match(h.main.innerHTML, /data-coach="group-view"/);
  assert.doesNotMatch(h.main.innerHTML, /Trace one chromosome/);
  h.click('group-view', 'sons'); h.click('group-transfer', 'blue');
  const after = E.active(h.read());
  for (const key of ['questionIndex', 'retryIndex', 'selected', 'correct', 'confidence', 'answeredAt', 'assisted', 'delayedProbe'])
    assert.deepEqual(after[key], frozen[key], key + ' preserved after answer');
});

test('unrelated paternal-X question keeps its own help and saved route', () => {
  const h = screen(freshAt(5)), original = E.active(h.read());
  h.click('family-example');
  assert.match(h.main.innerHTML, /Trace one chromosome/);
  assert.doesNotMatch(h.main.innerHTML, /data-coach="group-view"/);
  const after = E.active(h.read());
  assert.equal(after.questionIndex, 5); assert.equal(after.retryIndex, original.retryIndex);
  assert.equal(after.assisted, true); assert.equal(after.selected, null);
});
