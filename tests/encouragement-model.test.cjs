const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const M = require('../src/encouragement-model.js');
const Q = require('../src/quant-engine.js');
const C = require('../src/chemistry-content.js');
const QUANT = require('../src/quant-content.js');
const B = require('../src/imat-english.js')(require('../src/imat-content.js'));
const I = require('../src/ielts-engine.js');
const DAY = 86400000;
const NOW = Date.UTC(2026, 10, 27, 12);
const bank = { topics: [{ id: 'dilution', title: 'Several chemistry skills', followups: [
  { skill: 'stock-volume', title: 'Lähtelahuse maht', englishTitle: 'stock-solution volume' },
  { skill: 'amount', title: 'Ainehulga säilimine' }
], questions: [
  { skill: 'stock-volume', answer: 0 },
  { skill: 'stock-volume', answer: 1 },
  { skill: 'stock-volume', answer: 2 },
  { skill: 'amount', answer: 0 },
  { skill: 'amount', answer: 1 }
] }] };
function attempt(id, overrides = {}) {
  return { id, kind: 'quantitative', concept: 'dilution', startedAt: NOW - 3000,
    answeredAt: NOW - 2000, completedAt: NOW - 1000, checkAnsweredAt: NOW - 1000,
    questionIndex: 2, selected: 2, correct: true, checkIndex: 1,
    checkSelected: 1, checkCorrect: true, stage: 'done', assisted: false,
    initialProbe: false, delayedProbe: true, repeatedQuestion: false, ...overrides };
}
function old(overrides = {}) {
  return attempt('old', { startedAt: NOW - 3 * DAY - 3000, answeredAt: NOW - 3 * DAY - 2000,
    completedAt: NOW - 3 * DAY - 1000, checkAnsweredAt: NOW - 3 * DAY - 1000,
    questionIndex: 0, selected: 1, correct: false, checkIndex: 1,
    checkSelected: 1, checkCorrect: true, ...overrides });
}
function say(session = attempt('now'), history = [], options = {}) {
  return M.message({ module: 'chemistry', bank, state: { sessions: [...history, session], cards: {} }, session, ...options });
}
const recovery = /Varem oli|An earlier answer/;

test('real quantitative engine: wrong first answer followed by correct exact-skill check is explicitly supported', () => {
  const s = Q.fresh();
  const a = Q.start(s, C, NOW - 3000, 'concentration_dilution');
  const topic = C.topics.find(t => t.id === a.concept);
  const q = topic.questions[a.questionIndex];
  a.selected = (q.answer + 1) % q.options.length; a.confidence = 'sure';
  Q.submit(s, C, NOW - 2000);
  a.stage = 'check'; a.checkSelected = topic.questions[a.checkIndex].answer;
  Q.check(s, C, NOW - 1000);
  const result = M.message({ module: 'chemistry', state: s, session: a, bank: C });
  assert.match(result, /^Pärast selgitust/);
  assert.match(result, /õigesti/);
  assert.doesNotMatch(result, /iseseis|omanda|Varem oli/);
});

test('real maths and physics followup dictionaries supply exact-skill labels without throwing', async t => {
  for (const module of ['maths', 'physics']) {
    await t.test(module, () => {
      const actualBank = QUANT.subjects[module], s = Q.fresh();
      const a = Q.start(s, actualBank, NOW - 3000, actualBank.topics[0].id);
      const topic = actualBank.topics.find(x => x.id === a.concept), q = topic.questions[a.questionIndex];
      a.selected = q.answer; a.confidence = 'sure'; Q.submit(s, actualBank, NOW - 2000);
      a.stage = 'check'; a.checkSelected = topic.questions[a.checkIndex].answer; Q.check(s, actualBank, NOW - 1000);
      const result = M.message({ module, bank: actualBank, state: s, session: a });
      const title = Object.values(topic.followups).find(r => r.skill === q.skill).title;
      assert.ok(result.includes(title));
      assert.match(result, /Esimene vastus oli õige/);
    });
  }
});

test('a different same-skill application after three days may acknowledge the earlier difficulty', () => {
  const result = say(attempt('now'), [old()]);
  assert.match(result, recovery);
  assert.match(result, /teistsugusele ülesandele õigesti: Lähtelahuse maht/);
  assert.doesNotMatch(result, /meister|omanda|iseseis|andek|abstrakt/);
});

test('a different facet cannot repair the earlier stock-volume miss', () => {
  const a = attempt('now', { questionIndex: 4, selected: 1, checkIndex: 3, checkSelected: 0 });
  const result = say(a, [old()]);
  assert.doesNotMatch(result, recovery);
  assert.match(result, /Ainehulga säilimine/);
});

