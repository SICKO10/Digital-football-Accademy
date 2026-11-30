// Tests de src/lib/sanctions.js : formatage de l'état d'une sanction et
// chargement (un appel par écran). Le décompte des matchs purgés est fait par
// la base (banc SQL : docs/discipline/banc-test) ; ici on vérifie ce que
// l'écran en fait, sur les mêmes cas limites.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MOTIFS_SANCTION, libelleMotif, typeMatch, normaliserCompetition, formaterDate,
  libelleDuree, libelleSuspension, statutAffiche, avertissementsDecompte,
  indexerParJoueur, suspensionPrincipale, chargerSanctions, chargerSuspensions,
  chargerMesSanctions, decisionsASaisir,
} from '../src/lib/sanctions.js'

const JOUR = '2026-11-27'

// --- Type de match : amical ignoré, doute jamais compté ----------------------

test('typeMatch : championnat et coupe comptent, amical non, le doute est à préciser', () => {
  assert.equal(typeMatch('Championnat'), 'officiel')
  assert.equal(typeMatch('  coupe '), 'officiel')
  assert.equal(typeMatch('Amical'), 'amical')
  assert.equal(typeMatch(''), 'a_preciser')
  assert.equal(typeMatch(null), 'a_preciser')
  assert.equal(typeMatch('U17 D1'), 'a_preciser')
  assert.equal(typeMatch('Coupe de France'), 'a_preciser')
})

test('normaliserCompetition : le scanner ne garde que ce qui est sans doute possible', () => {
  assert.equal(normaliserCompetition('championnat'), 'Championnat')
  assert.equal(normaliserCompetition('Coupe de France'), 'Coupe')
  assert.equal(normaliserCompetition('Match amical'), 'Amical')
  assert.equal(normaliserCompetition('Matchs amicaux'), 'Amical')
  assert.equal(normaliserCompetition('Championnat U17 D1'), 'Championnat')
  assert.equal(normaliserCompetition('U17 D1'), '')
  assert.equal(normaliserCompetition(''), '')
  assert.equal(normaliserCompetition(undefined), '')
  // Indices contradictoires : on ne devine pas.
  assert.equal(normaliserCompetition('Coupe du championnat'), '')
  // Le résultat est toujours reconnu comme officiel ou amical par la base.
  for (const t of ['Championnat', 'Coupe', 'Amical']) {
    assert.notEqual(typeMatch(normaliserCompetition(t)), 'a_preciser')
  }
})

// --- Mots -------------------------------------------------------------------

test('formaterDate : JJ/MM sans décalage de fuseau', () => {
  assert.equal(formaterDate('2026-12-14'), '14/12')
  assert.equal(formaterDate('2027-01-01'), '01/01')
  assert.equal(formaterDate(null), '')
  assert.equal(formaterDate('n importe quoi'), '')
})

test('motifs : liste fermée de 8, libellés retrouvés par code', () => {
  assert.equal(MOTIFS_SANCTION.length, 8)
  assert.equal(libelleMotif('cumul_avertissements'), 'Cumul d\'avertissements')
  assert.equal(libelleMotif('inconnu'), '')
  assert.equal(libelleMotif(null), '')
})

test('libelleDuree : matchs seuls, date seule, les deux (D4), plus rien', () => {
  assert.equal(libelleDuree({ matchs_restants: 1, date_fin: null }, JOUR), 'reste 1 match')
  assert.equal(libelleDuree({ matchs_restants: 2, date_fin: null }, JOUR), 'reste 2 matchs')
  assert.equal(libelleDuree({ matchs_restants: null, date_fin: '2026-12-14' }, JOUR), 'jusqu\'au 14/12')
  assert.equal(libelleDuree({ matchs_restants: 2, date_fin: '2027-01-15' }, JOUR), 'reste 2 matchs et jusqu\'au 15/01')
  assert.equal(libelleDuree({ matchs_restants: 0, date_fin: '2026-11-20' }, JOUR), '')
  assert.equal(libelleDuree({ matchs_restants: 0, date_fin: null }, JOUR), '')
  // La date du jour de fin compte encore.
  assert.equal(libelleDuree({ matchs_restants: 0, date_fin: JOUR }, JOUR), `jusqu'au 27/11`)
})

