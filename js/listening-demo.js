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
  };
  const items = [
    ['Opera and operetta arias', 'Vedrai, carino', 'W. A. Mozart', 'Don Giovanni', 'Italian', 'Classical', 'Moderate', 'Short, tender, and in the middle of the voice. A good first Mozart aria.', 'teacher'],
    ['Opera and operetta arias', 'O mio babbino caro', 'Giacomo Puccini', 'Gianni Schicchi', 'Italian', 'Late Romantic', 'Slow', 'One long line that floats up to the top. Listen for how little effort the climb takes.', 'teacher'],
    ['French songs', "Les chemins de l'amour", 'Francis Poulenc', null, 'French', '20th c.', 'Waltz', 'A lilting waltz with an easy, singing top.', 'teacher'],
    ['French songs', 'Mandoline', 'Claude Debussy', null, 'French', 'Impressionist', 'Quick', 'Light and playful; good for quick, clear French.', 'teacher'],
    ['English and American songs', 'The Salley Gardens', 'arr. Benjamin Britten', 'Folk Song Arrangements', 'English', '20th c.', 'Slow', 'A simple folk line. Listen for a plain, warm sound.', 'teacher'],
    ['English and American songs', 'Sure on this shining night', 'Samuel Barber', null, 'English', '20th c. American', 'Moderate', 'A long, warm line over a walking piano.', 'teacher'],
    ['Musical theater, legit', 'Will He Like Me?', 'Jerry Bock', 'She Loves Me', 'English', 'Golden Age', 'Moderate', 'A legit ballad that sits in the middle and lifts gently.', 'teacher'],
    ['Musical theater, legit', 'Vanilla Ice Cream', 'Jerry Bock', 'She Loves Me', 'English', 'Golden Age', 'Quick', 'A coloratura showpiece in a musical. My own find.', 'student'],
  ];
  items.forEach((x, n) => db.listening_items.push({
    id: 'I' + (n + 1), list_id: 'L1', category: x[0], title: x[1], composer: x[2], work: x[3], language: x[4],
    era: x[5], tempo: x[6], why_listen: x[7], source: x[8], sort_order: (n + 1) * 10,
    spotify_url: null, recording: null, jury_slot: null, jury_selection_id: null, repertoire_id: null,
  }));
  [['I1', 'student', true, 'yes', 'Love the warmth of this one.'], ['I1', 'teacher', false, 'yes', null],
   ['I2', 'student', true, 'maybe', null], ['I2', 'teacher', false, 'no', 'Let us save this one for next year.'],
   ['I3', 'student', true, 'yes', null], ['I3', 'teacher', false, 'yes', null],
   ['I5', 'student', true, null, null], ['I6', 'teacher', false, 'yes', 'Good English song for the jury.']]
    .forEach(([item_id, role, listened, vote, note]) => db.listening_responses.push({ id: uid(), item_id, role, listened, vote, note }));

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

  window.ListeningDemo = { sb: { from: Q }, studentId: STUDENT, db };
})();
