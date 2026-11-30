// Sanctions officielles (chantier Discipline, bloc 2).
//
// Le décompte des matchs purgés est fait par la base (fonctions
// discipline_etat_sanctions, discipline_mes_sanctions, discipline_suspensions,
// règle du cadrage section 3). Ce fichier ne refait PAS cette règle : il
// charge ces résultats (un appel par écran, jamais un par joueur) et les met en
// mots : « Suspendu · reste 1 match », « jusqu'au 14/12 », « type de match à
// préciser ».
//
// Les fonctions de formatage sont pures (sans accès à la base) et testées dans
// tests/sanctions.test.js. Les fonctions de chargement reçoivent le client
// Supabase en paramètre.
//
// Les cartons restent une menace : seule une décision officielle saisie rend
// un joueur « suspendu ». La règle des 3 mois (disciplineCartons.js) sert
// uniquement à repérer les décisions de la commission à saisir (bloc 4).
import { etatCartons } from './disciplineCartons.js'

// Liste fermée des motifs (cadrage section 6, identique à la contrainte SQL).
export const MOTIFS_SANCTION = [
  { code: 'cumul_avertissements', libelle: 'Cumul d\'avertissements' },
  { code: 'exclusion_deux_avertissements', libelle: 'Exclusion après deux avertissements dans le match' },
  { code: 'exclusion_faute_grossiere', libelle: 'Exclusion directe pour faute grossière' },
  { code: 'exclusion_occasion_but', libelle: 'Exclusion directe pour occasion de but annihilée' },
  { code: 'exclusion_propos', libelle: 'Exclusion directe pour propos ou gestes injurieux' },
  { code: 'comportement_officiel', libelle: 'Comportement envers un officiel (arbitre, délégué)' },
  { code: 'comportement_adversaire', libelle: 'Comportement envers un adversaire ou le public' },
  { code: 'autre', libelle: 'Autre décision de la commission' },
]

export const libelleMotif = (code) =>
  MOTIFS_SANCTION.find(m => m.code === code)?.libelle || ''

// ---------------------------------------------------------------------------
// Type de match
// ---------------------------------------------------------------------------

// Même règle que la base : seuls « championnat » et « coupe » (majuscules et
// espaces autour ignorés) comptent comme matchs officiels. « amical » est
// reconnu. Tout le reste (vide, texte libre) est « à préciser » et ne purge
// jamais : on se trompe du côté sûr.
export const typeMatch = (competition) => {
  const c = String(competition ?? '').trim().toLowerCase()
  if (c === 'championnat' || c === 'coupe') return 'officiel'
  if (c === 'amical') return 'amical'
  return 'a_preciser'
}

// Les cartons d'un match amical ou d'un tournoi ne comptent pas : ni pour le
// cumul d'avertissements, ni pour les alertes « décision à saisir ». Un match
// au type vide ou libre (championnat saisi en texte) compte, pour ne jamais
// rater une décision à saisir.
export const cartonsCompteDansMatch = (competition) => {
  const c = String(competition ?? '').trim().toLowerCase()
  return c !== 'amical' && !c.includes('tournoi')
}

// Le scanner de feuille de match lit un texte libre sur la feuille (« U17 D1 »,
// « Coupe de France », « Match amical »). On ne garde que ce qui désigne sans
// doute possible l'une des trois valeurs du formulaire ; dans le doute, vide
// (l'éducateur choisit dans la liste).
export const COMPETITIONS_MATCH = ['Championnat', 'Coupe', 'Amical']

export const normaliserCompetition = (texte) => {
  const c = String(texte ?? '').trim().toLowerCase()
  if (!c) return ''
  const exacte = COMPETITIONS_MATCH.find(v => v.toLowerCase() === c)
  if (exacte) return exacte
  const trouvees = [
    /\bamical|\bamicaux|\bfriendly/.test(c) ? 'Amical' : null,
    /\bcoupe|\bcup\b/.test(c) ? 'Coupe' : null,
    /\bchampionnat|\bleague\b|\bligue\b/.test(c) ? 'Championnat' : null,
  ].filter(Boolean)
  // Deux indices contradictoires (« coupe » et « championnat ») : on ne devine pas.
  return trouvees.length === 1 ? trouvees[0] : ''
}