test('libelleSuspension : staff, joueur, parent, sans honte, sans tiret long', () => {
  const ligne = { suspendu: true, matchs_restants: 1, date_fin: null, motif: 'cumul_avertissements' }
  assert.equal(libelleSuspension(ligne, 'staff', JOUR), 'Suspendu · reste 1 match · Cumul d\'avertissements')
  assert.equal(libelleSuspension(ligne, 'joueur', JOUR), 'Tu es suspendu. Reste 1 match.')
  assert.equal(libelleSuspension(ligne, 'parent', JOUR), 'Votre enfant est suspendu. Reste 1 match.')
  const date = { suspendu: true, matchs_restants: null, date_fin: '2026-12-14' }
  assert.equal(libelleSuspension(date, 'joueur', JOUR), 'Tu es suspendu. Jusqu\'au 14/12.')
  assert.equal(libelleSuspension(date, 'staff', JOUR), 'Suspendu · jusqu\'au 14/12')
  const fini = { suspendu: false, matchs_restants: 0, date_fin: null }
  assert.equal(libelleSuspension(fini, 'joueur', JOUR), 'Ta suspension est terminée.')
  assert.equal(libelleSuspension(fini, 'parent', JOUR), 'La suspension de votre enfant est terminée.')
  assert.equal(libelleSuspension(fini, 'staff', JOUR), 'Suspension terminée')
  for (const vue of ['staff', 'joueur', 'parent']) {
    for (const l of [ligne, date, fini]) {
      const t = libelleSuspension(l, vue, JOUR)
      assert.ok(!t.includes('—') && !t.includes('–'), t)
    }
  }
})

test('libelleSuspension : le motif n\'apparaît que si la base l\'a donné, jamais côté famille', () => {
  const sansMotif = { suspendu: true, matchs_restants: 1, motif: null }
  assert.equal(libelleSuspension(sansMotif, 'staff', JOUR), 'Suspendu · reste 1 match')
  const avecMotif = { suspendu: true, matchs_restants: 1, motif: 'exclusion_propos' }
  assert.ok(!libelleSuspension(avecMotif, 'joueur', JOUR).includes('propos'))
  assert.ok(!libelleSuspension(avecMotif, 'parent', JOUR).includes('propos'))
})

test('libelleSuspension : sans calcul de la base, on retombe sur la durée restante', () => {
  assert.equal(libelleSuspension({ matchs_restants: 2 }, 'staff', JOUR), 'Suspendu · reste 2 matchs')
  assert.equal(libelleSuspension({ matchs_restants: 0 }, 'staff', JOUR), 'Suspension terminée')
})

// --- Cas limites du banc SQL, vus côté écran ---------------------------------

test('statutAffiche : annulée, suspendu, terminée ; « purgée » n\'est jamais stockée', () => {
  assert.equal(statutAffiche({ statut: 'annulee', suspendu: false }), 'annulee')
  assert.equal(statutAffiche({ statut: 'active', suspendu: true }), 'suspendu')
  assert.equal(statutAffiche({ statut: 'active', suspendu: false }), 'terminee')
})

test('correction manuelle : 2 matchs, 1 purgé, correction de 1 = plus de suspension', () => {
  // La base calcule restants = fermes - purgés - correction = 2 - 1 - 1 = 0.
  const ligne = { statut: 'active', matchs_restants: 0, suspendu: false, terminee: true }
  assert.equal(libelleSuspension(ligne, 'staff', JOUR), 'Suspension terminée')
  assert.equal(statutAffiche(ligne), 'terminee')
})

test('report : une correction négative rallonge la sanction', () => {
  // 2 fermes, 1 purgé, correction -1 : il reste 2 matchs.
  const ligne = { statut: 'active', matchs_restants: 2, suspendu: true }
  assert.equal(libelleDuree(ligne, JOUR), 'reste 2 matchs')
})

test('match amical, match sans score, joueur présent sur la feuille : rien n\'est purgé, la sanction reste entière', () => {
  // La base ignore ces matchs : restants = fermes. L'écran affiche tout le reste.
  const ligne = { statut: 'active', matchs_restants: 2, suspendu: true, matchs_purges: 0 }
  assert.equal(libelleSuspension(ligne, 'staff', JOUR), 'Suspendu · reste 2 matchs')
})

