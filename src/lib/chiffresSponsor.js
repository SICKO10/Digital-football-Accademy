// Aides d'affichage des chiffres d'un partenariat sponsor (blocs 13 et 14).
// La base calcule tout (stats_partenariat, stats_comparaison_clubs,
// export_passages_partenariat) ; ici on ne fait qu'afficher et mettre en forme.

export const PERIODES = [
  { code: '30j', label: '30 jours' },
  { code: '6m', label: '6 mois' },
  { code: '12m', label: '12 mois' },
  { code: 'saison', label: 'Saison en cours' },
  { code: 'contrat', label: 'Depuis le début du contrat' },
  { code: 'libre', label: 'Dates libres' },
]

// La comparaison refuse « contrat » : chaque club a son propre contrat.
export const PERIODES_COMPARAISON = PERIODES.filter(p => p.code !== 'contrat')

// Nombre d'adhérents : jamais exact. « Moins de 5 », sinon une tranche de 5.
export function libelleAdherents(stats) {
  if (!stats) return ''
  if (stats.adherents_moins_de_5) return 'Moins de 5'
  const bas = Number(stats.adherents_au_moins)
  if (!Number.isFinite(bas)) return ''
  return `Entre ${bas} et ${bas + 4}`
}

export function formatRatio(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '-'
  return v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

// '2026-03' -> 'mars 26'
export function libelleMois(yyyyMm) {
  const m = /^(\d{4})-(\d{2})$/.exec(yyyyMm || '')
  if (!m) return ''
  return `${MOIS_COURTS[Number(m[2]) - 1] || ''} ${m[1].slice(2)}`
}

// Une cellule texte qui commence par = + - @ (ou tabulation, retour chariot)
// serait lue comme une formule par un tableur : on la neutralise. Les noms de
// club et d'entreprise sont saisis par des utilisateurs.
export function neutraliserCellule(valeur) {
  const t = String(valeur ?? '')
  return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t
}

function cellule(valeur) {
  const t = neutraliserCellule(valeur)
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

function nombreFr(n) {
  if (n == null) return ''
  const v = Number(n)
  return Number.isFinite(v) ? String(v).replace('.', ',') : ''
}

const LIBELLE_REMISE = { aucune: 'Sans remise', pourcentage: 'Pourcentage', montant: 'Montant' }

// CSV français : séparateur « ; », virgule décimale, BOM pour Excel.
// Une ligne par achat, ni adhérent ni vendeur (la base ne les renvoie pas).
export function construireCsv(lignes) {
  const entetes = ['Jour', 'Heure', 'Club', 'Entreprise', 'Saison', 'Montant (€)', 'Remise (€)', 'Encaissé (€)', 'Annulé', 'Type de remise', 'Valeur de la remise']
  const corps = (lignes || []).map(l => [
    cellule(l.jour),
    cellule(l.heure),
    cellule(l.club_nom),
    cellule(l.entreprise),
    cellule(l.saison),
    nombreFr(l.montant),
    nombreFr(l.remise),
    nombreFr(l.encaisse),
    l.annule ? 'oui' : 'non',
    cellule(LIBELLE_REMISE[l.type_remise] || ''),
    nombreFr(l.valeur),
  ].join(';'))
  return '﻿' + [entetes.join(';'), ...corps].join('\r\n') + '\r\n'
}

// Audience du bandeau (affichages et clics), un mois par ligne. Même séparateur et
// mêmes règles que l'export des achats.
export function construireCsvAudience(audience, entreprise, club) {
  const entetes = ['Mois', 'Club', 'Entreprise', 'Affichages', 'Clics']
  const corps = (audience?.par_mois || []).map(m => [
    cellule(m.mois),
    cellule(club),
    cellule(entreprise),
    nombreFr(m.affichages),
    nombreFr(m.clics),
  ].join(';'))
  const total = ['Total', cellule(club), cellule(entreprise), nombreFr(audience?.affichages), nombreFr(audience?.clics)].join(';')
  const note = audience?.affichages_depuis ? `Affichages comptés depuis le ${audience.affichages_depuis}` : 'Aucun affichage compté pour le moment'
  return '﻿' + [entetes.join(';'), ...corps, total, cellule(note)].join('\r\n') + '\r\n'
}

export function nomFichierCsvAudience(entreprise, club, debut, fin) {
  return nomFichierCsv(entreprise, club, debut, fin).replace(/^achats_/, 'audience_')
}

// Taux de clic : « 3,2 % », ou un tiret quand rien n'a encore été compté.
export function formatTauxClic(n) {
  const v = Number(n)
  if (n == null || !Number.isFinite(v)) return '-'
  return `${v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
}

// Nom de fichier sans caractère risqué.
export function nomFichierCsv(entreprise, club, debut, fin) {
  const net = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30)
  return ['achats', net(entreprise), net(club), debut, fin].filter(Boolean).join('_') + '.csv'
}

export function telechargerCsv(contenu, nom) {
  const blob = new Blob([contenu], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ── Accueil sponsor (PLAN-dashboards-avantages.md, bloc 2) ──────────────────
// Les chiffres du mois viennent de stats_comparaison_clubs (une ligne par club),
// qu'on additionne ici ; la série des 12 mois vient de stats_partenariat '12m'.

const deuxChiffres = n => String(n).padStart(2, '0')
const isoLocal = d => `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`

// Mois en cours (du 1er à aujourd'hui) et mois précédent sur la MÊME période
// (du 1er au même jour, borné à la fin du mois), pour comparer à date égale.
export function bornesMois(date = new Date()) {
  const a = date.getFullYear()
  const m = date.getMonth()
  const finPrecedent = new Date(a, m, 0)
  const jourComparable = Math.min(date.getDate(), finPrecedent.getDate())
  return {
    courant: { debut: isoLocal(new Date(a, m, 1)), fin: isoLocal(date) },
    precedent: { debut: isoLocal(new Date(a, m - 1, 1)), fin: isoLocal(new Date(a, m - 1, jourComparable)) },
    jourComparable,
  }
}

// Saison en cours : de juillet à juin (« 2026-2027 »).
export function saisonEnCours(date = new Date()) {
  const a = date.getFullYear()
  return date.getMonth() >= 6 ? `${a}-${a + 1}` : `${a - 1}-${a}`
}

// Additionne les lignes « une par club ».
export function totalClubs(lignes) {
  const liste = Array.isArray(lignes) ? lignes : []
  const ca = liste.reduce((s, l) => s + (Number(l.ca) || 0), 0)
  const remises = liste.reduce((s, l) => s + (Number(l.remises) || 0), 0)
  const achats = liste.reduce((s, l) => s + (Number(l.passages) || 0), 0)
  return { ca, remises, achats, panier: achats > 0 ? ca / achats : null }
}

// Écart en % entre deux valeurs ; null s'il n'y a rien à comparer.
export function ecartPourcent(actuel, precedent) {
  const p = Number(precedent)
  if (!Number.isFinite(p) || p <= 0) return null
  return Math.round(((Number(actuel) - p) / p) * 100)
}

// Série des 12 derniers mois (le mois en cours en dernier), tous clubs additionnés.
// listes : un tableau par club, chacun étant le par_mois de stats_partenariat.
export function serie12Mois(listes, date = new Date()) {
  const serie = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(date.getFullYear(), date.getMonth() - i, 1)
    serie.push({ mois: `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}`, ca: 0, remises: 0, passages: 0 })
  }
  const index = new Map(serie.map(s => [s.mois, s]))
  for (const liste of listes || []) {
    for (const m of Array.isArray(liste) ? liste : []) {
      const cible = index.get(m?.mois)
      if (!cible) continue
      cible.ca += Number(m.ca) || 0
      cible.remises += Number(m.remises) || 0
      cible.passages += Number(m.passages) || 0
    }
  }
  return serie
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

// « Aujourd'hui, 12 h 41 », « Hier, 17 h 52 », « Lundi, 18 h 12 ».
export function libelleQuand(iso, maintenant = new Date()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const jour = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const ecart = Math.round((jour(maintenant) - jour(d)) / 86400000)
  const heure = `${d.getHours()} h ${deuxChiffres(d.getMinutes())}`
  if (ecart <= 0) return `Aujourd’hui, ${heure}`
  if (ecart === 1) return `Hier, ${heure}`
  const nom = JOURS[d.getDay()]
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)}, ${heure}`
}

// Deux lettres pour la pastille d'un club sans logo. Un sigle de tête (FC, US, AS)
// est ignoré quand il reste au moins deux autres mots : « FC Les Tilleuls » donne LT.
export function initialesClub(nom) {
  let mots = String(nom || '').trim().split(/\s+/).filter(m => /[A-Za-zÀ-ÿ0-9]/.test(m))
  if (mots.length >= 3 && /^[A-Z]{2,3}$/.test(mots[0])) mots = mots.slice(1)
  const lettres = mots.length >= 2 ? mots[0][0] + mots[1][0] : (mots[0] || '?').slice(0, 2)
  return lettres.toUpperCase()
}
