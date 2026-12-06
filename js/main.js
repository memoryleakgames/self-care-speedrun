/* Self-Care Speedrun – screens (body class st-*: title, play, pause, results, journey), input (tap, hold, swipe on
   touch, mouse and keyboard), the frame loop, the title demo, the Wellness Journey and practice, and sharing.
   Console helpers for testing: SCS.debug.run(), .jump(tasks), .lives(n), .end(), .play(id, hard), .forget(). */
(function () {
  "use strict";
  const SCS = window.SCS, TX = SCS.TEXT, T = SCS.TUNING, G = SCS.GAMES;
  const SITE_URL = "https://memoryleakgames.com/self-care-speedrun/";
  const $ = function (id) { return document.getElementById(id); };
  const canvas = $("game"), ctx = canvas.getContext("2d");

  // ---- Saved data (browser only) ----
  const store = {
    get: function (k, d) { try { const v = localStorage.getItem("scs." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("scs." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  let best = store.get("best", 0);
  const met = store.get("met", {});

  // ---- Touch ----
  let touch = window.matchMedia("(pointer: coarse)").matches;
  document.body.classList.toggle("touch", touch);
  window.addEventListener("touchstart", function () { if (!touch) { touch = true; document.body.classList.add("touch"); fillTitle(); } }, { once: true, passive: true });

  // ---- Canvas size ----
  const view = { W: 0, H: 0, dpr: 1, top: 0, safeL: 0, safeR: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    view.W = canvas.width; view.H = canvas.height; view.dpr = dpr;
    view.top = (innerHeight < 430 ? 44 : innerWidth < 520 ? 78 : 54) * dpr;
    const cs = getComputedStyle(document.documentElement);
    view.safeL = (parseFloat(cs.getPropertyValue("--safe-l")) || 0) * dpr;
  }
  const recheck = function () { resize(); setTimeout(resize, 250); setTimeout(resize, 800); };
  window.addEventListener("resize", recheck);
  window.addEventListener("orientationchange", recheck);

  // ---- State ----
  let state = "title", run = null, demo = null, demoBot = null, overAt = 0, lastResult = null, journeyBack = "title";
  let practice = { id: null, speed: 1, hard: false };

  function newDemo() {
    demo = new SCS.Run({ mode: "demo", met: {} });
    demoBot = new SCS.Bot({ react: 0.32, jitter: 0.06, slip: 0.1 });
    demo.start();
  }

  const SCREENS = { title: "s-title", pause: "s-pause", results: "s-results", journey: "s-journey" };
  function show(s) {
    state = s;
    document.body.className = document.body.className.replace(/\bst-\w+/g, "").trim() + " st-" + s;
    Object.keys(SCREENS).forEach(function (k) { $(SCREENS[k]).hidden = k !== s; });
    $("pause-btn").hidden = s !== "play";
    const focus = { title: "start-btn", pause: "resume-btn", results: "share-btn", journey: "j-back" }[s];
    if (focus && !touch) setTimeout(function () { const el = $(focus); if (el && !el.closest("[hidden]")) el.focus({ preventScroll: true }); }, 30);
  }

  function fillTitle() {
    $("t-title").textContent = TX.title;
    $("t-dek").textContent = TX.dek;
    $("t-how").textContent = TX.how;
    $("t-keys").textContent = TX.keys;
    $("journey-btn").textContent = TX.journeyBtn;
    $("r-journey-btn").textContent = TX.journeyBtn;
    $("best-line").textContent = best ? TX.best + ": " + best : "";
    $("p-title").textContent = TX.pause.title;
  }
  function showTitle() {
    run = null;
    SCS.sound.music(false);
    fillTitle();
    if (!demo) newDemo();
    show("title");
  }

  function startRun(opts) {
    SCS.sound.unlock();
    run = new SCS.Run(Object.assign({ mode: "run", met: met, onEvent: onEvent }, opts || {}));
    run.start();
    SCS.sound.tempo(run.k);
    SCS.sound.music(true);
    SCS.sound.duck(false);
    resetInput();
    show("play");
  }
  function startPractice() {
    if (!practice.id) return;
    startRun({ mode: "practice", practice: { id: practice.id, speed: practice.speed, hard: practice.speed >= 3 } });
  }

  function pause() {
    if (state !== "play") return;
    $("p-line").textContent = TX.pause.line;
    $("quit-btn").textContent = run && run.mode === "practice" ? TX.practiceStop : "Quit to title";
    show("pause");
    SCS.sound.duck(true);
  }
  function resume() { resetInput(); show("play"); SCS.sound.duck(false); }
  function quit() {
    if (run && run.mode === "practice") { run = null; SCS.sound.music(false); showJourney(journeyBack); }
    else showTitle();
  }

  function onEvent(ev, arg) {
    const S = SCS.sound;
    if (ev === "met") store.set("met", met);
    else if (ev === "goal") { S.goal(); say(TX.games[arg].word + " (" + TX.verbs[G[arg].verb] + ")"); }
    else if (ev === "pass") S.pass();
    else if (ev === "fail") { S.fail(); if (navigator.vibrate && touch) navigator.vibrate(60); }
    else if (ev === "speed") { S.speed(); S.tempo(run.k); }
    else if (ev === "boss") { S.boss(); say(TX.bossKicker + ": " + run.boss.def.name); }
    else if (ev === "bossWin") S.bossWin();
    else if (ev === "over") { overAt = performance.now(); S.music(false); S.over(); }
  }
  function say(t) { $("live").textContent = t; }

  // ---- Results ----
  function fmtTime(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
  function rankFor(n) { let r = TX.ranks[0][1]; TX.ranks.forEach(function (x) { if (n >= x[0]) r = x[1]; }); return r; }
  function showResults() {
    const R = TX.results, r = run;
    const newBest = r.score > best;
    if (newBest) { best = r.score; store.set("best", best); }
    const rank = rankFor(r.score), time = fmtTime(r.time), emoji = r.history.slice(-10).join("");
    $("r-kicker").textContent = R.kicker;
    $("r-rank").textContent = rank;
    $("r-score").textContent = r.score;
    $("r-unit").textContent = R.tasks;
    $("r-stats").textContent = [R.time + " " + time, R.bosses + " " + r.bossesBeaten, (newBest ? R.newBest : R.best + " " + best)].join(" · ");
    $("r-emoji").textContent = emoji;
    $("r-fine").textContent = R.fine;
    $("r-status").textContent = "";
    $("share-btn").textContent = canShareSheet() ? "Share ▶" : "Copy result";
    lastResult = { score: r.score, time: time, rank: rank, emoji: emoji, bosses: r.bossesBeaten };
    SCS.fontsReady().then(function () { SCS.drawShare($("share-card"), shareInfo()); });
    if (!demo) newDemo();
    show("results");
  }
  function canShareSheet() { return !!navigator.share && touch; }
  function shareText() {
    const r = lastResult;
    return TX.title + ": " + TX.share.line(r.score, r.time) + "\n" + r.emoji + "\n" + SITE_URL;
  }
  function shareInfo() {
    const r = lastResult, R = TX.results;
    return { rank: r.rank, score: String(r.score), unit: R.tasks, emoji: r.emoji,
      stats: [[R.time.toLowerCase(), r.time], [R.bosses.toLowerCase(), String(r.bosses)], [R.best.toLowerCase(), String(best)]] };
  }
  function status(t) { $("r-status").textContent = t; }
  function cardBlob() {
    return new Promise(function (resolve, reject) {
      try { $("share-card").toBlob(function (b) { b ? resolve(b) : reject(new Error("no image")); }, "image/png"); }
      catch (e) { reject(e); }
    });
  }
  function share() {
    SCS.sound.ui();
    const text = shareText();
    if (canShareSheet()) {
      cardBlob().then(function (blob) {
        const file = new File([blob], "self-care-speedrun.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text });
        return navigator.share({ text: text });
      }, function () { return navigator.share({ text: text }); }).catch(function (e) {
        if (e && e.name === "AbortError") return;
        copy(text);
      });
    } else copy(text);
  }
  function copy(text) {
    const done = function () { status(TX.share.copied); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      const t = document.createElement("textarea");
      t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) { status(TX.share.cantCopy); }
      t.remove();
    }
  }
  function saveImage() {
    SCS.sound.ui();
    cardBlob().then(function (blob) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "self-care-speedrun.png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      status(TX.share.saved);
    }, function () { status(TX.share.cantSave); });
  }

  // ---- Wellness Journey ----
  const thumbs = {};
  function thumb(id) {
    if (!thumbs[id]) thumbs[id] = SCS.sceneCanvas(id, 320, 200, 0);
    return thumbs[id];
  }
  function tile(id) {
    const li = document.createElement("li"), b = document.createElement("button"), got = !!met[id];
    b.type = "button"; b.className = "j-tile" + (got ? "" : " locked");
    b.setAttribute("aria-pressed", practice.id === id ? "true" : "false");
    const cv = document.createElement("canvas"); cv.width = 320; cv.height = 200;
    cv.getContext("2d").drawImage(thumb(id), 0, 0);
    const nm = document.createElement("b"), note = document.createElement("small");
    nm.textContent = got ? TX.games[id].emoji + " " + TX.games[id].name : TX.journey.locked;
    note.textContent = got ? TX.games[id].note : "";
    b.append(cv, nm, note);
    if (got) b.addEventListener("click", function () { SCS.sound.ui(); practice.id = id; renderJourney(); });
    else b.disabled = true;
    li.appendChild(b);
    return li;
  }
  function renderJourney() {
    const J = TX.journey, grid = $("j-grid");
    $("j-title").textContent = J.title;
    $("j-dek").textContent = J.dek;
    $("j-count").textContent = SCS.ALL_IDS.filter(function (id) { return met[id]; }).length + "/" + SCS.ALL_IDS.length;
    const keepScroll = grid.scrollTop;
    grid.textContent = "";
    SCS.GAME_IDS.forEach(function (id) { grid.appendChild(tile(id)); });
    TX.bosses.forEach(function (b) {
      const h = document.createElement("h3");
      h.textContent = TX.bossKicker + ": " + b.name;
      grid.appendChild(h);
      b.parts.forEach(function (id) { grid.appendChild(tile(id)); });
    });
    grid.scrollTop = keepScroll;
    $("j-sel").textContent = practice.id ? TX.games[practice.id].name + " · " + J.speed : J.dek.split(". ")[1] || "";
    const sp = $("j-speeds");
    sp.textContent = "";
    sp.hidden = !practice.id;
    T.PRACTICE_SPEEDS.forEach(function (k, i) {
      const c = document.createElement("button");
      c.type = "button"; c.className = "chip"; c.setAttribute("role", "radio");
      c.setAttribute("aria-checked", practice.speed === i ? "true" : "false");
      c.setAttribute("aria-label", J.speed + " " + (i + 1));
      c.textContent = String(i + 1);
      c.addEventListener("click", function () { SCS.sound.ui(); practice.speed = i; renderJourney(); });
      sp.appendChild(c);
    });
    $("j-play").textContent = J.play + " ▶";
    $("j-play").disabled = !practice.id;
  }
  function showJourney(back) {
    journeyBack = back || "title";
    if (!demo) newDemo();
    renderJourney();
    show("journey");
  }

  // ---- Input: tap, hold, swipe ----
  const inp = { tap: 0, down: false, swipe: null };
  const pointers = {};
  let keyDown = false;
  function resetInput() { inp.tap = 0; inp.swipe = null; for (const k in pointers) delete pointers[k]; keyDown = false; inp.down = false; }
  function syncDown() { inp.down = keyDown || Object.keys(pointers).length > 0; }

  canvas.addEventListener("pointerdown", function (e) {
    SCS.sound.unlock();
    if (state !== "play") return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY, swiped: false };
    inp.tap++; syncDown();
  });
  canvas.addEventListener("pointermove", function (e) {
    const p = pointers[e.pointerId];
    if (!p || p.swiped) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y, min = Math.max(24, Math.min(innerWidth, innerHeight) * 0.06);
    if (Math.abs(dx) < min && Math.abs(dy) < min) return;
    p.swiped = true;
    inp.swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "R" : "L") : (dy > 0 ? "D" : "U");
  });
  const up = function (e) { delete pointers[e.pointerId]; syncDown(); };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("lostpointercapture", up);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  const ARROWS = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "U", ArrowDown: "D" };
  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    SCS.sound.unlock();
    const k = e.key;
    if (k === "m" || k === "M") { toggleMute(); return; }
    if (state === "play") {
      if (k === " " || k === "Enter") { e.preventDefault(); if (!e.repeat) { inp.tap++; keyDown = true; syncDown(); } return; }
      if (ARROWS[k]) { e.preventDefault(); if (!e.repeat) inp.swipe = ARROWS[k]; return; }
      if (k === "p" || k === "P" || k === "Escape") { e.preventDefault(); pause(); }
    } else if (state === "pause" && (k === "p" || k === "P" || k === "Escape")) resume();
    else if (state === "journey" && k === "Escape") $("j-back").click();
  });
  window.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") { keyDown = false; syncDown(); } });
  window.addEventListener("blur", function () { resetInput(); pause(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });

  function takeInput() {
    const out = { tap: inp.tap, down: inp.down, swipe: inp.swipe };
    inp.tap = 0; inp.swipe = null;
    return out;
  }

  // ---- Frame loop ----
  let last = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    const i = takeInput();
    if (state === "play" && run) {
      run.update(dt, i);
      if (run.phase === "over" && performance.now() - overAt > 1100) showResults();
    }
    const showDemo = !run || state === "title" || state === "results" || (state === "journey");
    if (showDemo) {
      if (!demo) newDemo();
      demo.update(dt, demoBot.input(demo, dt));
      if (demo.time > 75) newDemo();
      SCS.render(ctx, demo, view);
    } else SCS.render(ctx, run, view);
    requestAnimationFrame(frame);
  }

  // ---- Wiring ----
  $("start-btn").addEventListener("click", function () { SCS.sound.ui(); startRun(); });
  $("again-btn").addEventListener("click", function () { SCS.sound.ui(); startRun(); });
  $("journey-btn").addEventListener("click", function () { SCS.sound.ui(); showJourney("title"); });
  $("r-journey-btn").addEventListener("click", function () { SCS.sound.ui(); showJourney("results"); });
  $("j-back").addEventListener("click", function () { SCS.sound.ui(); if (journeyBack === "results" && lastResult) show("results"); else showTitle(); });
  $("j-play").addEventListener("click", function () { SCS.sound.ui(); startPractice(); });
  $("pause-btn").addEventListener("click", function () { SCS.sound.ui(); pause(); });
  $("resume-btn").addEventListener("click", function () { SCS.sound.ui(); resume(); });
  $("quit-btn").addEventListener("click", function () { SCS.sound.ui(); quit(); });
  $("share-btn").addEventListener("click", share);
  $("save-btn").addEventListener("click", saveImage);
  function toggleMute() { SCS.sound.setMuted(!SCS.sound.muted); syncMute(); }
  function syncMute() {
    $("mute-btn").setAttribute("aria-pressed", SCS.sound.muted ? "true" : "false");
    $("mute-btn").setAttribute("aria-label", SCS.sound.muted ? "Sound off" : "Sound on");
  }
  $("mute-btn").addEventListener("click", function () { SCS.sound.unlock(); toggleMute(); SCS.sound.ui(); });
  syncMute();

  // Full screen where the browser allows it (not iPhone).
  const fsOK = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (fsOK && touch) {
    $("fs-btn").hidden = false;
    $("fs-btn").addEventListener("click", function () {
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (req) Promise.resolve(req.call(el)).catch(function () { /* optional */ });
    });
  }

  SCS.debug = {
    run: function () { return run; },
    jump: function (n) { if (!run) startRun(); run.played = n; run.score = n; run.speedCheck(); SCS.sound.tempo(run.k); },
    lives: function (n) { if (run) run.lives = n; },
    end: function () { if (run) { run.lives = 1; run.puff = {}; if (run.cur && run.phase === "play") run.cur.result = "fail", run.resolve(); else run.lives = 0, run.phase = "over", onEvent("over"); } },
    play: function (id, hard) { practice.id = id; practice.speed = hard ? 3 : 0; startPractice(); },
    forget: function () { Object.keys(met).forEach(function (k) { delete met[k]; }); store.set("met", met); }
  };

  resize();
  newDemo();
  showTitle();
  requestAnimationFrame(function (t) { last = t; frame(t); });
})();
