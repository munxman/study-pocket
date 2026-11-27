/* Factual, optional encouragement. No persistence, grading or mastery credit. */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const MODULES = new Set(['biology', 'maths', 'physics', 'chemistry', 'ielts', 'video']);
  const EXCLUDED = new Set([
    'trial-55bc072e-c425-49c5-b007-62e90c5c4dc2',
    'trial-50266171-e122-4e89-9f02-0bc79e8301ed',
    'trial-8e3cf5d9-c5d1-4b94-898d-aa37fd77c756',
    'trial-8bf8cf1d-a471-43d3-93c1-b3835c8a424e'
  ]);
  const BIO_LABELS = {
    'xlinked-among-sons-probability': ['tõenäosus poegade hulgas', 'probability among sons'],
    diffusion_area_thickness_rate: ['difusiooni kiiruse muutus', 'changes in diffusion rate'],
    chemical_digestion_vs_absorption: ['seedimise ja imendumise eristamine', 'distinguishing digestion from absorption'],
    spindle_checkpoint_distribution: ['käävi kontrollpunkt', 'the spindle checkpoint'],
    proton_gradient_atp_dependence: ['prootonigradient ja ATP', 'the proton gradient and ATP']
  };
  const time = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
  const index = x => Number.isInteger(x) && x >= 0;
  const text = x => typeof x === 'string' && !/[<>\r\n]/.test(x) ? x.trim().slice(0, 110) : '';
  function attributable(a) {
    return !!a && typeof a === 'object' && !EXCLUDED.has(a.id) &&
      !String(a.id || '').startsWith('trial-') && !a.paperId && !a.paper &&
      !String(a.kind || '').includes('trial') &&
      (a.participant == null || ['hendrik', 'learner'].includes(a.participant));
  }
  function topic(bank, a, module) {
    const list = module === 'biology' ? bank?.concepts : module === 'video' ? bank?.videos : bank?.topics;
    return Array.isArray(list) ? list.find(t => t?.id === (module === 'video' ? a.videoId : a.concept)) : null;
  }
  function question(t, i) { return t && index(i) && Array.isArray(t.questions) ? t.questions[i] : null; }
  function skill(t, i) { return text(question(t, i)?.skill); }
  function label(t, i, module, en) {
    const id = skill(t, i);
    if (!id) return '';
    if (BIO_LABELS[id]) return BIO_LABELS[id][en ? 1 : 0];
    // The route's own title describes this exact skill. A topic title can cover
    // several unrelated skills and must never fill a missing skill reference.
    const r = Object.values(t.followups || {}).find(x => x?.skill === id);
    return text(en ? r?.englishTitle : r?.title);
  }
  function submitted(a, at) {
    return time(a.startedAt) && time(at) && a.startedAt <= at;
  }
  function correct(a, t, i, field, selected) {
    if (typeof a[field] !== 'boolean') return null;
    const q = question(t, i);
    if (q && index(a[selected]) && a[field] !== (a[selected] === q.answer)) return null;
    return a[field];
  }
  function checkIndex(a, module) { return module === 'biology' ? a.retryIndex : a.checkIndex; }
  function checkTime(a, module) { return module === 'biology' ? a.completedAt : a.checkAnsweredAt || a.completedAt; }
  function supportBefore(a, at) {
    return a.assisted === true ||
      (time(a.helpedAt) && a.helpedAt <= at) ||
      // Quantitative teaching is recorded at submission, after the first
      // answer. That automatic timestamp cannot rewrite the first attempt.
      (time(a.taughtAt) && a.taughtAt < at) ||
      (Array.isArray(a.exposures) && a.exposures.some(e => time(e.at) && e.at < at && e.kind !== 'answer'));
  }
  function fact(a, t, module, followup = false) {
    const at = followup ? checkTime(a, module) : a.answeredAt;
    if (!submitted(a, at)) return null;
    if (followup && (!time(a.answeredAt) || at < a.answeredAt || !time(a.completedAt))) return null;
    const i = followup ? checkIndex(a, module) : a.questionIndex;
    if (module === 'video' && a.questionId && question(t, i)?.id && a.questionId !== question(t, i).id) return null;
    const value = correct(a, t, i, followup ? 'checkCorrect' : 'correct', followup ? (module === 'biology' ? 'retrySelected' : 'checkSelected') : 'selected');
    if (value === null) return null;
    return { at, index: i, skill: skill(t, i), correct: value };
  }
  function sessions(state, current) {
    const all = Array.isArray(state?.sessions) ? state.sessions : [];
    // Copies with conflicting immutable outcomes are not a reliable history.
    const grouped = new Map();
    for (const a of all) {
      if (!attributable(a) || a.id === current.id || !a.id) continue;
      const old = grouped.get(a.id);
      if (!old) grouped.set(a.id, a);
      else if (['concept', 'videoId', 'questionIndex', 'answeredAt', 'correct', 'checkIndex', 'retryIndex', 'checkCorrect', 'completedAt'].some(k => old[k] !== a[k])) grouped.set(a.id, { ...old, encouragementConflict: true });
      else grouped.set(a.id, { ...old,
        helpedAt: Math.max(time(old.helpedAt) ? old.helpedAt : 0, time(a.helpedAt) ? a.helpedAt : 0),
        taughtAt: Math.max(time(old.taughtAt) ? old.taughtAt : 0, time(a.taughtAt) ? a.taughtAt : 0),
        exposures: [...(Array.isArray(old.exposures) ? old.exposures : []), ...(Array.isArray(a.exposures) ? a.exposures : [])]
      });
    }
    return [...grouped.values()].filter(Boolean);
  }
  function history(state, a, t, module, first) {
    let repeated = a.repeatedQuestion === true, missed = false, latest = 0, uncertain = false;
    const known = !!question(t, first.index) && !!first.skill;
    for (const old of sessions(state, a)) {
      if (old.encouragementConflict) { uncertain = true; continue; }
      if ((module === 'video' ? old.videoId !== a.videoId : old.concept !== a.concept)) continue;
      if (!time(old.startedAt) || old.startedAt >= first.at) continue;
      const facts = [fact(old, t, module), module === 'video' ? null : fact(old, t, module, true)].filter(Boolean);
      for (const f of facts) {
        if (f.at >= first.at) continue;
        if (!question(t, f.index)) uncertain = true;
        if (index(first.index) && f.index === first.index) repeated = true;
        if (known && f.skill === first.skill && !f.correct && f.at < a.startedAt) missed = true;
        // Conservatively use all exposure within the same topic: a historical
        // explanation may have covered more than the checked facet.
        latest = Math.max(latest, f.at);
      }
      for (const at of [old.helpedAt, old.taughtAt, ...(Array.isArray(old.exposures) ? old.exposures.map(e => e?.at) : [])]) {
        if (time(at) && at >= old.startedAt && at < first.at) latest = Math.max(latest, at);
      }
      if (time(old.answeredAt) && old.answeredAt < first.at && !facts.length) uncertain = true;
    }
    const external = state?.cards?.[a.concept || a.videoId]?.lastExternalExposure;
    if (time(external) && external < first.at) latest = Math.max(latest, external);
    const independent = a.assisted === false && !supportBefore(a, first.at) &&
      (module !== 'video' || a.independent === true);
    return {
      repeated,
      recovery: known && missed && !uncertain && !repeated && independent &&
        a.initialProbe !== true && a.delayedProbe === true && latest > 0 &&
        a.startedAt - latest >= DAY && first.at - latest >= DAY
    };
  }
  function named(prefix, name, suffix = '.') { return name ? `${prefix}: ${name}${suffix}` : `${prefix}${suffix}`; }
  function ordinary({ module, state, session: a, bank }, en) {
    const t = topic(bank, a, module), first = fact(a, t, module), check = fact(a, t, module, true);
    if (!first && !check) return '';
    const firstLabel = first ? label(t, first.index, module, en) : '';
    const checkLabel = check ? label(t, check.index, module, en) : '';
    if (check?.correct === false) {
      if (first?.correct !== true) return '';
      return en ? 'Your first answer was correct. The follow-up still needs practice.' : 'Esimene vastus oli õige. Kontrollülesanne vajab veel harjutamist.';
    }
    if (first?.correct === true) {
      const h = history(state, a, t, module, first);
      if (h.recovery) {
        return en
          ? named('An earlier answer on this skill was wrong; this time a different task was correct', firstLabel)
          : named('Varem oli selle oskuse vastus vale; seekord vastasid teistsugusele ülesandele õigesti', firstLabel);
      }
      if (h.repeated) return en
        ? named(supportBefore(a, first.at) ? 'With help, you answered this repeated question correctly' : 'You answered this repeated question correctly', firstLabel)
        : named(supportBefore(a, first.at) ? 'Abi järel vastasid tuttava küsimuse korduses õigesti' : 'Vastasid tuttava küsimuse korduses õigesti', firstLabel);
      if (supportBefore(a, first.at)) return en
        ? named('With help, your first answer was correct', firstLabel)
        : named('Abi järel oli esimene vastus õige', firstLabel);
      return en ? named('Your first answer was correct', firstLabel) : named('Esimene vastus oli õige', firstLabel);
    }
    if (check?.correct === true) {
      const repeated = index(check.index) && first?.index === check.index || history(state, { ...a, repeatedQuestion: a.checkRepeatedQuestion === true }, t, module, check).repeated;
      return en
        ? named(repeated ? 'After the explanation, your repeated check answer was correct' : 'After the explanation, your check answer was correct', checkLabel)
        : named(repeated ? 'Pärast selgitust vastasid tuttavale kontrollküsimusele õigesti' : 'Pärast selgitust vastasid kontrollküsimusele õigesti', checkLabel);
    }
    return '';
  }
  function video({ state, session: a, bank }, en) {
    const t = topic(bank, a, 'video'), first = fact(a, t, 'video');
    if (!first?.correct || !time(a.completedAt) || a.completedAt !== a.answeredAt) return '';
    const h = history(state, a, t, 'video', first);
    // A library subskill can contain several facets. Only question-level skill
    // metadata could establish matched recovery; a shared video is insufficient.
    if (supportBefore(a, first.at)) return en
      ? (h.repeated ? 'After the help, your repeated application answer was correct.' : 'After the help, your application answer was correct.')
      : (h.repeated ? 'Abi järel oli tuttava rakendusülesande korduses vastus õige.' : 'Abi järel oli rakendusülesande vastus õige.');
    if (h.repeated) return en ? 'You answered this repeated application question correctly.' : 'Vastasid tuttava rakendusülesande korduses õigesti.';
    if (h.recovery) return en ? 'An earlier answer on this skill was wrong; this time a different application was correct.' : 'Varem oli selle oskuse vastus vale; seekord oli teistsuguse rakendusülesande vastus õige.';
    return en ? 'Your application answer was correct.' : 'Rakendusülesande vastus oli õige.';
  }
  function ielts({ state, session: a }, en) {
    if (a.status !== 'submitted' || !submitted(a, a.completedAt)) return '';
    if (a.kind === 'writing' || a.kind === 'speaking') {
      const hasWork = a.wordCount > 0 || a.recorded === true || Object.values(a.texts || {}).some(v => typeof v === 'string' && v.trim());
      if (!hasWork) return '';
      return en ? (a.kind === 'writing' ? 'Your Writing response is submitted. Feedback can help you choose one thing to revise.' : 'Your Speaking response is submitted. Feedback can help you choose one thing to practise.')
        : (a.kind === 'writing' ? 'Sinu Writing-vastus on esitatud. Tagasiside aitab valida ühe koha, mida parandada.' : 'Sinu Speaking-vastus on esitatud. Tagasiside aitab valida ühe koha, mida harjutada.');
    }
    if (!['reading', 'listening'].includes(a.kind) || !Array.isArray(a.results) || !a.results.length) return '';
    const results = a.results;
    if (results.some(r => !r?.id || typeof r.correct !== 'boolean') || new Set(results.map(r => r.id)).size !== results.length) return '';
    const prior = new Set(sessions(state, a).filter(s => submitted(s, s.completedAt) && s.completedAt < a.startedAt).flatMap(s => (s.results || []).map(r => r.id)));
    const repeated = results.filter(r => r.repeated === true || prior.has(r.id));
    const right = results.filter(r => r.correct).length;
    if (!right) return '';
    const kind = a.kind === 'reading' ? 'Reading' : 'Listening';
    if (repeated.length === results.length) return en
      ? `${kind}: ${right}/${results.length} correct on repeated questions.`
      : `${kind}: tuttavate küsimuste korduses oli õigeid vastuseid ${right}/${results.length}.`;
    if (repeated.length) return en
      ? `${kind}: ${right}/${results.length} correct; ${repeated.length} ${repeated.length === 1 ? 'question was a repeat' : 'questions were repeats'}.`
      : `${kind}: õigeid vastuseid ${right}/${results.length}; ${repeated.length} küsimust olid kordused.`;
    return en ? `${kind}: ${right}/${results.length} answers were correct.` : `${kind}: õigeid vastuseid oli ${right}/${results.length}.`;
  }
  function message(input = {}) {
    if (!input || !MODULES.has(input.module) || !attributable(input.session)) return '';
    const en = input.lang === 'en';
    if (input.module === 'ielts') return ielts(input, en);
    if (input.module === 'video') return video(input, en);
    return ordinary(input, en);
  }
  const api = { message };
  root.EncouragementModel = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