test('wrong first and correct other-facet check praises only the supported check', () => {
  const a = attempt('now', { questionIndex: 0, selected: 1, correct: false, checkIndex: 3, checkSelected: 0 });
  const result = say(a, [old()]);
  assert.match(result, /^Pärast selgitust.*Ainehulga säilimine/);
  assert.doesNotMatch(result, /Lähtelahuse|Varem oli|omanda/);
});

test('a wrong follow-up remains visible even when the first answer was correct', () => {
  const result = say(attempt('now', { checkSelected: 0, checkCorrect: false }), [old()]);
  assert.match(result, /Esimene vastus oli õige/);
  assert.match(result, /Kontrollülesanne vajab veel harjutamist/);
  assert.doesNotMatch(result, recovery);
});

test('wrong first and wrong check earn no invented success', () => {
  assert.equal(say(attempt('now', { correct: false, selected: 0, checkCorrect: false, checkSelected: 0 })), '');
});

test('unknown current or historical indices cannot create a skill recovery story', () => {
  const current = say(attempt('now', { questionIndex: null }), [old()]);
  assert.equal(current, 'Esimene vastus oli õige.');
  assert.doesNotMatch(say(attempt('now'), [old({ questionIndex: null })]), recovery);
  assert.doesNotMatch(say(attempt('now'), [old(), old({ id: 'unknown', questionIndex: null })]), recovery);
});

test('same item previously used as a check is a repeat even when the saved repeated flag is false', () => {
  const a = attempt('now', { questionIndex: 1, selected: 1 });
  const result = say(a, [old()]);
  assert.match(result, /tuttava küsimuse korduses/);
  assert.doesNotMatch(result, recovery);
});

test('the same first question is also labelled a repeat rather than fresh progress', () => {
  const result = say(attempt('now', { questionIndex: 0, selected: 0 }), [old()]);
  assert.match(result, /korduses/);
  assert.doesNotMatch(result, recovery);
});

test('help is stated even when a repeated first answer is correct', () => {
  const result = say(attempt('now', { questionIndex: 0, selected: 0, assisted: true }), [old()]);
  assert.match(result, /Abi järel.*korduses/);
  assert.doesNotMatch(result, recovery);
});

test('support and missing independence flags cannot qualify a later recovery', async t => {
  for (const change of [{ assisted: true }, { assisted: undefined },
    { helpedAt: NOW - 2500 }, { taughtAt: NOW - 2500 }, { delayedProbe: undefined },
    { delayedProbe: false }, { initialProbe: true }]) {
    await t.test(JSON.stringify(change), () => assert.doesNotMatch(say(attempt('now', change), [old()]), recovery));
  }
});

test('automatic teaching at submission and help after submission do not rewrite an earlier first answer', () => {
  const result = say(attempt('now', { taughtAt: NOW - 2000, helpedAt: NOW - 500, englishHelp: true }), [old()]);
  assert.match(result, recovery);
  assert.doesNotMatch(result, /Abi järel/);
});

test('an early-opened overnight question is not later retrieval even with a stale delayed flag', () => {
  const a = attempt('now', { startedAt: NOW - 2 * DAY });
  const prior = old({ startedAt: NOW - 2 * DAY - 6000, answeredAt: NOW - 2 * DAY - 5000,
    completedAt: NOW - 2 * DAY - 4000, checkAnsweredAt: NOW - 2 * DAY - 4000 });
  assert.doesNotMatch(say(a, [prior]), recovery);
});

test('same-day exposure and later external support remove recovery qualification', () => {
  const recent = old({ id: 'recent', startedAt: NOW - 20000, answeredAt: NOW - 19000,
    completedAt: NOW - 18000, checkAnsweredAt: NOW - 18000 });
  assert.doesNotMatch(say(attempt('now'), [old(), recent]), recovery);
  const a = attempt('now');
  assert.doesNotMatch(say(a, [], { state: { sessions: [old(), a], cards: { dilution: { lastExternalExposure: NOW - 5000 } } } }), recovery);
});

test('another session started while this question was open still counts as intervening exposure', () => {
  const a = attempt('now', { startedAt: NOW - 3000 });
  const intervening = old({ id: 'other-tab', startedAt: NOW - 2900, answeredAt: NOW - 2800,
    completedAt: NOW - 2700, checkAnsweredAt: NOW - 2700 });
  assert.doesNotMatch(say(a, [old(), intervening]), recovery);
});