test('sanction à date : suspendu jusqu\'au jour inclus, terminée le lendemain', () => {
  const ligne = { date_fin: '2026-12-14', matchs_restants: null }
  assert.equal(libelleDuree(ligne, '2026-12-14'), 'jusqu\'au 14/12')
  assert.equal(libelleDuree(ligne, '2026-12-15'), '')
})

test('avertissements : type à préciser et match sans feuille, non comptés', () => {
  assert.deepEqual(avertissementsDecompte({ matchs_a_preciser: 0, matchs_sans_feuille: 0 }), [])
  assert.deepEqual(avertissementsDecompte({ matchs_a_preciser: 1, matchs_sans_feuille: 0 }),
    ['1 match au type à préciser (non compté)'])
  assert.deepEqual(avertissementsDecompte({ matchs_a_preciser: 2, matchs_sans_feuille: 3 }),
    ['2 matchs au type à préciser (non comptés)', '3 matchs officiels sans feuille de joueurs (non comptés)'])
  assert.deepEqual(avertissementsDecompte({}), [])
})

// --- Regroupements ----------------------------------------------------------

test('indexerParJoueur et suspensionPrincipale', () => {
  const lignes = [
    { sanction_id: 'a', equipe_joueur_id: 'j1', matchs_restants: 1, date_fin: null },
    { sanction_id: 'b', equipe_joueur_id: 'j1', matchs_restants: 3, date_fin: null },
    { sanction_id: 'c', equipe_joueur_id: 'j2', matchs_restants: 0, date_fin: '2026-12-14' },
    { sanction_id: 'd', equipe_joueur_id: null, matchs_restants: 1 },
  ]
  const index = indexerParJoueur(lignes)
  assert.equal(index.size, 2)
  assert.equal(index.get('j1').length, 2)
  assert.equal(suspensionPrincipale(index.get('j1')).sanction_id, 'b')
  assert.equal(suspensionPrincipale(index.get('j2')).sanction_id, 'c')
  assert.equal(suspensionPrincipale([]), null)
  assert.equal(suspensionPrincipale(undefined), null)
  assert.equal(indexerParJoueur(undefined).size, 0)
})

// --- Chargement : un appel par écran ----------------------------------------

const faux = ({ table = { data: [], error: null }, rpc = {} } = {}) => {
  const appels = { tables: [], rpc: [] }
  const client = {
    from: (nom) => {
      appels.tables.push(nom)
      const chaine = { select: () => chaine, order: () => Promise.resolve(table) }
      return chaine
    },
    rpc: (nom, args) => {
      appels.rpc.push({ nom, args })
      return Promise.resolve(rpc[nom] || { data: [], error: null })
    },
  }
  return { client, appels }
}

test('chargerSanctions : deux requêtes pour tout l\'écran, état recollé, suspendus d\'abord', async () => {
  const { client, appels } = faux({
    table: { data: [
      { id: 's1', date_decision: '2026-11-20', statut: 'active', motif: 'cumul_avertissements', equipe_joueur_id: 'j1' },
      { id: 's2', date_decision: '2026-11-25', statut: 'active', motif: 'exclusion_propos', equipe_joueur_id: 'j2' },
      { id: 's3', date_decision: '2026-11-26', statut: 'annulee', motif: 'autre', equipe_joueur_id: 'j3' },
    ], error: null },
    rpc: { discipline_etat_sanctions: { data: [
      { sanction_id: 's1', matchs_restants: 1, suspendu: true, matchs_a_preciser: 2, matchs_sans_feuille: 0 },
      { sanction_id: 's2', matchs_restants: 0, suspendu: false, terminee: true },
    ], error: null } },
  })
  const liste = await chargerSanctions(client, JOUR)
  assert.deepEqual(appels.tables, ['sanctions_discipline'])
  assert.equal(appels.rpc.length, 1)
  assert.deepEqual(appels.rpc[0], { nom: 'discipline_etat_sanctions', args: { p_date: JOUR } })
  assert.deepEqual(liste.map(s => s.id), ['s1', 's3', 's2'])
  assert.equal(liste[0].statutAffiche, 'suspendu')
  assert.equal(liste[0].matchs_restants, 1)
  assert.equal(liste[0].matchs_a_preciser, 2)
  assert.equal(liste[1].statutAffiche, 'annulee')
  assert.equal(liste[2].statutAffiche, 'terminee')
})

