/* Self-Care Speedrun – pictures drawn from the game's own scene code: journey thumbnails, the 1080x1080 share card,
   the link preview (1200x630) and home card (1200x675, drawn by social/card.html). Scenes are the Unwindr world;
   the boxes and type around them are the studio frame. */
(function () {
  "use strict";
  const SCS = (window.SCS = window.SCS || {});
  const D = SCS.D, G = SCS.GAMES, TX = SCS.TEXT;
  const C = { paper: "#FAF7F0", beige: "#EFE7D3", ink: "#1E2328", slate: "#4C5966", coral: "#FF6B57", sunny: "#FFC845",
    grape: "#7A5CFF", sky: "#3DA5F4", glow: "#80FF84", k: "#000000" };

  SCS.fontsReady = function () {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(["800 40px Rubik", "700 40px Rubik", "500 40px Rubik"].map(function (f) { return document.fonts.load(f); }))
      .catch(function () { /* system fonts */ });
  };

  // A microgame's state partway through, for pictures. set: fields to override after init.
  SCS.sceneState = function (id, o) {
    o = o || {};
    const g = G[id], s = { id: id, t: 0, dur: g.dur, hard: !!o.hard, rng: SCS.mulberry(o.seed || 7), result: o.result || null, after: o.after || 0 };
    const was = SCS.silent; SCS.silent = true;
    g.init(s);
    SCS.silent = was;
    s.t = o.t != null ? o.t : s.dur * 0.45;
    if (o.set) Object.keys(o.set).forEach(function (k) { s[k] = o.set[k]; });
    return s;
  };
  // Hand-picked moments that read well as a still.
  const STILLS = {
    drink: { set: { taps: 5, lastTap: 1.7 }, t: 1.8 }, water: { set: { level: 0.55, pouring: true } }, bath: { set: { level: 0.7, running: true, h: 1.5 } },
    snooze: { set: { started: true }, t: 1.4 }, exfoliate: { set: { i: 1 } }, grateful: { t: 1.2 }, sleep: { t: 1.0 }, mask: { set: { started: true } },
    decline: { t: 1 }, cancel: { t: 1 }
  };

  // Draw one scene into a canvas of any size (with the given panic level).
  SCS.sceneCanvas = function (id, w, h, panic, o) {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d"), prev = D.panic;
    D.setPanic(panic || 0);
    SCS.drawScene(ctx, G[id], SCS.sceneState(id, Object.assign({}, STILLS[id] || {}, o || {})), { W: w, H: h }, 1.3, 0);
    D.setPanic(prev);
    return cv;
  };

  function box(ctx, l, t, w, h, fill, shadow, line) {
    line = line || 6;
    if (shadow) { ctx.fillStyle = C.k; ctx.fillRect(l + shadow, t + shadow, w, h); }
    ctx.fillStyle = C.k; ctx.fillRect(l, t, w, h);
    ctx.fillStyle = fill; ctx.fillRect(l + line, t + line, w - 2 * line, h - 2 * line);
  }
  function text(ctx, s, x, y, font, col, align) {
    ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align || "left"; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
  }
  // A scene panel with its goal word, as on screen.
  function panel(ctx, id, x, y, w, h, panic, word) {
    ctx.drawImage(SCS.sceneCanvas(id, w, h, panic), x, y);
    if (word) {
      let fs = Math.round(Math.min(h * 0.13, w * 0.15));
      ctx.font = "800 " + fs + "px Rubik, sans-serif";
      const fit = (w * 0.86) / (ctx.measureText(TX.games[id].word).width + fs * 1.1);
      if (fit < 1) { fs = Math.floor(fs * fit); ctx.font = "800 " + fs + "px Rubik, sans-serif"; }
      const tw = ctx.measureText(TX.games[id].word).width + fs * 1.1, th = fs * 1.6, px = x + (w - tw) / 2, py = y + h * 0.07;
      D.setPanic(panic);
      D.fillRR(ctx, px, py, tw, th, th / 2, D.col("white"));
      text(ctx, TX.games[id].word, x + w / 2, py + th * 0.7, "800 " + fs + "px Rubik, sans-serif", D.col("plum"), "center");
      D.setPanic(0);
    }
  }

  // info: { rank, score, unit, stats: [[label, value]], emoji, fine }
  SCS.drawShare = function (cv, info) {
    const ctx = cv.getContext("2d"), W = 1080, H = 1080;
    cv.width = W; cv.height = H;
    ctx.fillStyle = C.slate; ctx.fillRect(0, 0, W, H);
    const ids = info.scenes || ["bath", "putdown", "sleep"];
    ids.forEach(function (id, i) { panel(ctx, id, i * 360, 0, 360, 470, 0.25 + i * 0.3, true); });
    box(ctx, 60, 400, 960, 620, C.paper, 14);
    text(ctx, TX.title, 110, 492, "800 64px Rubik, sans-serif", C.ink);
    text(ctx, info.rank, 110, 560, "800 44px Rubik, sans-serif", C.grape);
    text(ctx, info.score, 110, 680, "800 120px Rubik, sans-serif", C.ink);
    ctx.font = "800 120px Rubik, sans-serif";
    const sw = ctx.measureText(info.score).width;
    text(ctx, info.unit, 130 + sw, 680, "700 36px Rubik, sans-serif", C.slate);
    const cy = 718;
    info.stats.forEach(function (s, i) {
      const x = 110 + i * 300;
      box(ctx, x, cy, 280, 104, i === 0 ? C.sunny : C.beige, 0, 5);
      text(ctx, s[1], x + 140, cy + 56, "800 40px Rubik, sans-serif", C.ink, "center");
      text(ctx, s[0], x + 140, cy + 88, "500 22px Rubik, sans-serif", C.slate, "center");
    });
    if (info.emoji) text(ctx, info.emoji, 110, 900, "44px sans-serif", C.ink);
    text(ctx, "memoryleakgames.com/self-care-speedrun", 970, 975, "700 24px Rubik, sans-serif", C.ink, "right");
  };

  // Link preview (1200x630) and home card (1200x675, title box centred for cropping): three scenes, calm to panic.
  SCS.drawPreview = function (cv, w, h, centred) {
    const ctx = cv.getContext("2d");
    cv.width = w; cv.height = h;
    const ids = ["water", "putdown", "sleep"], pw = Math.ceil(w / 3);
    ids.forEach(function (id, i) { panel(ctx, id, i * pw, 0, pw, h, 0.1 + i * 0.35, true); });
    ctx.fillStyle = C.k;
    for (let i = 1; i < 3; i++) ctx.fillRect(i * pw - 3, 0, 6, h);
    ctx.font = "800 70px Rubik, sans-serif";
    const tw = ctx.measureText(TX.title).width;
    ctx.font = "500 30px Rubik, sans-serif";
    const bw = Math.ceil(Math.max(tw, ctx.measureText("Five-second self-care. It keeps getting faster.").width)) + 76, bh = 200, bx = (w - bw) / 2, by = h - bh - 46;
    box(ctx, bx, by, bw, bh, C.paper, 12);
    text(ctx, TX.title, bx + 34, by + 92, "800 70px Rubik, sans-serif", C.ink);
    text(ctx, "Five-second self-care. It keeps getting faster.", bx + 34, by + 148, "500 30px Rubik, sans-serif", C.ink);
  };
})();