// ---------------------------------------------------------------------------
// Mots
// ---------------------------------------------------------------------------

// '2026-12-14' devient '14/12'. Sans passer par Date : pas de décalage de fuseau.
export const formaterDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''))
  return m ? `${m[3]}/${m[2]}` : ''
}

const matchsMot = (n) => `${n} ${n > 1 ? 'matchs' : 'match'}`

// Ce qu'il reste à purger, en morceaux utilisables par tous les écrans.
// restants : nombre de matchs (nul si la sanction est seulement « jusqu'au »).
// dateFin  : ISO, ne compte que tant qu'elle n'est pas dépassée à aujourdHui.
export const reste = ({ matchs_restants, date_fin }, aujourdHui) => {
  const restants = matchs_restants != null && matchs_restants > 0 ? matchs_restants : 0
  const dateFin = date_fin && (!aujourdHui || date_fin >= aujourdHui) ? date_fin : null
  return { restants, dateFin }
}

// Phrase de durée : « reste 2 matchs », « jusqu'au 15/01 », « reste 2 matchs et
// jusqu'au 15/01 » (D4 : la sanction se termine quand les deux sont remplis).
// Chaîne vide si plus rien à purger.
export const libelleDuree = (ligne, aujourdHui) => {
  const { restants, dateFin } = reste(ligne, aujourdHui)
  if (restants && dateFin) return `reste ${matchsMot(restants)} et jusqu'au ${formaterDate(dateFin)}`
  if (restants) return `reste ${matchsMot(restants)}`
  if (dateFin) return `jusqu'au ${formaterDate(dateFin)}`
  return ''
}

// Une ligne de sanction ou d'état dit-elle « suspendu » ? On se fie au calcul
// de la base quand il est présent, sinon à la durée restante.
const estSuspendu = (ligne, aujourdHui) =>
  typeof ligne.suspendu === 'boolean' ? ligne.suspendu : libelleDuree(ligne, aujourdHui) !== ''

// Texte d'état, selon qui lit (cadrage section 6).
//   vue 'staff'  : « Suspendu · reste 1 match · Cumul d'avertissements »
//   vue 'joueur' : « Tu es suspendu. Reste 1 match. »
//   vue 'parent' : « Votre enfant est suspendu. Reste 1 match. »
// Le motif n'est donné qu'à la vue staff et seulement si la base l'a fourni
// (la grille de convocation ne le montre qu'à ceux qui gèrent la sanction).
export const libelleSuspension = (ligne, vue = 'staff', aujourdHui) => {
  const suspendu = estSuspendu(ligne, aujourdHui)
  const duree = libelleDuree(ligne, aujourdHui)
  const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)
  if (vue === 'joueur') {
    if (!suspendu) return 'Ta suspension est terminée.'
    return duree ? `Tu es suspendu. ${majuscule(duree)}.` : 'Tu es suspendu.'
  }
  if (vue === 'parent') {
    if (!suspendu) return 'La suspension de votre enfant est terminée.'
    return duree ? `Votre enfant est suspendu. ${majuscule(duree)}.` : 'Votre enfant est suspendu.'
  }
  if (!suspendu) return 'Suspension terminée'
  const morceaux = ['Suspendu']
  if (duree) morceaux.push(duree)
  const motif = libelleMotif(ligne.motif)
  if (motif) morceaux.push(motif)
  return morceaux.join(' · ')
}

// Statut lisible d'une sanction fusionnée (voir chargerSanctions) :
// 'annulee' | 'suspendu' | 'terminee'. « Purgée » ne se stocke jamais : c'est
// 'terminee', calculé par la base.
export const statutAffiche = (sanction) => {
  if (sanction.statut === 'annulee') return 'annulee'
  return sanction.suspendu ? 'suspendu' : 'terminee'
}

// Pourquoi un décompte peut être en retard : ce que l'éducateur doit corriger.
// Ces matchs ne purgent rien tant que le type ou la feuille manque.
export const avertissementsDecompte = (ligne) => {
  const avertissements = []
  const aPreciser = ligne.matchs_a_preciser || 0
  const sansFeuille = ligne.matchs_sans_feuille || 0
  if (aPreciser > 0) {
    avertissements.push(aPreciser > 1
      ? `${aPreciser} matchs au type à préciser (non comptés)`
      : '1 match au type à préciser (non compté)')
  }
  if (sansFeuille > 0) {
    avertissements.push(sansFeuille > 1
      ? `${sansFeuille} matchs officiels sans feuille de joueurs (non comptés)`
      : '1 match officiel sans feuille de joueurs (non compté)')
  }
  return avertissements
}

