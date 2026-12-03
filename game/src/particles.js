// Particles: confetti bursts when a word is woven, sparkles on a knot,
// and a soft floating mote background on the menu.
export function createParticles() {
  const list = [];
  return {
    burst(x, y, color, n = 26) {
      for (let i = 0; i < n; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 220;
        list.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          life: 0.7 + Math.random() * 0.5,
          age: 0,
          size: 3 + Math.random() * 5,
          color,
          spin: (Math.random() - 0.5) * 10,
          rot: Math.random() * Math.PI,
        });
      }
    },
    sparkle(x, y) {
      for (let i = 0; i < 10; i += 1) {
        list.push({
          x: x + (Math.random() - 0.5) * 40,
          y: y + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 30,
          vy: -20 - Math.random() * 40,
          life: 0.5 + Math.random() * 0.4,
          age: 0,
          size: 2 + Math.random() * 3,
          color: '#ffe066',
          spin: 0,
          rot: 0,
        });
      }
    },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) { list.splice(i, 1); continue; }
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
      }
    },
    draw(ctx) {
      for (const p of list) {
        const a = 1 - p.age / p.life;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        ctx.restore();
      }
    },
    clear() {
      list.length = 0;
    },
  };
}
