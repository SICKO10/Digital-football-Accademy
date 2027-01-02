// RPE automatique (PLAN-rpe-automatique.md) : calculs purs partagés par les
// écrans. La base fait foi : rpe_heure_envoi (supabase_rpe_automatique.sql)
// crée les demandes ; ce fichier recopie le même calcul pour l'affichage
// (badge « RPE auto », « Ne pas demander le RPE »). Tests : tests/rpeAuto.test.js.

const FUSEAU = 'Europe/Paris'
const HEURE_MS = 3600 * 1000

// « 20:00 », « 20h00 », « 20h », « 9:05 » ; espaces tolérés. Même motif que
// la base. Renvoie { h, mi } ou null (heure vide, « 20:7 », « 25:00 », « ?? »).
export function lireHeure(heure) {
  const m = /^\s*([0-9]{1,2})\s*[:hH]\s*([0-9]{2})?\s*$/.exec(heure == null ? '' : String(heure))
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2] ?? '0')
  if (h > 23 || mi > 59) return null
  return { h, mi }
}

const formatParis = new Intl.DateTimeFormat('en-GB', {
  timeZone: FUSEAU, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
})

// Heure affichée à Paris pour un instant donné, exprimée en millisecondes
// « comme si c'était de l'UTC » (pour la comparer à une heure murale).
function murParis(ms) {
  const p = Object.fromEntries(formatParis.formatToParts(new Date(ms)).map(x => [x.type, x.value]))
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second))
}

// Heure murale de Paris -> instant. Règle mesurée sur PostgreSQL : une heure
// qui n'existe pas (saut de mars) ou qui existe deux fois (retour d'octobre)
// est lue en heure d'hiver (UTC+1).
function instantParis(annee, mois, jour, h, mi) {
  const mur = Date.UTC(annee, mois - 1, jour, h, mi)
  const ete = mur - 2 * HEURE_MS
  const hiver = mur - HEURE_MS
  if (murParis(hiver) !== mur && murParis(ete) === mur) return ete
  return hiver
}

// Heure d'envoi de la demande automatique : début à Paris + 2 heures réelles,
// ou le lendemain à 00:00 heure de Paris si l'heure est vide ou illisible.
// `date` au format AAAA-MM-JJ. Renvoie une Date, ou null sans date.
export function heureEnvoiRpe(date, heure) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date == null ? '' : String(date))
  if (!m) return null
  const [a, mo, j] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const lue = lireHeure(heure)
  if (lue) return new Date(instantParis(a, mo, j, lue.h, lue.mi) + 2 * HEURE_MS)
  const lendemain = new Date(Date.UTC(a, mo - 1, j + 1))
  return new Date(instantParis(lendemain.getUTCFullYear(), lendemain.getUTCMonth() + 1, lendemain.getUTCDate(), 0, 0))
}

// « 22:00 » : heure d'envoi lue à Paris (l'éducateur et ses joueurs y sont).
export function heureEnvoiTexte(envoi) {
  if (!envoi) return ''
  return envoi.toLocaleTimeString('fr-FR', { timeZone: FUSEAU, hour: '2-digit', minute: '2-digit' })
}

// Réglage d'une équipe : { rpe_auto, rpe_auto_depuis } (ligne de
// charge_travail_reglages) ou null. Une séance ou un match est concerné si
// l'interrupteur est allumé et si son heure d'envoi tombe après l'activation
// (pas de rattrapage, décision D4). Même règle que rpe_auto_creer.
export function rpeAutoConcerne(date, heure, reglage) {
  if (!reglage?.rpe_auto || !reglage.rpe_auto_depuis) return null
  const envoi = heureEnvoiRpe(date, heure)
  if (!envoi || envoi < new Date(reglage.rpe_auto_depuis)) return null
  return envoi
}

// Demande posée d'avance par « Ne pas demander le RPE » : automatique,
// fermée, personne de visé, aucune réponse. « Rétablir » la supprime.
export function estPreAnnulation(demande, nbReponses = 0) {
  return !!demande && demande.auto === true && demande.statut === 'fermee'
    && (!demande.joueurs_cibles || demande.joueurs_cibles.length === 0) && nbReponses === 0
}

// État RPE automatique d'une séance ou d'un match pour l'éducateur :
// - 'prevu'   : la demande partira d'elle-même (badge « RPE auto »,
//               action « Ne pas demander le RPE ») ;
// - 'evite'   : l'éducateur l'a pré-annulée (action « Rétablir ») ;
// - null      : rien d'automatique (interrupteur éteint, demande déjà
//               partie, séance d'avant l'activation).
// Pour un match (`match: true`), la base ne crée plus rien pour un match de
// plus de 7 jours (comme l'envoi au score) : un vieux match n'est pas « prévu ».
export function etatRpeAuto({ date, heure, reglage, demande, nbReponses = 0, match = false, maintenant = new Date() }) {
  if (estPreAnnulation(demande, nbReponses)) return 'evite'
  if (demande) return null
  if (!rpeAutoConcerne(date, heure, reglage)) return null
  if (match && String(date) < jourParisMoins(maintenant, 7)) return null
  return 'prevu'
}