// ---------------------------------------------------------------------------
// Regroupements
// ---------------------------------------------------------------------------

// Map équipe_joueur_id → ses lignes (suspensions ou sanctions). Une seule
// lecture par écran, ensuite chaque joueur se retrouve sans nouvelle requête.
export const indexerParJoueur = (lignes) => {
  const index = new Map()
  for (const l of lignes || []) {
    if (!l?.equipe_joueur_id) continue
    if (!index.has(l.equipe_joueur_id)) index.set(l.equipe_joueur_id, [])
    index.get(l.equipe_joueur_id).push(l)
  }
  return index
}

// Entre plusieurs suspensions d'un même joueur, celle à montrer : d'abord celle
// qui a le plus de matchs à purger, puis la date de fin la plus lointaine.
export const suspensionPrincipale = (lignes) => {
  if (!lignes || !lignes.length) return null
  return [...lignes].sort((a, b) =>
    (b.matchs_restants || 0) - (a.matchs_restants || 0)
    || String(b.date_fin || '').localeCompare(String(a.date_fin || '')))[0]
}

// ---------------------------------------------------------------------------
// Chargement (un appel par écran)
// ---------------------------------------------------------------------------

const aujourdHuiIso = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const lancer = async (supabase, nom, args) => {
  const { data, error } = await supabase.rpc(nom, args)
  if (error) throw new Error(`${nom} : ${error.message}`)
  return data || []
}

// Éducateur, club, staff, secrétariat : les sanctions qu'ils ont le droit de
// lire, avec leur état à la date donnée. Deux requêtes pour tout l'écran
// (la table, puis la fonction de calcul), recollées sur l'identifiant.
// Trié : suspensions en cours d'abord, puis par date de décision récente.
export const chargerSanctions = async (supabase, date = aujourdHuiIso()) => {
  const [lecture, etats] = await Promise.all([
    supabase.from('sanctions_discipline').select('*').order('date_decision', { ascending: false }),
    lancer(supabase, 'discipline_etat_sanctions', { p_date: date }),
  ])
  if (lecture.error) throw new Error(`sanctions_discipline : ${lecture.error.message}`)
  const parId = new Map(etats.map(e => [e.sanction_id, e]))
  return (lecture.data || [])
    .map(s => ({ ...s, ...(parId.get(s.id) || {}), sanction_id: undefined }))
    .map(s => ({ ...s, statutAffiche: statutAffiche(s) }))
    .sort((a, b) => (b.suspendu ? 1 : 0) - (a.suspendu ? 1 : 0)
      || String(b.date_decision).localeCompare(String(a.date_decision)))
}

// Grilles de convocation : qui est suspendu à la date du match convoqué (pas à
// aujourd'hui). Retourne une Map équipe_joueur_id → suspensions.
// Limite connue : le décompte tient compte des matchs joués jusqu'à aujourd'hui
// seulement ; pour un match à venir, un joueur qui doit encore 1 match reste
// affiché suspendu même si un match joué d'ici là le libérerait. Côté sûr, le
// forçage reste possible.
export const chargerSuspensions = async (supabase, dateMatch = aujourdHuiIso()) =>
  indexerParJoueur(await lancer(supabase, 'discipline_suspensions', { p_date: dateMatch }))

// Joueur et parent : leurs propres sanctions (jamais de précision interne, de
// correction de compteur ni de forçage). Retourne un tableau.
export const chargerMesSanctions = async (supabase, date = aujourdHuiIso()) =>
  lancer(supabase, 'discipline_mes_sanctions', { p_date: date })

