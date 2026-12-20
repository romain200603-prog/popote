// Espace admin : liste des semaines, éditeur des promos et des dîners, publication.
import { supa } from '../supa.js';
import { etat, chargerSemaine, chargerListe } from '../store.js';
import { valider, totaux, prixParPersonne, UNITES, RAYONS, platsTries } from '../calc.js';
import { esc, euros, toast, confirmer, traduire, nombre, slug, ajouterJours, dateLocale, versISO, fmtDate, periode, cap, vide, image } from '../ui.js';
import { naviguer, surQuitter } from '../nav.js';
import { reserve } from './pages.js';

const IMAGES = ['assiette', 'bolo', 'curry', 'hachis', 'penne', 'poulet', 'quiche', 'riz', 'tortilla'];
const TEINTES = { '#FFE1D6': 'Saumon', '#FBE7C6': 'Abricot', '#F1E7C8': 'Blé', '#E2EFD9': 'Vert', '#DCEBEA': 'Menthe', '#E6E1F5': 'Lavande', '#F2F4EF': 'Gris' };
const TAGS = { porc: 'Porc', boeuf: 'Bœuf', volaille: 'Volaille', poisson: 'Poisson' };
const SOURCE = 'Prospectus papier et relevé en magasin';

const prochainJeudi = () => { const d = new Date(); d.setDate(d.getDate() + ((4 - d.getDay() + 7) % 7)); return versISO(d); };
const virgule = n => (n == null || n === '' ? '' : String(n).replace('.', ','));
const messageBase = err => (err?.code === '23505' ? 'Une autre semaine commence déjà ce jour-là.'
  : err?.code === '23514' ? 'Ces dates ne sont pas valables : la semaine dure de 1 à 14 jours.' : traduire(err));

// ---------------------------------------------------------------- Liste des semaines
export async function semaines(el) {
  if (!etat.admin) return reserve(el);
  document.title = 'Espace admin · PopoteMenu';
  el.innerHTML = `<div class="w page">
    <div class="tete"><p class="kick">Espace admin</p><h1 tabindex="-1">Les semaines</h1>
    <p class="sub">Une semaine en brouillon n’est visible que par toi. Une fois publiée, tout le monde la voit : le site montre la semaine en cours, ou la prochaine.</p></div>
    <div class="acts"><button type="button" class="btn" data-act="nouvelle">Nouvelle semaine</button></div>
    <div id="a-liste" class="note mt16">Chargement…</div></div>`;
  const { data, error } = await supa.from('semaines').select('id, debut, fin, statut, updated_at').order('debut', { ascending: false });
  if (error) { el.querySelector('#a-liste').textContent = traduire(error); return; }
  el.querySelector('#a-liste').outerHTML = data.length
    ? `<ul class="sems">${data.map(s => `<li><div><b>Semaine ${esc(periode(s.debut, s.fin))}</b>
        <span class="statut ${s.statut}">${s.statut === 'publiee' ? 'Publiée' : 'Brouillon'}</span>${s.id === etat.semaine?.id ? ' <span class="badge">Affichée sur le site</span>' : ''}
        <span class="note">Modifiée le ${esc(fmtDate(s.updated_at.slice(0, 10), { day: 'numeric', month: 'long' }))}</span></div>
        <a class="btn sec" href="admin/semaine/${esc(s.id)}">Modifier</a></li>`).join('')}</ul>`
    : '<p class="note mt16">Aucune semaine pour l’instant.</p>';
  el.onclick = async e => {
    const b = e.target.closest('[data-act=nouvelle]');
    if (!b) return;
    b.disabled = true;
    try { naviguer(`/admin/semaine/${await creer(data)}`); }
    catch (err) { b.disabled = false; toast(messageBase(err)); }
  };
}