// Jour de Paris (AAAA-MM-JJ), `n` jours avant `maintenant`.
function jourParisMoins(maintenant, n) {
  const mur = new Date(murParis(maintenant.getTime()))
  mur.setUTCDate(mur.getUTCDate() - n)
  return mur.toISOString().slice(0, 10)
}

// Ligne à insérer pour « Ne pas demander le RPE » (décision du plan : auto,
// fermée, personne de visé). `item` : { id, date, club_categorie_id },
// `type` : 'seance' ou 'match'.
export function lignePreAnnulation(item, type, educateurId, titre) {
  return {
    ...(type === 'match' ? { match_id: item.id } : { entrainement_id: item.id }),
    educateur_id: educateurId,
    club_categorie_id: item.club_categorie_id || null,
    titre,
    date_seance: item.date,
    statut: 'fermee',
    joueurs_cibles: [],
    auto: true,
  }
}

// ── Lot 4 : numéro de l'éducateur et messages de prévenance ──────────────

// Numéro saisi par l'éducateur -> format international strict (+ puis 8 à 15
// chiffres, premier chiffre non nul), comme la contrainte de la base.
// Espaces, points, tirets et parenthèses sont retirés ; « 00 » devient « + ».
// Renvoie { ok: true, valeur } ou { ok: false } (saisie vide : { ok: true, valeur: null }).
export function normaliserTelephone(saisie) {
  const brut = saisie == null ? '' : String(saisie).trim()
  if (!brut) return { ok: true, valeur: null }
  let net = brut.replace(/[\s.\-()]/g, '')
  if (net.startsWith('00')) net = `+${net.slice(2)}`
  if (!/^\+[1-9][0-9]{7,14}$/.test(net)) return { ok: false }
  return { ok: true, valeur: net }
}

// Chiffres seuls (sans le +) pour https://wa.me/<chiffres>.
export function chiffresTelephone(tel) {
  return String(tel == null ? '' : tel).replace(/\D/g, '')
}

export function lienWhatsapp(tel, message) {
  const n = chiffresTelephone(tel)
  if (!n) return null
  return `https://wa.me/${n}?text=${encodeURIComponent(message || '')}`
}

// `sms:<numéro>?&body=` fonctionne sur iPhone et sur Android.
export function lienSms(tel, message) {
  const n = String(tel == null ? '' : tel).replace(/[^\d+]/g, '')
  if (!n) return null
  return `sms:${n}?&body=${encodeURIComponent(message || '')}`
}

// Le message pré-rempli est écrit par la fenêtre (textes traduits) : cette
// fonction assemble seulement le modèle et les trois valeurs.
// modele : « … {date} ({motif}) : » ; date et motif déjà traduits.
export function assemblerMessage(modele, date, motif) {
  return String(modele).replace('{date}', date).replace('{motif}', motif)
}

// ── Lot 5 : suivi de l'éducateur (lignes de rpe_suivi_equipe) ─────────────
// Une ligne = une demande et un joueur visé : { demande_id, statut_demande,
// envoi_a, joueur_id, a_repondu, motif ('A'|'B'|'M'|null), appel, ecarte,
// discordance }. Règles :
// - « écarté » : l'appel ou la feuille de match ont retiré le joueur de la
//   demande ; il n'est ni sans réponse ni compté dans le taux ;
// - une demande fermée (annulée) ne compte pas les joueurs sans réponse ;
// - A, B et M comptent comme des réponses.
export function etatLigneSuivi(l) {
  if (l.a_repondu) return 'repondu'
  if (l.motif) return 'declare'
  if (l.ecarte) return 'ecarte'
  if (l.statut_demande !== 'ouverte') return 'annule'
  return 'sans_reponse'
}

// Regroupe les lignes par demande et calcule le taux de réponse de la saison.
// `maintenant` : une demande dont l'heure d'envoi n'est pas passée n'entre pas
// dans le taux. Renvoie { parDemande: { [id]: { lignes, repondu, declares, sansReponse } },
// taux: { recu, repondu, pct } } (pct = null sans demande reçue).
export function resumerSuivi(lignes, maintenant = new Date()) {
  const parDemande = {}
  let recu = 0
  let repondu = 0
  for (const l of lignes || []) {
    const g = parDemande[l.demande_id] || (parDemande[l.demande_id] = { lignes: [], repondu: 0, declares: 0, sansReponse: 0 })
    g.lignes.push(l)
    const etat = etatLigneSuivi(l)
    if (etat === 'repondu') g.repondu++
    else if (etat === 'declare') g.declares++
    else if (etat === 'sans_reponse') g.sansReponse++
    const partie = !l.envoi_a || new Date(l.envoi_a) <= maintenant
    if (partie && (etat === 'repondu' || etat === 'declare')) { recu++; repondu++ }
    else if (partie && etat === 'sans_reponse') recu++
  }
  return { parDemande, taux: { recu, repondu, pct: recu > 0 ? Math.round((repondu / recu) * 100) : null } }
}

// Nombre de jours entiers depuis l'heure d'envoi (0 = moins de 24 heures).
export function joursDepuis(envoi, maintenant = new Date()) {
  if (!envoi) return 0
  return Math.max(0, Math.floor((maintenant.getTime() - new Date(envoi).getTime()) / (24 * HEURE_MS)))
}