// Alertes de l'accueil joueur et parent (bloc 6) : une ligne par suspension en
// cours, ton factuel (cadrage section 6). La base ne renvoie que les sanctions
// du joueur et celles des enfants du parent ; on garde ici celles de l'équipe
// affichée (un parent peut avoir plusieurs enfants).
// sanctions        : résultat de chargerMesSanctions
// equipeJoueurIds  : ids d'effectif du joueur affiché
// vue              : 'joueur' | 'parent'
// prochainMatch    : { date, competition, adversaire } ou null
// Le match n'est cité que s'il est officiel (championnat, coupe) et couvert par
// la suspension : un amical ne purge pas, on ne promet rien dessus.
export const alertesSuspension = ({ sanctions = [], equipeJoueurIds = [], vue = 'joueur', aujourdHui, prochainMatch = null }) => {
  const ids = new Set(equipeJoueurIds.filter(Boolean))
  return sanctions
    .filter(s => ids.has(s.equipe_joueur_id) && s.suspendu === true)
    .map(s => {
      const { restants, dateFin } = reste(s, aujourdHui)
      const couvert = prochainMatch && typeMatch(prochainMatch.competition) === 'officiel'
        && (restants > 0 || (dateFin && String(prochainMatch.date).slice(0, 10) <= dateFin))
      const motif = libelleMotif(s.motif)
      const matchTxt = couvert
        ? `Match concerné : le ${formaterDate(String(prochainMatch.date).slice(0, 10))}${prochainMatch.adversaire ? ` contre ${prochainMatch.adversaire}` : ''}.`
        : ''
      const detail = [motif ? `Motif : ${motif}.` : '', matchTxt].filter(Boolean).join(' ') || null
      return {
        id: `suspension_${s.sanction_id}_${restants}_${dateFin || ''}`,
        equipe_joueur_id: s.equipe_joueur_id,
        texte: libelleSuspension({ ...s, suspendu: true }, vue, aujourdHui),
        detail,
      }
    })
}

// ---------------------------------------------------------------------------
// Alertes « décision de la commission à saisir » (bloc 4)
// ---------------------------------------------------------------------------

const JOURS_ALERTE_DECISION = 60

const retirerJours = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() - n)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// lignes     : une ligne par joueur et par match avec carton
//              { equipe_joueur_id, match_id, date, adversaire, carton_jaune, carton_rouge }
//              (doit couvrir au moins 3 mois avant la fenêtre, pour le cumul).
// sanctions  : sanctions déjà saisies { equipe_joueur_id, statut, date_decision,
//              origine_nature, origine_match_id }
// traitees   : alertes closes par « pas de sanction » { equipe_joueur_id, nature, match_id }
// Une alerte par rouge, et une par match qui fait atteindre 3 jaunes encore
// comptés (règle des 3 mois). Un match avec rouge ne donne pas aussi une alerte
// de cumul. Fenêtre de 60 jours : au-delà, la décision est supposée connue.
// Une alerte est close si une sanction l'a pour origine, si elle a été traitée
// « sans sanction », ou si une sanction non annulée du joueur est datée du
// match ou après (décision saisie à la main sans passer par l'alerte).
export const decisionsASaisir = ({ lignes = [], sanctions = [], traitees = [], aujourdHui, jours = JOURS_ALERTE_DECISION }) => {
  const depuis = retirerJours(aujourdHui, jours)
  const jaunesParJoueur = new Map()
  for (const l of lignes) {
    if (l.carton_jaune && l.date) {
      if (!jaunesParJoueur.has(l.equipe_joueur_id)) jaunesParJoueur.set(l.equipe_joueur_id, [])
      jaunesParJoueur.get(l.equipe_joueur_id).push(l.date)
    }
  }
  const close = (l, nature) =>
    traitees.some(t => t.equipe_joueur_id === l.equipe_joueur_id && t.nature === nature && t.match_id === l.match_id)
    || sanctions.some(x => x.equipe_joueur_id === l.equipe_joueur_id && (
      (x.origine_match_id === l.match_id && x.origine_nature === nature)
      || (x.statut !== 'annulee' && x.date_decision >= l.date)))
  const alertes = []
  for (const l of lignes) {
    if (!l.date || l.date < depuis || l.date > aujourdHui) continue
    if (l.carton_rouge) {
      if (!close(l, 'rouge')) alertes.push({ equipe_joueur_id: l.equipe_joueur_id, match_id: l.match_id, date: l.date, adversaire: l.adversaire || '', nature: 'rouge' })
    } else if (l.carton_jaune) {
      const dates = (jaunesParJoueur.get(l.equipe_joueur_id) || []).filter(d => d <= l.date)
      if (etatCartons(dates, l.date).etat === 'trois' && !close(l, 'cumul')) {
        alertes.push({ equipe_joueur_id: l.equipe_joueur_id, match_id: l.match_id, date: l.date, adversaire: l.adversaire || '', nature: 'cumul' })
      }
    }
  }
  return alertes.sort((a, b) => b.date.localeCompare(a.date))
}