test('chargerSanctions : une erreur de la base remonte avec son contexte', async () => {
  const a = faux({ table: { data: null, error: { message: 'refusé' } } })
  await assert.rejects(() => chargerSanctions(a.client, JOUR), /sanctions_discipline : refusé/)
  const b = faux({ rpc: { discipline_etat_sanctions: { data: null, error: { message: 'boom' } } } })
  await assert.rejects(() => chargerSanctions(b.client, JOUR), /discipline_etat_sanctions : boom/)
})

test('chargerSuspensions : une seule requête, évaluée à la date du match', async () => {
  const { client, appels } = faux({ rpc: { discipline_suspensions: { data: [
    { sanction_id: 'a', equipe_joueur_id: 'j1', matchs_restants: 1 },
    { sanction_id: 'b', equipe_joueur_id: 'j2', matchs_restants: 2 },
  ], error: null } } })
  const index = await chargerSuspensions(client, '2026-12-05')
  assert.equal(appels.rpc.length, 1)
  assert.deepEqual(appels.rpc[0], { nom: 'discipline_suspensions', args: { p_date: '2026-12-05' } })
  assert.equal(index.get('j1')[0].matchs_restants, 1)
  assert.equal(index.has('j3'), false)
})

test('chargerMesSanctions : joueur et parent, une requête', async () => {
  const { client, appels } = faux({ rpc: { discipline_mes_sanctions: { data: [
    { sanction_id: 'a', matchs_restants: 1, suspendu: true, motif: 'cumul_avertissements' },
  ], error: null } } })
  const mes = await chargerMesSanctions(client, JOUR)
  assert.equal(appels.rpc.length, 1)
  assert.equal(appels.rpc[0].nom, 'discipline_mes_sanctions')
  assert.equal(mes.length, 1)
  assert.equal(libelleSuspension(mes[0], 'parent', JOUR), 'Votre enfant est suspendu. Reste 1 match.')
})

// --- Alertes « décision à saisir » (bloc 4) ---------------------------------

const ligne = (date, o = {}) => ({ equipe_joueur_id: 'j1', match_id: `m-${date}`, date, adversaire: 'X', carton_jaune: false, carton_rouge: false, ...o })

test('decisionsASaisir : un rouge récent donne une alerte, un amical aussi (le carton existe)', () => {
  const r = decisionsASaisir({ lignes: [ligne('2026-11-22', { carton_rouge: true })], aujourdHui: JOUR })
  assert.equal(r.length, 1)
  assert.equal(r[0].nature, 'rouge')
})

test('decisionsASaisir : trois jaunes en moins de 3 mois, alerte sur le match du troisième', () => {
  const lignes = [ligne('2026-10-05', { carton_jaune: true }), ligne('2026-11-02', { carton_jaune: true }), ligne('2026-11-22', { carton_jaune: true })]
  const r = decisionsASaisir({ lignes, aujourdHui: JOUR })
  assert.deepEqual(r.map(a => [a.nature, a.date]), [['cumul', '2026-11-22']])
})

test('decisionsASaisir : deux jaunes seulement, ou trois jaunes trop espacés : rien', () => {
  assert.equal(decisionsASaisir({ lignes: [ligne('2026-11-02', { carton_jaune: true }), ligne('2026-11-22', { carton_jaune: true })], aujourdHui: JOUR }).length, 0)
  const espaces = [ligne('2026-08-15', { carton_jaune: true }), ligne('2026-11-02', { carton_jaune: true }), ligne('2026-11-22', { carton_jaune: true })]
  assert.equal(decisionsASaisir({ lignes: espaces, aujourdHui: JOUR }).length, 0)
})

