(function () {
  'use strict';
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.prototype.slice.call((c || document).querySelectorAll(s));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const map = (v, a, b, c, d) => c + ((clamp(v, a, b) - a) / (b - a)) * (d - c);
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const DPR = Math.min(2, devicePixelRatio || 1);
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ticks = [];
  function onTick(fn) {
    ticks.push(fn);
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (let i = 0; i < ticks.length; i++) ticks[i](dt, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function progressOf(el, extra) {
    const r = el.getBoundingClientRect();
    const vh = innerHeight;
    const total = r.height - vh + (extra || 0);
    if (total <= 0) return clamp((vh * 0.5 - r.top) / vh, 0, 1);
    return clamp(-r.top / total, 0, 1);
  }
  const PALETTES = [
    { bg: ['#5b34a8', '#9b6cff'], f: ['#b48cff', '#ff5d7a', '#ffd166'], hi: '#fff4f8' },
    { bg: ['#1c6fb8', '#5ec8f0'], f: ['#5fd8ff', '#a9f5e2', '#ffffff'], hi: '#f2fdff' },
    { bg: ['#c22a3e', '#ff8a5c'], f: ['#ff8a63', '#ffc233', '#ffb1cd'], hi: '#fff6ee' },
    { bg: ['#2f8f6b', '#8ee0b4'], f: ['#9df0c8', '#f7ea9a', '#ffffff'], hi: '#f2fff8' },
    { bg: ['#c9741f', '#ffc36b'], f: ['#ffc93c', '#ff7c5c', '#fff0c4'], hi: '#fffaee' },
    { bg: ['#3b49e4', '#7f8bff'], f: ['#9aa3ff', '#ff6bb0', '#8beefc'], hi: '#f4f6ff' }
  ];
  function grad(ctx, x0, y0, x1, y1, a, b) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  function rgrad(ctx, x, y, r, a, b) {
    const g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.34, r * 0.06, x, y, r);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  function blobPath(ctx, cx, cy, r, pts, wob, R) {
    const n = pts || 7;
    const step = TAU / n;
    const rad = [];
    for (let i = 0; i < n; i++) rad.push(r * (1 - wob * 0.5 + R() * wob));
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const i0 = i % n;
      const i1 = (i + 1) % n;
      const a0 = i0 * step;
      const a1 = i1 * step;
      const am = (a0 + a1) / 2;
      const x0 = cx + Math.cos(a0) * rad[i0];
      const y0 = cy + Math.sin(a0) * rad[i0];
      const xm = cx + Math.cos(am) * (((rad[i0] + rad[i1]) / 2) * 1.06);
      const ym = cy + Math.sin(am) * (((rad[i0] + rad[i1]) / 2) * 1.06);
      if (i === 0) ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0, y0, xm, ym);
    }
    ctx.closePath();
  }
  function volume(ctx, cx, cy, r, col, hi, R) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = r * 0.5;
    ctx.shadowOffsetY = r * 0.16;
    blobPath(ctx, cx, cy, r, 6 + Math.floor(R() * 3), 0.34, R);
    ctx.fillStyle = rgrad(ctx, cx, cy, r * 1.15, col, 'rgba(0,0,0,.34)');
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.5;
    blobPath(ctx, cx - r * 0.22, cy - r * 0.26, r * 0.42, 6, 0.3, R);
    ctx.fillStyle = rgrad(ctx, cx - r * 0.22, cy - r * 0.26, r * 0.5, hi, 'rgba(0,0,0,0)');
    ctx.fill();
    ctx.restore();
  }
  function drawGrain(ctx, w, h, amt, R) {
    const n = Math.floor(w * h * 0.05);
    ctx.save();
    ctx.globalAlpha = amt;
    for (let i = 0; i < n; i++) {
      const v = Math.floor(R() * 255);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(R() * w, R() * h, 1, 1);
    }
    ctx.restore();
  }
  function drawTile(ctx, w, h, seed) {
    const R = rng(seed * 7919 + 13);
    const P = PALETTES[Math.floor(R() * PALETTES.length)];
    ctx.fillStyle = grad(ctx, 0, 0, w, h, P.bg[0], P.bg[1]);
    ctx.fillRect(0, 0, w, h);
    const N = 2 + Math.floor(R() * 2);
    for (let i = 0; i < N; i++) {
      volume(ctx, w * (0.2 + R() * 0.6), h * (0.2 + R() * 0.6), Math.min(w, h) * (0.24 + R() * 0.24), P.f[Math.floor(R() * P.f.length)], P.hi, R);
    }
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = P.hi;
    ctx.lineWidth = Math.max(1, w * 0.012);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const x = R() * w;
      const y = R() * h;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (R() - 0.5) * w * 0.4, y + (R() - 0.5) * h * 0.4, x + (R() - 0.5) * w * 0.5, y + (R() - 0.5) * h * 0.5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.08)';
    ctx.fillRect(0, h * 0.76, w, h * 0.24);
    drawGrain(ctx, w, h, 0.05, R);
  }
  const SKIN = ['#e8b48f', '#c98a63', '#8d5a3c', '#f0c9a6', '#6f4429', '#d9a07a'];
  const HAIRC = ['#241a16', '#4a2f21', '#7a4a2b', '#1b1b20', '#8e8e96', '#b8543a', '#2f2a3d'];
  const CLOTH = ['#e0533f', '#2f5fb8', '#2f8f6b', '#d9a021', '#5a4a9c', '#3a3a42', '#c05f8f'];
  function drawFace(ctx, w, h, seed) {
    const R = rng(seed * 15485863 + 11);
    const skin = SKIN[Math.floor(R() * SKIN.length)];
    const hair = HAIRC[Math.floor(R() * HAIRC.length)];
    const cloth = CLOTH[Math.floor(R() * CLOTH.length)];
    const bgA = ['#dfe1e5', '#e7e2da', '#dde6e3', '#e6dee8', '#e3e6dd'][Math.floor(R() * 5)];
    const g = ctx.createRadialGradient(w * 0.5, h * 0.34, w * 0.05, w * 0.5, h * 0.5, w * 0.85);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, bgA);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5;
    const hy = h * 0.44;
    const hr = w * 0.24;
    ctx.save();
    ctx.fillStyle = cloth;
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 1.02);
    ctx.bezierCurveTo(w * 0.1, h * 0.8, w * 0.3, h * 0.7, cx, h * 0.7);
    ctx.bezierCurveTo(w * 0.7, h * 0.7, w * 0.9, h * 0.8, w * 0.94, h * 1.02);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.74, w * 0.17, h * 0.05, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = skin;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - w * 0.075, hy + hr * 0.55, w * 0.15, h * 0.2, w * 0.05);
    else ctx.rect(cx - w * 0.075, hy + hr * 0.55, w * 0.15, h * 0.2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.16)';
    ctx.shadowBlur = w * 0.08;
    ctx.shadowOffsetY = w * 0.02;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx, hy, hr * 0.86, hr * 1.06, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx - hr * 0.85, hy + hr * 0.08, hr * 0.13, hr * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + hr * 0.85, hy + hr * 0.08, hr * 0.13, hr * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, hy - hr * 0.3, hr * 0.9, hr * 0.72, 0, Math.PI, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, hy - hr * 0.14, hr * 0.9, hr * 0.44, 0, Math.PI * 1.06, TAU * 0.97);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(20,18,16,.82)';
    ctx.beginPath();
    ctx.ellipse(cx - hr * 0.3, hy + hr * 0.02, hr * 0.075, hr * 0.095, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + hr * 0.3, hy + hr * 0.02, hr * 0.075, hr * 0.095, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,18,16,.55)';
    ctx.lineWidth = hr * 0.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - hr * 0.44, hy - hr * 0.22);
    ctx.quadraticCurveTo(cx - hr * 0.3, hy - hr * 0.31, cx - hr * 0.16, hy - hr * 0.23);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + hr * 0.16, hy - hr * 0.23);
    ctx.quadraticCurveTo(cx + hr * 0.3, hy - hr * 0.31, cx + hr * 0.44, hy - hr * 0.22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,18,16,.42)';
    ctx.lineWidth = hr * 0.055;
    ctx.beginPath();
    ctx.moveTo(cx - hr * 0.19, hy + hr * 0.42);
    ctx.quadraticCurveTo(cx, hy + hr * 0.55, cx + hr * 0.19, hy + hr * 0.42);
    ctx.stroke();
    ctx.restore();
    drawGrain(ctx, w, h, 0.035, R);
  }
  function paint(cv) {
    if (cv.dataset.done) return;
    const r = cv.getBoundingClientRect();
    const w = Math.max(40, Math.round(r.width || 120));
    const h = Math.max(40, Math.round(r.height || 120));
    cv.width = Math.round(w * DPR);
    cv.height = Math.round(h * DPR);
    const ctx = cv.getContext('2d');
    ctx.scale(DPR, DPR);
    const seed = parseInt(cv.dataset.seed || '1', 10);
    if (cv.dataset.art === 'face') drawFace(ctx, w, h, seed);
    else drawTile(ctx, w, h, seed);
    cv.dataset.done = '1';
  }
  const artIO = new IntersectionObserver(
    (es) => {
      es.forEach((e) => {
        if (e.isIntersecting) {
          paint(e.target);
          artIO.unobserve(e.target);
        }
      });
    },
    { rootMargin: '400px' }
  );
  function registerArt() {
    $$('canvas[data-art]').forEach((c) => {
      if (!c.dataset.done) artIO.observe(c);
    });
  }
  const revealIO = new IntersectionObserver(
    (es) => {
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          revealIO.unobserve(e.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  );
  function registerReveals() {
    $$('[data-io],[data-rise],[data-mask],.stagger,.eyebrow').forEach((el) => {
      if (el.classList.contains('is-in')) return;
      if (el.classList.contains('eyebrow') && el.closest('[data-io]')) return;
      revealIO.observe(el);
    });
    $$('section').forEach((s) => revealIO.observe(s));
  }
  (function preloader() {
    const el = $('#loader');
    const num = $('#loCount');
    const bar = $('#loBar');
    const lab = $('#loLabel');
    if (!el) return;
    const phases = ['UI / UX Design', 'Bridging the technology gap', 'start AI technologies', 'Warming the dream'];
    document.body.classList.add('is-locked');
    let v = 0;
    let done = false;
    const t0 = performance.now();
    function step(now) {
      const el0 = (now - t0) / 1000;
      const target = Math.min(100, el0 < 0.35 ? el0 * 100 : 35 + (el0 - 0.35) * 72);
      v = lerp(v, target, 0.12);
      const shown = Math.min(100, Math.round(v));
      num.textContent = String(shown).padStart(3, '0');
      bar.style.width = shown + '%';
      lab.textContent = phases[Math.min(phases.length - 1, Math.floor(shown / 26))];
      if (shown >= 100 && !done) {
        done = true;
        setTimeout(() => {
          el.classList.add('done');
          document.body.classList.remove('is-locked');
          document.documentElement.classList.add('ready');
          setTimeout(() => {
            el.style.display = 'none';
          }, 1500);
        }, 240);
        return;
      }
      if (!done) requestAnimationFrame(step);
    }
    if (REDUCED) {
      num.textContent = '100';
      bar.style.width = '100%';
      el.classList.add('done');
      document.body.classList.remove('is-locked');
      document.documentElement.classList.add('ready');
      setTimeout(() => {
        el.style.display = 'none';
      }, 900);
    } else {
      requestAnimationFrame(step);
    }
  })();
  (function header() {
    const hdr = $('#hdr');
    const burger = $('#burger');
    const drawer = $('#drawer');
    addEventListener(
      'scroll',
      () => {
        hdr.classList.toggle('stuck', scrollY > 40);
      },
      { passive: true }
    );
    burger.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      burger.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
      drawer.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('is-locked', open);
    });
    $$('#drawer a').forEach((a) => {
      a.addEventListener('click', () => {
        drawer.classList.remove('open');
        burger.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('is-locked');
      });
    });
    const links = $$('.navchain a, #drawer a');
    const spy = [
      { href: '#top', el: $('#hero') },
      { href: '#services', el: $('#services') },
      { href: '#works', el: $('#works') },
      { href: '#team', el: $('#team') },
      { href: '#cta', el: $('#cta') },
    ].filter((s) => s.el);
    let spyQueued = false;
    function setActiveNav(href) {
      links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === href));
    }
    function updateSpy() {
      spyQueued = false;
      const probe = scrollY + innerHeight * 0.3;
      let active = spy[0] && spy[0].href;
      for (const s of spy) {
        const top = s.el.getBoundingClientRect().top + scrollY;
        if (top <= probe) active = s.href;
      }
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) active = '#cta';
      if (active) setActiveNav(active);
    }
    function queueSpy() {
      if (spyQueued) return;
      spyQueued = true;
      requestAnimationFrame(updateSpy);
    }
    addEventListener('scroll', queueSpy, { passive: true });
    addEventListener('resize', queueSpy);
    updateSpy();
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (ev) => {
        const id = a.getAttribute('href');
        if (id === '#' || id.length < 2) return;
        const t = $(id);
        if (!t) return;
        ev.preventDefault();
        t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
        if (links.indexOf(a) !== -1) setActiveNav(id);
      });
    });
    $('#toTop').addEventListener('click', () => {
      scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    });
  })();
  const P = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, sx: innerWidth / 2, sy: innerHeight / 2, snx: 0, sny: 0 };
  addEventListener(
    'pointermove',
    (e) => {
      P.x = e.clientX;
      P.y = e.clientY;
      P.nx = (e.clientX / innerWidth) * 2 - 1;
      P.ny = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true }
  );
  onTick(() => {
    P.sx = lerp(P.sx, P.x, 0.1);
    P.sy = lerp(P.sy, P.y, 0.1);
    P.snx = lerp(P.snx, P.nx, 0.06);
    P.sny = lerp(P.sny, P.ny, 0.06);
  });
  (function collage() {
    const host = $('#collage');
    if (!host) return;
    const LAY_WIDE = [
      [0, 0.02, 0.14, 0.42, 0.35],
      [0.172, 0.06, 0.14, 0.4, 0.62],
      [0.344, 0, 0.14, 0.44, 1],
      [0.516, 0.05, 0.14, 0.41, 0.55],
      [0.688, 0.01, 0.14, 0.43, 0.78],
      [0.86, 0.06, 0.14, 0.4, 0.3],
      [0.086, 0.52, 0.14, 0.42, 0.85],
      [0.258, 0.56, 0.14, 0.4, 0.44],
      [0.43, 0.51, 0.14, 0.44, 0.5],
      [0.602, 0.55, 0.14, 0.41, 0.66],
      [0.774, 0.52, 0.14, 0.43, 0.4]
    ];
    const LAY_TALL = [
      [0, 0, 0.22, 0.28, 0.35],
      [0.26, 0.03, 0.22, 0.28, 0.62],
      [0.52, 0.01, 0.22, 0.28, 1],
      [0.78, 0.04, 0.22, 0.28, 0.55],
      [0, 0.36, 0.22, 0.28, 0.78],
      [0.26, 0.39, 0.22, 0.28, 0.3],
      [0.52, 0.35, 0.22, 0.28, 0.85],
      [0.78, 0.38, 0.22, 0.28, 0.44],
      [0.13, 0.71, 0.22, 0.27, 0.5],
      [0.39, 0.74, 0.22, 0.27, 0.66],
      [0.65, 0.72, 0.22, 0.27, 0.4]
    ];
    const NARROW = matchMedia('(max-width:820px)');
    const tiles = $$('.tile', host);
    const cards = tiles.map((el, i) => ({
      el,
      z: (LAY_WIDE[i] && LAY_WIDE[i][4]) || 0.5,
      ph: i * 0.83,
      ox: 0,
      oy: 0,
      tx: 0,
      ty: 0,
      r: 0,
      tr: 0
    }));
    function place() {
      const L = NARROW.matches ? LAY_TALL : LAY_WIDE;
      cards.forEach((c, i) => {
        const t = L[i];
        if (!t) return;
        c.el.style.left = t[0] * 100 + '%';
        c.el.style.top = t[1] * 100 + '%';
        c.el.style.width = t[2] * 100 + '%';
        c.el.style.height = t[3] * 100 + '%';
        c.el.style.zIndex = String(Math.round(t[4] * 20) + 2);
        c.z = t[4];
      });
    }
    place();
    if (NARROW.addEventListener) NARROW.addEventListener('change', place);
    else if (NARROW.addListener) NARROW.addListener(place);
    onTick((dt, now) => {
      const box = host.getBoundingClientRect();
      if (box.bottom < -200 || box.top > innerHeight + 200) return;
      const t = now / 1000;
      cards.forEach((c) => {
        const r = c.el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = cx - P.sx;
        const dy = cy - P.sy;
        const dist = Math.hypot(dx, dy) || 1;
        const force = clamp(1 - dist / 300, 0, 1);
        const push = force * force * 32 * (0.5 + c.z);
        c.tx = (dx / dist) * push + P.snx * -18 * c.z;
        c.ty = (dy / dist) * push + P.sny * -18 * c.z;
        c.tr = (dx / dist) * force * 7 * (0.4 + c.z);
        const fx = REDUCED ? 0 : Math.sin(t * 0.42 + c.ph) * 4.5 * (0.4 + c.z);
        const fy = REDUCED ? 0 : Math.cos(t * 0.35 + c.ph * 1.3) * 5.5 * (0.4 + c.z);
        c.ox = lerp(c.ox, c.tx + fx, 0.075);
        c.oy = lerp(c.oy, c.ty + fy, 0.075);
        c.r = lerp(c.r, c.tr, 0.075);
        c.el.style.transform =
          'translate3d(' + c.ox.toFixed(2) + 'px,' + c.oy.toFixed(2) + 'px,0) rotate(' + c.r.toFixed(2) + 'deg)';
      });
    });
  })();
  (function heroExit() {
    const stage = $('#heroStage');
    const hero = $('#hero');
    if (!stage) return;
    onTick(() => {
      const r = hero.getBoundingClientRect();
      if (r.bottom < 0) {
        stage.style.visibility = 'hidden';
        return;
      }
      stage.style.visibility = 'visible';
      const p = clamp(-r.top / innerHeight, 0, 1);
      stage.style.transform = 'translate3d(0,' + (p * -58).toFixed(1) + 'px,0) scale(' + (1 - p * 0.11).toFixed(4) + ')';
      stage.style.opacity = String(1 - p * 0.9);
      stage.style.filter = 'blur(' + (p * 5).toFixed(2) + 'px)';
    });
  })();
  (function dust() {
    const cv = $('#dust');
    if (!cv || REDUCED) return;
    const ctx = cv.getContext('2d');
    let w = 0;
    let h = 0;
    let ps = [];
    function size() {
      const r = cv.getBoundingClientRect();
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * DPR);
      cv.height = Math.round(h * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = Math.round(clamp((w * h) / 16000, 40, 150));
      ps = [];
      const R = rng(4242);
      for (let i = 0; i < n; i++) {
        ps.push({
          x: R() * w,
          y: R() * h,
          r: 0.4 + R() * 1.5,
          vx: (R() - 0.5) * 0.14,
          vy: -0.05 - R() * 0.16,
          a: 0.12 + R() * 0.4,
          ph: R() * TAU
        });
      }
    }
    size();
    addEventListener('resize', size);
    onTick((dt, now) => {
      if (!w) return;
      const box = cv.getBoundingClientRect();
      if (box.bottom < 0) return;
      ctx.clearRect(0, 0, w, h);
      const t = now / 1000;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.x += p.vx + Math.sin(t * 0.5 + p.ph) * 0.09;
        p.y += p.vy;
        if (p.y < -8) {
          p.y = h + 8;
          p.x = Math.random() * w;
        }
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
        ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t * 1.1 + p.ph));
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  })();
  (function clocks() {
    const a = $('#clock');
    const b = $('#clock2');
    function tick() {
      const s = new Date().toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).toUpperCase();
      if (a) a.textContent = s;
      if (b) b.textContent = s;
    }
    tick();
    setInterval(tick, 1000);
  })();
  (function bubbles() {
    [
      ['#heroBub', 2600],
      ['#ctaBub', 900]
    ].forEach((pair) => {
      const el = $(pair[0]);
      if (!el) return;
      let fired = false;
      const io = new IntersectionObserver(
        (es) => {
          es.forEach((e) => {
            if (e.isIntersecting && !fired) {
              fired = true;
              setTimeout(() => el.classList.add('show'), pair[1]);
              setTimeout(() => el.classList.remove('show'), pair[1] + 6500);
              setInterval(() => {
                el.classList.add('show');
                setTimeout(() => el.classList.remove('show'), 6000);
              }, 15000);
            }
          });
        },
        { threshold: 0.3 }
      );
      io.observe(el.closest('.dock'));
    });
  })();
  (function wordwash() {
    const blocks = $$('.wordwash');
    blocks.forEach((b) => {
      const words = b.textContent.trim().split(/\s+/);
      b.textContent = '';
      words.forEach((w, i) => {
        const s = document.createElement('span');
        s.textContent = w;
        b.appendChild(s);
        if (i < words.length - 1) b.appendChild(document.createTextNode(' '));
      });
      b._spans = $$('span', b);
    });
    onTick(() => {
      blocks.forEach((b) => {
        const r = b.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const p = clamp(map(r.top, innerHeight * 0.86, innerHeight * 0.3, 0, 1), 0, 1);
        const n = b._spans.length;
        const lit = p * n * 1.15;
        for (let i = 0; i < n; i++) b._spans[i].classList.toggle('lit', i < lit);
      });
    });
  })();
  (function cylinder() {
    const sec = $('#services');
    const cyl = $('#cyl');
    if (!cyl) return;
    const base = $$('.cyl-row', cyl);
    base.forEach((r) => {
      const c = r.cloneNode(true);
      c.dataset.clone = '1';
      cyl.appendChild(c);
    });
    const rows = $$('.cyl-row', cyl);
    const N = rows.length;
    const STEP = 360 / N;
    let radius = 210;
    let cur = 0;
    let target = 0;
    function size() {
      const gap = clamp(innerWidth * 0.042, 44, 82);
      radius = gap / (2 * Math.sin(Math.PI / N));
      rows.forEach((r, i) => {
        r.dataset.angle = String(i * STEP);
      });
      place();
    }
    function place() {
      cyl.style.transform = 'rotateX(' + -cur + 'deg)';
      rows.forEach((r) => {
        const a = parseFloat(r.dataset.angle);
        r.style.transform = 'translate(-50%,-50%) rotateX(' + a + 'deg) translateZ(' + radius + 'px)';
        const d = ((((a - cur) % 360) + 540) % 360) - 180;
        const face = Math.cos((d * Math.PI) / 180);
        r.style.opacity = String(clamp((face - 0.02) * 1.55, 0, 1));
        r.classList.toggle('mid', Math.abs(d) < STEP * 0.5);
        const h3 = r.firstElementChild.nextElementSibling;
        if (h3) h3.style.transform = 'scale(' + (0.72 + 0.28 * clamp(face, 0, 1)).toFixed(3) + ')';
      });
    }
    size();
    addEventListener('resize', size);
    if (!REDUCED) sec.style.height = '300vh';
    onTick(() => {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) return;
      const p = progressOf(sec);
      target = p * 600;
      cur = lerp(cur, target, 0.09);
      place();
    });
  })();
  (function counters() {
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          const el = e.target;
          const to = parseFloat(el.dataset.count);
          const dec = parseInt(el.dataset.dec || '0', 10);
          const suf = el.dataset.suffix || '';
          const dur = 1500;
          const t0 = performance.now();
          (function run(now) {
            const t = clamp((now - t0) / dur, 0, 1);
            const e2 = 1 - Math.pow(1 - t, 3);
            el.textContent = (to * e2).toFixed(dec) + suf;
            if (t < 1) requestAnimationFrame(run);
            else {
              el.textContent = to.toFixed(dec) + suf;
              if (el.dataset.count === '4.8') {
                const sup = document.createElement('sup');
                sup.textContent = '\u2605';
                el.appendChild(sup);
              }
            }
          })(t0);
        });
      },
      { threshold: 0.5 }
    );
    $$('[data-count]').forEach((el) => io.observe(el));
  })();
  (function stack() {
    const sec = $('#works');
    const host = $('#stack');
    if (!host) return;
    const cards = $$('.pcard', host);
    cards.forEach((card) => {
    card.style.cursor = 'pointer';
    card.addEventListener('click',(e)=>{
        const url =card.dataset.link;
        if (url)
           {
            window.open(url,'_blank','noopener,noreferrer');
           }
   });
  });
    const N = cards.length;
    const idxEl = $('#wIdx');
    const nameEl = $('#wName');
    const prog = $('#wProg');
    if (!REDUCED) sec.style.height = N * 72 + 90 + 'vh';
    let shown = -1;
    let vel = 0;
    let lastP = 0;
    const OFF = 56;
    const ROT = -4.2;
    const SCA = 0.062;
    onTick(() => {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const p = progressOf(sec);
      vel = lerp(vel, Math.abs(p - lastP) * 900, 0.14);
      lastP = p;
      const pos = p * (N - 0.001);
      const front = Math.min(N - 1, Math.floor(pos));
      cards.forEach((c, i) => {
        const d = i - pos;
        let x, y, rot, sc, op, z;
        if (d < 0) {
          const k = clamp(-d, 0, 1.6);
          x = -k * innerWidth * 0.42;
          y = -k * innerHeight * 0.3;
          rot = -k * 22;
          sc = 1 + k * 0.22;
          op = clamp(1 - k * 1.5, 0, 1);
          z = 100 + i;
        } else {
          const k = Math.min(d, 4);
          x = k * OFF;
          y = k * OFF * 0.66;
          rot = k * ROT;
          sc = 1 - k * SCA;
          op = clamp(1 - k * 0.13, 0, 1);
          z = 100 - Math.round(k * 10);
        }
        c.style.zIndex = String(z);
        c.style.opacity = String(op);
        c.style.transform =
          'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
        c.style.filter = vel > 1.4 ? 'blur(' + Math.min(4, vel * 0.4).toFixed(2) + 'px)' : 'none';
        c.classList.toggle('front', i === front);
        c.style.pointerEvents = i === front ? 'auto' : 'none';
      });
      if (front !== shown) {
        shown = front;
        const c = cards[front];
        idxEl.textContent = String(front + 1).padStart(2, '0');
        nameEl.textContent = c.dataset.title + ' \u2014 ' + c.dataset.cat;
        prog.style.width = ((front + 1) / N) * 100 + '%';
      }
    });
    const dot = $('#viewdot');
    let dx = innerWidth / 2;
    let dy = innerHeight / 2;
    cards.forEach((c) => {
      c.addEventListener('pointerenter', () => dot.classList.add('on'));
      c.addEventListener('pointerleave', () => dot.classList.remove('on'));
      c.addEventListener('pointerdown', () => dot.classList.add('press'));
      c.addEventListener('pointerup', () => dot.classList.remove('press'));
    });
    onTick(() => {
      dx = lerp(dx, P.x, 0.18);
      dy = lerp(dy, P.y, 0.18);
      dot.style.left = dx + 'px';
      dot.style.top = dy + 'px';
    });
  })();
  (function signature() {
    const sec = $('#glword');
    const cv = $('#glcanvas');
    if (!cv) return;
    const WORD = 'INDUS';
    function buildTexture() {
      const W = 2048;
      const H = 560;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.clearRect(0, 0, W, H);
      let size = 400;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      function setF(s) {
        x.font = '800 ' + s + 'px Archivo, "Helvetica Neue", Arial, sans-serif';
      }
      setF(size);
      const m = x.measureText(WORD).width;
      size = (size * (W * 0.94)) / m;
      setF(size);
      x.save();
      x.fillStyle = '#fff';
      x.fillText(WORD, W / 2, H / 2 + size * 0.02);
      x.globalCompositeOperation = 'source-in';
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#2f2fd6');
      g.addColorStop(0.5, '#3b49e4');
      g.addColorStop(1, '#5a2bd0');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-atop';
      const R = rng(9091);
      const inks = ['#43e0ff', '#ff3ea5', '#c8ff3d', '#ffffff', '#ffd400', '#7cf7d0'];
      x.lineCap = 'round';
      x.lineJoin = 'round';
      for (let i = 0; i < 210; i++) {
        const ink = inks[Math.floor(R() * inks.length)];
        const px = R() * W;
        const py = R() * H;
        const s = 8 + R() * 46;
        x.strokeStyle = ink;
        x.fillStyle = ink;
        x.lineWidth = 2 + R() * 5;
        x.globalAlpha = 0.55 + R() * 0.45;
        const k = Math.floor(R() * 6);
        if (k === 0) {
          x.beginPath();
          x.moveTo(px, py);
          for (let j = 0; j < 4; j++) x.quadraticCurveTo(px + j * s * 0.6, py + (j % 2 ? -s : s) * 0.7, px + (j + 1) * s * 0.6, py);
          x.stroke();
        } else if (k === 1) {
          x.beginPath();
          x.arc(px, py, s * 0.4, 0, TAU);
          x.stroke();
        } else if (k === 2) {
          for (let j = 0; j < 5; j++) {
            x.beginPath();
            x.arc(px + (R() - 0.5) * s * 2, py + (R() - 0.5) * s * 2, 2 + R() * 4, 0, TAU);
            x.fill();
          }
        } else if (k === 3) {
          x.beginPath();
          x.moveTo(px, py - s * 0.45);
          x.lineTo(px + s * 0.42, py + s * 0.35);
          x.lineTo(px - s * 0.42, py + s * 0.35);
          x.closePath();
          x.stroke();
        } else if (k === 4) {
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * TAU;
            x.beginPath();
            x.moveTo(px + Math.cos(a) * s * 0.22, py + Math.sin(a) * s * 0.22);
            x.lineTo(px + Math.cos(a) * s * 0.6, py + Math.sin(a) * s * 0.6);
            x.stroke();
          }
        } else {
          x.beginPath();
          x.arc(px, py, s * 0.5, R() * TAU, R() * TAU + 2);
          x.stroke();
        }
      }
      x.globalAlpha = 1;
      x.restore();
      return c;
    }
    let TEX = null;
    function texReady(cb) {
      const go = () => {
        TEX = buildTexture();
        cb();
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go).catch(go);
      else go();
    }
    function initGL() {
      if (!window.THREE) return false;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
      } catch {
        return false;
      }
      renderer.setPixelRatio(DPR);
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
      cam.position.set(0, 0, 7.4);
      const tex = new THREE.CanvasTexture(TEX);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      if ('anisotropy' in tex) tex.anisotropy = 4;
      const AR = TEX.width / TEX.height;
      const PW = 7.2;
      const PH = PW / AR;
      const geo = new THREE.PlaneGeometry(PW, PH, 220, 64);
      const vert = [
        'uniform float uTime;uniform float uScroll;uniform float uAmp;',
        'varying vec2 vUv;varying float vD;',
        'void main(){',
        ' vUv=uv;',
        ' vec3 p=position;',
        ' float w1=sin(p.x*1.35+uTime*0.85+uScroll*3.0);',
        ' float w2=sin(p.y*3.10-uTime*0.62+uScroll*2.1);',
        ' float w3=sin((p.x+p.y)*2.10+uTime*0.44);',
        ' float d=(w1*0.55+w2*0.30+w3*0.22)*uAmp;',
        ' p.z+=d;',
        ' p.y+=w1*0.045*uAmp;',
        ' vD=d;',
        ' gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);',
        '}'
      ].join('\n');
      const frag = [
        'uniform sampler2D uMap;uniform float uShade;uniform float uDark;',
        'varying vec2 vUv;varying float vD;',
        'void main(){',
        ' vec4 t=texture2D(uMap,vUv);',
        ' if(t.a<0.45) discard;',
        ' vec3 col=t.rgb;',
        ' float l=clamp(0.62+vD*0.75,0.0,1.6);',
        ' col*=mix(1.0,l,uShade);',
        ' col=mix(col,vec3(0.020,0.020,0.055),uDark);',
        ' gl_FragColor=vec4(col,1.0);',
        '}'
      ].join('\n');
      const LAYERS = 9;
      const group = new THREE.Group();
      const mats = [];
      for (let i = LAYERS - 1; i >= 0; i--) {
        const k = i / (LAYERS - 1);
        const m = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uScroll: { value: 0 },
            uAmp: { value: 0.3 },
            uMap: { value: tex },
            uShade: { value: i === 0 ? 1.0 : 0.35 },
            uDark: { value: k * 0.88 }
          },
          vertexShader: vert,
          fragmentShader: frag,
          transparent: false,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, m);
        mesh.position.z = -k * 0.62;
        group.add(mesh);
        mats.push(m);
      }
      scene.add(group);
      function resize() {
        const r = cv.getBoundingClientRect();
        renderer.setSize(r.width, r.height, false);
        cam.aspect = r.width / r.height;
        const halfFovRad = (cam.fov * Math.PI) / 360;
        const fitZ = (PW * 0.56) / (Math.tan(halfFovRad) * Math.max(cam.aspect, 0.45));
        cam.position.z = Math.max(7.4, fitZ);
        cam.updateProjectionMatrix();
      }
      resize();
      addEventListener('resize', resize);
      let visible = true;
      new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
      }, { rootMargin: '120px' }).observe(sec);
      onTick((dt, now) => {
        if (!visible) return;
        const p = progressOf(sec);
        const t = now / 1000;
        for (let i = 0; i < mats.length; i++) {
          mats[i].uniforms.uTime.value = REDUCED ? 0 : t;
          mats[i].uniforms.uScroll.value = p;
          mats[i].uniforms.uAmp.value = 0.16 + Math.sin(p * Math.PI) * 0.34;
        }
        group.rotation.y = lerp(group.rotation.y, (p - 0.5) * 0.72 + P.snx * 0.16, 0.08);
        group.rotation.x = lerp(group.rotation.x, (0.5 - p) * 0.3 + P.sny * 0.12, 0.08);
        group.rotation.z = lerp(group.rotation.z, (p - 0.5) * -0.1, 0.08);
        group.position.z = lerp(group.position.z, -1.6 + Math.sin(p * Math.PI) * 1.9, 0.08);
        group.scale.setScalar(lerp(group.scale.x, 0.86 + Math.sin(p * Math.PI) * 0.2, 0.08));
        renderer.render(scene, cam);
      });
      return true;
    }
    function buildExtrusion(src) {
      const PAD = 26;
      const c = document.createElement('canvas');
      c.width = src.width + PAD;
      c.height = src.height + PAD;
      const x = c.getContext('2d');
      const d = document.createElement('canvas');
      d.width = src.width;
      d.height = src.height;
      const dx = d.getContext('2d');
      dx.drawImage(src, 0, 0);
      dx.globalCompositeOperation = 'source-in';
      dx.fillStyle = '#0b0b28';
      dx.fillRect(0, 0, d.width, d.height);
      for (let k = 9; k >= 1; k--) {
        x.globalAlpha = 0.34 + (9 - k) * 0.06;
        x.drawImage(d, k * 2.6, k * 2.0);
      }
      x.globalAlpha = 1;
      return c;
    }
    function init2D() {
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const EXT = buildExtrusion(TEX);
      let w = 0;
      let h = 0;
      function size() {
        const r = cv.getBoundingClientRect();
        w = r.width;
        h = r.height;
        cv.width = Math.round(w * DPR);
        cv.height = Math.round(h * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
      size();
      addEventListener('resize', size);
      const SL = 56;
      let visible = true;
      new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
      }, { rootMargin: '80px' }).observe(sec);

      onTick((dt, now) => {
        if (!visible || !w) return;
        const p = progressOf(sec);
        const t = REDUCED ? 0 : now / 1000;
        ctx.clearRect(0, 0, w, h);
        const AR = TEX.width / TEX.height;
        const dw = Math.min(w * 0.94, (h * 2.4 * AR) / 2.4);
        const dh = dw / AR;
        const ox = (w - dw) / 2;
        const oy = (h - dh) / 2 - h * 0.05;
        const amp = (0.07 + Math.sin(p * Math.PI) * 0.2) * dh;
        const skew = (p - 0.5) * 0.3;
        const sw = TEX.width / SL;
        const dws = dw / SL;
        const esw = EXT.width / SL;
        const edh = dh * (EXT.height / TEX.height);
        for (let i = 0; i < SL; i++) {
          const u = i / (SL - 1);
          const wob = Math.sin(u * 6.2 + t * 0.85 + p * 5.6) * 0.58 + Math.sin(u * 2.7 - t * 0.6) * 0.34;
          const yo = wob * amp;
          const sc = 1 + Math.cos(u * Math.PI - skew) * 0.05;
          const xo = ox + i * dws;
          ctx.drawImage(EXT, i * esw, 0, esw + 1, EXT.height, xo, oy + yo, dws + 1.4, edh * sc);
          ctx.drawImage(TEX, i * sw, 0, sw + 1, TEX.height, xo, oy + yo, dws + 1.4, dh * sc);
        }
      });
    }
    texReady(() => {
      let ok = false;
      try {
        ok = initGL();
      } catch {
        ok = false;
      }
      if (!ok) init2D();
    });
  })();
  (function horizontal() {
    const sec = $('#process');
    const track = $('#hzTrack');
    const prog = $('#hzProg');
    if (!sec || !track) return;
    const fills = $$('.phase .bar i', track);
    let distance = 0;
    let current = 0;
    let target = 0;
    let lastWidth = document.documentElement.clientWidth;
    let lastHeight = innerHeight;
    function paintFills(pos) {
      const span = 1 / fills.length;
      fills.forEach((fill, i) => {
        const v = clamp((pos - i * span) / span, 0, 1);
        fill.style.setProperty('--phase-fill', (v * 100).toFixed(2) + '%');
      });
    }
    function measure() {
      if (REDUCED) {
        distance = 0;
        sec.style.height = '';
        track.style.transform = '';
        fills.forEach((fill) => fill.style.removeProperty('--phase-fill'));
        return;
      }
      const vw = document.documentElement.clientWidth;
      const vh = innerHeight;
      distance = Math.max(0, track.scrollWidth - vw);
      sec.style.height = Math.ceil(vh + distance) + 'px';
      const r = sec.getBoundingClientRect();
      const range = Math.max(1, sec.offsetHeight - vh);
      const pos = clamp(-r.top / range, 0, 1);
      target = distance * pos;
      current = target;
      track.style.transform = 'translate3d(' + (-current).toFixed(2) + 'px,0,0)';
      paintFills(pos);
    }
    measure();
    addEventListener('resize', measure, { passive: true });
    addEventListener('load', measure, { once: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    onTick(() => {
      if (REDUCED) return;
      if (document.documentElement.clientWidth !== lastWidth || innerHeight !== lastHeight) {
        lastWidth = document.documentElement.clientWidth;
        lastHeight = innerHeight;
        measure();
      }
      const r = sec.getBoundingClientRect();
      const range = Math.max(1, sec.offsetHeight - innerHeight);
      const pos = clamp(-r.top / range, 0, 1);
      target = distance * pos;
      current = pos <= 0.001 || pos >= 0.999 ? target : current + (target - current) * 0.12;
      track.style.transform = 'translate3d(' + (-current).toFixed(2) + 'px,0,0)';
      paintFills(pos);
      if (prog) prog.style.width = (pos * 100).toFixed(2) + '%';
    });
  })();
  (function arc() {
    const host = $('#arc');
    const inner = $('#arcIn');
    if (!host) return;
    const cards = $$('.tcard', inner);
    const N = cards.length;
    const SPREAD = 34;
    let pos = 0;
    let target = 0;
    let drag = false;
    let sx = 0;
    let sp = 0;
    let idle = true;
    function radius() {
      return clamp(innerWidth * 0.5, 400, 780);
    }
    function place() {
      const R = radius();
      cards.forEach((c, i) => {
        let d = i - pos;
        d = (((d % N) + N + N / 2) % N) - N / 2;
        const a = (d * SPREAD * Math.PI) / 180;
        const ca = Math.cos(a);
        const x = Math.sin(a) * R;
        const z = (ca - 1) * R * 0.55;
        const y = (1 - ca) * R * 0.15;
        const depth = Math.pow(Math.max(0, ca), 3);
        const sc = 0.4 + depth * 0.6;
        c.style.transform =
          'translate(-50%,-50%) translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
        c.style.opacity = String(clamp(depth * 2.4, 0, 1));
        c.style.zIndex = String(Math.round(depth * 100));
        c.style.filter = depth < 0.72 ? 'brightness(' + (0.42 + depth * 0.8).toFixed(2) + ')' : 'none';
        c.style.pointerEvents = Math.abs(d) < 0.5 ? 'auto' : 'none';
      });
    }
    place();
    addEventListener('resize', place);
    host.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      drag = true;
      idle = false;
      host.classList.add('drag');
      sx = e.clientX;
      sp = target;
      host.setPointerCapture(e.pointerId);
    });
    host.addEventListener('pointermove', (e) => {
      if (!drag) return;
      target = sp - (e.clientX - sx) / 190;
    });
    function end() {
      drag = false;
      host.classList.remove('drag');
      target = Math.round(target);
      setTimeout(() => {
        idle = true;
      }, 2600);
    }
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    host.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          e.preventDefault();
          idle = false;
          target += e.deltaX / 240;
          clearTimeout(host._t);
          host._t = setTimeout(() => {
            target = Math.round(target);
            idle = true;
          }, 700);
        }
      },
      { passive: false }
    );
    onTick((dt) => {
      const r = host.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) return;
      if (idle && !REDUCED) target += dt * 0.16;
      pos = lerp(pos, target, 0.085);
      place();
    });
  })();
  (function cwheel() {
    const host = $('#cw');
    const inner = $('#cwIn');
    if (!host) return;
    const cards = $$('.qcard', inner);
    const N = cards.length;
    const STEP = 42;
    const dots = $('#cwDots');
    let pos = 0;
    let target = 0;
    let drag = false;
    let sx = 0;
    let sp = 0;
    let auto = true;
    let timer = 0;
    for (let i = 0; i < N; i++) {
      const d = document.createElement('i');
      dots.appendChild(d);
    }
    const dotEls = $$('i', dots);
    function radius() {
      return clamp(innerWidth * 0.34, 340, 560);
    }
    function place() {
      const R = radius();
      cards.forEach((c, i) => {
        let d = i - pos;
        d = (((d % N) + N + N / 2) % N) - N / 2;
        const a = d * STEP;
        const rad = (a * Math.PI) / 180;
        const x = Math.sin(rad) * R;
        const z = Math.cos(rad) * R - R;
        const depth = Math.pow(Math.max(0, Math.cos(rad)), 1.9);
        c.style.transform =
          'translate(-50%,-50%) translate3d(' +
          x.toFixed(1) +
          'px,0,' +
          z.toFixed(1) +
          'px) rotateY(' +
          (-a * 0.86).toFixed(2) +
          'deg) scale(' +
          (0.66 + depth * 0.34).toFixed(3) +
          ')';
        c.style.opacity = String(clamp(depth * 2.1, 0, 1));
        c.style.zIndex = String(Math.round(depth * 100));
        c.style.filter = depth < 0.8 ? 'brightness(' + (0.5 + depth * 0.62).toFixed(2) + ')' : 'none';
      });
      const idx = ((Math.round(pos) % N) + N) % N;
      dotEls.forEach((d, i) => d.classList.toggle('on', i === idx));
    }
    place();
    addEventListener('resize', place);
    function go(n) {
      auto = false;
      target = Math.round(target) + n;
      clearTimeout(timer);
      timer = setTimeout(() => {
        auto = true;
      }, 6000);
    }
    $('#cwNext').addEventListener('click', () => go(1));
    $('#cwPrev').addEventListener('click', () => go(-1));
    host.addEventListener('pointerdown', (e) => {
      drag = true;
      auto = false;
      host.classList.add('drag');
      sx = e.clientX;
      sp = target;
      host.setPointerCapture(e.pointerId);
    });
    host.addEventListener('pointermove', (e) => {
      if (drag) target = sp - (e.clientX - sx) / 210;
    });
    function end() {
      if (!drag) return;
      drag = false;
      host.classList.remove('drag');
      target = Math.round(target);
      clearTimeout(timer);
      timer = setTimeout(() => {
        auto = true;
      }, 6000);
    }
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    let acc = 0;
    onTick((dt) => {
      const r = host.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) return;
      if (auto && !drag && !REDUCED) {
        acc += dt;
        if (acc > 4.2) {
          acc = 0;
          target = Math.round(target) + 1;
        }
      }
      pos = lerp(pos, target, 0.09);
      place();
    });
  })();
  (function faq() {
    $$('.faq').forEach((item) => {
      const btn = $('button', item);
      const body = $('.body', item);
      const p = $('p', body);
      btn.addEventListener('click', () => {
        const open = item.classList.contains('open');
        $$('.faq.open').forEach((o) => {
          if (o === item) return;
          o.classList.remove('open');
          $('.body', o).style.height = '0px';
          $('button', o).setAttribute('aria-expanded', 'false');
        });
        if (open) {
          item.classList.remove('open');
          body.style.height = '0px';
          btn.setAttribute('aria-expanded', 'false');
        } else {
          item.classList.add('open');
          body.style.height = p.offsetHeight + 'px';
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
    addEventListener('resize', () => {
      $$('.faq.open').forEach((o) => {
        $('.body', o).style.height = $('p', o).offsetHeight + 'px';
      });
    });
  })();
  (function ghostfield() {
    const host = $('#ghosts');
    if (!host) return;
    const R = rng(20260815);
    const PHRASE = "Indus Technologies";
    const rows = 13;
    for (let r = 0; r < rows; r++) {
      const per = 2 + Math.floor(R() * 2);
      for (let i = 0; i < per; i++) {
        const s = document.createElement('span');
        s.textContent = PHRASE;
        const size = 1.1 + R() * 3.4;
        s.style.fontSize = size + 'rem';
        s.style.top = (r / rows) * 100 + (R() - 0.5) * 4 + '%';
        s.style.left = -8 + (i / per) * 112 + (R() - 0.5) * 18 + '%';
        s.style.opacity = String(0.028 + R() * 0.062);
        s.dataset.rot = ((R() - 0.5) * 26).toFixed(1);
        s.style.transform = 'rotate(' + s.dataset.rot + 'deg)';
        s.dataset.d = String(0.2 + R() * 1.0);
        host.appendChild(s);
      }
    }
    const spans = $$('span', host);
    onTick(() => {
      const r = host.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) return;
      const px = P.snx * 22;
      const py = P.sny * 16;
      for (let i = 0; i < spans.length; i++) {
        const d = parseFloat(spans[i].dataset.d);
        spans[i].style.transform =
          'translate3d(' + (px * d).toFixed(1) + 'px,' + (py * d).toFixed(1) + 'px,0) rotate(' + spans[i].dataset.rot + 'deg)';
      }
    });
  })();
  (function magnets() {
    $$('.magnet').forEach((m) => {
      const btn = m.firstElementChild || m;
      let tx = 0;
      let ty = 0;
      let cx = 0;
      let cy = 0;
      let near = false;
      m.addEventListener('pointerenter', () => {
        near = true;
      });
      m.addEventListener('pointerleave', () => {
        near = false;
        tx = 0;
        ty = 0;
      });
      m.addEventListener('pointermove', (e) => {
        const r = m.getBoundingClientRect();
        tx = (e.clientX - (r.left + r.width / 2)) * 0.32;
        ty = (e.clientY - (r.top + r.height / 2)) * 0.42;
      });
      onTick(() => {
        cx = lerp(cx, near ? tx : 0, 0.16);
        cy = lerp(cy, near ? ty : 0, 0.16);
        if (Math.abs(cx) < 0.02 && Math.abs(cy) < 0.02 && !near) return;
        btn.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
      });
    });
  })();
  (function underline() {
    const p = $('.cta-underline path');
    if (!p || !p.getTotalLength) return;
    const L = Math.ceil(p.getTotalLength()) + 4;
    p.style.strokeDasharray = L;
    p.style.strokeDashoffset = L;
    new IntersectionObserver(
      (es) => {
        if (es[0].isIntersecting) p.style.strokeDashoffset = '0';
      },
      { threshold: 0.35 }
    ).observe($('#cta'));
  })();
  (function marquee() {
    $$('.marquee').forEach((m) => {
      const ul = $('ul', m);
      if (!ul) return;
      const clone = ul.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      m.appendChild(clone);
    });
  })();
  registerArt();
  registerReveals();
  addEventListener('load', () => {
    registerArt();
    registerReveals();
  });
})();
