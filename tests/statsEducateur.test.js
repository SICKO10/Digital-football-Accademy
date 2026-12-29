import test from 'node:test'
import assert from 'node:assert/strict'
import {
  serieVictoires, serieSansEncaisser, plusLargeVictoire, recordsEducateur, cumulerCompteurs,
  largeursVND, libelleResultat, chiffresCarte, bilansDuPerimetre, perimetreParDefaut, equipesDeLaSaison, matchsOrdonnes,
} from '../src/lib/statsEducateur.js'

const m = (id, date, nous, eux, extra = {}) => ({ id, date, score_nous: nous, score_eux: eux, ...extra })

test('série de victoires : un nul au milieu casse la série', () => {
  const matchs = [m(1, '2026-09-01', 2, 0), m(2, '2026-09-08', 1, 0), m(3, '2026-09-15', 1, 1), m(4, '2026-09-22', 3, 0), m(5, '2026-09-29', 2, 1), m(6, '2026-10-06', 1, 0)]
  assert.equal(serieVictoires(matchs), 3)
})

test('série de victoires : l\'ordre vient de la date, pas de l\'ordre de la liste', () => {
  const matchs = [m(3, '2026-09-15', 0, 1), m(1, '2026-09-01', 2, 0), m(2, '2026-09-08', 1, 0)]
  assert.equal(serieVictoires(matchs), 2)
})

test('un match sans score ne casse pas une série, un match sans date est ignoré', () => {
  const matchs = [m(1, '2026-09-01', 1, 0), m(2, '2026-09-08', null, null), m(3, '2026-09-15', 2, 0), m(4, null, 0, 5)]
  assert.equal(serieVictoires(matchs), 2)
  assert.equal(matchsOrdonnes(matchs).length, 2)
})

test('une victoire aux tirs au but compte dans la série', () => {
  const matchs = [m(1, '2026-09-01', 1, 1, { tab_nous: 4, tab_eux: 2 }), m(2, '2026-09-08', 2, 0)]
  assert.equal(serieVictoires(matchs), 2)
})

test('série sans encaisser : coupée par un but encaissé', () => {
  const matchs = [m(1, '2026-09-01', 0, 0), m(2, '2026-09-08', 3, 0), m(3, '2026-09-15', 1, 2), m(4, '2026-09-22', 1, 0)]
  assert.equal(serieSansEncaisser(matchs), 2)
})

test('plus large victoire : l\'écart le plus grand, et à égalité la plus récente', () => {
  const matchs = [m(1, '2026-09-01', 5, 1), m(2, '2026-10-01', 4, 0), m(3, '2026-11-01', 2, 0), m(4, '2026-12-01', 0, 6)]
  assert.deepEqual(plusLargeVictoire(matchs), { ecart: 4, nous: 4, eux: 0, date: '2026-10-01' })
})

test('plus large victoire : une victoire aux tirs au but (écart 0) ne compte pas', () => {
  const matchs = [m(1, '2026-09-01', 1, 1, { tab_nous: 5, tab_eux: 4 })]
  assert.equal(plusLargeVictoire(matchs), null)
})

test('aucun match : tous les records sont absents, le nombre de saisons est transmis', () => {
  assert.deepEqual(recordsEducateur({ matchs: [], nbSaisonsArchivees: 0 }), { serieVictoires: null, plusLargeVictoire: null, serieSansEncaisser: null, saisonsArchivees: 0 })
  assert.deepEqual(recordsEducateur({ matchs: undefined }).serieVictoires, null)
  assert.equal(recordsEducateur({ matchs: [m(1, '2026-09-01', 1, 0)], nbSaisonsArchivees: 2 }).saisonsArchivees, 2)
})

test('cumul : les compteurs s\'additionnent, les pourcentages se recalculent', () => {
  const c = cumulerCompteurs([
    { matchs: 10, nbV: 7, nbN: 1, nbD: 2, butsMarques: 20, butsEncaisses: 8, presents: 30, nbPresences: 40 },
    { matchs: 10, nbV: 7, nbN: 0, nbD: 3, butsMarques: 16, butsEncaisses: 12, presents: 10, nbPresences: 20 },
  ])
  assert.equal(c.matchs, 20)
  assert.deepEqual([c.pctV, c.pctN, c.pctD], [70, 5, 25])
  assert.equal(c.butsMarquesParMatch, 1.8)
  assert.equal(c.butsEncaissesParMatch, 1)
  assert.equal(c.difference, 16)
  assert.equal(c.presence, 67)
})

test('cumul sans bilan : zéros, pourcentages non disponibles', () => {
  const c = cumulerCompteurs([])
  assert.equal(c.matchs, 0)
  assert.equal(c.pctV, null)
  assert.equal(c.presence, null)
  assert.equal(largeursVND(c), null)
})

test('barre V/N/D : largeurs proportionnelles, somme à 100', () => {
  const l = largeursVND({ nbV: 14, nbN: 1, nbD: 5 })
  assert.deepEqual([l.v, l.n, l.d], [70, 5, 25])
})

test('libellés de résultat : pluriel et pourcentage', () => {
  assert.equal(libelleResultat(14, 20, 'victoire', 'victoires'), '14 victoires · 70 %')
  assert.equal(libelleResultat(1, 20, 'nul', 'nuls'), '1 nul · 5 %')
  assert.equal(libelleResultat(0, 20, 'défaite', 'défaites'), '0 défaite · 0 %')
})

test('chiffres de la carte : quatre valeurs dans l\'ordre', () => {
  const c = cumulerCompteurs([{ matchs: 4, nbV: 3, nbN: 0, nbD: 1, butsMarques: 6, butsEncaisses: 2, presents: 9, nbPresences: 10 }])
  assert.deepEqual(chiffresCarte(c).map(x => [x.cle, x.valeur]), [['matchs', 4], ['victoires', 75], ['buts', 1.5], ['presence', 90]])
})

const saisons = [
  { saison: '2026-2027', enCours: true, equipes: [{ id: 'a', nom: 'U13 A', bilan: { matchs: 2, nbV: 1 } }] },
  { saison: '2025-2026', enCours: false, equipes: [{ id: 'a', nom: 'U12 A', bilan: { matchs: 5, nbV: 3 } }, { id: 'b', nom: 'U12 B', bilan: { matchs: 1, nbV: 0 } }] },
]

test('périmètre : saison choisie ou carrière, saison en cours par défaut', () => {
  assert.equal(bilansDuPerimetre(saisons, '2025-2026').length, 2)
  assert.equal(bilansDuPerimetre(saisons, 'carriere').length, 3)
  assert.equal(perimetreParDefaut(saisons), '2026-2027')
  assert.equal(perimetreParDefaut([]), 'carriere')
  assert.equal(perimetreParDefaut([{ saison: '2025-2026', enCours: false, equipes: [] }]), '2025-2026')
})

test('équipes de la saison : les équipes actuelles sans donnée s\'ajoutent à la saison en cours seulement', () => {
  const actuelles = [{ id: 'a', nom: 'U13 A' }, { id: 'c', nom: 'U10 B', club: 'AS Cannes' }]
  const enCours = equipesDeLaSaison(saisons[0], actuelles)
  assert.deepEqual(enCours.map(e => e.id), ['a', 'c'])
  assert.equal(enCours[1].bilan, null)
  assert.equal(equipesDeLaSaison(saisons[1], actuelles).length, 2)
  assert.deepEqual(equipesDeLaSaison(null, actuelles), [])
})
