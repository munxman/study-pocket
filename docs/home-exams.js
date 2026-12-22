/* A home-only calendar. No grades, study writes, reminders or exam registration. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root?.document) {
    try { root.HomeExams = api.install(root); } catch { /* Optional, including on mixed cached builds. */ }
  }
})(typeof window === 'object' ? window : null, () => {
  'use strict';
  const DAY = 86400000;
  const HIDDEN = 'opitasku-calendar-hidden-v1';
  const IELTS = 'opitasku-calendar-ielts-v1';
  const months = ['jaanuar','veebruar','märts','aprill','mai','juuni','juuli','august','september','oktoober','november','detsember'];
  // Subtract calendar dates, never local-midnight timestamps across DST.
  function serial(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
    const time = Date.parse(day + 'T00:00:00Z');
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day ? time / DAY : NaN;
  }
  function calendar(today, dates, focus, confirmedDay, hidden) {
    const current = serial(today);
    const list = dates.filter(d => d?.kind === 'exam' && d.status === 'confirmed' &&
      d.sourceId === 'school' && ['estonian-exam','maths-exam'].includes(d.id));
    if (focus?.subject === 'ielts' && today >= focus.startsOn && focus.endsOn >= today) {
      list.push({id:'ielts', title:'IELTS', date:focus.endsOn,
        status:confirmedDay === focus.endsOn ? 'confirmed' : 'planning'});
    }
    const items = list.map(d => ({...d, left:serial(d.date) - current})).filter(d => d.left >= 0)
      .sort((a,b) => a.left - b.left);
    for (const d of items) {
      const [, month, day] = d.date.split('-').map(Number);
      d.short = day + '. ' + months[month - 1];
    }
    const next = items.find(d => d.status === 'confirmed');
    // Far-off exams live in the folded list. Never count down to a guess.
    if (hidden || !next || next.left > 42) return {items, line:''};
    const when = ['täna', 'homme', 'ülehomme'][next.left];
    const line = when ? next.title + ' ' + when + ' · Võta rahulikult.' :
      next.title + ' · ' + next.short + ' · ' + next.left + ' päeva';
    return {items, line, next};
  }
  function install(root) {
    const doc = root.document, byId = id => doc.getElementById(id);
    const panel = byId('home-exams'), target = byId('today-plan');
    const plan = root.MedicalPlan, dates = root.ExamPlanContent?.dates;
    if (!panel || !target || !plan?.day || !Array.isArray(dates)) return;
    const visible = byId('exam-visible'), confirm = byId('exam-confirm'), note = byId('exam-note');
    const original = note.textContent, list = byId('exam-dates'), focus = plan.ieltsFocus;
    const memory = new Map();
    function read(key) {
      if (memory.has(key)) return memory.get(key);
      try { return root.localStorage.getItem(key); } catch { return null; }
    }
    function change(key, value) {
      try {
        root.localStorage.setItem(key, value);
        memory.delete(key);
      } catch { memory.set(key, value); }
      refresh();
    }
    let previousDay;
    function refresh() {
      try {
        const today = plan.day(Date.now());
        const hidden = read(HIDDEN) === '1';
        const {items, line, next} = calendar(today, dates, focus, read(IELTS), hidden);
        const title = target.querySelector('h2');
        let hint = target.querySelector('.home-exam');
        if (line && title) {
          if (!hint) {
            hint = doc.createElement('span');
            hint.className = 'home-exam';
            title.after(hint);
          }
          hint.textContent = next.id === 'ielts' && title.textContent.includes('IELTS')
            ? (next.left > 2 ? 'Eksamini ' + next.left + ' päeva · ' + next.short : line.replace('IELTS', 'Eksam'))
            : line;
        } else hint?.remove();
        list.replaceChildren();
        // Optional registration windows belong in the folded list only.
        // Never feed them to the learner's confirmed-exam countdown.
        const options = dates.filter(d => d?.kind === 'option' && d.status === 'confirmed' &&
          d.homeLabel && serial(d.date) >= serial(today));
        const rows = [...items, ...options].sort((a,b) => a.date.localeCompare(b.date));
        for (const d of rows) {
          const row = doc.createElement('li');
          if (d.kind === 'option') {
            const link = doc.createElement('a');
            link.href = './exam-plan.html#date-' + encodeURIComponent(d.id);
            link.textContent = d.homeLabel + ' · ' + d.label;
            row.append(link);
          } else {
            const date = doc.createElement('time');
            date.dateTime = d.date;
            date.textContent = d.short + ' ' + d.date.slice(0, 4);
            row.append(d.title + (d.status === 'planning' ? ' (esialgne)' : ''), date);
          }
          list.append(row);
        }
        const test = items.find(d => d.id === 'ielts');
        byId('exam-confirm-row').hidden = !test;
        if (test) {
          confirm.checked = test.status === 'confirmed';
          byId('exam-confirm-label').textContent = 'Minu IELTS-i kuupäev on ' + test.short;
        }
        visible.checked = !hidden;
        note.textContent = memory.size ? 'Valik kehtib praegu ainult sellel lehel.' : original;
        panel.hidden = !rows.length;
        previousDay = today;
      } catch { /* Study links and the recommendation always work independently. */ }
    }
    visible.addEventListener('change', () => change(HIDDEN, visible.checked ? '0' : '1'));
    confirm.addEventListener('change', () => change(IELTS, confirm.checked ? focus.endsOn : ''));
    root.addEventListener('storage', e => {
      if (e.key === HIDDEN || e.key === IELTS || e.key === null) {
        if (e.key === null) memory.clear(); else memory.delete(e.key);
        refresh();
      }
    });
    root.addEventListener('pageshow', refresh);
    doc.addEventListener('visibilitychange', () => { if (!doc.hidden) refresh(); });
    // Refresh only the calendar on a long-open home page. Never redraw a task.
    root.setInterval(() => {
      if (!doc.hidden && plan.day(Date.now()) !== previousDay) refresh();
    }, 60000);
    refresh();
    return {refresh};
  }
  return {calendar, install};
});
