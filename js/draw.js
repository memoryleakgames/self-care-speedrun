/* Self-Care Speedrun – the Unwindr world's palette and drawing helpers. The play area is soft pastel shapes drawn
   in code: round blobs, no black outlines, no hard shadows (the opposite of the studio frame). As the run speeds up,
   `SCS.D.setPanic(p)` (0..1) pushes every colour toward its saturated studio accent. Scenes draw in a 100x100 square. */
(function () {
  "use strict";
  const SCS = (window.SCS = window.SCS || {});

  // [calm pastel, panic colour]
  const PAL = {
    lav:    ["#D9CCF5", "#8F6BFF"], lavD:   ["#B49DE6", "#6A3FF5"],
    mint:   ["#CDEFDC", "#7CF09A"], mintD:  ["#8DD3AE", "#22C552"],
    peach:  ["#FFDCCB", "#FF8A66"], peachD: ["#F6A988", "#FF5A3C"],
    butter: ["#FFF2BF", "#FFD34D"], butterD:["#F2D27A", "#FFB300"],
    sky:    ["#CBE5FA", "#59B6FF"], skyD:   ["#8EC4EE", "#1E90F0"],
    rose:   ["#F9C6D3", "#FF6F9C"], roseD:  ["#EE9AB0", "#FF3D7A"],
    cream:  ["#FFFAF2", "#FFF6E0"], stone:  ["#DCD7E0", "#C9C2D2"], stoneD: ["#B8B1C2", "#9E95AD"],
    plum:   ["#4B4560", "#2E2640"], plumL:  ["#8C84A3", "#6B5F88"],
    white:  ["#FFFFFF", "#FFFFFF"]
  };
  let panic = 0;
  const cache = {};
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(a, b, t) {
    const A = hex(a), B = hex(b);
    return "rgb(" + A.map(function (v, i) { return Math.round(v + (B[i] - v) * t); }).join(",") + ")";
  }
  function col(k, alpha) {
    const p = PAL[k] || PAL.plum;
    const key = k + panic;
    let c = cache[key];
    if (!c) { c = cache[key] = mix(p[0], p[1], panic * 0.8); }
    if (alpha == null) return c;
    return c.replace("rgb(", "rgba(").replace(")", "," + alpha + ")");
  }

  const D = {
    PAL: PAL,
    col: col,
    setPanic: function (p) {
      const q = Math.round(Math.max(0, Math.min(1, p)) * 20) / 20; // cache-friendly steps
      if (q !== panic) { panic = q; }
    },
    get panic() { return panic; },

    rr: function (ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    },
    fillRR: function (ctx, x, y, w, h, r, c) { D.rr(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); },
    circle: function (ctx, x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); },
    ellipse: function (ctx, x, y, rx, ry, c, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); },
    // A soft wobbly blob (circle with gentle sine bumps).
    blob: function (ctx, x, y, r, c, seed, t, amp) {
      amp = amp == null ? 0.06 : amp; seed = seed || 0; t = t || 0;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const k = 1 + amp * Math.sin(a * 3 + seed + t * 1.3) + amp * 0.6 * Math.sin(a * 5 - seed * 2 + t);
        const px = x + Math.cos(a) * r * k, py = y + Math.sin(a) * r * k;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    },
    line: function (ctx, pts, w, c) {
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke();
    },
    arcLine: function (ctx, x, y, r, a0, a1, w, c) {
      ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = "round"; ctx.stroke();
    },
    text: function (ctx, s, x, y, size, weight, c, align, base) {
      ctx.font = (weight || 700) + " " + size + "px Rubik, system-ui, sans-serif";
      ctx.fillStyle = c; ctx.textAlign = align || "center"; ctx.textBaseline = base || "middle";
      ctx.fillText(s, x, y);
    },
    // Fit text into a width by shrinking the size.
    fitText: function (ctx, s, x, y, size, weight, c, maxW, align) {
      ctx.font = (weight || 700) + " " + size + "px Rubik, system-ui, sans-serif";
      const w = ctx.measureText(s).width;
      if (w > maxW) size = size * maxW / w;
      D.text(ctx, s, x, y, size, weight, c, align);
      return size;
    },
    // A simple calm face: two dot eyes (or closed arcs) and a smile. mood: "calm", "happy", "sad", "sleep", "panic"
    face: function (ctx, x, y, r, mood, c) {
      c = c || col("plum");
      const ex = r * 0.36, ey = -r * 0.12;
      if (mood === "happy") {
        D.arcLine(ctx, x - ex, y + ey, r * 0.13, Math.PI * 1.1, Math.PI * 1.9, r * 0.07, c);
        D.arcLine(ctx, x + ex, y + ey, r * 0.13, Math.PI * 1.1, Math.PI * 1.9, r * 0.07, c);
      } else if (mood === "sleep") {
        D.arcLine(ctx, x - ex, y + ey - r * 0.08, r * 0.13, 0.25, Math.PI - 0.25, r * 0.07, c);
        D.arcLine(ctx, x + ex, y + ey - r * 0.08, r * 0.13, 0.25, Math.PI - 0.25, r * 0.07, c);
      } else {
        const er = mood === "panic" ? r * 0.11 : r * 0.08;
        D.circle(ctx, x - ex, y + ey, er, c); D.circle(ctx, x + ex, y + ey, er, c);
      }
      if (mood === "sad") D.arcLine(ctx, x, y + r * 0.42, r * 0.22, Math.PI * 1.15, Math.PI * 1.85, r * 0.07, c);
      else if (mood === "sleep") D.ellipse(ctx, x, y + r * 0.25, r * 0.07, r * 0.09, c);
      else {
        const w = mood === "panic" ? 0.42 : mood === "happy" ? 0.3 : 0.22;
        D.arcLine(ctx, x, y + r * 0.08, r * w, Math.PI * 0.18, Math.PI * 0.82, r * 0.07, c);
      }
      if (mood !== "sad") { D.circle(ctx, x - r * 0.55, y + r * 0.18, r * 0.1, col("rose", 0.8)); D.circle(ctx, x + r * 0.55, y + r * 0.18, r * 0.1, col("rose", 0.8)); }
    },
    // Bloop, the coach: a lavender blob. Its smile gets wider (and less convincing) with panic.
    bloop: function (ctx, x, y, r, t, mood) {
      const p = panic;
      const squish = 1 + Math.sin(t * (3 + p * 9)) * (0.03 + p * 0.05);
      ctx.save(); ctx.translate(x, y); ctx.scale(1 / squish, squish);
      D.ellipse(ctx, 0, r * 0.92, r * 0.8, r * 0.14, col("plum", 0.12));
      D.blob(ctx, 0, 0, r, col("lavD"), 1.7, t * (1 + p * 3), 0.05 + p * 0.04);
      D.blob(ctx, -r * 0.12, -r * 0.12, r * 0.82, col("lav"), 2.4, t * (1 + p * 3), 0.05);
      D.ellipse(ctx, -r * 0.35, -r * 0.45, r * 0.18, r * 0.1, col("white", 0.7), -0.5);
      D.face(ctx, 0, r * 0.05, r * 0.8, mood || (p > 0.6 ? "panic" : "calm"));
      ctx.restore();
    },
    // A phone: rounded slab with a screen. Optional glow.
    phone: function (ctx, x, y, w, h, rot, glow, screen) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
      if (glow) { D.fillRR(ctx, -w / 2 - glow, -h / 2 - glow, w + glow * 2, h + glow * 2, w * 0.22 + glow, col("butter", 0.55)); }
      D.fillRR(ctx, -w / 2, -h / 2, w, h, w * 0.18, col("plum"));
      D.fillRR(ctx, -w / 2 + w * 0.07, -h / 2 + w * 0.07, w * 0.86, h - w * 0.14, w * 0.12, screen || col("sky"));
      ctx.restore();
    },
    // A scented candle (the lives). lit: 1 = lit, 0 = out; puff 0..1 = smoke after blowing out.
    candle: function (ctx, x, y, s, lit, t, puff) {
      D.fillRR(ctx, x - s * 0.36, y - s * 0.2, s * 0.72, s * 0.7, s * 0.12, col("cream"));
      D.fillRR(ctx, x - s * 0.36, y + s * 0.12, s * 0.72, s * 0.22, s * 0.04, col("rose"));
      D.line(ctx, [x, y - s * 0.2, x, y - s * 0.34], s * 0.06, col("plum"));
      if (lit) {
        const f = 1 + Math.sin(t * 13 + x) * 0.08;
        D.circle(ctx, x, y - s * 0.5, s * 0.26 * f, col("butter", 0.45));
        D.ellipse(ctx, x, y - s * 0.5, s * 0.1 * f, s * 0.18 * f, col("peachD"));
        D.ellipse(ctx, x, y - s * 0.46, s * 0.05, s * 0.09, col("butter"));
      } else if (puff > 0) {
        for (let i = 0; i < 3; i++) D.circle(ctx, x + Math.sin(puff * 6 + i) * s * 0.12, y - s * (0.4 + puff * 0.6 + i * 0.15), s * 0.08 * (1 - puff * 0.5), col("stoneD", 0.7 * (1 - puff)));
      }
    },
    // The verb icon under the goal word.
    verbIcon: function (ctx, verb, x, y, s, t) {
      const c = col("plum");
      if (verb === "tap") {
        const k = (t * 2) % 1;
        D.arcLine(ctx, x, y, s * (0.2 + k * 0.3), 0, Math.PI * 2, s * 0.05, col("plum", 1 - k));
        D.circle(ctx, x, y, s * 0.16, c);
      } else if (verb === "hold") {
        D.arcLine(ctx, x, y, s * 0.34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ((t * 0.9) % 1), s * 0.08, c);
        D.circle(ctx, x, y, s * 0.2, c);
      } else if (verb === "swipe") {
        const k = (t * 1.6) % 1;
        D.line(ctx, [x - s * 0.4, y, x + s * 0.4, y], s * 0.08, c);
        D.line(ctx, [x + s * 0.18, y - s * 0.2, x + s * 0.4, y, x + s * 0.18, y + s * 0.2], s * 0.08, c);
        D.circle(ctx, x - s * 0.3 + k * s * 0.6, y, s * 0.1, col("plum", 0.5));
      } else {
        D.arcLine(ctx, x, y, s * 0.36, 0, Math.PI * 2, s * 0.07, c);
        D.line(ctx, [x - s * 0.25, y + s * 0.25, x + s * 0.25, y - s * 0.25], s * 0.07, c);
        D.fillRR(ctx, x - s * 0.12, y - s * 0.16, s * 0.24, s * 0.3, s * 0.08, col("plumL"));
      }
    },
    // A big direction arrow (swipe games). dir: L R U D
    arrow: function (ctx, dir, x, y, s, c) {
      const a = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 }[dir];
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.14); ctx.lineTo(s * 0.1, -s * 0.14); ctx.lineTo(s * 0.1, -s * 0.34); ctx.lineTo(s * 0.5, 0);
      ctx.lineTo(s * 0.1, s * 0.34); ctx.lineTo(s * 0.1, s * 0.14); ctx.lineTo(-s * 0.5, s * 0.14); ctx.closePath();
      ctx.fillStyle = c; ctx.fill();
      ctx.restore();
    },
    // Soft decorative background blobs, so every scene has the calm-app look.
    decor: function (ctx, keyA, keyB, t, seed) {
      seed = seed || 0;
      D.blob(ctx, -8 + seed * 3, 14, 30, col(keyA, 0.55), seed, t * 0.3, 0.08);
      D.blob(ctx, 108 - seed * 2, 88, 34, col(keyB, 0.5), seed + 2, t * 0.3, 0.08);
      D.circle(ctx, 92, 10 + seed, 6, col(keyB, 0.5));
      D.circle(ctx, 8, 92 - seed, 4, col(keyA, 0.6));
    }
  };
  SCS.D = D;
})();
