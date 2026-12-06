/* Self-Care Speedrun – ALL player-facing writing. Screens and the share text are the studio frame; the rest
   (goal words, Bloop's lines, things inside scenes) is the Unwindr app's voice: calm, upbeat, slightly unhinged. */
(function () {
  "use strict";
  const SCS = (window.SCS = window.SCS || {});

  SCS.TEXT = {
    title: "Self-Care Speedrun",
    app: "Unwindr",
    coach: "Bloop",
    dek: "Unwindr times your self-care. It keeps getting faster.",
    how: "Every task is one move: tap, hold, swipe, or don't touch anything at all. You have four scented candles.",
    keys: "Keyboard: Space to tap or hold, arrows to swipe. P pauses, M mutes.",
    best: "Best",
    journeyBtn: "Wellness Journey",

    verbs: { tap: "tap", hold: "hold", swipe: "swipe", dont: "hands off" },

    // The microgames: goal word (shown for ~1 s), journey name and note, share emoji.
    // `mask` and `serum` only appear inside the 10-step routine boss.
    games: {
      drink:     { word: "Drink!", name: "Hydrate", note: "Mash to chug the bottle.", emoji: "\u{1F4A7}" },
      grass:     { word: "Touch grass!", name: "Touch grass", note: "Tap while the hand is over the grass.", emoji: "\u{1F331}" },
      grateful:  { word: "Be grateful!", name: "Gratitude journal", note: "Tap on a good thing, not a bad one.", emoji: "\u{1F64F}" },
      sleep:     { word: "Sleep!", name: "Count sheep", note: "Tap each sheep over the fence.", emoji: "\u{1F634}" },
      water:     { word: "Water!", name: "Water the plant", note: "Hold to pour, let go at the line.", emoji: "\u{1F33F}" },
      breathe:   { word: "Breathe!", name: "Box breathing", note: "Hold while it grows, let go at the top.", emoji: "\u{1F32C}️" },
      bath:      { word: "Run a bath!", name: "Bubble bath", note: "Hold to fill, let go before it spills.", emoji: "\u{1F6C1}" },
      snooze:    { word: "Snooze!", name: "Sleep in", note: "Hold the button the whole time.", emoji: "⏰" },
      putdown:   { word: "Put it down!", name: "Digital detox", note: "Swipe the phone the way the arrow points.", emoji: "\u{1F4F5}" },
      decline:   { word: "Decline!", name: "Set a boundary", note: "Swipe the invite left.", emoji: "\u{1F645}" },
      cancel:    { word: "Cancel plans!", name: "Protect your peace", note: "Swipe up to send.", emoji: "\u{1F6CB}️" },
      exfoliate: { word: "Exfoliate!", name: "Skincare", note: "Swipe the arrows in order.", emoji: "\u{1F9F4}" },
      still:     { word: "Be still!", name: "Meditate", note: "Touch nothing.", emoji: "\u{1F9D8}" },
      ignore:    { word: "Ignore it!", name: "Ignore your phone", note: "Touch nothing. It's probably fine.", emoji: "\u{1F4F1}" },
      rest:      { word: "Rest day!", name: "Rest day", note: "Touch nothing. The app will cope.", emoji: "\u{1F45F}" },
      letgo:     { word: "Let it go!", name: "Mute the group chat", note: "Touch nothing. Don't reply.", emoji: "\u{1F4AC}" },
      mask:      { word: "Mask on!", name: "Sheet mask", note: "Hold the mask on the whole time.", emoji: "\u{1F9D6}" },
      serum:     { word: "Swipe it away!", name: "Serum ad", note: "Swipe the ad away, any way.", emoji: "✨" }
    },
    failEmoji: "❌",

    // Scene text (drawn in the play area)
    scene: {
      grateful: {
        good: ["sunshine", "a nap", "oat milk", "Wi-Fi", "my dog", "leftovers", "a free Friday", "clean sheets"],
        bad: ["Monday", "a reply-all", "taxes", "a 7am alarm", "my landlord", "a voicemail", "jury duty", "the group project"],
        heading: "Today I'm grateful for"
      },
      decline: { title: "Quick sync", time: "7:00 am", again: "Quick sync?", accept: "Accept", decline: "Decline" },
      cancel: { to: "The group", plans: ["so sorry, can't make it", "ugh, sick, next time?"] },
      snoozeText: "are you up?",
      still: ["3 new emails", "Your parcel is delayed", "Mum liked a photo", "Low battery", "Rent is due", "Update available", "Someone mentioned you", "Your streak is at risk"],
      ignore: "Mum",
      rest: ["Your rings miss you", "You're 9,000 steps behind", "Your watch is disappointed", "Even the sofa moved more", "Rest is for the weak (jk)"],
      letgo: ["who's free sat??", "lol", "ok but hear me out", "SEE ABOVE", "did anyone book", "voice note (4:12)", "\u{1F602}\u{1F602}\u{1F602}", "wait what", "brunch??"],
      letgoHard: "Who's free Saturday?",
      serum: "Glow serum, 40% off!",
      maskLabel: "Hold still. Glow loading."
    },

    // Bloop, between tasks. Picked at random from each pool.
    bloop: {
      start: ["Hi! I'm Bloop. Let's relax. Quickly.", "Welcome back to your wellness journey. Clock's running.", "Deep breath. Not that deep. We're on a schedule."],
      pass: ["Wonderful. Next.", "So calm. Keep going.", "You're thriving. Probably.", "That's self-care, baby.", "Logged. Your wellness is up 3%.", "Gorgeous. Don't stop.", "Amazing. Hydrate later.", "Love that for you.", "Relaxed. Efficiently."],
      fail: ["That's okay. Failing is self-care too. Not really.", "Oops. I've noted that in your journal.", "A candle went out. That's fine. That's fine.", "Let's not dwell. We don't have time to dwell.", "Mistakes help us grow. Grow faster.", "I'm not upset. I'm a blob."],
      speed: ["Great news: we're speeding up!", "Let's relax a bit faster.", "Unwind mode: turbo.", "You've unlocked: less time.", "Calm, but make it quicker.", "Your heart rate looks amazing. Faster!"],
      boss: ["Boss task. This one's a whole routine.", "Big one coming. Three in a row, no breaks.", "Time for a wellness challenge!"],
      bossWin: ["Routine complete. Have a candle back.", "Incredible. Here's a fresh candle.", "Boss beaten. I lit you a new candle."],
      bossWinFull: ["Routine complete. Your candles are all lit already. Wow.", "Boss beaten. No candle needed, you're glowing."],
      bossFail: ["The routine wins this time. Moving on!", "That routine had a lot of steps. Next!"],
      lastCandle: ["Last candle. No pressure. Some pressure.", "One candle left. Breathe. Quickly."],
      practice: ["Practice. Nothing counts. Bliss.", "Again! No pressure.", "Practice makes calm."]
    },

    bosses: [
      { id: "sunday", name: "Sunday scaries", parts: ["breathe", "putdown", "sleep"] },
      { id: "routine", name: "The 10-step routine", parts: ["exfoliate", "mask", "serum"] },
      { id: "retreat", name: "Wellness retreat", parts: ["still", "drink", "letgo"] }
    ],
    bossKicker: "Boss task",
    speedUp: "Speed up!",
    candleBack: "+1 candle",

    // Ranks on the results screen and share card (lowest score first).
    ranks: [
      [0, "Still buffering"],
      [5, "Mildly unwound"],
      [15, "Certified chill"],
      [30, "Weaponised calm"],
      [50, "Enlightened, exhausted"]
    ],

    results: {
      kicker: "Session complete",
      tasks: "self-care tasks",
      time: "Time",
      bosses: "Bosses beaten",
      best: "Best",
      newBest: "New best!",
      fine: "Unwindr recommends a short rest before your next session. Then another session."
    },

    share: {
      line: function (n, time) {
        if (n === 0) return "I opened a self-care app and failed to relax even once in " + time + ".";
        return "I did " + n + " self-care task" + (n === 1 ? "" : "s") + " in " + time + " and still feel tired.";
      },
      copied: "Copied. Paste it in the group chat.",
      cantCopy: "Couldn't copy. Your browser is not relaxed.",
      saved: "Image saved.",
      cantSave: "Couldn't save the image."
    },

    pause: { title: "Paused", line: "Bloop is holding the timer. Bloop is not happy about it." },

    journey: {
      title: "Wellness Journey",
      dek: "Every task you've met. Tap one to practise it. Nothing counts in practice.",
      locked: "Not met yet",
      speed: "Speed",
      play: "Practise",
      bossNote: "Boss tasks are practised one part at a time.",
      saved: "Saved in this browser only."
    },
    practiceHud: function (wins, tries) { return wins + " of " + tries; },
    practiceStop: "Stop practising",
    breatherCount: function (n) { return n + (n === 1 ? " task done" : " tasks done"); },

    seo: "Five-second self-care microgames that keep getting faster, until relaxing is the most stressful thing you do."
  };
})();
