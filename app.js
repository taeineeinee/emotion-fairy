(() => {
  const stage = document.getElementById('stage');

  /* ---------- fit the 2304×1296 stage to the window ---------- */
  function fit() {
    const s = Math.min(window.innerWidth / 2304, window.innerHeight / 1296);
    stage.style.transform = `scale(${s})`;
    stage.dataset.scale = s;
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- sidebar (one persistent instance) ---------- */
  const A = 'assets/shell/';
  const MENU = [
    { key: 'play',  icon: 'play.svg',      label: '감정 재생하기',   go: 'play' },
    { key: 'fairy', icon: 'fairy.svg',     label: '방 안 요정 보기', go: 'room1' },
    { key: 'map',   icon: 'search.svg',    label: '감정지도 보기',   go: 'home1' },
  ];
  const TUT = [
    { key: 'save',  icon: 'crop-free.svg', label: '감정 저장하기', go: 'saveTut', lg: true },
    { key: 'learn', icon: 'file-edit.svg', label: '감정 학습하기', go: 'learnTut' },
  ];
  const item = (m, open) => `
    <a class="sb-item" data-menu="${m.key}" data-go="${m.go}">
      <div class="sb-row">
        <div class="sb-ic${m.lg ? ' lg' : ''}"><img src="${A}${m.icon}" alt=""></div>
        ${open ? `<p class="sb-label">${m.label}</p><div class="sb-vol"><img src="${A}${m.key === 'save' || m.key === 'learn' ? 'volume-dim.svg' : 'volume.svg'}" alt=""></div>` : ''}
      </div>
    </a>`;
  const foot = open => `
    <div class="sb-foot">
      <button class="sb-item" data-overlay="pop-settings"><div class="sb-row"><div class="sb-ic lg"><img src="${A}settings.svg" alt=""></div>${open ? '<p class="sb-label">설정</p>' : ''}</div></button>
      <button class="sb-item" data-overlay="pop-profile"><div class="sb-row"><div class="sb-avatar"><img src="${A}profile.webp" alt=""></div>${open ? '<p class="sb-label">지수</p>' : ''}</div></button>
    </div>`;
  const logo = open => `<a class="sb-logo" data-go="home1"><div class="sb-logo-mark"><img src="${A}logo.svg" alt=""></div>${open ? '<p class="sb-logo-text">홈</p>' : ''}</a>`;
  const sidebar = document.createElement('div');
  sidebar.id = 'sidebar';
  sidebar.innerHTML = `
    <button class="sb-toggle" aria-label="사이드바 열기/닫기"><img src="${A}angle-left.svg" alt=""></button>
    <div class="sb-panel">
      <div class="sb-layer sb-open">
        ${logo(true)}
        <div class="sb-body">
          <div class="sb-menu">
            ${MENU.map(m => item(m, true)).join('')}
            <div class="sb-divider"></div>
            <div class="sb-section">
              <div class="sb-section-title"><p>튜토리얼</p></div>
              ${TUT.map(m => item(m, true)).join('')}
            </div>
          </div>
          ${foot(true)}
        </div>
      </div>
      <div class="sb-layer sb-closed">
        ${logo(false)}
        <div class="sb-body">
          <div class="sb-menu">
            ${MENU.map(m => item(m, false)).join('')}
            <div class="sb-divider"></div>
            ${TUT.map(m => item(m, false)).join('')}
          </div>
          ${foot(false)}
        </div>
      </div>
    </div>`;
  stage.appendChild(sidebar);

  // per-screen sidebar defaults (state on arrival, selected menu)
  const SB = {
    home1: ['open', 'map'], home2: ['open', 'map'], home3: ['open', 'map'],
    fairy1: ['closed', 'map'], fairy2: ['closed', 'map'], fairy3: ['closed', 'map'],
    room1: ['open', 'fairy'], room2: ['open', 'fairy'], room3: ['open', 'fairy'],
    play: ['open', 'play'],
    saveTut: ['open', 'save'], savePractice: ['open', 'save'],
    learnTut: ['open', 'learn'], learnPractice: ['open', 'learn'],
  };
  function setSidebar(state, menu) {
    sidebar.classList.toggle('closed', state === 'closed');
    sidebar.querySelectorAll('.sb-item[data-menu]').forEach(el => el.classList.toggle('active', el.dataset.menu === menu));
    syncHomePanel();
  }
  function syncHomePanel() {
    const w = sidebar.classList.contains('closed') ? '1366px' : '1192px';
    stage.querySelectorAll('.home-panel').forEach(p => p.style.setProperty('--panel-w', w));
  }
  sidebar.querySelector('.sb-toggle').addEventListener('click', e => {
    e.stopPropagation();
    sidebar.classList.toggle('closed');
    syncHomePanel();
  });

  /* ---------- navigation ---------- */
  const screens = {};
  stage.querySelectorAll('.screen').forEach(s => { screens[s.dataset.screen] = s; });
  const overlays = {};
  stage.querySelectorAll('.overlay').forEach(o => { overlays[o.dataset.overlayId] = o; });
  let current = null; const history = []; const openStack = [];

  function resetInteractive(root) {
    root.querySelectorAll('[data-state="paused"]').forEach(el => el.hidden = true);
    root.querySelectorAll('[data-state="playing"]').forEach(el => el.hidden = false);
  }
  function go(id, push = true) {
    const next = screens[id];
    if (!next) { console.warn('missing screen', id); return; }
    closeAll();
    if (current && push && current !== id) history.push(current);
    Object.values(screens).forEach(s => s.classList.toggle('active', s === next));
    current = id;
    const [st, menu] = SB[id] || ['open', null];
    sidebar.classList.toggle('hidden', !SB[id]);
    setSidebar(st, menu);
    next.scrollTop = 0;
    if (id === 'play' && window.__carousel) window.__carousel.reset();
    try { window.history.replaceState(null, '', '#' + id); } catch (_) {}
  }
  function openOverlay(id) {
    const o = overlays[id];
    if (!o) { console.warn('missing overlay', id); return; }
    resetInteractive(o);
    // an overlay opened from inside another overlay replaces it (Figma swaps overlays)
    o.classList.add('open'); openStack.push(id);
    o.parentElement.appendChild(o);
  }
  function closeTop() { const id = openStack.pop(); if (id) overlays[id].classList.remove('open'); }
  function closeAll() { while (openStack.length) closeTop(); }

  stage.addEventListener('click', e => {
    if (dragJustHappened) return;
    const t = e.target.closest('[data-go],[data-overlay],[data-close],[data-back],[data-toggle],[data-tap-state]');
    if (!t || !stage.contains(t)) {
      // click on an overlay's dim background closes it
      const ov = e.target.closest('.overlay');
      if (ov && e.target === ov) closeTop();
      return;
    }
    e.preventDefault();
    if (t.hasAttribute('data-toggle')) {
      t.classList.toggle('is-off');
      t.querySelectorAll('[data-on],[data-off]').forEach(el => el.hidden = !el.hidden);
      return;
    }
    if (t.hasAttribute('data-tap-state')) {
      const box = t.closest('[data-tap-group]') || (t.querySelector('[data-state]') ? t : t.parentElement);
      box.querySelectorAll('[data-state]').forEach(el => el.hidden = !el.hidden);
      return;
    }
    if (t.hasAttribute('data-close')) { closeTop(); return; }
    if (t.hasAttribute('data-back')) {
      if (openStack.length) { closeTop(); return; }
      const prev = history.pop(); if (prev) go(prev, false); return;
    }
    if (t.dataset.overlay) {
      const inOverlay = t.closest('.overlay');
      if (inOverlay) closeTop();
      openOverlay(t.dataset.overlay); return;
    }
    if (t.dataset.go) go(t.dataset.go);
  });

  /* drag/swipe navigation (Figma ON_DRAG) */
  let dragStart = null, dragJustHappened = false;
  stage.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-drag-next]');
    if (!el) return;
    dragStart = { x: e.clientX, y: e.clientY, el };
  });
  window.addEventListener('pointerup', e => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > 40) {
      dragJustHappened = true; setTimeout(() => dragJustHappened = false, 0);
      go(dragStart.el.dataset.dragNext);
    }
    dragStart = null;
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && openStack.length) closeTop();
  });


  /* ---------- live camera background ---------- */
  const camVideo = document.createElement('video');
  camVideo.id = 'cam-video';
  camVideo.autoplay = true; camVideo.muted = true; camVideo.playsInline = true;
  stage.prepend(camVideo);
  const camBtn = document.createElement('button');
  camBtn.id = 'cam-btn';
  camBtn.setAttribute('aria-label', '카메라 배경 켜기/끄기');
  camBtn.setAttribute('aria-pressed', 'false');
  camBtn.innerHTML = `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#fbfbfb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.6l1.4-2h7l1.4 2h1.6A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.6"/></svg><span class="cam-slash"></span>`;
  stage.appendChild(camBtn);
  const camToast = document.createElement('div');
  camToast.id = 'cam-toast';
  stage.appendChild(camToast);
  let camStream = null, toastTimer = 0;
  function toast(msg) {
    camToast.textContent = msg;
    camToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => camToast.classList.remove('show'), 3200);
  }
  function camOff() {
    if (camStream) camStream.getTracks().forEach(t => t.stop());
    camStream = null;
    camVideo.srcObject = null;
    document.body.classList.remove('cam-on');
    camBtn.setAttribute('aria-pressed', 'false');
  }
  async function camOn() {
    if (!navigator.mediaDevices?.getUserMedia) { toast('이 환경에서는 카메라를 쓸 수 없어요'); return; }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    } catch (err) {
      toast(err && err.name === 'NotAllowedError' ? '카메라 권한이 거부되었어요' : '카메라를 켤 수 없어요');
      return;
    }
    const facing = camStream.getVideoTracks()[0]?.getSettings().facingMode;
    camVideo.classList.toggle('mirror', facing !== 'environment');
    camVideo.srcObject = camStream;
    try { await camVideo.play(); } catch (_) {}
    document.body.classList.add('cam-on');
    camBtn.setAttribute('aria-pressed', 'true');
    camStream.getVideoTracks()[0]?.addEventListener('ended', camOff);
  }
  camBtn.addEventListener('click', e => { e.stopPropagation(); camStream ? camOff() : camOn(); });

  /* ---------- full screen (hides the browser bars where the browser allows it) ---------- */
  const root = document.documentElement;
  const fsEnabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  if (fsEnabled && !standalone) {
    const fsBtn = document.createElement('button');
    fsBtn.id = 'fs-btn';
    fsBtn.setAttribute('aria-label', '전체화면 켜기/끄기');
    fsBtn.setAttribute('aria-pressed', 'false');
    fsBtn.innerHTML = `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fbfbfb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path class="fs-in" d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/><path class="fs-out" d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M20 9h-3.5A1.5 1.5 0 0 1 15 7.5V4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20"/></svg>`;
    stage.appendChild(fsBtn);
    const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const sync = () => { fsBtn.setAttribute('aria-pressed', String(isFs())); setTimeout(fit, 50); };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    fsBtn.addEventListener('click', e => {
      e.stopPropagation();
      try {
        if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else {
          const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
          if (p && p.catch) p.catch(() => toast('이 브라우저에서는 전체화면을 쓸 수 없어요'));
        }
      } catch (_) { toast('이 브라우저에서는 전체화면을 쓸 수 없어요'); }
    });
  }

  window.__app = { go, openOverlay, closeTop };
  const start = location.hash.slice(1);
  go(screens[start] ? start : 'home1', false);
})();
