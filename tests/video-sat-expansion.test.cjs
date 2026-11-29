const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/video-engine.js');
const T = Date.parse('2026-11-29T10:00:00Z');
const B = {videos: [{id: 'sat-test', domain: 'sat', exams: ['SAT'], practiceQuestionIndices: [2, 3, 4, 5],
  questions: Array.from({length: 6}, (_, i) => ({id: 'sat-test-' + i, options: ['A', 'B'], answer: i % 2}))}]};
const oldBank = {videos: [{...B.videos[0], questions: B.videos[0].questions.slice(0, 2)}]};
delete oldBank.videos[0].practiceQuestionIndices;
function answer(state, at, correct = true, bank = B) {
  const a = E.active(state), q = E.question(bank, a);
  a.selected = correct ? q.answer : 1 - q.answer; a.confidence = 'sure';
  assert.equal(E.submit(state, bank, at), true);
  return a;
}
function next(state, at, correct = true) {
  const before = structuredClone(state), index = E.nextQuestionIndex(state, B, at, 'sat-test');
  assert.deepEqual(state, before, 'the shared selector never changes history');
  const a = E.start(state, B, at, 'sat-test');
  assert.equal(a.questionIndex, index); answer(state, at + 1, correct); return a;
}

test('expanded SAT gives baseline then all four new variants, with unlimited labelled repeats and untouched later item', () => {
  const state = E.fresh();
  const indices = [];
  for (let i = 0; i < 30; i++) {
    const a = next(state, T + i * 10, i % 3 !== 0);
    indices.push(a.questionIndex);
    assert.equal(a.repeatedQuestion, i >= 5);
    assert.equal(a.delayedEligibleAtStart, false);
    assert.equal(a.delayedProbe, false);
    assert.equal(a.initialProbe, i === 0);
    assert.equal(a.ordinaryBlockCredit || a.chainCredit || a.masteryCredit, false);
  }
  assert.deepEqual(indices.slice(0, 9), [0, 2, 3, 4, 5, 2, 3, 4, 5]);
  assert.ok(!indices.includes(1));
  assert.equal(state.sessions.length, 30);
  assert.deepEqual(E.restore(state, B), state);
});

test('due expanded SAT reserves original items 0/1 and alternates those after the untouched later item', () => {
  const state = E.fresh();
  for (let i = 0; i < 5; i++) next(state, T + i * 10);
  for (const index of [1, 0, 1, 0]) {
    const at = state.cards['sat-test'].due;
    const a = next(state, at);
    assert.equal(a.questionIndex, index);
    assert.equal(a.delayedEligibleAtStart, true);
    assert.equal(a.delayedProbe, true);
    assert.equal(E.isPracticeQuestion(B, a), false);
  }
});

test('new practice cannot become delayed retrieval by remaining open overnight or by forging saved flags', () => {
  const state = E.fresh(); next(state, T);
  const a = E.start(state, B, T + 10, 'sat-test');
  assert.equal(a.questionIndex, 2);
  const waiting = structuredClone(state);
  assert.deepEqual(E.restore(waiting, B), waiting);
  for (const key of ['delayedEligibleAtStart', 'delayedProbe']) {
    const bad = structuredClone(waiting); E.active(bad)[key] = true;
    assert.throws(() => E.restore(bad, B));
  }
  // Submission also defends the boundary, even if an in-memory flag is wrong.
  a.delayedEligibleAtStart = true;
  answer(state, T + 3 * E.DAY);
  assert.equal(a.delayedEligibleAtStart, false);
  assert.equal(a.delayedProbe, false);
  for (const key of ['delayedEligibleAtStart', 'delayedProbe']) {
    const bad = structuredClone(state); E.active(bad)[key] = true;
    assert.throws(() => E.restore(bad, B));
  }
  assert.equal(state.cards['sat-test'].lastExposure, a.answeredAt);
  assert.equal(state.cards['sat-test'].due, a.answeredAt + E.DAY);
});

test('fresh practice success preserves the earlier help need and refreshes relevant exposure', () => {
  const state = E.fresh(); const old = next(state, T, false), frozen = structuredClone(old);
  const a = next(state, T + 10, true);
  assert.equal(a.correct, true); assert.equal(a.independent, true);
  assert.equal(state.cards['sat-test'].needsHelp, true);
  assert.equal(state.cards['sat-test'].lastExposure, T + 11);
  assert.deepEqual(state.sessions[0], frozen, 'fresh success cannot rewrite the earlier miss');
  E.expose(state, 'explanation', T + E.DAY);
  assert.equal(a.independent, true, 'later support does not rewrite the submitted answer');
  const beforeDue = E.start(state, B, T + E.DAY + 20, 'sat-test');
  assert.equal(beforeDue.questionIndex, 3);
  assert.equal(beforeDue.delayedEligibleAtStart, false, 'recent related support prevents a retrieval claim');
});

test('old pending baseline and due question retain their exact indices, choices and original fields after expansion', () => {
  for (const due of [false, true]) {
    const state = E.fresh();
    E.start(state, oldBank, T, 'sat-test');
    if (due) { answer(state, T + 1, true, oldBank); E.start(state, oldBank, T + E.DAY + 1, 'sat-test'); }
    const pending = E.active(state); pending.selected = 1; pending.confidence = 'unsure';
    const before = structuredClone(state), at = T + 3 * E.DAY;
    const restored = E.restore(state, B);
    assert.equal(E.nextQuestionIndex(restored, B, at, 'sat-test'), due ? 1 : 0);
    assert.equal(E.start(restored, B, at, 'sat-test').id, pending.id);
    assert.deepEqual(restored, before);
    answer(restored, at + 1);
    assert.equal(E.active(restored).questionIndex, due ? 1 : 0);
  }
});

test('malformed pool metadata fails safely without changing state, and legacy SAT keeps its old selector', () => {
  const state = E.fresh();
  for (const indices of [[1, 2], [2, 2], [6], [], '2']) {
    const bad = structuredClone(B); bad.videos[0].practiceQuestionIndices = indices;
    assert.throws(() => E.start(state, bad, T, 'sat-test'));
    assert.deepEqual(state, E.fresh());
  }
  E.start(state, oldBank, T, 'sat-test'); answer(state, T + 1, true, oldBank);
  const repeated = E.start(state, oldBank, T + 2, 'sat-test');
  assert.equal(repeated.questionIndex, 0); assert.equal(repeated.repeatedQuestion, true);
});
