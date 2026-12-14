// roster.js: the Students table on the teacher Studio page, shared with the
// teacher demo. One line per student, sortable and filterable; click a line to
// open that student's detail.
//
//   Roster.mount(el, rows, { note, onOpen(id, bodyEl), onView(id), onReply(id) })
//     ->  { update(id, patch) }
// onView and onReply add the two buttons at the end of every line.
//
// A row: { id, name, lastDate, needsReview, reflection: 'done'|'due'|null,
//          jury (from Book.juryStatus), minutes, logs, cond, flags: n, body: html }
// Leave lastDate or logs undefined when they could not be loaded (shown blank).
// Rows are built once and moved or hidden after that, so an open student keeps
// half-typed goals and loaded lists through sorting and filtering.
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = d => { const p = String(d).slice(0, 10).split('-'); return MON[+p[1] - 1] + ' ' + (+p[2]); };

  const CSS = `
  .ros { container-type: inline-size; container-name: ros; font-size: 14px; }
  .ros .ros-bar { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: center; justify-content: space-between; margin: 0 0 0.7rem; }
  .ros .ros-filter { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  .ros .ros-f { border: 1px solid var(--line); background: none; border-radius: 4px; font: inherit; font-size: 12.5px; padding: 0.25rem 0.65rem; cursor: pointer; color: var(--muted); }
  .ros .ros-f:hover { color: var(--ink); }
  .ros .ros-f.on { color: var(--ink); border-color: var(--ink); }
  .ros .ros-f b { font-weight: 600; font-variant-numeric: tabular-nums; }
  .ros .ros-sort { font-size: 12.5px; color: var(--muted); display: flex; gap: 0.4rem; align-items: center; white-space: nowrap; }
  .ros .ros-show { display: none; }
  .ros .ros-sort select { width: auto; font: inherit; font-size: 12.5px; padding: 0.25rem 0.4rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); }
  .ros .ros-table { border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
  .ros .ros-heads, .ros .ros-line { display: grid; grid-template-columns: minmax(0, 1fr) 5.4rem 5.4rem 8.6rem 5.2rem 5rem 10rem; gap: 0 0.7rem; align-items: center; padding: 0.35rem 0.9rem; }
  .ros .ros-h { border: 0; background: none; font: inherit; font-size: 11.5px; font-weight: 600; color: var(--muted); text-align: left; padding: 0.3rem 0; cursor: pointer; white-space: nowrap; }
  .ros .ros-h:hover, .ros .ros-h.on { color: var(--ink); }
  .ros .ros-row { border-top: 1px solid var(--line); }
  .ros .ros-row.flagged { box-shadow: inset 3px 0 0 var(--warn); }
  .ros .ros-line { cursor: pointer; min-height: 42px; }
  .ros .ros-name { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.1rem 0.45rem; min-width: 0; border: 0; background: none; font: inherit; color: inherit; text-align: left; padding: 0.2rem 0; cursor: pointer; }
  .ros .ros-name::before { content: '▸'; color: var(--muted); font-size: 11px; transition: transform 0.15s; }
  .ros .ros-name[aria-expanded="true"]::before { transform: rotate(90deg); }
  .ros .ros-line:hover .ros-n { text-decoration: underline; text-underline-offset: 2px; }
  .ros .ros-n { font-weight: 600; }
  .ros button:focus-visible, .ros .ros-sort select:focus-visible { outline: 2px solid var(--teacher); outline-offset: 1px; border-radius: 4px; }
  .ros .ros-tag { font-size: 11px; padding: 0.05rem 0.45rem; border-radius: 9px; border: 1px solid var(--line); white-space: nowrap; }
  .ros .ros-tag.flag { color: var(--warn); border-color: var(--warn); font-weight: 600; }
  .ros .ros-tag.todo { background: var(--teacher-soft); }
  .ros .ros-c { font-size: 13px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .ros .ros-c.q { color: var(--muted); }
  .ros .ros-c.low { color: var(--warn); font-weight: 600; }
  .ros .ros-c small { display: block; font-size: 11.5px; color: var(--muted); }
  .ros .ros-cut { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ros .ros-c.c-jury { min-width: 0; }
  .ros .ros-act { display: flex; gap: 0.35rem; justify-content: flex-end; }
  .ros .ros-a { border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); font: inherit; font-size: 12px; padding: 0.2rem 0.5rem; cursor: pointer; white-space: nowrap; }
  .ros .ros-a:hover { border-color: var(--ink); }
  .ros .ros-l { display: none; }
  .ros .ros-body { border-top: 1px solid var(--line); padding: 1rem; }
  .ros .ros-none { padding: 0.9rem; color: var(--muted); margin: 0; border-top: 1px solid var(--line); }
  .ros .ros-note { font-size: 12.5px; color: var(--muted); margin: 0.6rem 0 0; }
  .ros [hidden] { display: none !important; }
  /* Narrow: name on top, then labeled figures. Nothing shown for empty ones. */
  @container ros (max-width: 820px) {
    .ros .ros-heads { display: none; }
    .ros .ros-heads + .ros-row { border-top: 0; }
    .ros .ros-line { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.1fr) minmax(0, 0.85fr); gap: 0.05rem 0.5rem; align-items: start; padding: 0.5rem 0.8rem 0.6rem; }
    .ros .ros-name { grid-column: 1 / -1; font-size: 15px; justify-self: start; }
    .ros .c-last, .ros .c-min { grid-column: 1; }
    .ros .c-refl, .ros .c-cond { grid-column: 2; }
    .ros .ros-act { grid-column: 1 / -1; order: 2; justify-content: flex-start; margin-top: 0.4rem; }
    .ros .ros-a { min-height: 36px; padding: 0.2rem 0.8rem; font-size: 13px; }
    .ros .c-jury { grid-column: 3; }
    .ros .c-jury.perf { grid-column: 1 / -1; order: 1; }
    .ros .c-jury.perf .ros-cut, .ros .c-jury.perf small { display: inline; white-space: normal; font-size: inherit; }
    .ros .ros-c { font-size: 12.5px; }
    .ros .ros-c.none { display: none; }
    .ros .ros-l { display: inline; color: var(--muted); font-weight: 400; }
    .ros .ros-of { display: none; }
    .ros .ros-filter { display: none; }
    .ros .ros-bar { flex-wrap: nowrap; gap: 0.6rem; }
    .ros .ros-show { display: flex; }
    .ros .ros-sort { flex: 1 1 0; min-width: 0; max-width: 20rem; }
    .ros .ros-sort select { min-height: 38px; width: 100%; min-width: 0; }
  }
  `;

  // What a student still needs, for the filters. Only filters that match
  // someone are shown.
  const openJury = r => !!r.jury && ((r.jury.state === 'jurying' && r.jury.filled < r.jury.total) || (!!r.jury.makeup && r.jury.makeup.filled < r.jury.makeup.total));
  const next = j => (j.perfs || [])[0] || null;  // soonest recital or performance
  const FILTERS = [
    ['all', 'All', () => true],
    ['flag', 'Flagged', r => r.flags > 0],
    ['review', 'Log to review', r => !!r.needsReview],
    ['refl', 'Reflection due', r => r.reflection === 'due'],
    ['jury', 'Open jury slots', openJury],
    ['nojury', 'Jury not set', r => !!r.jury && r.jury.state === 'unset'],
    ['noperf', 'No performance set', r => !!r.jury && r.jury.state === 'exempt' && !r.jury.makeup && !next(r.jury)],
  ];
  // [key, heading, sort value (null sorts last either way), first direction, menu label]
  const COLS = [
    ['name', 'Student', r => r.name.toLowerCase(), 1, 'Name'],
    ['last', 'Last lesson', r => r.lastDate || null, 1, 'Longest since a lesson'],
    ['refl', 'Reflection', r => (r.reflection ? (r.reflection === 'due' ? 0 : 1) : null), 1, 'Reflection due'],
    ['jury', 'Preparing for', r => (r.jury && r.jury.state === 'jurying' && r.jury.total ? r.jury.filled / r.jury.total : null), 1, 'Most open jury slots'],
    ['min', 'This week', r => (r.logs ? r.minutes : null), -1, 'Most minutes this week'],
    ['cond', 'Condition', r => (r.cond == null ? null : r.cond), 1, 'Lowest voice condition'],
  ];
  // Kept while the page is open, so leaving and coming back changes nothing.
  const S = { filter: 'all', sort: 'flag', dir: 1, open: {} };

  function cell(key, label, html, cls, title) {
    return '<span class="ros-c c-' + key + ' ' + (cls || '') + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + (label ? '<span class="ros-l">' + label + ' </span>' : '') + html + '</span>';
  }
  const NONE = '<span aria-hidden="true">·</span>';

  const pieces = n => (n ? n + (n === 1 ? ' piece' : ' pieces') : 'no pieces yet');
  const perfLine = p => p.title + ', ' + fmt(p.date) + ': ' + pieces(p.pieces);

  function lineHtml(r, o) {
    const open = !!S.open[r.id], j = r.jury;
    let h = '<button type="button" class="ros-name" aria-expanded="' + open + '"><span class="ros-n">' + esc(r.name) + '</span>' +
      (r.flags ? '<span class="ros-tag flag">' + r.flags + (r.flags === 1 ? ' flag' : ' flags') + '</span>' : '') +
      (r.needsReview ? '<span class="ros-tag todo">Log to review</span>' : '') + '</button>';
    h += r.lastDate ? cell('last', 'Lesson', esc(fmt(r.lastDate))) : r.lastDate === undefined ? cell('last', 'Lesson', NONE, 'q none') : cell('last', 'Lesson', 'None', 'q');
    h += r.reflection ? cell('refl', 'Reflection', r.reflection === 'due' ? 'Due' : 'Done', r.reflection === 'due' ? '' : 'q') : cell('refl', 'Reflection', NONE, 'q none');
    let mk = j && j.makeup ? '<small> Make-up ' + (j.makeup.date ? esc(fmt(j.makeup.date)) : 'owed') + '</small>' : '';
    if (!j || j.state === 'none') h += cell('jury', 'Jury', mk || NONE, 'q' + (mk ? '' : ' none'));
    else if (j.state === 'jurying') h += cell('jury', '', 'Jury, ' + j.filled + ' of ' + j.total + mk, j.filled >= j.total ? 'q' : '',
      [j.filled + ' of ' + j.total + ' jury slots filled'].concat((j.perfs || []).map(perfLine)).join('\n'));
    else if (next(j)) h += cell('jury', 'Next', '<span class="ros-cut">' + esc(next(j).title) + '</span><small> ' + esc(fmt(next(j).date)) + ', ' + pieces(next(j).pieces) + '</small>' + mk, 'perf', j.perfs.map(perfLine).join('\n'));
    else if (j.state === 'exempt') h += cell('jury', '', mk ? 'No jury' + mk : 'Nothing set', 'q', 'Not jurying, and no recital or performance added');
    else h += cell('jury', '', 'Jury not set' + mk, 'q');
    h += r.logs ? cell('min', 'Week', r.minutes + ' min', '', r.logs + (r.logs === 1 ? ' log' : ' logs')) : r.logs === undefined ? cell('min', 'Week', NONE, 'q none') : cell('min', 'Week', 'No logs', 'q');
    h += r.cond != null ? cell('cond', 'Condition', r.cond.toFixed(1) + '<span class="ros-of"> of 5</span>', r.cond <= 2.5 ? 'low' : '') : cell('cond', 'Condition', NONE, 'q none');
    h += '<span class="ros-act">' +
      (o.onView ? '<button type="button" class="ros-a" data-a="onView" aria-label="View as ' + esc(r.name) + '">View as student</button>' : '') +
      (o.onReply ? '<button type="button" class="ros-a" data-a="onReply" aria-label="Reply to ' + esc(r.name) + ' in the inbox">Reply</button>' : '') + '</span>';
    return h;
  }

  function mount(el, rows, opts) {
    if (!document.getElementById('ros-css')) {
      const s = document.createElement('style'); s.id = 'ros-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    const o = opts || {};
    el.classList.add('ros');
    el.innerHTML = '<div class="ros-bar"><div class="ros-filter" role="group" aria-label="Show"></div>' +
      '<label class="ros-sort ros-show">Show <select data-s="filter"></select></label>' +
      '<label class="ros-sort">Sort <select data-s="sort"><option value="flag">Flagged first</option>' +
      COLS.map(c => '<option value="' + c[0] + '">' + c[4] + '</option>').join('') + '<option value="custom" hidden>Reversed</option></select></label></div>' +
      '<div class="ros-table"><div class="ros-heads">' + COLS.map(c =>
        '<button type="button" class="ros-h" data-k="' + c[0] + '">' + c[1] + '</button>').join('') + '<span></span></div><p class="ros-none" hidden>No students match.</p></div>' +
      (o.note ? '<p class="ros-note">' + esc(o.note) + '</p>' : '');
    const bar = el.querySelector('.ros-filter'), table = el.querySelector('.ros-table'), sel = el.querySelector('[data-s=sort]'), show = el.querySelector('[data-s=filter]'), none = el.querySelector('.ros-none');
    const nodes = {};
    rows.forEach(r => {
      const n = document.createElement('div');
      n.className = 'ros-row'; n.dataset.id = r.id;
      n.innerHTML = '<div class="ros-line"></div><div class="ros-body" hidden></div>';
      n.lastElementChild.innerHTML = r.body || '';
      nodes[r.id] = n;
      table.insertBefore(n, none);
      draw(r);
    });

    function draw(r) {
      const n = nodes[r.id], line = n.firstElementChild, had = line.contains(document.activeElement);
      n.classList.toggle('flagged', r.flags > 0);
      line.innerHTML = lineHtml(r, o);
      if (had) line.querySelector('.ros-name').focus({ preventScroll: true });
    }
    function drawBar() {
      const list = FILTERS.map(([k, l, f]) => [k, l, rows.filter(f).length]).filter(([k, , n]) => n || k === 'all' || k === S.filter);
      bar.innerHTML = list.map(([k, l, n]) => '<button type="button" class="ros-f' + (S.filter === k ? ' on' : '') + '" aria-pressed="' + (S.filter === k) + '" data-f="' + k + '">' + l + ' <b>' + n + '</b></button>').join('');
      show.innerHTML = list.map(([k, l, n]) => '<option value="' + k + '"' + (S.filter === k ? ' selected' : '') + '>' + l + ' (' + n + ')</option>').join('');
    }
    function arrange() {
      const c = COLS.find(x => x[0] === S.sort);
      const byName = (a, b) => a.name.localeCompare(b.name);
      const list = rows.slice().sort((a, b) => {
        if (!c) return (b.flags > 0) - (a.flags > 0) || byName(a, b);
        const x = c[2](a), y = c[2](b);
        if (x === null || y === null) return (x === null) - (y === null) || byName(a, b);
        return (x < y ? -1 : x > y ? 1 : 0) * S.dir || byName(a, b);
      });
      list.forEach(r => table.insertBefore(nodes[r.id], none));
      const f = FILTERS.find(x => x[0] === S.filter)[2];
      let n = 0;
      rows.forEach(r => { const on = f(r); nodes[r.id].hidden = !on; if (on) n++; });
      none.hidden = n > 0;
      el.querySelectorAll('.ros-h').forEach(h => {
        const on = h.dataset.k === S.sort, col = COLS.find(x => x[0] === h.dataset.k);
        h.classList.toggle('on', on);
        h.textContent = col[1] + (on ? (S.dir === 1 ? ' ▴' : ' ▾') : '');
        h.setAttribute('aria-label', 'Sort by ' + col[1] + (on ? ', sorted ' + (S.dir === 1 ? 'low to high' : 'high to low') : ''));
      });
      sel.value = c && S.dir !== c[3] ? 'custom' : S.sort;
    }
    function toggle(id, on, quiet) {
      const n = nodes[id], body = n.lastElementChild;
      S.open[id] = on;
      body.hidden = !on;
      n.querySelector('.ros-name').setAttribute('aria-expanded', on);
      if (on && o.onOpen) o.onOpen(id, body, quiet);
    }

    el.addEventListener('click', e => {
      const f = e.target.closest('.ros-f'), h = e.target.closest('.ros-h'), line = e.target.closest('.ros-line');
      if (f && bar.contains(f)) { S.filter = f.dataset.f; drawBar(); arrange(); bar.querySelector('.on').focus(); }
      else if (h) {
        const c = COLS.find(x => x[0] === h.dataset.k);
        S.dir = S.sort === c[0] ? -S.dir : c[3]; S.sort = c[0];
        arrange();
      } else if (e.target.closest('.ros-a')) {
        o[e.target.closest('.ros-a').dataset.a](line.parentNode.dataset.id);
      } else if (line) {
        const g = window.getSelection();
        if (e.detail && String(g) && line.contains(g.anchorNode)) return;  // selecting text, not opening
        const id = line.parentNode.dataset.id;
        toggle(id, !S.open[id]);
      }
    });
    show.addEventListener('change', () => { S.filter = show.value; drawBar(); arrange(); });
    sel.addEventListener('change', () => {
      const c = COLS.find(x => x[0] === sel.value);
      S.sort = sel.value; S.dir = c ? c[3] : 1;
      arrange();
    });

    drawBar(); arrange();
    rows.forEach(r => { if (S.open[r.id]) toggle(r.id, true, true); });
    return {
      // New figures for one student. The line stays where it is until the next
      // sort or filter, so nothing moves while you work in it.
      update(id, patch) {
        const r = rows.find(x => x.id === id);
        if (!r) return;
        Object.assign(r, patch);
        draw(r); drawBar();
      },
    };
  }

  window.Roster = { mount };
})();
