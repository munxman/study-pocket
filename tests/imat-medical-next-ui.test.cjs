const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const B = require('../src/imat-english.js')(require('../src/imat-content.js'));
const E = require('../src/imat-engine.js');
const I = require('../src/ielts-engine.js');
const Q = require('../src/quant-engine.js');
const C = require('../src/chemistry-content.js');
const G = require('../src/guided-session-model.js');
const NOW = Date.UTC(2026, 10, 22, 12), DAY = 86400000;

function completedBiology(checkRight = true) {
  const s = E.fresh(), a = E.start(s, B, NOW - 1000, 'division');
  assert.equal(a.targetedPractice, true);
  a.selected = E.question(B, a).answer; a.confidence = 'sure';
  E.submit(s, B, NOW - 900); E.beginRetry(s);
  const answer = E.retryQuestion(B, a).answer;
  a.retrySelected = checkRight ? answer : (answer + 1) % E.retryQuestion(B, a).options.length;
  E.retry(s, B, NOW - 800);
  assert.equal(a.stage, 'done'); assert.equal(a.checkCorrect, checkRight);
  return E.restore(s, B);
}

function completedWriting() {
  const s = I.fresh(), a = I.start(s, {kind: 'writing', taskIds: ['synthetic'], title: 'Synthetic response'}, NOW - 500);
  a.texts.synthetic = 'My own synthetic practice response.';
  I.submit(s, [], NOW - 400); return s;
}

function unresolvedDilution() {
  const s = Q.fresh(), at = NOW - 2 * DAY;
  const a = Q.startSkill(s, C, at, 'concentration_dilution', 'dilution_amount_conservation');
  const q = Q.topic(C, a).questions[a.questionIndex];
  a.selected = (q.answer + 1) % q.options.length; a.confidence = 'sure';
  Q.submit(s, C, at + 100); Q.beginCheck(s);
  a.checkSelected = Q.topic(C, a).questions[a.checkIndex].answer;
  Q.check(s, C, at + 200); return s;
}