test('future and malformed records cannot be earlier difficulty evidence', () => {
  assert.doesNotMatch(say(attempt('now'), [old({ startedAt: NOW + DAY, answeredAt: NOW + DAY + 1 })]), recovery);
  assert.doesNotMatch(say(attempt('now'), [old({ startedAt: NaN })]), recovery);
  assert.doesNotMatch(say(attempt('now'), [old({ answeredAt: NOW - 4 * DAY, completedAt: 0, checkAnsweredAt: 0 })]), recovery);
});

test('explicit guests, unknown participants and trial sessions do not earn or trigger personal praise', async t => {
  for (const change of [{ participant: 'guest' }, { participant: 'unknown' },
    { id: 'trial-55bc072e-c425-49c5-b007-62e90c5c4dc2' },
    { id: 'trial-50266171-e122-4e89-9f02-0bc79e8301ed' },
    { id: 'trial-8e3cf5d9-c5d1-4b94-898d-aa37fd77c756' },
    { id: 'trial-8bf8cf1d-a471-43d3-93c1-b3835c8a424e' }, { paperId: 'official2025' }]) {
    await t.test(JSON.stringify(change), () => {
      assert.equal(say(attempt('now', change)), '');
      assert.doesNotMatch(say(attempt('now'), [old(change)]), recovery);
    });
  }
});

test('conflicting companion copies cannot manufacture recovery or double evidence', () => {
  assert.doesNotMatch(say(attempt('now'), [old(), old({ correct: true, selected: 0 })]), recovery);
  assert.match(say(attempt('now'), [old(), structuredClone(old())]), recovery);
});

test('duplicate records preserve later help rather than selecting the least supported copy', () => {
  const recentlyReviewedCopy = old({ taughtAt: NOW - 5000 });
  assert.doesNotMatch(say(attempt('now'), [old(), recentlyReviewedCopy]), recovery);
  assert.doesNotMatch(say(attempt('now'), [recentlyReviewedCopy, old()]), recovery);
});

test('contradictory known correct flag and submitted option do not produce success praise', () => {
  const a = attempt('now', { selected: 0, completedAt: 0, checkAnsweredAt: 0 });
  assert.equal(say(a), '');
});

test('real biology among-sons route distinguishes earlier miss, supported check and later application', () => {
  const t = B.concepts.find(c => c.id === 'xlinked');
  const prior = old({ kind: undefined, concept: 'xlinked', questionIndex: 13, selected: (t.questions[13].answer + 1) % 4,
    retryIndex: 14, retrySelected: t.questions[14].answer });
  const a = attempt('now', { kind: undefined, concept: 'xlinked', questionIndex: 15,
    selected: t.questions[15].answer, retryIndex: 14, retrySelected: t.questions[14].answer });
  const result = say(a, [prior], { module: 'biology', bank: B, lang: 'en' });
  assert.match(result, recovery);
  assert.match(result, /probability among sons/);
  const support = say(prior, [], { module: 'biology', bank: B, lang: 'en' });
  assert.match(support, /After the explanation/);
  assert.doesNotMatch(support, /master|independent|improved|An earlier/);
});

test('legacy biology missing item index cannot imply an among-sons improvement', () => {
  const t = B.concepts.find(c => c.id === 'xlinked');
  const a = attempt('now', { concept: 'xlinked', questionIndex: 15, selected: t.questions[15].answer,
    retryIndex: 14, retrySelected: t.questions[14].answer });
  const result = say(a, [old({ concept: 'xlinked', questionIndex: null })], { module: 'biology', bank: B });
  assert.doesNotMatch(result, recovery);
});

test('real IELTS Writing submission acknowledges production without grading the prose or band', () => {
  const s = I.fresh();
  const a = I.start(s, { kind: 'writing', taskIds: ['synthetic'], title: 'Synthetic response' }, NOW - 2000);
  a.texts.synthetic = 'A deliberately synthetic response for a regression check.';
  I.submit(s, [], NOW - 1000);
  const result = M.message({ module: 'ielts', state: s, session: a });
  assert.match(result, /Writing-vastus on esitatud/);
  assert.doesNotMatch(result, /band|selge|struktuur|suurepär|iseseis|grammar|7/);
  assert.ok(!result.includes(a.texts.synthetic));
});

test('empty or merely opened IELTS production cannot earn participation praise', () => {
  assert.equal(M.message({ module: 'ielts', session: { id: 'empty', startedAt: NOW - 1000, kind: 'writing', status: 'active' } }), '');
  assert.equal(M.message({ module: 'ielts', session: { id: 'empty', startedAt: NOW - 1000, completedAt: NOW, kind: 'speaking', status: 'submitted', wordCount: 0 } }), '');
});

