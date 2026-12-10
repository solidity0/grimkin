/* GRIMKIN: hunt after dark. Eight GRIMKIN are loose on the block. You hunt all 8 in each of three tiers, and each tier changes how they behave:
     Tier 1 Easy: slow, straight-line wanderers. Lit up, they run straight away and only jink a little. Forgiving beam.
     Tier 2 Hard: faster, curving paths, sidestep across your sweep, sometimes double back past the beam, freeze in the
       dark to hide. Narrower catch window, and progress drains faster when the beam slips. They tire after a long run.
     Tier 3 Difficult: dash-and-pause darting, read where your beam is heading and dodge ahead of it, keep away from
       walls so they're hard to corner, frequent feints. Very precise catching. They can only sprint so long before they must rest:
       that breather is your window.
   Hold the light on one until its ring fills. Red eyes with wings are bats, red eyes low on the ground are rats: both cost battery.
   Each tier gets 3 batteries; if all 3 die, that tier starts over (earlier tiers stay cleared). Clearing Tier 3 opens the application.
   Phones: the hunt goes full screen with the trackpad fixed underneath; drag on the trackpad to aim the flashlight. */
(function () {
  const G = window.ChibiGen, { stage, el, svgUrl, done, rnd, toast } = WL;
  let seed = rnd() % 1000000;
  const R = 66, COUNT = 8, BATS = 13, BATTERIES = 3, SWAP = 8000;
  const rand = (a, b) => a + Math.random() * (b - a);
  // ---- the three tiers. Speeds are px per ms on a ~480px scene (scaled to the scene's size), times in ms.
  const TIERS = [
    { name: 'Easy', n: 8, battery: 65000, rats: 2, hit: 1500,
      hold: 1000, decay: 0.35, catchR: 0.8, sense: 2.0,
      style: 'line', wander: 0.05, turn: [1600, 3200], freeze: 0.3,
      sneak: 0.08, flee: 0.18, jink: [800, 1300], jinkAmt: 0.3, doubleBack: 0, predict: 0, agility: 200, edge: 0,
      stamina: 0, rest: 0, restMul: 1,
      blurb: 'They wander slowly in straight lines and run straight away from the light. Your beam is forgiving.' },
    { name: 'Hard', n: 8, battery: 70000, rats: 4, hit: 2500,
      hold: 1400, decay: 0.8, catchR: 0.66, sense: 2.7,
      style: 'curve', wander: 0.085, turn: [900, 1800], freeze: 0.2,
      sneak: 0.16, flee: 0.34, jink: [280, 560], jinkAmt: 0.9, doubleBack: 0.3, predict: 250, agility: 100, edge: 0.4,
      stamina: 1700, rest: 650, restMul: 0.4,
      blurb: 'Faster and twistier. They sidestep your sweep, double back past the beam and freeze in the dark. The ring drains quicker if you slip, but they tire after a long run.' },
    { name: 'Difficult', n: 8, battery: 80000, rats: 6, hit: 3000,
      hold: 1600, decay: 1.0, catchR: 0.58, sense: 3.3,
      style: 'dart', wander: 0.11, turn: [250, 600], freeze: 0.05,
      sneak: 0.24, flee: 0.46, jink: [160, 360], jinkAmt: 1.05, doubleBack: 0.45, predict: 450, agility: 55, edge: 0.85,
      stamina: 1600, rest: 800, restMul: 0.28,
      blurb: 'Lightning quick. They dart and stop, read where your beam is heading, dodge ahead of it and keep off the walls. Stay on them: when one runs out of breath it slows down for a moment. That is your chance.' },
  ];
  const sfx = (n, o) => { if (window.WLMusic) WLMusic.sfx(n, o); };
  // phones and tablets only: a touch-first screen (no mouse hover) that's phone/tablet sized. Computers, touchscreen laptops
  // included, aim with the mouse and never get the trackpad or the full-screen mode
  const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches && !matchMedia('(any-hover: hover)').matches
    && Math.min(screen.width, screen.height) < 900;
  let crew = [], caught = new Set(), tier = 0, kins = [], bats = [], rats = [], pt = null, prevPt = null, bv = { x: 0, y: 0 };
  let tierMs = 0, lastCatchMs = 0, ease = 0, unlocked = false, picked = false, fun = false, t2fails = 0;
  let playing = false, battery = 0, last = 0, cell = 1, boost = null, boosts = 0, next = 1 + (rnd() % 5000);
  const T = () => TIERS[tier];
  // on the last battery of a tier, spare cells turn up in the dark: at 50% charge and at 20%. Shine on one to grab +25%
  const BOOST_AT = [0.5, 0.2], BOOST = 0.25;

  // the real generator, but each GRIMKIN is the richest of 24 rolls: rare traits, horns, backdrops, scars and the scary vibe score
  // higher, and an accessory already in the set scores lower so the crew looks varied
  function richest(from, seed, used) {
    let best = from, top = -1;
    for (let i = from; i < from + 24; i++) {
      const p = G.generatePiece(i, seed, 'any', {}), t = p.traits;
      let s = 0; for (const r of Object.values(p.rarity)) s += r === 'rare' ? 3 : r === 'uncommon' ? 1 : 0;
      if (t.accessory !== 'none') s += 2; if (/horns/.test(t.accessory)) s += 4; if (t.backdrop !== 'none') s += 5;
      if (t.scars !== 'none') s += 1; if (t.vibe === 'scary') s += 2; if (used.has(t.accessory)) s -= 4;
      if (s > top) { top = s; best = i; }
    }
    used.add(G.generatePiece(best, seed, 'any', {}).traits.accessory);
    return best;
  }

  document.head.appendChild(el('style', null, `
    .gk{position:absolute;inset:0;cursor:none;touch-action:none;overflow:hidden;background:linear-gradient(#0b0f12,#141a14 70%,#0c0d0c);--x:-200px;--y:-200px}
    .gk-city{position:absolute;left:0;right:0;bottom:0;height:62%;pointer-events:none;
      background:linear-gradient(#1c2320,#1c2320) 4% 100%/12% 70% no-repeat,linear-gradient(#20271f,#20271f) 19% 100%/9% 88% no-repeat,
        linear-gradient(#19201d,#19201d) 31% 100%/15% 58% no-repeat,linear-gradient(#232a24,#232a24) 49% 100%/10% 95% no-repeat,
        linear-gradient(#1a201c,#1a201c) 62% 100%/16% 66% no-repeat,linear-gradient(#212821,#212821) 81% 100%/8% 82% no-repeat,
        linear-gradient(#1b211e,#1b211e) 92% 100%/12% 60% no-repeat}
    .gk-kin{position:absolute;left:0;top:0;width:clamp(62px,12vw,86px);aspect-ratio:1;border-radius:50%;overflow:hidden;pointer-events:none;will-change:transform}
    .gk-kin img{width:100%;height:100%;display:block}
    .gk-kin .ring{position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--accent) var(--p,0%),transparent 0);-webkit-mask:radial-gradient(circle,transparent 62%,#000 64%);mask:radial-gradient(circle,transparent 62%,#000 64%)}
    .gk-kin.got{border-radius:14px;outline:3px solid var(--accent);box-shadow:0 0 30px var(--accent)}
    /* bats: a bat silhouette with faint wings and sharp red eyes, hovering in the dark */
    .gk-flier{position:absolute;left:0;top:0;width:54px;height:30px;margin:-15px 0 0 -27px;pointer-events:none;will-change:transform}
    .gk-flier svg{width:100%;height:100%;overflow:visible}
    .gk-flier .w,.gk-flier .bd{opacity:.32}
    .gk-flier svg{animation:bathover 2.6s ease-in-out infinite}
    @keyframes bathover{50%{transform:translate(3px,-5px)}}
    .gk-flier .w{transform-box:fill-box;animation:batflap .2s ease-in-out infinite alternate}
    .gk-flier .wl{transform-origin:100% 30%}.gk-flier .wr{transform-origin:0 30%}
    .gk-flier.fly .w{animation-duration:.07s}
    .gk-flier .e,.gk-rat .e{fill:#ff1f1f}.gk-flier .g,.gk-rat .g{fill:#fff}
    @keyframes batflap{from{transform:scaleY(1)}to{transform:scaleY(-.45)}}
    /* rats: a low, faint body and tail with the same sharp red eyes, scurrying along the ground */
    .gk-rat{position:absolute;left:0;top:0;width:46px;height:20px;margin:-10px 0 0 -23px;pointer-events:none;will-change:transform}
    .gk-rat svg{width:100%;height:100%;overflow:visible}
    .gk-rat .bd{opacity:.3}
    .gk-rat.run svg{animation:ratbob .14s steps(2) infinite}
    @keyframes ratbob{50%{transform:translateY(-1.5px)}}
    .gk-boost{position:absolute;width:34px;height:18px;margin:-9px 0 0 -17px;border:3px solid #b6ff3b;border-radius:4px;pointer-events:none;box-shadow:0 0 14px #b6ff3b,inset 0 0 8px #b6ff3b88;animation:bpulse 1s ease-in-out infinite}
    .gk-boost::before{content:'';position:absolute;right:-7px;top:3px;width:4px;height:6px;background:#b6ff3b}
    .gk-boost::after{content:'+';position:absolute;inset:0;display:grid;place-items:center;color:#b6ff3b;font:900 15px/1 system-ui,sans-serif}
    @keyframes bpulse{50%{transform:scale(1.18);box-shadow:0 0 26px #b6ff3b,inset 0 0 8px #b6ff3b88}}
    .gk-step{position:absolute;width:6px;height:4px;border-radius:50%;background:var(--accent);box-shadow:0 0 6px var(--accent);transform:translate(-50%,-50%);animation:stepfade .9s forwards;pointer-events:none}
    @keyframes stepfade{from{opacity:.85}to{opacity:0}}
    .gk-dark{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle ${Math.round(R * 1.15)}px at var(--x) var(--y),transparent 0,transparent 62%,#000 100%)}
    /* the beam itself: a bright white hot spot that brightens whatever it lands on */
    .gk-glow{position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(circle ${Math.round(R * 1.15)}px at var(--x) var(--y),#ffffffcc 0,#f4f8ff66 45%,#0000 75%)}
    /* dying battery: the light cuts out in stutters, more often as it gets closer to empty */
    .gk-off{position:absolute;inset:0;pointer-events:none;background:#000;opacity:0}
    .gk-off.low{animation:cut 1.6s steps(1) infinite}
    .gk-off.crit{animation:cut .7s steps(1) infinite}
    @keyframes cut{0%{opacity:0}8%{opacity:1}12%{opacity:0}18%{opacity:1}22%{opacity:0}100%{opacity:0}}
    .gk-eyes{position:absolute;inset:0;pointer-events:none}
    .gk-hud{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px;font:700 13px/1 ui-monospace,Menlo,monospace;color:#cfc8bd;pointer-events:none;z-index:4;white-space:nowrap;
      background:linear-gradient(#000c,#0000)}
    .gk-tier{color:var(--accent)}
    .gk-batw{display:flex;align-items:center;gap:6px}
    .gk-pips{display:flex;gap:3px}.gk-pips i{width:5px;height:12px;border-radius:2px;background:#cfc8bd}.gk-pips i.dead{background:#cfc8bd33}
    .gk-bat{width:74px;height:12px;border:2px solid #cfc8bd;border-radius:3px;padding:1px;position:relative}
    .gk-bat::after{content:'';position:absolute;right:-6px;top:2px;width:3px;height:4px;background:#cfc8bd}
    .gk-bat b{display:block;height:100%;background:var(--accent);transition:width .2s}
    .gk-bat.low b{background:#ff3b3b}
    @media(max-width:420px){.gk-hud{font-size:11.5px;padding:10px}.gk-bat{width:52px}}
    .gk-end{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:12px;padding:16px;background:#000d;cursor:auto;text-align:center;overflow:auto;overscroll-behavior:contain}
    .gk-end>:first-child{margin-top:auto}.gk-end>:last-child{margin-bottom:auto}
    @media (max-width:600px){.gk-end{gap:10px;padding:14px 12px}.gk-end .muted{font-size:14px;line-height:1.4;margin:0}.gk-end .big{margin:0}}
    .gk-end .muted{max-width:46ch}
    .gk-tiers{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:0;padding:0;list-style:none}
    .gk-tiers li{border:1px solid #ffffff2a;border-radius:999px;padding:6px 11px;font:600 13px/1 Fredoka,system-ui,sans-serif;color:#cfc8bd}
    .gk-tiers li.on{border-color:var(--accent);color:var(--accent)}.gk-tiers li.ok{color:#cfc8bd88;text-decoration:line-through}
    .gk-pick{display:grid;grid-template-columns:repeat(4,minmax(0,110px));gap:10px}
    .gk-pick button{aspect-ratio:1;padding:0;border-radius:14px;overflow:hidden;border:2px solid #ffffff22;background:#000;cursor:pointer}
    .gk-pick button:hover{border-color:var(--accent)}.gk-pick img{width:100%;height:100%;display:block}
    @media(max-width:520px){.gk-pick{grid-template-columns:repeat(4,minmax(0,72px));gap:8px}}`));

  stage.style.height = coarse ? 'clamp(320px,62svh,540px)' : 'min(62vh,540px)';
  const scene = el('div', 'gk');
  scene.innerHTML = '<div class="gk-city"></div><div class="gk-layer"></div><div class="gk-dark"></div><div class="gk-glow"></div><div class="gk-eyes"></div><div class="gk-off"></div>' +
    '<div class="gk-hud"><span class="gk-count"></span><span class="gk-tier"></span><span class="gk-batw"><span class="gk-pips"></span><span class="gk-bat"><b></b></span></span></div>';
  stage.appendChild(scene);
  const layer = scene.querySelector('.gk-layer'), dark = scene.querySelector('.gk-dark'), eyes = scene.querySelector('.gk-eyes'),
    off = scene.querySelector('.gk-off'), count = scene.querySelector('.gk-count'), tierEl = scene.querySelector('.gk-tier'),
    pips = scene.querySelector('.gk-pips'), bat = scene.querySelector('.gk-bat'), batFill = bat.querySelector('b');
  const W = () => scene.clientWidth, H = () => scene.clientHeight;
  const scale = () => Math.max(0.7, Math.min(1.3, Math.min(W(), H()) / 480));
  const showPt = (q) => { scene.style.setProperty('--x', (q ? q.x : -200) + 'px'); scene.style.setProperty('--y', (q ? q.y : -200) + 'px'); };

  // ---- mouse (and touch on non-phone devices) aims straight at the pointer
  function light(e) { const r = scene.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  // anti-bot: only real input moves the light (scripted events are ignored), the light can't teleport, and automated browsers can't play.
  // localhost is exempt so the game can still be tested while building it
  const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const human = (e) => e.isTrusted || DEV;
  const BOT = !!navigator.webdriver && !DEV;
  const STEP = 180; // furthest the light moves on one input event, so a jump straight onto a target takes several real moves
  const towards = (q) => {
    if (!pt) return q;
    const dx = q.x - pt.x, dy = q.y - pt.y, d = Math.hypot(dx, dy);
    return d <= STEP ? q : { x: pt.x + (dx / d) * STEP, y: pt.y + (dy / d) * STEP };
  };
  const direct = (e) => human(e) && !(coarse && e.pointerType !== 'mouse'); // on phones only the trackpad aims
  scene.addEventListener('pointerdown', (e) => { if (direct(e)) { pt = towards(light(e)); showPt(pt); } });
  scene.addEventListener('pointermove', (e) => { if (direct(e)) { pt = towards(light(e)); showPt(pt); } });
  scene.addEventListener('pointerleave', (e) => { if (direct(e)) { pt = null; showPt(null); } });
  ['pointerup', 'pointercancel'].forEach((ev) => scene.addEventListener(ev, (e) => { if (direct(e) && e.pointerType !== 'mouse') { pt = null; showPt(null); } }));

  // ---- phones: the hunt fills the screen, with the trackpad fixed underneath it. Drag anywhere on the trackpad to steer the
  // flashlight; it moves the light relative to where it is (like a laptop trackpad) and the light stays where you leave it.
  // computers: the hunt fills the screen too, aimed with the mouse, with a slim bar underneath for Pause (Esc also pauses)
  const wrap = el('div', 'gk-pad-wrap', '<div class="gk-pad-bar"><button type="button" class="gk-pause">❚❚ Pause</button><span>'
    + (coarse ? 'Drag on the trackpad to aim' : 'Move your mouse to aim · Esc to pause') + '</span></div>'
    + (coarse ? '<div class="gk-pad" role="application" aria-label="Trackpad: drag to move the flashlight"><span>Trackpad<br><small>drag anywhere here to move the flashlight</small></span><i></i></div>' : ''));
  let savedY = 0;
  document.head.appendChild(el('style', null, `
      .gk-pad-wrap{display:none}
      html.gk-full,html.gk-full body{overflow:hidden!important;overscroll-behavior:none;height:100%}
      html.gk-full .panel,html.gk-full main,html.gk-full section{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;transform:none!important;contain:none!important}
      html.gk-full #stage{position:fixed!important;left:0;right:0;top:0;bottom:calc(var(--gk-padh) + env(safe-area-inset-bottom));height:auto!important;min-height:0;margin:0;z-index:1000;border-radius:0;border:0}
      html.gk-full .gk-hud{padding-top:max(12px,env(safe-area-inset-top))}
      html.gk-full .gk-pad-wrap{display:flex;flex-direction:column;gap:6px;position:fixed;left:0;right:0;bottom:0;z-index:1001;box-sizing:border-box;
        height:calc(var(--gk-padh) + env(safe-area-inset-bottom));padding:6px max(10px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));
        background:#07060b;border-top:1px solid #c04bff44}
      html.gk-full .gk-pad-wrap[hidden]{display:none}
      :root{--gk-padh:${coarse ? 'clamp(128px,22svh,170px)' : '46px'}}
      html.gk-full .toast{bottom:auto;top:calc(max(12px,env(safe-area-inset-top)) + 34px);z-index:1100}
      .gk-pad-bar{display:flex;flex:none;align-items:center;justify-content:center;gap:10px;text-align:center;font:600 12px/1 Fredoka,system-ui,sans-serif;color:#bdb3d1}
      .gk-pause{background:#140f1f;color:#e9e3f5;border:1px solid #c04bff66;border-radius:999px;padding:6px 11px;font:600 12px/1 Fredoka,system-ui,sans-serif;cursor:pointer}
      .gk-pad{position:relative;flex:1;min-height:0;border-radius:20px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;overflow:hidden;
        background:radial-gradient(circle at 50% 50%,#1d1630,#0d0a16 75%);border:2px solid #c04bff55;box-shadow:inset 0 0 30px #000,0 0 18px #c04bff22}
      .gk-pad::before{content:'';position:absolute;inset:12px;border-radius:14px;background-image:radial-gradient(#ffffff14 1px,transparent 1.5px);background-size:16px 16px;pointer-events:none}
      .gk-pad.on{border-color:#9dff3a99;box-shadow:inset 0 0 30px #000,0 0 22px #9dff3a44}
      .gk-pad span{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font:600 14px/1.3 Fredoka,system-ui,sans-serif;color:#bdb3d1;pointer-events:none;transition:opacity .2s}
      .gk-pad.on span{opacity:0}
      .gk-pad i{position:absolute;left:0;top:0;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;pointer-events:none;opacity:0;
        background:radial-gradient(circle,#fffbe0cc,#fff6b044 45%,transparent 70%);transition:opacity .15s}
      .gk-pad.on i{opacity:1}
      #stage .gk{touch-action:pan-y}
      html.gk-full #stage .gk{touch-action:none}`));
  stage.after(wrap);
  wrap.querySelector('.gk-pause').onclick = pause;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && playing) pause(); });
  if (coarse) {
    const pad = wrap.querySelector('.gk-pad'), dot = pad.querySelector('i');
    const SPEED = 1.7;
    let grip = null;
    const clampPt = (x, y) => ({ x: Math.max(0, Math.min(W(), x)), y: Math.max(0, Math.min(H(), y)) });
    const dotAt = (e) => { const r = pad.getBoundingClientRect(); dot.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px)`; };
    pad.addEventListener('pointerdown', (e) => {
      if (WL.locked || !human(e)) return;
      e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (err) { /* keep going without capture */ }
      grip = { id: e.pointerId, x: e.clientX, y: e.clientY }; pad.classList.add('on');
      if (!pt) { pt = { x: W() / 2, y: H() / 2 }; showPt(pt); }
      dotAt(e);
    });
    pad.addEventListener('pointermove', (e) => {
      if (!grip || e.pointerId !== grip.id || !human(e)) return;
      e.preventDefault();
      const dx = e.clientX - grip.x, dy = e.clientY - grip.y; grip.x = e.clientX; grip.y = e.clientY;
      pt = clampPt((pt ? pt.x : W() / 2) + dx * SPEED, (pt ? pt.y : H() / 2) + dy * SPEED); showPt(pt);
      dotAt(e);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => pad.addEventListener(ev, (e) => { if (grip && e.pointerId === grip.id) { grip = null; pad.classList.remove('on'); } }));
    // belt and braces against the page moving under the trackpad (older iOS ignores touch-action on some elements)
    wrap.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    scene.addEventListener('touchmove', (e) => { if (document.documentElement.classList.contains('gk-full')) e.preventDefault(); }, { passive: false });
  }
  function enterFull() {
    if (document.documentElement.classList.contains('gk-full')) return;
    savedY = scrollY; document.documentElement.classList.add('gk-full'); wrap.hidden = false;
  }
  function exitFull() {
    if (!document.documentElement.classList.contains('gk-full')) return;
    document.documentElement.classList.remove('gk-full');
    const bar = document.querySelector('.top');
    window.scrollTo({ top: stage.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 8 || savedY, behavior: 'instant' });
  }
  // the scene changes size going in and out of full screen (and on rotation): keep everything where it was, proportionally
  let size0 = null;
  new ResizeObserver(() => {
    const w = W(), h = H();
    if (size0 && size0.w && size0.h && (w !== size0.w || h !== size0.h)) {
      const fx = w / size0.w, fy = h / size0.h;
      for (const k of kins) { k.x *= fx; k.y *= fy; k.size = k.el.offsetWidth; place(k); }
      for (const b of bats) { b.x *= fx; b.y *= fy; b.el.style.transform = `translate(${b.x}px,${b.y}px)`; }
      for (const r of rats) { r.x *= fx; r.y = Math.min(h - 16, r.y * fy); }
      if (boost) { boost.x *= fx; boost.y *= fy; boost.el.style.left = boost.x + 'px'; boost.el.style.top = boost.y + 'px'; }
      if (pt) { pt = { x: pt.x * fx, y: pt.y * fy }; showPt(pt); }
    }
    size0 = { w, h };
  }).observe(scene);

  const spot = (m) => ({ x: m + Math.random() * (W() - 2 * m), y: 50 + m * 0.5 + Math.random() * (H() - 90 - m * 1.5) });
  const place = (k) => { k.el.style.transform = `translate(${k.x}px,${k.y}px)`; };

  function hud() {
    count.textContent = 'Caught ' + caught.size + ' / ' + COUNT;
    tierEl.textContent = 'Tier ' + (tier + 1) + ' · ' + T().name;
    pips.innerHTML = ''; for (let i = 1; i <= BATTERIES; i++) { const p = el('i'); if (i < cell) p.className = 'dead'; pips.appendChild(p); }
    const pct = Math.max(0, battery / T().battery);
    batFill.style.width = pct * 100 + '%'; bat.classList.toggle('low', pct < 0.25);
    off.classList.toggle('low', playing && pct < 0.2 && pct >= 0.08); off.classList.toggle('crit', playing && pct > 0 && pct < 0.08);
  }

  // ---------------------------------------------------------------- GRIMKIN behaviour
  // inside a tier, each catch spooks the rest: the next one is faster, senses you sooner, jinks more often and takes longer to pin
  function ramp(P) {
    const r = Math.min(1, caught.size / (COUNT - 1));
    if (!r) return P;
    // Tier 2: the first 5 stay at plain Tier 2 difficulty, then a sharp step up for the 6th and 7th (7 opens the application)
    if (tier === 1 && caught.size < 5) return P;
    if (tier === 1) {
      // help for players stuck on the 6th/7th: after 4 failed tries, every further try is 3% easier (up to 30%)
      const help = Math.min(0.3, Math.max(0, t2fails - 3) * 0.03);
      if (help) P = Object.assign({}, P, { flee: P.flee * (1 - help), sneak: P.sneak * (1 - help), hold: P.hold * (1 - help), decay: P.decay * (1 - help), catchR: P.catchR * (1 + help / 2), predict: P.predict * (1 - help) });
      const x = Math.min(1, (caught.size - 4) / 2);
      P = Object.assign({}, P, {
        flee: P.flee * (1 + 0.4 * x), sneak: P.sneak * (1 + 0.35 * x), hold: P.hold * (1 + 0.25 * x), catchR: P.catchR * (1 - 0.1 * x),
        predict: P.predict + 180 * x, jink: [P.jink[0] * (1 - 0.25 * x), P.jink[1] * (1 - 0.25 * x)], doubleBack: Math.min(0.55, P.doubleBack + 0.15 * x),
        edge: Math.min(0.8, P.edge + 0.3 * x), agility: P.agility * (1 - 0.25 * x),
      });
    }
    return Object.assign({}, P, {
      flee: P.flee * (1 + 0.45 * r), sneak: P.sneak * (1 + 0.45 * r), wander: P.wander * (1 + 0.3 * r),
      hold: P.hold * (1 + 0.35 * r), decay: P.decay * (1 + 0.3 * r), catchR: P.catchR * (1 - 0.12 * r), sense: P.sense * (1 + 0.25 * r),
      jink: [P.jink[0] * (1 - 0.3 * r), P.jink[1] * (1 - 0.3 * r)], jinkAmt: P.jinkAmt * (1 + 0.2 * r),
      doubleBack: Math.min(0.6, P.doubleBack + 0.15 * r), predict: P.predict + 150 * r, agility: P.agility * (1 - 0.3 * r),
    });
  }
  // stuck early in a tier (7s with no catch, within its first 14s): the GRIMKIN get a bit easier for the rest of the tier
  function eased(P) {
    if (!ease) return P;
    const e = ease;
    return Object.assign({}, P, {
      flee: P.flee * (1 - 0.14 * e), sneak: P.sneak * (1 - 0.14 * e), hold: P.hold * (1 - 0.1 * e), decay: P.decay * (1 - 0.15 * e),
      catchR: P.catchR * (1 + 0.07 * e), sense: P.sense * (1 - 0.06 * e), jink: [P.jink[0] * (1 + 0.2 * e), P.jink[1] * (1 + 0.2 * e)],
      predict: P.predict * (1 - 0.3 * e), doubleBack: P.doubleBack * (1 - 0.3 * e),
    });
  }
  function updKin(k, t, dt, P, sc) {
    const size = k.size, cx = k.x + size / 2, cy = k.y + size / 2;
    const d = pt ? Math.hypot(pt.x - cx, pt.y - cy) : 1e9, senseR = R * P.sense;
    const lit = d < R * P.catchR;
    const tired = k.rest > t;
    let tx = 0, ty = 0, base = 0;
    if (pt && d < senseR) {
      // the threat: where the beam is, or (higher tiers) where it is heading, read from how you're sweeping it
      const px = pt.x + bv.x * P.predict, py = pt.y + bv.y * P.predict;
      let ax = cx - px, ay = cy - py; const m = Math.hypot(ax, ay) || 1; ax /= m; ay /= m;
      if (!k.jink || t > k.jink) {
        // pick a side to break toward; higher tiers sometimes cut back the other way (a feint the beam overshoots)
        k.side = k.side && Math.random() < P.doubleBack ? -k.side : (Math.random() < 0.5 ? -1 : 1);
        k.jink = t + rand(P.jink[0], P.jink[1]);
      }
      let dx = ax - ay * k.side * P.jinkAmt, dy = ay + ax * k.side * P.jinkAmt;
      // keep off the walls so you can't just pin them in a corner
      if (P.edge) {
        const mg = 90, w = W(), h = H();
        if (cx < mg) dx += P.edge * (1 - cx / mg) * 1.6; if (cx > w - mg) dx -= P.edge * (1 - (w - cx) / mg) * 1.6;
        if (cy < 60 + mg * 0.5) dy += P.edge * 1.2; if (cy > h - mg) dy -= P.edge * (1 - (h - cy) / mg) * 1.6;
      }
      const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      base = lit ? P.flee : P.sneak * (0.45 + 0.55 * (1 - d / senseR));
      tx = dx * base; ty = dy * base;
      if (P.stamina) { k.run += dt; if (k.run > P.stamina) { k.rest = t + P.rest; k.run = 0; } }
      k.turn = t + 500; // after a scare it keeps going a moment before wandering again
      if (!k.ran || t > k.ran) { sfx('patter', { vol: lit ? 0.2 : 0.08 }); k.ran = t + (lit ? 520 : 1000) + Math.random() * 300; }
    } else {
      k.run = Math.max(0, k.run - dt * 0.5);
      if (P.style === 'line') { // easy: straight lines, often stopping
        if (t > k.turn) { const a = Math.random() * 6.28, sp = Math.random() < P.freeze ? 0 : P.wander; k.wx = Math.cos(a) * sp; k.wy = Math.sin(a) * sp; k.turn = t + rand(P.turn[0], P.turn[1]); }
      } else if (P.style === 'curve') { // hard: swerving arcs, now and then freezing still in the dark
        if (t > k.turn) { k.spin = rand(-0.004, 0.004); k.sp = Math.random() < P.freeze ? 0 : P.wander; k.turn = t + rand(P.turn[0], P.turn[1]); }
        k.ang = (k.ang || Math.random() * 6.28) + k.spin * dt; k.wx = Math.cos(k.ang) * k.sp; k.wy = Math.sin(k.ang) * k.sp;
      } else { // difficult: dart, stop, dart somewhere else
        if (t > k.turn) {
          k.dash = !k.dash; const a = Math.random() * 6.28, sp = k.dash ? P.wander * 1.8 : (Math.random() < P.freeze ? 0 : P.wander * 0.2);
          k.wx = Math.cos(a) * sp; k.wy = Math.sin(a) * sp; k.turn = t + (k.dash ? rand(250, 520) : rand(P.turn[0], P.turn[1]));
        }
      }
      tx = k.wx || 0; ty = k.wy || 0;
    }
    if (lit) k.hold += dt; else k.hold = Math.max(0, k.hold - dt * P.decay);
    const mul = (tired ? P.restMul : 1) * sc;
    // easy ones turn lazily (easy to follow); difficult ones change direction almost instantly
    const a = Math.min(1, dt / P.agility);
    k.vx += (tx * mul - k.vx) * a; k.vy += (ty * mul - k.vy) * a;
    if (Math.hypot(k.vx, k.vy) > 0.07 && t > (k.step || 0)) { // running leaves faint glowing footprints you can follow in the dark
      k.step = t + 140;
      const f = el('i', 'gk-step'); f.style.left = cx + 'px'; f.style.top = (cy + size * 0.35) + 'px'; eyes.appendChild(f);
      setTimeout(() => f.remove(), 900);
    }
    k.x += k.vx * dt; k.y += k.vy * dt;
    if (k.x < 4 || k.x > W() - size - 4) { k.vx *= -1; k.wx = -(k.wx || 0); k.x = Math.max(4, Math.min(W() - size - 4, k.x)); }
    if (k.y < 40 || k.y > H() - size - 6) { k.vy *= -1; k.wy = -(k.wy || 0); k.y = Math.max(40, Math.min(H() - size - 6, k.y)); }
    place(k);
    k.ring.style.setProperty('--p', Math.min(100, (k.hold / P.hold) * 100) + '%');
    if (k.hold >= P.hold) catchIt(k);
  }

  function frame(t) {
    const dt = Math.min(48, t - (last || t)); last = t;
    if (pt && prevPt) { const ix = (pt.x - prevPt.x) / Math.max(dt, 1), iy = (pt.y - prevPt.y) / Math.max(dt, 1); bv.x = bv.x * 0.8 + ix * 0.2; bv.y = bv.y * 0.8 + iy * 0.2; }
    else { bv.x *= 0.8; bv.y *= 0.8; }
    prevPt = pt ? { x: pt.x, y: pt.y } : null;
    if (playing) {
      tierMs += dt;
      if (ease < 2 && tierMs <= 14000 + 50 && tierMs - lastCatchMs >= 7000) {
        ease++; lastCatchMs = tierMs; toast('They are getting careless. A little easier now.');
      }
      const P = eased(ramp(T())), sc = scale();
      battery -= dt;
      for (const k of kins) if (!k.got && playing) updKin(k, t, dt, P, sc);
      if (playing && cell === BATTERIES && !boost && boosts < BOOST_AT.length && battery / P.battery <= BOOST_AT[boosts]) {
        const s = spot(40), b = el('i', 'gk-boost'); b.style.left = s.x + 'px'; b.style.top = s.y + 'px'; eyes.appendChild(b);
        boost = { el: b, x: s.x, y: s.y }; boosts++;
        toast('Last battery! A spare cell is glowing somewhere. Shine on it.');
      }
      if (boost && pt && Math.hypot(pt.x - boost.x, pt.y - boost.y) < R * 0.6) {
        battery = Math.min(P.battery, battery + P.battery * BOOST); boost.el.remove(); boost = null;
        sfx('charge', { vol: 0.16 }); toast('Battery boost +' + Math.round(BOOST * 100) + '%');
      }
      for (const b of bats) {
        if (pt && t > (b.cool || 0) && Math.hypot(pt.x - b.x, pt.y - b.y) < R * 0.5) {
          battery -= T().hit; toast('Just a bat. Lost battery.'); sfx('squeak', { vol: 0.16 }); sfx('flap', { vol: 0.2 });
          Object.assign(b, spot(30)); b.cool = t + 400; b.el.style.transform = `translate(${b.x}px,${b.y}px)`;
          b.el.classList.add('fly'); clearTimeout(b.t); b.t = setTimeout(() => b.el.classList.remove('fly'), 800);
        }
      }
      for (const r of rats) updRat(r, t, dt, sc);
      if (playing && battery <= 0) lose();
      hud();
    }
    requestAnimationFrame(frame);
  }

  // rats potter along the ground, stop to sniff, and bolt when lit (costing battery), running off one side and back in later
  function updRat(r, t, dt, sc) {
    if (pt && t > r.cool && Math.hypot(pt.x - r.x, pt.y - r.y) < R * 0.5) {
      battery -= T().hit; toast('Just a rat. Lost battery.'); sfx('squeak', { vol: 0.14 }); sfx('patter', { vol: 0.14 });
      r.vx = (r.x > pt.x ? 1 : -1) * 0.45; r.cool = t + 1200; r.turn = t + 1200;
    } else if (t > r.turn) {
      const go = Math.random() < 0.7; r.vx = go ? (Math.random() < 0.5 ? -1 : 1) * rand(0.04, 0.09) : 0; r.turn = t + rand(700, 2200);
    }
    r.x += r.vx * dt * sc;
    if (r.x < -40) { r.x = W() + 30; r.y = rand(H() * 0.6, H() - 18); } else if (r.x > W() + 40) { r.x = -30; r.y = rand(H() * 0.6, H() - 18); }
    r.el.classList.toggle('run', r.vx !== 0);
    r.el.style.transform = `translate(${r.x}px,${r.y}px) scaleX(${r.vx < 0 ? -1 : 1})`;
  }

  function catchIt(k) {
    sfx('squeak', { vol: 0.2 }); sfx('pop', { vol: 0.18 });
    k.got = true; caught.add(k.index); k.ring.remove(); k.el.classList.add('got');
    dark.after(k.el); // caught ones stay lit above the dark
    lastCatchMs = tierMs;
    hud(); report(); save();
    const left = kins.filter((x) => !x.got).length;
    if (!fun && tier === 1 && caught.size === 7 && !unlocked && left) { unlocked = true; openApplication(); return; }
    if (left) { toast(left + ' left. The rest are spooked: harder now.'); return; }
    playing = false; pt = null; showPt(null);
    setTimeout(tier < TIERS.length - 1 ? () => startTier(tier + 1) : win, 700);
  }

  // applying before Tier 3 is cleared (the Tier 2 unlock) is first come, first served, with a 70% chance to mint at GTD
  const FCFS = 'FCFS spot · 70% chance to mint at GTD';
  const report = () => { if (!fun && WL.progress) WL.progress('Tier ' + (tier + 1) + ' · ' + T().name + ' · ' + caught.size + ' of ' + COUNT + ' caught · ' + FCFS); };
  const pieceOf = (h) => {
    const still = G.generatePiece(h.index, seed, 'any', { animate: false });
    return { name: G.characterName(h.index, seed), id: seed + ':' + h.index, svg: h.p.svg, svgStatic: still.svg, traits: h.p.traits };
  };
  // Tier 2 with 7 caught: the application opens. Pick one of the caught ones, then keep hunting or go apply
  function openApplication() {
    playing = false; pt = null; showPt(null); exitFull(); hud(); sfx('charge', { vol: 0.16 });
    const b = end('<p class="big">Application unlocked!</p><p class="muted">7 caught in Tier 2. Applying from Tier 2 is first come, first served, with a 70% chance to mint at GTD. Tap the GRIMKIN that comes home with you, then apply now or keep hunting.</p><div class="gk-pick"></div>');
    const pick = b.querySelector('.gk-pick');
    crew.filter((h) => caught.has(h.index)).forEach((h) => {
      const btn = el('button'); btn.type = 'button'; btn.setAttribute('aria-label', G.characterName(h.index, seed));
      const img = el('img'); img.alt = ''; img.src = svgUrl(h.p.svg); btn.appendChild(img);
      btn.onclick = () => {
        picked = true; done(pieceOf(h), { keepPlaying: true }); report(); save();
        b.querySelector('.muted').textContent = G.characterName(h.index, seed) + ' is yours and your application is open below the game. Your form shows your tier and catches as you go.';
        pick.remove();
        const keep = el('button', 'btn primary', 'Keep hunting'); keep.type = 'button'; keep.onclick = () => go(b);
        const apply = el('button', 'btn', 'Go to my application'); apply.type = 'button';
        apply.onclick = () => { exitFull(); setTimeout(() => (document.getElementById('tasks') || document.getElementById('apply')).scrollIntoView({ behavior: 'instant', block: 'start' }), 50); };
        b.appendChild(keep); b.appendChild(apply);
      };
      pick.appendChild(btn);
    });
  }

  // card buttons fire as soon as the finger lifts: during the hunt touch-moves are blocked (no page scroll), and a tap that
  // wobbles a little would otherwise lose its click and need a second tap. The click that follows is swallowed so nothing runs twice
  let tapped = null;
  scene.addEventListener('pointerdown', (e) => { tapped = e.target.closest('.gk-end button'); });
  scene.addEventListener('pointerup', (e) => {
    const t = e.target.closest('.gk-end button');
    if (!t || t !== tapped || e.pointerType === 'mouse' || !t.onclick || t.disabled) return;
    tapped = null; t.dataset.tap = Date.now(); t.onclick(e);
  });
  scene.addEventListener('click', (e) => {
    const t = e.target.closest('.gk-end button');
    if (t && t.dataset.tap && Date.now() - t.dataset.tap < 800) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  function end(html) { scene.querySelectorAll('.gk-end').forEach((n) => n.remove()); const b = el('div', 'gk-end', html); scene.appendChild(b); return b; }
  const tierList = (i) => '<ul class="gk-tiers">' + TIERS.map((P, j) => '<li class="' + (j < i ? 'ok' : j === i ? 'on' : '') + '">Tier ' + (j + 1) + ' · ' + P.name + '</li>').join('') + '</ul>';

  function go(b) {
    if (BOT) { b.innerHTML = '<p class="big">No bots in the crypt</p><p class="muted">This browser is being driven by automation software. Open the page in a normal browser to hunt.</p>'; return; }
    b.remove(); enterFull(); playing = true; sfx('click', { vol: 0.25 }); }

  function pause() {
    // on a card between rounds (battery swap, tier cleared) Pause just steps out of full screen; the card's button brings you back
    if (!playing) { exitFull(); return; }
    playing = false; pt = null; showPt(null); exitFull(); hud();
    const b = end('<p class="big">Paused</p><p class="muted"></p><button class="btn primary" type="button">Resume the hunt</button>');
    b.querySelector('.muted').textContent = 'Tier ' + (tier + 1) + ' · ' + T().name + '. Caught ' + caught.size + ' of ' + COUNT + '.';
    b.querySelector('button').onclick = () => go(b);
  }

  function lose(restored) {
    if (!restored) {
      sfx('powerdown', { vol: 0.2 });
      if (!fun && tier === 1 && (caught.size === 5 || caught.size === 6)) t2fails++; // a dead battery while going for the 6th or 7th
      battery = 0; save(); // a dead battery (or game over) survives a reload
    }
    playing = false; pt = null; showPt(null); hud();
    if (cell >= BATTERIES) { // all three batteries gone: game over for this tier (earlier tiers stay caught)
      exitFull();
      const b = end('<p class="big">Game over</p><p class="muted"></p><button class="btn primary" type="button"></button>');
      b.querySelector('.muted').textContent = 'All ' + BATTERIES + ' batteries are dead. Caught ' + caught.size + ' of ' + COUNT + '. Tier ' + (tier + 1) + ' starts over' + (tier ? '; your earlier tiers stay cleared.' : '.');
      b.querySelector('button').textContent = 'Try Tier ' + (tier + 1) + ' again';
      b.querySelector('button').onclick = () => startTier(tier, true);
      return;
    }
    const b = end('<p class="big">Battery dead</p><p class="muted"></p><p class="big gk-wait"></p>');
    b.querySelector('.muted').textContent = 'Caught ' + caught.size + ' of ' + COUNT + ' in Tier ' + (tier + 1) + '. Swapping in battery ' + (cell + 1) + ' of ' + BATTERIES + '. Your catches stay caught.';
    const until = performance.now() + SWAP, wait = b.querySelector('.gk-wait');
    const tick = setInterval(() => {
      const s = Math.max(0, Math.ceil((until - performance.now()) / 1000));
      wait.textContent = s + 's';
      if (s > 0) return;
      clearInterval(tick);
      cell++; battery = T().battery; boost = null; boosts = 0; hud(); save();
      wait.remove(); b.querySelector('.muted').textContent = 'Battery ' + cell + ' of ' + BATTERIES + ' is in. ' + kins.filter((x) => !x.got).length + ' still out there in Tier ' + (tier + 1) + '.';
      const g = el('button', 'btn primary', 'Switch it on'); g.type = 'button'; b.appendChild(g);
      g.onclick = () => go(b);
    }, 200);
  }

  function win() {
    exitFull();
    if (fun) { // replay for fun: nothing to pick, the application is already in
      localStorage.removeItem(FUN_KEY);
      const b = end('<p class="big">All 3 tiers cleared!</p><p class="muted">Just for fun this time. Your application is unchanged.</p><button class="btn primary" type="button">Play again</button>');
      b.querySelector('button').onclick = () => startTier(0);
      return;
    }
    const left = Math.round((battery / T().battery) * 100);
    const b = end('<p class="big"></p><p class="muted">Tap the one that comes home with you. It opens your whitelist application.</p><div class="gk-pick"></div>');
    b.querySelector('.big').textContent = 'All 3 tiers cleared! Last 8 caught with ' + left + '% battery left';
    const pick = b.querySelector('.gk-pick');
    crew.forEach((h) => {
      const btn = el('button'); btn.type = 'button'; btn.setAttribute('aria-label', G.characterName(h.index, seed));
      const img = el('img'); img.alt = ''; img.src = svgUrl(h.p.svg); btn.appendChild(img);
      btn.onclick = () => { if (WL.progress) WL.progress('All 3 tiers cleared · 8 of 8 caught in Tier 3 · GTD'); done(pieceOf(h)); };
      pick.appendChild(btn);
    });
  }

  const BAT_SVG = '<svg viewBox="-27 -15 54 30"><path class="w wl" fill="#3b2a5c" d="M-5 -3 C-12 -10 -20 -10 -27 -4 C-23 -3 -21 0 -21 3 C-18 0 -15 0 -13 3 C-11 0 -8 0 -6 3 Z"/><path class="w wr" fill="#3b2a5c" d="M5 -3 C12 -10 20 -10 27 -4 C23 -3 21 0 21 3 C18 0 15 0 13 3 C11 0 8 0 6 3 Z"/><path class="bd" fill="#2c1f45" d="M-4 -6 L-5 -12 L-2 -8 L2 -8 L5 -12 L4 -6 C6 -2 5 4 0 7 C-5 4 -6 -2 -4 -6 Z"/><circle class="e" cx="-2.1" cy="-4" r="1.9"/><circle class="e" cx="2.1" cy="-4" r="1.9"/><circle class="g" cx="-1.6" cy="-4.6" r=".55"/><circle class="g" cx="2.6" cy="-4.6" r=".55"/></svg>';
  const RAT_SVG = '<svg viewBox="-23 -10 46 20"><path class="bd" fill="#2c2433" d="M-14 4 C-14 -3 -6 -6 2 -5 C8 -5 12 -3 15 0 C17 1 17 3 15 4 Z"/><path class="bd" fill="#2c2433" d="M9 -6 a3 3 0 1 1 1 4 Z"/><path class="bd" fill="none" stroke="#2c2433" stroke-width="1.4" d="M-14 3 C-19 2 -21 6 -23 3"/><circle class="e" cx="12.2" cy="-1.2" r="1.7"/><circle class="g" cx="12.7" cy="-1.7" r=".5"/></svg>';

  // one tier: its share of the 8 GRIMKIN, a fresh set of batteries, bats and rats
  function startTier(i, retry, saved) {
    tier = i; playing = false; pt = null; showPt(null);
    scene.querySelectorAll('.gk-end, .gk-kin').forEach((n) => n.remove()); eyes.innerHTML = '';
    const P = T(), mine = crew; // every tier is a hunt for all 8
    caught = new Set(); tierMs = 0; lastCatchMs = 0; ease = 0;
    battery = P.battery; cell = 1; boost = null; boosts = 0; kins = []; bats = []; rats = [];
    for (const h of mine) {
      const k = el('div', 'gk-kin'); const img = el('img'); img.alt = ''; img.src = svgUrl(h.p.svg); k.appendChild(img);
      const ring = el('span', 'ring'); k.appendChild(ring); layer.appendChild(k);
      const s = spot(60);
      const kin = { el: k, ring, index: h.index, got: false, hold: 0, x: s.x, y: s.y, vx: 0, vy: 0, turn: 0, run: 0, rest: 0, size: k.offsetWidth || 74 };
      place(kin); kins.push(kin);
    }
    for (let j = 0; j < BATS; j++) {
      const s = spot(30), b = el('span', 'gk-flier', BAT_SVG);
      b.querySelectorAll('.w').forEach((w) => { w.style.animationDelay = -(Math.random() * 0.2) + 's'; });
      eyes.appendChild(b); b.style.transform = `translate(${s.x}px,${s.y}px)`; bats.push({ el: b, x: s.x, y: s.y });
    }
    for (let j = 0; j < P.rats; j++) {
      const r = el('span', 'gk-rat', RAT_SVG); eyes.appendChild(r);
      rats.push({ el: r, x: rand(20, W() - 20), y: rand(H() * 0.6, H() - 18), vx: 0, turn: 0, cool: 0 });
    }
    if (saved) { // put back what was already caught, and the battery as it was
      for (const k of kins) if (saved.caught.includes(k.index)) { k.got = true; caught.add(k.index); k.ring.remove(); k.el.classList.add('got'); dark.after(k.el); }
      cell = Math.min(BATTERIES, saved.cell || 1); ease = saved.ease || 0;
      if (saved.battery > 0) battery = Math.min(P.battery, saved.battery);
      else if (cell < BATTERIES) { cell++; battery = P.battery; } // died mid-swap: the next battery is in
      else battery = 0; // game over: shown again below
    }
    hud(); if (unlocked) report(); save();
    let html;
    if (saved) {
      html = '<p class="big">Welcome back</p>' + tierList(i) + '<p class="muted">Tier ' + (i + 1) + ' · ' + P.name + '. Caught ' + caught.size + ' of ' + COUNT
        + ', battery ' + cell + ' of ' + BATTERIES + '. Pick up where you left off.</p><button class="btn primary" type="button">Carry on hunting</button>';
    } else if (i === 0 && !retry) {
      html = '<p class="big">Hunt after dark</p>' + tierList(0)
        + '<p class="muted">Catch all 8. Bats and rats cost battery. ' + (coarse ? 'Drag the trackpad to aim.' : 'Move your mouse to aim.') + '</p>'
        + '<button class="btn primary" type="button">Switch on the flashlight</button>';
    } else {
      html = '<p class="big">' + (retry ? 'Tier ' + (i + 1) + ' again' : 'Tier ' + i + ' cleared!') + '</p>' + tierList(i)
        + '<p class="muted"><b>Tier ' + (i + 1) + ' · ' + P.name + ':</b> all 8 are back out. ' + P.blurb + '</p>'
        + '<p class="muted">Fresh batteries.' + (i ? ' Tiers cleared: ' + i + ' of ' + TIERS.length + '.' : '') + '</p><button class="btn primary" type="button">Start Tier ' + (i + 1) + '</button>';
    }
    const b = end(html);
    b.querySelector('button').onclick = () => go(b);
    if (i > 0 && !retry) sfx('charge', { vol: 0.14 });
  }

  // a whole hunt: picks the 8 GRIMKIN once (each a different character, no repeats) and starts at Tier 1
  // ---- the run is saved in the browser (and to the Discord account once logged in), so a reload carries on where it was
  const FUN_KEY = 'wl-grimkin-fun';
  function save() {
    if (!crew.length) return;
    if (fun) {
      try { localStorage.setItem(FUN_KEY, JSON.stringify({ seed, crew: crew.map((h) => h.index), tier, caught: [...caught], cell, battery: Math.max(0, Math.round(battery)), ease, t2fails, unlocked: true, at: Date.now() })); } catch (e) { /* storage full */ }
      return;
    }
    if (!WL.saveGame) return;
    WL.saveGame({ seed, crew: crew.map((h) => h.index), tier, caught: [...caught], cell, battery: Math.max(0, Math.round(battery)), unlocked: picked, ease, t2fails });
  }
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  function resume(g) {
    seed = g.seed; unlocked = picked = !!g.unlocked; t2fails = g.t2fails || 0;
    crew = g.crew.map((index) => ({ index, p: G.generatePiece(index, seed, 'any', { animate: true }) }));
    startTier(g.tier, false, g);
  }

  function startHunt() {
    exitFull();
    caught = new Set(); crew = [];
    const used = new Set(), ids = new Set();
    while (crew.length < COUNT) {
      const index = richest(next, seed, used); next += 24;
      if (ids.has(index)) continue;
      ids.add(index); crew.push({ index, p: G.generatePiece(index, seed, 'any', { animate: true }) });
    }
    startTier(0);
  }

  // test hooks (only with ?gktest in the address): jump to a tier and read the game state
  if (DEV && /[?&]gktest\b/.test(location.search)) {
    window.__gk = {
      tier: (i) => startTier(i),
      drain: () => { battery = 1; },
      state: () => ({ tier, playing, caught: caught.size, crew: crew.map((h) => h.index), battery, cell, left: kins.filter((k) => !k.got).length,
        kins: kins.filter((k) => !k.got).map((k) => ({ x: k.x + k.size / 2, y: k.y + k.size / 2, hold: k.hold })) }),
      T: TIERS,
    };
  }

  WL.onReplay = startHunt;
  WL.playForFun = () => { fun = true; startHunt(); };
  if (WL.addReplay) WL.addReplay(); // the sealed card may already be up (restored after a reload)
  requestAnimationFrame(() => {
    let g = WL.savedGame && WL.savedGame();
    let ok = false;
    if (WL.locked) { // passed already: carry on a for-fun run if one was going
      g = null;
      try { g = JSON.parse(localStorage.getItem(FUN_KEY) || 'null'); } catch (e) { /* broken save */ }
      if (g && g.tier === 0 && Date.now() - (g.at || 0) > 3 * 3600 * 1000) { g = null; localStorage.removeItem(FUN_KEY); } // stale for-fun run: stay sealed
      if (g && WL.unseal) { WL.unseal(); fun = true; } else g = null;
    }
    // a Tier 1 run left alone for 3 hours starts afresh (later tiers are kept)
    if (g && g.tier === 0 && Date.now() - (g.at || 0) > 3 * 3600 * 1000) g = null;
    if (g && !WL.locked && Array.isArray(g.crew) && g.crew.length === COUNT && TIERS[g.tier]) {
      try {
        const all = (g.caught || []).length >= COUNT;
        if (all && g.tier < TIERS.length - 1) resume(Object.assign({}, g, { tier: g.tier + 1, caught: [], cell: 1, battery: 0, ease: 0 })); // reloaded right after clearing a tier
        else resume(g);
        if (battery <= 0) lose(true); // reloaded on the game-over card: it stays a game over
        else if (all && g.tier === TIERS.length - 1) win(); // cleared it all but hadn't picked yet
        else if (!fun && tier === 1 && caught.size >= 7 && !picked) { unlocked = true; openApplication(); } // reloaded on the unlock card
        ok = true;
      } catch (e) { /* old or broken save */ }
    }
    if (!ok && fun) localStorage.removeItem(FUN_KEY); // broken fun save: start a fresh for-fun run
    if (!ok) startHunt();
    requestAnimationFrame(frame);
  });
})();