/** Nouvelle semaine en brouillon, à partir de la plus récente (dîners décalés d'une semaine). */
async function creer(liste) {
  const derniere = liste[0];
  let debut = prochainJeudi();
  let contenu = { enseigne: 'Lidl', zone: 'France métropolitaine', exemple: false, personnes_base: 4, releve: { date: null, source: SOURCE }, articles: [], plats: [] };
  if (derniere) {
    if (derniere.debut >= debut) debut = ajouterJours(derniere.debut, 7);
    const { data, error } = await supa.from('semaines').select('debut, contenu').eq('id', derniere.id).single();
    if (error) throw error;
    const ecart = Math.round((dateLocale(debut) - dateLocale(data.debut)) / 864e5);
    contenu = structuredClone(data.contenu);
    contenu.exemple = false;
    contenu.releve = { date: null, source: contenu.releve?.source || SOURCE };
    for (const p of contenu.plats || []) p.jour = ajouterJours(p.jour, ecart);
  }
  const { data, error } = await supa.from('semaines')
    .insert({ enseigne: 'lidl', debut, fin: ajouterJours(debut, 6), statut: 'brouillon', contenu }).select('id').single();
  if (error) throw error;
  return data.id;
}

// ---------------------------------------------------------------- Éditeur d'une semaine
function normaliser(c) {
  c = c && typeof c === 'object' ? c : {};
  c.enseigne ||= 'Lidl';
  c.zone ||= 'France métropolitaine';
  c.exemple = !!c.exemple;
  c.personnes_base = Number(c.personnes_base) || 4;
  c.releve = { date: c.releve?.date || null, source: c.releve?.source || SOURCE };
  c.articles = (Array.isArray(c.articles) ? c.articles : []).map(a => ({
    id: String(a.id || ''), nom: a.nom || '', format: a.format || '', rayon: a.rayon || RAYONS[0],
    prix: Number(a.prix) || 0, prix_normal: a.prix_normal == null || a.prix_normal === '' ? null : Number(a.prix_normal),
  }));
  c.plats = (Array.isArray(c.plats) ? c.plats : []).map(p => ({
    id: String(p.id || ''), jour: p.jour || '', nom: p.nom || '', minutes: Number(p.minutes) || 0,
    image: image(p.image), teinte: p.teinte || '#F2F4EF', tags: Array.isArray(p.tags) ? p.tags : [],
    ingredients: (p.ingredients || []).map(i => ({ article: i.article || '', ...(i.nom ? { nom: i.nom } : {}), q: Number(i.q) || 0, u: UNITES.includes(i.u) ? i.u : 'g', part: Number(i.part) || 0 })),
    placard: Array.isArray(p.placard) ? p.placard : [], etapes: Array.isArray(p.etapes) ? p.etapes : [],
  }));
  return c;
}

const unique = (base, pris) => { let id = base || 'element'; let k = 2; while (pris.has(id)) id = `${base}-${k++}`; return id; };
const NUMERIQUES = new Set(['prix', 'prix_normal', 'minutes', 'q', 'part']);

