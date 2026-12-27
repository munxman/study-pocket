const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/sat-practice-model.js');
const E = require('../src/video-engine.js');
const B = require('../src/video-content.js');
const T = Date.parse('2026-11-16T09:00:00Z');
const math = M.sections.maths;
const english = M.sections.english;
function answer(state, videoId, now, {correct = true, confidence = 'sure', help = false} = {}) {
  const a = E.start(state, B, now, videoId);
  if (help) E.expose(state, 'gist', now + 1);
  const q = E.question(B, a);
  a.selected = correct ? q.answer : (q.answer + 1) % q.options.length;
  a.confidence = confidence;
  E.submit(state, B, now + 2);
  return a;
}
const pick = (state, now = T, section = 'maths', options = {}) => M.choose(state, B, now, {section, ...options});

test('cold start offers one question-first baseline in either SAT section', () => {
  const state = E.fresh();
  assert.deepEqual(M.choose(state, B, T), {videoId: math[0], section: 'maths', reason: 'unseen', repeat: false, resume: false});
  assert.equal(pick(state, T, 'english').videoId, english[0]);
  assert.equal(M.getSection('sat-transitions'), 'english');
  assert.equal(M.getSection('i12-chem-molarity'), null);
});

test('an unresolved due exact-skill mistake is selected before unseen items', () => {
  const state = E.fresh();
  answer(state, math[2], T, {correct: false});
  const result = pick(state, T + E.DAY + 3);
  assert.equal(result.videoId, math[2]);
  assert.equal(result.reason, 'weak-due');
  assert.equal(result.repeat, false);
  assert.equal(pick(state, T + 3).videoId, math[0], 'fresh items remain available before the weak item is due');
});

test('supported success does not conceal the original mistake even if the latest card says no help needed', () => {
  const state = E.fresh();
  answer(state, math[2], T, {correct: false});
  answer(state, math[2], T + E.DAY + 3, {help: true});
  assert.equal(state.cards[math[2]].needsHelp, false);
  assert.equal(pick(state, T + 2 * E.DAY + 6).reason, 'weak-due');
  assert.equal(pick(state, T + 2 * E.DAY + 6).videoId, math[2]);
});

test('later confident unaided eligible retrieval resolves priority, but another skill cannot', () => {
  const state = E.fresh();
  answer(state, math[2], T, {correct: false});
  answer(state, math[1], T + E.DAY + 3);
  assert.equal(pick(state, T + E.DAY + 6).videoId, math[2]);
  const recovered = answer(state, math[2], T + E.DAY + 10);
  assert.equal(recovered.delayedProbe, true);
  assert.equal(pick(state, T + 3 * E.DAY + 15).videoId, math[0]);
  assert.equal(pick(state, T + 3 * E.DAY + 15).reason, 'unseen');
});

test('same-day unaided success and correct uncertainty both keep exact-skill follow-up priority', () => {
  const state = E.fresh();
  answer(state, math[3], T, {correct: false});
  answer(state, math[3], T + 10);
  assert.equal(pick(state, T + E.DAY + 13).videoId, math[3]);
  assert.equal(pick(state, T + E.DAY + 13).reason, 'weak-due');
  const uncertain = E.fresh();
  answer(uncertain, math[1], T, {confidence: 'unsure'});
  assert.equal(pick(uncertain, T + E.DAY + 3).reason, 'weak-due');
});

test('requested-section unfinished work resumes the same ID, choice and confidence without mutation', () => {
  const state = E.fresh();
  const a = E.start(state, B, T, math[2]);
  a.selected = 2; a.confidence = 'unsure';
  E.start(state, B, T + 1, english[1]);
  const before = structuredClone(state);
  assert.deepEqual(pick(state, T + 2), {videoId: math[2], section: 'maths', reason: 'resume', repeat: false, resume: true, sessionId: a.id});
  assert.deepEqual(state, before);
});

test('automatic section alternates after dated SAT answers; unrelated items do not change it', () => {
  const state = E.fresh();
  answer(state, math[0], T);
  assert.equal(M.choose(state, B, T + 4).section, 'english');
  answer(state, english[0], T + 10);
  answer(state, 'i12-chem-molarity', T + 20);
  assert.equal(M.choose(state, B, T + 25).section, 'maths');
});

test('home resumes unfinished SAT work across both parts before alternating; explicit section remains scoped', () => {
  const state = E.fresh();
  answer(state, math[0], T);
  const old = E.start(state, B, T + 5, english[1]);
  old.selected = 1; old.confidence = 'unsure';
  const latest = E.start(state, B, T + 10, math[1]);
  let choice = M.choose(state, B, T + 15);
  assert.equal(choice.sessionId, latest.id, 'the active unfinished maths step beats default English alternation');
  assert.equal(choice.reason, 'resume');
  assert.equal(pick(state, T + 15, 'english').sessionId, old.id);
  state.activeId = null;
  choice = M.choose(state, B, T + 15);
  assert.equal(choice.sessionId, old.id, 'without an active attempt, oldest unfinished work resumes');
  assert.equal(choice.section, 'english');
  assert.equal(old.selected, 1);
  assert.equal(old.confidence, 'unsure');
});

