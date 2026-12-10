import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  COUPES, TOURS, rangTour, libelleTour, estMatchCoupe, cleCoupe, nomCoupe, libelleCoupeTour,
  parcoursCoupes, bilanChampionnat, matchsChampionnat, COUPE_NON_PRECISEE,
} from '../src/lib/coupes.js'

let n = 0
const coupe = (coupeCode, tour, date, nous, eux, extra = {}) => ({
  id: `m${++n}`, competition: 'Coupe', coupe: coupeCode, coupe_tour: tour, date,
  score_nous: nous, score_eux: eux, tab_nous: null, tab_eux: null, ...extra,
})
const champ = (date, nous, eux) => ({ id: `m${++n}`, competition: 'Championnat', date, score_nous: nous, score_eux: eux })

test('la liste des tours est dans l\'ordre et sans doublon', () => {
  const codes = TOURS.map(t => t.code)
  assert.equal(new Set(codes).size, codes.length)
  assert.ok(rangTour('tour1') < rangTour('tour8'))
  assert.ok(rangTour('tour8') < rangTour('64es'))
  assert.ok(rangTour('32es') < rangTour('quarts'))
  assert.equal(rangTour('finale'), TOURS.length - 1)
  assert.equal(rangTour('inconnu'), -1)
  assert.equal(libelleTour('32es'), '32es de finale')
  assert.equal(libelleTour('1er Tour Fédéral'), '1er Tour Fédéral')
  assert.equal(libelleTour(null), '')
})

test('les 5 coupes de la contrainte SQL', () => {
  assert.deepEqual(COUPES.map(c => c.code), ['france', 'gambardella', 'regionale', 'district', 'autre'])
})

test('noms et clés : coupe précise, autre coupe, ancien match', () => {
  assert.equal(nomCoupe({ competition: 'Coupe', coupe: 'gambardella' }), 'Coupe Gambardella')
  assert.equal(nomCoupe({ competition: 'Coupe', coupe: 'autre', coupe_nom_libre: '  Coupe  des  Vétérans ' }), 'Coupe des Vétérans')
  assert.equal(nomCoupe({ competition: 'Coupe', coupe: 'autre' }), 'Autre coupe')
  assert.equal(nomCoupe({ competition: 'Coupe' }), COUPE_NON_PRECISEE)
  assert.equal(cleCoupe({ coupe: 'autre', coupe_nom_libre: 'Coupe X' }), cleCoupe({ coupe: 'autre', coupe_nom_libre: ' coupe x ' }))
  assert.equal(libelleCoupeTour({ competition: 'Coupe', coupe: 'gambardella', coupe_tour: '32es' }), 'Coupe Gambardella · 32es de finale')
  assert.equal(libelleCoupeTour({ competition: 'Coupe', coupe: 'gambardella' }), 'Coupe Gambardella')
  assert.equal(libelleCoupeTour({ competition: 'Coupe' }), COUPE_NON_PRECISEE)
})

test('estMatchCoupe : type Coupe, texte du scanner, ou coupe renseignée', () => {
  assert.equal(estMatchCoupe({ competition: 'Coupe' }), true)
  assert.equal(estMatchCoupe({ competition: 'COUPE GAMBARDELLA CRÉDIT AGRICOLE - U19 - U18 1er Tour Fédéral' }), true)
  assert.equal(estMatchCoupe({ competition: '', coupe: 'france' }), true)
  assert.equal(estMatchCoupe({ competition: 'Championnat' }), false)
  assert.equal(estMatchCoupe({ competition: 'Amical' }), false)
})

test('victoire : en lice, tour atteint, prochain tour inconnu', () => {
  const [p] = parcoursCoupes([coupe('gambardella', 'tour1', '2026-10-04', 3, 1)])
  assert.equal(p.statut, 'en_lice')
  assert.equal(p.tourAtteint.label, '1er tour')
  assert.equal(p.tourElimination, null)
  assert.equal(p.prochainTour, null)
  assert.equal(p.prochainMatch, null)
  assert.deepEqual([p.joues, p.v, p.n, p.d, p.pour, p.contre], [1, 1, 0, 0, 3, 1])
})

