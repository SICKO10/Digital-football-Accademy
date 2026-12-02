// Classement complet d'une poule (fiche de causerie, colonne jsonb causeries.classement_poule).
// Forme enregistrée :
// { maj: 'YYYY-MM-DD', source: 'scan' | 'colle' | 'manuel', nous: index|null, adversaire: index|null,
//   lignes: [{ rang, equipe, pts, j, g, n, p, bp, bc, incertain }] }
// Fonctions pures (aucun accès réseau) : lecture du texte collé, repérage des équipes, nettoyage.

// Nom comparable : sans accents, sans majuscules, sans ponctuation, espaces simplifiés.
export const nomComparable = (t) =>
  (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()

// Mots qui ne distinguent pas un club d'un autre (sigles, catégories, « football »...).
const MOTS_NEUTRES = new Set([
  'fc', 'f', 'c', 'as', 'us', 'ac', 'ca', 'sc', 'os', 'o', 'cs', 'ao', 'es', 'fa', 'asc', 'usc',
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'd', 'l', 's',
  'football', 'foot', 'club', 'olympique', 'olympic', 'sporting', 'sport', 'sports', 'association',
])

// Mots qui distinguent l'équipe : « AS CANNES U18 » → [cannes], « C.A. DIGNE 04 F. » → [digne].
function motsClesEquipe(nom) {
  const brut = nomComparable(nom).split(' ').filter(Boolean)
  const cles = brut.filter(m => !MOTS_NEUTRES.has(m) && !/^u\d{1,2}$/.test(m) && !/^\d+$/.test(m))
  return cles.length ? cles : brut
}

// Deux mots proches : « digne » et « dignes » (l'un commence par l'autre, 4 lettres au moins).
const motsProches = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

function scoreNom(nomCherche, nomLigne) {
  const a = motsClesEquipe(nomCherche), b = motsClesEquipe(nomLigne)
  if (!a.length || !b.length) return 0
  const communs = a.filter(m => b.some(x => motsProches(m, x))).length
  if (!communs) return 0
  // Part des mots du nom le plus court retrouvés, pénalisée si l'autre nom a beaucoup de mots en plus.
  return communs / Math.max(a.length, b.length) + 0.01 * communs
}

// Index de la ligne qui correspond le mieux à un nom, ou null (aucune, ou deux lignes à égalité).
export function trouverEquipe(lignes, nom) {
  if (!nom || !Array.isArray(lignes)) return null
  let meilleur = 0, idx = null, egalite = false
  lignes.forEach((l, i) => {
    const s = scoreNom(nom, l.equipe)
    if (s > meilleur + 1e-9) { meilleur = s; idx = i; egalite = false }
    else if (s > 0 && Math.abs(s - meilleur) < 1e-9) egalite = true
  })
  return egalite ? null : idx
}

const entierOuNull = (v) => {
  if (v === '' || v == null) return null
  const n = parseInt(String(v).replace(/[−–]/g, '-'), 10)
  return Number.isFinite(n) ? n : null
}

// ─── Lecture du texte collé ────────────────────────────────────────────────
// Colonnes possibles (le site de la FFF en a 10 ; d'autres sites en ont moins).
// La disposition est reconnue toute seule par la cohérence des chiffres :
// joués = gagnés + nuls + perdus (+ forfaits) et différence = buts pour - buts contre.
const DISPOSITIONS = [
  ['pts', 'j', 'g', 'n', 'p', 'f', 'pbo', 'bp', 'bc', 'diff'],
  ['pts', 'j', 'g', 'n', 'p', 'f', 'bp', 'bc', 'diff'],
  ['pts', 'j', 'g', 'n', 'p', 'bp', 'bc', 'diff'],
  ['pts', 'j', 'g', 'n', 'p', 'bp', 'bc'],
]

const estEntier = (s) => /^[-−–+]?\d+$/.test(s)
const versEntier = (s) => parseInt(s.replace(/[−–]/g, '-'), 10)

function lireStats(nombres, disposition) {
  if (nombres.length < disposition.length) return null
  const o = {}
  disposition.forEach((cle, i) => { o[cle] = nombres[i] })
  return o
}

// Les chiffres d'une ligne sont-ils cohérents entre eux ?
function coherent(s) {
  if (!s) return false
  if (s.j !== s.g + s.n + s.p + (s.f || 0)) return false
  if (s.diff != null && s.diff !== s.bp - s.bc) return false
  return true
}

function versLigne(rang, equipe, s) {
  return {
    rang, equipe: equipe.replace(/\s+/g, ' ').trim(),
    pts: s.pts, j: s.j, g: s.g, n: s.n, p: s.p, bp: s.bp, bc: s.bc,
    incertain: !coherent(s),
  }
}

// Disposition la plus cohérente pour l'ensemble du tableau (en cas d'égalité : la plus longue).
function choisirDisposition(essais) {
  let meilleure = null, meilleurScore = -1
  for (const d of DISPOSITIONS) {
    const score = essais(d)
    if (score > meilleurScore) { meilleure = d; meilleurScore = score }
  }
  return meilleurScore > 0 ? meilleure : null
}

// Stratégie 1 : une cellule par case (tabulations ou retours à la ligne), comme une copie du site de la FFF.
// Le texte est une suite de cellules ; chaque nom d'équipe est une cellule non numérique ;
// les chiffres entre deux noms = les stats de l'équipe qui précède, puis le rang (et la flèche de
// progression) de l'équipe qui suit.
function lireParCellules(texte) {
  const cellules = texte.split(/[\t\n\r]+/).map(c => c.trim())
    .filter(c => c && c.toLowerCase() !== 'undefined' && c.toLowerCase() !== 'null')
  // En-tête : tout ce qui précède le premier chiffre de rang qui est suivi d'un nom.
  const noms = []
  const segments = [] // segments[i] = chiffres avant le nom i ; segments[noms.length] = chiffres après le dernier nom
  let courant = []
  for (const c of cellules) {
    if (estEntier(c)) courant.push(versEntier(c))
    else {
      if (/^(pr\.?|equipe|équipe|pts|j\.?|g\.?|n\.?|p\.?|f\.?|p\/bo\.?|bp\.?|bc\.?|diff\.?|serie en cours|série en cours|classement|pos\.?|rang)$/i.test(c)) continue
      noms.push(c); segments.push(courant); courant = []
    }
  }
  segments.push(courant)
  if (!noms.length) return []

  const construire = (disposition, avecLignes) => {
    let ok = 0
    const lignes = []
    for (let i = 0; i < noms.length; i++) {
      const apres = segments[i + 1]
      const stats = lireStats(apres, disposition)
      const rang = i === 0 ? (segments[0][0] ?? 1) : (segments[i].slice(disposition.length)[0] ?? i + 1)
      // Les chiffres de trop après les stats ne peuvent être que le rang et la progression de l'équipe suivante :
      // une disposition trop courte (qui laisserait des colonnes non lues) est écartée.
      const reste = apres.length - disposition.length
      const resteOk = i === noms.length - 1 ? reste === 0 : reste >= 0 && reste <= 2
      if (stats && resteOk && coherent(stats)) ok++
      if (avecLignes && stats) lignes.push(versLigne(rang, noms[i], stats))
      else if (avecLignes) lignes.push({ rang, equipe: noms[i], pts: null, j: null, g: null, n: null, p: null, bp: null, bc: null, incertain: true })
    }
    return avecLignes ? lignes : ok
  }
  const disposition = choisirDisposition(d => construire(d, false))
  if (!disposition) return []
  return construire(disposition, true)
}

// Stratégie 2 : une ligne par équipe, tout sur la même ligne séparée par des espaces
// (« 1 HYERES F.C. 18 8 6 0 2 0 0 21 11 10 »). Les chiffres des stats sont pris en fin de ligne ;
// un chiffre qui fait partie du nom (« GAP FOOT 05 ») reste dans le nom.
function lireParLignes(texte) {
  const lignesBrutes = texte.split(/\r?\n/).map(l => l.replace(/\bundefined\b/gi, ' ').trim()).filter(Boolean)
  const candidates = lignesBrutes.map(l => l.split(/\s+/)).filter(m => m.length >= 8)
  if (!candidates.length) return []

  const decouper = (mots, disposition) => {
    let fin = mots.length
    while (fin > 0 && /^[A-Za-z•●○▲▼↑↓-]$/.test(mots[fin - 1]) && !estEntier(mots[fin - 1])) fin-- // série V N D
    const k = disposition.length
    const nombres = []
    let i = fin - 1
    while (i >= 0 && nombres.length < k && estEntier(mots[i])) { nombres.unshift(versEntier(mots[i])); i-- }
    if (nombres.length < k) return null
    let debut = 0
    let rang = null
    if (estEntier(mots[0])) { rang = versEntier(mots[0]); debut = 1 }
    // Progression éventuelle juste après le rang : « ▲1 » ou un petit chiffre seul suivi du nom.
    if (debut <= i && /^[▲▼↑↓⬆⬇]\d*$/.test(mots[debut])) debut++
    else if (rang != null && debut < i && estEntier(mots[debut]) && mots[debut].length <= 2 && !estEntier(mots[debut + 1])) debut++
    const nom = mots.slice(debut, i + 1).join(' ')
    if (!nom) return null
    return { rang, nom, stats: lireStats(nombres, disposition) }
  }
  const disposition = choisirDisposition(d => candidates.filter(m => { const r = decouper(m, d); return r && coherent(r.stats) }).length)
  if (!disposition) return []
  const lignes = []
  for (const m of candidates) {
    const r = decouper(m, disposition)
    if (r) lignes.push(versLigne(r.rang ?? lignes.length + 1, r.nom, r.stats))
  }
  return lignes
}

// Texte collé → { lignes, avertissement }. Jamais d'exception.
export function lireClassementColle(texte) {
  const t = (texte || '').replace(/\u00a0/g, ' ')
  if (!t.trim()) return { lignes: [], avertissement: 'Rien à lire : colle le classement dans la zone.' }
  let lignes = lireParCellules(t)
  // La lecture par cellules est préférée ; si elle ne trouve rien de cohérent, on essaie ligne par ligne.
  if (!lignes.length || lignes.every(l => l.incertain)) {
    const parLignes = lireParLignes(t)
    if (parLignes.length && parLignes.filter(l => !l.incertain).length >= lignes.filter(l => !l.incertain).length) lignes = parLignes
  }
  if (!lignes.length) return { lignes: [], avertissement: "Ce texte n'a pas pu être lu comme un classement. Copie le tableau entier depuis la page (avec les chiffres), ou utilise la capture d'écran." }
  // Rangs : si les rangs lus ne sont pas 1, 2, 3... on garde l'ordre du texte.
  const rangsOk = lignes.every((l, i) => l.rang === i + 1)
  if (!rangsOk) lignes = lignes.map((l, i) => ({ ...l, rang: i + 1 }))
  const douteuses = lignes.filter(l => l.incertain).length
  return {
    lignes,
    avertissement: douteuses ? `${douteuses} ligne${douteuses > 1 ? 's' : ''} à relire (chiffres qui ne s'additionnent pas).` : '',
  }
}

// ─── Fiche ↔ tableau ───────────────────────────────────────────────────────
// Nettoie un classement (ancien format, texte JSON, valeurs douteuses) ; null si rien d'exploitable.
export function lireClassementPoule(brut) {
  let c = brut
  if (typeof c === 'string') { try { c = JSON.parse(c) } catch { return null } }
  if (!c || typeof c !== 'object' || !Array.isArray(c.lignes) || !c.lignes.length) return null
  return {
    maj: c.maj || null,
    source: c.source || 'manuel',
    nous: Number.isInteger(c.nous) ? c.nous : null,
    adversaire: Number.isInteger(c.adversaire) ? c.adversaire : null,
    lignes: c.lignes.map((l, i) => ({
      rang: entierOuNull(l.rang) ?? i + 1,
      equipe: String(l.equipe || '').trim(),
      pts: entierOuNull(l.pts), j: entierOuNull(l.j), g: entierOuNull(l.g), n: entierOuNull(l.n), p: entierOuNull(l.p),
      bp: entierOuNull(l.bp), bc: entierOuNull(l.bc),
      incertain: !!l.incertain,
    })),
  }
}

// Classement prêt à enregistrer : lignes vides retirées, indices nous/adversaire remis d'aplomb.
export function preparerPourEnregistrement(cl) {
  const propre = lireClassementPoule(cl)
  if (!propre) return null
  const lignes = propre.lignes.filter(l => l.equipe)
  if (!lignes.length) return null
  const reindexe = (idx) => {
    if (idx == null) return null
    const cible = propre.lignes[idx]
    const nouveau = cible ? lignes.indexOf(cible) : -1
    return nouveau >= 0 ? nouveau : null
  }
  return { ...propre, nous: reindexe(propre.nous), adversaire: reindexe(propre.adversaire), lignes }
}

// Champs de la fiche (rang, points, buts) tirés des deux lignes repérées.
export function champsDepuisClassement(cl) {
  const out = {}
  const remplir = (prefixe, l) => {
    if (!l) return
    if (l.rang != null) out[`${prefixe}_classement`] = String(l.rang)
    if (l.pts != null) out[`${prefixe}_points`] = String(l.pts)
    if (l.bp != null) out[`${prefixe}_buts_pour`] = String(l.bp)
    if (l.bc != null) out[`${prefixe}_buts_contre`] = String(l.bc)
  }
  remplir('notre', cl?.lignes?.[cl.nous])
  remplir('adversaire', cl?.lignes?.[cl.adversaire])
  return out
}

// Repère nos deux équipes dans un tableau tout juste lu.
export function reperer(lignes, nomNous, nomAdversaire) {
  const nous = trouverEquipe(lignes, nomNous)
  let adversaire = trouverEquipe(lignes, nomAdversaire)
  if (adversaire === nous) adversaire = null
  return { nous, adversaire }
}

export const differenceButs = (l) => (l.bp != null && l.bc != null ? l.bp - l.bc : null)