test('future, malformed and guest answer references cannot choose a section or weak skill', () => {
  const state = E.fresh();
  const future = answer(state, math[0], T + 100, {correct: false});
  const guest = answer(state, math[1], T, {correct: false}); guest.participant = 'guest';
  const malformed = answer(state, math[2], T + 10, {correct: false}); malformed.answeredAt = 'yesterday';
  const result = M.choose(state, B, T + 20);
  assert.equal(result.section, 'maths');
  assert.equal(result.videoId, math[3]);
  assert.equal(result.reason, 'unseen');
  assert.equal(future.correct, false, 'source evidence remains untouched');
});

test('future unfinished state is not disguised as a fresh baseline which would resume that state', () => {
  const state = E.fresh();
  E.start(state, B, T + E.DAY, math[0]);
  assert.equal(pick(state, T).videoId, math[1]);
});

test('automatic navigation falls back to the safe section when its preferred section is unavailable', () => {
  const state = E.fresh();
  math.forEach(id => answer(state, id, T + E.DAY));
  const before = structuredClone(state);
  assert.equal(M.choose(state, B, T).section, 'english');
  assert.equal(M.choose(state, B, T).reason, 'unseen');
  assert.equal(pick(state, T, 'maths'), null, 'an explicit section never silently changes the requested subject');
  assert.deepEqual(state, before, 'unavailable records remain untouched');
  english.forEach(id => answer(state, id, T + E.DAY));
  assert.equal(M.choose(state, B, T), null, 'no safe candidate is not fabricated as a new baseline');
});

test('invalid and future completed records without cards cannot be offered as unseen work', () => {
  const state = E.fresh();
  answer(state, math[0], T + E.DAY, {correct: false});
  const malformed = answer(state, math[1], T, {correct: false});
  malformed.questionId = 'unknown-old-reference';
  delete state.cards[math[0]];
  delete state.cards[math[1]];
  const before = structuredClone(state);
  assert.equal(pick(state, T + 10).videoId, math[2]);
  assert.deepEqual(state, before);
});

test('exhausted immediate practice produces an explicit repeat choice, preserving reserved later questions', () => {
  const state = E.fresh();
  math.forEach((id, i) => { for (let j = 0; j < 5; j++) answer(state, id, T + i * 10 + j); });
  const before = structuredClone(state);
  const result = pick(state, T + 100);
  assert.equal(result.reason, 'repeat');
  assert.equal(result.repeat, true);
  assert.equal(result.videoId, math[0]);
  assert.deepEqual(state, before);
  assert.equal(state.sessions.every(a => a.questionIndex !== 1), true);
});

test('due time alone cannot bypass recent support exposure; a valid due item needs no repetition warning', () => {
  const state = E.fresh();
  math.forEach((id, i) => answer(state, id, T + i * 10));
  E.start(state, B, T + E.DAY, english[0]);
  for (const id of math) state.cards[id].lastExposure = T + E.DAY;
  assert.equal(pick(state, T + E.DAY + 100).reason, 'practice');
  assert.equal(pick(state, T + E.DAY + 100).repeat, false, 'recent support permits fresh practice, not delayed retrieval');
  const due = pick(state, T + 2 * E.DAY + 1);
  assert.equal(due.reason, 'due');
  assert.equal(due.repeat, false);
});

test('exclusions stay in the requested section and invalid requests safely return null', () => {
  const state = E.fresh();
  assert.equal(pick(state, T, 'maths', {excludeVideoIds: [math[0]]}).videoId, math[1]);
  assert.equal(pick(state, T, 'maths', {excludeVideoIds: math}), null);
  assert.equal(pick(state, T, 'chemistry'), null);
  assert.equal(pick(state, NaN), null);
  assert.equal(M.choose(state, {videos: []}, T), null);
});

test('duplicate IDs and inconsistent cards cannot manufacture follow-up or recovery evidence', () => {
  const state = E.fresh();
  const a = answer(state, math[0], T, {correct: false});
  state.sessions.push(structuredClone(a));
  answer(state, math[1], T + 10, {correct: false});
  state.cards[math[1]].lastAt = T + 9;
  assert.equal(pick(state, T + E.DAY + 100).videoId, math[2]);
});


test('fresh same-skill practice comes after unseen and due priorities, then before familiar weak repeats', () => {
  const state = E.fresh();
  math.forEach((id, i) => answer(state, id, T + i * 10, {correct: id !== math[2]}));
  const original = structuredClone(state.sessions.find(a => a.videoId === math[2]));
  let now = T + 100;
  for (let i = 0; i < 4; i++) {
    const picked = pick(state, now);
    assert.equal(picked.videoId, math[2]);
    assert.equal(picked.reason, 'weak-practice');
    assert.equal(picked.repeat, false);
    const a = answer(state, picked.videoId, now);
    assert.equal(a.questionIndex, i + 2);
    assert.equal(a.delayedEligibleAtStart, false);
    assert.equal(a.delayedProbe, false);
    now += 10;
  }
  assert.deepEqual(state.sessions.find(a => a.id === original.id), original);
  assert.equal(state.cards[math[2]].needsHelp, true);
  const freshOther = pick(state, now);
  assert.equal(freshOther.videoId, math[0]);
  assert.equal(freshOther.reason, 'practice', 'an exhausted weak item cannot crowd out other fresh questions');
  assert.equal(pick(state, now + E.DAY).reason, 'weak-due');
  assert.equal(pick(state, now + E.DAY).videoId, math[2], 'correct immediate practice did not close the earlier need');
});

