// Calculs du module Compétition : classement, forme, séries, bilans,
// confrontations, objectifs. Fonctions pures : elles ne lisent que les matchs
// d'une poule (forme décrite dans index.js) et ne touchent ni au réseau ni à
// l'écran. Une vraie source n'aura qu'à fournir les matchs, tout le reste
// se recalcule ici.
//
// Règles : victoire 3 points, nul 1, défaite 0. Départage : points, puis
// différence de buts, puis buts marqués, puis ordre alphabétique du nom (pour
// qu'un classement ne change jamais d'un chargement à l'autre).

export const POINTS = { V: 3, N: 1, D: 0 }
export const TAILLE_FORME = 5

const joue = (m) => m.statut === 'joue' && m.score != null

function resultat(pour, contre) {
  return pour > contre ? 'V' : pour === contre ? 'N' : 'D'
}

// Matchs joués d'un club, dans l'ordre des journées, vus de son côté.
export function matchsDuClub(poule, clubId, jusquaJournee = Infinity) {
  const liste = []
  for (const j of poule.journees) {
    if (j.numero > jusquaJournee) continue
    for (const m of j.matchs) {
      if (!joue(m)) continue
      const domicile = m.domicileId === clubId
      if (!domicile && m.exterieurId !== clubId) continue
      const pour = domicile ? m.score.domicile : m.score.exterieur
      const contre = domicile ? m.score.exterieur : m.score.domicile
      liste.push({
        matchId: m.id,
        journee: j.numero,
        date: m.date,
        domicile,
        adversaireId: domicile ? m.exterieurId : m.domicileId,
        pour,
        contre,
        resultat: resultat(pour, contre),
      })
    }
  }
  return liste
}

function totaux(matchs) {
  const t = { J: 0, G: 0, N: 0, P: 0, BP: 0, BC: 0, points: 0 }
  for (const m of matchs) {
    t.J++
    t.BP += m.pour
    t.BC += m.contre
    t.points += POINTS[m.resultat]
    if (m.resultat === 'V') t.G++
    else if (m.resultat === 'N') t.N++
    else t.P++
  }
  t.diff = t.BP - t.BC
  return t
}

// ── Classement ────────────────────────────────────────────────────────
// jusquaJournee : classement tel qu'il était après cette journée (défaut :
// toutes les journées jouées).
export function calculerClassement(poule, { jusquaJournee = Infinity } = {}) {
  const lignes = poule.clubs.map((club) => {
    const matchs = matchsDuClub(poule, club.id, jusquaJournee)
    return {
      clubId: club.id,
      nom: club.nom,
      estClubConnecte: !!club.estClubConnecte,
      ...totaux(matchs),
      forme: matchs.slice(-TAILLE_FORME).map((m) => m.resultat),
    }
  })
  lignes.sort(
    (a, b) =>
      b.points - a.points ||
      b.diff - a.diff ||
      b.BP - a.BP ||
      a.nom.localeCompare(b.nom, 'fr'),
  )
  lignes.forEach((l, i) => {
    l.rang = i + 1
  })
  return lignes
}

// Rang de chaque club après chaque journée jouée : { clubId: [rang J1, rang J2, ...] }
export function rangParJournee(poule) {
  const resultats = {}
  for (const club of poule.clubs) resultats[club.id] = []
  for (const j of poule.journees) {
    if (!j.matchs.some(joue)) continue
    for (const l of calculerClassement(poule, { jusquaJournee: j.numero })) resultats[l.clubId].push(l.rang)
  }
  return resultats
}

// ── Séries en cours ───────────────────────────────────────────────────
function serieFinale(resultats, garde) {
  let n = 0
  for (let i = resultats.length - 1; i >= 0 && garde.includes(resultats[i]); i--) n++
  return n
}

