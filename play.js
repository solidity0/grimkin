/* GRIMKIN: hunt after dark. Seven GRIMKIN creep around the block and sense your light coming. Your flashlight is small and its battery
   is draining. Hold the light on one to catch it, but they dodge out of the beam, so you have to follow.
   Glowing eyes in the dark are sometimes just bats: lighting one up costs battery and sends it flapping off.
   Catch all seven before the battery dies. Every catch spooks the rest: they get faster, sense you sooner and take longer to pin down. */
(function () {
  const G = window.ChibiGen, { stage, el, svgUrl, done, rnd, toast } = WL;
  const seed = rnd() % 1000000;
  const COUNT = 7, R = 66, BATTERY = 70000, BATS = 14;
  // 3 batteries per hunt: when one dies you wait 10 s for the next and keep your catches; the third dead battery starts the hunt over
  const BATTERIES = 3, SWAP = 10000;
  // difficulty climbs with every catch (0 at the start, 1 on the last one)
  const lvl = () => found / (COUNT - 1), HOLD = () => 900 + 800 * lvl(), SPD = () => 1.05 + 1.1 * lvl(), SENSE = () => R * (2 + 1 * lvl());
  const sfx = (n, o) => { if (window.WLMusic) WLMusic.sfx(n, o); };
  let onPlay = () => {}; // phones: brings the game and trackpad into view together
  let next = 1 + (rnd() % 5000), kins = [], rats = [], found = 0, pt = null, playing = false, battery = BATTERY, last = 0, cell = 1, boost = null, boosts = 0;
  // on the last battery, spare cells turn up in the dark: one at 50% charge and one at 20%. Shine on one to grab +25%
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
    /* bats: a proper bat silhouette (pointed ears, scalloped wings) with glowing red eyes. They flap and fly about the block */
    .gk-flier{position:absolute;left:0;top:0;width:54px;height:30px;margin:-15px 0 0 -27px;pointer-events:none;will-change:transform}
    .gk-flier svg{width:100%;height:100%;overflow:visible}
    .gk-flier .w,.gk-flier .bd{opacity:.32}
    .gk-flier svg{animation:bathover 2.6s ease-in-out infinite}
    @keyframes bathover{50%{transform:translate(3px,-5px)}}
    .gk-flier .w{transform-box:fill-box;animation:batflap .2s ease-in-out infinite alternate}
    .gk-flier .wl{transform-origin:100% 30%}.gk-flier .wr{transform-origin:0 30%}
    .gk-flier.fly .w{animation-duration:.07s}
    .gk-flier .e{fill:#ff1f1f}.gk-flier .g{fill:#fff}
    @keyframes batflap{from{transform:scaleY(1)}to{transform:scaleY(-.45)}}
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
    .gk-hud{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;font:700 13px/1 ui-monospace,Menlo,monospace;color:#cfc8bd;pointer-events:none;z-index:4}
    .gk-bat{width:90px;height:12px;border:2px solid #cfc8bd;border-radius:3px;padding:1px;position:relative}
    .gk-bat::after{content:'';position:absolute;right:-6px;top:2px;width:3px;height:4px;background:#cfc8bd}
    .gk-bat b{display:block;height:100%;background:var(--accent);transition:width .2s}
    .gk-bat.low b{background:#ff3b3b}
    .gk-end{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;background:#000d;cursor:auto;text-align:center}
    .gk-pick{display:grid;grid-template-columns:repeat(4,minmax(0,120px));gap:10px}
    .gk-pick button{aspect-ratio:1;padding:0;border-radius:14px;overflow:hidden;border:2px solid #ffffff22;background:#000;cursor:pointer}
    .gk-pick button:hover{border-color:var(--accent)}.gk-pick img{width:100%;height:100%;display:block}
    @media(max-width:520px){.gk-pick{grid-template-columns:repeat(2,minmax(0,120px))}}`));

  stage.style.height = 'min(62vh,540px)';
  const scene = el('div', 'gk');
  scene.innerHTML = '<div class="gk-city"></div><div class="gk-layer"></div><div class="gk-dark"></div><div class="gk-glow"></div><div class="gk-eyes"></div><div class="gk-off"></div>' +
    '<div class="gk-hud"><span class="gk-count"></span><span class="gk-cells"></span><span class="gk-bat"><b></b></span></div>';
  stage.appendChild(scene);
  const layer = scene.querySelector('.gk-layer'), dark = scene.querySelector('.gk-dark'), eyes = scene.querySelector('.gk-eyes'),
    off = scene.querySelector('.gk-off'), count = scene.querySelector('.gk-count'), cells = scene.querySelector('.gk-cells'), bat = scene.querySelector('.gk-bat'), batFill = bat.querySelector('b');

  function light(e) {
    const r = scene.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    scene.style.setProperty('--x', x + 'px'); scene.style.setProperty('--y', y + 'px');
    return { x, y };
  }
  // on phones with the trackpad showing, touching the game itself just scrolls the page (the trackpad steers the light),
  // so the site never gets stuck behind the game
  const padSteers = (e) => e.pointerType !== 'mouse' && stage.classList.contains('gk-padded');
  scene.addEventListener('pointerdown', (e) => { if (!padSteers(e)) pt = light(e); });
  scene.addEventListener('pointermove', (e) => { if (!padSteers(e)) pt = light(e); });
  scene.addEventListener('pointerleave', () => { pt = null; scene.style.setProperty('--x', '-200px'); });
  ['pointerup', 'pointercancel'].forEach((ev) => scene.addEventListener(ev, (e) => { if (e.pointerType !== 'mouse' && !padSteers(e)) { pt = null; scene.style.setProperty('--x', '-200px'); } }));

  const W = () => scene.clientWidth, H = () => scene.clientHeight;

  // ---- phones: a trackpad under the game. Drag on it to steer the flashlight, so your finger never covers the beam.
  // It moves the light relative to where it is (like a laptop trackpad), and the light stays where you leave it.
  if (matchMedia('(pointer:coarse)').matches) {
    document.head.appendChild(el('style', null, `
      .gk-pad-wrap{margin-top:10px}
      .gk-pad{position:relative;height:118px;border-radius:22px;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden;
        background:radial-gradient(circle at 50% 50%,#1d1630,#0d0a16 75%);border:2px solid #c04bff55;box-shadow:inset 0 0 30px #000,0 0 18px #c04bff22}
      .gk-pad::before{content:'';position:absolute;inset:12px;border-radius:14px;background-image:radial-gradient(#ffffff14 1px,transparent 1.5px);background-size:16px 16px}
      .gk-pad.on{border-color:#9dff3a99;box-shadow:inset 0 0 30px #000,0 0 22px #9dff3a44}
      .gk-pad span{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font:600 14px/1.3 Fredoka,system-ui,sans-serif;color:#bdb3d1;pointer-events:none;transition:opacity .2s}
      .gk-pad.on span{opacity:0}
      .gk-pad i{position:absolute;left:0;top:0;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;pointer-events:none;opacity:0;
        background:radial-gradient(circle,#fffbe0cc,#fff6b044 45%,transparent 70%);transition:opacity .15s}
      .gk-pad.on i{opacity:1}
      .gk-pad-mode{display:flex;justify-content:flex-end;margin-top:6px}
      .gk-pad-mode button{background:none;border:0;color:#bdb3d1;font:600 13px Fredoka,sans-serif;text-decoration:underline;cursor:pointer;padding:4px}
      #stage.gk-padded{height:clamp(250px,calc(100svh - 250px),500px);min-height:0}
      #stage.gk-padded .gk{touch-action:pan-y}`));
    const wrap = el('div', 'gk-pad-wrap', '<div class="gk-pad" role="application" aria-label="Trackpad: drag to move the flashlight"><span>Trackpad · drag here to move the flashlight<br><small>Swipe the game to scroll the page</small></span><i></i></div>'
      + '<div class="gk-pad-mode"><button type="button">Hide trackpad</button></div>');
    stage.after(wrap); stage.classList.add('gk-padded');
    // on start, scroll so the game sits just under the top bar with the trackpad right below it
    onPlay = () => {
      const bar = document.querySelector('.top'), top = stage.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 8;
      window.scrollTo({ top, behavior: 'instant' });
    };
    // once the hunt is over (picking a GRIMKIN, or the sealed crypt) the trackpad isn't needed, so it goes away
    const padNeeded = () => { wrap.hidden = !!stage.querySelector('.stage-done, .gk-pick'); };
    new MutationObserver(padNeeded).observe(stage, { childList: true, subtree: true }); padNeeded();
    const pad = wrap.querySelector('.gk-pad'), dot = pad.querySelector('i'), toggle = wrap.querySelector('button');
    const SPEED = 1.7;
    let last0 = null;
    const clampPt = (x, y) => ({ x: Math.max(0, Math.min(W(), x)), y: Math.max(0, Math.min(H(), y)) });
    const show = (q) => { scene.style.setProperty('--x', q.x + 'px'); scene.style.setProperty('--y', q.y + 'px'); };
    pad.addEventListener('pointerdown', (e) => {
      if (WL.locked) return;
      e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (err) { /* keep going without capture */ }
      last0 = { x: e.clientX, y: e.clientY }; pad.classList.add('on');
      if (!pt) { pt = { x: W() / 2, y: H() / 2 }; show(pt); }
      const r = pad.getBoundingClientRect(); dot.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px)`;
    });
    pad.addEventListener('pointermove', (e) => {
      if (!last0) return;
      e.preventDefault();
      const dx = e.clientX - last0.x, dy = e.clientY - last0.y; last0 = { x: e.clientX, y: e.clientY };
      pt = clampPt((pt ? pt.x : W() / 2) + dx * SPEED, (pt ? pt.y : H() / 2) + dy * SPEED); show(pt);
      const r = pad.getBoundingClientRect(); dot.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px)`;
    });
    ['pointerup', 'pointercancel'].forEach((ev) => pad.addEventListener(ev, () => { last0 = null; pad.classList.remove('on'); }));
    toggle.onclick = () => {
      const hide = !pad.hidden; pad.hidden = hide; stage.classList.toggle('gk-padded', !hide);
      toggle.textContent = hide ? 'Show trackpad' : 'Hide trackpad';
    };
  }
  const spot = (m) => ({ x: m + Math.random() * (W() - 2 * m), y: 50 + m * 0.5 + Math.random() * (H() - 90 - m * 1.5) });

  function hud() {
    count.textContent = 'Caught ' + found + ' / ' + COUNT;
    cells.textContent = 'Battery ' + cell + ' / ' + BATTERIES;
    const pct = Math.max(0, battery / BATTERY);
    batFill.style.width = pct * 100 + '%'; bat.classList.toggle('low', pct < 0.25); off.classList.toggle('low', pct < 0.2 && pct >= 0.08); off.classList.toggle('crit', pct > 0 && pct < 0.08);
  }

  function frame(t) {
    const dt = Math.min(48, t - (last || t)); last = t;
    if (playing) {
      battery -= dt; hud();
      if (battery <= 0) lose();
    }
    if (playing) { // lose() ends play but the frame loop keeps running, so New batteries starts a live round
      const hold = HOLD(), spd = SPD(), sense = SENSE();
      for (const k of kins) {
        if (k.got) continue;
        const size = k.el.offsetWidth, cx = k.x + size / 2, cy = k.y + size / 2;
        const lit = pt && Math.hypot(pt.x - cx, pt.y - cy) < R * 0.75;
        if (lit) {
          // caught in the beam: it scrambles away from the light
          const ax = cx - pt.x, ay = cy - pt.y, d = Math.hypot(ax, ay) || 1;
          // it bolts away from the beam and jinks sideways, so you have to keep chasing
          if (!k.jink || t > k.jink) { k.side = Math.random() < 0.5 ? -1 : 1; k.jink = t + 300 + Math.random() * 400; }
          k.vx = ((ax / d) * 0.15 - (ay / d) * 0.08 * k.side) * spd; k.vy = ((ay / d) * 0.15 + (ax / d) * 0.08 * k.side) * spd;
          k.hold += dt;
          if (!k.ran || t > k.ran) { sfx('patter', { vol: 0.2 }); k.ran = t + 520 + Math.random() * 200; } // little feet running from the beam
          if (k.hold >= hold) { catchIt(k); continue; }
        } else if (pt && Math.hypot(pt.x - cx, pt.y - cy) < sense) {
          if (!k.ran || t > k.ran) { sfx('patter', { vol: 0.08 }); k.ran = t + 900 + Math.random() * 500; } // tiptoeing away before you spot it
          // it senses the light coming: sneaks away from it, faster the closer the beam gets, before it's even spotted
          k.hold = Math.max(0, k.hold - dt * 0.3);
          const ax = cx - pt.x, ay = cy - pt.y, d = Math.hypot(ax, ay) || 1, near = 1 - d / sense;
          if (!k.jink || t > k.jink) { k.side = Math.random() < 0.5 ? -1 : 1; k.jink = t + 400 + Math.random() * 500; }
          const sp = (0.035 + 0.08 * near) * spd;
          k.vx = (ax / d) * sp - (ay / d) * sp * 0.5 * k.side; k.vy = (ay / d) * sp + (ax / d) * sp * 0.5 * k.side;
          k.turn = t + 600; // after the scare it keeps creeping off before wandering again
        } else {
          k.hold = Math.max(0, k.hold - dt * 0.3);
          // left alone it creeps about, sometimes freezing in the dark
          if (t > k.turn) { const a = Math.random() * 6.28, sp = Math.random() < 0.3 ? 0 : 0.06 * spd; k.vx = Math.cos(a) * sp; k.vy = Math.sin(a) * sp; k.turn = t + 1200 + Math.random() * 2000; }
        }
        const fast = Math.hypot(k.vx, k.vy) > 0.07;
        if (fast && t > (k.step || 0)) { // running leaves faint glowing footprints you can follow in the dark
          k.step = t + 140;
          const f = el('i', 'gk-step'); f.style.left = cx + 'px'; f.style.top = (cy + size * 0.35) + 'px'; eyes.appendChild(f);
          setTimeout(() => f.remove(), 900);
        }
        k.x += k.vx * dt; k.y += k.vy * dt;
        if (k.x < 4 || k.x > W() - size - 4) { k.vx *= -1; k.x = Math.max(4, Math.min(W() - size - 4, k.x)); }
        if (k.y < 40 || k.y > H() - size - 6) { k.vy *= -1; k.y = Math.max(40, Math.min(H() - size - 6, k.y)); }
        k.el.style.transform = `translate(${k.x}px,${k.y}px)`;
        k.ring.style.setProperty('--p', Math.min(100, (k.hold / hold) * 100) + '%');
      }
      if (cell === BATTERIES && !boost && boosts < BOOST_AT.length && battery / BATTERY <= BOOST_AT[boosts]) {
        const s = spot(40), b = el('i', 'gk-boost'); b.style.left = s.x + 'px'; b.style.top = s.y + 'px'; eyes.appendChild(b);
        boost = { el: b, x: s.x, y: s.y }; boosts++;
        toast('Last battery! A spare cell is glowing somewhere. Shine on it.');
      }
      if (boost && pt && Math.hypot(pt.x - boost.x, pt.y - boost.y) < R * 0.6) {
        battery = Math.min(BATTERY, battery + BATTERY * BOOST); boost.el.remove(); boost = null; hud();
        sfx('charge', { vol: 0.16 });
        toast('Battery boost +' + Math.round(BOOST * 100) + '%');
      }
      for (const r of rats) {
        if (pt && Math.hypot(pt.x - r.x, pt.y - r.y) < R * 0.5) {
          battery -= 2500; toast('Just a bat. Lost battery.'); sfx('squeak', { vol: 0.16 }); sfx('flap', { vol: 0.2 });
          Object.assign(r, spot(30)); r.el.style.transform = `translate(${r.x}px,${r.y}px)`;
          r.el.classList.add('fly'); clearTimeout(r.t); r.t = setTimeout(() => r.el.classList.remove('fly'), 800);
        }
      }
    }
    requestAnimationFrame(frame);
  }

  function catchIt(k) {
    sfx('squeak', { vol: 0.2 }); sfx('pop', { vol: 0.18 });
    k.got = true; found++; k.ring.remove(); k.el.classList.add('got');
    dark.after(k.el); // caught ones stay lit above the dark
    hud();
    if (found < COUNT && found % 2 === 0) toast('The rest are spooked. They move faster now.');
    if (found === COUNT) { playing = false; setTimeout(win, 600); }
  }

  function end(html) { scene.querySelectorAll('.gk-end').forEach((n) => n.remove()); const b = el('div', 'gk-end', html); scene.appendChild(b); return b; }

  function lose() {
    sfx('powerdown', { vol: 0.2 });
    playing = false; pt = null; scene.style.setProperty('--x', '-200px');
    const last = cell >= BATTERIES;
    const b = end('<p class="big">Battery dead</p><p class="muted"></p><p class="big gk-wait"></p>');
    b.querySelector('.muted').textContent = last
      ? 'That was your last battery. Caught ' + found + ' of ' + COUNT + '. The hunt starts over.'
      : 'Caught ' + found + ' of ' + COUNT + ' so far. Swapping in battery ' + (cell + 1) + ' of ' + BATTERIES + '. Your catches stay caught.';
    const until = performance.now() + SWAP, wait = b.querySelector('.gk-wait');
    const tick = setInterval(() => {
      const s = Math.max(0, Math.ceil((until - performance.now()) / 1000));
      wait.textContent = s + 's';
      if (s > 0) return;
      clearInterval(tick);
      if (last) { start(); return; }
      cell++; battery = BATTERY; hud();
      wait.remove(); b.querySelector('.muted').textContent = 'Battery ' + cell + ' of ' + BATTERIES + ' is in. ' + (COUNT - found) + ' still out there.';
      const go = el('button', 'btn primary', 'Switch it on'); go.type = 'button'; b.appendChild(go);
      go.onclick = () => { b.remove(); playing = true; sfx('click', { vol: 0.25 }); onPlay(); };
    }, 200);
  }

  function win() {
    const left = Math.round((battery / BATTERY) * 100);
    const b = end('<p class="big"></p><p class="muted">Tap the one that comes home with you. It opens your whitelist application.</p><div class="gk-pick"></div>');
    b.querySelector('.big').textContent = 'All ' + COUNT + ' caught with ' + left + '% battery left';
    const wrap = b.querySelector('.gk-pick');
    kins.forEach((h) => {
      const btn = el('button'); btn.type = 'button'; const img = el('img'); img.alt = ''; img.src = svgUrl(h.p.svg); btn.appendChild(img);
      btn.onclick = () => {
        const still = G.generatePiece(h.index, seed, 'any', { animate: false });
        done({ name: G.characterName(h.index, seed), id: seed + ':' + h.index, svg: h.p.svg, svgStatic: still.svg, traits: h.p.traits });
      };
      wrap.appendChild(btn);
    });
  }

  function start() {
    scene.querySelectorAll('.gk-end, .gk-kin').forEach((n) => n.remove());
    eyes.innerHTML = ''; kins = []; rats = []; found = 0; battery = BATTERY; pt = null; cell = 1; boost = null; boosts = 0;
    const used = new Set();
    for (let i = 0; i < COUNT; i++) {
      const index = richest(next, seed, used), p = G.generatePiece(index, seed, 'any', { animate: true }); next += 24;
      const k = el('div', 'gk-kin'); const img = el('img'); img.alt = ''; img.src = svgUrl(p.svg); k.appendChild(img);
      const ring = el('span', 'ring'); k.appendChild(ring);
      layer.appendChild(k);
      const s = spot(60);
      kins.push({ el: k, ring, index, p, got: false, hold: 0, x: s.x, y: s.y, vx: 0, vy: 0, turn: 0 });
    }
    for (let i = 0; i < BATS; i++) {
      const s = spot(30), r = el('span', 'gk-flier', '<svg viewBox="-27 -15 54 30"><path class="w wl" fill="#3b2a5c" d="M-5 -3 C-12 -10 -20 -10 -27 -4 C-23 -3 -21 0 -21 3 C-18 0 -15 0 -13 3 C-11 0 -8 0 -6 3 Z"/><path class="w wr" fill="#3b2a5c" d="M5 -3 C12 -10 20 -10 27 -4 C23 -3 21 0 21 3 C18 0 15 0 13 3 C11 0 8 0 6 3 Z"/><path class="bd" fill="#2c1f45" d="M-4 -6 L-5 -12 L-2 -8 L2 -8 L5 -12 L4 -6 C6 -2 5 4 0 7 C-5 4 -6 -2 -4 -6 Z"/><circle class="e" cx="-2.1" cy="-4" r="1.9"/><circle class="e" cx="2.1" cy="-4" r="1.9"/><circle class="g" cx="-1.6" cy="-4.6" r=".55"/><circle class="g" cx="2.6" cy="-4.6" r=".55"/></svg>');
      r.querySelectorAll('.w').forEach((w) => { w.style.animationDelay = -(Math.random() * 0.2) + 's'; });
      eyes.appendChild(r); r.style.transform = `translate(${s.x}px,${s.y}px)`;
      rats.push({ el: r, x: s.x, y: s.y });
    }
    hud();
    const b = end('<p class="big">Hunt after dark</p><p class="muted">Catch all ' + COUNT + '. Hold your light on each GRIMKIN until its ring fills. They run from the beam, and every catch makes the rest faster and jumpier.<br>Red eyes with wings are bats and cost battery. You have ' + BATTERIES + ' batteries; each swap takes 10 seconds.</p><button class="btn primary" type="button">Switch on the flashlight</button>');
    b.querySelector('button').onclick = () => { b.remove(); playing = true; sfx('click', { vol: 0.25 }); onPlay(); };
  }
  WL.onReplay = start;
  requestAnimationFrame(() => { start(); requestAnimationFrame(frame); });
})();