// Lit ce qu'il faut (RLS : l'éducateur ou le club ne voit que les siens) et
// rend les alertes avec le nom du joueur. Trois lectures, jamais une par joueur.
export const chargerDecisionsASaisir = async (supabase, aujourdHui = aujourdHuiIso()) => {
  const depuis = retirerJours(aujourdHui, JOURS_ALERTE_DECISION + 100)
  const { data: stats, error } = await supabase.from('stats_match')
    .select('joueur_id, match_id, carton_jaune, carton_rouge, matchs_equipe!inner(date, adversaire, competition)')
    .or('carton_jaune.eq.true,carton_rouge.eq.true')
    .gte('matchs_equipe.date', depuis)
  if (error) throw new Error(`stats_match : ${error.message}`)
  const lignes = (stats || []).filter(s => cartonsCompteDansMatch(s.matchs_equipe?.competition)).map(s => ({
    equipe_joueur_id: s.joueur_id, match_id: s.match_id, date: s.matchs_equipe?.date,
    adversaire: s.matchs_equipe?.adversaire, carton_jaune: s.carton_jaune, carton_rouge: s.carton_rouge,
  }))
  const ids = [...new Set(lignes.map(l => l.equipe_joueur_id))]
  if (!ids.length) return []
  const [sanc, trait, noms] = await Promise.all([
    supabase.from('sanctions_discipline').select('equipe_joueur_id, statut, date_decision, origine_nature, origine_match_id').in('equipe_joueur_id', ids),
    supabase.from('alertes_discipline_traitees').select('equipe_joueur_id, nature, match_id').in('equipe_joueur_id', ids),
    supabase.from('equipe_joueurs').select('id, prenom, nom').in('id', ids),
  ])
  if (sanc.error) throw new Error(`sanctions_discipline : ${sanc.error.message}`)
  if (trait.error) throw new Error(`alertes_discipline_traitees : ${trait.error.message}`)
  const nomDe = new Map((noms.data || []).map(j => [j.id, `${j.prenom || ''} ${j.nom || ''}`.trim() || 'Joueur']))
  return decisionsASaisir({ lignes, sanctions: sanc.data || [], traitees: trait.data || [], aujourdHui })
    .map(a => ({ ...a, nom: nomDe.get(a.equipe_joueur_id) || 'Joueur' }))
}

// ---------------------------------------------------------------------------
// Convocations : blocage et forçage (bloc 5)
// ---------------------------------------------------------------------------

// Liste fermée des raisons de forçage (identique à la contrainte SQL de
// forcages_convocation).
export const RAISONS_FORCAGE = [
  { code: 'deja_purgee_ailleurs', libelle: 'Sanction déjà purgée ailleurs' },
  { code: 'erreur_saisie', libelle: 'Erreur de saisie de la sanction' },
  { code: 'autre', libelle: 'Autre raison (à préciser)' },
]

export const libelleRaisonForcage = (code) =>
  RAISONS_FORCAGE.find(r => r.code === code)?.libelle || ''

// Suspensions d'un joueur de la grille : par compte, ou par ligne d'effectif
// (un joueur sans compte n'est pas convocable, mais ses lignes comptent quand
// même pour les renforts).
export const lignesSuspensionJoueur = (lignes, { joueur_id: compte, ids = [] } = {}) =>
  (lignes || []).filter(l =>
    (compte && l.joueur_id === compte) || (l.equipe_joueur_id && ids.includes(l.equipe_joueur_id)))

// Les sanctions qui bloquent encore une convocation : celles qui n'ont pas
// déjà été forcées pour ce match (une convocation forcée ne se redemande pas).
export const suspensionsNonForcees = (lignes, forcees = new Set()) =>
  (lignes || []).filter(l => l.sanction_id && !forcees.has(l.sanction_id))

