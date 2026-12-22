// Espace admin : liste des semaines, éditeur des promos et des plats (dîners, midis, rechanges), publication.
import { supa } from '../supa.js';
import { etat, chargerSemaine, chargerListe } from '../store.js';
import { valider, totaux, prixParPersonne, UNITES, RAYONS, platsTries } from '../calc.js';
import { esc, euros, toast, confirmer, traduire, nombre, slug, ajouterJours, dateLocale, versISO, fmtDate, periode, cap, vide, image, NB } from '../ui.js';
import { ceJour } from '../dates.js';
import { adressePhoto, imagePlat } from '../photos.js';
import { icone } from '../icones.js';
import { naviguer, surQuitter } from '../nav.js';
import { reserve } from './pages.js';
import { lire, ecrire as garder } from '../prefs.js';
import { CONFIG } from '../config.js';

const IMAGES = ['assiette', 'bolo', 'carbonara', 'curry', 'hachis', 'omelette', 'penne', 'penne-tomate', 'poulet', 'quiche', 'riz', 'salade-riz', 'tortilla', 'veloute'];
const TEINTES = { '#FFE1D6': 'Saumon', '#FBE7C6': 'Abricot', '#F1E7C8': 'Blé', '#E2EFD9': 'Vert', '#DCEBEA': 'Menthe', '#E6E1F5': 'Lavande', '#F2F4EF': 'Gris' };
const TAGS = { porc: 'Porc', boeuf: 'Bœuf', volaille: 'Volaille', poisson: 'Poisson' };
const SOURCE = 'Prospectus papier et relevé en magasin';

