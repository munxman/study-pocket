/* In-app reminders only. No grades, study writes, notifications or registration. */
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
  function shortDate(date) {
    const [, month, day] = date.split('-').map(Number);
    return day + '. ' + months[month - 1];
  }
  // Only entries with an explicit home label can become a calendar hint.
  // The detailed calendar also covers administrative and conditional dates.
  function notices(dates, today, now) {
    return dates.filter(d => d?.homeLabel && d.status === 'confirmed' &&
      serial(d.date) >= serial(today) && (!d.closesAt || now == null || now < Date.parse(d.closesAt)))
      .sort((a,b) => (a.startsOn || a.date).localeCompare(b.startsOn || b.date));
  }
  function summaryText(today, rows, hidden) {
    if (hidden) return '';
    const row = rows.find(d => d.status === 'confirmed');
    if (!row || serial(row.startsOn || row.date) - serial(today) > 42) return '';
    if (row.homeNote && today >= row.remindFrom) return row.homeNote;
    if (row.prepareBy && today <= row.prepareBy) {
      const prep = shortDate(row.prepareBy) + ' · ' + (row.prepareLabel || row.homeLabel) + ' (soovitus)';
      return row.startsOn ? prep + ' · ' + row.label.replace(/ \d{4}$/, '') + ' · ' + row.homeLabel : prep;
    }
    const date = row.closesAt ? shortDate(row.date) + ' kl ' + row.closesAt.slice(11,16).replace(':','.') :
      row.startsOn ? row.label.replace(/ \d{4}$/, '') : shortDate(row.date);
    const label = row.homeLabel || row.title;
    return date + ' · ' + label + (row.remindFrom ? ' (kui kandideerisid)' : row.kind === 'option' ? ' (valikuline)' : '');
  }
  // A school countdown already has its own place on the study card. Keep
  // adjacent application actions visible even with the calendar collapsed.
  function summaryLines(today, rows, hidden) {
    if (hidden) return [];
    const due = d => serial(d.date);
    const start = d => serial(d.prepareBy || d.startsOn || d.date);
    const actions = rows.filter(d => d.application && d.status === 'confirmed' &&
      due(d) >= serial(today) && (!d.remindFrom || today >= d.remindFrom) &&
      (!d.after || !rows.some(other => other.id === d.after)));
    const near = actions.filter(d => d.remindFrom || start(d) - serial(today) <= 14)
      .sort((a,b) => due(a) - due(b));
    if (near.length) return near.map(d => summaryText(today, [d], false)).filter(Boolean);
    const available = rows.filter(d => !d.remindFrom || today >= d.remindFrom);
    return [summaryText(today, available, false)].filter(Boolean);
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
    for (const d of items) d.short = shortDate(d.date);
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
    let previousDay, previousNoticeCount;
    function refresh() {
      try {
        const now = Date.now(), today = plan.day(now);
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
        // Keep a single folded calendar. A date shown here never promotes a
        // registration option to an exam countdown in the study card.
        const options = notices(dates, today, now);
        const rows = [...items, ...options.slice(0, 4)].sort((a,b) => (a.startsOn || a.date).localeCompare(b.startsOn || b.date));
        const summary = byId('exam-summary');
        if (summary) {
          const lines = summaryLines(today, rows, hidden);
          summary.replaceChildren();
          summary.textContent = !lines.length ? 'Eksamikuupäevad' : lines.length > 1 ? 'Lähenevad tähtajad' :
            rows[0]?.homeNote ? 'Vastuvõtuteated' : 'Järgmine oluline kuupäev';
          for (const text of lines) {
            const sub = doc.createElement('span');
            sub.className = 'exam-summary-next';
            sub.textContent = text;
            summary.append(sub);
          }
        }
        for (const d of rows) {
          const row = doc.createElement('li');
          if (d.homeLabel) {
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
        previousNoticeCount = options.length;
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
      if (doc.hidden) return;
      const now = Date.now(), today = plan.day(now);
      if (today !== previousDay || notices(dates, today, now).length !== previousNoticeCount) refresh();
    }, 60000);
    refresh();
    return {refresh};
  }
  return {calendar, notices, summaryText, summaryLines, install};
});
