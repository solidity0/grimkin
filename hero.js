/* GRIMKIN hero: the crew hanging out on the curb under a streetlight, fog drifting through. */
(function () {
  const G = window.ChibiGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  art.innerHTML = '<div class="lamp"></div><div class="crew"></div><div class="curb"></div><div class="fog"></div>';
  const crew = art.querySelector('.crew');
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
  WL.gen = G;
  WL.pool = (n) => Array.from({ length: n }, () => { const idx = 1 + (WL.rnd() % 4000), p = G.generatePiece(idx, seed, 'any', { animate: true }), still = G.generatePiece(idx, seed, 'any', {});
    let nm = ''; try { nm = G.characterName(idx, seed); } catch (e) { /* no names */ }
    return { name: nm || 'GRIMKIN #' + idx, sub: 'GRIMKIN #' + idx, id: seed + ':' + idx, svg: p.svg, svgStatic: still.svg, traits: p.traits, rarity: p.rarity }; });
  const used = new Set();
  const n = innerWidth < 560 ? 3 : 4, items = [];
  for (let i = 0; i < n; i++) {
    const p = G.generatePiece(richest(3 + i * 24, seed, used), seed, 'any', { animate: true });
    let nm = ''; try { nm = G.characterName(p.index, seed); } catch (e) { /* no names */ }
    items.push({ name: nm || 'GRIMKIN #' + p.index, sub: nm ? 'GRIMKIN #' + p.index : '', svg: p.svg, traits: p.traits, rarity: p.rarity });
    const d = WL.el('div'); const img = WL.el('img'); img.alt = ''; img.src = WL.svgUrl(p.svg); d.appendChild(img); crew.appendChild(d);
    WL.tappable(d, () => [items, i]);
  }
})();