test('automatic alternation yields to fresh work when the preferred section has only repeats; manual choice still permits repeats', () => {
  const state = E.fresh();
  math.forEach((id, i) => { for (let j = 0; j < 5; j++) answer(state, id, T + i * 10 + j, {correct: false}); });
  answer(state, english[0], T + 100);
  const before = structuredClone(state);
  const next = M.choose(state, B, T + 110);
  assert.equal(next.section, 'english'); assert.equal(next.reason, 'unseen');
  assert.equal(pick(state, T + 110).repeat, true);
  assert.deepEqual(state, before);
});

test('fresh pool indices with forged delayed flags never become recovery or navigation evidence', () => {
  const state = E.fresh();
  answer(state, math[0], T, {correct: false});
  const a = answer(state, math[0], T + 10);
  assert.equal(a.questionIndex, 2);
  for (const key of ['delayedEligibleAtStart', 'delayedProbe']) {
    const bad = structuredClone(state); bad.sessions.find(x => x.id === a.id)[key] = true;
    const before = structuredClone(bad);
    assert.equal(pick(bad, T + E.DAY + 100).videoId, math[1]);
    assert.deepEqual(bad, before);
  }
});

test('after a two-point model miss the unused matching practice takes one turn, even when both retrieval items are due repeats', () => {
  for (const wait of [20, 3 * E.DAY]) {
    const s = E.fresh(), id = 'sat-linear-model';
    answer(s,id,T,{help:true});
    const old = answer(s,id,T+2*E.DAY,{correct:false,help:true});
    assert.equal(old.questionIndex,1);
    const before = structuredClone(s), now = old.answeredAt + wait;
    assert.equal(M.choose(s,B,now).videoId,id,'normal entry can check this exact skill before alternating');
    assert.equal(pick(s,now).reason,'weak-practice');
    assert.equal(pick(s,now,'english').section,'english');
    assert.equal(E.nextQuestionIndex(s,B,now,id),3);
    assert.deepEqual(s,before);
    const check = answer(s,id,now);
    assert.equal(E.question(B,check).practiceFacet,'linear_model_from_two_points');
    assert.equal(check.repeatedQuestion,false);
    assert.equal(check.initialProbe,false);
    assert.equal(check.independent,true);
    assert.equal(check.delayedEligibleAtStart,false);
    assert.equal(check.delayedProbe,false);
    assert.equal(s.cards[id].needsHelp,true);
    assert.deepEqual(s.sessions.slice(0,2),before.sessions);
    assert.equal(E.nextQuestionIndex(s,B,now+4,id),2,'the matching question cannot be spent twice');
    assert.equal(E.nextQuestionIndex(s,B,now+3*E.DAY,id),0,'usual review rotation resumes');
    assert.equal(M.choose(s,B,now+4).section,'english');
    assert.deepEqual(E.restore(s,B),s);
  }
});

test('one fresh two-point application requires a known eligible source and respects the existing question bank and unfinished work', () => {
  const s = E.fresh(), id='sat-linear-model', now=T+5*E.DAY;
  answer(s,id,T);
  answer(s,id,T+2*E.DAY,{confidence:'unsure'});
  assert.equal(E.nextQuestionIndex(s,B,now,id),3);
  assert.notEqual(pick(s,now,'maths',{excludeVideoIds:[id]}).videoId,id);
  for(const change of [{participant:'guest'},{participant:'unknown'},{id:'trial-synthetic'},{questionIndex:null},
                       {questionId:'bad'},{answeredAt:now+5},{answerKeyAtSubmission:123}]) {
    const bad=structuredClone(s);Object.assign(bad.sessions[1],change);
    assert.notEqual(E.nextQuestionIndex(bad,B,now,id),3);
    assert.notEqual(M.choose(bad,B,now).reason,'weak-practice');
  }
  const bank=structuredClone(B);
  delete bank.videos.find(v=>v.id===id).questions[3].practiceFacet;
  assert.equal(E.nextQuestionIndex(s,bank,now,id),0);
  const a=E.start(s,B,now,english[0]);
  a.selected=0;a.confidence='sure';
  assert.equal(M.choose(s,B,now+10).sessionId,a.id);
  const other=E.fresh();
  answer(other,id,T);
  answer(other,id,T+2*E.DAY);
  assert.equal(E.nextQuestionIndex(other,B,now,id),0,'a correct, confident answer alone does not trigger a repair');
});