test('decisionsASaisir : match avec jaune et rouge = une seule alerte (rouge)', () => {
  const lignes = [ligne('2026-10-05', { carton_jaune: true }), ligne('2026-11-02', { carton_jaune: true }), ligne('2026-11-22', { carton_jaune: true, carton_rouge: true })]
  assert.deepEqual(decisionsASaisir({ lignes, aujourdHui: JOUR }).map(a => a.nature), ['rouge'])
})

test('decisionsASaisir : fenêtre de 60 jours', () => {
  assert.equal(decisionsASaisir({ lignes: [ligne('2026-09-20', { carton_rouge: true })], aujourdHui: JOUR }).length, 0)
  assert.equal(decisionsASaisir({ lignes: [ligne('2026-10-01', { carton_rouge: true })], aujourdHui: JOUR }).length, 1)
})

test('decisionsASaisir : close par une sanction d\'origine, un « pas de sanction » ou une décision saisie à la main', () => {
  const lignes = [ligne('2026-11-22', { carton_rouge: true })]
  const origine = [{ equipe_joueur_id: 'j1', statut: 'annulee', date_decision: '2026-11-01', origine_nature: 'rouge', origine_match_id: 'm-2026-11-22' }]
  assert.equal(decisionsASaisir({ lignes, sanctions: origine, aujourdHui: JOUR }).length, 0)
  assert.equal(decisionsASaisir({ lignes, traitees: [{ equipe_joueur_id: 'j1', nature: 'rouge', match_id: 'm-2026-11-22' }], aujourdHui: JOUR }).length, 0)
  const manuelle = [{ equipe_joueur_id: 'j1', statut: 'active', date_decision: '2026-11-25', origine_nature: null, origine_match_id: null }]
  assert.equal(decisionsASaisir({ lignes, sanctions: manuelle, aujourdHui: JOUR }).length, 0)
  const ancienne = [{ equipe_joueur_id: 'j1', statut: 'active', date_decision: '2026-11-10' }]
  assert.equal(decisionsASaisir({ lignes, sanctions: ancienne, aujourdHui: JOUR }).length, 1)
  const autreJoueur = [{ equipe_joueur_id: 'j2', statut: 'active', date_decision: '2026-11-25' }]
  assert.equal(decisionsASaisir({ lignes, sanctions: autreJoueur, aujourdHui: JOUR }).length, 1)
})

// ---------------------------------------------------------------------------
// Convocations : blocage et forçage (bloc 5)
// ---------------------------------------------------------------------------
import {
  lignesSuspensionJoueur, suspensionsNonForcees, libelleBlocage, questionForcage,
  forcageValide, RAISONS_FORCAGE, enregistrerForcages,
} from '../src/lib/sanctions.js'

const lignesBloc = [
  { sanction_id: 's1', equipe_joueur_id: 'e1', joueur_id: 'c1', matchs_restants: 1, date_fin: null, motif: 'cumul_avertissements' },
  { sanction_id: 's2', equipe_joueur_id: 'e2', joueur_id: 'c2', matchs_restants: 0, date_fin: '2026-12-14', motif: null },
]

test('blocage : retrouve les suspensions d un joueur par compte ou par ligne d effectif', () => {
  assert.equal(lignesSuspensionJoueur(lignesBloc, { joueur_id: 'c1', ids: [] }).length, 1)
  assert.equal(lignesSuspensionJoueur(lignesBloc, { joueur_id: null, ids: ['e2'] }).length, 1)
  assert.equal(lignesSuspensionJoueur(lignesBloc, { joueur_id: 'c9', ids: ['e9'] }).length, 0)
})

test('blocage : un forçage déjà noté pour ce match ne bloque plus', () => {
  assert.equal(suspensionsNonForcees(lignesBloc, new Set()).length, 2)
  assert.equal(suspensionsNonForcees(lignesBloc, new Set(['s1'])).length, 1)
  assert.equal(suspensionsNonForcees(lignesBloc, new Set(['s1', 's2'])).length, 0)
})

