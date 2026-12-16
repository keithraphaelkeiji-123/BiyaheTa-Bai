/* COLOR PANIC: backup codes. The player's progress becomes one text code they can keep (copy it, or email it to
   themselves) and paste back later, on the same or another phone. There is no account and no server:
   - the code is made and read on the phone; nothing is uploaded by the game
   - an email address typed for "Email it to me" is only handed to the phone's own mail app; it is never saved
   - a pasted code is untrusted input: size-limited, checksum-checked, and then cleaned like any save (storage.js)
   Format: CPSAVE1.<base64url of the save as JSON>.<8 hex checksum>. Ghost runs are left out to keep codes short. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const PREFIX = 'CPSAVE1', MAX_INPUT = 200000;

  // FNV-1a, 32 bit: catches typos and cut-off codes (it is not meant as protection against editing)
  function sum(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function toB64url(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64url(s) {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  // A rough check for "looks like an email address". Only used to fill in the "To" field of the player's own mail app.
  const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9-]{1,63}(\.[A-Za-z0-9-]{1,63})+$/;

  CP.Backup = {
    PREFIX,
    make(data) {
      const copy = JSON.parse(JSON.stringify(data));
      delete copy.ghosts;   // long timelines; a restored phone simply records new ones
      const body = toB64url(JSON.stringify(copy));
      return PREFIX + '.' + body + '.' + sum(body);
    },
    /** Reads a code (also from a whole pasted email: line breaks and spaces are ignored).
        Returns { ok: true, data } with a cleaned save, or { ok: false, reason }. */
    read(text) {
      if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'empty' };
      if (text.length > MAX_INPUT) return { ok: false, reason: 'bad' };
      const flat = text.replace(/[\s­​-‍⁠﻿]/g, '');
      const m = flat.match(/CPSAVE1\.([A-Za-z0-9_-]{8,})\.([0-9a-fA-F]{8})/);
      if (!m) return { ok: false, reason: 'bad' };
      if (sum(m[1]) !== m[2].toLowerCase()) return { ok: false, reason: 'damaged' };
      let obj;
      try { obj = JSON.parse(fromB64url(m[1])); } catch (e) { return { ok: false, reason: 'damaged' }; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !obj.stats || typeof obj.stats !== 'object') return { ok: false, reason: 'bad' };
      const data = CP.Storage.fromObject(obj);
      data.firstRun = false;
      return { ok: true, data };
    },
    summary(data) {
      return { level: data.stats.level, best: data.stats.bestScore, games: data.stats.games, trophies: data.achievements.length };
    },
    validEmail(s) { return typeof s === 'string' && s.length <= 254 && EMAIL.test(s.trim()); },
    /** A mailto: link that opens the player's own mail app with the code. The game sends nothing itself. */
    mailto(email, code) {
      const to = this.validEmail(email) ? encodeURIComponent(email.trim()).replace(/%40/g, '@') : '';
      const subject = CP.t('My COLOR PANIC backup');
      const body = CP.t('Keep this email. To restore: COLOR PANIC → Settings → Backup → paste the code below → RESTORE.') + '\n\n' + code + '\n';
      return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
