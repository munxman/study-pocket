'use strict';
// Optional presentation only. Nothing here reads or writes canonical study records.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    const api = factory({
      storage: () => root.localStorage,
      model: () => root.EncouragementModel,
      familyPhotos: () => root.FamilyPhotos,
      paired: () => {
        const status = root.PocketSync?.diagnostics?.();
        return status?.connected === true && !!status.lastAcknowledged && !status.error &&
          !root.BackupStore?.corrupt?.() && !new URL(root.document.URL).searchParams.has('demo');
      },
      document: root.document,
      now: () => Date.now(),
      random: () => Math.random()
    });
    root.StudyEncouragement = api;
    api.install();
  }
})(typeof window === 'object' ? window : globalThis, function createEncouragement(options = {}) {
  const KEY = 'opitasku-encouragement-local-v1';
  // Family notes are separate from feedback on this particular answer.
  // Only a date and a position in this short list stay in local preferences.
  const wins = [
    'Ületasid IELTS-is oma eesmärgi. Olen su üle uhke! ❤️ Isa',
    'Matemaatika proovieksam läks sul varasemast paremini. Rõõmustan koos sinuga! ❤️ Isa',
    'Mul on siiani nii hea meel, et sul IELTS nii hästi läks. Kalli! ❤️ Isa',
    'Mul on siiani meeles su rõõm matemaatika proovieksami tulemuse üle. Kalli! ❤️ Isa'
  ];
  const now = options.now || (() => Date.now());
  const random = options.random || (() => Math.random());
  const document = options.document;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Tallinn', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const seen = new Set();
  let pending = null, installed = false, preferenceOverride = null, storageError = false;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  function dayOf(time) {
    const parts = Object.fromEntries(formatter.formatToParts(time).map(p => [p.type, p.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  function shiftDay(day, amount) {
    const date = new Date(day + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() + amount);
    return date.toISOString().slice(0, 10);
  }
  function validDay(day) {
    return day === null || (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Number.isFinite(Date.parse(day + 'T12:00:00Z')) && new Date(day + 'T12:00:00Z').toISOString().slice(0, 10) === day);
  }
  const defaults = () => ({version: 1, enabled: true, decidedDay: null, shownDay: null, consecutive: 0, pauseUntil: null});
  function storage() { return typeof options.storage === 'function' ? options.storage() : options.storage; }
  function read() {
    try {
      const raw = storage().getItem(KEY);
      if (raw === null) return defaults();
      const value = JSON.parse(raw);
      if (!value || value.version !== 1 || typeof value.enabled !== 'boolean' ||
          !validDay(value.decidedDay) || !validDay(value.shownDay) || !validDay(value.pauseUntil) || !validDay(value.photoDay ?? null) ||
          !Number.isInteger(value.consecutive) || value.consecutive < 0 || value.consecutive > 3 ||
          (value.shownDay && (!value.decidedDay || value.shownDay > value.decidedDay))) return null;
      if (value.winDay != null || value.winCount != null) {
        if (!value.winDay || !validDay(value.winDay) || !value.shownDay || value.winDay > value.shownDay ||
            !Number.isInteger(value.winCount) || value.winCount < 1 || value.winCount > wins.length) return null;
      }
      return value;
    } catch { return null; }
  }
  function write(value) {
    try { storage().setItem(KEY, JSON.stringify(value)); storageError = false; return true; }
    catch { storageError = true; return false; }
  }
  function enabled() { return preferenceOverride ?? read()?.enabled ?? false; }
  function safeResult(args) {
    const session = args?.session;
    if (!session || !['biology', 'maths', 'physics', 'chemistry', 'ielts', 'video'].includes(args.module)) return false;
    if (String(session.id || '').startsWith('trial-') || String(session.kind || '').includes('trial') || session.paperId || session.paper ||
        (session.participant != null && !['hendrik', 'learner'].includes(session.participant))) return false;
    if (session.stage !== undefined && session.stage !== 'done') return false;
    return typeof session.completedAt === 'number' && Number.isFinite(session.completedAt) && session.completedAt > 0;
  }
  function scoredOutcome(args) {
    const a = args.session;
    if (['biology', 'maths', 'physics', 'chemistry'].includes(args.module)) return typeof a.checkCorrect === 'boolean' ? a.checkCorrect : null;
    if (args.module === 'video') return typeof a.correct === 'boolean' ? a.correct : null;
    if (args.module === 'ielts' && ['reading', 'listening'].includes(a.kind) && Array.isArray(a.results) && a.results.length) {
      // A whole mixed set is not one wrong answer. Never give it a negative
      // photo reaction; ordinary unconditional family greetings still apply.
      if (a.results.every(r => r.blank === false && r.correct === true)) return true;
    }
    return null;
  }
  function photoFor(args, roll, saved, day) {
    // Personal humour, not learning feedback. One existing daily roll only;
    // more attempts never create more opportunities to display a photograph.
    if (roll >= 0.1 || saved.photoDay && day < shiftDay(saved.photoDay, 7)) return null;
    const outcome = scoredOutcome(args);
    if (outcome === null) return null;
    try {
      const photos = typeof options.familyPhotos === 'function' ? options.familyPhotos() : options.familyPhotos;
      if (!photos?.enabled()) return null;
      // The winter joke can follow either outcome; it is never a consequence
      // for a mistake or a warning about losing an admission opportunity.
      const candidates = (outcome ? ['surprise', 'italy1', 'italy2', 'winter'] : ['wrong', 'surprise', 'winter'])
        .filter(id => /^blob:/.test(photos.url(id) || ''));
      const slot = candidates[Math.min(candidates.length - 1, Math.floor(roll * 10 * candidates.length))];
      const url = photos.url(slot);
      return typeof url === 'string' && /^blob:/.test(url) ? {url, slot} : null;
    } catch { return null; }
  }
  function paired() {
    try { return options.paired?.() === true; }
    catch { return false; }
  }
  function decide(time, args) {
    const saved = read();
    if (!saved) { storageError = true; return false; }
    const day = dayOf(time);
    // Clock rollback, reload and another completion on the same date never reroll.
    if (saved.decidedDay && day <= saved.decidedDay) return false;
    const next = {...saved, decidedDay: day};
    let show = false, photo = null, note = '';
    if ((preferenceOverride ?? saved.enabled) && (!saved.pauseUntil || day > saved.pauseUntil)) {
      // Reuse the original one-time winter slot, including its seen marker.
      if (day >= '2026-12-17' && day <= '2026-12-31' && !saved.winterGreeting && paired()) {
        note = 'Rõõmustan koos sinuga matemaatika proovieksami üle! ❤️ Isa';
        next.winterGreeting = true;
        if (day >= '2026-12-22') {
          note = 'Matemaatika proovieksam läks paremini ja IELTS-is ületasid oma eesmärgi. Olen su üle uhke! ❤️ Isa';
          next.winDay = day;
          next.winCount = 1;
        }
      }
      if (note) show = true;
      else {
        const roll = random();
        show = Number.isFinite(roll) && roll >= 0 && roll < 0.5;
        if (show && roll >= 0.40) note = 'Üks väike samm korraga, Milano poole. 🇮🇹';
        else if (show && roll >= 0.1 && day >= '2026-12-22' && day <= '2027-03-31' &&
                 (saved.winCount ?? 0) < wins.length &&
                 (!saved.winDay || day >= shiftDay(saved.winDay, 14)) && paired()) {
          // Use an ordinary hug's roll. Keep the slots for photographs, Milan
          // and quiet days intact, with no second chance on extra practice.
          note = wins[saved.winCount ?? 0];
          next.winDay = day;
          next.winCount = (saved.winCount ?? 0) + 1;
        } else if (show) photo = photoFor(args, roll, saved, day);
      }
    }
    if (show) {
      next.consecutive = saved.shownDay === shiftDay(day, -1) ? saved.consecutive + 1 : 1;
      next.shownDay = day;
      next.pauseUntil = next.consecutive >= 3 ? shiftDay(day, 2) : null;
      if (photo) next.photoDay = day;
    }
    // Persist before displaying. A storage failure must not create repeated hugs.
    return write(next) && show ? {photo, note} : null;
  }
  function completed(key) {
    pending = null;
    if (typeof key !== 'string' || !key || seen.has(key)) return;
    seen.add(key);
    pending = {key, at: now()};
  }
  function preferences() {
    const on = enabled();
    return '<details class="study-encouragement-settings" lang="et"><summary>Julgustus</summary>' +
      '<p>Isa tervitused ilmuvad vahel pärast lõpetatud õppesammu, sõltumata tulemusest. Valik jääb sellesse brauserisse.</p>' +
      '<button type="button" role="switch" aria-checked="' + on + '" data-encouragement-action="toggle">' +
      'Isa tervitused: <span data-encouragement-setting-label>' + (on ? 'sees' : 'väljas') + '</span></button>' +
      '<p class="study-encouragement-setting-status" role="status" data-encouragement-setting-status>' +
      (storageError ? 'Valikut ei saanud salvestada. Õppimist saad jätkata.' : '') + '</p></details>';
  }
  function render(args = {}) {
    const signal = pending;
    pending = null; // Never carry an unused signal into another result or later day.
    if (!safeResult(args)) return '';
    let message = '';
    try {
      const model = typeof options.model === 'function' ? options.model() : options.model;
      message = model?.message(args) || '';
    } catch { /* Optional encouragement must never prevent a result from rendering. */ }
    const time = now();
    const fresh = signal && signal.key === args.key && time >= signal.at && time - signal.at <= 10000 && dayOf(time) === dayOf(signal.at);
    const hug = fresh && decide(time, args);
    return '<aside class="study-encouragement" aria-label="Julgustus">' +
      (message ? '<p class="study-encouragement-feedback">' + esc(message) + '</p>' : '') +
      (hug ? '<section class="study-hug' + (hug.note ? ' study-hug-small' : '') + '" lang="et" data-encouragement-hug>' +
        (hug.note ? '<p class="study-hug-message">' + esc(hug.note) + '</p>' :
         hug.photo ? '<img class="family-photo-reaction" data-family-photo-reaction src="' + esc(hug.photo.url) + '" alt="' + (hug.photo.slot.startsWith('italy') ? 'Isalt saadetud Itaalia pilt' : 'Isalt saadetud naljapilt') + '">' +
          '<p class="study-hug-message">' + (hug.photo.slot.startsWith('italy') ? 'Üks samm korraga. 🇮🇹' : hug.photo.slot === 'winter' ? 'Väike talvetervitus isalt. Üks samm korraga. ❄️' : 'Väike nali isalt. Olen sinu poolt.') + '</p>' +
          '<p class="study-hug-note">Isa palus sul seda aeg-ajalt näha.</p>' :
          '<div class="study-hug-emoji" aria-hidden="true">🤗😘❤️</div>' +
          '<p class="study-hug-message">Isalt suur kalli ja musi. Olen sinu poolt.</p>' +
          '<p class="study-hug-note">Isa palus sul seda aeg-ajalt näha.</p>') +
        '<button type="button" data-encouragement-action="dismiss">Peida see tervitus</button></section>' : '') +
      preferences() + '</aside>';
  }
  function refreshSettings() {
    if (!document?.querySelectorAll) return;
    const on = enabled();
    for (const button of document.querySelectorAll('[data-encouragement-action="toggle"]')) button.setAttribute('aria-checked', String(on));
    for (const label of document.querySelectorAll('[data-encouragement-setting-label]')) label.textContent = on ? 'sees' : 'väljas';
    for (const status of document.querySelectorAll('[data-encouragement-setting-status]')) status.textContent = storageError ? 'Valikut ei saanud salvestada. Õppimist saad jätkata.' : '';
    if (!on) for (const card of document.querySelectorAll('[data-encouragement-hug]')) card.hidden = true;
  }
  function setEnabled(on) {
    pending = null;
    const saved = read();
    if (saved && write({...saved, enabled: !!on})) preferenceOverride = null;
    else { storageError = true; preferenceOverride = false; }
    refreshSettings();
  }
  function onClick(event) {
    const button = event.target?.closest?.('[data-encouragement-action]');
    if (!button) return;
    const action = button.getAttribute('data-encouragement-action');
    if (action === 'toggle') setEnabled(!enabled());
    else if (action === 'dismiss') {
      pending = null;
      const card = button.closest('[data-encouragement-hug]');
      if (card) card.hidden = true;
    }
  }
  function mountPreferences() {
    if (!document?.querySelectorAll) return;
    for (const mount of document.querySelectorAll('[data-encouragement-preferences]')) mount.innerHTML = preferences();
  }
  function install() {
    if (installed || !document?.addEventListener) return;
    installed = true;
    document.addEventListener('click', onClick);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPreferences, {once: true});
    else mountPreferences();
  }
  return {completed, render, preferences, install};
});