// Photos des plats : dossier public « plats » de Supabase, où seuls les admins peuvent écrire.
// Le site et l'app iPhone montrent la photo à la place de l'illustration.
const PHOTOS = 'plats';
const PREFIXE_PHOTO = `${CONFIG.supabaseUrl}/storage/v1/object/public/${PHOTOS}/`;
const photoValide = u => typeof u === 'string' && u.startsWith(PREFIXE_PHOTO) && !/[\s"'<>]/.test(u);

// Les trois sortes de plats d'une semaine : les dîners, les midis (pour ceux qui les ont choisis)
// et les plats de rechange (pour remplacer un dîner).
const GROUPES = {
  plats: { titre: 'Dîners', ce: 'ce dîner', nouveau: 'Nouveau dîner', nom: 'Nom du dîner', ajout: 'Ajouter un dîner', jour: true, accroche: false, minutes: 30 },
  midis: { titre: 'Repas du midi', ce: 'ce midi', nouveau: 'Nouveau midi', nom: 'Nom du midi', ajout: 'Ajouter un midi', jour: true, accroche: true, minutes: 20,
    note: 'Facultatifs. Seuls ceux qui ont choisi les midis les voient, les jours qu’ils ont choisis. Un midi par jour au plus.' },
  rechanges: { titre: 'Plats de rechange', ce: 'ce plat de rechange', nouveau: 'Nouveau plat de rechange', nom: 'Nom du plat', ajout: 'Ajouter un plat de rechange', jour: false, accroche: true, minutes: 30,
    note: 'Facultatifs. Chacun peut remplacer un dîner par l’un d’eux. Ils n’ont pas de jour : ils prennent celui du dîner remplacé.' },
};
const SORTES = Object.keys(GROUPES);
/** Tous les plats de la semaine, dîners, midis et rechanges. */
const tousLesPlats = c => SORTES.flatMap(g => c[g] || []);

/** Le jeudi de la semaine à remplir : la semaine en cours, même saisie en retard ; le mercredi, son dernier jour, la suivante. */
const jeudiARemplir = () => {
  const auj = ceJour();
  const j = dateLocale(auj).getDay();
  return ajouterJours(auj, j === 3 ? 1 : -((j + 3) % 7));
};
const leJour = s => `le ${fmtDate(s, { weekday: 'long', day: 'numeric', month: 'long' })}`;
/** Publiée, mais pas encore montrée : la semaine en cours passe d'abord. */
const aVenir = s => s.statut === 'publiee' && s.id !== etat.semaine?.id && s.debut > ceJour();
const ecartJours = (de, a) => Math.round((dateLocale(a) - dateLocale(de)) / 864e5);
const virgule = n => (n == null || n === '' ? '' : String(n).replace('.', ','));
const messageBase = err => (err?.code === '23505' ? 'Une autre semaine commence déjà ce jour-là.'
  : err?.code === '23514' ? 'Ces dates ne sont pas valables : la semaine dure de 1 à 14 jours.'
    : err?.code === 'sans-effet' ? 'Rien n’a été enregistré : reconnecte-toi, puis réessaie. Tes modifications restent sur cet appareil.' : traduire(err));

// ---------------------------------------------------------------- Liste des semaines
export async function semaines(el) {
  if (!etat.admin) return reserve(el);
  document.title = 'Espace admin · PopoteMenu';
  el.innerHTML = `<div class="w page">
    <div class="tete"><p class="kick">Espace admin</p><h1 tabindex="-1">Les semaines</h1>
    <p class="sub">Une semaine en brouillon n’est visible que par toi. Une fois publiée, tout le monde la voit : le site et l’app montrent la semaine en cours, ou la prochaine.</p></div>
    <div class="acts"><button type="button" class="btn" data-act="nouvelle">Nouvelle semaine</button></div>
    <div id="a-liste" class="note mt16">Chargement…</div></div>`;
  const [{ data, error }, signales] = await Promise.all([
    supa.from('semaines').select('id, debut, fin, statut, updated_at').order('debut', { ascending: false }),
    supa.from('signalements').select('semaine_id').eq('statut', 'nouveau').limit(5000),
  ]);
  if (error) { el.querySelector('#a-liste').textContent = traduire(error); return; }
  // Prix signalés en attente, par semaine. Sans réponse : pas de pastille.
  const nbSignales = {};
  for (const r of signales.data || []) nbSignales[r.semaine_id] = (nbSignales[r.semaine_id] || 0) + 1;
  el.querySelector('#a-liste').outerHTML = data.length
    ? `<ul class="a-sems">${data.map(s => `<li><div><b>Semaine ${esc(periode(s.debut, s.fin))}</b>
        <span class="statut ${s.statut}">${s.statut === 'publiee' ? 'Publiée' : 'Brouillon'}</span>${s.id === etat.semaine?.id ? ' <span class="badge">Affichée sur le site</span>' : ''}${aVenir(s) ? ` <span class="badge">Dès le ${esc(fmtDate(s.debut, { day: 'numeric', month: 'long' }))}</span>` : ''}${nbSignales[s.id] ? ` <span class="badge signale">${nbSignales[s.id]}${NB}prix signalé${nbSignales[s.id] > 1 ? 's' : ''}</span>` : ''}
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
  let debut = jeudiARemplir();
  let contenu = { enseigne: 'Lidl', zone: 'France métropolitaine', exemple: false, personnes_base: 4, releve: { date: null, source: SOURCE }, articles: [], plats: [] };
  if (derniere) {
    if (derniere.debut >= debut) debut = ajouterJours(derniere.debut, 7);
    const { data, error } = await supa.from('semaines').select('debut, contenu').eq('id', derniere.id).single();
    if (error) throw error;
    const ecart = ecartJours(data.debut, debut);
    contenu = structuredClone(data.contenu);
    contenu.exemple = false;
    contenu.releve = { date: null, source: contenu.releve?.source || SOURCE };
    for (const p of [...(contenu.plats || []), ...(contenu.midis || [])]) p.jour = ajouterJours(p.jour, ecart);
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
  for (const g of SORTES) c[g] = (Array.isArray(c[g]) ? c[g] : []).map(p => normaliserPlat(p, GROUPES[g].jour));
  return c;
}

function normaliserPlat(p, avecJour) {
  p = p && typeof p === 'object' ? p : {};
  return {
    id: String(p.id || ''), ...(avecJour ? { jour: p.jour || '' } : {}), nom: p.nom || '', minutes: Number(p.minutes) || 0,
    image: image(p.image), teinte: p.teinte || '#F2F4EF', tags: Array.isArray(p.tags) ? p.tags : [],
    ...(p.accroche ? { accroche: String(p.accroche) } : {}),
    ...(photoValide(p.photo) ? { photo: p.photo } : {}),
    ingredients: (p.ingredients || []).map(i => ({ article: i.article || '', ...(i.nom ? { nom: i.nom } : {}), q: Number(i.q) || 0, u: UNITES.includes(i.u) ? i.u : 'g', part: Number(i.part) || 0 })),
    placard: Array.isArray(p.placard) ? p.placard : [], etapes: Array.isArray(p.etapes) ? p.etapes : [],
  };
}

/** Le contenu tel qu'il part dans la base : sans liste de midis ou de rechanges vide. */
function aEnregistrer(c) {
  const out = { ...c };
  for (const g of ['midis', 'rechanges']) if (!out[g]?.length) delete out[g];
  return out;
}

const MESSAGES_PHOTO = {
  illisible: 'Cette image ne s’ouvre pas ici. Essaie une photo en JPEG.',
  petite: 'Photo trop petite : il faut au moins 800 pixels de large une fois recadrée en 3:2.',
  lourde: 'Photo trop lourde, même compressée. Essaie une autre image.',
};

/** Recadre au centre en 3:2, réduit à 1500 × 1000 au plus et compresse en JPEG (moins de 2 Mo). */
async function preparerPhoto(fichier) {
  let img;
  try { img = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); }
  catch { throw new Error('illisible'); }
  const { width: w, height: h } = img;
  let cw = w;
  let ch = Math.round((w * 2) / 3);
  if (ch > h) { ch = h; cw = Math.round((h * 3) / 2); }
  if (cw < 800) { img.close?.(); throw new Error('petite'); }
  const W = Math.min(1500, cw);
  const H = Math.round((W * 2) / 3);
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const ctx = toile.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, Math.round((w - cw) / 2), Math.round((h - ch) / 2), cw, ch, 0, 0, W, H);
  img.close?.();
  for (const q of [0.85, 0.75, 0.65]) {
    const blob = await new Promise(ok => toile.toBlob(ok, 'image/jpeg', q));
    if (blob && blob.size < 1.9e6) return blob;
  }
  throw new Error('lourde');
}

const unique = (base, pris) => { let id = base || 'element'; let k = 2; while (pris.has(id)) id = `${base}-${k++}`; return id; };
const NUMERIQUES = new Set(['prix', 'prix_normal', 'minutes', 'q', 'part']);

