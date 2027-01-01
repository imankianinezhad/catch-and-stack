// What happens to the objects of a fallen stack: they topple, spin, bounce, and break on the floor.
(function () {
  const rnd = (a, b) => a + Math.random() * (b - a);
  class Debris {
    constructor(onImpact) { this.list = []; this.onImpact = onImpact; this.sounds = 0; }
    clear() { this.list = []; }
    // items: positions from the stack, dir: side it falls to, height: full stack height
    topple(items, dir, height, theme, wrong) {
      const max = 40, skip = Math.ceil(items.length / max);
      items.forEach((p, i) => {
        if (i % skip) return; const it = p.it, d = theme.objects[it.type], up = Math.min(1, (p.h || 1) / Math.max(1, height));
        // the top moves fastest, like a real falling tower; a wrong object knocks the stack outwards instead
        const swing = wrong ? rnd(-190, 190) : dir * (30 + 300 * up) + rnd(-45, 45);
        this.list.push({ kind: it.kind, type: it.type, d, x: p.x, y: p.y, w: it.w, h: it.h, count: it.count, vx: swing / (0.8 + 0.2 * it.mass), vy: wrong ? rnd(-330, -90) : -rnd(20, 150) * (0.4 + up), r: p.r, vr: (wrong ? rnd(-9, 9) : dir * rnd(1.5, 5.5)) / Math.sqrt(0.6 + 0.4 * it.mass), age: 0, hits: 0, life: 3.2 });
      });
    }
    step(dt, sim) {
      this.sounds = Math.max(0, this.sounds - dt); const floor = sim.floorY, hero = sim.hero.x, head = sim.baseY + 26;
      for (const b of this.list) {
        b.age += dt; b.vy += 1250 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
        if (b.x < 10 && b.vx < 0 || b.x > sim.W - 10 && b.vx > 0) b.vx *= -0.5;
        if (!b.bonk && b.vy > 0 && Math.abs(b.x - hero) < 32 && b.y > head && b.y < head + 24) { b.bonk = true; b.vy *= -0.35; b.vx += (b.x < hero ? -1 : 1) * 130; b.vr *= -1; }
        const c = Math.abs(Math.cos(b.r)), s = Math.abs(Math.sin(b.r)), ext = (c * b.h + s * b.w) / 2;
        if (b.y + ext < floor || b.vy <= 0) continue;
        const power = b.vy, block = b.kind !== 'item'; b.y = floor - ext; b.hits++;
        const broke = !block && power > b.d.breakAt && (b.d.breakAt < 200 || b.hits > 1 || Math.random() < 0.6);
        if (power > 70) this.onImpact(b, power, broke);
        if (broke) { b.gone = true; continue; }
        b.vy *= -(block ? 0.3 : b.d.bounce); b.vx *= 0.72; if (power < 90) b.vy = 0;
        b.vr = b.vx / Math.max(18, b.w * 0.5) + (power > 120 ? rnd(-3, 3) : 0);      // round things roll on
        if (power < 120) { const flat = Math.round(b.r / Math.PI) * Math.PI; b.r += (flat - b.r) * 0.25; b.vr *= 0.5; }
      }
      this.list = this.list.filter(b => !b.gone && b.age < b.life);
    }
  }
  CS.Debris = Debris;
})();