// « Suspendu · reste 1 match · Cumul d'avertissements » (le motif n'est donné
// que par la base, à ceux qui gèrent la sanction).
export const libelleBlocage = (lignes) => {
  const principale = suspensionPrincipale(lignes)
  return principale ? libelleSuspension({ ...principale, suspendu: true }, 'staff') : ''
}

// Question posée avant de forcer (cadrage section 6).
export const questionForcage = (lignes) => {
  const principale = suspensionPrincipale(lignes)
  const duree = principale ? libelleDuree(principale) : ''
  return `Ce joueur est suspendu${duree ? ` (${duree})` : ''}. Le convoquer quand même ? Le club sera informé de ce choix.`
}

// Un forçage saisi à l'écran est-il complet ? « Autre » demande une précision.
export const forcageValide = (f) =>
  !!f && RAISONS_FORCAGE.some(r => r.code === f.raison)
  && (f.raison !== 'autre' || String(f.precision || '').trim().length > 0)

// Date du match (timestamp ou date) → AAAA-MM-JJ.
export const dateMatchIso = (d) => (d ? String(d).slice(0, 10) : aujourdHuiIso())

// Qui est suspendu à la date du match convoqué (pas à aujourd'hui). Tableau
// plat de lignes { sanction_id, equipe_joueur_id, joueur_id, matchs_restants,
// date_fin, motif }.
export const chargerLignesSuspension = (supabase, dateMatch) =>
  lancer(supabase, 'discipline_suspensions', { p_date: dateMatchIso(dateMatch) })

// Sanctions déjà forcées pour chaque match : { [match_id]: Set(sanction_id) }.
// Deux lectures pour tous les matchs de l'écran.
export const chargerForcages = async (supabase, matchIds) => {
  if (!matchIds?.length) return {}
  const { data: convs, error } = await supabase.from('convocations').select('id, match_id').in('match_id', matchIds)
  if (error) throw new Error(`convocations : ${error.message}`)
  const matchDe = new Map((convs || []).map(c => [c.id, c.match_id]))
  if (!matchDe.size) return {}
  const { data: forcages, error: e2 } = await supabase.from('forcages_convocation')
    .select('convocation_id, sanction_id').in('convocation_id', [...matchDe.keys()])
  if (e2) throw new Error(`forcages_convocation : ${e2.message}`)
  const parMatch = {}
  for (const f of forcages || []) {
    const m = matchDe.get(f.convocation_id)
    if (!m) continue
    if (!parMatch[m]) parMatch[m] = new Set()
    parMatch[m].add(f.sanction_id)
  }
  return parMatch
}

// Enregistre les forçages d'un match une fois la convocation publiée (la ligne
// de convocation existe alors). forcages : [{ sanction_id, raison, precision }].
// Les sanctions déjà forcées pour ce match sont ignorées. Lève une erreur claire
// si l'enregistrement échoue : l'appelant doit alors le dire à l'écran.
export const enregistrerForcages = async (supabase, matchId, forcages) => {
  if (!forcages?.length) return 0
  const { data: conv, error } = await supabase.from('convocations').select('id').eq('match_id', matchId).maybeSingle()
  if (error || !conv) throw new Error(`convocation introuvable pour noter le forçage${error ? ` : ${error.message}` : ''}`)
  const { data: deja } = await supabase.from('forcages_convocation').select('sanction_id').eq('convocation_id', conv.id)
  const dejaFaits = new Set((deja || []).map(d => d.sanction_id))
  const lignes = forcages
    .filter(f => !dejaFaits.has(f.sanction_id))
    .map(f => ({
      convocation_id: conv.id, sanction_id: f.sanction_id, raison: f.raison,
      precision_raison: f.raison === 'autre' ? String(f.precision || '').trim() : '',
    }))
  if (!lignes.length) return 0
  const { error: e2 } = await supabase.from('forcages_convocation').insert(lignes)
  if (e2) throw new Error(`forçage non noté : ${e2.message}`)
  return lignes.length
}

// ---------------------------------------------------------------------------
// Registre discipline du club (bloc 7)
// ---------------------------------------------------------------------------

// Clé de regroupement d'une sanction par catégorie : la catégorie du club si on
// la connaît, sinon la clé texte copiée à la saisie, sinon « sans catégorie ».
export const cleCategorieSanction = (s) => s.club_categorie_id || s.categorie_cle || 'sans'

