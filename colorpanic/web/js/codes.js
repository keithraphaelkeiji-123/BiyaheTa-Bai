/* COLOR PANIC: challenge codes. A code like "K7QM2X" stands for one fixed sequence of 25 challenges (made with
   CP.Sequence, so the same code gives exactly the same challenges on every phone). A player can add their score
   ("K7QM2X-1240") so a friend sees what to beat. No server and no internet: this is NOT real-time multiplayer,
   it is "play the same thing and compare". Scores in a code are on the honour system (anyone can type a number).
   Pure logic, tested in tests/logic.test.js. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const T = CP.TUNE;
  // 31 letters and digits that are hard to confuse (no 0/O, 1/I/L)
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const N = ABC.length; // 31

  // check character: a weighted sum mod 31 (a prime), so any single wrong character is always detected.
  // (The weight must not be a multiple of 31, or earlier characters would stop counting.)
  function check(body) { let h = 7; for (const ch of body) h = (h * 7 + ABC.indexOf(ch) + 1) % N; return ABC[h]; }

  CP.Codes = {
    ABC,
    // a new random code: 5 random characters + 1 check character
    create(randomInts) {
      let body = '';
      for (let i = 0; i < 5; i++) body += ABC[randomInts[i] % N];
      return body + check(body);
    },
    // a code made with the phone's secure random generator
    createRandom() {
      const a = new Uint32Array(5);
      if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(a);
      else for (let i = 0; i < 5; i++) a[i] = Math.floor(Math.random() * 4294967296);
      return this.create(a);
    },
    valid(code) { return typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code) && [...code].every(c => ABC.includes(c)) && check(code.slice(0, 5)) === code[5]; },
    // read what the player typed: "k7qm2x", "K7QM2X-1240", "Code: K7QM2X - 1240" ...  -> { code, score } or null
    parse(text) {
      if (typeof text !== 'string') return null;
      // look at every 6-character word and take the first one with a correct check character,
      // so a whole pasted message ("Enter challenge code K7QM2X-1240 ...") also works
      const re = /(?:^|[^A-Z0-9])([A-Z2-9]{6})(?![A-Z0-9])(?:\s*[-:]?\s*(\d{1,6})(?!\d))?/g;
      const t = text.toUpperCase();
      let m;
      while ((m = re.exec(t))) if (this.valid(m[1])) return { code: m[1], score: m[2] !== undefined ? Number(m[2]) : null };
      return null;
    },
    format(code, score) { return score == null ? code : code + '-' + score; },
    // difficulty of challenge i in a code: starts easy and climbs (rounds 2, 4, 6 ... up to 50)
    roundOf(i) { return Math.min(50, 2 + i * 2); },
    challenges(code) { return CP.Sequence.build('colorpanic-code-' + code, T.codeLength, i => this.roundOf(i)); },
    // remember your best and your friend's score for each code (last 20 codes)
    remember(store, code, mine, friend) {
      const e = store[code] || { best: 0, friend: null, at: 0 };
      if (mine != null && mine > e.best) e.best = mine;
      if (friend != null) e.friend = friend;
      e.at = Date.now();
      store[code] = e;
      const keys = Object.keys(store).sort((a, b) => store[b].at - store[a].at);
      keys.slice(20).forEach(k => delete store[k]);
      return e;
    },
    // compare two scores: { text, result: 'win' | 'lose' | 'tie' | 'none' }
    compare(mine, friend) {
      if (friend == null) return { result: 'none', text: CP.t('Share your code so a friend can try to beat {a}.', { a: mine }) };
      if (mine > friend) return { result: 'win', text: CP.t('You win by {d}! ({a} vs {b})', { d: mine - friend, a: mine, b: friend }) };
      if (mine < friend) return { result: 'lose', text: CP.t('Your friend wins by {d}. ({a} vs {b})', { d: friend - mine, a: mine, b: friend }) };
      return { result: 'tie', text: CP.t("It's a tie! ({a} each)", { a: mine }) };
    },
    shareText(code, score) {
      // the code comes first, so it is always the first code found when the message is pasted back (any language)
      return CP.t('{code} is my COLOR PANIC challenge code. Can you beat me? Enter it in Modes → Challenge Code.', { code: this.format(code, score) });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