test('défaite : éliminé au tour de la défaite', () => {
  const [p] = parcoursCoupes([
    coupe('france', 'tour1', '2026-09-20', 2, 0),
    coupe('france', 'tour2', '2026-10-11', 0, 1),
  ])
  assert.equal(p.statut, 'elimine')
  assert.equal(p.tourElimination.label, '2e tour')
  assert.equal(p.tourAtteint.label, '2e tour')
  assert.equal(p.prochainTour, null)
  assert.deepEqual(p.tours.map(t => t.resultat), ['V', 'D'])
})

test('nul gagné aux tirs au but : toujours en lice', () => {
  const [p] = parcoursCoupes([coupe('gambardella', '32es', '2026-11-15', 1, 1, { tab_nous: 4, tab_eux: 3 })])
  assert.equal(p.statut, 'en_lice')
  assert.equal(p.v, 1)
  assert.equal(p.n, 0)
  assert.equal(p.pour, 1)
  assert.equal(p.contre, 1)
})

test('nul perdu aux tirs au but : éliminé, buts du temps réglementaire seulement', () => {
  const [p] = parcoursCoupes([coupe('gambardella', '16es', '2026-12-06', 2, 2, { tab_nous: 2, tab_eux: 4 })])
  assert.equal(p.statut, 'elimine')
  assert.equal(p.tourElimination.label, '16es de finale')
  assert.equal(p.d, 1)
  assert.equal(p.pour, 2)
  assert.equal(p.contre, 2)
})

test('nul sans tirs au but : à confirmer, ni éliminé ni en lice', () => {
  const [p] = parcoursCoupes([coupe('regionale', 'tour3', '2026-11-01', 0, 0)])
  assert.equal(p.statut, 'a_confirmer')
  assert.equal(p.n, 1)
})

test('victoire en finale : vainqueur', () => {
  const [p] = parcoursCoupes([
    coupe('district', 'demies', '2027-04-10', 1, 0),
    coupe('district', 'finale', '2027-05-15', 2, 1),
  ])
  assert.equal(p.statut, 'vainqueur')
  assert.equal(p.tourAtteint.label, 'Finale')
})

test('défaite en finale : éliminé en finale', () => {
  const [p] = parcoursCoupes([coupe('district', 'finale', '2027-05-15', 0, 3)])
  assert.equal(p.statut, 'elimine')
  assert.equal(p.tourElimination.label, 'Finale')
})

test('prochain tour : seulement si un match à venir porte son tour', () => {
  const aVenir = coupe('france', 'tour3', '2026-11-08', '', '')
  const [p] = parcoursCoupes([coupe('france', 'tour2', '2026-10-11', 1, 0), aVenir])
  assert.equal(p.statut, 'en_lice')
  assert.equal(p.prochainTour, '3e tour')
  assert.equal(p.prochainMatch.id, aVenir.id)
  assert.equal(p.tourAtteint.label, '3e tour')
  assert.equal(p.joues, 1)
  assert.equal(p.tours.at(-1).resultat, null)

  const sansTour = coupe('france', null, '2026-11-08', null, null)
  const [q] = parcoursCoupes([coupe('france', 'tour2', '2026-10-11', 1, 0), sansTour])
  assert.equal(q.prochainTour, null)
  assert.equal(q.prochainMatch.id, sansTour.id)
})

test('un match à venir seul : en lice, rien de joué', () => {
  const [p] = parcoursCoupes([coupe('france', 'tour1', '2026-09-20', null, null)])
  assert.equal(p.statut, 'en_lice')
  assert.equal(p.joues, 0)
  assert.equal(p.prochainTour, '1er tour')
})

test('ancien match de coupe sans coupe ni tour : « Coupe (non précisée) », rien de perdu', () => {
  const ancien = { id: 'old', competition: 'Coupe', date: '2026-02-01', score_nous: 2, score_eux: 1 }
  const [p] = parcoursCoupes([ancien])
  assert.equal(p.nom, COUPE_NON_PRECISEE)
  assert.equal(p.precisee, false)
  assert.equal(p.tourAtteint, null)
  assert.equal(p.tours.length, 0)
  assert.equal(p.matchsSansTour.length, 1)
  assert.equal(p.joues, 1)
  assert.equal(p.statut, 'en_lice')
})

test('texte du scanner sans coupe renseignée : regroupé en non précisée', () => {
  const scan = { id: 's', competition: 'COUPE GAMBARDELLA CRÉDIT AGRICOLE - U19 - U18 1er Tour Fédéral', date: '2026-10-04', score_nous: 0, score_eux: 2 }
  const [p] = parcoursCoupes([scan])
  assert.equal(p.nom, COUPE_NON_PRECISEE)
  assert.equal(p.statut, 'elimine')
  assert.equal(p.tourElimination, null)
})

