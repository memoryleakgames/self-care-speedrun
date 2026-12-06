# Self-Care Speedrun (retired 6 Dec 2026)

Replaced by Some Me-Time (`../some-me-time/`, https://memoryleakgames.com/some-me-time/) after the owner's playtest:
the 5-second timer made it unreadable. `index.html` is now only a redirect to the new game; the old game's files are
still here but no longer served from the page. The unpushed "Chill pace" attempt is kept on the local branch
`chill-pace`. Bloop, the palette and the drawing and audio code moved to Some Me-Time.

---

# Self-Care Speedrun

Studio-wide rules (stack, look, palette, tone, git) are in `../CLAUDE.md`. This file adds game-specific detail.
Repo `memoryleakgames/self-care-speedrun` (public, created 5 Dec 2026), served by GitHub Pages from `main` at
https://memoryleakgames.com/self-care-speedrun/, so pushing to `main` publishes: ask first. The home page card
uses `images/home-card.png` (copy it to the site again after re-rendering).
`DESIGN.md` summarises the design the owner approved on 5 Dec 2026
(full doc: https://claude.ai/artifact/Dg9aPZogDwxEExrD5VkBdu); change it when the rules change.
Writing review doc (all player-facing copy, from writing.js, 5 Dec 2026): https://claude.ai/artifact/JyKKsp38Bg4stnJYwJSCt5

## What it is
Five-second self-care microgames inside **Unwindr**, a pushy pastel wellness app with a blob coach, **Bloop**. Endless
run, 4 scented candles (lives), a speed step every 5 tasks, a 3-part boss every 10 (beat it for a candle back), hard
variants from the third speed step. Every microgame uses one verb anywhere on the screen: tap, hold, swipe or don't.
Play area: the Unwindr world (pastel close-ups drawn in code, no outlines, saturating with speed). Menus, results,
the journey, corner buttons and the share card: the studio frame.

## Layout
Classic scripts sharing `window.SCS`; load order writing, audio, draw, games, game, card, main.
- `js/writing.js` – ALL player-facing writing: screen copy, goal words / journey names / share emoji per microgame
  (`games`), scene text, Bloop's line pools (`bloop`), bosses, ranks, results, share text.
- `js/draw.js` – `SCS.D`: the pastel palette (`PAL`, each colour has a calm and a panic value; `setPanic(p)` mixes),
  shape helpers (`rr`, `blob`, `face`, `bloop`, `phone`, `candle`, `verbIcon`, `arrow`, `decor`). Scenes draw in a
  100x100 square.
- `js/games.js` – `SCS.GAMES`: 16 microgames + 2 boss-only parts (`mask`, `serum`). Each has `verb`, `dur` (game
  seconds), `bg`/`decor` colour keys, `init`, `update(s, dt, inp)`, optional `timeout`, `draw`, `bot(s, look)`.
  Positions are functions of `s.t` where possible so the bot can look ahead. `SCS.GAME_IDS` = the 16 in runs.
- `js/game.js` – `SCS.TUNING` (all numbers), `SCS.Run` (phases breather → goal → play → result; bossCard; over),
  `SCS.Bot` (title demo and the sim), `SCS.render`, `SCS.drawScene`. Game time runs `k` times faster than real time:
  +0.15 per step to 2.0, then a slow creep (+0.07 per step) to 3.0 so every run ends.
- `js/audio.js` – Web Audio: spa loop (tempo = speed), pass/fail/speed/boss sounds, per-microgame `fx(name)`.
  Mute in `scs.muted`.
- `js/card.js` – `SCS.sceneCanvas` (any scene at any size and panic; `STILLS` picks good moments), `drawShare`
  (1080x1080), `drawPreview` (1200x630 link preview / 1200x675 home card).
- `js/main.js` – screens (body class `st-*`), input, frame loop, demo, journey + practice, results, sharing.
  Console helpers: `SCS.debug.run()`, `.jump(tasks)`, `.lives(n)`, `.end()`, `.play(id, hard)`, `.forget()`.
- `tools/sim.js` – `node tools/sim.js [runs]`: bot runs at four reaction profiles with the real engine; prints score,
  run length and the most-failed microgames (`*` = hard variant). Re-run after changing `TUNING` or a microgame.
  5 Dec 2026: slow ~2:55, typical ~4:54, sharp ~7:07, expert ~9:13 (bots anticipate better than people do).
- `tools/make_images.py` – renders `images/social-card.png`, `images/home-card.png` (from `social/card.html`) and
  `icons/` (from `tools/icon.html`, Bloop) with headless Edge. Re-run after the look changes.

## Rules worth knowing
- Input: `{ tap, down, swipe }` per frame; the engine adds `released` and `any`. Taps and swipes count only in the play
  phase; holding through the goal card counts as already holding. Don't games fail on any press or swipe.
- Score = tasks passed (boss parts count). History (share emoji) records every task, ❌ for fails.
- First time a microgame is ever met, its goal card stays 1.5 s with "New!" and its one-line note.
- Saved in localStorage only: `scs.best`, `scs.met` (journey), `scs.muted`.
- Short screens (`max-height: 430px`): menus put buttons in a right-hand column; check every menu at 700x260.
  Narrow screens (< 520px wide) put the timer bar on a second HUD row.
- Local server: the launch config `self-care-speedrun` (port 8200) serves this folder; the `inbox-zero-hero` config
  (port 8180) serves the whole studio folder, so the game is also at http://localhost:8180/self-care-speedrun/.
- Testing tip: step the engine by hand (`r.update(1/60, bot.input(r, 1/60))`) with an `SCS.Bot`; screenshots in the
  Browser pane can show a stale frame.