// Filtre le registre. etat : 'toutes' | 'en_cours' | 'terminees' | 'annulees'.
// Une sanction « en cours » est une suspension encore active (statutAffiche).
export const filtrerRegistre = (lignes = [], { categorie = 'toutes', saison = 'toutes', etat = 'toutes' } = {}) =>
  lignes.filter(s => {
    if (categorie !== 'toutes' && cleCategorieSanction(s) !== categorie) return false
    if (saison !== 'toutes' && s.saison !== saison) return false
    const a = s.statutAffiche || statutAffiche(s)
    if (etat === 'en_cours') return a === 'suspendu'
    if (etat === 'terminees') return a === 'terminee'
    if (etat === 'annulees') return a === 'annulee'
    return true
  })

// Total des amendes en centimes. Une sanction annulée n'est jamais comptée :
// la décision n'existe plus, l'amende non plus.
export const totalAmendes = (lignes = []) =>
  lignes.reduce((t, s) => (s.statut === 'annulee' ? t : t + (Number.isInteger(s.amende_centimes) ? s.amende_centimes : 0)), 0)

// Totaux d'amendes regroupés (par catégorie ou par saison).
// cle : fonction qui donne la clé de groupe d'une sanction.
// Retourne [{ cle, nb, amendes, total }] : nb = sanctions non annulées du groupe,
// amendes = nombre de sanctions qui portent une amende.
export const totauxParGroupe = (lignes = [], cle) => {
  const groupes = new Map()
  for (const s of lignes) {
    if (s.statut === 'annulee') continue
    const k = cle(s)
    const g = groupes.get(k) || { cle: k, nb: 0, amendes: 0, total: 0 }
    g.nb += 1
    if (Number.isInteger(s.amende_centimes) && s.amende_centimes > 0) { g.amendes += 1; g.total += s.amende_centimes }
    groupes.set(k, g)
  }
  return [...groupes.values()]
}

// Montant en euros pour l'écran : « 45 € », « 12,50 € », « 0 € ».
export const formaterEuros = (centimes) =>
  `${((centimes || 0) / 100).toLocaleString('fr-FR', { minimumFractionDigits: (centimes || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`

// Forçages du club, lisibles : une ligne par forçage avec joueur, match, qui,
// quand, raison. Lecture réservée par la base à ceux qui gèrent (pas de
// secrétaire ni de trésorier). Trois lectures pour tout l'écran.
export const chargerRegistreForcages = async (supabase, sanctions = []) => {
  const { data: forcages, error } = await supabase.from('forcages_convocation')
    .select('id, convocation_id, sanction_id, equipe_joueur_id, raison, precision_raison, force_par, force_le')
    .order('force_le', { ascending: false })
  if (error) throw new Error(`forcages_convocation : ${error.message}`)
  if (!forcages?.length) return []
  const convIds = [...new Set(forcages.map(f => f.convocation_id).filter(Boolean))]
  const parSanction = new Map(sanctions.map(s => [s.id, s]))
  let matchDe = new Map()
  if (convIds.length) {
    const { data: convs } = await supabase.from('convocations').select('id, match_id').in('id', convIds)
    const matchIds = [...new Set((convs || []).map(c => c.match_id).filter(Boolean))]
    if (matchIds.length) {
      const { data: matchs } = await supabase.from('matchs_equipe').select('id, date, adversaire').in('id', matchIds)
      const parMatch = new Map((matchs || []).map(m => [m.id, m]))
      matchDe = new Map((convs || []).map(c => [c.id, parMatch.get(c.match_id) || null]))
    }
  }
  const auteurIds = [...new Set(forcages.map(f => f.force_par).filter(Boolean))]
  let auteurs = new Map()
  if (auteurIds.length) {
    const { data: profils } = await supabase.from('profiles_public').select('id, prenom, nom').in('id', auteurIds)
    auteurs = new Map((profils || []).map(p => [p.id, [p.prenom, p.nom].filter(Boolean).join(' ')]))
  }
  return forcages.map(f => {
    const s = parSanction.get(f.sanction_id)
    return {
      ...f,
      joueur_nom: s?.joueur_nom || '',
      categorie: s ? cleCategorieSanction(s) : 'sans',
      match: matchDe.get(f.convocation_id) || null,
      auteur: auteurs.get(f.force_par) || '',
    }
  })
}