test('IELTS repeat detection consults history even when repeated=false was saved', () => {
  const prior = { id: 'prior', kind: 'reading', startedAt: NOW - 3 * DAY, completedAt: NOW - 2 * DAY, results: [{ id: 'r1', correct: false }] };
  const a = { id: 'current', kind: 'reading', status: 'submitted', startedAt: NOW - 1000, completedAt: NOW,
    results: [{ id: 'r1', correct: true, repeated: false, blank: false }] };
  const result = M.message({ module: 'ielts', state: { sessions: [prior, a] }, session: a });
  assert.match(result, /tuttavate küsimuste korduses.*1\/1/);
  assert.doesNotMatch(result, /uus|new|band|paran/);
});

test('IELTS score denominators retain blanks and mixed-repeat counts', () => {
  const a = { id: 'current', kind: 'listening', status: 'submitted', startedAt: NOW - 1000, completedAt: NOW,
    results: [{ id: 'r1', correct: true, repeated: true }, { id: 'r2', correct: false, blank: true }] };
  assert.equal(M.message({ module: 'ielts', session: a, lang: 'en' }), 'Listening: 1/2 correct; 1 question was a repeat.');
});

const vb = { videos: [{ id: 'area', subskill: 'area-volume', questions: [{ id: 'cylinder', answer: 0 }, { id: 'composite', answer: 1 }] }] };
function va(id, change = {}) {
  return { id, videoId: 'area', kind: 'video-practice', startedAt: NOW - 2000,
    answeredAt: NOW - 1000, completedAt: NOW - 1000, questionId: 'composite', questionIndex: 1,
    selected: 1, correct: true, assisted: false, independent: true, delayedProbe: true, ...change };
}
test('a shared video/subskill never establishes exact-skill improvement across unrelated facets', () => {
  const p = va('prior', { questionIndex: 0, questionId: 'cylinder', selected: 1, correct: false,
    startedAt: NOW - 3 * DAY, answeredAt: NOW - 3 * DAY + 1000, completedAt: NOW - 3 * DAY + 1000 });
  const a = va('now');
  assert.equal(M.message({ module: 'video', bank: vb, state: { sessions: [p, a] }, session: a }), 'Rakendusülesande vastus oli õige.');
});

test('video help, repeats and post-answer explanations remain distinct', () => {
  const base = { module: 'video', bank: vb };
  assert.match(M.message({ ...base, session: va('help', { exposures: [{ kind: 'gist', at: NOW - 1500 }] }) }), /^Abi järel/);
  assert.match(M.message({ ...base, session: va('both', { assisted: true, repeatedQuestion: true }) }), /Abi järel.*korduses/);
  assert.doesNotMatch(M.message({ ...base, session: va('after', { exposures: [{ kind: 'explanation', at: NOW - 500 }] }) }), /Abi järel/);
  assert.doesNotMatch(M.message({ ...base, session: va('same-clock', { exposures: [{ kind: 'explanation', at: NOW - 1000 }] }) }), /Abi järel/);
  assert.equal(M.message({ ...base, session: va('wrong', { selected: 0, correct: false }) }), '');
  assert.equal(M.message({ ...base, session: va('invalid-reference', { questionId: 'cylinder' }) }), '');
});

test('the API is pure, works without a DOM, and exports the same browser function', () => {
  const deepFreeze = x => { if (x && typeof x === 'object') { Object.freeze(x); Object.values(x).forEach(deepFreeze); } return x; };
  const a = attempt('now');
  const input = deepFreeze({ module: 'chemistry', state: { sessions: [old(), a], cards: {} }, session: a, bank });
  const before = JSON.stringify(input);
  assert.match(M.message(input), recovery);
  assert.equal(JSON.stringify(input), before);
  const context = { window: {} }; vm.createContext(context);
  vm.runInContext(fs.readFileSync(require.resolve('../src/encouragement-model.js'), 'utf8'), context);
  assert.equal(context.window.EncouragementModel.message(input), M.message(input));
  assert.equal(M.message(), ''); assert.equal(M.message(null), '');
  assert.equal(M.message({ module: 'trial', session: a }), '');
});

test('unsafe labels cannot put markup into a message', () => {
  const unsafe = structuredClone(bank);
  unsafe.topics[0].followups[0].title = '<img src=x onerror=alert(1)>';
  assert.doesNotMatch(say(attempt('now'), [old()], { bank: unsafe }), /[<>]/);
});
