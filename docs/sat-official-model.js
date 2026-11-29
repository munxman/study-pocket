(function(root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./sat-result-model.js') : root.SatResultModel);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SatOfficial = api;
})(typeof window !== 'undefined' ? window : globalThis, Result => {
  'use strict';

  const PREF_KEY = 'opitasku-medical-guidance-v1';
  const DAY = 86400000;
  const SOURCE = 'self_reported_bluebook_review';
  const SCREENSHOT_SOURCE = 'unverified_sat_screenshot';
  const TOPICS = Object.freeze([
    {id: 'sat-linear-equation', label: 'Lineaarvõrrandid', section: 'maths', videoId: 'sat-linear-equation'},
    {id: 'sat-linear-model', label: 'Lineaarsed seosed ja mudelid', section: 'maths', videoId: 'sat-linear-model'},
    {id: 'sat-area-volume', label: 'Pindala ja ruumala', section: 'maths', videoId: 'sat-area-volume'},
    {id: 'sat-mean-median', label: 'Keskmine ja mediaan', section: 'maths', videoId: 'sat-mean-median'},
    {id: 'sat-inferences', label: 'Järeldused tekstist', section: 'english', videoId: 'sat-inferences'},
    {id: 'sat-quantitative-evidence', label: 'Arvandmed ja tõendus tekstis', section: 'english', videoId: 'sat-quantitative-evidence'},
    {id: 'sat-transitions', label: 'Lausete ja lõikude seosed', section: 'english', videoId: 'sat-transitions'},
    {id: 'sat-sentence-boundaries', label: 'Lausete piirid ja kirjavahemärgid', section: 'english', videoId: 'sat-sentence-boundaries'},
    {id: 'sat-advanced-math', label: 'Advanced Math · edasijõudnud algebra', section: 'maths', videoId: null},
    {id: 'sat-craft-structure', label: 'Craft and Structure · sõnad ja teksti ülesehitus', section: 'english', videoId: null},
    {id: 'sat-other-maths', label: 'Muu SAT-i matemaatika', section: 'maths', videoId: null},
    {id: 'sat-other-english', label: 'Muu SAT-i Reading & Writing', section: 'english', videoId: null}
  ].map(topic => Object.freeze(topic)));
  const byId = new Map(TOPICS.map(topic => [topic.id, topic]));
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const time = value => Number.isSafeInteger(value) && value > 0;
  const dated = (value, now) => time(value) && time(now) && value <= now;
  const topicSelection = ids => Array.isArray(ids) && ids.length >= 1 && ids.length <= 2 &&
    new Set(ids).size === ids.length && ids.every(id => typeof id === 'string' && byId.has(id));
  const base = prefs => object(prefs) ? prefs : {};

  // These are browser-local preferences explicitly supplied by the learner.
  // They are never verified test outcomes, canonical answers or completion credit.
  function getReview(prefs, now = Date.now()) {
    const review = object(prefs) && prefs.satReview;
    if (object(review) && review.version === 2 && review.source === SCREENSHOT_SOURCE && dated(review.reviewedAt, now)) {
      const domains = Result?.validateEvidence(review.domains);
      const suggested = domains && Result.recommend(domains);
      if (!suggested || suggested.status !== 'ready' || !topicSelection(suggested.topicIds)) return null;
      return {version: 2, reviewedAt: review.reviewedAt, source: SCREENSHOT_SOURCE,
        domains, topicIds: [...suggested.topicIds]};
    }
    if (!object(review) || review.version !== 1 || review.source !== SOURCE ||
        !dated(review.reviewedAt, now) || !topicSelection(review.topicIds)) return null;
    return {version: 1, reviewedAt: review.reviewedAt, topicIds: [...review.topicIds], source: SOURCE};
  }

  function markTestDone(prefs, now = Date.now()) {
    if (!time(now)) throw Error('Vali kehtiv salvestamise aeg.');
    const old = base(prefs), official = object(old.official) ? old.official : {};
    const sat = object(official.sat) ? {...official.sat} : {};
    delete sat.until;
    const next = {...old, satDoneAt: now, official: {...official, sat: {...sat, doneAt: now}}};
    delete next.satUntil;
    return next;
  }

  function saveReview(prefs, topicIds, now = Date.now()) {
    if (!topicSelection(topicIds)) throw Error('Vali üks või kaks SAT-i teemat.');
    const next = markTestDone(prefs, now);
    return {...next, satReview: {version: 1, reviewedAt: now, topicIds: [...topicIds], source: SOURCE}};
  }

  function saveScreenshotReview(prefs, evidence, now = Date.now()) {
    if (!time(now)) throw Error('Vali kehtiv salvestamise aeg.');
    const domains = Result?.validateEvidence(evidence);
    const suggested = domains && Result.recommend(domains);
    if (!suggested || suggested.status !== 'ready' || !topicSelection(suggested.topicIds)) throw Error('Pildilt ei saanud piisavalt selget teemade ülevaadet.');
    // An uploaded report guides a probe. It is not a verified official score,
    // a test-completion event, an exact diagnosed gap or a learning record.
    const old = base(prefs), official = object(old.official) ? {...old.official} : {};
    if (object(official.sat)) {official.sat = {...official.sat}; delete official.sat.until;}
    const next = {...old, official, satReview: {version: 2, reviewedAt: now, source: SCREENSHOT_SOURCE, domains}};
    delete next.satUntil;
    return next;
  }

  function clearReview(prefs) {
    const next = {...base(prefs)};
    delete next.satReview;
    return next;
  }

  function snooze(prefs, now = Date.now()) {
    if (!time(now) || !time(now + 7 * DAY)) throw Error('Vali kehtiv salvestamise aeg.');
    const old = base(prefs), official = object(old.official) ? old.official : {};
    const sat = object(official.sat) ? official.sat : {};
    return {...old, satUntil: now + 7 * DAY, officialUntil: now + DAY,
      official: {...official, sat: {...sat, until: now + 7 * DAY}}};
  }

  function stage(prefs, now = Date.now()) {
    if (getReview(prefs, now)) return 'targets';
    const old = base(prefs);
    return dated(old.satDoneAt, now) ||
      object(old.official) && object(old.official.sat) && dated(old.official.sat.doneAt, now) ? 'review' : 'test';
  }

  function preferredVideoIds(prefs, now = Date.now()) {
    const review = getReview(prefs, now);
    return review ? review.topicIds.map(id => byId.get(id).videoId).filter(Boolean) : [];
  }

  return {PREF_KEY, TOPICS, getReview, saveReview, saveScreenshotReview, markTestDone, clearReview, snooze, stage, preferredVideoIds};
});