// victoires : V d'affilée ; invaincu : V ou N ; defaites : D ; sansVictoire : N ou D.
// principale : la série à mettre en avant à l'écran, ou null si rien de marquant.
export function seriesEnCours(matchs) {
  const r = matchs.map((m) => m.resultat)
  const s = {
    victoires: serieFinale(r, ['V']),
    invaincu: serieFinale(r, ['V', 'N']),
    defaites: serieFinale(r, ['D']),
    sansVictoire: serieFinale(r, ['N', 'D']),
  }
  let principale = null
  if (s.victoires >= 2) principale = { type: 'victoires', nb: s.victoires }
  else if (s.defaites >= 2) principale = { type: 'defaites', nb: s.defaites }
  else if (s.invaincu >= 3) principale = { type: 'invaincu', nb: s.invaincu }
  else if (s.sansVictoire >= 3) principale = { type: 'sansVictoire', nb: s.sansVictoire }
  return { ...s, principale }
}

// ── Bilan domicile / extérieur, moyennes ──────────────────────────────
const arrondi = (x) => Math.round(x * 100) / 100

function avecMoyennes(t) {
  return {
    ...t,
    moyenneBP: t.J ? arrondi(t.BP / t.J) : 0,
    moyenneBC: t.J ? arrondi(t.BC / t.J) : 0,
  }
}

export function bilanDomExt(matchs) {
  return {
    domicile: avecMoyennes(totaux(matchs.filter((m) => m.domicile))),
    exterieur: avecMoyennes(totaux(matchs.filter((m) => !m.domicile))),
    total: avecMoyennes(totaux(matchs)),
  }
}

// ── Confrontations entre deux clubs de la poule ───────────────────────
// Joués (dans l'ordre) et prochain match à venir. Dans une poule aller-retour,
// c'est l'aller joué puis le retour à venir, ou les deux joués en fin de saison.
export function historiqueConfrontations(poule, clubA, clubB) {
  const joues = []
  let aVenir = null
  for (const j of poule.journees) {
    for (const m of j.matchs) {
      const paire =
        (m.domicileId === clubA && m.exterieurId === clubB) ||
        (m.domicileId === clubB && m.exterieurId === clubA)
      if (!paire) continue
      if (joue(m)) {
        const butsA = m.domicileId === clubA ? m.score.domicile : m.score.exterieur
        const butsB = m.domicileId === clubA ? m.score.exterieur : m.score.domicile
        joues.push({
          matchId: m.id,
          journee: j.numero,
          date: m.date,
          domicileId: m.domicileId,
          butsA,
          butsB,
          vainqueurId: butsA > butsB ? clubA : butsB > butsA ? clubB : null,
        })
      } else if (!aVenir) {
        aVenir = { matchId: m.id, journee: j.numero, date: m.date, domicileId: m.domicileId }
      }
    }
  }
  const bilan = { victoiresA: 0, nuls: 0, victoiresB: 0, butsA: 0, butsB: 0 }
  for (const c of joues) {
    bilan.butsA += c.butsA
    bilan.butsB += c.butsB
    if (c.vainqueurId === clubA) bilan.victoiresA++
    else if (c.vainqueurId === clubB) bilan.victoiresB++
    else bilan.nuls++
  }
  return { joues, aVenir, bilan }
}

// ── Objectifs : montée et maintien ────────────────────────────────────
function pluriel(n, mot) {
  return `${n} ${mot}${n > 1 ? 's' : ''}`
}

const surLesDerniers = (n) => (n <= 0 ? 'sans match à jouer' : n === 1 ? 'sur le dernier match' : `sur les ${n} derniers matchs`)

// Matchs restants d'un club.
function restants(poule, clubId) {
  let n = 0
  for (const j of poule.journees)
    for (const m of j.matchs)
      if (!joue(m) && (m.domicileId === clubId || m.exterieurId === clubId)) n++
  return n
}

