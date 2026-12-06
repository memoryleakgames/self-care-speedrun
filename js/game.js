/* Self-Care Speedrun – the rules engine (no DOM), the bot (title demo + tools/sim.js) and the renderer.
   new SCS.Run({ mode: "run"|"practice"|"demo", met, onEvent, practice: { id, speed, hard }, seed })
   run.start(); run.update(dt, { tap, down, swipe }); SCS.render(ctx, run, view)
   Phases: breather (Bloop's line) → goal (word + verb icon) → play → result → … ; boss: bossCard → 3 × (goal → play
   → result) with no breathers; over. Game time runs k times faster than real time as the run speeds up. */
(function () {
  "use strict";
  const SCS = (window.SCS = window.SCS || {});
  const TX = SCS.TEXT, D = SCS.D, G = SCS.GAMES;

  const T = SCS.TUNING = {
    LIVES: 4,
    STEP_EVERY: 5,        // tasks per speed step
    K_STEP: 0.15,         // game-speed added per step
    K_MAX: 2.0,           // speed after the first 7 steps (a 4 s game then lasts 2 s)
    K_LATE: [0.07, 3.0],  // then a slow creep per step, up to this cap, so every run ends
    BOSS_EVERY: 10,       // normal tasks between bosses
    HARD_FROM: 3,         // speed step where hard variants start
    HARD_P: [0.35, 0.07, 0.85], // chance at HARD_FROM, added per step, cap
    GOAL: 0.85,           // goal card (s, real), shrinks a little with speed
    GOAL_MIN: 0.6,
    GOAL_FIRST: 1.5,      // goal card the first time a microgame is ever met
    BREATHER: 1.05,       // Bloop's line between tasks
    BREATHER_LONG: 1.7,   // speed-up, boss and start lines
    RESULT: 0.6,
    BOSS_CARD: 1.9,
    PRACTICE_SPEEDS: [1, 1.25, 1.5, 1.75, 2]
  };

  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  SCS.mulberry = mulberry;

  function Run(o) {
    o = o || {};
    this.mode = o.mode || "run";
    this.met = o.met || {};
    this.onEvent = o.onEvent || function () { };
    this.rng = mulberry(o.seed == null ? (Math.random() * 1e9) | 0 : o.seed);
    this.practice = o.practice || null;
    this.score = 0; this.played = 0; this.lives = T.LIVES; this.step = 0; this.k = 1;
    this.history = []; this.bossesBeaten = 0; this.time = 0; this.rt = 0;
    this.phase = "breather"; this.pt = 0; this.pdur = 1;
    this.cur = null; this.game = null; this.boss = null; this.lastBossAt = 0;
    this.bag = []; this.lastId = null; this.puff = {}; this.prevDown = false;
    this.tries = 0; this.wins = 0; this.line = ""; this.lineKind = "";
    if (this.practice) this.k = T.PRACTICE_SPEEDS[this.practice.speed] || 1;
  }
  SCS.Run = Run;

  Run.prototype.say = function (pool, kind) {
    const arr = TX.bloop[pool];
    this.line = arr[Math.floor(this.rng() * arr.length)];
    this.lineKind = kind || pool;
  };

  Run.prototype.start = function () {
    this.say(this.mode === "practice" ? "practice" : "start", "start");
    this.toBreather(true);
  };

  Run.prototype.toBreather = function (long) {
    this.phase = "breather"; this.pt = 0;
    this.pdur = this.mode === "practice" ? 0.8 : (long ? T.BREATHER_LONG : T.BREATHER) / Math.pow(this.k, 0.3);
  };

  Run.prototype.pickId = function () {
    if (this.practice) return this.practice.id;
    if (!this.bag.length) {
      this.bag = SCS.GAME_IDS.slice();
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); const t = this.bag[i]; this.bag[i] = this.bag[j]; this.bag[j] = t; }
      if (this.bag[this.bag.length - 1] === this.lastId) this.bag.unshift(this.bag.pop());
    }
    return this.bag.pop();
  };

  Run.prototype.isHard = function () {
    if (this.practice) return !!this.practice.hard;
    if (this.step < T.HARD_FROM) return false;
    const p = Math.min(T.HARD_P[2], T.HARD_P[0] + (this.step - T.HARD_FROM) * T.HARD_P[1]);
    return this.rng() < p;
  };

  // Set up a microgame and show its goal card.
  Run.prototype.begin = function (id, hard) {
    const g = G[id];
    this.game = g; this.lastId = id;
    const s = { id: id, t: 0, dur: g.dur, hard: hard, rng: mulberry((this.rng() * 1e9) | 0), result: null, after: 0 };
    g.init(s);
    this.cur = s;
    const first = !this.met[id] && this.mode !== "demo";
    if (!this.met[id]) { this.met[id] = 1; if (this.mode !== "demo") this.onEvent("met", id); }
    this.phase = "goal"; this.pt = 0;
    this.first = first;
    this.pdur = first ? T.GOAL_FIRST : Math.max(T.GOAL_MIN, (this.boss ? 0.75 : T.GOAL) / Math.pow(this.k, 0.35));
    this.onEvent("goal", id);
  };

  Run.prototype.next = function () {
    if (this.mode !== "practice" && this.played > 0 && this.played % T.BOSS_EVERY === 0 && this.lastBossAt !== this.played) {
      this.lastBossAt = this.played;
      const def = TX.bosses[(this.played / T.BOSS_EVERY - 1) % TX.bosses.length];
      this.boss = { def: def, i: 0 };
      this.phase = "bossCard"; this.pt = 0; this.pdur = T.BOSS_CARD;
      this.onEvent("boss", def.id);
      return;
    }
    this.begin(this.pickId(), this.isHard());
  };

  Run.prototype.update = function (dt, raw) {
    raw = raw || {};
    const down = !!raw.down;
    const inp = { tap: raw.tap || 0, down: down, released: this.prevDown && !down, swipe: raw.swipe || null };
    inp.any = inp.tap > 0 || !!inp.swipe;
    this.prevDown = down;
    this.rt += dt;
    if (this.phase === "over") return;
    this.time += dt;
    this.pt += dt;
    const s = this.cur;

    if (this.phase === "breather") { if (this.pt >= this.pdur) this.next(); return; }
    if (this.phase === "bossCard") {
      if (this.pt >= this.pdur) { this.begin(this.boss.def.parts[0], this.step >= T.HARD_FROM + 2); }
      return;
    }
    if (this.phase === "goal") { if (this.pt >= this.pdur) { this.phase = "play"; this.pt = 0; this.onEvent("play", s.id); } return; }
    if (this.phase === "play") {
      const gdt = dt * this.k;
      s.t += gdt;
      if (this.game.verb === "dont" && inp.any) s.result = "fail";
      if (!s.result) this.game.update(s, gdt, inp);
      if (!s.result && s.t >= s.dur) s.result = this.game.timeout ? this.game.timeout(s) : (this.game.verb === "dont" ? "win" : "fail");
      if (s.result) this.resolve();
      return;
    }
    if (this.phase === "result") {
      s.after += dt;
      if (this.pt >= T.RESULT) this.afterResult();
    }
  };

  Run.prototype.resolve = function () {
    const s = this.cur, win = s.result === "win";
    this.phase = "result"; this.pt = 0;
    this.tries++;
    if (win) { this.wins++; if (this.mode !== "practice") this.score++; }
    else if (this.mode === "run") { this.lives--; this.puff[this.lives] = this.rt; }
    if (this.mode !== "practice") this.history.push(win ? TX.games[s.id].emoji : TX.failEmoji);
    if (!this.boss && this.mode !== "practice") this.played++;
    this.onEvent(win ? "pass" : "fail", s.id);
  };

  Run.prototype.afterResult = function () {
    const win = this.cur.result === "win";
    if (this.lives <= 0) { this.phase = "over"; this.pt = 0; this.onEvent("over"); return; }
    if (this.boss) {
      if (win && this.boss.i < 2) { this.boss.i++; this.begin(this.boss.def.parts[this.boss.i], this.step >= T.HARD_FROM + 2); return; }
      if (win) {
        this.bossesBeaten++;
        const full = this.lives >= T.LIVES;
        if (!full) { this.lives++; delete this.puff[this.lives - 1]; }
        this.say(full ? "bossWinFull" : "bossWin", "bossWin");
        this.onEvent("bossWin", full);
      } else this.say("bossFail", "bossFail");
      this.boss = null;
      this.speedCheck();
      this.toBreather(true);
      return;
    }
    if (this.mode === "practice") { this.say("practice"); this.toBreather(); return; }
    if (this.speedCheck()) { this.toBreather(true); return; }
    if (!win && this.lives === 1 && this.mode === "run") this.say("lastCandle");
    else this.say(win ? "pass" : "fail");
    this.toBreather();
  };

  // Speed step every STEP_EVERY tasks. Returns true (and sets Bloop's line) when the speed just went up.
  Run.prototype.speedCheck = function () {
    if (this.mode === "practice") return false;
    const step = Math.floor(this.played / T.STEP_EVERY);
    if (step <= this.step) return false;
    this.step = step;
    const base = 1 + step * T.K_STEP;
    this.k = base <= T.K_MAX ? base : Math.min(T.K_LATE[1], T.K_MAX + (step - Math.ceil((T.K_MAX - 1) / T.K_STEP)) * T.K_LATE[0]);
    if (this.lineKind !== "bossWin" && this.lineKind !== "bossFail") this.say("speed", "speed");
    this.speedUp = true;
    this.onEvent("speed", step);
    return true;
  };

  Run.prototype.panic = function () { return Math.min(1, (this.k - 1) / (T.K_LATE[1] - 1)); };
  Run.prototype.timeLeft = function () { return this.cur ? Math.max(0, 1 - this.cur.t / this.cur.dur) : 1; };

  // ---------------- Bot (title demo, tools/sim.js) ----------------
  // react: reaction time (s); jitter: timing noise (s, sd); mash: taps per second; slip: chance of a reflex tap in a Don't game.
  function Bot(o) {
    o = o || {};
    this.react = o.react || 0.35; this.jitter = o.jitter == null ? 0.06 : o.jitter;
    this.mash = o.mash || 7; this.slip = o.slip == null ? 0.08 : o.slip;
    this.rng = o.rng || Math.random;
    this.q = []; this.now = 0; this.down = false; this.target = false; this.cool = 0; this.task = null;
  }
  Bot.prototype.gauss = function () { return (this.rng() + this.rng() + this.rng() - 1.5) * 1.41; };
  Bot.prototype.push = function (ev) { ev.at = this.now + Math.max(0.05, this.react + this.gauss() * this.jitter); this.q.push(ev); return ev.at; };
  Bot.prototype.input = function (run, dt) {
    this.now += dt;
    const out = { tap: 0, down: this.down, swipe: null };
    if (run.cur && run.cur !== this.task) {
      this.task = run.cur; this.q = []; this.cool = 0;
      if (this.target) { this.target = false; this.push({ type: "up" }); }
      if (G[run.cur.id].verb === "dont" && this.rng() < this.slip) this.q.push({ type: "tap", at: this.now + run.pdur + 0.2 + this.rng() * 1.2 / run.k });
    }
    if (run.phase === "play" && run.cur && !run.cur.result) {
      const g = run.game, want = g.bot ? g.bot(run.cur, this.react * run.k) : {};
      if (g.verb === "hold" || want.down != null) {
        const t = !!want.down;
        if (t !== this.target) { this.target = t; this.push({ type: t ? "dn" : "up" }); }
      }
      if (want.tap && this.now >= this.cool) {
        const at = this.push({ type: "tap" });
        this.cool = run.cur.id === "drink" ? this.now + 1 / this.mash : at + 0.08;
      }
      if (want.swipe && this.now >= this.cool) {
        const at = this.push({ type: "swipe", dir: want.swipe });
        this.cool = at + 0.08;
      }
    }
    const keep = [];
    for (let i = 0; i < this.q.length; i++) {
      const e = this.q[i];
      if (e.at > this.now) { keep.push(e); continue; }
      if (e.type === "tap") out.tap++;
      else if (e.type === "dn") this.down = true;
      else if (e.type === "up") this.down = false;
      else if (e.type === "swipe" && !out.swipe) out.swipe = e.dir;
    }
    this.q = keep;
    out.down = this.down;
    return out;
  };
  SCS.Bot = Bot;

  // ---------------- Rendering ----------------
  // view: { W, H (device px), dpr, top (device px kept free for the HUD and corner buttons) }
  function squareOf(view) {
    const top = view.top || 0;
    const S = Math.min(view.W * 0.96, (view.H - top) * 0.97);
    return { S: S, x0: (view.W - S) / 2, y0: top + (view.H - top - S) / 2 };
  }
  SCS.squareOf = squareOf;

  function wrapLines(ctx, s, maxW) {
    const words = String(s).split(" "), lines = [];
    let line = "";
    words.forEach(function (w) {
      const t = line ? line + " " + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }
  SCS.wrapLines = wrapLines;

  // Draw one microgame scene full-screen (used by the game, the journey thumbnails and the pictures).
  SCS.drawScene = function (ctx, g, s, view, rt, wob) {
    const sq = squareOf(view);
    ctx.fillStyle = D.col(g.bg); ctx.fillRect(0, 0, view.W, view.H);
    ctx.save();
    ctx.translate(sq.x0, sq.y0); ctx.scale(sq.S / 100, sq.S / 100);
    if (wob) { ctx.translate(50, 50); ctx.rotate(wob); ctx.translate(-50, -50); }
    D.decor(ctx, g.decor[0], g.decor[1], rt, (g.id.length % 4));
    g.draw(ctx, s, rt);
    ctx.restore();
    return sq;
  };

  function drawBreather(ctx, run, view) {
    const sq = squareOf(view), rt = run.rt;
    ctx.fillStyle = D.col("cream"); ctx.fillRect(0, 0, view.W, view.H);
    ctx.save(); ctx.translate(sq.x0, sq.y0); ctx.scale(sq.S / 100, sq.S / 100);
    D.decor(ctx, "lav", "mint", rt, 1);
    const wide = view.W / view.H > 1.25;
    const bx = wide ? 22 : 50, by = wide ? 52 : 30, br = wide ? 17 : 16;
    const mood = run.lineKind === "fail" || run.lineKind === "lastCandle" || run.lineKind === "bossFail" ? "calm" : run.lineKind === "speed" ? "panic" : "happy";
    D.bloop(ctx, bx, by, br, rt, mood);
    // speech bubble
    const L = wide ? { x: 44, y: 22, w: 56, h: 52 } : { x: 6, y: 52, w: 88, h: 36 };
    D.fillRR(ctx, L.x, L.y, L.w, L.h, 7, D.col("white"));
    if (wide) { ctx.beginPath(); ctx.moveTo(L.x + 1, L.y + 26); ctx.lineTo(L.x - 5, L.y + 31); ctx.lineTo(L.x + 1, L.y + 34); ctx.fillStyle = D.col("white"); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(44, L.y + 1); ctx.lineTo(50, L.y - 5); ctx.lineTo(56, L.y + 1); ctx.fillStyle = D.col("white"); ctx.fill(); }
    let ty = L.y + 9;
    let kicker = "";
    if (run.lineKind === "speed") kicker = TX.speedUp;
    else if (run.lineKind === "bossWin" && !/needed|already/.test(run.line)) kicker = TX.candleBack;
    if (kicker) { D.text(ctx, kicker, L.x + L.w / 2, ty, 6.5, 800, D.col("roseD")); ty += 8; }
    const size = wide ? 5.6 : 5.2;
    ctx.font = "700 " + size + "px Rubik, system-ui, sans-serif";
    const lines = wrapLines(ctx, run.line, L.w - 10);
    const lh = size * 1.25, top = kicker ? ty : L.y + L.h / 2 - (lines.length - 1) * lh / 2 - (run.mode === "practice" ? 0 : 4);
    lines.slice(0, 4).forEach(function (l, i) { D.text(ctx, l, L.x + L.w / 2, top + i * lh, size, 700, D.col("plum")); });
    const foot = run.mode === "practice" ? TX.practiceHud(run.wins, run.tries) : TX.breatherCount(run.score);
    D.text(ctx, foot, L.x + L.w / 2, L.y + L.h - 7, run.mode === "practice" ? 5 : 7, 800, D.col("lavD"));
    ctx.restore();
  }

  function drawBossCard(ctx, run, view) {
    const sq = squareOf(view), rt = run.rt, def = run.boss.def;
    ctx.fillStyle = D.col("lav"); ctx.fillRect(0, 0, view.W, view.H);
    ctx.save(); ctx.translate(sq.x0, sq.y0); ctx.scale(sq.S / 100, sq.S / 100);
    D.decor(ctx, "rose", "butter", rt, 2);
    const k = Math.min(1, run.pt * 4);
    ctx.save(); ctx.translate(50, 50); ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k); ctx.translate(-50, -50);
    D.fillRR(ctx, 8, 18, 84, 64, 9, D.col("white"));
    D.text(ctx, TX.bossKicker, 50, 28, 6, 800, D.col("roseD"));
    D.fitText(ctx, def.name, 50, 41, 10, 800, D.col("plum"), 76);
    def.parts.forEach(function (id, i) {
      const x = 26 + i * 24, g = G[id];
      D.circle(ctx, x, 62, 9, D.col(g.bg));
      D.verbIcon(ctx, g.verb, x, 62, 14, rt);
      D.fitText(ctx, TX.games[id].word, x, 76, 3.8, 700, D.col("plum"), 22);
      if (i < 2) D.text(ctx, "›", x + 12, 62, 8, 800, D.col("plumL"));
    });
    ctx.restore();
    ctx.restore();
  }

  function drawGoal(ctx, run, view, sq) {
    const g = run.game, u = sq.S / 100, rt = run.rt;
    const k = Math.min(1, run.pt / 0.12);
    ctx.fillStyle = D.col("white", 0.45); ctx.fillRect(0, 0, view.W, view.H);
    ctx.save(); ctx.translate(sq.x0, sq.y0); ctx.scale(u, u);
    ctx.translate(50, 50); ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k); ctx.translate(-50, -50);
    const word = TX.games[g.id].word;
    ctx.font = "800 15px Rubik, system-ui, sans-serif";
    const w = Math.min(92, ctx.measureText(word).width + 16);
    D.fillRR(ctx, 50 - w / 2, 30, w, 24, 12, D.col("white"));
    D.fitText(ctx, word, 50, 42.5, 15, 800, D.col("plum"), w - 10);
    D.fillRR(ctx, 34, 58, 32, 20, 10, D.col("white"));
    D.verbIcon(ctx, g.verb, 43, 68, 12, rt);
    D.fitText(ctx, TX.verbs[g.verb], 56, 68.5, 4.6, 700, D.col("plum"), 15);
    if (run.first) { D.fillRR(ctx, 50 - 12, 18, 24, 9, 4.5, D.col("butterD")); D.text(ctx, "New!", 50, 22.8, 5, 800, D.col("plum")); D.fitText(ctx, TX.games[g.id].note, 50, 85, 5, 700, D.col("plum"), 90); }
    if (run.boss) D.fitText(ctx, run.boss.def.name + " " + (run.boss.i + 1) + "/3", 50, 22.5, 5, 800, D.col("roseD"), 80);
    ctx.restore();
  }

  function drawHUD(ctx, run, view) {
    const d = view.dpr || 1, s = (view.H / d < 430 ? 24 : 30) * d, x0 = 14 * d + (view.safeL || 0), y0 = 12 * d + s * 0.5;
    if (run.mode === "run") {
      for (let i = 0; i < T.LIVES; i++) {
        const lit = i < run.lives, pt = run.puff[i] != null ? (run.rt - run.puff[i]) / 1.2 : 1;
        D.candle(ctx, x0 + s * 0.4 + i * s * 1.05, y0 + s * 0.35, s, lit, run.rt, lit ? 0 : Math.min(1, pt));
      }
      D.text(ctx, String(run.score), x0 + s * 4.5, y0 + s * 0.3, s * 0.85, 800, D.col("plum"), "left");
    } else if (run.mode === "practice") {
      D.text(ctx, TX.practiceHud(run.wins, run.tries), x0, y0 + s * 0.3, 16 * d, 800, D.col("plum"), "left");
    }
    if (run.mode !== "demo" && (run.phase === "play" || run.phase === "result")) {
      let left = x0 + s * 6.4, right = view.W - (96 * d + (view.safeR || 0)), y = 12 * d + s * 0.5;
      if (right - left < 150 * d) { left = x0; right = view.W - x0; y = 12 * d + s * 1.6; } // narrow: second row
      const w = Math.min(260 * d, right - left), cx = left + (right - left) / 2;
      if (w > 40 * d) {
        const h = 10 * d;
        D.fillRR(ctx, cx - w / 2, y, w, h, h / 2, D.col("white", 0.7));
        const f = run.timeLeft();
        D.fillRR(ctx, cx - w / 2, y, Math.max(h, w * f), h, h / 2, f < 0.3 ? D.col("roseD") : D.col("plum"));
      }
    }
  }

  SCS.render = function (ctx, run, view) {
    D.setPanic(run.mode === "practice" ? run.panic() * 0.5 : run.panic());
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (run.phase === "breather" || (run.phase === "over" && !run.cur)) drawBreather(ctx, run, view);
    else if (run.phase === "bossCard") drawBossCard(ctx, run, view);
    else if (run.cur) {
      const p = D.panic, wob = p > 0.25 ? Math.sin(run.rt * (5 + p * 4)) * 0.025 * p : 0;
      const sq = SCS.drawScene(ctx, run.game, run.cur, view, run.rt, wob);
      if (run.phase === "goal") drawGoal(ctx, run, view, sq);
      if (run.phase === "result") {
        const u = sq.S / 100, win = run.cur.result === "win", k = Math.min(1, run.pt * 6);
        ctx.save(); ctx.translate(sq.x0, sq.y0); ctx.scale(u, u);
        D.circle(ctx, 88, 12, 8 * k, D.col(win ? "mintD" : "roseD"));
        if (win) D.line(ctx, [84, 12, 87, 15, 92, 9], 2, D.col("white"));
        else { D.line(ctx, [85, 9, 91, 15], 2, D.col("white")); D.line(ctx, [91, 9, 85, 15], 2, D.col("white")); }
        ctx.restore();
      }
    }
    drawHUD(ctx, run, view);
  };
})();
