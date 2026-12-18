// book.js: a student's repertoire book and the semester's jury layer, shared
// by the Studio page (role 'teacher') and the student Repertoire page
// (role 'student'). Demos run the same code on fictional in-memory data.
//
// The current book is what the student is working on or has ready. The
// repertoire archive is everything set aside (status shelved). Student
// and teacher can both move a piece between them; nothing moves on its own.
// A current piece's state comes from its history (repertoire_events) and phase:
//   Active     performance ready and worked in the last 6 weeks
//   Learning   being learned and worked in the last 6 weeks
//   Exploring  in the book, not yet worked in a lesson
//   Resting    not worked in the last 6 weeks
// The jury layer belongs to a semester: the focus semester is the first term
// in jury_terms whose jury has not happened yet, so the page rolls over on
// its own. Incomplete juries carry forward to their make-up date.
// Students who are not jurying see no jury prompts. Recitals and other
// performances (performance_events) sit beside the jury, or in place of it,
// each with its own program chosen from the book.
// Juries and performances are drawn in their own section (perfEl), apart from
// the book. Each piece in the book is tagged with what it is being sung on.
// Jury comments belong to Analytics, not to the book: the student page draws
// them in its Juries panel (juryComments + juryCommentsHtml), and the Students
// page passes historyEl, a slot in its Analytics section. A student always sees
// their own, one dropdown per semester, newest first. No number grades.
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
    ['archived', 'Archived', ''],
  ];
  const RECENT_DAYS = 42;
  const isArchived = r => r.status === 'shelved';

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
.bk .bk-slot.prog { flex-wrap: nowrap; }
.bk .bk-slot.prog .pc { flex: 1 1 0; min-width: 0; }
.bk .bk-slot.prog .bk-btn { flex: none; }
.bk .bk-slot.empty .pc { color: var(--muted); font-style: italic; }
.bk select, .bk input[type=text] { width: auto; font: inherit; font-size: 12.5px; padding: 0.2rem 0.35rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); max-width: 100%; }
.bk .bk-btn { font: inherit; font-size: 12px; padding: 0.15rem 0.55rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); cursor: pointer; }
.bk .bk-btn:hover { border-color: var(--ink); }
.bk .bk-btn.pri { background: var(--teacher); border-color: var(--teacher); color: var(--ground); }
.bk .bk-grp { margin-top: 0.7rem; }
.bk .bk-grp > summary { cursor: pointer; font-weight: 600; font-size: 12.5px; list-style: none; }
.bk .bk-grp > summary::-webkit-details-marker { display: none; }
.bk .bk-grp > summary .n { color: var(--muted); font-weight: 400; }
.bk .bk-arch { margin-top: 1.2rem; }
.bk .bk-arch > summary { cursor: pointer; font-weight: 600; font-size: 13px; }
.bk .bk-arch > summary .n { color: var(--muted); font-weight: 400; font-size: 12.5px; }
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
.bk .bk-loc { font-weight: 400; color: var(--muted); font-size: 12.5px; }
.bk .bk-new { margin-top: 0.8rem; }
.bk .bk-new > summary { cursor: pointer; font-size: 12.5px; color: var(--muted); }
.bk input[type=date] { width: auto; font: inherit; font-size: 12.5px; padding: 0.2rem 0.35rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); }
.bk .bk-note { padding: 0.45rem 0.6rem; border: 1px solid var(--line); border-radius: 6px; background: var(--ground); margin: 0.3rem 0 0.5rem; }
`;
    document.head.appendChild(s);
  }

  function slotsFor(pk) {
    const S = (window.Listening && window.Listening.SLOTS) || {};
    return S[pk] || ['Selection 1', 'Selection 2', 'Selection 3'];
  }

  // The semester the jury layer is about: the first one whose jury is still ahead.
  function focusTerm(terms) {
    const t = today();
    return terms.find(x => !x.jury_date || x.jury_date >= t) || terms[terms.length - 1] || null;
  }
  // One student's jury in a few numbers, for the Students table. Uses the same
  // rules as the slots below, so the two always agree.
  function juryStatus(term, plans, sels, events) {
    const perfs = upcoming(events).map(e => ({ title: e.title, date: e.date, pieces: program(e).length }));
    const count = p => {
      const slots = slotsFor(p.program_key);
      return { total: slots.length, filled: slots.filter(sl => sels.some(x => x.jury_plan_id === p.id && x.requirement_slot === sl && x.status === 'accepted')).length };
    };
    const owed = plans.find(owesMakeup);
    const makeup = owed ? Object.assign(count(owed), { date: owed.makeup_date || null }) : null;
    if (!term) return { state: 'none', makeup, perfs };
    const plan = plans.find(p => p.semester === term.semester);
    if (!plan) return { state: 'unset', makeup, perfs };
    if (plan.status === 'exempt') return { state: 'exempt', makeup, perfs };
    return Object.assign({ state: 'jurying', makeup, perfs }, count(plan));
  }
  // Upcoming recitals and performances, soonest first. The calendar sync also
  // writes studio classes, rep lessons and juries to this table; those are left out.
  const isPerf = e => ['recital', 'performance'].includes(e.event_type) && e.status !== 'cancelled';
  const upcoming = events => (events || []).filter(e => isPerf(e) && e.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  // Program titles. Older rows hold the list as a JSON string.
  function program(e) {
    let p = e.repertoire;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (x) { p = p ? [p] : []; } }
    return Array.isArray(p) ? p.filter(x => typeof x === 'string' && x) : [];
  }
  const owesMakeup = p => p.outcome === 'incomplete' && (!p.makeup_date || p.makeup_date >= today());

  // What the student page loads from their jury plans.
  const STUDENT_PLAN = 'id, student_id, semester, program_key, jury_date, status, outcome, makeup_date';
  // Newest semester first, whether or not the semester is in jury_terms.
  function termKey(sem) {
    const m = /(spring|summer|fall)?\D*(\d{4})/i.exec(sem || '');
    return m ? +m[2] * 10 + ({ spring: 1, summer: 2, fall: 3 }[(m[1] || '').toLowerCase()] || 0) : 0;
  }
  const byTerm = (a, b) => termKey(b.semester) - termKey(a.semester);
  // A student's jury comments for the record download and the Juries panel:
  // [{ semester, date, sung: [title], comments: [{ juror, comment }] }]
  async function juryComments(sb, studentId) {
    const { data: plans } = await sb.from('jury_plans').select(STUDENT_PLAN).eq('student_id', studentId);
    const open = plans || [];
    if (!open.length) return [];
    const [{ data: cm }, { data: ev }, { data: rep }] = await Promise.all([
      sb.from('jury_comments').select('*').in('jury_plan_id', open.map(p => p.id)).order('sort_order'),
      sb.from('repertoire_events').select('*').eq('student_id', studentId).eq('kind', 'jury'),
      sb.from('repertoire').select('id, title').eq('student_id', studentId),
    ]);
    return open.map(p => ({ semester: p.semester, date: p.jury_date, sung: sungFor(p, ev || [], rep || []), comments: (cm || []).filter(c => c.jury_plan_id === p.id) }))
      .filter(p => p.comments.length).sort(byTerm);
  }
  const sungFor = (p, events, book) => events.filter(e => e.kind === 'jury' && e.jury_plan_id === p.id)
    .map(e => (book.find(r => r.id === e.repertoire_id) || {}).title).filter(Boolean);
  const commentsHtml = cm => cm.map(c => '<div class="bk-cm"><b>' + esc(c.juror) + '</b>' + esc(c.comment) + '</div>').join('');
  // The student's Juries panel: one dropdown per semester.
  function juryCommentsHtml(notes) {
    css();
    return !notes.length ? '' : '<div class="bk">' + notes.map(p =>
      '<details class="bk-hist"><summary><strong>' + esc(p.semester) + '</strong> · ' + p.comments.length + (p.comments.length === 1 ? ' juror' : ' jurors') +
        (p.sung.length ? ' · ' + esc(p.sung.join(', ')) : '') + '</summary>' + commentsHtml(p.comments) + '</details>').join('') + '</div>';
  }

  function mount(el, o) {
    css();
    const T = o.role === 'teacher';
    const ro = !!o.readOnly;
    const S = {};
    const roots = [el, o.perfEl].filter(Boolean);
    roots.forEach(r => r.classList.add('bk'));

    async function load() {
      const sid = o.studentId;
      const q = await Promise.all([
        o.sb.from('jury_terms').select('*').order('starts_on'),
        o.sb.from('jury_plans').select(T ? '*' : STUDENT_PLAN).eq('student_id', sid),
        o.sb.from('repertoire').select('*').eq('student_id', sid),
        o.sb.from('repertoire_events').select('*').eq('student_id', sid),
        o.sb.from('performance_events').select('id, date, event_type, title, repertoire, location, status').eq('student_id', sid).order('date'),
        o.sb.from('studio_links').select('label, url').eq('key', 'recital_recordings').maybeSingle(),
      ]);
      S.terms = q[0].data || []; S.plans = q[1].data || []; S.book = q[2].data || []; S.events = q[3].data || [];
      S.perfs = (q[4].data || []).filter(isPerf); S.perfErr = !!q[4].error;
      // The studio's one folder of recital recordings. Kept in the database, not
      // in this public code. Optional: if it does not load, it is not shown.
      S.folder = !q[5].error && q[5].data && /^https:\/\//.test(q[5].data.url) ? q[5].data : null;
      S.partial = !!(q[0].error || q[1].error || q[4].error);  // never summarize what did not load
      const pids = S.plans.map(p => p.id);
      S.sels = []; S.comments = [];
      if (pids.length) {
        S.sels = (await o.sb.from('jury_selections').select('*').in('jury_plan_id', pids)).data || [];
        if (T) S.comments = (await o.sb.from('jury_comments').select('*').in('jury_plan_id', pids).order('sort_order')).data || [];
      }
      S.focus = focusTerm(S.terms);
    }

    function pieceInfo(r) {
      const ev = S.events.filter(e => e.repertoire_id === r.id);
      const lessons = ev.filter(e => e.kind === 'lesson').length;
      const last = ev.reduce((m, e) => (e.event_date > m ? e.event_date : m), '');
      const juries = ev.filter(e => e.kind === 'jury').map(e => (S.plans.find(p => p.id === e.jury_plan_id) || {}).semester).filter(Boolean);
      let state;
      if (isArchived(r)) state = 'archived';
      else if (!last) state = r.learning_phase === 'performance_ready' && !lessons && r.created_at && daysSince(r.created_at) > RECENT_DAYS ? 'resting' : 'exploring';
      else if (daysSince(last) > RECENT_DAYS) state = 'resting';
      else state = r.learning_phase === 'performance_ready' ? 'active' : 'learning';
      return { lessons, last, juries, state };
    }

    // Juries and performances still ahead that a piece is on.
    function comingUp(r) {
      const juries = S.sels.filter(x => x.status === 'accepted' && sameTitle(x.title, r.title))
        .map(x => S.plans.find(p => p.id === x.jury_plan_id))
        .filter(p => p && (owesMakeup(p) || (!p.outcome && p.status !== 'exempt' && S.focus && p.semester === S.focus.semester)))
        .map(p => p.semester + (p.outcome === 'incomplete' ? ' make-up jury' : ' jury'));
      return juries.concat(perfsWith(r, upcoming(S.perfs)));
    }
    const perfsWith = (r, list) => list.filter(e => program(e).some(t => sameTitle(t, r.title))).map(e => e.title);
    // Everything a piece has been or will be sung on, past juries first.
    function sungOn(r, inf) {
      return [...new Set(inf.juries.map(s => s + ' jury').concat(comingUp(r), perfsWith(r, S.perfs)))];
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
      const live = S.book.filter(r => !isArchived(r));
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
      // Private clients have no juries; the jury layer is a Conservatory thing.
      if (o.private) return '';
      const first = (o.firstName || '').trim();
      let h = '';
      // Incomplete juries carry forward to their make-up date.
      S.plans.filter(owesMakeup).forEach(p => {
        h += '<h4>' + esc(p.semester) + ' make-up jury' + (p.makeup_date ? ' · ' + fmt(p.makeup_date) : '') + '</h4>';
        h += '<p class="bk-sub">Incomplete from ' + esc(p.semester) + '.</p>' + slotRows(p);
      });
      if (!S.focus) return h;
      const sem = S.focus.semester;
      const plan = S.plans.find(p => p.semester === sem);
      // A student sees a jury only when they have one.
      if (!T && (!plan || plan.status === 'exempt')) return h;
      if (!plan || plan.status !== 'exempt') h += '<h4>' + esc(sem) + ' jury' + (S.focus.jury_date ? ' · ' + fmt(S.focus.jury_date) : '') + '</h4>';
      if (!plan) {
        if (T && !ro) {
          h += '<p class="bk-sub">Is ' + esc(first || 'this student') + ' jurying in ' + esc(sem) + '?</p>' +
            (o.programKey ? '<button class="bk-btn pri" data-act="jurying">Jurying</button> ' : '') +
            '<button class="bk-btn" data-act="not-jurying">Not jurying</button>' +
            (o.programKey ? '' : '<p class="bk-sub">No jury requirements are set up for this program yet.</p>');
        } else h += '<p class="bk-sub">Not set yet.</p>';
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

    function perfHtml() {
      const edit = T && !ro;
      const live = S.book.filter(r => !isArchived(r));
      let h = '';
      upcoming(S.perfs).forEach(e => {
        const list = program(e);
        h += '<h4>' + esc(e.title) + ' · ' + fmt(e.date) + (e.location ? ' <span class="bk-loc">' + esc(e.location) + '</span>' : '') + '</h4>';
        if (!list.length) h += '<p class="bk-sub">No pieces chosen yet.</p>';
        list.forEach((t, i) => {
          const r = S.book.find(b => sameTitle(b.title, t)), inf = r ? pieceInfo(r) : null;
          h += '<div class="bk-slot prog"><span class="pc">' + esc(t) + (r && r.composer && !t.includes('(') ? ' <small>' + esc(r.composer) + '</small>' : '') +
            (inf ? ' <span class="tag">' + esc(STATES.find(s => s[0] === inf.state)[1]) + (inf.lessons ? ', ' + inf.lessons + (inf.lessons === 1 ? ' lesson' : ' lessons') : '') + '</span>' : '') + '</span>' +
            (edit ? '<button class="bk-btn" data-act="prog-drop" data-id="' + e.id + '" data-i="' + i + '" aria-label="Take ' + esc(t) + ' off ' + esc(e.title) + '">Take off</button>' : '') + '</div>';
        });
        if (edit) h += '<div class="bk-add"><select data-act="prog-add" data-id="' + e.id + '" aria-label="Add a piece to ' + esc(e.title) + '"><option value="">Add a piece from the book</option>' +
          live.filter(r => !list.some(t => sameTitle(t, r.title))).map(r => '<option value="' + r.id + '">' + esc(r.title) + '</option>').join('') + '<option value="__other">Another piece...</option></select>' +
          '<button class="bk-btn" data-act="perf-del" data-id="' + e.id + '">Remove performance</button></div>';
      });
      if (S.perfErr && T) h += '<p class="bk-sub">Could not load recitals and performances.</p>';
      else if (edit) {
        h += '<details class="bk-new"' + (S.newPerf ? ' open' : '') + '><summary>Add a recital or performance</summary><form class="bk-add" data-act="perf-add"><input type="text" name="t" placeholder="Recital, capstone, audition..." aria-label="What is it?" required>' +
          '<input type="date" name="d" min="' + today() + '" aria-label="Date" required><button class="bk-btn" type="submit">Add</button></form></details>';
      }
      return h;
    }

    function bookHtml() {
      const groups = {};
      S.book.forEach(r => { const inf = pieceInfo(r); (groups[inf.state] = groups[inf.state] || []).push([r, inf]); });
      const byLast = list => list.sort((a, b) => (b[1].last || '').localeCompare(a[1].last || '') || a[0].title.localeCompare(b[0].title));
      const count = n => n + (n === 1 ? ' piece' : ' pieces');
      const row = ([r, inf]) => {
        const meta = [], arch = isArchived(r);
        if (inf.lessons) meta.push(inf.lessons + (inf.lessons === 1 ? ' lesson' : ' lessons'));
        if (inf.last) meta.push('last ' + fmt(inf.last) + (arch ? ', ' + String(inf.last).slice(0, 4) : ''));
        return '<div class="bk-pc"><span class="t">' + esc(r.title) + (r.composer ? ' <small>' + esc(r.composer) + '</small>' : '') +
          sungOn(r, inf).map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</span>' +
          '<span class="m">' + esc(meta.join(' · ')) + '</span>' +
          (/^https:\/\//.test(r.sheet_music_url || '') ? '<a class="bk-music" href="' + esc(r.sheet_music_url) + '" target="_blank" rel="noopener">Music</a>' : '') +
          (arch ? '' : rail(r)) +
          (ro ? '' : '<button type="button" class="bk-btn" data-act="' + (arch ? 'unarchive' : 'archive') + '" data-id="' + r.id + '" aria-label="' + (arch ? 'Move ' + esc(r.title) + ' back to the current book' : 'Archive ' + esc(r.title)) + '">' + (arch ? 'Back to current book' : 'Archive') + '</button>') +
          '</div>';
      };
      const archive = byLast(groups.archived || []), current = S.book.length - archive.length;
      let h = '<h4>Current book · ' + count(current) + '</h4>';
      if (!current) h += '<p class="bk-sub">No pieces in the current book.</p>';
      STATES.forEach(([key, label, hint]) => {
        if (key === 'archived' || !groups[key]) return;
        h += '<details class="bk-grp" open><summary>' + label + ' <span class="n">' + groups[key].length + ' · ' + hint + '</span></summary>' +
          byLast(groups[key]).map(row).join('') + '</details>';
      });
      if (T && !ro) h += '<form class="bk-add" data-act="add"><input type="text" name="t" placeholder="Title" aria-label="Title" required><input type="text" name="c" placeholder="Composer or show" aria-label="Composer or show"><button class="bk-btn" type="submit">Add to current book</button></form>';
      if (archive.length) h += '<details class="bk-arch"' + (S.archOpen ? ' open' : '') + '><summary>Repertoire archive <span class="n">· ' + count(archive.length) + '</span></summary>' +
        archive.map(row).join('') + '</details>';
      return h;
    }

    // The teacher's side: every past jury, drawn into the Analytics section.
    function historyHtml() {
      const past = S.plans.filter(p => !(S.focus && p.semester === S.focus.semester && !p.outcome) && (p.outcome || S.comments.some(c => c.jury_plan_id === p.id)))
        .sort(byTerm);
      if (!past.length) return '';
      let h = '<h4>Jury history</h4>';
      past.forEach(p => {
        const sung = sungFor(p, S.events, S.book);
        const cm = S.comments.filter(c => c.jury_plan_id === p.id);
        const label = p.outcome === 'juried' ? 'Juried' : p.outcome === 'incomplete' ? 'Incomplete' + (p.makeup_date ? ', make-up ' + fmt(p.makeup_date) : '') : p.outcome === 'withdrawn' ? 'Withdrawn' : 'No result yet';
        h += '<details class="bk-hist"><summary><strong>' + esc(p.semester) + '</strong> · ' + esc(label) +
          (sung.length ? ' · ' + esc(sung.join(', ')) : '') + (cm.length ? ' · ' + cm.length + (cm.length === 1 ? ' comment' : ' comments') : '') + '</summary>' +
          (cm.length ? commentsHtml(cm) : '<p class="bk-sub">No comments stored.</p>') +
          '</details>';
      });
      return h;
    }

    function render() {
      const perf = juryHtml() + perfHtml() +
        (S.folder ? '<p class="bk-sub"><a class="bk-music" href="' + esc(S.folder.url) + '" target="_blank" rel="noopener">' + esc(S.folder.label) + '</a></p>' : '');
      el.innerHTML = (o.perfEl ? '' : perf) + bookHtml();
      if (o.perfEl) {
        o.perfEl.innerHTML = perf || '<p class="bk-sub">Nothing scheduled.</p>';
        if (o.onPerf) o.onPerf(!!perf);
      }
      if (T && o.historyEl) {
        const h = historyHtml();
        o.historyEl.classList.add('bk');
        o.historyEl.innerHTML = h;
        if (h && o.historyEl.parentElement.hidden) o.historyEl.parentElement.hidden = false;
      }
    }

    async function refresh() {
      try { await load(); render(); if (o.onSummary) o.onSummary(S.partial ? null : juryStatus(o.private ? null : S.focus, o.private ? [] : S.plans, S.sels, S.perfs)); }
      catch (e) { roots.forEach(r => { r.innerHTML = '<p class="bk-sub">Could not load ' + (r === el ? 'the repertoire book' : 'performances') + '.</p>'; }); console.error(e); }
    }

    async function act(fn, msg) {
      const { data, error } = await fn();
      // A change the database refuses comes back with no rows and no error.
      if (error || (Array.isArray(data) && !data.length)) { o.toast && o.toast(error ? 'Error: ' + error.message : 'That change was not saved.'); return; }
      if (msg && o.toast) o.toast(msg);
      await refresh();
      // The listening list shows its jury check only while the student is jurying.
      document.dispatchEvent(new CustomEvent('book:change', { detail: { studentId: o.studentId } }));
      if (o.onChange) o.onChange();
    }

    const on = (type, fn, capture) => roots.forEach(r => r.addEventListener(type, fn, capture));

    on('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || b.tagName === 'SELECT' || b.tagName === 'FORM') return;
      const a = b.dataset.act;
      if (ro) return;
      if (a === 'phase') {
        act(() => o.sb.from('repertoire').update({ learning_phase: PHASES[+b.dataset.i][0] }).eq('id', b.dataset.id).select('id'), 'Saved: ' + PHASES[+b.dataset.i][1]);
      }
      if (a === 'archive' || a === 'unarchive') {
        const r = S.book.find(x => x.id === b.dataset.id), to = a === 'archive';
        const ahead = to ? comingUp(r) : [];
        if (ahead.length && !confirm('"' + r.title + '" is on: ' + ahead.join(', ') + '. Archive it anyway? It stays on the program.')) return;
        // A student goes through a server function that can change nothing else.
        act(() => T ? o.sb.from('repertoire').update({ status: to ? 'shelved' : 'in_progress' }).eq('id', r.id).select('id')
          : o.sb.rpc('archive_piece', { p_piece: r.id, p_archived: to }), to ? 'Moved to the archive' : 'Back in the current book');
      }
      if (!T) return;
      if (a === 'slot-clear') act(() => o.sb.from('jury_selections').update({ status: 'dropped' }).eq('id', b.dataset.id), 'Slot cleared');
      else if (a === 'prog-drop') {
        const ev = S.perfs.find(x => x.id === b.dataset.id);
        saveProgram(ev, program(ev).filter((t, i) => i !== +b.dataset.i), 'Taken off ' + ev.title);
      } else if (a === 'perf-del') {
        const ev = S.perfs.find(x => x.id === b.dataset.id);
        if (!confirm('Remove "' + ev.title + '" and its program? The pieces stay in the book.')) return;
        act(() => o.sb.from('performance_events').delete().eq('id', ev.id), 'Removed');
      }
      else if (a === 'jurying' || a === 'not-jurying') {
        const row = { student_id: o.studentId, semester: S.focus.semester, program_key: o.programKey || 'none', jury_date: S.focus.jury_date || null,
          status: a === 'jurying' ? 'planning' : 'exempt' };
        if (a === 'not-jurying') row.exemption_reason = 'Not jurying this semester';
        act(() => o.sb.from('jury_plans').insert(row), a === 'jurying' ? 'Jurying in ' + S.focus.semester : 'Not jurying in ' + S.focus.semester);
      } else if (a === 'plan-status') {
        act(() => o.sb.from('jury_plans').update({ status: b.dataset.to }).eq('id', b.dataset.id), 'Saved');
      }
    });

    const saveProgram = (ev, list, msg) => act(() => o.sb.from('performance_events').update({ repertoire: list }).eq('id', ev.id), msg);

    on('toggle', e => {
      const c = e.target.classList; if (!c) return;
      if (c.contains('bk-new')) S.newPerf = e.target.open;
      if (c.contains('bk-arch')) S.archOpen = e.target.open;
    }, true);

    on('change', async e => {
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
      } else if (s.dataset.act === 'prog-add') {
        const ev = S.perfs.find(x => x.id === s.dataset.id);
        let title;
        if (s.value === '__other') {
          title = (prompt('Title') || '').trim(); if (!title) { s.value = ''; return; }
          // A piece being prepared belongs in the book too.
          if (!S.book.some(r => sameTitle(r.title, title))) {
            const composer = (prompt('Composer or show (optional)') || '').trim() || null;
            const { error } = await o.sb.from('repertoire').insert({ student_id: o.studentId, title, composer, status: 'in_progress', proposed_by: 'teacher' });
            if (error) { s.value = ''; o.toast && o.toast('Error: ' + error.message); return; }
          }
        } else title = S.book.find(x => x.id === s.value).title;
        saveProgram(ev, program(ev).concat(title), 'Added to ' + ev.title);
      } else if (s.dataset.act === 'accept') {
        act(() => o.sb.from('jury_selections').update({ status: 'accepted', requirement_slot: s.value }).eq('id', s.dataset.id), 'Accepted into ' + s.value);
      }
    });

    on('submit', e => {
      const p = e.target.closest('form[data-act="perf-add"]');
      if (p) {
        e.preventDefault();
        const t = p.t.value.trim(); if (!t || !p.d.value) return;
        S.newPerf = false;
        act(() => o.sb.from('performance_events').insert({ student_id: o.studentId, title: t, date: p.d.value,
          event_type: /recital|capstone/i.test(t) ? 'recital' : 'performance', status: 'upcoming', repertoire: [] }), 'Added: ' + t);
        return;
      }
      const f = e.target.closest('form[data-act="add"]');
      if (!f) return;
      e.preventDefault();
      const t = f.t.value.trim(); if (!t) return;
      act(() => o.sb.from('repertoire').insert({ student_id: o.studentId, title: t, composer: f.c.value.trim() || null,
        status: 'in_progress', proposed_by: 'teacher' }), 'Added to the current book');
    });

    refresh();
    return { refresh };
  }

  window.Book = { mount, PHASES, focusTerm, juryStatus, juryComments, juryCommentsHtml };
})();
