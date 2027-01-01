// Endless Edition saves. Four keys of its own; nothing here touches the Classic Edition's saves.
(function () {
  const P = 'catch_stack_endless_', DRAFT = P + 'draft', PARTS = ['profile', 'settings', 'stats', 'progress'];
  const read = k => { try { const d = JSON.parse(localStorage.getItem(k)); return d && typeof d === 'object' ? d : null; } catch { return null; } };
  const DEFAULTS = {
    profile: { nick: '', avatar: 'cat', helpSeen: false, seen: {} }, settings: { audio: {}, shake: true },
    stats: { best: 0, bestHeight: 0, bestMult: 1, games: 0, total: 0, items: 0, supers: 0, golds: 0, collapses: 0, milestones: {} }, progress: { level: 1, xp: 0 }
  };
  CS.storage = {
    load() {
      const out = {}; for (const p of PARTS) out[p] = Object.assign({}, DEFAULTS[p], read(P + p));
      if (!out.profile.nick) { const o = read('catch_stack_classic_profile') || read('catch-and-stack-v1'); if (o && o.nick) { out.profile.nick = String(o.nick).slice(0, 14); out.profile.avatar = o.avatar; } }   // same player name, read once, never written
      return out;
    },
    save(s, part) { try { for (const p of part ? [part] : PARTS) localStorage.setItem(P + p, JSON.stringify(s[p])); } catch {} },
    draft(v) { try { if (v == null) return localStorage.getItem(DRAFT) || ''; localStorage.setItem(DRAFT, v); } catch {} return ''; }
  };
  CS.goHome = () => { if (parent !== window) parent.postMessage({ catchStack: 'home' }, '*'); else location.href = '../index.html'; };
})();