export async function editeur(el, ctx) {
  if (!etat.admin) return reserve(el);
  const id = ctx.params[0];
  el.innerHTML = '<div class="chargement">Chargement…</div>';
  const { data, error } = await supa.from('semaines').select('id, debut, fin, statut, contenu').eq('id', id).maybeSingle();
  if (error || !data) { el.innerHTML = vide('Semaine introuvable', error ? traduire(error) : 'Elle a peut-être été supprimée.', '<a class="btn" href="admin">Toutes les semaines</a>'); return; }
  const S = { ...data, contenu: normaliser(structuredClone(data.contenu)) };
  let modifie = false;
  document.title = `Semaine du ${fmtDate(S.debut, { day: 'numeric', month: 'long' })} · Admin PopoteMenu`;

  const etatSauve = txt => { const n = el.querySelector('#etat-sauve'); if (n) n.textContent = txt; };
  const marquer = () => { modifie = true; etatSauve('Modifications non enregistrées'); };

  const optArticles = sel => `<option value="">Choisir…</option>${S.contenu.articles.map(a => `<option value="${esc(a.id)}"${a.id === sel ? ' selected' : ''}>${esc(a.nom || 'Sans nom')}${a.format ? ` · ${esc(a.format)}` : ''}</option>`).join('')}`;
  const champ = (label, f, html) => `<div class="champ"><label for="f-${f}">${label}</label>${html}</div>`;
  const texte = (f, v, extra = '') => `<input id="f-${f}" type="text" data-f="${f}" data-k="${f}" value="${esc(v)}"${extra}>`;

  const ligneArticle = (a, i) => `<div class="art-l">
    <input type="text" aria-label="Article" placeholder="Article" data-f="articles.${i}.nom" data-k="articles.${i}.nom" value="${esc(a.nom)}">
    <input type="text" aria-label="Format" placeholder="Format, ex. 1 kg" data-f="articles.${i}.format" data-k="articles.${i}.format" value="${esc(a.format)}">
    <select aria-label="Rayon" data-f="articles.${i}.rayon" data-k="articles.${i}.rayon">${[...new Set([...RAYONS, a.rayon])].map(r => `<option${r === a.rayon ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>
    <input type="text" inputmode="decimal" aria-label="Prix en euros" placeholder="Prix €" data-f="articles.${i}.prix" data-k="articles.${i}.prix" value="${esc(virgule(a.prix || ''))}">
    <input type="text" inputmode="decimal" aria-label="Prix normal en euros, vide si pas en promo" placeholder="Normal €" data-f="articles.${i}.prix_normal" data-k="articles.${i}.prix_normal" value="${esc(virgule(a.prix_normal))}">
    <button type="button" class="x" data-act="suppr-art" data-i="${i}" aria-label="Supprimer l’article ${esc(a.nom || i + 1)}">×</button></div>`;

  const ligneIng = (g, i, j) => `<div class="ing-l">
    <select aria-label="Article de la semaine" data-f="plats.${i}.ingredients.${j}.article" data-k="plats.${i}.ingredients.${j}.article">${optArticles(g.article)}</select>
    <input type="text" aria-label="Nom affiché dans la recette" placeholder="Nom affiché" data-f="plats.${i}.ingredients.${j}.nom" data-k="plats.${i}.ingredients.${j}.nom" value="${esc(g.nom || '')}">
    <input type="text" inputmode="decimal" aria-label="Quantité" placeholder="Quantité" data-f="plats.${i}.ingredients.${j}.q" data-k="plats.${i}.ingredients.${j}.q" value="${esc(virgule(g.q || ''))}">
    <select aria-label="Unité" data-f="plats.${i}.ingredients.${j}.u" data-k="plats.${i}.ingredients.${j}.u">${UNITES.map(u => `<option${u === g.u ? ' selected' : ''}>${u}</option>`).join('')}</select>
    <input type="text" inputmode="decimal" aria-label="Part du paquet utilisée" placeholder="Part" data-f="plats.${i}.ingredients.${j}.part" data-k="plats.${i}.ingredients.${j}.part" value="${esc(virgule(g.part || ''))}">
    <button type="button" class="x" data-act="suppr-ing" data-i="${i}" data-j="${j}" aria-label="Supprimer l’ingrédient">×</button></div>`;

  const blocPlat = (p, i) => `<div class="plat-ed">
    <h3>${esc(p.nom || 'Nouveau dîner')}<button type="button" class="x" data-act="suppr-plat" data-i="${i}" aria-label="Supprimer ce dîner">×</button></h3>
    <div class="ed-grille">
      ${champ('Nom du dîner', `plats.${i}.nom`, texte(`plats.${i}.nom`, p.nom))}
      ${champ('Jour', `plats.${i}.jour`, `<input id="f-plats.${i}.jour" type="date" data-f="plats.${i}.jour" data-k="plats.${i}.jour" value="${esc(p.jour)}" min="${esc(S.debut)}" max="${esc(S.fin)}">`)}
      ${champ('Minutes', `plats.${i}.minutes`, `<input id="f-plats.${i}.minutes" type="text" inputmode="numeric" data-f="plats.${i}.minutes" data-k="plats.${i}.minutes" value="${esc(p.minutes || '')}">`)}
      ${champ('Illustration', `plats.${i}.image`, `<select id="f-plats.${i}.image" data-f="plats.${i}.image" data-k="plats.${i}.image">${IMAGES.map(n => `<option value="img/plats/${n}.svg"${p.image === `img/plats/${n}.svg` ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}
      ${champ('Couleur du fond', `plats.${i}.teinte`, `<select id="f-plats.${i}.teinte" data-f="plats.${i}.teinte" data-k="plats.${i}.teinte">${Object.entries(TEINTES).map(([v, n]) => `<option value="${v}"${p.teinte === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}
    </div>
    <div class="champ"><span class="lab">Contient</span><div class="coches" data-tags>${Object.entries(TAGS).map(([t, n]) => `<label class="coche"><input type="checkbox" value="${t}" data-f="plats.${i}.tags"${p.tags.includes(t) ? ' checked' : ''}>${n}</label>`).join('')}</div></div>
    <div class="champ"><span class="lab">Ingrédients</span>
      <div class="ing-t"><span>Article de la semaine</span><span>Nom affiché</span><span>Quantité</span><span>Unité</span><span>Part du paquet</span><span></span></div>
      ${p.ingredients.map((g, j) => ligneIng(g, i, j)).join('')}
      <div><button type="button" class="btn sec" data-act="ajout-ing" data-i="${i}">Ajouter un ingrédient</button></div>
      <small>Quantités pour ${S.contenu.personnes_base} personnes. Part du paquet : 1 = le paquet entier, 0,5 = la moitié. Elle sert au prix par personne et au nombre de paquets à acheter.</small>
    </div>
    ${champ('Dans le placard, séparés par des virgules', `plats.${i}.placard`, texte(`plats.${i}.placard`, p.placard.join(', ')))}
    ${champ('Étapes, une par ligne', `plats.${i}.etapes`, `<textarea id="f-plats.${i}.etapes" data-f="plats.${i}.etapes" data-k="plats.${i}.etapes">${esc(p.etapes.join('\n'))}</textarea>`)}
  </div>`;

  const dessiner = () => {
    const c = S.contenu;
    el.innerHTML = `<div class="w page">
      <a class="back" href="admin">← Toutes les semaines</a>
      <div class="tete"><h1 tabindex="-1">Semaine ${esc(periode(S.debut, S.fin))}</h1>
      <p class="sub"><span class="statut ${S.statut}">${S.statut === 'publiee' ? 'Publiée' : 'Brouillon'}</span> ${S.statut === 'publiee' ? 'Visible par tout le monde.' : 'Visible seulement par toi.'}</p></div>
      <div class="ed">
        <section><h2>La semaine</h2>
          <div class="ed-grille">
            ${champ('Premier jour', 'debut', `<input id="f-debut" type="date" data-f="debut" data-k="debut" value="${esc(S.debut)}">`)}
            ${champ('Dernier jour', 'fin', `<input id="f-fin" type="date" data-f="fin" data-k="fin" value="${esc(S.fin)}">`)}
            ${champ('Date du relevé des prix', 'releve.date', `<input id="f-releve.date" type="date" data-f="releve.date" data-k="releve.date" value="${esc(c.releve.date || '')}">`)}
            ${champ('Source du relevé', 'releve.source', texte('releve.source', c.releve.source))}
          </div>
          <label class="coche"><input type="checkbox" data-f="exemple" data-k="exemple"${c.exemple ? ' checked' : ''}><span>Prix d’exemple : le site affiche « Démonstration : prix fictifs »</span></label>
        </section>
        <section><h2>Promos et articles · ${c.articles.length}</h2>
          <p class="note">Tous les articles des recettes, en promo ou non. Laisse « Prix normal » vide pour un article qui n’est pas en promo. Un article qu’aucun dîner n’utilise apparaît seulement dans les promos.</p>
          <div class="art-t"><span>Article</span><span>Format</span><span>Rayon</span><span>Prix</span><span>Prix normal</span><span></span></div>
          ${c.articles.map(ligneArticle).join('')}
          <div><button type="button" class="btn sec" data-act="ajout-art">Ajouter un article</button></div>
        </section>
        <section><h2>Dîners · ${c.plats.length}</h2>
          ${c.plats.map(blocPlat).join('')}
          <div><button type="button" class="btn sec" data-act="ajout-plat">Ajouter un dîner</button></div>
        </section>
        <section><h2>Contrôle avant publication</h2><div id="apercu" class="boite etire"></div></section>
        <details class="json"><summary>Importer ou exporter en JSON</summary>
          <p class="note">Pour garder une copie de la semaine, ou coller une semaine préparée avec Claude.</p>
          <div class="acts"><button type="button" class="btn sec" data-act="copier-json">Copier le JSON de la semaine</button></div>
          <textarea id="json-im" aria-label="JSON à importer" placeholder="Colle ici le JSON d’une semaine"></textarea>
          <div class="acts"><button type="button" class="btn sec" data-act="importer-json">Remplacer la semaine par ce JSON</button></div>
        </details>
      </div>
      <div class="barre">
        <button type="button" class="btn ink" data-act="enregistrer" data-k="enregistrer">Enregistrer</button>
        ${S.statut === 'publiee' ? '<button type="button" class="btn sec" data-act="depublier">Dépublier</button>' : '<button type="button" class="btn" data-act="publier" data-k="publier">Publier</button>'}
        <button type="button" class="btn danger" data-act="suppr-semaine">Supprimer</button>
        <span class="note" id="etat-sauve" role="status">${modifie ? 'Modifications non enregistrées' : ''}</span>
      </div>
    </div>`;
    majApercu();
  };

  /** Redessine en gardant la position et le champ actif. */
  const redessiner = () => {
    const k = document.activeElement?.dataset?.k;
    const y = scrollY;
    dessiner();
    scrollTo(0, y);
    if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  };

  const controle = () => {
    const v = valider(S.contenu, S.debut, S.fin);
    if (!S.contenu.releve.date) v.alertes.unshift('Indique la date du relevé des prix.');
    return v;
  };

  function majApercu() {
    const box = el.querySelector('#apercu');
    if (!box) return;
    const c = S.contenu;
    const v = controle();
    let resume = '';
    if (!v.erreurs.length && c.plats.length) {
      const T = totaux(c, c.personnes_base, []);
      resume = `<div class="apercu"><span class="tag">${euros(T.total)}</span><s>${euros(T.normal)}</s><b>${euros(T.economie)} économisés</b><span class="note">${T.promos} promos · ${T.articles} articles · pour ${c.personnes_base} personnes</span></div>
        <ul class="msgs">${platsTries(c).map(p => `<li>${esc(cap(fmtDate(p.jour, { weekday: 'short', day: 'numeric' })))} · ${esc(p.nom)} : <b>${euros(prixParPersonne(c, p))}</b> par personne</li>`).join('')}</ul>`;
    }
    box.innerHTML = `${resume}
      ${v.erreurs.length ? `<ul class="msgs">${v.erreurs.map(m => `<li class="e">${esc(m)}</li>`).join('')}</ul>` : '<p class="ok">Aucune erreur : la semaine peut être publiée.</p>'}
      ${v.alertes.length ? `<ul class="msgs">${v.alertes.map(m => `<li class="a">${esc(m)}</li>`).join('')}</ul>` : ''}`;
    const pub = el.querySelector('[data-act=publier]');
    if (pub) pub.disabled = v.erreurs.length > 0;
  }

  function ecrire(f, input) {
    if (f === 'debut' || f === 'fin') { S[f] = input.value; return; }
    const parts = f.split('.');
    let o = S.contenu;
    for (const p of parts.slice(0, -1)) o = o[/^\d+$/.test(p) ? Number(p) : p];
    const cle = parts.at(-1);
    if (cle === 'exemple') o.exemple = input.checked;
    else if (cle === 'tags') o.tags = [...input.closest('[data-tags]').querySelectorAll('input:checked')].map(x => x.value);
    else if (cle === 'placard') o.placard = input.value.split(',').map(x => x.trim()).filter(Boolean);
    else if (cle === 'etapes') o.etapes = input.value.split('\n').map(x => x.trim()).filter(Boolean);
    else if (cle === 'nom' && parts[0] === 'plats' && parts.length === 3) o.nom = input.value;
    else if (NUMERIQUES.has(cle)) { const n = nombre(input.value); o[cle] = cle === 'prix_normal' ? n : n ?? 0; }
    else if (cle === 'nom' && parts.length === 5) { if (input.value.trim()) o.nom = input.value; else delete o.nom; }
    else o[cle] = input.value;
  }

  // Un nouvel article ou dîner reçoit un identifiant lisible quand on quitte son nom.
  function nommer(f) {
    const parts = f.split('.');
    const c = S.contenu;
    if (parts[0] === 'articles' && parts[2] === 'nom') {
      const a = c.articles[Number(parts[1])];
      if (!a.id.startsWith('nouvel-') || !a.nom.trim()) return false;
      const ancien = a.id;
      a.id = unique(slug(a.nom), new Set(c.articles.map(x => x.id)));
      for (const p of c.plats) for (const g of p.ingredients) if (g.article === ancien) g.article = a.id;
      return true;
    }
    if (parts[0] === 'plats' && parts[2] === 'nom' && parts.length === 3) {
      const p = c.plats[Number(parts[1])];
      if (!p.id.startsWith('nouveau-') || !p.nom.trim()) return false;
      p.id = unique(slug(p.nom), new Set(c.plats.map(x => x.id)));
      return true;
    }
    return false;
  }

  dessiner();

  el.oninput = e => {
    const f = e.target.dataset.f;
    if (!f) return;
    ecrire(f, e.target);
    marquer();
    if (/^articles\.\d+\.(nom|format)$/.test(f)) {
      const a = S.contenu.articles[Number(f.split('.')[1])];
      for (const o of el.querySelectorAll(`option[value="${CSS.escape(a.id)}"]`)) o.textContent = `${a.nom || 'Sans nom'}${a.format ? ` · ${a.format}` : ''}`;
    }
    majApercu();
  };
  el.onchange = e => {
    const f = e.target.dataset.f;
    if (!f) return;
    ecrire(f, e.target);
    marquer();
    if (nommer(f) || f === 'debut' || f === 'fin' || /^plats\.\d+\.nom$/.test(f)) redessiner(); else majApercu();
  };

  el.onclick = async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const c = S.contenu;
    const i = Number(b.dataset.i);
    const j = Number(b.dataset.j);
    switch (b.dataset.act) {
      case 'ajout-art':
        c.articles.push({ id: `nouvel-${Math.random().toString(36).slice(2, 7)}`, nom: '', format: '', rayon: RAYONS[0], prix: 0, prix_normal: null });
        marquer(); dessiner();
        el.querySelector(`[data-k="articles.${c.articles.length - 1}.nom"]`)?.focus();
        return;
      case 'suppr-art': {
        const a = c.articles[i];
        const utilise = c.plats.some(p => p.ingredients.some(g => g.article === a.id));
        if (utilise && !(await confirmer({ titre: 'Supprimer cet article ?', texte: `« ${a.nom} » est utilisé dans un dîner : l’ingrédient restera à compléter.`, ok: 'Supprimer', danger: true }))) return;
        c.articles.splice(i, 1);
        marquer(); return redessiner();
      }
      case 'ajout-plat': {
        c.plats.push({ id: `nouveau-${Math.random().toString(36).slice(2, 7)}`, jour: S.debut, nom: '', minutes: 30, image: 'img/plats/assiette.svg', teinte: '#F2F4EF', tags: [], ingredients: [{ article: '', q: 0, u: 'g', part: 0 }], placard: [], etapes: [] });
        marquer(); dessiner();
        el.querySelector(`[data-k="plats.${c.plats.length - 1}.nom"]`)?.focus();
        return;
      }
      case 'suppr-plat':
        if (!(await confirmer({ titre: 'Supprimer ce dîner ?', texte: c.plats[i].nom || 'Dîner sans nom', ok: 'Supprimer', danger: true }))) return;
        c.plats.splice(i, 1);
        marquer(); return redessiner();
      case 'ajout-ing':
        c.plats[i].ingredients.push({ article: '', q: 0, u: 'g', part: 0 });
        marquer(); return redessiner();
      case 'suppr-ing':
        c.plats[i].ingredients.splice(j, 1);
        marquer(); return redessiner();
      case 'enregistrer':
        b.disabled = true;
        try { await enregistrer(); toast('Semaine enregistrée.'); } catch (err) { toast(messageBase(err)); }
        b.disabled = false;
        return;
      case 'publier': {
        if (controle().erreurs.length) return toast('Corrige d’abord les erreurs du contrôle.');
        if (!(await confirmer({ titre: 'Publier cette semaine ?', texte: 'Elle sera visible par tout le monde sur le site.', ok: 'Publier' }))) return;
        try {
          await enregistrer();
          const { error: err } = await supa.from('semaines').update({ statut: 'publiee', publiee_le: new Date().toISOString() }).eq('id', S.id);
          if (err) throw err;
          S.statut = 'publiee';
          await rafraichirSite();
          toast('Semaine publiée.');
          redessiner();
        } catch (err) { toast(messageBase(err)); }
        return;
      }
      case 'depublier': {
        if (!(await confirmer({ titre: 'Dépublier cette semaine ?', texte: 'Elle disparaîtra du site, sans être effacée.', ok: 'Dépublier' }))) return;
        const { error: err } = await supa.from('semaines').update({ statut: 'brouillon' }).eq('id', S.id);
        if (err) return toast(messageBase(err));
        S.statut = 'brouillon';
        await rafraichirSite();
        toast('Semaine dépubliée.');
        return redessiner();
      }
      case 'suppr-semaine': {
        if (!(await confirmer({ titre: 'Supprimer cette semaine ?', texte: 'Ses promos, ses dîners et les listes de courses liées seront effacés pour de bon.', ok: 'Supprimer', danger: true }))) return;
        const { error: err } = await supa.from('semaines').delete().eq('id', S.id);
        if (err) return toast(messageBase(err));
        modifie = false;
        await rafraichirSite();
        toast('Semaine supprimée.');
        return naviguer('/admin', { remplacer: true });
      }
      case 'copier-json': {
        const json = JSON.stringify({ debut: S.debut, fin: S.fin, ...S.contenu }, null, 2);
        try { await navigator.clipboard.writeText(json); toast('JSON copié.'); }
        catch { el.querySelector('#json-im').value = json; toast('Copie impossible ici : le JSON est dans la zone de texte.'); }
        return;
      }
      case 'importer-json': {
        let j;
        try { j = JSON.parse(el.querySelector('#json-im').value); } catch { return toast('Ce texte n’est pas du JSON valable.'); }
        if (!j || typeof j !== 'object' || !Array.isArray(j.articles) || !Array.isArray(j.plats)) return toast('Il manque la liste des articles ou des dîners.');
        if (!(await confirmer({ titre: 'Remplacer la semaine ?', texte: 'Les articles et les dîners actuels seront remplacés par ceux du JSON.', ok: 'Remplacer' }))) return;
        if (/^\d{4}-\d{2}-\d{2}$/.test(j.debut || '')) S.debut = j.debut;
        if (/^\d{4}-\d{2}-\d{2}$/.test(j.fin || '')) S.fin = j.fin;
        delete j.debut; delete j.fin;
        S.contenu = normaliser(j);
        marquer(); dessiner();
        toast('JSON importé : vérifie le contrôle, puis enregistre.');
        return;
      }
    }
  };

  async function enregistrer() {
    const { error: err } = await supa.from('semaines').update({ debut: S.debut, fin: S.fin, contenu: S.contenu }).eq('id', S.id);
    if (err) throw err;
    modifie = false;
    etatSauve(`Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
  }

  async function rafraichirSite() {
    try { await chargerSemaine(); await chargerListe(); } catch { /* le site se remettra à jour au prochain chargement */ }
  }

  surQuitter(async () => !modifie || confirmer({ titre: 'Quitter sans enregistrer ?', texte: 'Tes modifications de cette semaine seront perdues.', ok: 'Quitter', danger: true }));
  const avantDepart = e => { if (modifie) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', avantDepart);
  return () => removeEventListener('beforeunload', avantDepart);
}
