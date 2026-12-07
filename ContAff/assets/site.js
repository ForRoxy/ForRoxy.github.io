/* ContAff project page: teaser, scoring lab, paired examples, method highlight, results. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PAIR = 'media/pairs/';

  function press(group, btn) {
    $$('button', group).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  }
  function swapImg(img, src) {
    if (img.getAttribute('src') === src) return;
    if (reduceMotion || !img.getAttribute('src')) { img.src = src; return; }
    img.style.opacity = '0';
    const next = new Image();
    next.onload = () => { img.src = src; requestAnimationFrame(() => { img.style.opacity = '1'; }); };
    next.src = src;
  }

  /* ---------------- teaser ---------------- */
  (function teaser() {
    const root = $('#teaser');
    if (!root) return;
    const notes = {
      a: { gt: 'contact on the <b>body</b>', ours: 'marks the <b>body</b>', iagnet: 'marks the <b>upper body</b>' },
      b: { gt: 'contact moves to the <b>pump</b>', ours: 'moves to the <b>pump</b>', iagnet: 'stays on the <b>upper body</b>' }
    };
    ['a', 'b'].forEach(f => ['gt', 'ours', 'iagnet'].forEach(m => { new Image().src = `${PAIR}bottle-${f}-${m}.png`; }));
    let frame = 'a', timer = null;
    const play = $('#teaser-play');
    function show(f) {
      frame = f;
      $$('.shot', root).forEach(b => {
        const on = b.dataset.frame === f;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      $$('.map-stack', root).forEach(s => swapImg($('img', s), `${PAIR}bottle-${f}-${s.dataset.model}.png`));
      $$('.map-note', root).forEach(n => { n.innerHTML = notes[f][n.dataset.note]; });
    }
    function start() {
      stop();
      timer = setInterval(() => show(frame === 'a' ? 'b' : 'a'), 2600);
      play.textContent = 'Pause'; play.setAttribute('aria-pressed', 'true');
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
      play.textContent = 'Play'; play.setAttribute('aria-pressed', 'false');
    }
    $$('.shot', root).forEach(b => b.addEventListener('click', () => { stop(); show(b.dataset.frame); }));
    play.addEventListener('click', () => (timer ? stop() : start()));
    show('a');
    if (reduceMotion) stop(); else start();
  })();

  /* ---------------- scoring lab: rotatable 3D point clouds, exact Setting 2 formulas ---------------- */
  (function lab() {
    const cg = $('#lab-gt'), cp = $('#lab-pred'), DATA = window.CONTAFF_PC;
    if (!cg || !cp || !DATA) return;
    const DIFF = 0.08, STABLE = 0.03, PRED = 0.03;      // thresholds from the evaluation code
    const PARTS = {
      jug: { a: 'handle', b: 'body', w: 'rim', pair: '<b>A</b> grasps the handle. <b>B</b> wraps the body with the thumb on the back.' },
      cleaner: { a: 'handle', b: 'cap', w: 'shoulder', pair: '<b>A</b> grasps the handle. <b>B</b> twists the cap.' }
    };
    let seed = 11;
    const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const objs = {};
    for (const k of Object.keys(DATA)) {
      const d = DATA[k], n = d.A.length;
      const P = new Float32Array(d.p.length);
      for (let i = 0; i < P.length; i++) P[i] = d.p[i] / 1000;
      const f = a => Float32Array.from(a, v => v / 100);
      const tA = f(d.A), tB = f(d.B);
      objs[k] = { n, P, tA, tB, W: f(d.W), dT: tA.map((v, i) => v - tB[i]),
        na: Float32Array.from({ length: n }, rnd), nb: Float32Array.from({ length: n }, rnd) };
    }
    let obj = 'jug', view = 'delta';
    const follow = $('#lab-follow'), gain = $('#lab-gain'), noise = $('#lab-noise');
    const presets = { follow: [1, 1, 0], repeat: [0, 1, 0], drift: [0.5, 1, 0], noisy: [1, 1, 0.08] };
    const clip = v => Math.max(0, Math.min(1, v));
    let cur = null;                                       // current s_A, s_B, Δs

    function metrics(dt, ds) {
      let tp = 0, fp = 0, fn = 0, changed = 0, sign = 0, absT = 0, absS = 0, stable = 0, stableOk = 0;
      for (let i = 0; i < dt.length; i++) {
        const c = Math.abs(dt[i]) >= DIFF, pc = Math.abs(ds[i]) >= PRED, st = Math.abs(dt[i]) <= STABLE;
        if (c && pc) tp++; else if (!c && pc) fp++; else if (c && !pc) fn++;
        if (c) { changed++; if (dt[i] * ds[i] > 0) sign++; absT += Math.abs(dt[i]); absS += Math.abs(ds[i]); }
        if (st) { stable++; if (Math.abs(ds[i]) <= PRED) stableOk++; }
      }
      const r = absS / Math.max(absT, 1e-12);
      return { ciou: tp / Math.max(tp + fp + fn, 1), dir: sign / Math.max(changed, 1), mag: r > 0 ? Math.min(r, 1 / r) : 0, stab: stableOk / Math.max(stable, 1) };
    }

    /* ---- renderer ---- */
    let yaw = 0.42, pitch = 0.3, spin = !reduceMotion, dirty = true;
    const GREY = [190, 192, 196], ORANGE = [224, 112, 15], UP = [200, 55, 45], DN = [47, 103, 178];
    function heat(v, depth) {                             // contact colormap (grey -> orange), shaded by depth
      const t = Math.min(1, Math.max(0, v) / 0.85);
      const shade = 0.82 + 0.18 * depth;
      return `rgb(${GREY.map((g, k) => Math.round((g + (ORANGE[k] - g) * t) * (t > 0 ? 1 : shade))).join(',')})`;
    }
    function signed(v, depth) {                           // v > 0: more contact in B (red); v < 0: more in A (blue)
      const t = Math.min(1, Math.pow(Math.abs(v) / 0.75, 0.7)), c = v >= 0 ? UP : DN;
      const shade = 0.82 + 0.18 * depth;
      return `rgb(${GREY.map((g, k) => Math.round((g + (c[k] - g) * t) * (t > 0.05 ? 1 : shade))).join(',')})`;
    }
    function draw(cv, vals, mode) {
      const o = objs[obj], dpr = window.devicePixelRatio || 1;
      const W = cv.clientWidth || 300, H = Math.round(W * (W > 420 ? 0.72 : 1.0));
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cpz = Math.cos(pitch), spz = Math.sin(pitch);
      const n = o.n, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = o.P[3 * i], y = o.P[3 * i + 1], z = o.P[3 * i + 2];
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        X[i] = x1; Y[i] = y * cpz - z1 * spz; Z[i] = y * spz + z1 * cpz;
      }
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Z[a] - Z[b]);
      const s = Math.min(W, H) * 0.46, r0 = Math.max(1.6, Math.min(W, H) / 140);
      for (const i of order) {
        const depth = (Z[i] + 1) / 2;
        ctx.beginPath();
        ctx.arc(W / 2 + X[i] * s, H / 2 - Y[i] * s, r0 * (0.75 + 0.45 * depth), 0, Math.PI * 2);
        ctx.fillStyle = mode === 'delta' ? signed(-vals[i], depth) : heat(vals[i], depth);
        ctx.fill();
      }
    }
    function paint() {
      if (!cur) return;
      const o = objs[obj];
      if (view === 'a') { draw(cg, o.tA, 'heat'); draw(cp, cur.sA, 'heat'); }
      else if (view === 'b') { draw(cg, o.tB, 'heat'); draw(cp, cur.sB, 'heat'); }
      else { draw(cg, o.dT, 'delta'); draw(cp, cur.dS, 'delta'); }
    }
    let visible = true;
    function loop() {
      if (spin && visible) { yaw += 0.004; dirty = true; }
      if (dirty && visible) { paint(); dirty = false; }
      requestAnimationFrame(loop);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe($('#lab'));
    let drag = null;
    [cg, cp].forEach(cv => {
      cv.style.touchAction = 'none';
      cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; spin = false; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => {
        if (!drag) return;
        yaw = drag.yaw + (e.clientX - drag.x) * 0.01;
        pitch = Math.max(-1.3, Math.min(1.3, drag.pitch + (e.clientY - drag.y) * 0.01));
        dirty = true;
      });
      const end = () => { drag = null; };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    });
    $('#lab-reset').addEventListener('click', () => { yaw = 0.42; pitch = 0.3; spin = !reduceMotion; dirty = true; });
    window.addEventListener('resize', () => { dirty = true; });

    /* ---- model + metrics ---- */
    function update() {
      const o = objs[obj], f = +follow.value, g = +gain.value, nz = +noise.value, n = o.n;
      const sA = new Float32Array(n), sB = new Float32Array(n), dS = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const mapB = f <= 0.5 ? (1 - f / 0.5) * o.tA[i] + (f / 0.5) * o.W[i] : (1 - (f - 0.5) / 0.5) * o.W[i] + ((f - 0.5) / 0.5) * o.tB[i];
        sA[i] = clip(g * o.tA[i] + nz * o.na[i]);
        sB[i] = clip(g * mapB + nz * o.nb[i]);
        dS[i] = sA[i] - sB[i];
      }
      cur = { sA, sB, dS };
      const m = metrics(o.dT, dS);
      for (const k of ['ciou', 'dir', 'mag', 'stab']) {
        const el = $(`.meter[data-k="${k}"]`);
        $('i', el).style.width = (m[k] * 100).toFixed(1) + '%';
        $('.m-val', el).textContent = m[k].toFixed(3);
      }
      const p = PARTS[obj];
      let msg;
      if (dS.every(v => Math.abs(v) < 1e-9)) {
        msg = `Both predictions are the same map on the ${p.a}. Every stable point stays stable, so Stable Rate is 1, yet nothing that should change does, so the other three scores are 0. This is why the four metrics are read together.`;
      } else if (f > 0.15 && f < 0.85) {
        msg = `The B prediction left the ${p.a} but landed on the ${p.w} instead of the ${p.b}. Points that should stay fixed now change, which costs Change IoU and Stable Rate.`;
      } else if (f <= 0.15) {
        msg = `The B prediction barely leaves the ${p.a}, so most of the real change goes undetected.`;
      } else if (nz > 0.04) {
        msg = 'The contact is tracked, but noise changes points that should stay fixed. Stable Rate and Change IoU drop while Direction stays high.';
      } else if (Math.abs(g - 1) > 0.25) {
        msg = 'The response is on the right part, but its total size differs from the target. Magnitude measures exactly this.';
      } else {
        msg = `The prediction moves with the hand: contact leaves the ${p.a} and appears on the ${p.b}, and the rest of the object stays unchanged. Change IoU stays a little below 1 because small changes between 0.03 and 0.08 count as predicted change but not as target change.`;
      }
      $('#lab-read').textContent = msg;
      dirty = true;
    }
    function labels() {
      const p = PARTS[obj];
      $('#lab-pair').innerHTML = p.pair;
      $('#end-a').textContent = `${p.a} (as in A)`; $('#end-w').textContent = p.w; $('#end-b').textContent = `${p.b} (as in B)`;
      const caps = { a: ['Target, frame A', 'Prediction, frame A'], b: ['Target, frame B', 'Prediction, frame B'], delta: ['Target change Δt', 'Predicted change Δs'] }[view];
      $('#cap-gt').textContent = caps[0]; $('#cap-pred').textContent = caps[1];
      $('#lab-legend').innerHTML = view === 'delta'
        ? '<span>more contact in A</span><i class="signed"></i><span>more contact in B</span>'
        : '<span>no contact</span><i class="contact"></i><span>contact</span>';
    }
    function setPreset(name) {
      const [f, g, n] = presets[name];
      follow.value = f; gain.value = g; noise.value = n;
      $$('.presets button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === name)));
      update();
    }
    $$('.presets button').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.preset)));
    [follow, gain, noise].forEach(el => el.addEventListener('input', () => {
      $$('.presets button').forEach(b => b.setAttribute('aria-pressed', 'false'));
      update();
    }));
    $$('[data-lobj]').forEach(b => b.addEventListener('click', () => { obj = b.dataset.lobj; press(b.parentNode, b); labels(); update(); }));
    $$('[data-lview]').forEach(b => b.addEventListener('click', () => { view = b.dataset.lview; press(b.parentNode, b); labels(); dirty = true; }));
    labels();
    setPreset('follow');
    requestAnimationFrame(loop);
  })();

  /* ---------------- paired examples ---------------- */
  (function viewer() {
    const root = $('#viewer');
    if (!root) return;
    const text = {
      bottle: {
        a: 'Frame A: the hand wraps the bottle body. ContAff-Bind marks the body; IAGNet and GREAT mark the upper body.',
        b: 'Frame B: the hand holds the pump. The target moves to the pump and ContAff-Bind moves with it, while IAGNet and GREAT stay on the upper body.',
        delta: 'Signed pointwise difference between the two frames, as in the paper. Colored points change between A and B; grey points stay the same.'
      },
      bowl: {
        a: 'Frame A: contact covers the left wall of the bowl. ContAff-Bind follows it; IAGNet marks the right side and GREAT gives a weak, scattered map.',
        b: 'Frame B: contact moves to the right rim. Every model marks the right side here, so this frame alone cannot tell them apart.',
        delta: 'Signed pointwise difference between the two frames, as in the paper. Only a model that moved with the contact shows change on both sides of the bowl.'
      }
    };
    let obj = 'bottle', view = 'a';
    const caps = { a: 'Interaction A', b: 'Interaction B', delta: 'Interactions A (top) and B' };
    function render() {
      root.dataset.obj = obj;
      const rgb = $('#v-rgb'), rgb2 = $('#v-rgb2');
      swapImg(rgb, `${PAIR}${obj}-${view === 'b' ? 'b' : 'a'}-rgb.png`);
      rgb.alt = view === 'b' ? 'Interaction image B' : 'Interaction image A';
      rgb2.hidden = view !== 'delta';
      root.classList.toggle('is-delta', view === 'delta');
      if (view === 'delta') rgb2.src = `${PAIR}${obj}-b-rgb.png`;
      $('#v-rgb-cap').textContent = caps[view];
      $$('.v-map img', root).forEach(img => {
        swapImg(img, `${PAIR}${obj}-${view}-${img.dataset.m}.png`);
        img.alt = `${img.dataset.m} ${view === 'delta' ? 'signed difference' : 'heatmap, frame ' + view.toUpperCase()}`;
      });
      $('#v-text').textContent = text[obj][view];
      const sc = $('#v-scale');
      sc.className = 'scale ' + (view === 'delta' ? 'signed' : 'contact');
      sc.innerHTML = view === 'delta'
        ? '<span>decrease</span><i></i><span>increase</span>'
        : '<span>low</span><i></i><span>high contact</span>';
    }
    $$('[data-obj]', root).forEach(b => b.addEventListener('click', () => { obj = b.dataset.obj; press(b.parentNode, b); render(); }));
    $$('[data-view]', root).forEach(b => b.addEventListener('click', () => { view = b.dataset.view; press(b.parentNode, b); render(); }));
    render();
  })();

  /* ---------------- method highlight ---------------- */
  (function method() {
    const shade = $('#pipe-shade');
    if (!shade) return;
    const full = 'M0 0H3000V1204H0Z';                 // image pixels of media/pipeline.jpg (3000 x 1204)
    const poly = {
      1: 'M0 0H1121V1204H0Z',
      2: 'M1122 0H1867V778H1486V1204H1122Z',
      3: 'M1873 0H3000V1204H2123V778H1873Z'
    };
    let cur = 0;
    function select(n) {
      cur = cur === n ? 0 : n;
      shade.setAttribute('d', cur ? `${full} ${poly[cur]}` : '');
      $$('.mod').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.mod === cur)));
      $$('#mod-text p').forEach(p => { p.hidden = +p.dataset.mod !== cur; });
    }
    $$('.mod').forEach(b => b.addEventListener('click', () => select(+b.dataset.mod)));
    $('#pipe').addEventListener('click', () => openLightbox('media/pipeline.jpg', 'ContAff-Bind architecture'));
  })();

  /* ---------------- results ---------------- */
  const R = {
    names: ['PMF†', 'PFusion†', 'XMFNet†', 'LEMON-3D', 'InteractVLM', 'IAGNet‡', 'GREAT', 'HAMMER', 'ContAff-Bind'],
    keys: ['aIoU', 'AP', 'AUC', 'SIM', 'CIoU', 'Dir', 'Mag', 'Stab'],
    seen: [
      [0.257, 0.462, 0.823, 0.407, 0.380, 0.706, 0.672, 0.660],
      [0.255, 0.460, 0.824, 0.407, 0.398, 0.706, 0.604, 0.709],
      [0.219, 0.405, 0.783, 0.355, 0.408, 0.696, 0.677, 0.718],
      [0.254, 0.456, 0.821, 0.394, 0.400, 0.683, 0.629, 0.707],
      [0.225, 0.416, 0.799, 0.368, 0.279, 0.685, 0.635, 0.488],
      [0.278, 0.486, 0.837, 0.416, 0.398, 0.695, 0.731, 0.692],
      [0.262, 0.463, 0.821, 0.399, 0.402, 0.691, 0.698, 0.689],
      [0.224, 0.415, 0.793, 0.362, 0.347, 0.641, 0.587, 0.634],
      [0.296, 0.499, 0.842, 0.427, 0.434, 0.712, 0.779, 0.719]
    ],
    unseen: [
      [0.135, 0.257, 0.682, 0.272, 0.267, 0.557, 0.471, 0.555],
      [0.119, 0.268, 0.692, 0.272, 0.278, 0.569, 0.403, 0.633],
      [0.143, 0.270, 0.695, 0.299, 0.310, 0.583, 0.530, 0.549],
      [0.146, 0.293, 0.710, 0.294, 0.340, 0.573, 0.484, 0.681],
      [0.119, 0.246, 0.660, 0.261, 0.293, 0.570, 0.403, 0.610],
      [0.145, 0.294, 0.705, 0.319, 0.313, 0.593, 0.362, 0.631],
      [0.133, 0.272, 0.689, 0.314, 0.305, 0.567, 0.437, 0.591],
      [0.153, 0.289, 0.700, 0.311, 0.348, 0.565, 0.548, 0.624],
      [0.179, 0.325, 0.719, 0.332, 0.376, 0.600, 0.637, 0.682]
    ]
  };
  const LABEL = { aIoU: 'aIoU', AP: 'AP', AUC: 'AUC', SIM: 'SIM', CIoU: 'Change IoU', Dir: 'Direction', Mag: 'Magnitude', Stab: 'Stable Rate' };
  let split = 'seen';

  function table() {
    const tb = $('#main-table tbody');
    if (!tb) return;
    const rows = R[split];
    const rank = R.keys.map((_, k) => {
      const col = rows.map(r => r[k]);
      const sorted = [...new Set(col)].sort((a, b) => b - a);
      return { best: sorted[0], second: sorted[1] };
    });
    tb.innerHTML = rows.map((r, i) => {
      const cells = r.map((v, k) => {
        const cls = v === rank[k].best ? 'best' : v === rank[k].second ? 'second' : '';
        return `<td class="${cls}">${v.toFixed(3)}</td>`;
      }).join('');
      return `<tr class="${i === rows.length - 1 ? 'ours' : ''}"><th scope="row">${R.names[i]}</th>${cells}</tr>`;
    }).join('');
    $('#tbl-split').textContent = split;
  }

  function chart() {
    const svg = $('#chart');
    if (!svg) return;
    const xk = $('#cx').value, yk = $('#cy').value;
    const xi = R.keys.indexOf(xk), yi = R.keys.indexOf(yk);
    const rows = R[split];
    const W = 720, H = 440, m = { l: 64, r: 120, t: 20, b: 52 };
    const xs = rows.map(r => r[xi]), ys = rows.map(r => r[yi]);
    const pad = (a, b) => { const d = (b - a) || 0.01; return [a - d * 0.12, b + d * 0.12]; };
    const [x0, x1] = pad(Math.min(...xs), Math.max(...xs));
    const [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
    const X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r);
    const Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
    const ticks = (a, b) => { const step = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1].find(s => (b - a) / s <= 6) || 0.1; const out = []; for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(3)); return out; };
    const g = [];
    g.push('<g class="grid">' + ticks(x0, x1).map(v => `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/>`).join('') +
      ticks(y0, y1).map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join('') + '</g>');
    g.push('<g class="axis">' + ticks(x0, x1).map(v => `<text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v.toFixed(3)}</text>`).join('') +
      ticks(y0, y1).map(v => `<text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(3)}</text>`).join('') + '</g>');
    g.push(`<text class="axis-title" x="${(m.l + W - m.r) / 2}" y="${H - 10}" text-anchor="middle">Setting 1 ${LABEL[xk]} (localization) →</text>`);
    g.push(`<text class="axis-title" transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">Setting 2 ${LABEL[yk]} (responsiveness) →</text>`);
    // place each label at the first free spot around its point; draw a leader line if it had to move away
    const boxes = rows.map((r, i) => ({ x: X(r[xi]) - 8, y: Y(r[yi]) - 8, w: 16, h: 16 }));
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const order = rows.map((_, i) => i).sort((a, b) => (b === rows.length - 1) - (a === rows.length - 1));
    const labels = [];
    order.forEach(i => {
      const px = X(rows[i][xi]), py = Y(rows[i][yi]);
      const w = R.names[i].length * 7.4 + 4, h = 16;
      const cand = [[11, -8], [-11 - w, -8], [11, -24], [11, 8], [-11 - w, -24], [-11 - w, 8], [-w / 2, -30], [-w / 2, 14],
        [24, -34], [24, 18], [-24 - w, -34], [-24 - w, 18], [40, -8], [-40 - w, -8], [30, 30], [-30 - w, 30]];
      let best = null;
      for (const [dx, dy] of cand) {
        const b = { x: px + dx, y: py + dy, w, h };
        if (b.x < m.l - 4 || b.x + w > W - 4 || b.y < 2 || b.y + h > H - m.b) continue;
        if (labels.some(l => hit(l, b)) || boxes.some((o, k) => k !== i && hit(o, b))) continue;
        best = { ...b, dx, dy }; break;
      }
      if (!best) best = { x: px + 11, y: py - 8, w, h, dx: 11, dy: -8 };
      best.i = i; best.px = px; best.py = py; labels.push(best);
    });
    labels.sort((a, b) => a.i - b.i).forEach(l => {
      const ours = l.i === rows.length - 1;
      const far = Math.abs(l.dy + 8) > 1 || (l.dx !== 11 && l.dx !== -11 - l.w);
      const lx = l.x < l.px ? l.x + l.w : l.x, ly = l.y + l.h / 2;
      const leader = far ? `<line class="leader" x1="${l.px}" y1="${l.py}" x2="${lx}" y2="${ly}"/>` : '';
      g.push(`<g class="pt${ours ? ' ours' : ''}" data-i="${l.i}" tabindex="0">${leader}<circle cx="${l.px}" cy="${l.py}" r="${ours ? 8 : 6.5}"/><text x="${l.x + 2}" y="${l.y + 12.5}">${R.names[l.i]}</text></g>`);
    });
    svg.innerHTML = g.join('');
    const tip = $('#chart-tip'), card = svg.parentNode;
    $$('.pt', svg).forEach(el => {
      const show = () => {
        const i = +el.dataset.i, r = rows[i];
        tip.textContent = `${R.names[i]} · ${LABEL[xk]} ${r[xi].toFixed(3)} · ${LABEL[yk]} ${r[yi].toFixed(3)}`;
        tip.hidden = false;
        const c = el.querySelector('circle').getBoundingClientRect(), b = card.getBoundingClientRect();
        tip.style.left = Math.min(c.left - b.left + 12, b.width - tip.offsetWidth - 8) + 'px';
        tip.style.top = (c.top - b.top - 34) + 'px';
        el.classList.add('focus');
      };
      const hide = () => { tip.hidden = true; el.classList.remove('focus'); };
      el.addEventListener('mouseenter', show); el.addEventListener('focus', show);
      el.addEventListener('mouseleave', hide); el.addEventListener('blur', hide);
    });
  }
  $$('[data-split]').forEach(b => b.addEventListener('click', () => { split = b.dataset.split; press(b.parentNode, b); chart(); table(); }));
  ['#cx', '#cy'].forEach(s => { const el = $(s); if (el) el.addEventListener('change', chart); });
  chart(); table();

  /* ---------------- lightbox, citation, nav ---------------- */
  function openLightbox(src, title) {
    const d = $('#lightbox');
    $('#lb-img').src = src; $('#lb-img').alt = title; $('#lb-title').textContent = title;
    if (d.showModal) d.showModal(); else window.open(src, '_blank');
  }
  $$('button.zoomable').forEach(b => b.addEventListener('click', () => openLightbox(b.dataset.full, b.dataset.title)));
  $('#lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') e.target.close(); });

  const copy = $('#copy-bib');
  if (copy) copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#bibtex').textContent); copy.textContent = 'Copied'; }
    catch (e) { copy.textContent = 'Select and copy'; }
    setTimeout(() => { copy.textContent = 'Copy'; }, 1600);
  });

  const links = $$('.topnav-links a');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) links.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === '#' + en.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(a => { const t = $(a.getAttribute('href')); if (t) io.observe(t); });
  }
})();
