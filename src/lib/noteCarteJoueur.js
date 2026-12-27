// Note générale de la carte joueur (Mes statistiques), calculée sur des ratios
// par match et pondérée par les minutes jouées. Fichier pur (aucun appel
// Supabase), testé par tests/noteCarteJoueur.test.js. Règles : PLAN-note-carte.md.
//
// Note = 40 + points gagnés − malus cartons, arrondie, bornée entre 40 et 99.

// ─── POIDS (à ajuster ici) ───
export const NOTE_BASE = 40
export const NOTE_MAX = 99

export const POINTS_VICTOIRES = 18
export const POINTS_TEMPS_DE_JEU = 10
export const POINTS_PRESENCE = 8
export const POINTS_POSTE_MAX = 18

export const POINTS_PAR_JOUEUR_DU_MOIS = 3
export const PLAFOND_JOUEUR_DU_MOIS = 5
export const POINTS_PAR_TOURNOI = 2
export const PLAFOND_TOURNOIS = 4

export const MALUS_CARTON_FACTEUR = 8
export const MALUS_ROUGE_VAUT_JAUNES = 3
export const PLAFOND_MALUS_CARTONS = 10

// Fiabilité : il faut l'équivalent de N matchs complets pour une note pleine.
export const MATCHS_COMPLETS_FIABLES = 5
// Durée retenue quand aucune feuille de match ne donne la durée réelle.
export const DUREE_MATCH_DEFAUT = 90

// Apport au poste : chaque sous-critère = points × min(1, ratio ÷ objectif).
// Objectifs ≈ 2 fois la moyenne réelle du poste sur la plateforme (déc. 2026),
// pour qu'un joueur moyen prenne environ la moitié des points à chaque poste.
export const APPORT_PAR_POSTE = {
  Attaquant: { buts: { objectif: 1, points: 11 }, passes: { objectif: 0.5, points: 7 } },
  Milieu: { buts: { objectif: 0.25, points: 6 }, passes: { objectif: 0.25, points: 6 }, cleanSheets: { objectif: 0.5, points: 6 } },
  Défenseur: { buts: { objectif: 0.1, points: 3 }, passes: { objectif: 0.2, points: 3 }, cleanSheets: { objectif: 0.5, points: 12 } },
  Gardien: { cleanSheets: { objectif: 0.5, points: 18 } },
}

const nombre = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const part = (ratio, objectif) => (objectif > 0 ? Math.min(1, Math.max(0, ratio) / objectif) : 0)
const mediane = (valeurs) => {
  if (!valeurs.length) return null
  const t = [...valeurs].sort((a, b) => a - b)
  const m = Math.floor(t.length / 2)
  return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2
}

// Infos des matchs de l'équipe, calculées en mémoire à partir des données déjà
// chargées par le dashboard joueur :
// - `matchsEquipe` : lignes de matchs_equipe (id, date, score_nous, score_eux, tab_nous, tab_eux) ;
// - `lignesEquipe` : lignes stats_match de l'équipe (match_id, minutes) ;
// - `resultat` : fonction (match) → 'V' | 'N' | 'D' | null (lib/resultatMatch) ;
// - `debut`, `fin`, `aujourdHui` : bornes de la saison en cours (AAAA-MM-JJ).
// Durée d'un match = plus grand nombre de minutes saisi par un joueur sur ce
// match ; à défaut, durée médiane des autres matchs de l'équipe.
export function infosMatchsEquipe({ matchsEquipe = [], lignesEquipe = [], resultat, debut, fin, aujourdHui }) {
  const maxMinutes = {}
  lignesEquipe.forEach(l => {
    const mn = nombre(l.minutes)
    if (l.match_id != null && mn > 0) maxMinutes[l.match_id] = Math.max(maxMinutes[l.match_id] || 0, mn)
  })
  const parMatch = {}
  matchsEquipe.forEach(m => {
    const res = resultat ? resultat(m) : null
    const encaisse = m.score_eux === null || m.score_eux === undefined || m.score_eux === '' ? null : Number(m.score_eux)
    parMatch[m.id] = { date: m.date, resultat: res, duree: maxMinutes[m.id] || null, encaisse: Number.isFinite(encaisse) ? encaisse : null }
  })
  const dureeMediane = mediane(Object.values(parMatch).map(i => i.duree).filter(Boolean))
  Object.values(parMatch).forEach(i => { if (!i.duree && dureeMediane) { i.duree = dureeMediane; i.dureeEstimee = true } })

  // Matchs déjà joués de la saison : date passée et score saisi.
  const joues = Object.values(parMatch).filter(i => i.date && i.date >= debut && i.date <= fin && i.date <= aujourdHui && i.resultat)
  return {
    parMatch,
    nbMatchsEquipe: joues.length,
    minutesPossibles: joues.reduce((s, i) => s + (i.duree || DUREE_MATCH_DEFAUT), 0),
  }
}

