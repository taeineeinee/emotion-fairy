/* 3D ring carousel for 감정 재생하기 — same geometry as Figma "Emotion Carousel" (812:3317):
   perspective 2000, ring tilt -6°, radius 620, card angles 0/±30/±62, hidden at ±95,
   cards counter-rotate by half their angle, opacity 1 / 1 / 0.55 / 0. */
(() => {
  const mount = document.querySelector('.carousel-mount');
  if (!mount) return;
  const ORDER = ['kkoogi', 'pogeun', 'bangsil', 'mongsil', 'boram', 'todak'];
  const N = ORDER.length, R = 620;
  const ANG = [0, 30, 62, 95];          // |d| = 0,1,2,3
  const OPA = [1, 1, 0.55, 0];
  const lerpTable = (t, a) => { const d = Math.min(Math.abs(t), 3); const i = Math.min(Math.floor(d), 2); const f = d - i; return Math.sign(t) * (a[i] + (a[i + 1] - a[i]) * f); };
  const lerpAbs = (t, a) => { const d = Math.min(Math.abs(t), 3); const i = Math.min(Math.floor(d), 2); const f = d - i; return a[i] + (a[i + 1] - a[i]) * f; };

  const W = mount.offsetWidth || 1192, H = mount.offsetHeight || 640;
  mount.innerHTML = '<div class="carousel"><div class="c-stage"><div class="c-ring"></div></div></div>';
  const root = mount.firstElementChild, ring = root.querySelector('.c-ring');
  ring.style.width = W + 'px'; ring.style.height = H + 'px';

  const cards = ORDER.map((slug, i) => {
    const tpl = document.querySelector(`template[data-card="${slug}"]`);
    const slot = document.createElement('div'); slot.className = 'c-slot';
    const wrap = document.createElement('div'); wrap.className = 'c-card'; wrap.dataset.index = i;
    if (tpl) wrap.appendChild(tpl.content.cloneNode(true));
    slot.appendChild(wrap); ring.appendChild(slot);
    const card = wrap.querySelector('.card') || wrap;
    const cw = card.offsetWidth || parseFloat(card.style.width) || 236;
    const ch = card.offsetHeight || parseFloat(card.style.height) || 475;
    slot.style.left = (W - cw) / 2 + 'px'; slot.style.top = (H - ch) / 2 + 'px';
    slot.style.width = cw + 'px'; slot.style.height = ch + 'px';
    return { slot, wrap, side: wrap.querySelector('.card-side'), center: wrap.querySelector('.card-center') };
  });

  let pos = ORDER.indexOf('bangsil');  // continuous ring position (index of the centered card)
  let anim = null;

  function render() {
    cards.forEach((c, i) => {
      let d = ((i - pos) % N + N) % N; if (d >= N / 2) d -= N;   // -3 … +3
      const th = lerpTable(d, ANG);
      const op = lerpAbs(d, OPA);
      c.slot.style.transform = `rotateY(${th}deg)`;
      c.wrap.style.transform = `translateZ(${R}px) rotateY(${-0.5 * th}deg)`;
      c.wrap.style.opacity = op;
      c.wrap.style.pointerEvents = op < 0.05 ? 'none' : 'auto';
      const k = Math.min(Math.abs(d), 1);
      if (c.center) { c.center.style.opacity = 1 - k; c.center.style.pointerEvents = k < 0.5 ? 'auto' : 'none'; }
      if (c.side) c.side.style.opacity = k;
      c.wrap.classList.toggle('is-center', Math.abs(d) < 0.5);
    });
  }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;   // ease-in-out
  function animateTo(target, ms = 600) {
    cancelAnimationFrame(anim);
    const from = pos, t0 = performance.now();
    const step = now => {
      const t = Math.min((now - t0) / ms, 1);
      pos = from + (target - from) * ease(t); render();
      if (t < 1) anim = requestAnimationFrame(step); else { pos = ((target % N) + N) % N; render(); }
    };
    anim = requestAnimationFrame(step);
  }
  const nearest = i => { let d = ((i - pos) % N + N) % N; if (d > N / 2) d -= N; return pos + d; };

  // click a side card → bring it to the center (shortest way round)
  root.addEventListener('click', e => {
    if (moved) { e.stopPropagation(); e.preventDefault(); return; }
    const w = e.target.closest('.c-card');
    if (!w || w.classList.contains('is-center')) return;
    e.stopPropagation(); e.preventDefault();
    animateTo(nearest(+w.dataset.index));
  }, true);

  // drag to spin; release snaps to the nearest card
  let startX = null, startPos = 0, moved = false;
  root.addEventListener('pointerdown', e => {
    startX = e.clientX; startPos = pos; moved = false; cancelAnimationFrame(anim);
  });
  window.addEventListener('pointermove', e => {
    if (startX === null) return;
    const scale = parseFloat(document.getElementById('stage').dataset.scale || 1);
    const dx = (e.clientX - startX) / scale;
    if (Math.abs(dx) > 6) { moved = true; root.classList.add('dragging'); }
    if (moved) { pos = startPos - dx / 300; render(); }
  });
  window.addEventListener('pointerup', () => {
    if (startX === null) return;
    startX = null; root.classList.remove('dragging');
    if (moved) { animateTo(Math.round(pos), 450); setTimeout(() => moved = false, 0); }
  });

  window.addEventListener('keydown', e => {
    if (!document.querySelector('.screen.active[data-screen="play"]') || document.querySelector('.overlay.open')) return;
    if (e.key === 'ArrowRight') animateTo(Math.round(pos) + 1);
    if (e.key === 'ArrowLeft') animateTo(Math.round(pos) - 1);
  });

  window.__carousel = { reset() { cancelAnimationFrame(anim); pos = ORDER.indexOf('bangsil'); render(); } };
  render();
})();
