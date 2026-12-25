/* PriVision website script.
   1. Optional images: a portrait falls back to the person's initials when its file is missing.
   2. Header visualization: an illustrated person is wiped into anonymous blocks.
      The blocks hide who it is; the eyes and mouth drawn over them keep the expression and gaze. */
(function () {
  'use strict';

  /* ---------- 1. Optional images ---------- */

  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.hasAttribute('data-optional')) t.remove();
  }, true);
  Array.prototype.forEach.call(document.querySelectorAll('img[data-optional]'), function (img) {
    if (img.complete && img.naturalWidth === 0) img.remove();
  });

  /* ---------- 2. Header visualization ---------- */

  var canvas = document.getElementById('viz');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var outExpression = document.getElementById('viz-expression');
  var outGaze = document.getElementById('viz-gaze');

  // Logical drawing size. The canvas is scaled to its CSS width, so these never change.
  var W = 480, H = 352;
  var BLOCK = 32;                       // block size on the de-identified side
  var EYE_Y = 160, EYE_L = 214, EYE_R = 266, MOUTH_Y = 206;
  var TAU = 6.2832;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var colors = {};
  var scale = 1;

  function readColors() {
    var css = getComputedStyle(document.documentElement);
    ['identity', 'button', 'line', 'ink', 'bg', 'alt'].forEach(function (k) {
      colors[k] = css.getPropertyValue('--' + k).trim();
    });
  }

  /* --- De-identified side: which blocks the figure covers, each with a random strength --- */

  function inFigure(x, y) {
    if (Math.abs(x - 240) < 64 && y > 58 && y < 234) return true;         // head and hair
    if (Math.abs(x - 240) < 26 && y > 196 && y < 274) return true;        // neck
    var a = (x - 240) / 165, b = (y - 380) / 124;
    return y > 256 && a * a + b * b < 1;                                  // shoulders
  }
  var blocks = [];
  (function build() {
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var j = 0; j < H / BLOCK; j++) {
      for (var i = 0; i < W / BLOCK; i++) {
        var hit = 0;
        for (var b = 0; b < 4; b++) for (var a = 0; a < 4; a++) {
          if (inFigure(i * BLOCK + (a + 0.5) * 8, j * BLOCK + (b + 0.5) * 8)) hit++;
        }
        blocks.push({ x: i * BLOCK, y: j * BLOCK, on: hit / 16 > 0.3, base: 0.3 + 0.5 * rnd(), phase: rnd() * TAU });
      }
    }
  })();

  /* --- Drawing helpers --- */

  // Fill the current path with the identity colour at a given strength, over an opaque base.
  function tint(strength) {
    ctx.globalAlpha = 1; ctx.fillStyle = colors.alt; ctx.fill();
    ctx.globalAlpha = strength; ctx.fillStyle = colors.identity; ctx.fill();
    ctx.globalAlpha = 1;
  }
  function ellipse(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); }
  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }
  function mouthPath(smile) {
    ctx.beginPath();
    ctx.moveTo(222, MOUTH_Y - 3 * smile);
    ctx.quadraticCurveTo(240, MOUTH_Y + 15 * smile, 258, MOUTH_Y - 3 * smile);
  }

  // The identifiable side: a flat, geometric cartoon of a generic person. It depicts nobody.
  // Skin, hair and backdrop are fixed colours; the T-shirt takes the page's identity colour.
  var SKIN = '#e6a983', SKIN_SHADE = '#d7946d', SKIN_LINE = '#b46f4c', HAIR = '#2a2140', BLUSH = '#e0705c', BACKDROP = '#e7e0fa';

  function fillWith(color, alpha) { ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1; }
  function line(color, width, alpha) { ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.globalAlpha = 1; }

  function drawPerson(face) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    ellipse(240, 176, 150, 150); fillWith(BACKDROP);

    // T-shirt, with two sleeve creases
    ctx.beginPath();
    ctx.moveTo(80, H);
    ctx.bezierCurveTo(86, 300, 120, 268, 170, 258);
    ctx.lineTo(310, 258);
    ctx.bezierCurveTo(360, 268, 394, 300, 400, H);
    ctx.closePath(); fillWith(colors.alt); fillWith(colors.identity);
    ctx.beginPath(); ctx.moveTo(150, H); ctx.lineTo(164, 312); ctx.moveTo(330, H); ctx.lineTo(316, 312); line('#000000', 3, 0.16);

    // Neck, then the collar band around its base
    roundedRect(214, 198, 52, 74, 26); fillWith(SKIN_SHADE);
    ctx.beginPath(); ctx.moveTo(208, 254); ctx.quadraticCurveTo(240, 298, 272, 254);
    line(colors.alt, 10); line(colors.identity, 10); line('#ffffff', 10, 0.45);

    // Ears
    [182, 298].forEach(function (x) {
      ellipse(x, 166, 11, 15); fillWith(SKIN);
      ellipse(x, 167, 4.5, 8); fillWith(SKIN_SHADE);
    });

    // Head: a rounded block with a squared jaw
    roundedRect(186, 84, 108, 150, 36); fillWith(SKIN);
    ctx.beginPath(); ctx.moveTo(226, 236); ctx.quadraticCurveTo(240, 241, 254, 236); line(SKIN_LINE, 2.5);

    // Hair: one flat shape with a straight fringe and a longer sweep on one side
    ctx.beginPath();
    ctx.moveTo(178, 158);
    ctx.bezierCurveTo(168, 98, 196, 56, 244, 56);
    ctx.bezierCurveTo(290, 56, 312, 94, 302, 158);
    ctx.lineTo(294, 158);
    ctx.bezierCurveTo(296, 136, 292, 122, 280, 114);
    ctx.lineTo(226, 114);
    ctx.bezierCurveTo(204, 114, 190, 130, 187, 158);
    ctx.closePath(); fillWith(HAIR);

    // Brows: thick bars that lift a little with a smile
    var lift = 2.5 * face.smile;
    ctx.beginPath();
    ctx.moveTo(202, 139 - lift); ctx.lineTo(226, 137 - lift);
    ctx.moveTo(254, 137 - lift); ctx.lineTo(278, 139 - lift);
    line(HAIR, 6.5);

    // Eyes: solid dots that slide with the gaze
    [EYE_L, EYE_R].forEach(function (x) {
      if (face.blink) { ctx.beginPath(); ctx.moveTo(x - 6, EYE_Y + 1); ctx.lineTo(x + 6, EYE_Y + 1); line(HAIR, 3.5); }
      else { ellipse(x + face.gaze, EYE_Y, 5.4, 5.4); fillWith(HAIR); }
    });

    // Nose: one angled line. Cheeks: three short blush strokes each.
    ctx.beginPath(); ctx.moveTo(243, 162); ctx.lineTo(236, 187); ctx.lineTo(246, 187); line(SKIN_LINE, 2.5);
    ctx.beginPath();
    [198, 271].forEach(function (x) {
      for (var k = 0; k < 3; k++) { ctx.moveTo(x + k * 6, 191); ctx.lineTo(x + k * 6 + 4, 183); }
    });
    line(BLUSH, 2.2, 0.7);

    // Mouth: a line when neutral, opening into a smile that shows teeth
    var s = face.smile, top = MOUTH_Y - 2 * s;
    function mouthShape() {
      ctx.beginPath();
      ctx.moveTo(223, top);
      ctx.quadraticCurveTo(240, top + 3 * s, 257, top);
      ctx.quadraticCurveTo(240, top + 4 + 24 * s, 223, top);
      ctx.closePath();
    }
    mouthShape(); fillWith(HAIR); line(HAIR, 3);
    if (s > 0.3) {
      ctx.save(); mouthShape(); ctx.clip();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(220, top - 3, 40, 5 + 6 * s);
      ctx.restore();
    }
  }

  // The de-identified side: anonymous blocks, then only the cues that should survive.
  function drawBlocks(t, face, from) {
    blocks.forEach(function (b) {
      if (b.x + BLOCK < from) return;
      ctx.globalAlpha = b.on ? b.base + 0.07 * Math.sin(t * 1.3 + b.phase) : 0.5;
      ctx.fillStyle = b.on ? colors.button : colors.line;
      roundedRect(b.x + 2, b.y + 2, BLOCK - 4, BLOCK - 4, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colors.ink; ctx.fillStyle = colors.ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [EYE_L, EYE_R].forEach(function (x) {
      ctx.lineWidth = 2.5;
      if (face.blink) {
        ctx.beginPath(); ctx.moveTo(x - 9, EYE_Y + 1); ctx.lineTo(x + 9, EYE_Y + 1); ctx.stroke();
      } else {
        ellipse(x, EYE_Y, 10.5, 7.5); ctx.stroke();
        ellipse(x + face.gaze, EYE_Y, 3.6, 3.6); ctx.fill();
      }
    });
    ctx.lineWidth = 3.5;
    mouthPath(face.smile); ctx.stroke();
  }

  /* --- Scene --- */

  var wipe = W / 2;        // x position of the dividing line
  var pointerX = null;     // where the visitor last pointed, if recently
  var pointerAt = 0;

  // The face's state at time t: it alternates between neutral and smiling, looks left and right, and blinks.
  function faceAt(t) {
    if (reduceMotion) return { smile: 1, gaze: 0, blink: false };
    var s = 0.5 + 0.5 * Math.sin(t * 0.8 + 0.6);
    var g = Math.max(-1, Math.min(1, 1.7 * Math.sin(t * 0.55)));
    return { smile: Math.max(0, Math.min(1, (s - 0.3) / 0.4)), gaze: 4.4 * g, blink: (t % 4.3) > 4.16 };
  }

  function setText(el, value) { if (el && el.textContent !== value) el.textContent = value; }

  function draw(t) {
    var face = faceAt(t);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, wipe, H); ctx.clip();
    drawPerson(face);
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.rect(wipe, 0, W - wipe, H); ctx.clip();
    drawBlocks(t, face, wipe);
    ctx.restore();

    // Dividing line and handle
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.ink;
    ctx.fillRect(wipe - 1, 0, 2, H);
    ellipse(wipe, H - 44, 13, 13); ctx.fill();
    ctx.strokeStyle = colors.bg; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(wipe - 3, H - 48); ctx.lineTo(wipe - 7, H - 44); ctx.lineTo(wipe - 3, H - 40);
    ctx.moveTo(wipe + 3, H - 48); ctx.lineTo(wipe + 7, H - 44); ctx.lineTo(wipe + 3, H - 40);
    ctx.stroke();

    setText(outExpression, face.smile > 0.5 ? 'Smiling' : 'Neutral');
    setText(outGaze, face.gaze < -2 ? 'Left' : face.gaze > 2 ? 'Right' : 'Center');
  }

  function resize() {
    var cssW = canvas.clientWidth;
    if (!cssW) return;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * H / W * dpr);
    scale = canvas.width / W;
  }

  /* Animation loop. It stops while the canvas is off screen or the tab is hidden. */
  var running = false, visible = true, start = null;

  function frame(now) {
    if (!running) return;
    if (start === null) start = now;
    var t = (now - start) / 1000;
    var target = W * (0.5 + 0.3 * Math.sin(t * 0.5));
    if (pointerX !== null && now - pointerAt < 2500) target = pointerX; else pointerX = null;
    wipe += (target - wipe) * 0.09;
    draw(t);
    requestAnimationFrame(frame);
  }
  function setRunning(on) {
    if (reduceMotion) return;
    if (on && !running) { running = true; requestAnimationFrame(frame); }
    if (!on) running = false;
  }
  function refresh() { resize(); readColors(); if (!running) draw(0); }

  function point(e) {
    var r = canvas.getBoundingClientRect();
    pointerX = Math.max(20, Math.min(W - 20, (e.clientX - r.left) / r.width * W));
    pointerAt = performance.now();
    if (reduceMotion) { wipe = pointerX; draw(0); }
  }
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);

  window.addEventListener('resize', refresh);
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', refresh);
  }
  if (window.MutationObserver) {
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      setRunning(visible && !document.hidden);
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () { setRunning(visible && !document.hidden); });

  refresh();
  setRunning(true);
})();