test('blocage : affiche le reste, la date de fin et le motif', () => {
  assert.equal(libelleBlocage([lignesBloc[0]]), "Suspendu · reste 1 match · Cumul d'avertissements")
  assert.match(libelleBlocage([lignesBloc[1]]), /^Suspendu · jusqu'au 14\/12/)
  assert.equal(libelleBlocage([]), '')
})

test('blocage : la question du cadrage', () => {
  assert.equal(questionForcage([lignesBloc[0]]), 'Ce joueur est suspendu (reste 1 match). Le convoquer quand même ? Le club sera informé de ce choix.')
})

test('forçage : « Autre » exige une précision, les raisons inconnues sont refusées', () => {
  assert.deepEqual(RAISONS_FORCAGE.map(r => r.code), ['deja_purgee_ailleurs', 'erreur_saisie', 'autre'])
  assert.equal(forcageValide({ raison: 'erreur_saisie' }), true)
  assert.equal(forcageValide({ raison: 'autre', precision: '  ' }), false)
  assert.equal(forcageValide({ raison: 'autre', precision: 'Appel gagné' }), true)
  assert.equal(forcageValide({ raison: 'bidon' }), false)
  assert.equal(forcageValide(undefined), false)
})

test('forçage : un enregistrement par sanction, sans doublon, erreur claire si la base refuse', async () => {
  const insere = []
  const faux = (erreurInsert) => ({
    from: (table) => {
      if (table === 'convocations') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'cv1' } }) }) }) }
      return {
        select: () => ({ eq: async () => ({ data: [{ sanction_id: 's1' }] }) }),
        insert: async (rows) => { insere.push(...rows); return { error: erreurInsert } },
      }
    },
  })
  const n = await enregistrerForcages(faux(null), 'm1', [
    { sanction_id: 's1', raison: 'erreur_saisie' },
    { sanction_id: 's2', raison: 'autre', precision: ' Appel gagné ' },
  ])
  assert.equal(n, 1)
  assert.deepEqual(insere, [{ convocation_id: 'cv1', sanction_id: 's2', raison: 'autre', precision_raison: 'Appel gagné' }])
  await assert.rejects(
    enregistrerForcages(faux({ message: 'droit insuffisant' }), 'm1', [{ sanction_id: 's3', raison: 'erreur_saisie' }]),
    /forçage non noté : droit insuffisant/)
})

test('cartons : amical et tournoi ne comptent pas, le reste compte', async () => {
  const { cartonsCompteDansMatch } = await import('../src/lib/sanctions.js')
  assert.equal(cartonsCompteDansMatch('Amical'), false)
  assert.equal(cartonsCompteDansMatch(' amical '), false)
  assert.equal(cartonsCompteDansMatch('Tournoi de Noël'), false)
  assert.equal(cartonsCompteDansMatch('Championnat'), true)
  assert.equal(cartonsCompteDansMatch('Coupe'), true)
  assert.equal(cartonsCompteDansMatch('U17 D1 - U17 - U16'), true)
  assert.equal(cartonsCompteDansMatch(''), true)
  assert.equal(cartonsCompteDansMatch(null), true)
})

test('alertesSuspension : texte joueur et parent, match cité seulement s\'il est officiel et couvert', async () => {
  const { alertesSuspension } = await import('../src/lib/sanctions.js')
  const base = { sanction_id: 's1', equipe_joueur_id: 'ej1', suspendu: true, matchs_restants: 1, date_fin: null }
  const match = { date: '2026-12-05', competition: 'Championnat', adversaire: 'Lyon' }
  const j = alertesSuspension({ sanctions: [base], equipeJoueurIds: ['ej1'], vue: 'joueur', aujourdHui: JOUR, prochainMatch: match })
  assert.equal(j.length, 1)
  assert.equal(j[0].texte, 'Tu es suspendu. Reste 1 match.')
  assert.match(j[0].detail, /contre Lyon/)
  const p = alertesSuspension({ sanctions: [base], equipeJoueurIds: ['ej1'], vue: 'parent', aujourdHui: JOUR })
  assert.equal(p[0].texte, 'Votre enfant est suspendu. Reste 1 match.')
  assert.equal(p[0].detail, null)
  const avecMotif = alertesSuspension({ sanctions: [{ ...base, motif: 'cumul_avertissements' }], equipeJoueurIds: ['ej1'], aujourdHui: JOUR, prochainMatch: match })
  assert.match(avecMotif[0].detail, /^Motif : .+\. Match concerné/)
  // amical : pas de match cité
  assert.equal(alertesSuspension({ sanctions: [base], equipeJoueurIds: ['ej1'], aujourdHui: JOUR, prochainMatch: { ...match, competition: 'Amical' } })[0].detail, null)
  // autre enfant, ou plus suspendu : rien
  assert.equal(alertesSuspension({ sanctions: [base], equipeJoueurIds: ['ej2'], aujourdHui: JOUR }).length, 0)
  assert.equal(alertesSuspension({ sanctions: [{ ...base, suspendu: false }], equipeJoueurIds: ['ej1'], aujourdHui: JOUR }).length, 0)
  // jusqu'au : match couvert seulement s'il est avant la date de fin
  const jusque = { ...base, matchs_restants: null, date_fin: '2026-12-10' }
  assert.ok(alertesSuspension({ sanctions: [jusque], equipeJoueurIds: ['ej1'], aujourdHui: JOUR, prochainMatch: match })[0].detail)
  assert.equal(alertesSuspension({ sanctions: [jusque], equipeJoueurIds: ['ej1'], aujourdHui: JOUR, prochainMatch: { ...match, date: '2026-12-20' } })[0].detail, null)
})

