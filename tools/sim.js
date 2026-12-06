/* Self-Care Speedrun – bot balance runs. Plays runs with the real engine and microgames at a few player profiles
   and prints score, run length and which microgames fail most. Re-run after changing SCS.TUNING or a microgame.
   Usage: node tools/sim.js [runs per profile, default 300] */
"use strict";
const path = require("path");
global.window = global;
global.SCS = { silent: true };
["writing", "draw", "games", "game"].forEach(function (f) { require(path.join(__dirname, "..", "js", f + ".js")); });

const N = +(process.argv[2] || 300);
const PROFILES = [
  { name: "slow (0.5 s, sloppy)", react: 0.5, jitter: 0.1, mash: 5, slip: 0.15 },
  { name: "typical (0.38 s)", react: 0.38, jitter: 0.07, mash: 6.5, slip: 0.08 },
  { name: "sharp (0.3 s)", react: 0.3, jitter: 0.05, mash: 8, slip: 0.04 },
  { name: "expert (0.24 s)", react: 0.24, jitter: 0.035, mash: 9, slip: 0.02 }
];

function pct(a, p) { const s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor((s.length - 1) * p)]; }
const fmt = function (sec) { return Math.floor(sec / 60) + ":" + String(Math.round(sec % 60)).padStart(2, "0"); };

PROFILES.forEach(function (pr, pi) {
  const scores = [], times = [], fails = {}, plays = {};
  let bosses = 0;
  for (let r = 0; r < N; r++) {
    const rng = SCS.mulberry(1000 + r * 7 + pi * 100000);
    const run = new SCS.Run({ mode: "run", seed: 5 + r + pi * 10000, met: Object.fromEntries(SCS.ALL_IDS.map(function (i) { return [i, 1]; })),
      onEvent: function (ev, id) {
        if (ev === "pass" || ev === "fail") { const key = id + (run.cur.hard ? "*" : ""); plays[key] = (plays[key] || 0) + 1; if (ev === "fail") fails[key] = (fails[key] || 0) + 1; }
      } });
    const bot = new SCS.Bot(Object.assign({ rng: rng }, pr));
    run.start();
    const dt = 1 / 60;
    while (run.phase !== "over" && run.time < 1800) run.update(dt, bot.input(run, dt));
    scores.push(run.score); times.push(run.time); bosses += run.bossesBeaten;
  }
  console.log("\n" + pr.name + ": score median " + pct(scores, 0.5) + " (p10 " + pct(scores, 0.1) + ", p90 " + pct(scores, 0.9) + ")" +
    ", time median " + fmt(pct(times, 0.5)) + " (p10 " + fmt(pct(times, 0.1)) + ", p90 " + fmt(pct(times, 0.9)) + "), bosses/run " + (bosses / N).toFixed(1));
  const rows = Object.keys(plays).map(function (k) { return [k, (fails[k] || 0) / plays[k], plays[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  console.log("  fail rate: " + rows.slice(0, 10).map(function (r) { return r[0] + " " + Math.round(r[1] * 100) + "%"; }).join(", "));
});