// Les modifications pas encore enregistrées restent aussi sur l'appareil : un téléphone ferme volontiers une page
// laissée de côté, le temps de regarder le prospectus.
const COPIE = id => `popote:admin:${id}`;
/** « aujourd'hui à 10:32 », « jeudi 24 décembre à 10:32 ». */
const moment = t => {
  const d = new Date(t);
  const jour = versISO(d) === versISO(new Date()) ? 'aujourd’hui' : fmtDate(versISO(d), { weekday: 'long', day: 'numeric', month: 'long' });
  return `${jour} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
};

export async function editeur(el, ctx) {
  if (!etat.admin) return reserve(el);
  const id = ctx.params[0];
  el.innerHTML = '<div class="chargement">Chargement…</div>';
  const { data, error } = await supa.from('semaines').select('id, debut, fin, statut, updated_at, contenu').eq('id', id).maybeSingle();
  if (error || !data) { el.innerHTML = vide('Semaine introuvable', error ? traduire(error) : 'Elle a peut-être été supprimée.', '<a class="btn" href="admin">Toutes les semaines</a>'); return; }
  const S = { ...data, contenu: normaliser(structuredClone(data.contenu)) };
  let modifie = false;
  // Prix signalés, du plus récent au plus ancien. Une erreur n'empêche pas d'éditer.
  const lus = await supa.from('signalements').select('id, article_id, article_nom, format, prix_releve, prix_vu, magasin, created_at')
    .eq('semaine_id', id).eq('statut', 'nouveau').order('created_at', { ascending: false }).limit(500);
  let signales = lus.error ? [] : lus.data;
  /** Articles dont le prix a été mis depuis un signalement : leurs signalements passent « corrigés » à l'enregistrement. */
  const aCorriger = new Map();

  /** Ce qui partirait dans la base, pour comparer deux versions. */
  const version = s => JSON.stringify([s.debut, s.fin, aEnregistrer(s.contenu)]);
  const garderCopie = () => garder(COPIE(id), { quand: Date.now(), base: S.updated_at, debut: S.debut, fin: S.fin, contenu: aEnregistrer(S.contenu), corriges: [...aCorriger] });
  const copie = lire(COPIE(id));
  const reprendreCopie = () => {
    Object.assign(S, { debut: copie.debut, fin: copie.fin, contenu: normaliser(structuredClone(copie.contenu)) });
    for (const [a, p] of copie.corriges || []) aCorriger.set(a, p);
    modifie = true;
  };
  /** Une copie retrouvée en ouvrant la page : 'revenue', ou 'depassee' si la semaine a été enregistrée ailleurs depuis. */
  let retrouvee = '';
  if (copie) {
    if (version({ ...copie, contenu: normaliser(structuredClone(copie.contenu)) }) === version(S)) garder(COPIE(id), null);
    else if (copie.base === data.updated_at) { reprendreCopie(); retrouvee = 'revenue'; }
    else retrouvee = 'depassee';
  }
  /** Les dates sur lesquelles les plats sont rangés. Changer la semaine de sept jours en sept jours emmène les plats avec elle. */
  let calage = { debut: S.debut, fin: S.fin };
  const suivreDates = () => {
    if (!S.debut || !S.fin) return;
    const ecart = ecartJours(calage.debut, S.debut);
    if (!ecart) { if (S.fin >= S.debut) calage.fin = S.fin; return; }
    if (ecart % 7) return;
    S.fin = ajouterJours(S.debut, ecartJours(calage.debut, calage.fin));
    for (const p of [...S.contenu.plats, ...S.contenu.midis]) if (p.jour && (p.jour < S.debut || p.jour > S.fin)) p.jour = ajouterJours(p.jour, ecart);
    calage = { debut: S.debut, fin: S.fin };
    marquer();
    toast('Le dernier jour et les plats ont suivi.');
  };
  document.title = `Semaine du ${fmtDate(S.debut, { day: 'numeric', month: 'long' })} · Admin PopoteMenu`;

  /** Premier jour de la semaine sans plat de ce groupe (pour un nouveau midi), sinon le premier jour. */
  const jourLibre = s => {
    for (let j = S.debut; j && j <= S.fin; j = ajouterJours(j, 1)) if (!S.contenu[s].some(p => p.jour === j)) return j;
    return S.debut;
  };

  const etatSauve = txt => { const n = el.querySelector('#etat-sauve'); if (n) n.textContent = txt; };
  const marquer = () => { modifie = true; etatSauve('Modifications non enregistrées'); garderCopie(); };

  const optArticles = sel => `<option value="">Choisir…</option>${S.contenu.articles.map(a => `<option value="${esc(a.id)}"${a.id === sel ? ' selected' : ''}>${esc(a.nom || 'Sans nom')}${a.format ? ` · ${esc(a.format)}` : ''}</option>`).join('')}`;
  const champ = (label, f, html) => `<div class="champ"><label for="f-${f}">${label}</label>${html}</div>`;
  const texte = (f, v, extra = '') => `<input id="f-${f}" type="text" data-f="${f}" data-k="${f}" value="${esc(v)}"${extra}>`;

  /** Une case d'une ligne : l'intitulé se lit sur téléphone ; sur grand écran, la ligne d'en-tête le remplace. */
  const carreau = (intitule, html) => `<label class="cs"><span>${intitule}</span>${html}</label>`;

  const ligneArticle = (a, i) => `<div class="art-l">
    <input type="text" aria-label="Article" placeholder="Article" data-f="articles.${i}.nom" data-k="articles.${i}.nom" value="${esc(a.nom)}">
    ${carreau('Format', `<input type="text" aria-label="Format" placeholder="Ex. : 1 kg" data-f="articles.${i}.format" data-k="articles.${i}.format" value="${esc(a.format)}">`)}
    ${carreau('Rayon', `<select aria-label="Rayon" data-f="articles.${i}.rayon" data-k="articles.${i}.rayon">${[...new Set([...RAYONS, a.rayon])].map(r => `<option${r === a.rayon ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>`)}
    ${carreau('Prix', `<input type="text" inputmode="decimal" aria-label="Prix en euros" placeholder="0,00" data-f="articles.${i}.prix" data-k="articles.${i}.prix" value="${esc(virgule(a.prix || ''))}">`)}
    ${carreau('Prix normal', `<input type="text" inputmode="decimal" aria-label="Prix normal en euros, vide si pas en promo" placeholder="Aucun" data-f="articles.${i}.prix_normal" data-k="articles.${i}.prix_normal" value="${esc(virgule(a.prix_normal))}">`)}
    <button type="button" class="x" data-act="suppr-art" data-i="${i}" aria-label="Supprimer l’article ${esc(a.nom || i + 1)}">${icone('croix', 18)}</button></div>`;

  const ligneIng = (s, g, i, j) => `<div class="ing-l">
    <select aria-label="Article de la semaine" data-f="${s}.${i}.ingredients.${j}.article" data-k="${s}.${i}.ingredients.${j}.article">${optArticles(g.article)}</select>
    ${carreau('Nom affiché', `<input type="text" aria-label="Nom affiché dans la recette" placeholder="Comme l’article" data-f="${s}.${i}.ingredients.${j}.nom" data-k="${s}.${i}.ingredients.${j}.nom" value="${esc(g.nom || '')}">`)}
    ${carreau('Quantité', `<input type="text" inputmode="decimal" aria-label="Quantité" data-f="${s}.${i}.ingredients.${j}.q" data-k="${s}.${i}.ingredients.${j}.q" value="${esc(virgule(g.q || ''))}">`)}
    ${carreau('Unité', `<select aria-label="Unité" data-f="${s}.${i}.ingredients.${j}.u" data-k="${s}.${i}.ingredients.${j}.u">${UNITES.map(u => `<option${u === g.u ? ' selected' : ''}>${u}</option>`).join('')}</select>`)}
    ${carreau('Part du paquet', `<input type="text" inputmode="decimal" aria-label="Part du paquet utilisée" data-f="${s}.${i}.ingredients.${j}.part" data-k="${s}.${i}.ingredients.${j}.part" value="${esc(virgule(g.part || ''))}">`)}
    <button type="button" class="x" data-act="suppr-ing" data-g="${s}" data-i="${i}" data-j="${j}" aria-label="Supprimer l’ingrédient">${icone('croix', 18)}</button></div>`;

  const optImages = v => {
    const connue = IMAGES.some(n => v === `img/plats/${n}.svg`);
    return `${connue ? '' : `<option value="${esc(v)}" selected>Autre image</option>`}${IMAGES.map(n => `<option value="img/plats/${n}.svg"${v === `img/plats/${n}.svg` ? ' selected' : ''}>${n}</option>`).join('')}`;
  };

  /** Les plats dépliés, gardés d'un dessin à l'autre. */
  const ouverts = new Set();
  /** Il manque quelque chose à ce plat : les règles du contrôle, appliquées à lui seul. */
  const incomplet = (s, p) => {
    const sans = { ...S.contenu, plats: [], midis: [], rechanges: [] };
    return valider({ ...sans, [s]: [p] }, S.debut, S.fin).erreurs.length > valider(sans, S.debut, S.fin).erreurs.length;
  };
  /** L'en-tête d'un plat replié : son jour (ou son temps, pour un plat de rechange), son nom, et s'il reste à compléter. */
  const titrePlat = (s, p) => {
    const G = GROUPES[s];
    const quand = G.jour ? (p.jour ? cap(fmtDate(p.jour, { weekday: 'long', day: 'numeric' })) : 'Sans jour') : `${p.minutes || 0} min`;
    return `<small>${esc(quand)}${incomplet(s, p) ? ' · <span class="manque">à compléter</span>' : ''}</small>${esc(p.nom || G.nouveau)}`;
  };

  const blocPlat = s => (p, i) => {
    const G = GROUPES[s];
    const k = `${s}.${i}`;
    const photo = adressePhoto(p);
    return `<details class="plat-ed" data-g="${s}" data-i="${i}"${ouverts.has(p) ? ' open' : ''}>
    <summary>${imagePlat(p, { classe: 'v52' })}<h3>${titrePlat(s, p)}</h3>${icone('chevron', 18)}</summary>
    <div class="plat-c">
    <div class="ed-grille">
      ${champ(G.nom, `${k}.nom`, texte(`${k}.nom`, p.nom))}
      ${G.jour ? champ('Jour', `${k}.jour`, `<input id="f-${k}.jour" type="date" data-f="${k}.jour" data-k="${k}.jour" value="${esc(p.jour)}" min="${esc(S.debut)}" max="${esc(S.fin)}">`) : ''}
      ${champ('Minutes', `${k}.minutes`, `<input id="f-${k}.minutes" type="text" inputmode="numeric" data-f="${k}.minutes" data-k="${k}.minutes" value="${esc(p.minutes || '')}">`)}
      ${champ('Illustration', `${k}.image`, `<select id="f-${k}.image" data-f="${k}.image" data-k="${k}.image">${optImages(p.image)}</select>`)}
      ${champ('Couleur du fond', `${k}.teinte`, `<select id="f-${k}.teinte" data-f="${k}.teinte" data-k="${k}.teinte">${Object.entries(TEINTES).map(([v, n]) => `<option value="${v}"${p.teinte === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}
    </div>
    <div class="champ"><span class="lab">Photo</span>
      <div class="photo-ed">
        ${photo ? `<img src="${esc(photo)}" alt="Photo de ${esc(p.nom || G.ce)}" width="120" height="80" loading="lazy">` : '<span class="photo-vide">Pas de photo</span>'}
        <button type="button" class="btn sec" data-act="choisir-photo" data-g="${s}" data-i="${i}">${photo ? 'Changer la photo' : 'Ajouter une photo'}</button>
        ${p.photo ? `<button type="button" class="btn sec" data-act="suppr-photo" data-g="${s}" data-i="${i}">Retirer la photo</button>` : ''}
        <input type="file" accept="image/*" class="fichier-cache" tabindex="-1" aria-hidden="true" data-photo="${s}.${i}">
      </div>
      <small>${photo && !p.photo ? 'Photo fournie avec PopoteMenu pour cette recette. ' : ''}La photo remplace l’illustration, sur le site et dans l’app. Elle est recadrée au centre en 3:2 et réduite à 1500 × 1000 avant l’envoi. Seulement des photos que tu as le droit d’utiliser : les tiennes, ou libres de droits.</small>
    </div>
    ${G.accroche ? champ('Accroche, facultative : une ligne courte sous le nom du plat', `${k}.accroche`, texte(`${k}.accroche`, p.accroche || '', ' maxlength="60" placeholder="Ex. : Le même bœuf haché en promo"')) : ''}
    <div class="champ"><span class="lab">Contient</span><div class="coches" data-tags>${Object.entries(TAGS).map(([t, n]) => `<label class="coche"><input type="checkbox" value="${t}" data-f="${k}.tags"${p.tags.includes(t) ? ' checked' : ''}>${n}</label>`).join('')}</div></div>
    <div class="champ"><span class="lab">Ingrédients</span>
      <div class="ing-t"><span>Article de la semaine</span><span>Nom affiché</span><span>Quantité</span><span>Unité</span><span>Part du paquet</span><span></span></div>
      ${p.ingredients.map((g, j) => ligneIng(s, g, i, j)).join('')}
      <div><button type="button" class="btn sec" data-act="ajout-ing" data-g="${s}" data-i="${i}">Ajouter un ingrédient</button></div>
      <small>Quantités pour ${S.contenu.personnes_base} personnes. Part du paquet : 1 = le paquet entier, 0,5 = la moitié. Elle sert au prix par personne et au nombre de paquets à acheter.</small>
    </div>
    ${champ('Dans le placard, séparés par des virgules', `${k}.placard`, texte(`${k}.placard`, p.placard.join(', ')))}
    ${champ('Étapes, une par ligne', `${k}.etapes`, `<textarea id="f-${k}.etapes" data-f="${k}.etapes" data-k="${k}.etapes">${esc(p.etapes.join('\n'))}</textarea>`)}
    <div class="acts"><button type="button" class="btn sec" data-act="replier">Replier</button>
      <button type="button" class="btn danger" data-act="suppr-plat" data-g="${s}" data-i="${i}">Supprimer ${G.ce}</button></div>
    </div></details>`;
  };

  /** Un bloc par article signalé : les prix vus, du plus souvent signalé au moins souvent (puis du plus récent). */
  const blocSignale = ([aid, rs]) => {
    const a = S.contenu.articles.find(x => x.id === aid);
    const nom = a ? `${a.nom}${a.format ? ` · ${a.format}` : ''}` : `${rs[0].article_nom}${rs[0].format ? ` · ${rs[0].format}` : ''}`;
    const parPrix = new Map();
    for (const r of rs) { const p = Number(r.prix_vu); parPrix.set(p, (parPrix.get(p) || 0) + 1); }
    const prix = [...parPrix.entries()].sort((x, y) => y[1] - x[1]);
    const magasins = [...new Set(rs.map(r => r.magasin?.trim()).filter(Boolean))];
    const mis = aCorriger.get(aid);
    return `<div class="signale-bloc">
      <p><b>${esc(nom)}</b> <span class="note">· dans la semaine : ${a ? euros(a.prix) : 'article retiré de la semaine'}</span></p>
      <p class="note">Vu ${prix.map(([p, n]) => `à ${euros(p)}${n > 1 ? ` (${n}${NB}fois)` : ''}`).join(', ')}${magasins.length ? ` · ${esc(magasins.slice(0, 6).join(', '))}${magasins.length > 6 ? '…' : ''}` : ''} · dernier signalement le ${esc(fmtDate(rs[0].created_at.slice(0, 10), { day: 'numeric', month: 'long' }))}</p>
      ${mis != null ? `<p class="ok">Prix mis à ${euros(mis)} : enregistre la semaine pour le garder.</p>` : ''}
      <div class="acts">
        ${a ? prix.slice(0, 3).map(([p]) => `<button type="button" class="btn sec" data-act="sig-mettre" data-a="${esc(aid)}" data-p="${p}"${mis === p ? ' disabled' : ''}>Mettre ${euros(p)}</button>`).join('') : ''}
        <button type="button" class="btn sec" data-act="sig-ignorer" data-a="${esc(aid)}">Ignorer</button>
      </div>
    </div>`;
  };

  const sectionSignales = () => {
    if (!signales.length) return '';
    const groupes = new Map();
    for (const r of signales) groupes.set(r.article_id, [...(groupes.get(r.article_id) || []), r]);
    return `<section><h2>Prix signalés · ${signales.length}</h2>
      <p class="note">Envoyés depuis le site ou l’app par des personnes qui ont vu un autre prix en magasin. Vérifie avant de corriger : un magasin peut avoir un prix différent des autres. « Mettre » change le prix de l’article ci-dessous ; les signalements sont classés une fois la semaine enregistrée.</p>
      ${[...groupes.entries()].map(blocSignale).join('')}
    </section>`;
  };

  const sectionPlats = s => {
    const G = GROUPES[s];
    const L = S.contenu[s];
    return `<section><h2>${G.titre} · ${L.length}</h2>
          ${G.note ? `<p class="note">${esc(G.note)}</p>` : ''}
          ${L.length ? `<div class="plats-ed">${L.map(blocPlat(s)).join('')}</div>` : ''}
          <div><button type="button" class="btn sec" data-act="ajout-plat" data-g="${s}">${G.ajout}</button></div>
        </section>`;
  };

  /** Ce que les gens voient de cette semaine. */
  const visibilite = () => {
    if (S.statut !== 'publiee') return 'Visible seulement par toi.';
    if (S.id === etat.semaine?.id) return 'Affichée sur le site et dans l’app.';
    if (aVenir(S)) return `S’affichera ${leJour(S.debut)}, après la semaine en cours.`;
    return S.fin < ceJour() ? 'Cette semaine est passée.' : 'Visible par tout le monde.';
  };

  const blocCopie = () => (!retrouvee ? '' : `<div class="alerte mt16" id="copie"><p>${icone('info', 18)}<span>${retrouvee === 'revenue'
    ? `Les modifications faites ${esc(moment(copie.quand))}, pas encore enregistrées, sont revenues.`
    : `Des modifications faites ${esc(moment(copie.quand))} sont restées sur cet appareil. La semaine a été enregistrée ailleurs depuis.`}</span></p>
    <div class="acts">${retrouvee === 'revenue' ? '' : '<button type="button" class="btn sec" data-act="copie-reprendre">Reprendre mes modifications</button>'}
      <button type="button" class="btn sec" data-act="copie-oublier">${retrouvee === 'revenue' ? 'Revenir à la version enregistrée' : 'Les oublier'}</button></div></div>`);

  const dessiner = () => {
    const c = S.contenu;
    el.innerHTML = `<div class="w page">
      <a class="back" href="admin">← Toutes les semaines</a>
      <div class="tete"><h1 tabindex="-1">Semaine ${esc(periode(S.debut, S.fin))}</h1>
      <p class="sub"><span class="statut ${S.statut}">${S.statut === 'publiee' ? 'Publiée' : 'Brouillon'}</span> ${esc(visibilite())}</p></div>
      ${blocCopie()}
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
        ${sectionSignales()}
        <section><h2>Promos et articles · ${c.articles.length}</h2>
          <p class="note">Tous les articles des recettes, en promo ou non. Laisse « Prix normal » vide pour un article qui n’est pas en promo. Un article qu’aucun dîner n’utilise apparaît seulement dans les promos.</p>
          <div class="art-t"><span>Article</span><span>Format</span><span>Rayon</span><span>Prix</span><span>Prix normal</span><span></span></div>
          ${c.articles.map(ligneArticle).join('')}
          <div><button type="button" class="btn sec" data-act="ajout-art">Ajouter un article</button></div>
        </section>
        ${SORTES.map(sectionPlats).join('')}
        <section><h2>Contrôle avant publication</h2><div id="apercu" class="boite etire"></div></section>
        <details class="json"><summary>Importer ou exporter en JSON</summary>
          <p class="note">Pour garder une copie de la semaine, ou coller une semaine préparée avec Claude.</p>
          <div class="acts"><button type="button" class="btn sec" data-act="copier-json">Copier le JSON de la semaine</button></div>
          <textarea id="json-im" aria-label="JSON à importer" placeholder="Colle ici le JSON d’une semaine"></textarea>
          <div class="acts"><button type="button" class="btn sec" data-act="importer-json">Remplacer la semaine par ce JSON</button></div>
        </details>
        <div><button type="button" class="btn danger" data-act="suppr-semaine">Supprimer cette semaine</button></div>
      </div>
      <div class="barre">
        <button type="button" class="btn ink" data-act="enregistrer" data-k="enregistrer">Enregistrer</button>
        ${S.statut === 'publiee' ? '<button type="button" class="btn sec" data-act="depublier">Dépublier</button>' : '<button type="button" class="btn" data-act="publier" data-k="publier">Publier</button>'}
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
      if (c.midis.length) {
        const M = totaux({ ...c, plats: [...c.plats, ...c.midis] }, c.personnes_base, []);
        resume += `<p class="note">Avec les ${c.midis.length} midis : <b>${euros(M.total)}</b> au lieu de ${euros(M.normal)}, pour ${c.personnes_base} personnes (${M.articles} articles).</p>
        <ul class="msgs">${platsTries({ plats: c.midis }).map(p => `<li>${esc(cap(fmtDate(p.jour, { weekday: 'short', day: 'numeric' })))} midi · ${esc(p.nom)} : <b>${euros(prixParPersonne(c, p))}</b> par personne</li>`).join('')}</ul>`;
      }
    }
    box.innerHTML = `${resume}
      ${v.erreurs.length ? `<ul class="msgs">${v.erreurs.map(m => `<li class="e">${esc(m)}</li>`).join('')}</ul>` : '<p class="ok">Aucune erreur : la semaine peut être publiée.</p>'}
      ${v.alertes.length ? `<ul class="msgs">${v.alertes.map(m => `<li class="a">${esc(m)}</li>`).join('')}</ul>` : ''}`;
    // Le bouton grisé reste actif : il mène à ce qu'il faut corriger.
    el.querySelector('[data-act=publier]')?.setAttribute('aria-disabled', v.erreurs.length > 0);
    for (const d of el.querySelectorAll('.plat-ed')) {
      const p = c[d.dataset.g][Number(d.dataset.i)];
      if (p) d.querySelector('h3').innerHTML = titrePlat(d.dataset.g, p);
    }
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
    else if (cle === 'nom' && parts.length === 3) o.nom = input.value;
    else if (cle === 'accroche') { if (input.value.trim()) o.accroche = input.value; else delete o.accroche; }
    else if (NUMERIQUES.has(cle)) { const n = nombre(input.value); o[cle] = cle === 'prix_normal' ? n : n ?? 0; }
    else if (cle === 'nom' && parts.length === 5) { if (input.value.trim()) o.nom = input.value; else delete o.nom; }
    else o[cle] = input.value;
  }

  /** Le plat a gardé son nom, à un détail près : tous les mots de son identifiant y sont encore. */
  const memeRecette = p => {
    const mots = slug(p.nom.replace(/pommes de terre/i, '$& pdt')).split('-');
    return p.id.replace(/-\d+$/, '').split('-').every(m => mots.includes(m));
  };

  // Un nouvel article ou dîner reçoit un identifiant lisible quand on quitte son nom.
  function nommer(f) {
    const parts = f.split('.');
    const c = S.contenu;
    if (parts[0] === 'articles' && parts[2] === 'nom') {
      const a = c.articles[Number(parts[1])];
      if (!a.id.startsWith('nouvel-') || !a.nom.trim()) return false;
      const ancien = a.id;
      a.id = unique(slug(a.nom), new Set(c.articles.map(x => x.id)));
      for (const p of tousLesPlats(c)) for (const g of p.ingredients) if (g.article === ancien) g.article = a.id;
      return true;
    }
    if (GROUPES[parts[0]] && parts[2] === 'nom' && parts.length === 3) {
      const p = c[parts[0]][Number(parts[1])];
      if (!p.nom.trim()) return false;
      // Un plat repris de la semaine d'avant et renommé devient une autre recette : sans nouvel identifiant, il garderait
      // la photo et les cœurs de l'ancienne. Une semaine publiée garde les siens, les listes des gens s'en servent déjà.
      if (!p.id.startsWith('nouveau-') && (S.statut === 'publiee' || memeRecette(p))) return false;
      // Un identifiant unique parmi tous les plats : les midis et les rechanges se rangent avec les dîners.
      p.id = unique(slug(p.nom), new Set(tousLesPlats(c).map(x => x.id)));
      return true;
    }
    return false;
  }

  dessiner();

  // La page sert à toutes les vues : ces deux écoutes s'arrêtent en la quittant.
  const fin = new AbortController();
  // « toggle » ne remonte pas : on l'attrape à la descente.
  el.addEventListener('toggle', e => {
    const { g, i } = e.target.dataset;
    const p = GROUPES[g] && S.contenu[g][Number(i)];
    if (p) ouverts[e.target.open ? 'add' : 'delete'](p);
  }, { capture: true, signal: fin.signal });

  // Au doigt, toucher un nombre le sélectionne : le nouveau prix remplace l'ancien sans rien effacer.
  el.addEventListener('focusin', e => {
    const n = e.target;
    if (n.inputMode !== 'decimal' || !matchMedia('(pointer: coarse)').matches) return;
    setTimeout(() => { if (document.activeElement === n) n.setSelectionRange(0, n.value.length); });
  }, { signal: fin.signal });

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
    if (e.target.dataset.photo) return envoyerPhoto(e.target);
    const f = e.target.dataset.f;
    if (!f) return;
    ecrire(f, e.target);
    marquer();
    if (f === 'debut' || f === 'fin') suivreDates();
    if (nommer(f) || f === 'debut' || f === 'fin' || /^(plats|midis|rechanges)\.\d+\.nom$/.test(f)) redessiner(); else majApercu();
  };

  el.onclick = async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const c = S.contenu;
    const i = Number(b.dataset.i);
    const j = Number(b.dataset.j);
    const s = GROUPES[b.dataset.g] ? b.dataset.g : 'plats';
    switch (b.dataset.act) {
      case 'ajout-art':
        c.articles.push({ id: `nouvel-${Math.random().toString(36).slice(2, 7)}`, nom: '', format: '', rayon: RAYONS[0], prix: 0, prix_normal: null });
        marquer(); dessiner();
        el.querySelector(`[data-k="articles.${c.articles.length - 1}.nom"]`)?.focus();
        return;
      case 'suppr-art': {
        const a = c.articles[i];
        const utilise = tousLesPlats(c).some(p => p.ingredients.some(g => g.article === a.id));
        if (utilise && !(await confirmer({ titre: 'Supprimer cet article ?', texte: `« ${a.nom} » est utilisé dans un plat : l’ingrédient restera à compléter.`, ok: 'Supprimer', danger: true }))) return;
        c.articles.splice(i, 1);
        marquer(); return redessiner();
      }
      case 'ajout-plat': {
        const G = GROUPES[s];
        c[s].push({ id: `nouveau-${Math.random().toString(36).slice(2, 7)}`, ...(G.jour ? { jour: jourLibre(s) } : {}), nom: '', minutes: G.minutes, image: 'img/plats/assiette.svg', teinte: '#F2F4EF', tags: [], ingredients: [{ article: '', q: 0, u: 'g', part: 0 }], placard: [], etapes: [] });
        ouverts.add(c[s].at(-1));
        marquer(); dessiner();
        el.querySelector(`[data-k="${s}.${c[s].length - 1}.nom"]`)?.focus();
        return;
      }
      case 'suppr-plat':
        if (!(await confirmer({ titre: `Supprimer ${GROUPES[s].ce} ?`, texte: c[s][i].nom || 'Plat sans nom', ok: 'Supprimer', danger: true }))) return;
        c[s].splice(i, 1);
        marquer(); return redessiner();
      case 'replier': {
        const d = b.closest('.plat-ed');
        d.open = false;
        d.querySelector('summary').focus({ preventScroll: true });
        return d.scrollIntoView({ block: 'nearest' });
      }
      case 'choisir-photo':
        el.querySelector(`[data-photo="${s}.${i}"]`)?.click();
        return;
      case 'suppr-photo':
        delete c[s][i].photo;
        marquer(); redessiner();
        toast('Photo retirée. Enregistre la semaine pour que le changement soit visible.');
        return;
      case 'sig-mettre': {
        const a = c.articles.find(x => x.id === b.dataset.a);
        const p = Number(b.dataset.p);
        if (!a || !(p > 0)) return;
        a.prix = p;
        aCorriger.set(a.id, p);
        marquer(); redessiner();
        toast(`Prix de « ${a.nom} » mis à ${euros(p)}. Enregistre la semaine pour le garder.`);
        return;
      }
      case 'sig-ignorer': {
        const ids = signales.filter(r => r.article_id === b.dataset.a).map(r => r.id);
        if (!ids.length) return;
        b.disabled = true;
        const { error: err } = await supa.from('signalements').update({ statut: 'ignore', traite_le: new Date().toISOString() }).in('id', ids);
        if (err) { b.disabled = false; return toast(traduire(err)); }
        signales = signales.filter(r => r.article_id !== b.dataset.a);
        aCorriger.delete(b.dataset.a);
        redessiner();
        toast(ids.length > 1 ? 'Signalements ignorés.' : 'Signalement ignoré.');
        return;
      }
      case 'ajout-ing':
        c[s][i].ingredients.push({ article: '', q: 0, u: 'g', part: 0 });
        marquer(); return redessiner();
      case 'suppr-ing':
        c[s][i].ingredients.splice(j, 1);
        marquer(); return redessiner();
      case 'enregistrer':
        b.disabled = true;
        try { await enregistrer(); toast('Semaine enregistrée.'); } catch (err) { toast(messageBase(err)); }
        b.disabled = false;
        return;
      case 'publier': {
        if (controle().erreurs.length) {
          el.querySelector('#apercu').scrollIntoView({ block: 'center' });
          return toast('Corrige d’abord les points en rouge.');
        }
        if (!(await confirmer({ titre: 'Publier cette semaine ?', texte: S.debut > ceJour() && etat.semaine?.fin >= ceJour()
          ? `Elle s’affichera ${leJour(S.debut)}, sur le site et dans l’app, quand la semaine en cours sera finie.`
          : 'Elle sera visible par tout le monde, sur le site et dans l’app.', ok: 'Publier' }))) return;
        try {
          await enregistrer();
          await ecrireBase({ statut: 'publiee', publiee_le: new Date().toISOString() });
          S.statut = 'publiee';
          await rafraichirSite();
          toast(aVenir(S) ? `Semaine publiée. Elle s’affichera ${leJour(S.debut)}.` : 'Semaine publiée.');
          redessiner();
        } catch (err) { toast(messageBase(err)); }
        return;
      }
      case 'depublier': {
        if (!(await confirmer({ titre: 'Dépublier cette semaine ?', texte: 'Elle disparaîtra du site et de l’app, sans être effacée.', ok: 'Dépublier' }))) return;
        try { await ecrireBase({ statut: 'brouillon' }); } catch (err) { return toast(messageBase(err)); }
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
        garder(COPIE(id), null);
        await rafraichirSite();
        toast('Semaine supprimée.');
        return naviguer('/admin', { remplacer: true });
      }
      case 'copie-reprendre':
        reprendreCopie();
        calage = { debut: S.debut, fin: S.fin };
        retrouvee = '';
        marquer(); dessiner();
        return toast('Tes modifications sont revenues. Enregistre la semaine pour les garder.');
      case 'copie-oublier':
        if (retrouvee === 'revenue') {
          if (!(await confirmer({ titre: 'Revenir à la version enregistrée ?', texte: 'Tout ce que tu as changé depuis le dernier enregistrement sera perdu.', ok: 'Revenir', danger: true }))) return;
          Object.assign(S, { debut: data.debut, fin: data.fin, contenu: normaliser(structuredClone(data.contenu)) });
          calage = { debut: S.debut, fin: S.fin };
          aCorriger.clear();
          ouverts.clear();
          modifie = false;
        }
        retrouvee = '';
        if (!modifie) garder(COPIE(id), null);
        return dessiner();
      case 'copier-json': {
        const json = JSON.stringify({ debut: S.debut, fin: S.fin, ...aEnregistrer(S.contenu) }, null, 2);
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
        calage = { debut: S.debut, fin: S.fin };
        marquer(); dessiner();
        toast('JSON importé : vérifie le contrôle, puis enregistre.');
        return;
      }
    }
  };

  /** Prépare la photo choisie, l'envoie dans le dossier « plats » et la rattache au plat (à enregistrer ensuite). */
  async function envoyerPhoto(input) {
    const [s, i] = input.dataset.photo.split('.');
    const p = GROUPES[s] && S.contenu[s][Number(i)];
    const fichier = input.files?.[0];
    input.value = '';
    if (!p || !fichier) return;
    if (fichier.size > 40e6) return toast('Cette image est trop lourde : 40 Mo au plus.');
    const bouton = el.querySelector(`[data-act=choisir-photo][data-g="${s}"][data-i="${i}"]`);
    if (bouton) { bouton.disabled = true; bouton.textContent = 'Envoi…'; }
    try {
      const blob = await preparerPhoto(fichier);
      const nom = (slug(p.nom) || p.id || 'plat').slice(0, 60);
      const chemin = `${S.id}/${nom}-${Date.now().toString(36)}.jpg`;
      const { error: err } = await supa.storage.from(PHOTOS).upload(chemin, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (err) throw err;
      p.photo = supa.storage.from(PHOTOS).getPublicUrl(chemin).data.publicUrl;
      marquer(); redessiner();
      toast('Photo envoyée. Enregistre la semaine pour la garder.');
    } catch (err) {
      toast(MESSAGES_PHOTO[err?.message] || traduire(err));
      if (bouton) { bouton.disabled = false; bouton.textContent = p.photo ? 'Changer la photo' : 'Ajouter une photo'; }
    }
  }

  /** Change la semaine dans la base. Sans ligne touchée (connexion expirée, semaine effacée), Supabase ne signale pas d'erreur : on le vérifie. */
  async function ecrireBase(champs) {
    const { data: ecrite, error: err } = await supa.from('semaines').update(champs).eq('id', S.id).select('updated_at').maybeSingle();
    if (err) throw err;
    if (!ecrite) throw { code: 'sans-effet' };
    S.updated_at = ecrite.updated_at;
    if (modifie) garderCopie();
  }

  async function enregistrer() {
    const envoyee = version(S);
    await ecrireBase({ debut: S.debut, fin: S.fin, contenu: aEnregistrer(S.contenu) });
    retrouvee = '';
    el.querySelector('#copie')?.remove();
    // Ce qui a été tapé pendant l'envoi reste à enregistrer.
    if (version(S) !== envoyee) marquer();
    else {
      modifie = false;
      garder(COPIE(id), null);
      etatSauve(`Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
    }
    if (!aCorriger.size) return;
    const ids = signales.filter(r => aCorriger.has(r.article_id)).map(r => r.id);
    const { error: e2 } = await supa.from('signalements').update({ statut: 'corrige', traite_le: new Date().toISOString() }).in('id', ids);
    if (e2) { toast('Semaine enregistrée, mais les prix signalés n’ont pas pu être classés. Réessaie plus tard.'); return; }
    signales = signales.filter(r => !aCorriger.has(r.article_id));
    aCorriger.clear();
    redessiner();
  }

  async function rafraichirSite() {
    try { await chargerSemaine(); await chargerListe(); } catch { /* le site se remettra à jour au prochain chargement */ }
  }

  surQuitter(async () => {
    if (!modifie) return true;
    const oui = await confirmer({ titre: 'Quitter sans enregistrer ?', texte: 'Tes modifications de cette semaine seront perdues.', ok: 'Quitter', danger: true });
    if (oui) garder(COPIE(id), null);
    return oui;
  });
  const avantDepart = e => { if (modifie) { e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', avantDepart);
  return () => { removeEventListener('beforeunload', avantDepart); fin.abort(); };
}
