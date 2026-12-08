/* GRIMKIN: three are hiding on the block after dark. Sweep your flashlight and hold it on each one to catch it. */
(function () {
  const G = window.ChibiGen, { stage, el, svgUrl, done, rnd } = WL;
  const seed = rnd() % 1000000;
  let next = 1 + (rnd() % 5000), hidden = [], found = 0, t0 = 0, timer = 0;
  const COUNT = 3, R = 90;

  document.head.appendChild(el('style', null, `
    .gk{position:absolute;inset:0;cursor:none;touch-action:none;overflow:hidden;
      background:linear-gradient(#0b0f12,#141a14 70%,#0c0d0c);--x:50%;--y:40%}
    .gk-city{position:absolute;left:0;right:0;bottom:0;height:62%;pointer-events:none;
      background:
        linear-gradient(#1c2320,#1c2320) 4% 100%/12% 70% no-repeat,linear-gradient(#20271f,#20271f) 19% 100%/9% 88% no-repeat,
        linear-gradient(#19201d,#19201d) 31% 100%/15% 58% no-repeat,linear-gradient(#232a24,#232a24) 49% 100%/10% 95% no-repeat,
        linear-gradient(#1a201c,#1a201c) 62% 100%/16% 66% no-repeat,linear-gradient(#212821,#212821) 81% 100%/8% 82% no-repeat,
        linear-gradient(#1b211e,#1b211e) 92% 100%/12% 60% no-repeat}
    .gk-kin{position:absolute;width:clamp(70px,15vw,100px);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;overflow:hidden;pointer-events:none}
    .gk-kin img{width:100%;height:100%;display:block}
    .gk-kin.got{outline:3px solid var(--accent);box-shadow:0 0 30px var(--accent);border-radius:16px;animation:pop .45s both}
    .gk-dark{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle ${R}px at var(--x) var(--y),transparent 0,transparent 55%,#000 100%)}
    .gk-hud{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;padding:12px 14px;font:700 13px/1 ui-monospace,Menlo,monospace;color:#cfc8bd;pointer-events:none}
    .gk-end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;background:#000d;cursor:auto;text-align:center}
    .gk-pick{display:grid;grid-template-columns:repeat(3,minmax(0,140px));gap:12px}
    .gk-pick button{aspect-ratio:1;padding:0;border-radius:14px;overflow:hidden;border:2px solid #ffffff22;background:#000;cursor:pointer}
    .gk-pick button:hover{border-color:var(--accent)}.gk-pick img{width:100%;height:100%;display:block}`));

  stage.style.height = 'min(62vh,540px)';
  const scene = el('div', 'gk');
  scene.innerHTML = '<div class="gk-city"></div><div class="gk-kins"></div><div class="gk-dark"></div><div class="gk-hud"><span class="gk-count"></span><span class="gk-time"></span></div>';
  stage.appendChild(scene);
  const kins = scene.querySelector('.gk-kins'), count = scene.querySelector('.gk-count'), time = scene.querySelector('.gk-time');

  function light(e) {
    const r = scene.getBoundingClientRect();
    scene.style.setProperty('--x', (e.clientX - r.left) + 'px'); scene.style.setProperty('--y', (e.clientY - r.top) + 'px');
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  // hold the light on one for a moment to catch it (works with a mouse or a dragged finger)
  let pt = null;
  // the clock starts with your first sweep, not when the page loads
  scene.addEventListener('pointerdown', (e) => { pt = light(e); if (!t0) t0 = Date.now(); });
  scene.addEventListener('pointermove', (e) => { pt = light(e); if (!t0) t0 = Date.now(); });
  scene.addEventListener('pointerleave', () => { pt = null; });
  function scan() {
    if (found < COUNT && pt) {
      const now = performance.now();
      for (const h of hidden) {
        if (h.got) continue;
        if (Math.hypot(h.x - pt.x, h.y - pt.y) < Math.max(36, h.el.offsetWidth * 0.45)) {
          h.since = h.since || now;
          if (now - h.since > 350) {
            h.got = true; found++; h.el.classList.add('got');
            scene.querySelector('.gk-dark').after(h.el); // found ones stay lit above the dark
            hud();
            if (found === COUNT) setTimeout(end, 700);
          }
        } else h.since = 0;
      }
    }
    requestAnimationFrame(scan);
  }
  requestAnimationFrame(scan);

  function hud() { count.textContent = 'Found ' + found + ' / ' + COUNT; }

  function place() {
    const W = scene.clientWidth, H = scene.clientHeight, pts = [];
    for (let i = 0; i < COUNT; i++) {
      let x, y, tries = 0;
      do { x = 60 + Math.random() * (W - 120); y = 70 + Math.random() * (H - 130); tries++; }
      while (tries < 60 && pts.some((q) => Math.hypot(q.x - x, q.y - y) < 150));
      pts.push({ x, y });
    }
    return pts;
  }

  function end() {
    clearInterval(timer);
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const box = el('div', 'gk-end');
    box.innerHTML = '<p class="big"></p><p class="muted">Pick the one that comes home with you.</p><div class="gk-pick"></div>';
    box.querySelector('.big').textContent = 'All ' + COUNT + ' found in ' + secs + 's';
    const wrap = box.querySelector('.gk-pick');
    hidden.forEach((h) => {
      const b = el('button'); b.type = 'button'; const img = el('img'); img.alt = ''; img.src = svgUrl(h.p.svg); b.appendChild(img);
      b.onclick = () => {
        const still = G.generatePiece(h.index, seed, 'any', { animate: false });
        done({ name: G.characterName(h.index, seed), id: seed + ':' + h.index, svg: h.p.svg, svgStatic: still.svg, traits: h.p.traits });
      };
      wrap.appendChild(b);
    });
    scene.appendChild(box);
  }

  function start() {
    scene.querySelectorAll('.gk-end, .gk-kin').forEach((n) => n.remove());
    found = 0; hidden = []; clearInterval(timer);
    place().forEach((pt) => {
      const index = next++, p = G.generatePiece(index, seed, 'any', { animate: true });
      const k = el('div', 'gk-kin'); k.style.left = pt.x + 'px'; k.style.top = pt.y + 'px';
      const img = el('img'); img.alt = ''; img.src = svgUrl(p.svg); k.appendChild(img); kins.appendChild(k);
      hidden.push({ el: k, x: pt.x, y: pt.y, index, p, got: false });
    });
    t0 = 0; hud(); time.textContent = '0s';
    timer = setInterval(() => { if (t0) time.textContent = ((Date.now() - t0) / 1000).toFixed(0) + 's'; }, 250);
  }
  WL.onReplay = start;
  requestAnimationFrame(start);
})();
