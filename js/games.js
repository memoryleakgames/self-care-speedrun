/* Self-Care Speedrun – the microgames. Each one is a small module:
     { id, verb: "tap"|"hold"|"swipe"|"dont", dur (game seconds; the engine runs game time k times faster as the run
       speeds up), bg + decor colour keys, init(s), update(s, dt, inp), timeout(s) -> "win"|"fail", draw(ctx, s, rt),
       bot(s, look) -> { tap, down, swipe } for the demo and tools/sim.js }
   inp = { tap: presses this frame, down: held, released: let go this frame, swipe: "L"|"R"|"U"|"D"|null, any }.
   The engine fails a Don't game on any press, and calls timeout() when time runs out (default: Don't wins, the rest fail).
   Set s.result = "win" | "fail" to end early. Positions are functions of s.t where possible, so bots can look ahead.
   Scenes draw in a 100x100 square; words come from SCS.TEXT. */
(function () {
  "use strict";
  const SCS = (window.SCS = window.SCS || {});
  const D = SCS.D, c = D.col;
  const TX = SCS.TEXT.scene;
  const TAU = Math.PI * 2;
  const sfx = function (n, a) { if (SCS.sound && !SCS.silent) SCS.sound.fx(n, a); };
  const pick = function (s, arr) { return arr[Math.floor(s.rng() * arr.length)]; };
  const DIRS = ["L", "R", "U", "D"];
  const OPP = { L: "R", R: "L", U: "D", D: "U" };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const ease = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function shakeX(s) { return s.result === "fail" && s.after < 0.4 ? Math.sin(s.after * 60) * 2 * (1 - s.after / 0.4) : 0; }

  const G = {};

  // ---------------- TAP ----------------
  G.drink = {
    verb: "tap", dur: 4.4, bg: "sky", decor: ["skyD", "lav"],
    init: function (s) { s.need = s.hard ? 12 : 9; s.taps = 0; s.lastTap = -9; },
    update: function (s, dt, inp) {
      if (inp.tap) { s.taps += inp.tap; s.lastTap = s.t; sfx("glug", s.taps / s.need); if (s.taps >= s.need) s.result = "win"; }
    },
    bot: function () { return { tap: true }; },
    draw: function (ctx, s, rt) {
      const f = 1 - Math.min(1, s.taps / s.need);
      // Face, mouth open
      const fx = 30, fy = 74;
      D.blob(ctx, fx, fy, 24, c("peach"), 1, rt, 0.03);
      D.face(ctx, fx + 2, fy - 4, 20, s.result === "fail" ? "sad" : "happy");
      D.ellipse(ctx, fx + 9, fy + 6, 6, s.t - s.lastTap < 0.15 ? 6 : 4.5, c("plum"));
      // Bottle, neck pointing down-left at the mouth
      const L = s.hard ? 66 : 54, Wd = s.hard ? 26 : 22;
      ctx.save(); ctx.translate(64, 38); ctx.rotate(2.45 + Math.sin(rt * 8) * 0.02 * (s.t - s.lastTap < 0.2 ? 3 : 1));
      D.fillRR(ctx, -L / 2, -Wd / 2, L, Wd, 8, c("white", 0.85));
      // water toward the neck (+x end)
      ctx.save(); D.rr(ctx, -L / 2, -Wd / 2, L, Wd, 8); ctx.clip();
      ctx.fillStyle = c("skyD"); ctx.fillRect(L / 2 - f * L, -Wd / 2, f * L, Wd);
      ctx.restore();
      D.fillRR(ctx, L / 2 - 2, -6, 9, 12, 3, c("white", 0.9));
      D.fillRR(ctx, L / 2 + 6, -5, 4, 10, 2, c("mintD"));
      D.fillRR(ctx, -L / 2 + 10, -Wd / 2 + 4, L * 0.35, Wd - 8, 3, c("mint"));
      if (s.hard) D.text(ctx, "2L", -L / 2 + 10 + L * 0.175, 0, 7, 800, c("plum"));
      ctx.restore();
      // stream
      if (s.t - s.lastTap < 0.25 && f > 0) for (let i = 0; i < 4; i++) {
        const k = ((rt * 4 + i / 4) % 1);
        D.circle(ctx, 52 - k * 12, 54 + k * 18, 2.2, c("skyD"));
      }
      // progress dots
      for (let i = 0; i < s.need; i++) D.circle(ctx, 50 - (s.need - 1) * 2.4 + i * 4.8, 94, 1.5, i < s.taps ? c("plum") : c("plum", 0.2));
    }
  };

  G.grass = {
    verb: "tap", dur: 4, bg: "butter", decor: ["peach", "mint"],
    init: function (s) {
      s.period = 2.0; s.ph = s.rng() * TAU; s.pw = s.hard ? 17 : 22; s.px = 28 + s.rng() * 44; s.tapX = null;
    },
    handX: function (s, t) { return 50 + 38 * Math.sin(TAU * t / s.period + s.ph); },
    patch: function (s, t) { return s.hard ? clamp(s.px + 14 * Math.sin(t * 1.9), 14, 86) : s.px; },
    update: function (s, dt, inp) {
      if (!inp.tap) return;
      const hx = G.grass.handX(s, s.t), px = G.grass.patch(s, s.t);
      s.tapX = hx; s.tapP = px;
      if (Math.abs(hx - px) <= s.pw / 2 + 1.5) { s.result = "win"; sfx("grass"); } else s.result = "fail";
    },
    bot: function (s, look) {
      const t = s.t + look;
      return { tap: Math.abs(G.grass.handX(s, t) - G.grass.patch(s, t)) < s.pw * 0.28 };
    },
    draw: function (ctx, s, rt) {
      // city
      [[8, 30, 14], [24, 18, 12], [40, 36, 10], [62, 22, 14], [80, 32, 12], [94, 24, 10]].forEach(function (b, i) {
        D.fillRR(ctx, b[0] - b[2] / 2, b[1], b[2], 70, 2, c(i % 2 ? "lav" : "stone"));
        for (let y = b[1] + 5; y < 60; y += 7) D.fillRR(ctx, b[0] - 2.5, y, 5, 3, 1, c("white", 0.5));
      });
      // concrete
      D.fillRR(ctx, -60, 66, 220, 60, 0, c("stone"));
      D.line(ctx, [20, 72, 26, 78, 24, 84], 0.8, c("stoneD")); D.line(ctx, [74, 70, 70, 80], 0.8, c("stoneD"));
      const fixed = s.result ? s.tapP : G.grass.patch(s, s.t);
      const px = fixed == null ? G.grass.patch(s, s.t) : fixed;
      D.fillRR(ctx, px - s.pw / 2, 66, s.pw, 10, 3, c("mintD"));
      for (let x = px - s.pw / 2 + 1.5; x < px + s.pw / 2; x += 2.6) {
        const sway = Math.sin(rt * 3 + x) * 0.8;
        D.line(ctx, [x, 67, x + sway, 61 - (x * 7 % 3)], 1.3, c("mintD"));
      }
      // hand from the top
      const hx = s.result ? s.tapX : G.grass.handX(s, s.t);
      const down = s.result ? Math.min(1, s.after * 6) : 0;
      const tipY = 48 + down * 14 + Math.sin(rt * 5) * 0.6;
      const sx = shakeX(s);
      ctx.save(); ctx.translate(hx + sx, 0);
      D.fillRR(ctx, -6, -20, 12, tipY - 6 + 20, 5, c("peach"));
      D.fillRR(ctx, -8, tipY - 16, 16, 12, 6, c("peach"));
      D.fillRR(ctx, -1.8, tipY - 8, 3.6, 9, 1.8, c("peachD"));
      ctx.restore();
      if (s.result === "win") for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU, r = 6 + s.after * 20;
        D.circle(ctx, hx + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.5, 1.5 * (1 - Math.min(1, s.after * 2)), c("mintD"));
      }
    }
  };

  G.grateful = {
    verb: "tap", dur: 4, bg: "peach", decor: ["rose", "butter"],
    init: function (s) {
      s.slot = s.hard ? 0.36 : 0.52;
      const n = Math.ceil(s.dur / s.slot) + 3, goods = SCS.TEXT.scene.grateful.good, bads = SCS.TEXT.scene.grateful.bad;
      s.items = [];
      let lastGood = -9;
      for (let i = 0; i < n; i++) {
        const good = i > 0 && (i - lastGood >= 3 ? s.rng() < 0.7 : (i - lastGood > 1 && s.rng() < 0.3));
        if (good) lastGood = i;
        s.items.push({ good: good, txt: good ? pick(s, goods) : pick(s, bads) });
      }
    },
    cur: function (s, t) { return s.items[Math.max(0, Math.floor(t / s.slot))] || s.items[0]; },
    update: function (s, dt, inp) {
      if (!inp.tap) return;
      s.hit = Math.floor(s.t / s.slot);
      if (G.grateful.cur(s, s.t).good) { s.result = "win"; sfx("sparkle"); } else s.result = "fail";
    },
    bot: function (s, look) {
      const t = s.t + look, i = Math.floor(t / s.slot), frac = t / s.slot - i;
      return { tap: G.grateful.cur(s, t).good && frac > 0.12 && frac < 0.8 };
    },
    draw: function (ctx, s) {
      const sx = shakeX(s);
      ctx.save(); ctx.translate(sx, 0);
      D.fillRR(ctx, 10, 12, 80, 78, 6, c("cream"));
      D.fillRR(ctx, 48.5, 12, 3, 78, 0, c("peach", 0.6));
      for (let y = 30; y < 88; y += 7) D.line(ctx, [14, y, 86, y], 0.4, c("sky"));
      D.fitText(ctx, TX.grateful.heading, 50, 22, 6, 700, c("plum"), 72);
      const i = s.result ? s.hit : Math.floor(s.t / s.slot);
      const frac = s.result ? 0.5 : s.t / s.slot - i;
      ctx.save(); D.rr(ctx, 14, 36, 72, 34, 8); ctx.clip();
      D.fillRR(ctx, 14, 36, 72, 34, 8, c("white"));
      const yOff = (1 - ease(Math.min(1, frac * 4))) * -16;
      const prev = s.items[i - 1], cur = s.items[i] || s.items[0];
      if (prev && frac < 0.25) D.fitText(ctx, prev.txt, 50, 53 + yOff + 16, 8, 800, c("plum", 0.5), 66);
      D.fitText(ctx, cur.txt, 50, 53 + yOff, 9, 800, c("plum"), 66);
      ctx.restore();
      if (s.result === "win") D.text(ctx, "♥", 78, 40, 10, 800, c("roseD"));
      if (s.result === "fail") D.line(ctx, [20, 53, 80, 53], 1.5, c("roseD"));
      D.line(ctx, [22, 80, 40, 80], 0.8, c("plum", 0.4)); D.line(ctx, [60, 80, 78, 80], 0.8, c("plum", 0.4));
      ctx.restore();
    }
  };

  G.sleep = {
    verb: "tap", dur: 4, bg: "lav", decor: ["lavD", "sky"],
    V: 50,
    init: function (s) {
      s.sheep = [];
      let tc = 0.95;
      const hes = s.hard ? 1 + Math.floor(s.rng() * 2) : -1;
      for (let i = 0; i < 3; i++) {
        if (i === hes) tc += 0.5;
        s.sheep.push({ tc: tc, hes: i === hes, counted: false });
        tc += 1.1;
      }
      s.dur = tc - 1.1 + 0.6;
    },
    x: function (s, sh, t) {
      const V = G.sleep.V;
      if (sh.hes) {
        const stopEnd = sh.tc - 14 / V, stopStart = stopEnd - 0.5;
        if (t >= stopStart && t <= stopEnd) return 36;
        if (t < stopStart) return 36 + (t - stopStart) * V;
      }
      return 50 + (t - sh.tc) * V;
    },
    update: function (s, dt, inp) {
      const self = G.sleep;
      if (inp.tap) {
        const sh = s.sheep.find(function (q) { return !q.counted && Math.abs(self.x(s, q, s.t) - 50) < 11; });
        if (sh) { sh.counted = true; sfx("baa", s.sheep.filter(function (q) { return q.counted; }).length); }
        else { s.result = "fail"; return; }
        if (s.sheep.every(function (q) { return q.counted; })) { s.result = "win"; return; }
      }
      if (s.sheep.some(function (q) { return !q.counted && self.x(s, q, s.t) > 61; })) s.result = "fail";
    },
    timeout: function (s) { return s.sheep.every(function (q) { return q.counted; }) ? "win" : "fail"; },
    bot: function (s, look) {
      const t = s.t + look;
      return { tap: s.sheep.some(function (q) { return !q.counted && Math.abs(G.sleep.x(s, q, t) - 50) < 4; }) };
    },
    draw: function (ctx, s, rt) {
      D.circle(ctx, 82, 18, 8, c("cream")); D.circle(ctx, 86, 15, 7, c("lav"));
      [[12, 12], [30, 22], [56, 10], [70, 28], [20, 36]].forEach(function (p, i) { D.circle(ctx, p[0], p[1], 0.8 + (Math.sin(rt * 2 + i) + 1) * 0.3, c("cream")); });
      D.ellipse(ctx, 50, 104, 90, 34, c("mintD"));
      // fence
      [44, 56].forEach(function (x) { D.fillRR(ctx, x - 1.5, 60, 3, 16, 1, c("butterD")); });
      D.fillRR(ctx, 40, 63, 20, 2.6, 1, c("butterD")); D.fillRR(ctx, 40, 69, 20, 2.6, 1, c("butterD"));
      s.sheep.forEach(function (q) {
        const x = G.sleep.x(s, q, s.t);
        if (x < -20 || x > 120) return;
        const d = Math.abs(x - 50);
        let y = 70 - (d < 16 ? Math.cos(d / 16 * Math.PI / 2) * 16 : 0);
        if (q.hes && x === 36) y = 70 - Math.abs(Math.sin(rt * 9)) * 2;
        // sheep
        [[-4, 0], [0, -2.5], [4, 0], [0, 2], [-2, -1], [2, 1]].forEach(function (o) { D.circle(ctx, x + o[0], y + o[1] - 4, 4.4, c("cream")); });
        D.ellipse(ctx, x + 6.5, y - 5, 2.6, 3.2, c("plum"));
        D.line(ctx, [x - 3, y, x - 3, y + 4], 1.2, c("plum")); D.line(ctx, [x + 3, y, x + 3, y + 4], 1.2, c("plum"));
        if (q.counted) D.text(ctx, "✓", x, y - 14, 6, 800, c("plum"));
      });
      const n = s.sheep.filter(function (q) { return q.counted; }).length;
      D.text(ctx, n ? n + "…" : "", 18, 88, 9, 800, c("cream"));
      if (s.result === "win") D.text(ctx, "Zzz", 50 + s.after * 10, 40 - s.after * 16, 9, 800, c("cream"));
    }
  };

  // ---------------- HOLD ----------------
  G.water = {
    verb: "hold", dur: 4, bg: "mint", decor: ["mintD", "butter"],
    init: function (s) {
      s.level = 0; s.rate = 0.38; s.cactus = s.hard && s.rng() < 0.5;
      s.band = s.cactus ? [0.14, 0.32] : s.hard ? [0.63, 0.79] : [0.58, 0.82];
    },
    update: function (s, dt, inp) {
      s.pouring = inp.down;
      if (inp.down) {
        s.level += s.rate * dt; sfx("pour");
        if (s.level > s.band[1]) { s.result = "fail"; sfx("splash"); }
      }
      if (inp.released && s.level >= s.band[0] && s.level <= s.band[1]) s.result = "win";
    },
    bot: function (s, look) { return { down: s.level + s.rate * look < (s.band[0] + s.band[1]) / 2 }; },
    draw: function (ctx, s, rt) {
      const mood = s.result === "win" ? "happy" : s.result === "fail" ? "sad" : "calm";
      // plant
      if (s.cactus) {
        D.fillRR(ctx, 42, 34, 16, 34, 8, c("mintD"));
        D.fillRR(ctx, 32, 44, 8, 14, 4, c("mintD")); D.fillRR(ctx, 60, 40, 8, 14, 4, c("mintD"));
        D.circle(ctx, 50, 33, 3, c("rose"));
      } else {
        const sway = Math.sin(rt * 1.5) * 0.08 + (s.result === "fail" ? 0.5 : 0);
        [[-0.7, 20], [-0.2, 26], [0.35, 24], [0.9, 18]].forEach(function (lf) {
          ctx.save(); ctx.translate(50, 66); ctx.rotate(lf[0] + sway * (lf[0] > 0 ? 1 : -1));
          D.ellipse(ctx, 0, -lf[1] / 2, 5, lf[1] / 2, c("mintD")); ctx.restore();
        });
      }
      // pot
      ctx.beginPath(); ctx.moveTo(34, 64); ctx.lineTo(66, 64); ctx.lineTo(62, 90); ctx.lineTo(38, 90); ctx.closePath();
      ctx.fillStyle = c("peachD"); ctx.fill();
      D.fillRR(ctx, 32, 62, 36, 6, 2, c("peachD"));
      D.fillRR(ctx, 34, 62, 32, 3, 1.5, c("plum", 0.2 + Math.min(0.5, s.level * 0.6)));
      D.face(ctx, 50, 77, 8, mood, c("plum"));
      // gauge
      const gx = 80, gy = 30, gh = 56;
      D.fillRR(ctx, gx - 4, gy, 8, gh, 4, c("white", 0.8));
      D.fillRR(ctx, gx - 6, gy + gh * (1 - s.band[1]), 12, gh * (s.band[1] - s.band[0]), 2, c("butterD", 0.85));
      const lv = Math.min(1, s.level);
      D.fillRR(ctx, gx - 2.5, gy + gh * (1 - lv), 5, gh * lv, 2.5, c("skyD"));
      // can
      const tilt = s.pouring ? -0.55 : 0;
      ctx.save(); ctx.translate(22, 30); ctx.rotate(tilt);
      D.fillRR(ctx, -10, -7, 18, 14, 4, c("skyD"));
      D.line(ctx, [8, 2, 18, -6], 3, c("skyD"));
      D.arcLine(ctx, -1, -7, 6, Math.PI, TAU, 2, c("skyD"));
      ctx.restore();
      if (s.pouring) for (let i = 0; i < 5; i++) {
        const k = (rt * 3 + i / 5) % 1;
        D.circle(ctx, 36 + k * 6, 30 + k * 32, 1.4, c("skyD"));
      }
    }
  };

  G.breathe = {
    verb: "hold", bg: "sky", decor: ["skyD", "mint"],
    init: function (s) {
      s.g0 = 0.4; s.tp = s.hard ? 1.7 + s.rng() * 1.1 : 2.2; s.pauseAt = s.hard ? s.g0 + (s.tp - s.g0) * 0.45 : -1;
      s.dur = s.tp + 0.75; s.held = 0;
    },
    r: function (s, t) {
      if (t < s.g0) return 14;
      if (t <= s.tp) {
        let x = (t - s.g0) / (s.tp - s.g0);
        if (s.pauseAt > 0) { const pa = (s.pauseAt - s.g0) / (s.tp - s.g0); if (x > pa) x = pa + Math.max(0, (x - pa - 0.15)) / (0.85 - pa) * (1 - pa); x = Math.min(1, x); }
        return 14 + 26 * ease(x);
      }
      return 40 - 26 * ease((t - s.tp) / 1.2);
    },
    update: function (s, dt, inp) {
      if (inp.down) s.held += dt;
      if (inp.released) {
        if (s.t >= s.tp - 0.28 && s.t <= s.tp + 0.32 && s.held > 0.35) { s.result = "win"; sfx("sigh"); }
        else if (s.held > 0.05) s.result = "fail";
      }
      if (s.t > s.tp + 0.32 && !s.result) s.result = "fail";
    },
    bot: function (s, look) { const t = s.t + look; return { down: t >= s.g0 - 0.1 && t < s.tp }; },
    draw: function (ctx, s, rt) {
      const r = G.breathe.r(s, s.t);
      const near = Math.abs(s.t - s.tp) < 0.3;
      D.circle(ctx, 50, 52, 44, c("white", 0.25));
      D.arcLine(ctx, 50, 52, 40, 0, TAU, near ? 2.6 : 1.2, near ? c("butterD") : c("white", 0.9));
      D.circle(ctx, 50, 52, r + 4, c("mint", 0.5));
      D.circle(ctx, 50, 52, r, c("mintD"));
      D.face(ctx, 50, 52, Math.max(10, r * 0.6), s.result === "fail" ? "sad" : s.t < s.tp + 0.05 ? "sleep" : "happy", c("plum"));
      const label = s.t < s.g0 ? "" : s.t < s.tp - 0.28 ? "in…" : s.t <= s.tp + 0.32 ? "and out" : "out…";
      D.text(ctx, label, 50, 92, 7, 700, c("plum"));
    }
  };

  G.bath = {
    verb: "hold", dur: 4, bg: "rose", decor: ["roseD", "sky"],
    init: function (s) { s.level = 0; s.h = 0; s.target = 0.66; },
    rate: function (s) { const r = 0.15 + 0.35 * s.h; return s.hard ? r * (1 + 0.7 * Math.sin(s.h * 9)) : r; },
    update: function (s, dt, inp) {
      s.running = inp.down;
      if (inp.down) {
        s.h += dt; s.level += Math.max(0.03, G.bath.rate(s)) * dt; sfx("tap");
        if (s.level >= 1) { s.level = 1; s.result = "fail"; sfx("splash"); }
      }
      if (inp.released && s.level >= s.target) { s.result = "win"; sfx("sparkle"); }
    },
    bot: function (s, look) { return { down: s.level + Math.max(0.03, G.bath.rate(s) + 0.35 * look) * look < 0.84 }; },
    draw: function (ctx, s, rt) {
      for (let x = -40; x < 140; x += 12) for (let y = 0; y < 60; y += 12) D.fillRR(ctx, x + 1, y + 1, 10, 10, 2, c("white", 0.18));
      // tap
      D.fillRR(ctx, 14, 30, 16, 5, 2.5, c("stoneD")); D.fillRR(ctx, 26, 30, 5, 12, 2.5, c("stoneD"));
      if (s.running) { const w = 2 + (s.hard ? Math.abs(Math.sin(s.h * 9)) * 2 : 0.5); D.fillRR(ctx, 28.5 - w / 2, 42, w, 56 - 42 + (1 - s.level) * 20, w / 2, c("skyD", 0.8)); }
      // tub
      const top = 56, bot = 88;
      D.fillRR(ctx, 10, top - 3, 80, 6, 3, c("white"));
      ctx.save(); D.rr(ctx, 12, top, 76, bot - top, 14); ctx.clip();
      D.fillRR(ctx, 12, top, 76, bot - top, 14, c("cream"));
      const wy = bot - (bot - top) * s.level;
      ctx.fillStyle = c("sky"); ctx.fillRect(12, wy, 76, bot - wy);
      const nb = Math.floor(s.level * 14);
      for (let i = 0; i < nb; i++) D.circle(ctx, 18 + (i * 37 % 64), wy - 1 + Math.sin(rt * 2 + i) * 0.6, 3 + (i % 3), c("white", 0.9));
      ctx.restore();
      // target line
      const ty = bot - (bot - top) * s.target;
      for (let x = 16; x < 86; x += 6) D.line(ctx, [x, ty, x + 3, ty], 0.8, c("roseD"));
      // duck
      const dy = Math.min(wy, bot - 4) - 3 + Math.sin(rt * 2) * 0.6;
      D.ellipse(ctx, 66, dy, 6, 4, c("butterD")); D.circle(ctx, 70, dy - 5, 3.2, c("butterD"));
      D.ellipse(ctx, 73.5, dy - 4.6, 1.8, 1, c("peachD")); D.circle(ctx, 70.8, dy - 5.8, 0.6, c("plum"));
      D.fillRR(ctx, 22, bot, 4, 6, 2, c("white")); D.fillRR(ctx, 74, bot, 4, 6, 2, c("white"));
      if (s.result === "fail") for (let i = 0; i < 8; i++) D.circle(ctx, 8 + i * 12, top - 2 + (s.after * 30 * ((i % 3) + 1)) % 30, 2, c("skyD"));
    }
  };

  G.snooze = {
    verb: "hold", dur: 3.6, bg: "lav", decor: ["sky", "lavD"],
    init: function (s) { s.started = false; s.textAt = s.hard ? 1.1 + s.rng() * 1.2 : -1; sfx("alarm"); },
    update: function (s, dt, inp) {
      if (inp.down && !s.started) { s.started = true; sfx("click"); }
      if (s.started && !inp.down) { s.result = "fail"; sfx("alarm"); }
      if (!s.started && s.t > 1.2) { s.result = "fail"; sfx("alarm"); }
      if (s.textAt > 0 && s.t >= s.textAt && !s.pinged) { s.pinged = true; sfx("ping"); }
    },
    timeout: function (s) { return s.started ? "win" : "fail"; },
    bot: function () { return { down: true }; },
    draw: function (ctx, s, rt) {
      const ringing = !s.started || s.result === "fail";
      // bed
      D.fillRR(ctx, 6, 60, 70, 30, 6, c("skyD"));
      D.fillRR(ctx, 6, 52, 22, 14, 6, c("white"));
      D.blob(ctx, 22, 50, 9, c("peach"), 2, rt, 0.02);
      D.face(ctx, 22, 51, 7, s.result === "fail" ? "panic" : "sleep");
      D.fillRR(ctx, 20, 58, 58, 26, 8, c("sky"));
      // bedside + alarm
      D.fillRR(ctx, 78, 62, 20, 28, 3, c("butterD"));
      const wob = ringing ? Math.sin(rt * 40) * 0.12 : 0;
      ctx.save(); ctx.translate(88, 50); ctx.rotate(wob);
      D.circle(ctx, 0, 0, 10, c("peachD")); D.circle(ctx, 0, 0, 7.5, c("cream"));
      D.line(ctx, [0, 0, 0, -5], 1, c("plum")); D.line(ctx, [0, 0, 3.5, 1], 1, c("plum"));
      D.fillRR(ctx, -5, -14, 10, 4, 2, s.started && !s.result ? c("plum") : c("butterD"));
      ctx.restore();
      if (ringing) [0, 1].forEach(function (i) { D.arcLine(ctx, 88, 50, 14 + i * 4 + (rt * 20 % 4), -2.4, -0.7, 1, c("plum", 0.6)); });
      if (s.started && !s.result) {
        D.fillRR(ctx, 84, 22, 8, 16, 4, c("peach"));
        D.text(ctx, "z", 64 + Math.sin(rt * 2) * 2, 36 - (rt * 6 % 10), 6, 800, c("plum", 0.7));
      }
      if (s.textAt > 0 && s.t >= s.textAt) {
        D.phone(ctx, 52, 30, 14, 22, -0.1, 3, c("sky"));
        D.fillRR(ctx, 30, 12, 36, 10, 5, c("white"));
        D.fitText(ctx, TX.snoozeText, 48, 17, 5, 700, c("plum"), 32);
      }
    }
  };

  // ---------------- SWIPE ----------------
  G.putdown = {
    verb: "swipe", dur: 3.2, bg: "butter", decor: ["peach", "butterD"],
    init: function (s) {
      s.dir = pick(s, DIRS); s.flipAt = s.hard ? 1.25 + s.rng() * 0.4 : 99;
      s.dir2 = s.rng() < 0.5 ? OPP[s.dir] : pick(s, DIRS.filter(function (d) { return d !== s.dir && d !== OPP[s.dir]; }));
    },
    dirAt: function (s, t) { return t >= s.flipAt ? s.dir2 : s.dir; },
    update: function (s, dt, inp) {
      if (!inp.swipe) return;
      s.flung = inp.swipe;
      if (inp.swipe === G.putdown.dirAt(s, s.t)) { s.result = "win"; sfx("whoosh"); } else s.result = "fail";
    },
    bot: function (s) { return { swipe: G.putdown.dirAt(s, s.t) }; },
    draw: function (ctx, s, rt) {
      const d = s.result === "win" ? s.flung : null, k = d ? ease(s.after * 3) * 90 : 0;
      const off = { L: [-k, 0], R: [k, 0], U: [0, -k], D: [0, k] }[d] || [0, 0];
      // hand
      D.fillRR(ctx, 36 + off[0] * 0.15, 62 + off[1] * 0.15, 28, 40, 12, c("peach"));
      const scr = c("sky");
      D.phone(ctx, 50 + off[0], 48 + off[1], 26, 44, s.result === "win" ? s.after * 6 : Math.sin(rt * 2) * 0.03, s.result ? 0 : 3 + Math.sin(rt * 6), scr);
      if (!s.result || s.result === "fail") for (let i = 0; i < 4; i++) {
        const y = 32 + ((i * 9 - rt * 30) % 36 + 36) % 36;
        D.fillRR(ctx, 41 + off[0], y + off[1], 18, 5, 2, c("white", 0.8));
      }
      D.fillRR(ctx, 40, 72, 9, 6, 3, c("peach")); D.fillRR(ctx, 51, 72, 9, 6, 3, c("peach"));
      if (!s.result) {
        const dir = G.putdown.dirAt(s, s.t), pos = { L: [18, 48], R: [82, 48], U: [50, 12], D: [50, 90] }[dir];
        const bob = Math.sin(rt * 10) * 1.5;
        D.arrow(ctx, dir, pos[0] + (dir === "L" ? -bob : dir === "R" ? bob : 0), pos[1] + (dir === "U" ? -bob : dir === "D" ? bob : 0), 22, c("plum"));
      }
      if (s.result === "win") D.text(ctx, "ahh", 50, 40, 9, 800, c("plum", 1 - Math.min(1, s.after * 1.5)));
    }
  };

  G.decline = {
    verb: "swipe", dur: 3.4, bg: "sky", decor: ["skyD", "lav"],
    init: function (s) { s.need = s.hard ? 2 : 1; s.got = 0; s.cardAt = 0; s.fly = null; },
    update: function (s, dt, inp) {
      if (!inp.swipe || s.t - s.cardAt < 0.2) return;
      if (inp.swipe === "L") {
        s.got++; s.fly = { dir: "L", t: s.t }; sfx("whoosh");
        if (s.got >= s.need) s.result = "win"; else { s.cardAt = s.t + 0.15; sfx("ping"); }
      } else if (inp.swipe === "R") { s.fly = { dir: "R", t: s.t }; s.result = "fail"; }
    },
    bot: function (s) { return { swipe: s.t - s.cardAt >= 0.2 ? "L" : null }; },
    draw: function (ctx, s, rt) {
      const T = TX.decline;
      function card(x, again, a) {
        ctx.save(); ctx.globalAlpha = a;
        D.fillRR(ctx, x - 34, 26, 68, 52, 7, c("white"));
        D.fillRR(ctx, x - 34, 26, 68, 12, 7, c("skyD")); D.fillRR(ctx, x - 34, 32, 68, 6, 0, c("skyD"));
        D.text(ctx, T.time, x, 32.5, 5.5, 700, c("white"));
        D.fitText(ctx, again ? T.again : T.title, x, 50, 9, 800, c("plum"), 60);
        D.fillRR(ctx, x - 30, 62, 28, 10, 5, c("rose")); D.fitText(ctx, T.decline, x - 16, 67, 4.6, 700, c("plum"), 24);
        D.fillRR(ctx, x + 2, 62, 28, 10, 5, c("mint")); D.fitText(ctx, T.accept, x + 16, 67, 4.6, 700, c("plum"), 24);
        ctx.restore();
      }
      if (s.fly) {
        const k = ease((s.t - s.fly.t) * 4 + (s.result ? s.after * 4 : 0));
        card(50 + (s.fly.dir === "L" ? -1 : 1) * k * 100, s.got > 1 || (s.fly.dir === "R" && s.got > 0), 1 - k * 0.5);
      }
      const showNext = !s.result && (s.got === 0 || s.t >= s.cardAt);
      if (showNext) {
        const k = s.got ? ease((s.t - s.cardAt) * 5) : 1;
        card(50 + (1 - k) * 60, s.got > 0, k);
        D.arrow(ctx, "L", 50 + Math.sin(rt * 8) * 2, 88, 14, c("plum", 0.75));
      }
      if (s.result === "fail") D.text(ctx, "Accepted ✓", 50, 88, 7, 800, c("plum"));
    }
  };

  G.cancel = {
    verb: "swipe", dur: 3.4, bg: "peach", decor: ["lav", "peachD"],
    init: function (s) { s.need = s.hard ? 2 : 1; s.got = 0; s.sent = []; },
    update: function (s, dt, inp) {
      if (inp.swipe === "U") { s.sent.push(s.t); s.got++; sfx("send"); if (s.got >= s.need) s.result = "win"; }
      else if (inp.swipe === "D") s.result = "fail";
    },
    bot: function () { return { swipe: "U" }; },
    draw: function (ctx, s, rt) {
      // sofa
      D.fillRR(ctx, -4, 66, 108, 28, 10, c("lavD")); D.fillRR(ctx, 4, 56, 92, 20, 10, c("lav"));
      D.phone(ctx, 50, 50, 46, 76, 0, 0, c("cream"));
      D.fillRR(ctx, 30, 15, 40, 9, 4, c("white")); D.fitText(ctx, TX.cancel.to, 50, 19.5, 5, 700, c("plum"), 36);
      const plans = TX.cancel.plans;
      s.sent.forEach(function (t, i) {
        const y = 66 - (Math.min(1, (s.t + (s.result ? s.after : 0) - t) * 5)) * (30 - i * 12);
        D.fillRR(ctx, 34, y - 5, 34, 10, 5, c("skyD")); D.fitText(ctx, plans[i % plans.length], 51, y, 4, 700, c("white"), 30);
      });
      if (s.got < s.need) {
        D.fillRR(ctx, 31, 72, 30, 10, 5, c("white"));
        D.fitText(ctx, plans[s.got % plans.length], 46, 77, 3.8, 500, c("plum"), 27);
        D.circle(ctx, 66, 77, 5, c("skyD"));
        D.arrow(ctx, "U", 66, 77, 7, c("white"));
        if (!s.result) D.arrow(ctx, "U", 84, 70 - (rt * 20 % 10), 14, c("plum", 0.7));
      }
    }
  };

  G.exfoliate = {
    verb: "swipe", bg: "mint", decor: ["mintD", "rose"],
    init: function (s) {
      const n = s.hard ? 4 : 3; s.seq = []; s.i = 0;
      for (let k = 0; k < n; k++) { let d; do d = pick(s, DIRS); while (d === s.seq[k - 1]); s.seq.push(d); }
      s.dur = s.hard ? 4.4 : 3.6; s.lastSwipe = -9;
    },
    update: function (s, dt, inp) {
      if (!inp.swipe) return;
      if (inp.swipe === s.seq[s.i]) { s.i++; s.lastSwipe = s.t; s.lastDir = inp.swipe; sfx("scrub", s.i); if (s.i >= s.seq.length) s.result = "win"; }
      else s.result = "fail";
    },
    bot: function (s) { return { swipe: s.seq[s.i] }; },
    draw: function (ctx, s, rt) {
      const n = s.seq.length, sx = shakeX(s);
      D.blob(ctx, 50 + sx, 58, 28, c("peach"), 3, rt * 0.5, 0.02);
      D.fillRR(ctx, 24 + sx, 34, 52, 8, 4, c("rose"));
      D.face(ctx, 50 + sx, 62, 20, s.result === "fail" ? "sad" : s.result === "win" ? "happy" : "calm");
      // scrub pad following the last swipe
      if (s.t - s.lastSwipe < 0.3) {
        const k = (s.t - s.lastSwipe) / 0.3, v = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[s.lastDir];
        D.circle(ctx, 50 + v[0] * (k - 0.5) * 30, 60 + v[1] * (k - 0.5) * 24, 6, c("butterD"));
      }
      for (let k = 0; k < s.i; k++) D.circle(ctx, 34 + (k * 23 % 34), 52 + (k * 13 % 18), 1.4, c("white"));
      const gap = 15, x0 = 50 - (n - 1) * gap / 2;
      s.seq.forEach(function (d, k) {
        const cur = k === s.i && !s.result;
        D.fillRR(ctx, x0 + k * gap - 6.5, 6, 13, 13, 4, k < s.i ? c("mintD", 0.5) : cur ? c("white") : c("white", 0.55));
        D.arrow(ctx, d, x0 + k * gap, 12.5, cur ? 10 + Math.sin(rt * 10) : 9, k < s.i ? c("plum", 0.3) : c("plum"));
      });
    }
  };

  // ---------------- DON'T ----------------
  function dontFace(s) { return s.result === "fail" ? "panic" : "sleep"; }

  G.still = {
    verb: "dont", dur: 3.4, bg: "lav", decor: ["lavD", "mint"],
    init: function (s) {
      s.pops = []; const n = s.hard ? 6 : 4; const used = {};
      for (let i = 0; i < n; i++) {
        let tx; do tx = pick(s, TX.still); while (used[tx] && Object.keys(used).length < TX.still.length); used[tx] = 1;
        const a = s.rng() * TAU, r = s.hard ? 22 + s.rng() * 8 : 30 + s.rng() * 10;
        s.pops.push({ t: 0.3 + i * (s.dur - 0.8) / n, x: 50 + Math.cos(a) * r * 1.1, y: 48 + Math.sin(a) * r * 0.9, tx: tx, rot: (s.rng() - 0.5) * 0.3 });
      }
    },
    update: function (s) { s.pops.forEach(function (p) { if (!p.on && s.t >= p.t) { p.on = true; sfx("ping"); } }); },
    draw: function (ctx, s, rt) {
      const fl = Math.sin(rt * 2) * 1.5;
      D.ellipse(ctx, 50, 86, 22, 3, c("plum", 0.12));
      D.ellipse(ctx, 50, 76 + fl, 24, 8, c("mintD"));
      D.blob(ctx, 50, 60 + fl, 16, c("mintD"), 1, rt, 0.03);
      D.circle(ctx, 50, 38 + fl, 11, c("mint"));
      D.face(ctx, 50, 39 + fl, 9, dontFace(s));
      D.circle(ctx, 30, 70 + fl, 3, c("mint")); D.circle(ctx, 70, 70 + fl, 3, c("mint"));
      s.pops.forEach(function (p) {
        if (s.t < p.t) return;
        const k = ease((s.t - p.t) * 6), sz = s.hard ? 1.25 : 1;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(k * sz, k * sz);
        D.fillRR(ctx, -20, -5.5, 40, 11, 5.5, c("white"));
        D.circle(ctx, -15, 0, 2.6, c("roseD"));
        D.fitText(ctx, p.tx, 2, 0, 4, 700, c("plum"), 30);
        ctx.restore();
      });
      if (s.result === "fail") D.text(ctx, "!", 64, 28, 12, 800, c("roseD"));
    }
  };

  G.ignore = {
    verb: "dont", dur: 3.4, bg: "butter", decor: ["peach", "butterD"],
    init: function (s) { s.ph = s.rng() * 9; sfx("buzz"); },
    update: function (s) { if (Math.floor(s.t / 0.8) !== s.lastBuzz) { s.lastBuzz = Math.floor(s.t / 0.8); if (s.t > 0.05) sfx("buzz"); } },
    pos: function (s, t) { return s.hard ? [50 + Math.sin(t * 2.3 + s.ph) * 22, 58 + Math.sin(t * 3.1) * 6] : [50, 58]; },
    draw: function (ctx, s, rt) {
      D.fillRR(ctx, -60, 44, 220, 70, 0, c("butterD"));
      for (let y = 52; y < 100; y += 10) D.line(ctx, [-60, y, 160, y], 0.5, c("peachD", 0.4));
      D.fillRR(ctx, 74, 30, 14, 18, 3, c("cream")); D.fillRR(ctx, 87, 34, 5, 8, 2.5, c("cream"));
      const p = G.ignore.pos(s, s.t), buzz = (s.t % 0.8) < 0.5 && !s.result ? Math.sin(rt * 70) * 1.2 : 0;
      ctx.save(); ctx.translate(p[0] + buzz, p[1]); ctx.rotate(-1.35 + (s.hard ? Math.sin(rt * 6) * 0.25 : 0));
      D.phone(ctx, 0, 0, 24, 42, 0, s.result ? 0 : 4, c("mint"));
      ctx.rotate(1.35);
      ctx.restore();
      D.fitText(ctx, TX.ignore, p[0] + buzz, p[1] - 1, 7, 800, c("plum"), 22);
      if (!s.result) [0, 1].forEach(function (i) {
        D.arcLine(ctx, p[0], p[1], 26 + i * 5, -0.5, 0.5, 1, c("plum", 0.5)); D.arcLine(ctx, p[0], p[1], 26 + i * 5, Math.PI - 0.5, Math.PI + 0.5, 1, c("plum", 0.5));
      });
      if (s.result === "fail") D.fillRR(ctx, p[0] - 7, p[1] - 30, 14, 26, 7, c("peach"));
    }
  };

  G.rest = {
    verb: "dont", dur: 3.4, bg: "peach", decor: ["rose", "butter"],
    init: function (s) { s.start = Math.floor(s.rng() * TX.rest.length); },
    update: function (s) { const i = Math.floor(s.t / 1.1); if (i !== s.li) { s.li = i; sfx("nag"); } },
    draw: function (ctx, s, rt) {
      // strap and watch
      D.fillRR(ctx, 38, -10, 24, 120, 6, c("plumL"));
      D.fillRR(ctx, 22, 24, 56, 56, 16, c("plum"));
      D.fillRR(ctx, 26, 28, 48, 48, 13, c("cream"));
      const rings = [["roseD", 17, 0.42], ["mintD", 13, 0.2], ["skyD", 9, 0.08]];
      rings.forEach(function (r) {
        D.arcLine(ctx, 50, 46, r[1], 0, TAU, 3, c(r[0], 0.2));
        D.arcLine(ctx, 50, 46, r[1], -Math.PI / 2, -Math.PI / 2 + TAU * r[2], 3, c(r[0]));
      });
      const msg = TX.rest[(s.start + Math.floor(s.t / 1.1)) % TX.rest.length];
      D.fitText(ctx, msg, 50, 68, 4.4, 700, c("plum"), 42);
      if (s.hard) {
        [[8, 86], [20, 88]].forEach(function (p, i) { D.fillRR(ctx, p[0] - 6, p[1] - 4, 13, 7, 3.5, c("skyD")); D.fillRR(ctx, p[0] - 6, p[1] - 7, 6, 5, 2, c("skyD")); });
        D.circle(ctx, 14, 82 + (rt * 8 % 6), 1, c("skyD"));
      }
      if (s.result === "fail") D.text(ctx, "!", 84, 22, 12, 800, c("roseD"));
    }
  };

  G.letgo = {
    verb: "dont", dur: 3.4, bg: "sky", decor: ["skyD", "rose"],
    init: function (s) { s.msgs = []; let prev = null; for (let i = 0; i < 12; i++) { let tx; do tx = pick(s, TX.letgo); while (tx === prev); prev = tx; s.msgs.push({ tx: tx, side: s.rng() < 0.5 }); } },
    update: function (s) { const n = Math.floor(s.t / 0.32); if (n !== s.ln) { s.ln = n; sfx("pop"); } },
    draw: function (ctx, s, rt) {
      D.phone(ctx, 50, 50, 50, 86, 0, 0, c("cream"));
      ctx.save(); D.rr(ctx, 28.5, 10.5, 43, 79, 5); ctx.clip();
      const n = Math.min(s.msgs.length, Math.floor(s.t / 0.32) + 2);
      for (let i = 0; i < n; i++) {
        const m = s.msgs[i], y = 78 - (n - 1 - i) * 10.5;
        D.fillRR(ctx, m.side ? 30.5 : 37.5, y - 4.5, 32, 9, 4.5, m.side ? c("white") : c("lav"));
        D.fitText(ctx, m.tx, m.side ? 46.5 : 53.5, y, 3.8, 600, c("plum"), 29);
      }
      if (s.hard) { D.fillRR(ctx, 30, 30, 40, 18, 6, c("butter")); D.fitText(ctx, TX.letgoHard, 50, 39, 5, 800, c("plum"), 36); }
      ctx.restore();
      D.fillRR(ctx, 30, 82, 30, 6, 3, c("white")); D.circle(ctx, 65, 85, 3, c("skyD"));
      if (!s.result) [0, 1, 2].forEach(function (i) { D.circle(ctx, 36 + i * 3, 85, 0.9 + (Math.sin(rt * 8 - i) + 1) * 0.3, c("plumL")); });
      if (s.result === "fail") D.text(ctx, "typing…", 45, 85, 4, 700, c("roseD"));
    }
  };

  // ---------------- Boss-only parts ----------------
  G.mask = {
    verb: "hold", dur: 3.4, bg: "rose", decor: ["roseD", "butter"], bossOnly: true,
    init: function (s) { s.started = false; },
    update: function (s, dt, inp) {
      if (inp.down && !s.started) s.started = true;
      if (s.started && !inp.down) s.result = "fail";
      if (!s.started && s.t > 1.2) s.result = "fail";
    },
    timeout: function (s) { return s.started ? "win" : "fail"; },
    bot: function () { return { down: true }; },
    draw: function (ctx, s, rt) {
      D.blob(ctx, 50, 56, 30, c("peach"), 2, rt * 0.4, 0.02);
      const off = s.result === "fail" ? Math.min(40, s.after * 120) : s.started ? 0 : 8;
      ctx.save(); ctx.translate(0, off); ctx.globalAlpha = 0.95;
      D.blob(ctx, 50, 56, 26, c("white"), 5, 0, 0.03);
      D.ellipse(ctx, 40, 50, 4.5, 3, c("peach")); D.ellipse(ctx, 60, 50, 4.5, 3, c("peach"));
      D.ellipse(ctx, 50, 68, 6, 2.5, c("peach"));
      ctx.restore();
      D.face(ctx, 50, 56, 20, s.result === "fail" ? "sad" : "sleep");
      if (s.started && !s.result) { D.fillRR(ctx, 12, 40, 14, 24, 7, c("peachD")); D.fillRR(ctx, 74, 40, 14, 24, 7, c("peachD")); }
      D.fitText(ctx, TX.maskLabel, 50, 94, 5, 700, c("plum"), 80);
    }
  };

  G.serum = {
    verb: "swipe", dur: 3, bg: "butter", decor: ["peach", "rose"], bossOnly: true,
    init: function () { },
    update: function (s, dt, inp) { if (inp.swipe) { s.flung = inp.swipe; s.result = "win"; sfx("whoosh"); } },
    bot: function () { return { swipe: "L" }; },
    draw: function (ctx, s, rt) {
      const k = s.result === "win" ? ease(s.after * 3) * 100 : 0, v = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[s.flung] || [0, 0];
      ctx.save(); ctx.translate(v[0] * k, v[1] * k);
      D.fillRR(ctx, 16, 20, 68, 62, 8, c("white"));
      D.fillRR(ctx, 42, 30, 16, 28, 5, c("roseD")); D.fillRR(ctx, 46, 24, 8, 8, 2, c("plum"));
      for (let i = 0; i < 5; i++) { const a = rt * 2 + i * 1.3; D.text(ctx, "✦", 50 + Math.cos(a) * 22, 44 + Math.sin(a) * 14, 5, 800, c("butterD")); }
      D.fitText(ctx, TX.serum, 50, 70, 6, 800, c("plum"), 60);
      D.circle(ctx, 80, 24, 4, c("stone")); D.text(ctx, "×", 80, 24, 5, 800, c("plum"));
      ctx.restore();
    }
  };

  Object.keys(G).forEach(function (id) { G[id].id = id; if (!G[id].dur) G[id].dur = 4; });
  SCS.GAMES = G;
  SCS.GAME_IDS = Object.keys(G).filter(function (id) { return !G[id].bossOnly; });
  SCS.ALL_IDS = Object.keys(G);
})();
