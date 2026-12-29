// Calculs de l'onglet « Mes stats » du profil éducateur (fonctions pures, aucun appel Supabase).
// Tests : tests/statsEducateur.test.js. Les bilans par équipe viennent de statsSaison.bilanSaisonEquipe.
import { resultatMatch } from './resultatMatch.js'

const pct = (n, total) => (total > 0 ? Math.round(n / total * 100) : null)
const moy2 = (n, total) => (total > 0 ? Number((n / total).toFixed(2)) : null)
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v))

// Matchs exploitables pour une série : score complet ET date. Triés du plus ancien au plus récent
// (date, puis id). Un match sans score ne casse pas une série : il est simplement ignoré.
export const matchsOrdonnes = (matchs) => (matchs || [])
  .filter(m => m && m.date && resultatMatch(m) !== null)
  .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id ?? '').localeCompare(String(b.id ?? '')))

// Plus longue suite de victoires consécutives (tirs au but gagnés = victoire, comme dans le bilan).
export const serieVictoires = (matchs) => {
  let meilleure = 0, courante = 0
  matchsOrdonnes(matchs).forEach(m => {
    courante = resultatMatch(m) === 'V' ? courante + 1 : 0
    if (courante > meilleure) meilleure = courante
  })
  return meilleure
}

// Plus longue suite de matchs sans but encaissé.
export const serieSansEncaisser = (matchs) => {
  let meilleure = 0, courante = 0
  matchsOrdonnes(matchs).forEach(m => {
    courante = num(m.score_eux) === 0 ? courante + 1 : 0
    if (courante > meilleure) meilleure = courante
  })
  return meilleure
}

// Plus large victoire au temps réglementaire (écart de buts > 0). À égalité, la plus récente.
export const plusLargeVictoire = (matchs) => {
  let meilleure = null
  matchsOrdonnes(matchs).forEach(m => {
    const nous = num(m.score_nous), eux = num(m.score_eux)
    if (nous === null || eux === null || nous <= eux) return
    const ecart = nous - eux
    if (!meilleure || ecart >= meilleure.ecart) meilleure = { ecart, nous, eux, date: m.date }
  })
  return meilleure
}

// Records affichés : un record qui ne peut pas être calculé vaut null (la carte correspondante n'est pas montrée).
export const recordsEducateur = ({ matchs, nbSaisonsArchivees = 0 }) => {
  const serieV = serieVictoires(matchs)
  const serieCS = serieSansEncaisser(matchs)
  return {
    serieVictoires: serieV > 0 ? serieV : null,
    plusLargeVictoire: plusLargeVictoire(matchs),
    serieSansEncaisser: serieCS > 0 ? serieCS : null,
    saisonsArchivees: nbSaisonsArchivees,
  }
}

// Additionne des bilans (une équipe, une saison chacun) en gardant les effectifs bruts :
// la barre V/N/D, les cases de buts et la présence se calculent sur les totaux, jamais sur des pourcentages.
export const cumulerCompteurs = (bilans) => {
  const t = (bilans || []).reduce((a, b) => ({
    matchs: a.matchs + (b.matchs || 0), nbV: a.nbV + (b.nbV || 0), nbN: a.nbN + (b.nbN || 0), nbD: a.nbD + (b.nbD || 0),
    butsMarques: a.butsMarques + (b.butsMarques || 0), butsEncaisses: a.butsEncaisses + (b.butsEncaisses || 0),
    presents: a.presents + (b.presents || 0), nbPresences: a.nbPresences + (b.nbPresences || 0),
  }), { matchs: 0, nbV: 0, nbN: 0, nbD: 0, butsMarques: 0, butsEncaisses: 0, presents: 0, nbPresences: 0 })
  return {
    ...t,
    pctV: pct(t.nbV, t.matchs), pctN: pct(t.nbN, t.matchs), pctD: pct(t.nbD, t.matchs),
    butsMarquesParMatch: moy2(t.butsMarques, t.matchs), butsEncaissesParMatch: moy2(t.butsEncaisses, t.matchs),
    difference: t.butsMarques - t.butsEncaisses,
    presence: pct(t.presents, t.nbPresences),
  }
}

// Largeurs (en %) des trois parties de la barre V/N/D : proportionnelles au nombre réel de matchs.
// Aucun match : aucune barre (null).
export const largeursVND = ({ nbV, nbN, nbD }) => {
  const total = (nbV || 0) + (nbN || 0) + (nbD || 0)
  if (!total) return null
  return { v: (nbV / total) * 100, n: (nbN / total) * 100, d: (nbD / total) * 100 }
}

// « 14 victoires · 70 % » : accord du pluriel, pourcentage calculé.
export const libelleResultat = (nombre, total, singulier, pluriel) =>
  `${nombre} ${nombre > 1 ? pluriel : singulier} · ${pct(nombre, total) ?? 0} %`

// Les quatre grands chiffres de la carte (valeur null = non disponible).
export const chiffresCarte = (c) => [
  { cle: 'matchs', label: 'Matchs', valeur: c.matchs },
  { cle: 'victoires', label: 'Victoires', valeur: c.pctV, unite: ' %' },
  { cle: 'buts', label: 'Buts / match', valeur: c.butsMarquesParMatch },
  { cle: 'presence', label: 'Présence', valeur: c.presence, unite: ' %' },
]

// Périmètre choisi sur la carte : 'carriere' = toutes les saisons, sinon une saison précise.
// Renvoie les bilans par équipe correspondants (pour cumulerCompteurs) et le texte de la saison.
export const bilansDuPerimetre = (saisons, perimetre) => {
  const liste = saisons || []
  const retenues = perimetre === 'carriere' ? liste : liste.filter(s => s.saison === perimetre)
  return retenues.flatMap(s => s.equipes.map(e => e.bilan))
}

// Périmètre proposé au départ : la saison en cours, sinon la plus récente, sinon la carrière.
export const perimetreParDefaut = (saisons) => {
  const liste = saisons || []
  return (liste.find(s => s.enCours) || liste[0])?.saison || 'carriere'
}

// Équipes à montrer pour une saison : celles qui ont des données, plus les équipes actuelles
// de l'éducateur qui n'ont encore ni match ni séance (bilan vide). `equipesActuelles` : [{ id, nom, club }].
// Les équipes actuelles ne sont ajoutées que pour la saison en cours.
export const equipesDeLaSaison = (saison, equipesActuelles = []) => {
  if (!saison) return []
  const presentes = new Set(saison.equipes.map(e => String(e.id)))
  const absentes = saison.enCours
    ? equipesActuelles.filter(e => !presentes.has(String(e.id))).map(e => ({ id: e.id, nom: e.nom, club: e.club || null, bilan: null, connue: true }))
    : []
  return [...saison.equipes, ...absentes]
}