// Runs the actual UI and shared recommendation engines with synthetic storage
// and DOM nodes. This is not a physical-device or browser rendering check.
function screen({initial = completedBiology(), modules = {}, search = '', hash = '#learn', plan = null, encouragement} = {}) {
  const demo = new URLSearchParams(search).has('demo'), key = E.KEY + (demo ? '-demo' : '');
  const data = new Map(Object.entries({...modules, [key]: initial}).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const local = new Map(plan ? [[G.KEY, JSON.stringify(plan)]] : []), writes = [], events = {};
  const main = {innerHTML: '', querySelector: () => null, querySelectorAll: () => []};
  let url = new URL('https://example.test/study-pocket/imat.html' + search + hash);
  const store = {getItem: k => data.get(k) || null, setItem(k, v) {writes.push(k); data.set(k, v);}};
  const localStore = {getItem: k => local.get(k) || null, setItem(k, v) {local.set(k, v);}};
  const location = {
    get search() {return url.search;}, get href() {return url.href;},
    get hash() {return url.hash;}, set hash(v) {url.hash = v; for (const f of events.hashchange || []) f();}
  };
  class Clock extends Date {static now() {return NOW;}}
  const engine = {...E,
    start: (s, b, now = NOW, ...args) => E.start(s, b, now, ...args),
    more: (s, b, now = NOW) => E.more(s, b, now),
    expose: (s, now = NOW) => E.expose(s, now)
  };
  const context = {
    IMAT_CONTENT: B, ImatEngine: engine, StudyEncouragement: encouragement, Date: Clock, Intl, URL, URLSearchParams,
    location, history: {replaceState(_state, _title, path) {url = new URL(path, url);}},
    localStorage: localStore, StudySync: {storage: store, subscribe() {}},
    document: {activeElement: null, getElementById: () => main,
      addEventListener(name, fn) {(events[name] ||= []).push(fn);}},
    addEventListener(name, fn) {(events[name] ||= []).push(fn);}, scrollTo() {}
  };
  context.window = context; vm.createContext(context);
  for (const file of ['chemistry-content.js', 'quant-engine.js', 'medical-plan.js', 'medical-next.js',
    'guided-session-model.js', 'guided-session.js', 'imat.js']) {
    vm.runInContext(fs.readFileSync(require.resolve('../src/' + file), 'utf8'), context, {filename: file});
  }
  return {main, data, writes, key, get url() {return url;}, read: () => JSON.parse(data.get(key)),
    click(action) {
      assert.match(main.innerHTML, new RegExp('data-coach="' + action + '"'), 'visible continuation control');
      const el = {dataset: {coach: action}, disabled: false};
      for (const fn of events.click || []) fn({target: {closest: selector => selector === '[data-coach]' ? el : null}});
    }
  };
}

for (const checkRight of [true, false]) test(`ordinary biology completion recommends IELTS after a ${checkRight ? 'correct' : 'wrong'} targeted check without starting it`, () => {
  const initial = completedBiology(checkRight), h = screen({initial});
  assert.match(h.main.innerHTML, /class="coach-card imat-medical-next"/);
  assert.match(h.main.innerHTML, /Soovitus järgmiseks sammuks/);
  assert.match(h.main.innerHTML, /href="\.\/ielts\.html\?guided=1&amp;skill=writing"/);
  assert.match(h.main.innerHTML, /Edasi: lühike IELTS Writing/);
  assert.match(h.main.innerHTML, /data-coach="more"/); assert.match(h.main.innerHTML, /data-coach="stop"/);
  assert.deepEqual(h.read(), initial);
  assert.deepEqual([...h.data.keys()], [E.KEY], 'recommendation creates no IELTS or chemistry attempt');
  assert.ok(h.writes.every(k => k === E.KEY));
  h.click('more');
  const next = h.read(), old = next.sessions.find(a => a.id === initial.activeId);
  assert.equal(next.sessions.length, 2); assert.notEqual(next.activeId, initial.activeId);
  assert.deepEqual(old, {...initial.sessions[0], moreChosen: true, closed: true});
  assert.equal(E.active(next).answeredAt, 0, 'extra study begins only after its button is clicked');
});

test('stopping after biology keeps the saved result and a direct next-step option without another attempt', () => {
  const h = screen(), initial = h.read(); h.click('stop');
  assert.equal(h.url.hash, '#finished'); assert.match(h.main.innerHTML, /Samm on salvestatud/);
  assert.match(h.main.innerHTML, /imat-medical-next/); assert.match(h.main.innerHTML, /skill=writing/);
  assert.match(h.main.innerHTML, /data-coach="start"/);
  const stopped = h.read(); assert.equal(stopped.sessions.length, 1); assert.equal(stopped.activeId, null);
  assert.deepEqual(stopped.sessions[0], {...initial.sessions[0], closed: true});
  const reloaded = screen({initial: stopped, hash: '#finished'});
  assert.deepEqual(reloaded.read(), stopped); assert.equal(reloaded.writes.length, 0);
  assert.match(reloaded.main.innerHTML, /imat-medical-next/);
});

test('shared guidance reads the connected modules and points to the unresolved dilution skill after IELTS production', () => {
  const modules = {[I.KEY]: completedWriting(), [C.key]: unresolvedDilution()}, before = structuredClone(modules);
  const h = screen({modules});
  assert.match(h.main.innerHTML, /subject=chemistry&amp;from=plan&amp;concept=concentration_dilution&amp;skill=dilution_amount_conservation/);
  assert.match(h.main.innerHTML, /Edasi: üks keemiaoskus/);
  for (const [key, value] of Object.entries(before)) assert.deepEqual(JSON.parse(h.data.get(key)), value);
  assert.ok(h.writes.every(k => k === E.KEY));
});

test('an unreadable other-subject history falls back safely while ordinary biology can continue', () => {
  const h = screen({modules: {[I.KEY]: 'unreadable history'}});
  assert.match(h.main.innerHTML, /imat-medical-next/); assert.match(h.main.innerHTML, /href="\.\/index\.html">Järgmine soovitus/);
  assert.equal(h.data.get(I.KEY), 'unreadable history');
  h.click('more'); assert.equal(h.read().sessions.length, 2);
  assert.equal(h.data.get(I.KEY), 'unreadable history');
});

test('demo does not show or write personal cross-subject guidance', () => {
  const real = completedBiology(), h = screen({search: '?demo=1', modules: {[E.KEY]: real}});
  assert.doesNotMatch(h.main.innerHTML, /imat-medical-next/);
  assert.match(h.main.innerHTML, /data-coach="more"/); assert.match(h.main.innerHTML, /data-coach="stop"/);
  assert.deepEqual(JSON.parse(h.data.get(E.KEY)), real);
  assert.ok(h.writes.every(k => k === E.KEY + '-demo'));
});

test('guided biology retains its existing summary recommendation without the ordinary duplicate', () => {
  const initial = completedBiology(), plan = G.create(8, NOW - 2000);
  plan.sessionIds = [initial.activeId]; plan.status = 'finished';
  const h = screen({initial, plan, search: '?guided=8'});
  assert.doesNotMatch(h.main.innerHTML, /imat-medical-next/);
  assert.match(h.main.innerHTML, /guided-summary/); assert.match(h.main.innerHTML, /Edasi: lühike IELTS Writing/);
  assert.match(h.main.innerHTML, /Jätkan vabalt õppimist/);
  assert.equal((h.main.innerHTML.match(/href="\.\/ielts\.html\?guided=1&amp;skill=writing"/g) || []).length, 1);
  assert.deepEqual(h.read(), initial);
});

test('matched probability help explains the sons denominator only when opened and records pre-answer support', () => {
  const initial = E.fresh(), old = E.start(initial, B, NOW - 2 * DAY, 'xlinked');
  old.selected = (E.question(B, old).answer + 1) % 5; old.confidence = 'sure';
  E.submit(initial, B, NOW - 2 * DAY + 100); E.beginRetry(initial);
  old.retrySelected = E.retryQuestion(B, old).answer; E.retry(initial, B, NOW - 2 * DAY + 200);
  E.stop(initial);
  const probe = E.start(initial, B, NOW - 100, 'xlinked'), c = B.concepts.find(c => c.id === 'xlinked');
  assert.equal(probe.questionIndex, c.matchedRoutes[0].probeIndex);
  for (const action of ['help', 'family-example']) {
    const h = screen({initial}), before = h.read(), a = E.active(before);
    assert.equal(a.assisted, false); assert.equal(a.answeredAt, 0);
    assert.doesNotMatch(h.main.innerHTML, /Choose the group before calculating\.|First choose the group\./);
    h.click(action);
    const supported = E.active(h.read());
    assert.equal(supported.id, a.id); assert.equal(supported.assisted, true);
    assert.equal(supported.answeredAt, 0); assert.equal(supported.selected, null);
    assert.equal(h.read().sessions.length, before.sessions.length);
    assert.deepEqual(h.read().sessions[0], before.sessions[0], 'opening help leaves the prior answer unchanged');
    if (action === 'help') {
      assert.match(h.main.innerHTML, /Choose the group before calculating/);
      assert.match(h.main.innerHTML, /do not multiply by the chance of being male again/);
      assert.equal(supported.englishHelp, true);
    } else {
      assert.match(h.main.innerHTML, /First choose the group/);
      assert.match(h.main.innerHTML, /Both boxes already represent sons/);
      assert.match(h.main.innerHTML, /Multiplying by another 1\/2/);
      assert.equal(supported.familyExampleSeen, true);
    }
    h.click(action);
    assert.equal(E.active(h.read()).assisted, true, 'hiding support cannot restore independence');
  }
});

test('new saved biology check signals encouragement once without changing continuation or replaying on reload', () => {
 const initial=E.fresh(),a=E.start(initial,B,NOW-1000,'division'),calls=[];
 a.selected=E.question(B,a).answer;a.confidence='sure';E.submit(initial,B,NOW-900);E.beginRetry(initial);
 a.retrySelected=E.retryQuestion(B,a).answer;
 const encouragement={completed:key=>calls.push(key),render:()=>'<p>Synthetic encouragement</p>'};
 const h=screen({initial,encouragement});assert.deepEqual(calls,[]);
 h.click('retry-submit');assert.deepEqual(calls,['biology:'+a.id]);
 assert.ok(E.active(h.read()).completedAt);assert.match(h.main.innerHTML,/Synthetic encouragement/);
 const saved=h.read();screen({initial:saved,encouragement});assert.deepEqual(calls,['biology:'+a.id]);
 h.click('more');assert.equal(h.read().sessions.length,2);assert.deepEqual(calls,['biology:'+a.id]);
});

function priorAtpMiss({stage='done'}={}) {
  const s=E.fresh(),a=E.start(s,B,NOW-2*DAY,'respiration-coupling'),c=B.concepts.find(c=>c.id===a.concept);
  a.questionIndex=2;a.selected=(c.questions[2].answer+1)%5;a.confidence='sure';
  E.submit(s,B,NOW-2*DAY+100);
  // This deliberately represents a saved pre-repair attempt, whose different
  // glycolysis check must not be silently replaced on restore or presentation.
  a.retryIndex=4;E.beginRetry(s);
  if(stage==='done'){
    a.retrySelected=(c.questions[4].answer+1)%5;E.retry(s,B,NOW-2*DAY+200);E.stop(s);
  }
  return s;
}

function atpProbe() {
  const s=priorAtpMiss(),a=E.start(s,B,NOW-100,'respiration-coupling');
  const route=B.concepts.find(c=>c.id===a.concept).matchedRoutes.find(r=>r.skill==='atp-synthase-proton-flow');
  assert.equal(a.questionIndex,route.probeIndex);assert.equal(a.retryIndex,route.supportIndex);
  return {s,a,route};
}

test('ATP mechanism help and worked example stay optional and record support before the answer',()=>{
 const {s,route}=atpProbe();
 for(const action of ['help','matched-example']){
  const h=screen({initial:s}),before=h.read(),a=E.active(before);
  assert.doesNotMatch(h.main.innerHTML,/Choose the group before calculating|First choose the group/);
  assert.ok(!h.main.innerHTML.includes(route.matchedHelp.example.prompt));
  assert.equal(a.assisted,false);h.click(action);
  const now=E.active(h.read());assert.equal(now.assisted,true);assert.equal(now.answeredAt,0);assert.equal(now.selected,null);
  assert.deepEqual(h.read().sessions[0],before.sessions[0]);
  if(action==='help')assert.ok(h.main.innerHTML.includes(route.matchedHelp.canonical));
  else assert.ok(h.main.innerHTML.includes(route.matchedHelp.example.prompt));
  h.click(action);assert.equal(E.active(h.read()).assisted,true);
 }
});

test('ATP feedback and check use matched mechanism help without retroactively changing the first answer',()=>{
 const {s,a,route}=atpProbe(),q=E.question(B,a);
 a.selected=(q.answer+1)%q.options.length;a.confidence='sure';E.submit(s,B,NOW-80);
 const h=screen({initial:s});assert.ok(h.main.innerHTML.includes(route.matchedHelp.canonical));
 assert.equal(E.active(h.read()).assisted,false);h.click('retry');
 assert.equal(E.active(h.read()).retryIndex,route.supportIndex);
 const frozen=E.active(h.read());h.click('matched-example');
 const after=E.active(h.read());assert.equal(after.assisted,false,'post-answer explanation does not rewrite the first attempt');
 for(const k of ['questionIndex','selected','correct','confidence','answeredAt'])assert.deepEqual(after[k],frozen[k]);
 assert.ok(h.main.innerHTML.includes(route.matchedHelp.example.prompt));
 assert.doesNotMatch(h.main.innerHTML,/Which process can generate some ATP without directly consuming oxygen/);
});

test('an older saved ATP check retains its original different-facet question and generic help',()=>{
 const s=priorAtpMiss({stage:'retry'}),a=E.active(s),h=screen({initial:s});
 assert.equal(a.retryIndex,4);assert.match(h.main.innerHTML,/Which process can generate some ATP without directly consuming oxygen/);
 assert.doesNotMatch(h.main.innerHTML,/data-coach="matched-example"/);
 h.click('help');assert.equal(E.active(h.read()).retryIndex,4);
 assert.doesNotMatch(h.main.innerHTML,/Choose the group before calculating/);
 assert.equal(E.active(h.read()).questionIndex,2);assert.equal(E.active(h.read()).correct,false);
});

test('a wrong ATP mechanism check still offers named IELTS guidance and unrestricted further biology',()=>{
 const {s,a}=atpProbe(),q=E.question(B,a);
 a.selected=(q.answer+1)%q.options.length;a.confidence='sure';E.submit(s,B,NOW-80);E.beginRetry(s);
 const check=E.retryQuestion(B,a);a.retrySelected=(check.answer+1)%check.options.length;
 const h=screen({initial:s});h.click('retry-submit');
 const finished=h.read(),saved=E.active(finished);assert.equal(saved.stage,'done');assert.equal(saved.checkCorrect,false);
 assert.match(h.main.innerHTML,/Edasi: lühike IELTS Writing/);assert.match(h.main.innerHTML,/skill=writing/);
 assert.match(h.main.innerHTML,/data-coach="more"/);assert.match(h.main.innerHTML,/data-coach="stop"/);
 h.click('more');const continued=h.read();assert.equal(continued.sessions.length,finished.sessions.length+1);
 const kept=continued.sessions.find(x=>x.id===saved.id);assert.equal(kept.checkCorrect,false);assert.equal(kept.moreChosen,true);
 assert.equal(E.active(continued).answeredAt,0);assert.equal(continued.sessions[0].retryIndex,4);
});
