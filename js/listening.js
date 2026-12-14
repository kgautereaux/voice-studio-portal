// listening.js: the listening list, shared by the student dashboard and the
// teacher Studio page.
//
//   Listening.mount(el, { sb, studentId, role: 'student' | 'teacher',
//                         readOnly, programKey, toast })
//
// A student has at most one open semester list (semester set) and one standing
// ideas list (semester null). The open semester list is shown when there is
// one; otherwise the ideas list is. Both sides see both sets of marks and
// notes. Data lives in listening_lists / listening_items / listening_responses
// / listening_singers (scripts/sql/2026-12-11_listening_lists.sql).
(function () {
  'use strict';

  // Jury slots by program. Mirrors JURY_SLOTS in teacher.html until the jury
  // rules move into one editable source.
  const SLOTS = {
    MFA_MT_Vocal_Pedagogy: ['Mid-century musical theater', 'Ballad', 'Up-tempo', 'Jazz/Folk/Rock/Pop', 'Contemporary MT (post-2000)', 'English art song'],
    MM_Vocal_Pedagogy: ['Operatic aria', 'MT standard (lofted or belted)', 'Art song 1', 'Art song 2', 'Art song 3', 'Art song 4'],
    BFA_MT_Year1: ['Mid-century musical theater (lofted)', '32-bar cut', 'Additional selection'],
    BFA_MT_Sophomore: ['Mid-century musical theater (lofted)', '32-bar cut', 'Additional selection', 'Wildcard'],
    BFA_MT_Junior: ['32-bar cut', 'Additional selection', 'Wildcard', 'Mid-century musical theater (lofted)'],
    BFA_MT_Senior: ['32-bar cut', 'Additional selection', 'Wildcard', 'Mid-century musical theater (lofted)'],
  };
  const BASIC_LANGS = ['English', 'French', 'German', 'Italian'];
  const VOTES = [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']];
  // Mid-century musical theater is lofted or belted. That is the performance
  // practice of the piece, not a preference. When nobody has identified it, the
  // student can; once the teacher sets it, the student only sees it. Hidden
  // until listening_items has the approach column.
  const MID = 'Mid-century musical theater';
  const APPROACHES = [['lofted', 'Lofted'], ['belted', 'Belted']];
  const hasApproach = i => i.approach !== undefined && i.category === MID;
  const approachLocked = i => !!i.approach && i.approach_by !== 'student'; // for the student
  const approachLabel = i => (APPROACHES.find(a => a[0] === i.approach) || [])[1] || '';

  function programKeyFor(degree) {
    const p = (degree || '').toLowerCase();
    if (p.includes('mfa')) return 'MFA_MT_Vocal_Pedagogy';
    if (p.includes('mm')) return 'MM_Vocal_Pedagogy';
    if (p.includes('bfa')) return 'BFA_MT_Junior';
    return null;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function safeUrl(u) { return u && /^https?:\/\//i.test(u) ? u : ''; }
  function listenUrl(it) {
    return safeUrl(it.spotify_url) ||
      'https://open.spotify.com/search/' + encodeURIComponent([it.title, it.composer].filter(Boolean).join(' '));
  }

  const CSS = `
  .lst { font-size: 14px; container-type: inline-size; container-name: lst; }
  .lst h2 { margin: 0 0 0.3rem; }
  .lst .lst-catbar { display: flex; gap: 0.4rem; justify-content: flex-end; margin: 1rem 0 0.3rem; }
  .lst details.lst-cat { border: 1px solid var(--line); border-radius: 8px; margin: 0.5rem 0; background: var(--surface); }
  .lst details.lst-cat > summary { cursor: pointer; list-style: none; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.3rem 0.8rem; padding: 0.7rem 0.9rem; }
  .lst details.lst-cat > summary::-webkit-details-marker { display: none; }
  .lst details.lst-cat > summary::before { content: '▸'; color: var(--muted); font-size: 12px; transition: transform 0.15s; }
  .lst details.lst-cat[open] > summary::before { transform: rotate(90deg); }
  .lst details.lst-cat[open] > summary { border-bottom: 1px solid var(--line); }
  .lst .lst-catname { font-size: 15px; font-weight: 600; color: var(--ink); }
  .lst .lst-catmeta { font-size: 12px; color: var(--muted); }
  .lst h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin: 1.4rem 0 0.4rem; }
  .lst .lst-top { display: flex; flex-wrap: wrap; gap: 0.6rem 1rem; align-items: baseline; }
  .lst .lst-progress { color: var(--muted); font-size: 13px; }
  .lst .lst-pre { white-space: pre-line; margin: 0.4rem 0; }
  /* One line per piece, in columns. Click the piece to open the rest. */
  .lst .lst-row { border-top: 1px solid var(--line); }
  .lst .lst-row.agree { box-shadow: inset 3px 0 0 var(--good, #4a7a52); }
  .lst .lst-row.split { box-shadow: inset 3px 0 0 var(--warn, #b5651d); }
  .lst .lst-line, .lst .lst-heads { display: grid; grid-template-columns: minmax(0, 1fr) 4.6rem 4.6rem 3.2rem 9.2rem 5.2rem; gap: 0 0.7rem; align-items: center; padding: 0.3rem 0.9rem; }
  .lst.s .lst-line, .lst.s .lst-heads { grid-template-columns: minmax(0, 1fr) 4.6rem 4.6rem 3.2rem 5rem 9.2rem 4rem; }
  .lst.s.ideas .lst-line, .lst.s.ideas .lst-heads { grid-template-columns: minmax(0, 1fr) 4.6rem 4.6rem 3.2rem 9.2rem 4rem; }
  .lst .lst-heads { font-size: 11px; font-weight: 600; color: var(--muted); padding-top: 0.45rem; padding-bottom: 0.25rem; }
  .lst .lst-piece { display: flex; align-items: baseline; gap: 0.45rem; min-width: 0; width: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: left; padding: 0.25rem 0; cursor: pointer; }
  .lst .lst-piece::before { content: '▸'; flex: none; color: var(--muted); font-size: 11px; transition: transform 0.15s; }
  .lst .lst-piece[aria-expanded="true"]::before { transform: rotate(90deg); }
  .lst .lst-piece:hover .lst-title { text-decoration: underline; text-underline-offset: 2px; }
  .lst .lst-piece:focus-visible, .lst .vote:focus-visible, .lst .mini:focus-visible { outline: 2px solid var(--teacher); outline-offset: 1px; border-radius: 4px; }
  .lst .lst-txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lst .lst-piece[aria-expanded="true"] .lst-txt { white-space: normal; }
  .lst .lst-l2 { color: var(--muted); font-size: 13px; margin-left: 0.45rem; }
  .lst .lst-tags { flex: none; }
  .lst .lst-tags:empty { display: none; }
  .lst .nar { display: none; }
  .lst .lst-cell { font-size: 13px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lst .lst-cell.s { color: var(--student); } .lst .lst-cell.t { color: var(--teacher); }
  .lst label.lst-side { margin: 0; font-weight: 400; font-size: 13px; text-transform: none; letter-spacing: 0; }
  .lst label.lst-side input { margin: 0; width: auto; }
  .lst .lst-votes { display: flex; gap: 0.25rem; }
  .lst .lst-theirs.yes { color: var(--good, #4a7a52); font-weight: 600; }
  .lst .lst-theirs.maybe, .lst .lst-theirs.no { color: var(--ink); }
  .lst .lst-more { padding: 0.1rem 0.9rem 0.9rem 1.95rem; }
  .lst .lst-title { font-weight: 600; }
  .lst .lst-sub { color: var(--muted); font-size: 13px; }
  .lst .lst-why { margin: 0.25rem 0; }
  .lst .lst-listen { font-size: 12px; color: var(--muted); text-decoration: none; border-bottom: 1px dotted var(--muted); margin-left: 0.4rem; }
  .lst .lst-tag { display: inline-block; font-size: 11px; padding: 0.05rem 0.45rem; border-radius: 9px; background: var(--ground); border: 1px solid var(--line); color: var(--muted); margin-left: 0.35rem; vertical-align: 1px; }
  .lst .lst-tag.new { background: var(--student-soft); color: var(--ink); }
  .lst .lst-tag.jury { background: var(--teacher-soft); color: var(--ink); }
  .lst .lst-marks { display: flex; flex-wrap: wrap; gap: 0.4rem 1.2rem; margin-top: 0.4rem; align-items: center; }
  .lst .lst-side { display: flex; gap: 0.35rem; align-items: center; flex-wrap: wrap; }
  .lst .lst-who { font-size: 12px; font-weight: 600; }
  .lst .lst-who.s { color: var(--student); } .lst .lst-who.t { color: var(--teacher); }
  .lst .vote { border: 1px solid var(--line); background: none; border-radius: 12px; font: inherit; font-size: 12px; padding: 0.1rem 0.6rem; cursor: pointer; color: var(--muted); }
  .lst .vote.on.yes { background: var(--good, #4a7a52); border-color: transparent; color: var(--ground); }
  .lst .vote.on.maybe { background: var(--ground); border-color: var(--ink); color: var(--ink); }
  .lst .vote.on.no { background: var(--ink); border-color: transparent; color: var(--ground); }
  .lst .vote.ap.on { background: var(--teacher-soft); border-color: var(--ink); color: var(--ink); font-weight: 600; }
  .lst .vote:disabled { cursor: default; }
  .lst .note-q { margin: 0.25rem 0 0; font-size: 13px; }
  .lst textarea, .lst input[type=text], .lst input[type=url], .lst select { font: inherit; font-size: 13px; padding: 0.35rem 0.5rem; border: 1px solid var(--line); border-radius: 4px; background: var(--ground); color: var(--ink); box-sizing: border-box; }
  .lst textarea { width: 100%; min-height: 2.2rem; margin: 0.35rem 0 0; display: block; resize: vertical; }
  .lst .lst-actions { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.45rem; }
  .lst .mini { border: 1px solid var(--line); background: none; border-radius: 4px; font: inherit; font-size: 12px; padding: 0.15rem 0.55rem; cursor: pointer; color: var(--muted); }
  .lst .mini:hover { color: var(--ink); }
  .lst .lst-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.5rem; margin-top: 0.4rem; }
  .lst .lst-form .full { grid-column: 1 / -1; }
  .lst .lst-form button { justify-self: start; }
  .lst .slot { display: flex; gap: 0.6rem; padding: 0.3rem 0; border-top: 1px solid var(--line); font-size: 13px; }
  .lst .slot .req { min-width: 11rem; color: var(--muted); }
  .lst .slot.empty .piece { color: var(--muted); font-style: italic; }
  .lst details > summary { cursor: pointer; }
  .lst .singer { border-top: 1px solid var(--line); padding: 0.5rem 0; }
  .lst .lst-filter { display: flex; gap: 0.4rem; flex-wrap: wrap; margin: 0.6rem 0 0; }
  .lst .lst-filter .mini.on { color: var(--ink); border-color: var(--ink); }
  @media (max-width: 600px) { .lst .slot .req { min-width: 8rem; } }
  /* Narrow (phones, or a narrow column): title and details stacked, marks below. */
  @container lst (max-width: 820px) {
    .lst .lst-heads, .lst .lst-line .wide { display: none; }
    .lst .nar { display: inline; }
    .lst .lst-line, .lst.s .lst-line, .lst.s.ideas .lst-line { display: flex; flex-wrap: wrap; gap: 0.15rem 0.5rem; padding: 0.5rem 0.6rem; }
    .lst .lst-piece { flex: 1 0 100%; }
    .lst .lst-line { position: relative; }
    .lst .lst-txt { flex: 1 1 auto; white-space: normal; }
    .lst .lst-title { display: block; padding-right: 2.9rem; }
    .lst details.lst-cat { margin-left: -0.6rem; margin-right: -0.6rem; }
    .lst .lst-l2 { display: block; margin-left: 0; font-size: 12.5px; }
    .lst .lst-tags .lst-tag { margin: 0.2rem 0.3rem 0 0; }
    .lst .lst-tags { display: block; }
    .lst .lst-votes { order: 2; }
    .lst .lst-heard { order: 3; margin-left: auto; }
    .lst .lst-go { position: absolute; top: 0.5rem; right: 0.6rem; }
    .lst .lst-votes .vote { min-height: 32px; border-radius: 16px; padding: 0 0.6rem; }
    .lst .lst-heard { min-height: 32px; }
    .lst .lst-go a { display: block; padding: 0.25rem 0 0.1rem; }
    .lst .lst-more { padding: 0.1rem 0.6rem 0.9rem 1.65rem; }
  }
  `;
  function injectCss() {
    if (document.getElementById('lst-css')) return;
    const s = document.createElement('style');
    s.id = 'lst-css'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  // One student's list in four numbers, for the Students table. Counts the same
  // list the page shows: the open semester list, or the ideas list without one.
  function currentList(lists) {
    const open = lists.find(l => l.semester && l.status === 'open') || null;
    const ideas = lists.find(l => !l.semester) || null;
    return { open, ideas, list: open || ideas };
  }
  // responses: { itemId: { student: row, teacher: row } }
  function summarize(isOpen, items, responses) {
    const has = (i, role, k) => !!((responses[i.id] || {})[role] || {})[k];
    return { open: !!isOpen, total: items.length,
      heard: items.filter(i => has(i, 'student', 'listened')).length,
      unmarked: items.filter(i => !has(i, 'teacher', 'vote')).length };
  }

  function mount(el, opts) {
    injectCss();
    const o = Object.assign({ role: 'student', readOnly: false, toast: m => alert(m) }, opts);
    const T = o.role === 'teacher';
    const me = T ? 'teacher' : 'student';
    const other = T ? 'student' : 'teacher';
    // openCats is kept per filter, so filtering never changes what was open before.
    const S = { filter: 'all', openCats: {}, openRows: {} };
    const catKey = c => S.filter + '|' + c;
    el.classList.add('lst', T ? 't' : 's');
    el.innerHTML = '<p class="lst-sub">Loading listening list...</p>';

    async function load() {
      const { data: lists, error } = await o.sb.from('listening_lists').select('*')
        .eq('student_id', o.studentId).order('created_at', { ascending: false });
      if (error) { el.innerHTML = '<p class="lst-sub">Listening list unavailable: ' + esc(error.message) + '</p>'; return false; }
      Object.assign(S, currentList(lists || []));
      S.items = []; S.resp = {}; S.singers = [];
      // One ongoing playlist per student, on the student record.
      const { data: stu, error: se } = await o.sb.from('students').select('playlist_url').eq('id', o.studentId).maybeSingle();
      S.playlist = (!se && stu && stu.playlist_url) || null;
      await loadJury();
      if (S.list) {
        const [it, si] = await Promise.all([
          o.sb.from('listening_items').select('*').eq('list_id', S.list.id).order('sort_order'),
          o.sb.from('listening_singers').select('*').eq('list_id', S.list.id).order('sort_order'),
        ]);
        S.items = it.data || []; S.singers = si.data || [];
        if (S.items.length) {
          const { data: rs } = await o.sb.from('listening_responses').select('*')
            .in('item_id', S.items.map(i => i.id));
          (rs || []).forEach(r => { (S.resp[r.item_id] = S.resp[r.item_id] || {})[r.role] = r; });
        }
      }
      return true;
    }

    // Is the student jurying in this list's semester? 'jurying', 'exempt' or
    // 'unset'. Jury prompts show only while they are.
    async function loadJury() {
      S.jury = 'unset';
      if (!S.open) return;
      const { data, error } = await o.sb.from('jury_plans').select('status').eq('student_id', o.studentId).eq('semester', S.open.semester);
      if (!error && data && data.length) S.jury = data[0].status === 'exempt' ? 'exempt' : 'jurying';
    }

    function r(item, role) { return (S.resp[item.id] || {})[role] || {}; }
    function agreement(item) {
      const a = r(item, 'student').vote, b = r(item, 'teacher').vote;
      if (a === 'yes' && b === 'yes') return 'agree';
      if (a && b && a !== b && (a === 'no' || b === 'no')) return 'split';
      return '';
    }
    function canDelete(item) {
      if (o.readOnly) return false;
      if (T) return true;
      return item.source === 'student' && !item.jury_selection_id && !item.repertoire_id;
    }

    const theirName = T ? (o.firstName || 'Student') : 'Prof. G';
    function byName(item) {
      return item.source === 'student' ? (T ? theirName : 'You') : (T ? 'You' : 'Prof. G');
    }
    // What the other side has done, in one word.
    function theirs(item) {
      const x = r(item, other);
      const v = VOTES.find(k => k[0] === x.vote);
      if (v) return [v[0], v[1]];
      return T && S.open ? (x.listened ? ['', 'Listened'] : ['', 'Not yet']) : ['', ''];
    }

    function headsHtml() {
      const c = ['Piece', 'Language', 'Suggested', ''];
      if (!T && S.open) c.push('Listened');
      c.push('You', theirName);
      return '<div class="lst-heads" aria-hidden="true">' + c.map(x => '<span>' + esc(x) + '</span>').join('') + '</div>';
    }

    // The one line that always shows.
    function lineHtml(item) {
      const open = !!S.openRows[item.id], mineR = r(item, me), th = theirs(item);
      const dis = o.readOnly ? ' disabled' : '';
      const by = byName(item), byMe = by === 'You';
      let tags = '';
      if (T && item.source === 'student' && !mineR.vote) tags += '<span class="lst-tag new">New</span>';
      if (hasApproach(item)) tags += '<span class="lst-tag">' + (approachLabel(item) || 'Lofted or belted?') + '</span>';
      if (item.jury_slot) tags += '<span class="lst-tag jury">Jury</span>';
      if (item.repertoire_id) tags += '<span class="lst-tag jury">In repertoire</span>';
      if (r(item, other).note) tags += '<span class="lst-tag">Note</span>';
      if (r(item, other).vote || r(item, other).listened) tags += '<span class="lst-tag nar">' + esc(theirName + ': ' + th[1]) + '</span>';
      const nar = [item.language, byMe ? 'Your pick' : by + '\'s pick'].filter(Boolean).map(esc).join(' · ');
      let h = '<button type="button" class="lst-piece" data-act="row" data-id="' + item.id + '" aria-expanded="' + open + '" title="' + esc([item.title, item.composer].filter(Boolean).join(', ')) + '">' +
        '<span class="lst-txt"><span class="lst-title">' + esc(item.title) + '</span>' +
        '<span class="lst-l2">' + esc(item.composer || '') + '<span class="nar">' + (item.composer ? ' · ' : '') + nar + '</span></span>' +
        '<span class="lst-tags nar">' + tags + '</span></span>' +
        '<span class="lst-tags wide">' + tags.replace(/<span class="lst-tag nar">.*?<\/span>/, '') + '</span></button>';
      h += '<span class="lst-cell wide" title="' + esc(item.language || '') + '">' + esc(item.language || '') + '</span>';
      h += '<span class="lst-cell wide ' + (item.source === 'student' ? 's' : 't') + '">' + esc(by) + '</span>';
      h += '<span class="lst-go"><a class="lst-listen" style="margin-left: 0;" href="' + esc(listenUrl(item)) + '" target="_blank" rel="noopener" aria-label="Listen to ' + esc(item.title) + '">listen</a></span>';
      if (!T && S.open) h += '<label class="lst-side lst-heard lst-sub"><input type="checkbox" data-act="listened" data-id="' + item.id + '"' +
        (mineR.listened ? ' checked' : '') + dis + ' aria-label="Listened to ' + esc(item.title) + '"><span class="nar">Listened</span></label>';
      h += '<span class="lst-votes" role="group" aria-label="Your mark for ' + esc(item.title) + '">' + VOTES.map(([v, l]) =>
        '<button type="button" class="vote ' + v + (mineR.vote === v ? ' on' : '') + '" aria-pressed="' + (mineR.vote === v) + '" data-act="vote" data-id="' + item.id + '" data-v="' + v + '"' + dis + '>' + l + '</button>').join('') + '</span>';
      h += '<span class="lst-cell wide lst-theirs ' + th[0] + '">' + esc(th[1]) + '</span>';
      return h;
    }

    // Everything else, shown when the piece is opened.
    function moreHtml(item) {
      const mineR = r(item, me), otherR = r(item, other), sr = r(item, 'student');
      const facts = [item.work ? 'From ' + item.work : '', item.era, item.tempo, item.recording].filter(Boolean).map(esc).join(' · ');
      let h = '';
      if (facts) h += '<div class="lst-sub">' + facts + '</div>';
      if (item.why_listen) h += '<p class="lst-why">' + esc(item.why_listen) + '</p>';
      if (hasApproach(item) && !T && approachLocked(item)) h += '<div class="lst-sub">Performance practice: ' + approachLabel(item).toLowerCase() + '</div>';
      if (hasApproach(item) && (T || !approachLocked(item))) h += '<div class="lst-marks"><span class="lst-side" role="group" aria-label="Performance practice of ' + esc(item.title) + '"><span class="lst-sub">Performance practice</span>' +
        APPROACHES.map(([v, l]) => '<button type="button" class="vote ap' + (item.approach === v ? ' on' : '') + '" aria-pressed="' + (item.approach === v) + '" data-act="approach" data-id="' + item.id + '" data-v="' + v + '"' + (o.readOnly ? ' disabled' : '') + '>' + l + '</button>').join('') + (T && item.approach_by === 'student' ? '<span class="lst-sub ap-by">' + esc(theirName) + ' chose this</span>' : '') + '</span></div>';
      if (item.jury_slot) h += '<div class="lst-sub">For jury: ' + esc(item.jury_slot) + '</div>';
      if (S.open && !T) h += '<div class="lst-marks"><label class="lst-side"><input type="checkbox" data-act="sung" data-id="' + item.id + '"' +
        (mineR.sung_before ? ' checked' : '') + (o.readOnly ? ' disabled' : '') + '> I\'ve sung it before</label></div>';
      else if (S.open) h += '<div class="lst-sub">' + esc(theirName) + ': ' + (sr.listened ? 'listened' : 'not listened yet') + (sr.sung_before ? ', has sung it before' : '') + '</div>';

      if (otherR.note) h += '<p class="note-q"><span class="lst-who ' + (other === 'teacher' ? 't' : 's') + '">' + esc(theirName) + ':</span> ' + esc(otherR.note) + '</p>';
      if (!o.readOnly) {
        h += '<textarea data-act="note" data-id="' + item.id + '" aria-label="Your note" placeholder="' + (T ? 'Your note (the student sees it)' : 'Your notes') + '">' + esc(mineR.note || '') + '</textarea>';
      } else if (mineR.note) {
        h += '<p class="note-q"><span class="lst-who s">Student:</span> ' + esc(mineR.note) + '</p>';
      }

      const acts = [];
      if (T && !o.readOnly) {
        if (S.open && !item.jury_selection_id) acts.push('<button class="mini" data-act="jury" data-id="' + item.id + '"' + (S.jury === 'exempt' ? ' hidden' : '') + '>Propose for jury</button>');
        if (!item.repertoire_id) acts.push('<button class="mini" data-act="torep" data-id="' + item.id + '">Move to repertoire</button>');
        acts.push('<button class="mini" data-act="up" data-id="' + item.id + '">Up</button>');
        acts.push('<button class="mini" data-act="down" data-id="' + item.id + '">Down</button>');
        acts.push('<button class="mini" data-act="edit" data-id="' + item.id + '">Edit</button>');
      }
      if (canDelete(item)) acts.push('<button class="mini" data-act="del" data-id="' + item.id + '">Delete</button>');
      if (acts.length) h += '<div class="lst-actions">' + acts.join('') + '</div>';
      return h + '<div class="lst-edit" data-for="' + item.id + '"></div>';
    }

    function rowHtml(item) {
      return '<div class="lst-row ' + agreement(item) + '" data-id="' + item.id + '"><div class="lst-line">' + lineHtml(item) + '</div>' +
        '<div class="lst-more"' + (S.openRows[item.id] ? '' : ' hidden') + '>' + moreHtml(item) + '</div></div>';
    }

    function catMeta(list) {
      const toMark = list.filter(i => !r(i, me).vote).length;
      const both = list.filter(i => agreement(i) === 'agree').length;
      const meta = [list.length + (list.length === 1 ? ' piece' : ' pieces')];
      if (toMark) meta.push(toMark + ' for you to mark');
      if (both) meta.push(both + ' both yes');
      return esc(meta.join(' · '));
    }
    function progressText() {
      return 'Listened to ' + S.items.filter(i => r(i, 'student').listened).length + ' of ' + S.items.length;
    }
    // After a mark, redraw only that line and the counts. Open notes, half-typed
    // forms and the scroll position stay put, and the row stays where it is even
    // if it no longer matches the filter.
    function updateRow(id) {
      const item = S.items.find(i => i.id === id), row = el.querySelector('.lst-row[data-id="' + id + '"]');
      if (!item || !row) { render(); return; }
      const f = document.activeElement, line = row.firstElementChild;
      const key = line.contains(f) && f.dataset.act ? '[data-act="' + f.dataset.act + '"]' + (f.dataset.v ? '[data-v="' + f.dataset.v + '"]' : '') : '';
      row.className = 'lst-row ' + agreement(item);
      line.innerHTML = lineHtml(item);
      if (key) line.querySelector(key).focus({ preventScroll: true });
      const cat = row.closest('.lst-cat');
      const shown = [...cat.querySelectorAll('.lst-row')].map(x => S.items.find(i => i.id === x.dataset.id)).filter(Boolean);
      cat.querySelector('.lst-catmeta').innerHTML = catMeta(shown);
      const p = el.querySelector('.lst-progress'); if (p) p.textContent = progressText();
      const j = el.querySelector('.lst-jury'); if (j) j.innerHTML = juryHtml();
      tell();
    }
    function tell() { if (o.onSummary) o.onSummary(summarize(S.open, S.items, S.resp)); }

    function catOf(i) {
      return i.category || (i.source === 'student' ? (T ? "Student's finds" : 'Your finds') : 'Other');
    }
    function categories() {
      const seen = [];
      S.items.forEach(i => { const c = catOf(i); if (!seen.includes(c)) seen.push(c); });
      return seen;
    }

    function itemFields(item, idp) {
      item = item || {};
      const cats = [...new Set(S.items.map(i => i.category).filter(Boolean))];
      const f = (n, l, v, cls) => '<input type="text" name="' + n + '" placeholder="' + l + '" aria-label="' + l + '" value="' + esc(v || '') + '"' + (cls ? ' class="' + cls + '"' : '') + '>';
      const curCat = item.category || (T && idp === 'add' ? cats[0] : '');
      let catSel = '<select name="category" aria-label="Category"><option value="">' + (T ? 'No category' : 'Category (optional)') + '</option>' +
        cats.map(c => '<option' + (c === curCat ? ' selected' : '') + '>' + esc(c) + '</option>').join('') +
        '<option value="__new">New category...</option></select>';
      if (!cats.length) catSel = f('category', 'Category', item.category);
      let h = f('title', 'Piece', item.title) + f('composer', 'Composer', item.composer) +
        f('work', 'From (opera, show, cycle)', item.work) + f('language', 'Language', item.language) + catSel +
        '<input type="url" name="spotify_url" placeholder="Link (optional)" aria-label="Link" value="' + esc(item.spotify_url || '') + '">';
      if (T) h += f('era', 'Era', item.era) + f('tempo', 'Tempo', item.tempo) + f('recording', 'Recording', item.recording) +
        '<textarea class="full" name="why_listen" placeholder="Why listen">' + esc(item.why_listen || '') + '</textarea>';
      else if (idp !== 'edit') h += '<textarea class="full" name="note" placeholder="Why this one? (optional)"></textarea>';
      return h;
    }
    function readFields(form) {
      const v = n => { const x = form.querySelector('[name="' + n + '"]'); return x ? (x.value.trim() || null) : undefined; };
      let cat = v('category');
      if (cat === '__new') cat = (prompt('Name the new category') || '').trim() || null;
      const rec = { title: v('title'), composer: v('composer'), work: v('work'), language: v('language'),
        category: cat, spotify_url: v('spotify_url') };
      if (T) Object.assign(rec, { era: v('era'), tempo: v('tempo'), recording: v('recording'), why_listen: v('why_listen') });
      Object.keys(rec).forEach(k => rec[k] === undefined && delete rec[k]);
      if (rec.spotify_url && !safeUrl(rec.spotify_url)) rec.spotify_url = null;
      return rec;
    }

    function juryHtml() {
      const slots = SLOTS[o.programKey];
      if (!slots || !S.open || S.jury !== 'jurying') return '';
      const chosen = S.items.filter(i => i.jury_slot);
      let h = '<h3>Jury check</h3>';
      h += '<p class="lst-sub" style="margin: 0 0 0.3rem;">' + (T
        ? 'Pieces you have proposed for jury. Accept them on the jury board.'
        : 'Pieces Prof. G has proposed for your jury. This is a guide; the final list is decided together.') + '</p>';
      const gaps = [];
      slots.forEach(sl => {
        const it = chosen.find(i => i.jury_slot === sl);
        if (!it) gaps.push(sl);
        h += '<div class="slot' + (it ? '' : ' empty') + '"><span class="req">' + esc(sl) + '</span><span class="piece">' +
          (it ? esc(it.title) + (it.composer ? ' (' + esc(it.composer) + ')' : '') : 'Open') + '</span></div>';
      });
      const langs = [...new Set(chosen.map(i => i.language).filter(Boolean))];
      const basic = langs.filter(l => BASIC_LANGS.includes(l));
      const notes = [];
      if (gaps.length) notes.push('Still open: ' + gaps.join('; ') + '.');
      if (o.programKey === 'MM_Vocal_Pedagogy') {
        notes.push('Languages so far: ' + (langs.length ? langs.join(', ') : 'none') + '. ' +
          (basic.length >= 2 && basic.includes('English') ? 'The two-language rule is met.' : 'Needs two basic languages, one of them English.'));
      }
      const cands = S.items.filter(i => agreement(i) === 'agree' && !i.jury_slot).length;
      if (cands) notes.push(cands === 1 ? '1 piece has a yes from both of you and is not placed yet.'
        : cands + ' pieces have a yes from both of you and are not placed yet.');
      return h + notes.map(n => '<p class="lst-sub" style="margin: 0.35rem 0 0;">' + esc(n) + '</p>').join('');
    }

    function singersHtml() {
      if (!S.singers.length && !T) return '';
      let h = '<details' + (T ? '' : ' open') + '><summary><h3 style="display: inline;">Singers to explore (' + S.singers.length + ')</h3></summary>';
      S.singers.forEach(s => {
        h += '<div class="singer"><span class="lst-title">' + esc(s.singer) + '</span>' +
          (s.origin ? ' <span class="lst-sub">' + esc(s.origin) + '</span>' : '') +
          (safeUrl(s.link) ? '<a class="lst-listen" href="' + esc(s.link) + '" target="_blank" rel="noopener">listen</a>' : '') +
          (s.sound ? '<div>' + esc(s.sound) + '</div>' : '') +
          (s.album_to_start ? '<div class="lst-sub">Start with: ' + esc(s.album_to_start) + '</div>' : '') +
          (s.pieces_to_look_for ? '<div class="lst-sub">Look for: ' + esc(s.pieces_to_look_for) + '</div>' : '') +
          (T && !o.readOnly ? '<div class="lst-actions"><button class="mini" data-act="delsinger" data-id="' + s.id + '">Delete</button></div>' : '') +
          '</div>';
      });
      if (T && !o.readOnly) {
        h += '<form class="lst-form" data-form="singer">' +
          '<input type="text" name="singer" placeholder="Singer" aria-label="Singer"><input type="text" name="origin" placeholder="From" aria-label="From">' +
          '<input type="text" name="sound" placeholder="The sound" aria-label="The sound"><input type="text" name="album_to_start" placeholder="Album to start with" aria-label="Album to start with">' +
          '<input type="text" name="pieces_to_look_for" placeholder="Pieces to look for" aria-label="Pieces to look for"><input type="url" name="link" placeholder="Link (optional)" aria-label="Link">' +
          '<button class="mini" type="submit">Add singer</button></form>';
      }
      return h + '</details>';
    }

    function settingsHtml() {
      if (!T || o.readOnly) return '';
      let h = '<details style="margin-top: 0.8rem;"><summary class="lst-sub">' + (S.open ? 'List settings' : 'Playlist and new list') + '</summary>';
      h += '<form class="lst-form" data-form="playlist">' +
        '<input type="url" class="full" name="playlist_url" placeholder="Student\'s Spotify playlist link (kept across semesters)" aria-label="Playlist link" value="' + esc(S.playlist || '') + '">' +
        '<button class="mini" type="submit">Save playlist link</button></form>';
      if (S.open) {
        h += '<form class="lst-form" data-form="settings">' +
          '<textarea class="full" name="intro" placeholder="Intro for the student">' + esc(S.open.intro || '') + '</textarea>' +
          '<textarea class="full" name="listen_for" placeholder="What to listen for (one per line)">' + esc(S.open.listen_for || '') + '</textarea>' +
          '<button class="mini" type="submit">Save settings</button>' +
          '<button class="mini" type="button" data-act="close">Close this list</button></form>';
      } else {
        h += '<form class="lst-form" data-form="create"><input type="text" name="semester" placeholder="Semester, e.g. Spring 2027" aria-label="Semester">' +
          '<button class="mini" type="submit">Start list</button></form>' +
          (S.ideas ? '<p class="lst-sub">Pieces in the ideas list move into the new list.</p>' : '');
      }
      return h + '</details>';
    }

    function render() {
      const L = S.list;
      let h = '';
      el.classList.toggle('ideas', !S.open);
      const pl = safeUrl(S.playlist) ? '<p style="margin: 0.3rem 0;"><a href="' + esc(S.playlist) + '" target="_blank" rel="noopener">' + (T ? 'Open the playlist' : 'Open your playlist') + '</a></p>'
        : (T ? '<p class="lst-sub">No playlist link yet. Add one under ' + (S.open ? 'List settings' : 'Playlist and new list') + '.</p>' : '');
      if (S.open) {
        h += '<div class="lst-top"><h2>' + esc(S.open.semester) + ' listening list</h2>' +
          '<span class="lst-progress">' + progressText() + '</span></div>';
        h += pl;
        if (S.open.intro) h += '<p class="lst-pre">' + esc(S.open.intro) + '</p>';
        if (S.open.listen_for) h += '<h3>What to listen for</h3><p class="lst-pre">' + esc(S.open.listen_for) + '</p>';
      } else {
        h += '<h2>' + (T ? 'Ideas list' : 'Pieces you would like to sing') + '</h2>';
        h += '<p class="lst-sub">' + (T
          ? 'No semester list is open. The student\'s ideas collect here and move into the next list.'
          : 'Add anything you would like to sing. Prof. G will mark each one, and your ideas carry into next semester\'s listening list.') + '</p>';
        h += pl;
      }
      h += settingsHtml();

      if (S.items.length) {
        const who = o.firstName || 'Student';
        const F = T
          ? [['all', 'List order'], ['by_t', 'Suggested by you'], ['by_s', 'Suggested by ' + who], ['agree', 'Both yes'], ['split', 'To discuss'], ['new', 'New from ' + who], ['unmarked', 'You have not marked']]
          : [['all', 'List order']].concat(S.open ? [['unheard', 'Not listened yet']] : [], [['unmarked', 'You have not marked'], ['by_t', 'Suggested by Prof. G'], ['by_s', 'Suggested by you']]);
        F.forEach(f => { f[1] = esc(f[1]); });
        h += '<div class="lst-filter">' + F.map(([k, l]) => '<button class="mini' + (S.filter === k ? ' on' : '') + '" data-act="filter" data-f="' + k + '">' + l + '</button>').join('') + '</div>';
      }
      let items = S.items;
      if (S.filter === 'agree' || S.filter === 'split') items = items.filter(i => agreement(i) === S.filter);
      else if (S.filter === 'new') items = items.filter(i => i.source === 'student' && !r(i, 'teacher').vote);
      else if (S.filter === 'unmarked') items = items.filter(i => !r(i, me).vote);
      else if (S.filter === 'unheard') items = items.filter(i => !r(i, 'student').listened);
      else if (S.filter === 'by_t') items = items.filter(i => i.source !== 'student');
      else if (S.filter === 'by_s') items = items.filter(i => i.source === 'student');

      if (!items.length) h += '<p class="lst-sub" style="margin-top: 0.8rem;">' + (S.items.length ? 'Nothing here.' : 'No pieces yet.') + '</p>';
      const cats = categories().filter(c => items.some(i => catOf(i) === c));
      // Each category is its own collapsible section. Open/closed state is kept
      // across re-renders (every mark re-renders the list).
      if (cats.length > 1) h += '<div class="lst-catbar"><button class="mini" data-act="cats" data-v="open">Open all</button><button class="mini" data-act="cats" data-v="close">Close all</button></div>';
      cats.forEach(c => {
        const list = items.filter(i => catOf(i) === c);
        // A filter opens its sections, so the matches show right away.
        const isOpen = S.openCats[catKey(c)] !== undefined ? S.openCats[catKey(c)] : (cats.length === 1 || S.filter !== 'all');
        h += '<details class="lst-cat" data-cat="' + esc(c) + '"' + (isOpen ? ' open' : '') + '><summary><span class="lst-catname">' + esc(c) + '</span>' +
          '<span class="lst-catmeta">' + catMeta(list) + '</span></summary>' + headsHtml();
        list.forEach(i => { h += rowHtml(i); });
        h += '</details>';
      });

      if (!o.readOnly && (L ? L.status === 'open' : true)) {
        h += '<h3>' + (T ? 'Add a piece' : (S.open ? 'Add a piece you found' : 'Add a piece you would like to sing')) + '</h3>' +
          '<form class="lst-form" data-form="add">' + itemFields(null, 'add') + '<button class="btn ' + (T ? 'teacher-bg' : 'student-bg') + '" type="submit">Add</button></form>';
      }
      if (S.open) h += '<div class="lst-jury">' + juryHtml() + '</div>';
      if (S.open) h += singersHtml();
      el.innerHTML = h;
    }

    async function refresh() { if (await load()) { render(); tell(); } }

    // One save at a time. A note saves when you click away from it, so a click on
    // Yes would otherwise save alongside it and put the old note back.
    let saving = Promise.resolve();
    function saveResp(itemId, patch) {
      const p = saving.then(() => writeResp(itemId, patch));
      saving = p.catch(() => {});
      return p;
    }
    async function writeResp(itemId, patch) {
      const cur = (S.resp[itemId] || {})[me] || {};
      const rec = Object.assign({ item_id: itemId, role: me, listened: !!cur.listened, sung_before: !!cur.sung_before, vote: cur.vote || null, note: cur.note || null },
        patch, { updated_at: new Date().toISOString() });
      const { data, error } = await o.sb.from('listening_responses').upsert(rec, { onConflict: 'item_id,role' }).select().single();
      if (error) { o.toast('Error: ' + error.message); return false; }
      (S.resp[itemId] = S.resp[itemId] || {})[me] = data;
      return true;
    }

    async function ensureList() {
      if (S.list) return S.list;
      const { data, error } = await o.sb.from('listening_lists').insert({ student_id: o.studentId, semester: null }).select().single();
      if (error) { o.toast('Error: ' + error.message); return null; }
      S.ideas = S.list = data;
      return data;
    }

    async function proposeForJury(item) {
      const slots = SLOTS[o.programKey];
      if (!slots) { o.toast('No jury slots are mapped for this program.'); return; }
      const taken = S.items.filter(i => i.jury_slot).map(i => i.jury_slot);
      const free = slots.filter(s => !taken.includes(s));
      const ans = prompt('Which jury slot? Open: ' + (free.join('; ') || 'none') + '\nType the slot exactly as listed.', free[0] || '');
      if (!ans) return;
      const slot = ans.trim();
      if (!slots.includes(slot)) { o.toast('That is not one of the slots.'); return; }
      const sem = S.open.semester;
      let { data: plans } = await o.sb.from('jury_plans').select('id').eq('student_id', o.studentId).eq('semester', sem);
      let planId = plans && plans[0] && plans[0].id;
      if (!planId) {
        const { data, error } = await o.sb.from('jury_plans').insert({ student_id: o.studentId, program_key: o.programKey, semester: sem, status: 'planning' }).select().single();
        if (error) { o.toast('Error: ' + error.message); return; }
        planId = data.id;
      }
      const { data: sel, error } = await o.sb.from('jury_selections').insert({
        jury_plan_id: planId, requirement_slot: slot, title: item.title, composer: item.composer || null,
        proposed_by: 'teacher', status: 'proposed' }).select().single();
      if (error) { o.toast('Error: ' + error.message); return; }
      await o.sb.from('listening_items').update({ jury_slot: slot, jury_selection_id: sel.id }).eq('id', item.id);
      o.toast('Proposed for ' + slot + '. Accept it on the jury board.');
      refresh();
    }

    async function moveToRep(item) {
      if (!confirm('Add "' + item.title + '" to the student\'s repertoire?')) return;
      const rec = { student_id: o.studentId, title: item.title, composer: item.composer || null,
        category: [item.category, approachLabel(item).toLowerCase()].filter(Boolean).join(', ') || null, status: 'assigned', assignment_type: 'short_term' };
      if (item.jury_slot) Object.assign(rec, { jury_slot: item.jury_slot, jury_semester: S.open && S.open.semester, jury_status: 'proposed', proposed_by: 'teacher' });
      const { data, error } = await o.sb.from('repertoire').insert(rec).select().single();
      if (error) { o.toast('Error: ' + error.message); return; }
      await o.sb.from('listening_items').update({ repertoire_id: data.id }).eq('id', item.id);
      o.toast('Added to repertoire.');
      refresh();
    }

    async function move(item, dir) {
      const same = S.items.filter(i => catOf(i) === catOf(item));
      const k = same.indexOf(item), j = k + dir;
      if (j < 0 || j >= same.length) return;
      const a = item.sort_order, b = same[j].sort_order;
      await o.sb.from('listening_items').update({ sort_order: b === a ? b + dir : b }).eq('id', item.id);
      await o.sb.from('listening_items').update({ sort_order: a }).eq('id', same[j].id);
      refresh();
    }

    el.addEventListener('toggle', e => {
      const d = e.target;
      if (d.classList && d.classList.contains('lst-cat')) S.openCats[catKey(d.dataset.cat)] = d.open;
    }, true);
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]');
      if (!b || b.tagName === 'TEXTAREA' || (b.tagName === 'INPUT' && b.type === 'checkbox')) return;
      const act = b.dataset.act, item = S.items.find(i => i.id === b.dataset.id);
      if (act === 'filter') { S.filter = b.dataset.f; render(); return; }
      if (act === 'cats') { el.querySelectorAll('details.lst-cat').forEach(d => { S.openCats[catKey(d.dataset.cat)] = b.dataset.v === 'open'; }); render(); return; }
      if (act === 'row') {
        const on = S.openRows[item.id] = !S.openRows[item.id];
        b.setAttribute('aria-expanded', on);
        b.closest('.lst-row').querySelector('.lst-more').hidden = !on;
        return;
      }
      if (o.readOnly) return;
      if (act === 'vote') {
        const cur = r(item, me).vote;
        if (await saveResp(item.id, { vote: cur === b.dataset.v ? null : b.dataset.v })) updateRow(item.id);
      } else if (act === 'approach' && (T || !approachLocked(item))) {
        // Clicking the student's choice confirms it; clicking your own clears it.
        const confirms = T && item.approach_by === 'student';
        const v = item.approach === b.dataset.v && !confirms ? null : b.dataset.v;
        const set = { approach: v };
        if (item.approach_by !== undefined) set.approach_by = v ? 'teacher' : null;
        const { error } = T
          ? await o.sb.from('listening_items').update(set).eq('id', item.id)
          : await o.sb.rpc('set_song_approach', { p_item: item.id, p_approach: v });
        if (error) { o.toast('Error: ' + error.message); return; }
        item.approach = v;
        const by = b.parentElement.querySelector('.ap-by'); if (by) by.remove();
        item.approach_by = v ? (T ? 'teacher' : 'student') : null;
        b.parentElement.querySelectorAll('.ap').forEach(x => { x.classList.toggle('on', x.dataset.v === v); x.setAttribute('aria-pressed', x.dataset.v === v); });
        updateRow(item.id);
      } else if (act === 'del') {
        if (!confirm('Delete "' + item.title + '" from the list?')) return;
        const { error } = await o.sb.from('listening_items').delete().eq('id', item.id);
        if (error) { o.toast('Error: ' + error.message); return; }
        o.toast('Deleted'); refresh();
      } else if (act === 'jury') proposeForJury(item);
      else if (act === 'torep') moveToRep(item);
      else if (act === 'up' || act === 'down') move(item, act === 'up' ? -1 : 1);
      else if (act === 'edit') {
        const box = el.querySelector('.lst-edit[data-for="' + item.id + '"]');
        box.innerHTML = box.innerHTML ? '' : '<form class="lst-form" data-form="edit" data-id="' + item.id + '">' + itemFields(item, 'edit') + '<button class="mini" type="submit">Save</button></form>';
      } else if (act === 'delsinger') {
        if (!confirm('Delete this singer?')) return;
        await o.sb.from('listening_singers').delete().eq('id', b.dataset.id);
        refresh();
      } else if (act === 'close') {
        if (!confirm('Close the ' + S.open.semester + ' list? The student will see the ideas box instead.')) return;
        await o.sb.from('listening_lists').update({ status: 'closed' }).eq('id', S.open.id);
        refresh();
      }
    });

    el.addEventListener('change', async e => {
      const t = e.target;
      if (o.readOnly) return;
      if (t.dataset.act === 'listened') { if (await saveResp(t.dataset.id, { listened: t.checked })) updateRow(t.dataset.id); }
      if (t.dataset.act === 'sung') { if (await saveResp(t.dataset.id, { sung_before: t.checked })) updateRow(t.dataset.id); }
      else if (t.dataset.act === 'note') { if (await saveResp(t.dataset.id, { note: t.value.trim() || null })) o.toast('Note saved'); }
    });

    el.addEventListener('submit', async e => {
      e.preventDefault();
      if (o.readOnly) return;
      const f = e.target, kind = f.dataset.form;
      if (kind === 'add') {
        const rec = readFields(f);
        if (!rec.title) { o.toast('Enter the piece.'); return; }
        const list = await ensureList(); if (!list) return;
        const note = (f.querySelector('[name="note"]') || {}).value;
        const last = S.items.length ? Math.max(...S.items.map(i => i.sort_order || 0)) : 0;
        Object.assign(rec, { list_id: list.id, source: me, sort_order: last + 10 });
        const { data, error } = await o.sb.from('listening_items').insert(rec).select().single();
        if (error) { o.toast('Error: ' + error.message); return; }
        if (note && note.trim()) await saveResp(data.id, { note: note.trim() });
        o.toast('Added'); refresh();
      } else if (kind === 'edit') {
        const rec = readFields(f);
        if (!rec.title) { o.toast('Enter the piece.'); return; }
        const { error } = await o.sb.from('listening_items').update(Object.assign(rec, { updated_at: new Date().toISOString() })).eq('id', f.dataset.id);
        if (error) { o.toast('Error: ' + error.message); return; }
        o.toast('Saved'); refresh();
      } else if (kind === 'settings') {
        const v = n => f.querySelector('[name="' + n + '"]').value.trim() || null;
        const { error } = await o.sb.from('listening_lists').update({ intro: v('intro'), listen_for: v('listen_for'), updated_at: new Date().toISOString() }).eq('id', S.open.id);
        if (error) { o.toast('Error: ' + error.message); return; }
        o.toast('Settings saved'); refresh();
      } else if (kind === 'playlist') {
        const pl = f.querySelector('[name="playlist_url"]').value.trim() || null;
        if (pl && !safeUrl(pl)) { o.toast('The playlist link should start with https://'); return; }
        const { error } = await o.sb.from('students').update({ playlist_url: pl }).eq('id', o.studentId);
        if (error) { o.toast('Error: ' + error.message); return; }
        o.toast('Playlist link saved'); refresh();
      } else if (kind === 'create') {
        const sem = f.querySelector('[name="semester"]').value.trim();
        if (!sem) { o.toast('Enter the semester.'); return; }
        const { data, error } = await o.sb.from('listening_lists').insert({ student_id: o.studentId, semester: sem, status: 'open' }).select().single();
        if (error) { o.toast('Error: ' + error.message); return; }
        if (S.ideas) {
          const left = S.items.filter(i => !i.repertoire_id);
          for (let n = 0; n < left.length; n++) {
            await o.sb.from('listening_items').update({ list_id: data.id, sort_order: (n + 1) * 10 }).eq('id', left[n].id);
          }
          if (left.length) o.toast(left.length + (left.length === 1 ? ' idea moved' : ' ideas moved') + ' into the new list');
        }
        refresh();
      } else if (kind === 'singer') {
        const v = n => f.querySelector('[name="' + n + '"]').value.trim() || null;
        if (!v('singer')) { o.toast('Enter the singer.'); return; }
        const link = v('link');
        const last = S.singers.length ? Math.max(...S.singers.map(s => s.sort_order || 0)) : 0;
        const { error } = await o.sb.from('listening_singers').insert({ list_id: S.open.id, singer: v('singer'), origin: v('origin'), sound: v('sound'),
          album_to_start: v('album_to_start'), pieces_to_look_for: v('pieces_to_look_for'), link: safeUrl(link) || null, sort_order: last + 10 });
        if (error) { o.toast('Error: ' + error.message); return; }
        refresh();
      }
    });

    // Jurying or not is set in the repertoire book; keep up with it without
    // redrawing the list, so notes being typed stay put.
    document.addEventListener('book:change', async e => {
      if (e.detail.studentId !== o.studentId || !el.isConnected || !S.items) return;
      const was = S.jury;
      await loadJury();
      if (S.jury === was) return;
      const j = el.querySelector('.lst-jury'); if (j) j.innerHTML = juryHtml();
      el.querySelectorAll('[data-act="jury"]').forEach(b => { b.hidden = S.jury === 'exempt'; });
    });

    refresh();
    return { refresh };
  }

  window.Listening = { mount, programKeyFor, SLOTS, currentList, summarize };
})();
