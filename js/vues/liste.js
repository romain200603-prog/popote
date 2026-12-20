// Liste de courses : par rayon, à cocher en magasin, enregistrée sur le compte ou sur l'appareil.
import { etat, majListe, sauverListe } from '../store.js';
import { totaux, placard, base, RAYONS } from '../calc.js';
import { esc, euros, periode, stepper, ICO, vide, toast, traduire, arrondi, fmtDate, pluriel } from '../ui.js';

export function liste(el, ctx) {
  document.title = 'Ta liste de courses · PopoteMenu';
  const s = etat.semaine;
  if (!s) { el.innerHTML = vide('Pas encore de liste', 'Ta liste apparaîtra dès que le menu de la semaine sera publié.'); return; }
  const c = s.contenu;
  const L = etat.liste;
  const n = L.personnes;
  const T = totaux(c, n, L.retires);

  // Regroupement par rayon, dans l'ordre d'un magasin
  const groupes = [];
  for (const l of T.lignes) {
    let g = groupes.find(x => x.nom === l.a.rayon);
    if (!g) groupes.push(g = { nom: l.a.rayon || 'Autres', lignes: [] });
    g.lignes.push(l);
  }
  const rang = nom => { const i = RAYONS.indexOf(nom); return i < 0 ? 99 : i; };
  groupes.sort((a, b) => rang(a.nom) - rang(b.nom));

  const ligne = l => {
    const id = l.a.id;
    const ok = !!L.coches[id];
    return `<li><label class="it${ok ? ' on' : ''}"><input type="checkbox" data-id="${esc(id)}" data-k="c-${esc(id)}"${ok ? ' checked' : ''}><span class="box">${ICO.coche}</span>
      <span class="nm">${esc(l.a.nom)}<small>${esc(l.a.format || '')}${l.k > 1 ? ` × ${l.k}` : ''}</small></span>
      <span class="pr">${l.promo ? `<span class="tag">${euros(l.prix)}</span><s>${euros(l.normal)}</s>` : `<b>${euros(l.prix)}</b>`}</span></label></li>`;
  };
  const retires = c.plats.filter(p => L.retires.includes(p.id)).map(p => p.nom);
  const plac = placard(c, L.retires);

  let fin;
  if (!etat.user) {
    fin = `<div class="boite fin-courses"><h2>Suis tes économies</h2><p class="note">Avec un compte gratuit, PopoteMenu garde le total de ce que tu économises chaque semaine.</p><a class="btn" href="inscription">Créer mon compte</a></div>`;
  } else if (L.terminee_le) {
    fin = `<div class="boite fin-courses"><h2>Courses terminées</h2><p>Le ${esc(fmtDate(L.terminee_le.slice(0, 10), { day: 'numeric', month: 'long' }))}, avec ${euros(L.economie)} économisés. <a class="lien" href="economies">Voir mes économies</a></p><button type="button" class="btn sec" data-act="rouvrir">Annuler</button></div>`;
  } else {
    fin = `<div class="boite fin-courses"><h2>Courses faites ?</h2><p class="note">PopoteMenu enregistre ce que tu as économisé cette semaine.</p><button type="button" class="btn" data-act="terminer" data-k="terminer">J’ai fini mes courses</button></div>`;
  }

  el.innerHTML = `<div class="w page">
    <div class="lh">
      <div><h1 tabindex="-1">Ta liste de courses</h1>
      <p class="sub">${pluriel(T.articles, 'article', 'articles')}, dont ${T.promos} en promo, ${esc(periode(s.debut, s.fin))}.</p></div>
      ${stepper(n, 'liste')}
    </div>
    <div class="lt"><span class="tag">${euros(T.total)}</span><s>${euros(T.normal)}</s><span class="eco">${euros(T.economie)} économisés</span></div>
    ${n < base(c) ? '<p class="note mt6">Les paquets ne se divisent pas : il t’en restera pour la semaine suivante.</p>' : ''}
    ${retires.length ? `<p class="note mt6">Sans ${esc(retires.join(', '))}. <a class="lien" href="./">Revoir le menu</a></p>` : ''}
    <div class="pg"><div class="bar"><i id="l-bar"></i></div><p class="note" id="l-prog"></p></div>
    <div class="acts">
      <button type="button" class="btn sec" data-act="copier">Copier la liste</button>
      <button type="button" class="btn sec" data-act="decocher">Tout décocher</button>
      <span class="note" id="l-st">${etat.user ? 'Enregistrée sur ton compte' : 'Enregistrée sur cet appareil'}</span>
    </div>
    <div class="ray">${groupes.map(g => `<section><div class="rh"><h2>${esc(g.nom)}</h2><span>${euros(g.lignes.reduce((x, l) => x + l.prix, 0))}</span></div><ul>${g.lignes.map(ligne).join('')}</ul></section>`).join('')}</div>
    ${fin}
    ${plac.length ? `<div class="pl"><h2>Vérifie ton placard</h2><p class="note mt4">Ces produits ne sont pas dans la liste : on suppose que tu les as déjà.</p>
      <ul>${plac.map(([x, k]) => `<li>${esc(x)} <small>· ${pluriel(k, 'plat', 'plats')}</small></li>`).join('')}</ul></div>` : ''}
  </div>`;

  const progression = () => {
    const faits = T.lignes.filter(l => L.coches[l.a.id]);
    el.querySelector('#l-bar').style.width = `${T.lignes.length ? (faits.length / T.lignes.length) * 100 : 0}%`;
    el.querySelector('#l-prog').textContent = `${faits.length} sur ${T.lignes.length} dans le caddie` + (faits.length ? ` · ${euros(faits.reduce((x, l) => x + l.prix, 0))}` : '');
  };
  progression();

  el.onchange = e => {
    const cb = e.target.closest('.it input');
    if (!cb) return;
    const coches = { ...L.coches };
    if (cb.checked) coches[cb.dataset.id] = 1; else delete coches[cb.dataset.id];
    majListe({ coches });
    cb.closest('.it').classList.toggle('on', cb.checked);
    progression();
  };

  el.onclick = async e => {
    const st = e.target.closest('[data-step]');
    if (st && !st.disabled) { majListe({ personnes: Math.min(8, Math.max(1, n + Number(st.dataset.step))) }); return ctx.rerendre(); }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'decocher') { majListe({ coches: {} }); return ctx.rerendre(); }
    if (act === 'copier') {
      const lignes = [`Liste de courses ${c.enseigne || ''}, ${n} pers.`];
      for (const g of groupes) { lignes.push('', g.nom); for (const l of g.lignes) lignes.push(`- ${l.a.nom}, ${l.a.format || ''}${l.k > 1 ? ` × ${l.k}` : ''} : ${euros(l.prix)}`); }
      lignes.push('', `Total : ${euros(T.total)} au lieu de ${euros(T.normal)}`);
      try { await navigator.clipboard.writeText(lignes.join('\n')); toast('Liste copiée.'); }
      catch { toast('Copie impossible ici : sélectionne la liste à la main.'); }
      return;
    }
    if (act === 'terminer' || act === 'rouvrir') {
      const fini = act === 'terminer';
      majListe(fini
        ? { terminee_le: new Date().toISOString(), total: arrondi(T.total), economie: arrondi(T.economie) }
        : { terminee_le: null, total: null, economie: null });
      b.disabled = true;
      try {
        await sauverListe();
        toast(fini ? `Bravo : ${euros(T.economie)} économisés cette semaine.` : 'Courses rouvertes.');
      } catch (err) { toast(traduire(err)); }
      return ctx.rerendre();
    }
  };
}
