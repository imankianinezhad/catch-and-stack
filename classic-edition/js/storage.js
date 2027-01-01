// Classic Edition saves. Three keys of its own; nothing here touches the Endless Edition's saves.
(function () {
  const P = 'catch_stack_classic_', K = { profile: P + 'profile', settings: P + 'settings', stats: P + 'stats' };
  const OLD = 'catch-and-stack-v1', DRAFT = P + 'draft';
  const PARTS = { profile: ['nick', 'avatar', 'helpSeen'], settings: ['audio', 'difficulty'] };
  const read = k => { try { const d = JSON.parse(localStorage.getItem(k)); return d && typeof d === 'object' ? d : null; } catch { return null; } };
  CS.storage = {
    load() {
      const parts = Object.values(K).map(read);
      if (parts.some(Boolean)) return Object.assign({}, ...parts);
      const old = read(OLD); if (old) return old;             // saves from the first version of the game are carried over
      const other = read('catch_stack_endless_profile');      // same player name, read once, never written
      return other ? { nick: other.nick || '', avatar: other.avatar } : {};
    },
    save(s) {
      const out = { profile: {}, settings: {}, stats: {} };
      for (const k in s) out[PARTS.profile.includes(k) ? 'profile' : PARTS.settings.includes(k) ? 'settings' : 'stats'][k] = s[k];
      try { for (const k in K) localStorage.setItem(K[k], JSON.stringify(out[k])); } catch {}
    },
    draft(v) { try { if (v == null) return localStorage.getItem(DRAFT) || ''; localStorage.setItem(DRAFT, v); } catch {} return ''; }
  };
  CS.goHome = () => { if (parent !== window) parent.postMessage({ catchStack: 'home' }, '*'); else location.href = '../index.html'; };
})();
