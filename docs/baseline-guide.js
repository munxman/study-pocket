// Invitations only. A link, local dismissal or screenshot never creates a score.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BaselineGuide = api;
})(typeof window === 'object' ? window : null, () => {
  'use strict';
  const subjects = ['sat', 'chemistry', 'physics'];
  const active = day => day >= '2027-01-04' && day <= '2027-01-31';
  const dateOK = (t, now) => Number.isSafeInteger(t) && t > 0 && t <= now;
  const waiting = (t, now) => Number.isSafeInteger(t) && t > now;

  // Accept only whole sittings from the current log. A familiar or untimed
  // paper still needn't be presented again as if it were new.
  function records(log, now) {
    const found = {};
    for (const raw of log.list().items) {
      if (!dateOK(raw.at, now) || raw.scope === 'part') continue;
      const {exam, scope, results} = raw;
      if (exam === 'sat' && scope === 'full' && results.math && results.rw) found.sat ??= raw;
      if (exam === 'science' && (scope === 'subject' || scope === 'full')) {
        for (const id of ['chemistry','physics']) if (results[id]) found[id] ??= raw;
      }
    }
    return found;
  }
  function next(day, now, logged, prefs, local, satStage) {
    if (!active(day) || waiting(prefs.officialUntil, now) || waiting(local.until, now)) return null;
    // Rotate the starting point by Tallinn calendar week, then offer a
    // different outstanding paper. No prior week is a prerequisite.
    const n = Number(day.slice(-2));
    const first = n < 11 ? 0 : n < 18 ? 1 : n < 25 ? 2 : (n - 25) % 3;
    for (let i=0; i<3; i++) {
      const id = subjects[(first+i)%3];
      if (logged[id] || local[id] === true || waiting(prefs.deferred?.[id], now)) continue;
      const invitation = prefs.official?.[id];
      if (waiting(invitation?.until, now) || dateOK(invitation?.doneAt, now)) continue;
      if (id === 'sat' && (satStage !== 'test' || waiting(prefs.satUntil, now))) continue;
      // The old science button didn't distinguish the two subjects. Honour
      // explicit snoozes. A generic done click proves neither paper was sat.
      if (id !== 'sat' && waiting(prefs.official?.science?.until, now)) continue;
      return id;
    }
    return null;
  }
  function readChoices(storage, key) {
    const raw = storage.getItem(key);
    if (raw === null) return {};
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) ||
        !Object.entries(obj).every(([k,v]) => k === 'until' ? Number.isSafeInteger(v) && v > 0 :
          subjects.includes(k) && v === true)) throw Error('Invalid local choices');
    return obj;
  }
  function choose(storage, log, key, now) {
    log.guard();
    const data = readChoices(storage, log.guidanceKey);
    if (key === 'later') data.until = now + 7 * 86400000;
    else if (key === 'restore') delete data.until;
    else if (subjects.includes(key)) {
      if (data[key]) delete data[key];
      else data[key] = true;
    } else throw Error('Unknown subject');
    log.guard();
    const raw = JSON.stringify(data);
    storage.setItem(log.guidanceKey, raw);
    if (storage.getItem(log.guidanceKey) !== raw) throw Error('Storage unavailable');
  }
  function logged(root, now) {
    try { return records(root.PracticeLog.open(root.localStorage), now); }
    catch { return {}; }
  }
  return {subjects, active, records, next, readChoices, choose, logged};
});
