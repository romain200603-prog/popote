// Ranger des cartes en les tirant : par leur poignée au doigt, par toute leur tête à la souris, avec les flèches au clavier.

/** liste : l'élément qui contient les cartes [data-id].
 *  tete : la partie d'une carte qu'on peut tirer à la souris. fige : les cartes qui gardent leur place.
 *  pendant(ids) : l'ordre du moment, tant que la carte est tenue.
 *  fini(ids, id, clavier) : le nouvel ordre et la carte déplacée, une fois posée. Renvoie de quoi tout débrancher. */
export function ranger(liste, { tete = '.poignee', fige = () => false, pendant = () => {}, fini }) {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let prise = null;

  const cartes = () => [...liste.querySelectorAll(':scope > [data-id]')];
  const decaler = (el, y) => { el.style.translate = y ? `0 ${y}px` : ''; };

  /** L'ordre quand une carte passe à la place d'une autre. Les cartes figées ne bougent pas. */
  function deplacer(ordre, id, vers) {
    const libres = ordre.filter(x => !fige(x) && x !== id);
    libres.splice(ordre.slice(0, vers).filter(x => !fige(x)).length, 0, id);
    return ordre.map(x => (fige(x) ? x : libres.shift()));
  }

  /** Le haut de chaque carte pour un ordre donné. */
  function places(ordre) {
    let y = prise.haut;
    return new Map(ordre.map(id => { const ici = y; y += prise.tailles.get(id) + prise.ecart; return [id, ici]; }));
  }

  function prendre(e, carte) {
    const C = cartes();
    const R = C.map(c => c.getBoundingClientRect());
    prise = {
      carte, id: carte.dataset.id, pointeur: e.pointerId, depart: e.clientY + scrollY, ici: e.clientY,
      ordre: C.map(c => c.dataset.id), cartes: new Map(C.map(c => [c.dataset.id, c])),
      tailles: new Map(C.map((c, k) => [c.dataset.id, R[k].height])),
      haut: R[0].top + scrollY, ecart: R.length > 1 ? R[1].top - R[0].bottom : 0,
    };
    prise.origine = places(prise.ordre);
    carte.classList.add('prise');
    if (!calme) for (const c of C) if (c !== carte) c.style.transition = 'translate .22s cubic-bezier(.2, .8, .2, 1)';
    try { carte.setPointerCapture(e.pointerId); } catch { /* pointeur déjà levé */ }
    navigator.vibrate?.(8);
    prise.boucle = requestAnimationFrame(defiler);
  }

  function suivre() {
    const { carte, id, origine, tailles } = prise;
    const dy = prise.ici + scrollY - prise.depart;
    decaler(carte, dy);
    const milieu = origine.get(id) + dy + tailles.get(id) / 2;
    const avant = prise.ordre;
    // Une carte change de place quand le milieu de la carte tenue passe le sien.
    for (;;) {
      const P = places(prise.ordre);
      const k = prise.ordre.indexOf(id);
      const centre = x => P.get(x) + tailles.get(x) / 2;
      const libre = pas => { let i = k + pas; while (prise.ordre[i] && fige(prise.ordre[i])) i += pas; return prise.ordre[i] ? i : -1; };
      const [haut, bas] = [libre(-1), libre(1)];
      if (haut >= 0 && milieu < centre(prise.ordre[haut])) prise.ordre = deplacer(prise.ordre, id, haut);
      else if (bas >= 0 && milieu > centre(prise.ordre[bas])) prise.ordre = deplacer(prise.ordre, id, bas);
      else break;
    }
    if (prise.ordre !== avant) pendant(prise.ordre);
    const P = places(prise.ordre);
    for (const [x, c] of prise.cartes) if (x !== id) decaler(c, P.get(x) - origine.get(x));
  }

  /** Près du haut ou du bas de l'écran, la page défile toute seule. */
  function defiler() {
    if (!prise) return;
    const bord = 90;
    const pas = prise.ici < bord ? prise.ici - bord : prise.ici > innerHeight - bord ? prise.ici - innerHeight + bord : 0;
    if (pas) { scrollBy(0, Math.max(-12, Math.min(12, pas / 5))); suivre(); }
    prise.boucle = requestAnimationFrame(defiler);
  }

  function poser(garder) {
    if (!prise) return;
    const { carte, id, ordre, cartes: C, origine, boucle } = prise;
    cancelAnimationFrame(boucle);
    const depart = [...C.keys()];
    const change = garder && ordre.join() !== depart.join();
    const P = places(ordre);
    prise = null;
    const fin = () => {
      for (const c of C.values()) { c.style.transition = ''; decaler(c, 0); }
      carte.classList.remove('prise');
      if (change) fini(ordre, id);
    };
    if (calme) return fin();
    carte.style.transition = 'translate .2s cubic-bezier(.2, .8, .2, 1)';
    decaler(carte, change ? P.get(id) - origine.get(id) : 0);
    if (!change) {
      pendant(depart);
      for (const [x, c] of C) if (x !== id) decaler(c, 0);
    }
    setTimeout(fin, 210);
  }

  // ---------------------------------------------------------------- Doigt et souris
  let attente = null; // à la souris, la carte ne se prend qu'après quelques pixels : un clic reste un clic
  let ignorer = false;
  const appuyer = e => {
    ignorer = false;
    if (e.button || prise) return;
    const carte = e.target.closest('[data-id]');
    if (!carte || fige(carte.dataset.id)) return;
    if (e.target.closest('.poignee')) { e.preventDefault(); return prendre(e, carte); }
    if (e.pointerType === 'mouse' && e.target.closest(tete)) attente = { carte, y: e.clientY };
  };
  const bouger = e => {
    if (attente && Math.abs(e.clientY - attente.y) > 6) { prendre(e, attente.carte); prise.depart = attente.y + scrollY; ignorer = true; attente = null; }
    if (!prise || e.pointerId !== prise.pointeur) return;
    prise.ici = e.clientY;
    suivre();
  };
  const lacher = e => { attente = null; if (prise && e.pointerId === prise.pointeur) poser(e.type === 'pointerup'); };
  // Le clic qui suit un déplacement à la souris n'ouvre pas la carte.
  const cliquer = e => { if (ignorer) { ignorer = false; e.stopPropagation(); e.preventDefault(); } };

  // ---------------------------------------------------------------- Clavier
  const toucher = e => {
    const pas = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    const carte = pas && e.target.closest('.poignee')?.closest('[data-id]');
    if (!carte) return;
    e.preventDefault();
    const ordre = cartes().map(c => c.dataset.id);
    let vers = ordre.indexOf(carte.dataset.id) + pas;
    while (ordre[vers] && fige(ordre[vers])) vers += pas;
    if (ordre[vers]) fini(deplacer(ordre, carte.dataset.id, vers), carte.dataset.id, true);
  };

  const ecoutes = [['pointerdown', appuyer], ['pointermove', bouger], ['pointerup', lacher], ['pointercancel', lacher], ['keydown', toucher]];
  for (const [nom, f] of ecoutes) liste.addEventListener(nom, f);
  liste.addEventListener('click', cliquer, true);
  return () => { if (prise) cancelAnimationFrame(prise.boucle); prise = null; };
}