// Transforme la liste fusionnée des matchs du joueur (lib/statsFusion, saison
// en cours) en lignes prêtes pour calculerNoteCarte. Un match sans minutes ne
// compte pas. `parMatch` : résultat de infosMatchsEquipe (peut être vide).
export function preparerMatchsNote(matchsFusionnes = [], parMatch = {}) {
  return matchsFusionnes.map(m => {
    const cle = m.origine === 'educateur' ? m.id : m.match_id
    const info = (cle != null && parMatch[cle]) || {}
    const duree = info.duree || DUREE_MATCH_DEFAUT
    return {
      minutes: Math.min(nombre(m.minutes), duree),
      duree,
      buts: nombre(m.buts),
      passes: nombre(m.passes_decisives ?? m.passes_dec),
      jaunes: nombre(m.cartons_jaunes),
      rouges: nombre(m.cartons_rouges),
      resultat: info.resultat || null,
      cleanSheet: !!m.clean_sheet || info.encaisse === 0,
      dureeEstimee: !info.duree || !!info.dureeEstimee,
    }
  }).filter(l => l.minutes > 0)
}

// `matchs` : lignes de preparerMatchsNote ; `famille` : getPosteFamille(poste) ;
// `minutesPossibles` : minutes jouées par l'équipe sur la saison (0 ou null si inconnu).
// Renvoie { note, detail, signaux }.
export function calculerNoteCarte({ matchs = [], famille, minutesPossibles = 0, presencePct = 0, joueurDuMois = 0, tournoisGagnes = 0 }) {
  const signaux = []
  const nbMatchs = matchs.length
  const minutesJouees = matchs.reduce((s, m) => s + m.minutes, 0)
  const dureeMoyenne = nbMatchs ? matchs.reduce((s, m) => s + m.duree, 0) / nbMatchs : DUREE_MATCH_DEFAUT
  const fiabilite = Math.min(1, minutesJouees / (MATCHS_COMPLETS_FIABLES * dureeMoyenne))

  // Victoires : minutes jouées dans des matchs gagnés ÷ minutes jouées (résultat connu).
  const avecResultat = matchs.filter(m => m.resultat)
  const minutesResultat = avecResultat.reduce((s, m) => s + m.minutes, 0)
  const minutesVictoire = avecResultat.filter(m => m.resultat === 'V').reduce((s, m) => s + m.minutes, 0)
  const victoires = minutesResultat > 0 ? POINTS_VICTOIRES * (minutesVictoire / minutesResultat) * fiabilite : 0

  // Temps de jeu : minutes jouées ÷ minutes possibles de l'équipe.
  let tempsDeJeu = 0
  if (!minutesPossibles || minutesPossibles <= 0) signaux.push('matchs_equipe_inconnus')
  else tempsDeJeu = POINTS_TEMPS_DE_JEU * Math.min(1, minutesJouees / minutesPossibles)

  const presence = POINTS_PRESENCE * Math.min(1, Math.max(0, nombre(presencePct)) / 100)

  // Apport au poste (poste inconnu = Milieu). Clean sheet pondéré par les minutes.
  const regles = APPORT_PAR_POSTE[famille] || APPORT_PAR_POSTE.Milieu
  let apport = 0
  if (nbMatchs > 0) {
    const ratios = {
      buts: matchs.reduce((s, m) => s + m.buts, 0) / nbMatchs,
      passes: matchs.reduce((s, m) => s + m.passes, 0) / nbMatchs,
      cleanSheets: matchs.filter(m => m.cleanSheet).reduce((s, m) => s + Math.min(1, m.minutes / m.duree), 0) / nbMatchs,
    }
    for (const [cle, r] of Object.entries(regles)) apport += r.points * part(ratios[cle], r.objectif)
    apport *= fiabilite
  }

  const joueurMois = Math.min(PLAFOND_JOUEUR_DU_MOIS, POINTS_PAR_JOUEUR_DU_MOIS * nombre(joueurDuMois))
  const tournois = Math.min(PLAFOND_TOURNOIS, POINTS_PAR_TOURNOI * nombre(tournoisGagnes))

  const jaunes = matchs.reduce((s, m) => s + m.jaunes, 0)
  const rouges = matchs.reduce((s, m) => s + m.rouges, 0)
  const malus = nbMatchs > 0
    ? Math.min(PLAFOND_MALUS_CARTONS, MALUS_CARTON_FACTEUR * (jaunes + MALUS_ROUGE_VAUT_JAUNES * rouges) / nbMatchs) * fiabilite
    : 0

  if (matchs.some(m => m.dureeEstimee)) signaux.push('duree_estimee')

  const brut = NOTE_BASE + victoires + tempsDeJeu + presence + apport + joueurMois + tournois - malus
  const note = Math.max(NOTE_BASE, Math.min(NOTE_MAX, Math.round(brut)))
  return {
    note,
    detail: { victoires, tempsDeJeu, presence, apport, joueurMois, tournois, malus, fiabilite, nbMatchs, minutesJouees },
    signaux,
  }
}
