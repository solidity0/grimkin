/* GRIMKIN hero: the crew hanging out on the curb under a streetlight, fog drifting through. */
(function () {
  const G = window.ChibiGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  art.innerHTML = '<div class="lamp"></div><div class="crew"></div><div class="curb"></div><div class="fog"></div>';
  const crew = art.querySelector('.crew');
  const n = innerWidth < 560 ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const p = G.generatePiece(3 + i * 11, seed, 'any', { animate: true });
    const d = WL.el('div'); const img = WL.el('img'); img.alt = ''; img.src = WL.svgUrl(p.svg); d.appendChild(img); crew.appendChild(d);
  }
})();
