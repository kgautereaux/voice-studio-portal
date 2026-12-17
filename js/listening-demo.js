// listening-demo.js: an in-memory stand-in for Supabase so the demo pages can
// run the real listening list (js/listening.js) with fictional data. Nothing
// here talks to a server; changes last until the page reloads.
(function () {
  'use strict';
  const uid = () => 'd' + Math.random().toString(36).slice(2, 10);
  const STUDENT = 'demo-student';

  const db = {
    listening_lists: [{
      id: 'L1', student_id: STUDENT, semester: 'Spring 2027', status: 'open',
      intro: 'Listen through the playlist on Spotify. Each track is a row below, in the same order. Mark each one, and bring your yeses to your lesson. We will build your jury book from them together.',
      listen_for: '1. An easy, floated sound where the head voice leads.\n2. How the singer moves through the top of the staff.\n3. Whether the piece feels like something you could learn this spring.',
      created_at: '2026-12-01T12:00:00Z',
    }],
    listening_items: [],
    listening_responses: [],
    listening_singers: [
      { id: 'S1', list_id: 'L1', singer: 'Demo Singer A', origin: 'French', sound: 'Bright, clear, spinning', album_to_start: 'Sample Album (2020)', pieces_to_look_for: 'Les chemins de l\'amour; Mandoline', sort_order: 10 },
      { id: 'S2', list_id: 'L1', singer: 'Demo Singer B', origin: 'Welsh', sound: 'Warm and plain, with an easy top', album_to_start: 'Another Sample Album (2018)', pieces_to_look_for: 'The Salley Gardens; Sure on this shining night', sort_order: 20 },
    ],
    students: [{ id: STUDENT, playlist_url: 'https://open.spotify.com/' }],
    jury_plans: [], jury_selections: [], repertoire: [],
    jury_terms: [
      { semester: 'Fall 2026', starts_on: '2026-09-01', ends_on: '2026-12-18', jury_date: '2026-12-05', makeup_date: '2027-02-10' },
      { semester: 'Spring 2027', starts_on: '2027-01-19', ends_on: '2027-05-14', jury_date: null, makeup_date: null },
    ],
    repertoire_events: [], jury_comments: [], performance_events: [],
  };
  // Fictional repertoire book. Dates are relative to today so the states stay
  // meaningful whenever the demo is opened.
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  [['R1', 'Vedrai, carino', 'W. A. Mozart (Don Giovanni)', 'performance_ready', 'in_progress'],
   ['R2', 'The Salley Gardens', 'arr. Benjamin Britten', 'performance_ready', 'in_progress'],
   ['R3', 'Mandoline', 'Claude Debussy', 'melody_text_rhythm', 'in_progress'],
   ['R4', 'Will He Like Me?', 'Jerry Bock (She Loves Me)', null, 'in_progress'],
   ['R5', 'Sure on this shining night', 'Samuel Barber', 'performance_ready', 'in_progress'],
   ['R6', 'Caro mio ben', 'Tommaso Giordani', 'performance_ready', 'shelved']]
    .forEach(([id, title, composer, learning_phase, status]) => db.repertoire.push({ id, student_id: STUDENT, title, composer, learning_phase, status, created_at: ago(120),
      sheet_music_url: ['R1', 'R3'].includes(id) ? 'https://example.com/demo-score.pdf' : null }));
  [['R1', 7], ['R1', 14], ['R1', 21], ['R2', 10], ['R3', 3], ['R3', 17], ['R5', 80], ['R6', 200]]
    .forEach(([repertoire_id, n]) => db.repertoire_events.push({ id: uid(), repertoire_id, student_id: STUDENT, event_date: ago(n), kind: 'lesson' }));
  // A recital with two pieces chosen, about two months out.
  db.performance_events.push({ id: 'E1', student_id: STUDENT, date: ago(-60), event_type: 'recital', title: 'Studio recital', location: 'Recital Hall',
    repertoire: ['Mandoline', 'The Salley Gardens'], status: 'upcoming' });
  // The studio's folder of recital recordings. The link is a placeholder.
  db.studio_links = [{ key: 'recital_recordings', label: 'All studio recital recordings', url: 'https://example.com/demo-recordings-folder' }];
  db.jury_plans.push(
    { id: 'P1', student_id: STUDENT, semester: 'Fall 2026', program_key: 'MM_Vocal_Pedagogy', status: 'planning', jury_date: '2026-12-05', outcome: 'juried' },
    { id: 'P0', student_id: STUDENT, semester: 'Spring 2026', program_key: 'MM_Vocal_Pedagogy', status: 'planning', jury_date: '2026-05-08', outcome: 'juried' },
    { id: 'P2', student_id: STUDENT, semester: 'Spring 2027', program_key: 'MM_Vocal_Pedagogy', status: 'planning', jury_date: null });
  db.jury_selections.push(
    { id: 'J1', jury_plan_id: 'P1', requirement_slot: 'Operatic aria', title: 'Vedrai, carino', status: 'accepted' },
    { id: 'J2', jury_plan_id: 'P1', requirement_slot: 'Art song 1', title: 'The Salley Gardens', status: 'accepted' },
    { id: 'J3', jury_plan_id: 'P2', requirement_slot: 'Art song 1', title: 'Mandoline', composer: 'Claude Debussy', status: 'accepted' },
    { id: 'J4', jury_plan_id: 'P2', requirement_slot: null, title: 'Will He Like Me?', status: 'proposed' });
  db.repertoire_events.push(
    { id: uid(), repertoire_id: 'R1', student_id: STUDENT, event_date: '2026-12-05', kind: 'jury', jury_plan_id: 'P1' },
    { id: uid(), repertoire_id: 'R2', student_id: STUDENT, event_date: '2026-12-05', kind: 'jury', jury_plan_id: 'P1' });
  db.jury_comments.push(
    { id: uid(), jury_plan_id: 'P1', juror: 'Demo Juror A', comment: 'Vedrai: a warm, easy line. Keep the tempo moving in the second verse.\n\nSalley Gardens: lovely plain storytelling. Let the last phrase float.', sort_order: 0 },
    { id: uid(), jury_plan_id: 'P1', juror: 'Demo Juror B', comment: 'Clear Italian and a settled breath. Explore more color in the English song.', sort_order: 1 },
    { id: uid(), jury_plan_id: 'P0', juror: 'Demo Juror C', comment: 'Bright, present sound. Pace the breath earlier in the ballads.', sort_order: 0 });
  const items = [
    ['Opera and operetta arias', 'Vedrai, carino', 'W. A. Mozart', 'Don Giovanni', 'Italian', 'Classical', 'Moderate', 'Short, tender, and in the middle of the voice. A good first Mozart aria.', 'teacher'],
    ['Opera and operetta arias', 'O mio babbino caro', 'Giacomo Puccini', 'Gianni Schicchi', 'Italian', 'Late Romantic', 'Slow', 'One long line that floats up to the top. Listen for how little effort the climb takes.', 'teacher'],
    ['French songs', "Les chemins de l'amour", 'Francis Poulenc', null, 'French', '20th c.', 'Waltz', 'A lilting waltz with an easy, singing top.', 'teacher'],
    ['French songs', 'Mandoline', 'Claude Debussy', null, 'French', 'Impressionist', 'Quick', 'Light and playful; good for quick, clear French.', 'teacher'],
    ['English and American songs', 'The Salley Gardens', 'arr. Benjamin Britten', 'Folk Song Arrangements', 'English', '20th c.', 'Slow', 'A simple folk line. Listen for a plain, warm sound.', 'teacher'],
    ['English and American songs', 'Sure on this shining night', 'Samuel Barber', null, 'English', '20th c. American', 'Moderate', 'A long, warm line over a walking piano.', 'teacher'],
    ['Mid-century musical theater', 'Will He Like Me?', 'Jerry Bock', 'She Loves Me', 'English', '1960s', 'Moderate', 'A ballad that sits in the middle and lifts gently.', 'teacher'],
    ['Mid-century musical theater', 'Vanilla Ice Cream', 'Jerry Bock', 'She Loves Me', 'English', '1960s', 'Quick', 'A coloratura showpiece in a musical. My own find.', 'student'],
  ];
  items.forEach((x, n) => db.listening_items.push({
    id: 'I' + (n + 1), list_id: 'L1', category: x[0], title: x[1], composer: x[2], work: x[3], language: x[4],
    era: x[5], tempo: x[6], why_listen: x[7], source: x[8], sort_order: (n + 1) * 10,
    approach: x[1] === 'Vanilla Ice Cream' ? 'lofted' : null,
    approach_by: x[1] === 'Vanilla Ice Cream' ? 'teacher' : null,
    spotify_url: null, recording: null, jury_slot: null, jury_selection_id: null, repertoire_id: null,
  }));
  [['I1', 'student', true, 'yes', 'Love the warmth of this one.'], ['I1', 'teacher', false, 'yes', null],
   ['I2', 'student', true, 'maybe', null], ['I2', 'teacher', false, 'no', 'Let us save this one for next year.'],
   ['I3', 'student', true, 'yes', null], ['I3', 'teacher', false, 'yes', null],
   ['I5', 'student', true, null, null], ['I6', 'teacher', false, 'yes', 'Good English song for the jury.']]
    .forEach(([item_id, role, listened, vote, note]) => db.listening_responses.push({ id: uid(), item_id, role, listened, vote, note,
      sung_before: item_id === 'I3' && role === 'student' }));

  function Q(table) {
    let rows = null, filters = [], order = null, single = false, op = 'select', payload = null, conflict = null;
    const api = {
      select() { return api; },
      eq(k, v) { filters.push(r => r[k] === v); return api; },
      in(k, vs) { filters.push(r => vs.includes(r[k])); return api; },
      is(k, v) { filters.push(r => r[k] == v); return api; },
      neq(k, v) { filters.push(r => r[k] !== v); return api; },
      order(k, o) { order = [k, o && o.ascending === false ? -1 : 1]; return api; },
      single() { single = true; return api; },
      maybeSingle() { single = true; return api; },
      limit() { return api; },
      insert(p) { op = 'insert'; payload = p; return api; },
      update(p) { op = 'update'; payload = p; return api; },
      upsert(p, o) { op = 'upsert'; payload = p; conflict = (o && o.onConflict || 'id').split(','); return api; },
      delete() { op = 'delete'; return api; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    function run() {
      const T = db[table] = db[table] || [];
      const match = r => filters.every(f => f(r));
      if (op === 'insert' || op === 'upsert') {
        const list = (Array.isArray(payload) ? payload : [payload]).map(p => {
          if (op === 'upsert') {
            const ex = T.find(r => conflict.every(k => r[k] === p[k]));
            if (ex) return Object.assign(ex, p);
          }
          const rec = Object.assign({ id: uid(), created_at: new Date().toISOString() }, p);
          T.push(rec); return rec;
        });
        rows = list;
      } else if (op === 'update') {
        rows = T.filter(match); rows.forEach(r => Object.assign(r, payload));
      } else if (op === 'delete') {
        rows = T.filter(match);
        db[table] = T.filter(r => !match(r));
        if (table === 'listening_items') db.listening_responses = db.listening_responses.filter(x => !rows.some(r => r.id === x.item_id));
      } else {
        rows = T.filter(match).map(r => Object.assign({}, r));
        if (order) rows.sort((a, b) => (a[order[0]] > b[order[0]] ? 1 : a[order[0]] < b[order[0]] ? -1 : 0) * order[1]);
      }
      return { data: single ? (rows[0] || null) : rows, error: null };
    }
    return api;
  }

  // The server functions the student page calls. Same rules as the real ones:
  // a student archives their own pieces, and identifies a song only while the
  // teacher has not.
  const rpc = async (name, p) => {
    if (name === 'archive_piece') {
      const r = db.repertoire.find(x => x.id === p.p_piece);
      if (!r) return { data: null, error: { message: 'That piece is not in your book' } };
      r.status = p.p_archived ? 'shelved' : 'in_progress';
      return { data: null, error: null };
    }
    const i = name === 'set_song_approach' && db.listening_items.find(x => x.id === p.p_item);
    if (!i || (i.approach && i.approach_by !== 'student')) return { data: null, error: { message: 'Prof. G has set this one' } };
    i.approach = p.p_approach; i.approach_by = p.p_approach ? 'student' : null;
    return { data: null, error: null };
  };
  window.ListeningDemo = { sb: { from: Q, rpc }, studentId: STUDENT, db };
})();
