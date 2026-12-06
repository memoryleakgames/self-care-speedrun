/* Self-Care Speedrun – synthesized sound (Web Audio, no files). A soft spa loop (pad chords, a tinkly pluck, wind
   chimes) whose tempo follows the run's speed, a singing-bowl ding for a pass, a deflate + candle "fff" for a fail, and
   one small signature sound per microgame (SCS.sound.fx(name)). Mute is remembered in localStorage scs.muted. */
(function () {
  "use strict";
  const SCS = (window.SCS = window.SCS || {});
  let ac = null, master = null, musicGain = null, muted = false;
  const last = {};
  try { muted = localStorage.getItem("scs.muted") === "1"; } catch (e) { /* private mode */ }

  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 1; musicGain.connect(master);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }

  function tone(freq, start, dur, type, vol, slideTo, dest, attack) {
    const a = ac; if (!a) return;
    const t = dest ? start : a.currentTime + start;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t + (attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(start, dur, vol, from, to, type, dest) {
    const a = ac; if (!a) return;
    const t = dest ? start : a.currentTime + start;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = type || "lowpass"; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest || master);
    src.start(t); src.stop(t + dur + 0.05);
  }
  function gate(name, gap) {
    const now = performance.now() / 1000;
    if (last[name] && now - last[name] < gap) return false;
    last[name] = now; return true;
  }
  const midi = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };

  // ---- The spa loop: 4 bars of 8 eighth notes; tempo = BPM × speed. All original. ----
  const BPM = 84;
  const CHORDS = [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 57]]; // Cmaj7 Am7 Fmaj7 G6
  const PLUCK = [72, null, 76, 79, null, 76, 74, null, 72, null, 69, 72, null, 76, null, null,
    69, null, 72, 77, null, 76, 72, null, 74, null, 71, 74, null, 79, 76, null];
  let playing = false, tempo = 1, step = 0, nextT = 0, timer = null;

  function schedule() {
    if (!playing || !ac) return;
    while (nextT < ac.currentTime + 0.2) {
      const spb = 60 / (BPM * tempo) / 2, bar = Math.floor(step / 8) % 4, s8 = step % 8, ch = CHORDS[bar];
      if (s8 === 0) ch.forEach(function (n, i) { tone(midi(n + 12), nextT, spb * 8.4, i % 2 ? "triangle" : "sine", 0.011, null, musicGain, spb * 2); });
      if (s8 === 0 || s8 === 4) tone(midi(ch[0] - 12), nextT, spb * 3.6, "sine", 0.05, null, musicGain, 0.03);
      const n = PLUCK[step % 32];
      if (n) { tone(midi(n), nextT, spb * 2.2, "triangle", 0.028, null, musicGain); tone(midi(n + 12), nextT, spb * 1.2, "sine", 0.008, null, musicGain); }
      if (tempo > 1.35 && s8 % 2 === 1) noise(nextT, 0.03, 0.012 * Math.min(2, tempo - 1), 9000, 7000, "highpass", musicGain);
      if (Math.random() < 0.12) [0, 1, 2].forEach(function (i) { tone(midi(84 + [0, 4, 7, 11, 14][(step + i * 2) % 5]), nextT + i * 0.07, 0.9, "sine", 0.006, null, musicGain); });
      nextT += spb; step++;
    }
  }

  const FX = {
    glug: function (f) { if (gate("glug", 0.05)) tone(180 + (f || 0) * 160, 0, 0.09, "sine", 0.09, 90 + (f || 0) * 80); },
    grass: function () { noise(0, 0.25, 0.08, 3000, 600, "bandpass"); [784, 988].forEach(function (f, i) { tone(f, 0.05 + i * 0.06, 0.2, "sine", 0.04); }); },
    sparkle: function () { [1319, 1568, 1976, 2637].forEach(function (f, i) { tone(f, i * 0.05, 0.25, "sine", 0.03); }); },
    baa: function (n) {
      const f = 300 + (n || 1) * 40;
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), t = ac.currentTime;
      o.type = "sawtooth"; o.frequency.value = f; lfo.frequency.value = 18; lg.gain.value = f * 0.05;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      const flt = ac.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = 1400;
      o.connect(flt).connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + 0.4); lfo.stop(t + 0.4);
    },
    pour: function () { if (gate("pour", 0.12)) noise(0, 0.14, 0.04, 2400, 1800, "bandpass"); },
    tap: function () { if (gate("tap", 0.12)) noise(0, 0.14, 0.05, 1600, 1200, "bandpass"); },
    splash: function () { noise(0, 0.5, 0.18, 4000, 300); tone(300, 0, 0.25, "sine", 0.06, 120); },
    sigh: function () { noise(0, 0.7, 0.07, 1200, 300, "bandpass"); },
    alarm: function () { if (gate("alarm", 0.5)) for (let i = 0; i < 6; i++) tone(i % 2 ? 1760 : 1480, i * 0.07, 0.06, "square", 0.018); },
    click: function () { tone(1200, 0, 0.03, "square", 0.025); },
    ping: function () { if (gate("ping", 0.08)) { tone(1568, 0, 0.18, "sine", 0.05); tone(2093, 0.06, 0.2, "sine", 0.035); } },
    whoosh: function () { noise(0, 0.28, 0.12, 400, 4000, "bandpass"); },
    send: function () { tone(600, 0, 0.12, "sine", 0.06, 1400); },
    scrub: function (n) { noise(0, 0.12, 0.08, 2500 + (n || 0) * 500, 5000, "bandpass"); },
    buzz: function () { if (gate("buzz", 0.3)) { tone(110, 0, 0.35, "sawtooth", 0.035); tone(113, 0, 0.35, "square", 0.02); } },
    nag: function () { [880, 660].forEach(function (f, i) { tone(f, i * 0.1, 0.12, "triangle", 0.035); }); },
    pop: function () { if (gate("pop", 0.1)) tone(900 + Math.random() * 500, 0, 0.06, "sine", 0.05, 500); }
  };

  SCS.sound = {
    get muted() { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem("scs.muted", muted ? "1" : "0"); } catch (e) { /* ignore */ }
      if (master) master.gain.value = muted ? 0 : 0.9;
    },
    unlock: function () { ctx(); },
    music: function (on) {
      if (!ctx()) return;
      if (on && !playing) { playing = true; step = 0; nextT = ac.currentTime + 0.05; if (!timer) timer = setInterval(schedule, 40); }
      if (!on && playing) { playing = false; clearInterval(timer); timer = null; }
    },
    tempo: function (k) { tempo = k || 1; },
    duck: function (on) { if (musicGain && ac) musicGain.gain.setTargetAtTime(on ? 0.3 : 1, ac.currentTime, 0.05); },
    fx: function (name, arg) { if (!muted && ac && FX[name]) FX[name](arg); },
    ui: function () { if (!muted && ctx()) tone(880, 0, 0.04, "sine", 0.05); },
    goal: function () { if (!muted && ac) { tone(1046, 0, 0.08, "sine", 0.04); } },
    // Singing bowl
    pass: function () { if (!muted && ac) { tone(528, 0, 1.4, "sine", 0.07); tone(792, 0, 1.1, "sine", 0.03); tone(1056, 0.01, 0.6, "sine", 0.015); } },
    // Deflate, then the candle going out
    fail: function () { if (!muted && ac) { tone(420, 0, 0.45, "triangle", 0.07, 110); noise(0.25, 0.4, 0.08, 1800, 500, "bandpass"); } },
    speed: function () { if (!muted && ac) [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.05, 0.18, "triangle", 0.045); }); },
    boss: function () { if (!muted && ac) { tone(110, 0, 2.2, "sine", 0.12); tone(220, 0, 1.6, "sine", 0.05); noise(0, 0.4, 0.05, 900, 200); } },
    bossWin: function () { if (!muted && ac) [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.07, 0.3, "sine", 0.05); }); },
    over: function () { if (!muted && ac) [659, 587, 523, 392].forEach(function (f, i) { tone(f, i * 0.18, 0.5, "triangle", 0.05); }); }
  };
})();