test('deux coupes en parallèle : deux parcours indépendants, la plus récente d\'abord', () => {
  const ps = parcoursCoupes([
    coupe('gambardella', 'tour1', '2026-10-04', 1, 0),
    coupe('district', 'tour1', '2026-10-18', 0, 2),
    coupe('gambardella', '32es', '2026-11-22', 2, 0),
    champ('2026-11-29', 1, 1),
  ])
  assert.equal(ps.length, 2)
  assert.equal(ps[0].cle, 'gambardella')
  assert.equal(ps[0].statut, 'en_lice')
  assert.equal(ps[0].tourAtteint.label, '32es de finale')
  assert.equal(ps[1].cle, 'district')
  assert.equal(ps[1].statut, 'elimine')
})

test('deux « autre coupe » de noms différents restent séparées', () => {
  const ps = parcoursCoupes([
    coupe('autre', 'tour1', '2026-10-04', 1, 0, { coupe_nom_libre: 'Coupe A' }),
    coupe('autre', 'tour1', '2026-10-11', 1, 0, { coupe_nom_libre: 'Coupe B' }),
  ])
  assert.deepEqual(ps.map(p => p.nom).sort(), ['Coupe A', 'Coupe B'])
})

test('l\'ordre de saisie ne compte pas, seule la chronologie décide', () => {
  const [p] = parcoursCoupes([
    coupe('france', 'tour2', '2026-10-11', 0, 1),
    coupe('france', 'tour1', '2026-09-20', 2, 0),
  ])
  assert.equal(p.statut, 'elimine')
  assert.deepEqual(p.tours.map(t => t.code), ['tour1', 'tour2'])
})

test('bilan championnat : points sur le championnat seul', () => {
  const matchs = [
    champ('2026-09-06', 2, 0), champ('2026-09-13', 1, 1), champ('2026-09-20', 0, 3), champ('2026-09-27', null, null),
    coupe('france', 'tour1', '2026-10-04', 4, 0),
    { id: 'a', competition: 'Amical', date: '2026-08-30', score_nous: 5, score_eux: 0 },
  ]
  const b = bilanChampionnat(matchs)
  assert.deepEqual([b.joues, b.v, b.n, b.d, b.pour, b.contre, b.points, b.diff], [3, 1, 1, 1, 3, 4, 4, -1])
  assert.equal(matchsChampionnat(matchs).length, 4)
})

test('bilan championnat vide : zéro partout', () => {
  assert.deepEqual(bilanChampionnat([]), { joues: 0, v: 0, n: 0, d: 0, pour: 0, contre: 0, points: 0, diff: 0 })
  assert.deepEqual(bilanChampionnat(null), { joues: 0, v: 0, n: 0, d: 0, pour: 0, contre: 0, points: 0, diff: 0 })
  assert.deepEqual(parcoursCoupes(undefined), [])
})

import { champsCoupeAEnregistrer, libelleCompetitionMatch } from '../src/lib/coupes.js'

test('champsCoupeAEnregistrer : coupe gardée, hors coupe tout vidé', () => {
  assert.deepEqual(champsCoupeAEnregistrer({ competition: 'Coupe', coupe: 'gambardella', coupe_tour: '32es', coupe_nom_libre: 'x' }), { coupe: 'gambardella', coupe_tour: '32es', coupe_nom_libre: null })
  assert.deepEqual(champsCoupeAEnregistrer({ competition: 'Amical', coupe: 'france', coupe_tour: '32es' }), { coupe: null, coupe_tour: null, coupe_nom_libre: null })
  assert.deepEqual(champsCoupeAEnregistrer({ competition: 'Coupe', coupe: '', coupe_tour: '' }), { coupe: null, coupe_tour: null, coupe_nom_libre: null })
})

test('libelleCompetitionMatch : coupe et tour, sinon type saisi', () => {
  assert.equal(libelleCompetitionMatch({ competition: 'Coupe', coupe: 'gambardella', coupe_tour: '32es' }), 'Coupe Gambardella · 32es de finale')
  assert.equal(libelleCompetitionMatch({ competition: 'Coupe' }), 'Coupe')
})
