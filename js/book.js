// book.js: a student's repertoire book and the semester's jury layer, shared
// by the Studio page (role 'teacher') and the student Repertoire page
// (role 'student'). Demos run the same code on fictional in-memory data.
//
// The book is every piece in the student's repertoire table. Each piece's
// state comes from its history (repertoire_events) and learning phase:
//   Active     performance ready and worked in the last 6 weeks
//   Learning   being learned and worked in the last 6 weeks
//   Exploring  in the book, not yet worked in a lesson
//   Resting    not worked in the last 6 weeks
//   Retired    taken out of rotation (status shelved)
// The jury layer belongs to a semester: the focus semester is the first term
// in jury_terms whose jury has not happened yet, so the page rolls over on
// its own. Incomplete juries carry forward to their make-up date.
(function () {
  'use strict';

  const PHASES = [
    ['translation_characterization', 'Translation + Characterization'],
    ['text_rhythm', 'Text + Rhythm'],
    ['melody_text_rhythm', 'Melody + Text + Rhythm'],
    ['characterization_integration', 'Characterization Integration'],
    ['memorization', 'Memorization'],
    ['performance_ready', 'Performance Ready'],
  ];
  const STATES = [
    ['active', 'Active', 'Ready and in use'],
    ['learning', 'Learning', 'Being learned now'],
    ['exploring', 'Exploring', 'In the book, not started in lessons yet'],
    ['resting', 'Resting', 'Not sung in the last 6 weeks'],
    ['retired', 'Retired', 'Out of rotation'],
  ];
  const RECENT_DAYS = 42;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const daysSince = d => Math.round((new Date(today()) - new Date(String(d).slice(0, 10))) / 86400000);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = d => { if (!d) return ''; const p = String(d).slice(0, 10).split('-'); return MON[+p[1] - 1] + ' ' + (+p[2]); };
  const norm = s => String(s || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
  const sameTitle = (a, b) => { a = norm(a); b = norm(b); return !!a && !!b && (a === b || a.startsWith(b) || b.startsWith(a)); };

  let cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true;
    const s = document.createElement('style');
    s.textContent = `
.bk { font-size: 13.5px; }
.bk h4 { font-size: 13px; margin: 1.1rem 0 0.35rem; }
.bk .bk-sub { color: var(--muted); font-size: 12.5px; margin: 0.15rem 0 0.4rem; }
.bk .bk-slot { display: flex; flex-wrap: wrap; gap: 0.4rem 0.7rem; align-items: center; padding: 0.4rem 0; border-top: 1px solid var(--line); }
.bk .bk-slot .req { flex: 0 0 11rem; color: var(--muted); font-size: 12.5px; }
.bk .bk-slot .pc { flex: 1 1 14rem; }
.bk .bk-slot.empty .pc { color: var(--muted); font-style: italic; }
.bk select, .bk input[type=text] { width: auto; font: inherit; font-size: 12.5px; padding: 0.2rem 0.35rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); max-width: 100%; }
.bk .bk-btn { font: inherit; font-size: 12px; padding: 0.15rem 0.55rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); cursor: pointer; }
.bk .bk-btn:hover { border-color: var(--ink); }
.bk .bk-btn.pri { background: var(--teacher); border-color: var(--teacher); color: var(--ground); }
.bk .bk-grp { margin-top: 0.7rem; }
.bk .bk-grp > summary { cursor: pointer; font-weight: 600; font-size: 12.5px; list-style: none; }
.bk .bk-grp > summary::-webkit-details-marker { display: none; }
.bk .bk-grp > summary .n { color: var(--muted); font-weight: 400; }
.bk .bk-pc { display: flex; flex-wrap: wrap; gap: 0.25rem 0.7rem; align-items: center; padding: 0.35rem 0; border-top: 1px solid var(--line); }
.bk .bk-pc .t { flex: 1 1 14rem; }
.bk .bk-pc .t small { color: var(--muted); }
.bk .bk-pc .m { color: var(--muted); font-size: 12px; }
.bk .bk-music { font-size: 12px; color: var(--accent, inherit); }
.bk .tag { display: inline-block; font-size: 11px; padding: 0 0.4rem; border: 1px solid var(--line); border-radius: 999px; background: var(--ground); margin-left: 0.3rem; white-space: nowrap; }
.bk .rail { display: inline-flex; gap: 2px; vertical-align: middle; }
.bk .rail button { width: 14px; height: 6px; padding: 0; border: 0; border-radius: 2px; background: var(--line); cursor: pointer; }
.bk .rail button.d { background: var(--ink); opacity: 0.45; }
.bk .rail button.c { background: var(--ink); }
.bk .rail button[disabled] { cursor: default; }
.bk .bk-hist { border-top: 1px solid var(--line); padding: 0.45rem 0; }
.bk .bk-hist summary { cursor: pointer; }
.bk .bk-cm { margin: 0.45rem 0 0.2rem; white-space: pre-line; }
.bk .bk-cm b { display: block; font-size: 12px; }
.bk .bk-add { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.6rem; }
.bk .bk-note { padding: 0.45rem 0.6rem; border: 1px solid var(--line); border-radius: 6px; background: var(--ground); margin: 0.3rem 0 0.5rem; }
`;
    document.head.appendChild(s);
  }

  function slotsFor(pk) {
    const S = (window.Listening && window.Listening.SLOTS) || {};
    return S[pk] || ['Selection 1', 'Selection 2', 'Selection 3'];
  }

  function mount(el, o) {
    css();
    const T = o.role === 'teacher';
    const ro = !!o.readOnly;
    const S = {};
    el.classList.add('bk');

    async function load() {
      const sid = o.studentId;
      const q = await Promise.all([
        o.sb.from('jury_terms').select('*').order('starts_on'),
        o.sb.from('jury_plans').select('*').eq('student_id', sid),
        o.sb.from('repertoire').select('*').eq('student_id', sid),
        o.sb.from('repertoire_events').select('*').eq('student_id', sid),
      ]);
      S.terms = q[0].data || []; S.plans = q[1].data || []; S.book = q[2].data || []; S.events = q[3].data || [];
      const pids = S.plans.map(p => p.id);
      S.sels = []; S.comments = [];
      if (pids.length) {
        S.sels = (await o.sb.from('jury_selections').select('*').in('jury_plan_id', pids)).data || [];
        if (T) S.comments = (await o.sb.from('jury_comments').select('*').in('jury_plan_id', pids).order('sort_order')).data || [];
      }
      const t = today();
      S.focus = S.terms.find(x => !x.jury_date || x.jury_date >= t) || S.terms[S.terms.length - 1] || null;
      S.termOf = sem => S.terms.find(x => x.semester === sem) || {};
    }

    function pieceInfo(r) {
      const ev = S.events.filter(e => e.repertoire_id === r.id);
      const lessons = ev.filter(e => e.kind === 'lesson').length;
      const last = ev.reduce((m, e) => (e.event_date > m ? e.event_date : m), '');
      const juries = ev.filter(e => e.kind === 'jury').map(e => (S.plans.find(p => p.id === e.jury_plan_id) || {}).semester).filter(Boolean);
      let state;
      if (r.status === 'shelved' || r.status === 'retired') state = 'retired';
      else if (!last) state = r.learning_phase === 'performance_ready' && !lessons && r.created_at && daysSince(r.created_at) > RECENT_DAYS ? 'resting' : 'exploring';
      else if (daysSince(last) > RECENT_DAYS) state = 'resting';
      else state = r.learning_phase === 'performance_ready' ? 'active' : 'learning';
      return { lessons, last, juries, state };
    }

    function rail(r) {
      const idx = Math.max(-1, PHASES.findIndex(p => p[0] === r.learning_phase));
      const dis = ro ? ' disabled' : '';
      return '<span class="rail" role="group" aria-label="Learning phase">' + PHASES.map((p, i) =>
        '<button type="button" class="' + (i < idx ? 'd' : i === idx ? 'c' : '') + '" data-act="phase" data-id="' + r.id + '" data-i="' + i + '" title="' + esc(p[1]) + '" aria-label="' + esc(p[1]) + '"' + dis + '></button>').join('') + '</span>';
    }

    function slotRows(plan) {
      const slots = slotsFor(plan.program_key);
      const sels = S.sels.filter(x => x.jury_plan_id === plan.id);
      const live = S.book.filter(r => pieceInfo(r).state !== 'retired');
      let h = '';
      slots.forEach(sl => {
        const sel = sels.find(x => x.requirement_slot === sl && x.status === 'accepted');
        h += '<div class="bk-slot' + (sel ? '' : ' empty') + '"><span class="req">' + esc(sl) + '</span>';
        if (sel) {
          const r = S.book.find(b => sameTitle(b.title, sel.title));
          const inf = r ? pieceInfo(r) : null;
          h += '<span class="pc">' + esc(sel.title) + (sel.composer ? ' <small>' + esc(sel.composer) + '</small>' : '') +
            (inf ? ' <span class="tag">' + esc(STATES.find(s => s[0] === inf.state)[1]) + (inf.lessons ? ', ' + inf.lessons + (inf.lessons === 1 ? ' lesson' : ' lessons') : '') + '</span>' : '') + '</span>';
          if (T && !ro) h += '<button class="bk-btn" data-act="slot-clear" data-id="' + sel.id + '">Clear</button>';
        } else {
          h += '<span class="pc">' + (T ? 'Open' : 'Not chosen yet') + '</span>';
          if (T && !ro) {
            h += '<select data-act="slot-fill" data-plan="' + plan.id + '" data-slot="' + esc(sl) + '" aria-label="Fill ' + esc(sl) + '"><option value="">Choose from the book</option>' +
              live.map(r => '<option value="' + r.id + '">' + esc(r.title) + '</option>').join('') + '<option value="__other">Another piece...</option></select>';
          }
        }
        h += '</div>';
      });
      const pool = sels.filter(x => x.status === 'proposed');
      if (pool.length) {
        const open = slots.filter(sl => !sels.some(x => x.requirement_slot === sl && x.status === 'accepted'));
        h += '<p class="bk-sub" style="margin-top: 0.5rem;">Proposed: ' + pool.map(x => esc(x.title) +
          (T && !ro && open.length ? ' <select data-act="accept" data-id="' + x.id + '" aria-label="Accept into a slot"><option value="">Accept into...</option>' + open.map(sl => '<option>' + esc(sl) + '</option>').join('') + '</select>' : '')).join(' · ') + '</p>';
      }
      return h;
    }

    function juryHtml() {
      const first = (o.firstName || '').trim();
      let h = '';
      // Incomplete juries carry forward to their make-up date.
      S.plans.filter(p => p.outcome === 'incomplete' && (!p.makeup_date || p.makeup_date >= today())).forEach(p => {
        h += '<h4>' + esc(p.semester) + ' make-up jury' + (p.makeup_date ? ' · ' + fmt(p.makeup_date) : '') + '</h4>';
        h += '<p class="bk-sub">Incomplete from ' + esc(p.semester) + '.</p>' + slotRows(p);
      });
      if (!S.focus) return h;
      const sem = S.focus.semester;
      const plan = S.plans.find(p => p.semester === sem);
      h += '<h4>' + esc(sem) + ' jury' + (S.focus.jury_date ? ' · ' + fmt(S.focus.jury_date) : '') + '</h4>';
      if (!plan) {
        if (T && !ro) {
          h += '<p class="bk-sub">Is ' + esc(first || 'this student') + ' jurying in ' + esc(sem) + '?</p>' +
            (o.programKey ? '<button class="bk-btn pri" data-act="jurying">Jurying</button> ' : '') +
            '<button class="bk-btn" data-act="not-jurying">Not jurying</button>' +
            (o.programKey ? '' : '<p class="bk-sub">No jury requirements are set up for this program yet.</p>');
        } else h += '<p class="bk-sub">' + (T ? 'Not set yet.' : 'Your jury plan for ' + esc(sem) + ' is not set yet.') + '</p>';
      } else if (plan.status === 'exempt') {
        h += '<p class="bk-sub">Not jurying in ' + esc(sem) + (plan.exemption_reason && plan.exemption_reason !== 'Not jurying this semester' ? ' (' + esc(plan.exemption_reason) + ')' : '') + '.' +
          (T && !ro && o.programKey ? ' <button class="bk-btn" data-act="plan-status" data-id="' + plan.id + '" data-to="planning">Change to jurying</button>' : '') + '</p>';
      } else {
        h += slotRows(plan);
        if (T && !ro && !S.sels.some(x => x.jury_plan_id === plan.id && x.status === 'accepted'))
          h += '<p class="bk-sub"><button class="bk-btn" data-act="plan-status" data-id="' + plan.id + '" data-to="exempt">Not jurying after all</button></p>';
      }
      return h;
    }

    function bookHtml() {
      const groups = {};
      S.book.forEach(r => { const inf = pieceInfo(r); (groups[inf.state] = groups[inf.state] || []).push([r, inf]); });
      let h = '<h4>' + (T ? 'Book' : 'Your book') + ' · ' + S.book.filter(r => pieceInfo(r).state !== 'retired').length + ' pieces</h4>';
      if (!S.book.length) h += '<p class="bk-sub">No pieces yet.</p>';
      STATES.forEach(([key, label, hint]) => {
        const list = (groups[key] || []).sort((a, b) => (b[1].last || '').localeCompare(a[1].last || '') || a[0].title.localeCompare(b[0].title));
        if (!list.length) return;
        h += '<details class="bk-grp"' + (key === 'retired' ? '' : ' open') + '><summary>' + label + ' <span class="n">' + list.length + ' · ' + hint + '</span></summary>';
        list.forEach(([r, inf]) => {
          const meta = [];
          if (inf.lessons) meta.push(inf.lessons + (inf.lessons === 1 ? ' lesson' : ' lessons'));
          if (inf.last) meta.push('last ' + fmt(inf.last));
          h += '<div class="bk-pc"><span class="t">' + esc(r.title) + (r.composer ? ' <small>' + esc(r.composer) + '</small>' : '') +
            inf.juries.map(s => '<span class="tag">' + esc(s) + ' jury</span>').join('') + '</span>' +
            '<span class="m">' + esc(meta.join(' · ')) + '</span>' +
            (/^https:\/\//.test(r.sheet_music_url || '') ? '<a class="bk-music" href="' + esc(r.sheet_music_url) + '" target="_blank" rel="noopener">Music</a>' : '') +
            rail(r);
          if (T && !ro) h += key === 'retired'
            ? '<button class="bk-btn" data-act="restore" data-id="' + r.id + '">Restore</button>'
            : '<button class="bk-btn" data-act="retire" data-id="' + r.id + '">Retire</button>';
          h += '</div>';
        });
        h += '</details>';
      });
      if (T && !ro) h += '<form class="bk-add" data-act="add"><input type="text" name="t" placeholder="Title" aria-label="Title" required><input type="text" name="c" placeholder="Composer or show" aria-label="Composer or show"><button class="bk-btn" type="submit">Add to book</button></form>';
      return h;
    }

    function historyHtml() {
      if (!T) return '';
      const past = S.plans.filter(p => !(S.focus && p.semester === S.focus.semester && !p.outcome) && (p.outcome || S.comments.some(c => c.jury_plan_id === p.id)))
        .sort((a, b) => (S.termOf(b.semester).starts_on || b.semester).localeCompare(S.termOf(a.semester).starts_on || a.semester));
      if (!past.length) return '';
      let h = '<h4>Jury history</h4>';
      past.forEach(p => {
        const sung = S.events.filter(e => e.kind === 'jury' && e.jury_plan_id === p.id)
          .map(e => (S.book.find(r => r.id === e.repertoire_id) || {}).title).filter(Boolean);
        const cm = S.comments.filter(c => c.jury_plan_id === p.id);
        const label = p.outcome === 'juried' ? 'Juried' : p.outcome === 'incomplete' ? 'Incomplete' + (p.makeup_date ? ', make-up ' + fmt(p.makeup_date) : '') : p.outcome === 'withdrawn' ? 'Withdrawn' : 'No result yet';
        h += '<details class="bk-hist"><summary><strong>' + esc(p.semester) + '</strong> · ' + esc(label) +
          (p.average_grade != null ? ' · overall ' + esc(Number(p.average_grade).toFixed(2)) : '') +
          (sung.length ? ' · ' + esc(sung.join(', ')) : '') + (cm.length ? ' · ' + cm.length + ' comments' : '') + '</summary>' +
          (cm.length ? cm.map(c => '<div class="bk-cm"><b>' + esc(c.juror) + '</b>' + esc(c.comment) + '</div>').join('') : '<p class="bk-sub">No comments stored.</p>') +
          '</details>';
      });
      return h;
    }

    function render() {
      el.innerHTML = juryHtml() + bookHtml() + historyHtml();
    }

    async function refresh() {
      try { await load(); render(); }
      catch (e) { el.innerHTML = '<p class="bk-sub">Could not load the repertoire book.</p>'; console.error(e); }
    }

    async function act(fn, msg) {
      const { error } = await fn();
      if (error) { o.toast && o.toast('Error: ' + error.message); return; }
      if (msg && o.toast) o.toast(msg);
      await refresh();
      if (o.onChange) o.onChange();
    }

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || b.tagName === 'SELECT' || b.tagName === 'FORM') return;
      const a = b.dataset.act;
      if (a === 'phase') {
        if (ro) return;
        act(() => o.sb.from('repertoire').update({ learning_phase: PHASES[+b.dataset.i][0] }).eq('id', b.dataset.id), 'Saved: ' + PHASES[+b.dataset.i][1]);
      }
      if (!T || ro) return;
      if (a === 'retire') act(() => o.sb.from('repertoire').update({ status: 'shelved' }).eq('id', b.dataset.id), 'Retired');
      else if (a === 'restore') act(() => o.sb.from('repertoire').update({ status: 'in_progress' }).eq('id', b.dataset.id), 'Back in the book');
      else if (a === 'slot-clear') act(() => o.sb.from('jury_selections').update({ status: 'dropped' }).eq('id', b.dataset.id), 'Slot cleared');
      else if (a === 'jurying' || a === 'not-jurying') {
        const row = { student_id: o.studentId, semester: S.focus.semester, program_key: o.programKey || 'none', jury_date: S.focus.jury_date || null,
          status: a === 'jurying' ? 'planning' : 'exempt' };
        if (a === 'not-jurying') row.exemption_reason = 'Not jurying this semester';
        act(() => o.sb.from('jury_plans').insert(row), a === 'jurying' ? 'Jurying in ' + S.focus.semester : 'Not jurying in ' + S.focus.semester);
      } else if (a === 'plan-status') {
        act(() => o.sb.from('jury_plans').update({ status: b.dataset.to }).eq('id', b.dataset.id), 'Saved');
      }
    });

    el.addEventListener('change', e => {
      const s = e.target;
      if (s.tagName !== 'SELECT' || !s.value || !T || ro) return;
      if (s.dataset.act === 'slot-fill') {
        let title, composer;
        if (s.value === '__other') {
          title = (prompt('Title') || '').trim(); if (!title) { s.value = ''; return; }
          composer = (prompt('Composer or show (optional)') || '').trim() || null;
        } else {
          const r = S.book.find(x => x.id === s.value); title = r.title; composer = r.composer || null;
        }
        act(() => o.sb.from('jury_selections').insert({ jury_plan_id: s.dataset.plan, requirement_slot: s.dataset.slot,
          title, composer, status: 'accepted', proposed_by: 'teacher' }), 'Put on the jury: ' + s.dataset.slot);
      } else if (s.dataset.act === 'accept') {
        act(() => o.sb.from('jury_selections').update({ status: 'accepted', requirement_slot: s.value }).eq('id', s.dataset.id), 'Accepted into ' + s.value);
      }
    });

    el.addEventListener('submit', e => {
      const f = e.target.closest('form[data-act="add"]');
      if (!f) return;
      e.preventDefault();
      const t = f.t.value.trim(); if (!t) return;
      act(() => o.sb.from('repertoire').insert({ student_id: o.studentId, title: t, composer: f.c.value.trim() || null,
        status: 'in_progress', proposed_by: 'teacher' }), 'Added to the book');
    });

    refresh();
    return { refresh };
  }

  window.Book = { mount, PHASES };
})();