// `lignes` : résultat de calculerClassement(poule). Pour la place de montée
// et de maintien, la comparaison se fait aux points d'aujourd'hui des autres
// équipes (elles aussi vont jouer) : les phrases le disent.
export function calculerObjectifs(poule, lignes, clubId) {
  const ligne = lignes.find((l) => l.clubId === clubId)
  if (!ligne) return null
  const n = lignes.length
  const montee = poule.placesMontee || 0
  const releg = poule.placesRelegation || 0

  const matchsRestants = restants(poule, clubId)
  const pointsMax = ligne.points + 3 * matchsRestants
  const autres = lignes.filter((l) => l.clubId !== clubId)
  // Équipes qui pourraient finir devant, si le club ne marquait plus un point.
  const pourraientDepasser = autres.filter((l) => l.points + 3 * restants(poule, l.clubId) >= ligne.points).length
  // Équipes déjà devant même si le club gagne tout.
  const dejaDevant = autres.filter((l) => l.points > pointsMax).length

  const phrases = []
  let objectifMontee = { etat: 'aucun' }
  let objectifMaintien = { etat: 'aucun' }

  if (montee > 0) {
    const cible = lignes[montee - 1] // dernière place de montée
    const premierNonMontant = lignes[montee]
    if (pourraientDepasser < montee) {
      objectifMontee = { etat: 'assure' }
      phrases.push('Montée assurée mathématiquement.')
    } else if (dejaDevant >= montee) {
      objectifMontee = { etat: 'impossible' }
      phrases.push("La montée n'est plus possible.")
    } else if (ligne.rang <= montee) {
      const avance = premierNonMontant ? ligne.points - premierNonMontant.points : 0
      objectifMontee = { etat: 'dans', avance }
      phrases.push(
        avance > 0
          ? `Dans les places de montée, avec ${pluriel(avance, 'point')} d'avance sur la première équipe non montante.`
          : 'Dans les places de montée, à égalité de points avec la première équipe non montante.',
      )
    } else {
      const ecart = cible.points - ligne.points
      objectifMontee = { etat: 'hors', ecart, pointsRequis: ecart, matchsRestants, pointsMax }
      phrases.push(
        ecart > 0
          ? `Il faut ${pluriel(ecart, 'point')} ${surLesDerniers(matchsRestants)} pour rejoindre la place de montée (à ses points d'aujourd'hui).`
          : "À égalité de points avec la dernière place de montée, derrière au départage.",
      )
    }
  }

  if (releg > 0) {
    const limite = n - releg // dernier rang qui se maintient
    const dernierMaintenu = lignes[limite - 1]
    const premierRelegue = lignes[limite]
    if (pourraientDepasser < limite) {
      objectifMaintien = { etat: 'assure' }
      phrases.push('Maintien assuré mathématiquement.')
    } else if (dejaDevant >= limite) {
      objectifMaintien = { etat: 'perdu' }
      phrases.push('La relégation est devenue certaine.')
    } else if (ligne.rang > limite) {
      const ecart = dernierMaintenu.points - ligne.points
      objectifMaintien = { etat: 'zone', ecart, pointsRequis: ecart, matchsRestants, pointsMax }
      phrases.push(
        ecart > 0
          ? `Zone de relégation : il faut ${pluriel(ecart, 'point')} ${surLesDerniers(matchsRestants)} pour rejoindre la dernière place de maintien (à ses points d'aujourd'hui).`
          : 'Zone de relégation, à égalité de points avec la dernière place de maintien, derrière au départage.',
      )
    } else {
      const avance = ligne.points - premierRelegue.points
      objectifMaintien = { etat: 'hors_zone', avance }
      phrases.push(
        avance > 0
          ? `Hors de la zone de relégation, avec ${pluriel(avance, 'point')} d'avance sur la première équipe reléguée.`
          : 'Hors de la zone de relégation, à égalité de points avec la première équipe reléguée.',
      )
    }
  }

  return {
    clubId,
    rang: ligne.rang,
    points: ligne.points,
    matchsRestants,
    pointsMax,
    montee: objectifMontee,
    maintien: objectifMaintien,
    phrases,
  }
}

// ── Statistiques complètes d'une poule ────────────────────────────────
// Une entrée par club, dans l'ordre du classement.
export function calculerStatsPoule(poule) {
  const lignes = calculerClassement(poule)
  const rangs = rangParJournee(poule)
  return lignes.map((l) => {
    const matchs = matchsDuClub(poule, l.clubId)
    return {
      ...l,
      ...bilanDomExt(matchs),
      moyenneBP: l.J ? arrondi(l.BP / l.J) : 0,
      moyenneBC: l.J ? arrondi(l.BC / l.J) : 0,
      series: seriesEnCours(matchs),
      rangParJournee: rangs[l.clubId],
      objectifs: calculerObjectifs(poule, lignes, l.clubId),
    }
  })
}