// ---- Registre discipline du club (bloc 7) ----
import {
  cleCategorieSanction, filtrerRegistre, totalAmendes, totauxParGroupe, formaterEuros,
} from '../src/lib/sanctions.js'

const S = (o) => ({ id: o.id, club_categorie_id: o.cat, saison: o.saison || '2026-2027', statut: o.statut || 'active', suspendu: !!o.suspendu, amende_centimes: o.amende ?? null, ...o.reste })

test('registre : filtre par catégorie, saison et état', () => {
  const l = [
    S({ id: 1, cat: 'u13', suspendu: true, amende: 2500 }),
    S({ id: 2, cat: 'u13', amende: 1000 }),
    S({ id: 3, cat: 'u15', saison: '2025-2026', amende: 4000 }),
    S({ id: 4, cat: 'u15', statut: 'annulee', amende: 9900 }),
  ]
  assert.equal(filtrerRegistre(l).length, 4)
  assert.deepEqual(filtrerRegistre(l, { categorie: 'u13' }).map(s => s.id), [1, 2])
  assert.deepEqual(filtrerRegistre(l, { saison: '2025-2026' }).map(s => s.id), [3])
  assert.deepEqual(filtrerRegistre(l, { etat: 'en_cours' }).map(s => s.id), [1])
  assert.deepEqual(filtrerRegistre(l, { etat: 'terminees' }).map(s => s.id), [2, 3])
  assert.deepEqual(filtrerRegistre(l, { etat: 'annulees' }).map(s => s.id), [4])
})

test('registre : total des amendes sans les annulées, par catégorie', () => {
  const l = [
    S({ id: 1, cat: 'u13', amende: 2500 }),
    S({ id: 2, cat: 'u13', amende: 1050 }),
    S({ id: 3, cat: 'u15', amende: null }),
    S({ id: 4, cat: 'u15', statut: 'annulee', amende: 9900 }),
  ]
  assert.equal(totalAmendes(l), 3550)
  const g = totauxParGroupe(l, cleCategorieSanction)
  assert.deepEqual(g.find(x => x.cle === 'u13'), { cle: 'u13', nb: 2, amendes: 2, total: 3550 })
  assert.deepEqual(g.find(x => x.cle === 'u15'), { cle: 'u15', nb: 1, amendes: 0, total: 0 })
  assert.equal(totalAmendes([]), 0)
})

test('registre : euros et clé de catégorie', () => {
  assert.equal(formaterEuros(4500).replace(/\s/g, ' '), '45 €')
  assert.equal(formaterEuros(1250).replace(/\s/g, ' '), '12,50 €')
  assert.equal(formaterEuros(0), '0 €')
  assert.equal(cleCategorieSanction({ club_categorie_id: 'a', categorie_cle: 'u13' }), 'a')
  assert.equal(cleCategorieSanction({ categorie_cle: 'u13' }), 'u13')
  assert.equal(cleCategorieSanction({}), 'sans')
})
