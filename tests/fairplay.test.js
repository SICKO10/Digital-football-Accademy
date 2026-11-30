import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bilanFairPlay, formaterMoyenne, bilanJoueurs } from '../src/lib/fairplay.js'

const m = (id, date, competition = 'Championnat') => ({ id, date, competition })
const s = (match_id, j = false, r = false) => ({ match_id, carton_jaune: j, carton_rouge: r })

test('moins de 6 matchs saisis : pas de comparaison', () => {
  const b = bilanFairPlay([m(1, '2026-09-10'), m(2, '2026-09-17')], [s(1, true), s(2)], '2026-2027')
  assert.equal(b.nbMatchs, 2); assert.equal(b.suffisant, false); assert.equal(b.manque, 4); assert.equal(b.tendance, null)
  assert.equal(b.total, 1)
})

test('comparaison début / récent, amicaux et feuilles vides écartés', () => {
  const matchs = [m(1, '2026-09-01'), m(2, '2026-09-08'), m(3, '2026-09-15'), m(4, '2026-10-01'), m(5, '2026-10-08'), m(6, '2026-10-15'),
    m(7, '2026-10-20', 'Amical'), m(8, '2026-10-22'), m(9, '2025-05-01')]
  const stats = [s(1, true), s(1, true), s(1, true), s(1, true), s(2, true, true), s(2, true), s(3), s(4, true), s(5), s(6), s(7, true), s(9, true)]
  const b = bilanFairPlay(matchs, stats, '2026-2027')
  assert.equal(b.nbMatchs, 6)
  assert.equal(b.ecartes, 2) // amical + match 8 sans feuille ; match 9 hors saison non compté
  assert.equal(b.total, 4 + 3 + 0 + 1 + 0 + 0)
  assert.equal(b.nbParMoitie, 3)
  assert.ok(Math.abs(b.moyenneDebut - 7 / 3) < 1e-9) // (4+3+0)/3
  assert.ok(Math.abs(b.moyenneRecent - 1 / 3) < 1e-9)
  assert.equal(b.tendance, 'baisse')
  assert.equal(b.rouges, 1)
})

test('format français de la moyenne', () => {
  assert.equal(formaterMoyenne(1.25), '1,3')
  assert.equal(formaterMoyenne(null), '')
})

const mc = (id, date, cat = 'c1', competition = 'Championnat') => ({ id, date, competition, club_categorie_id: cat })
const sj = (match_id, joueur_id, j = false, r = false) => ({ match_id, joueur_id, carton_jaune: j, carton_rouge: r })
const joueurs = new Map([['p1', { prenom: 'Paul', nom: 'Alpha', club_categorie_id: 'c1' }]])

test('trois jaunes : suspendu au 2e match officiel après le dernier jaune, pas au 1er', () => {
  const matchs = [mc(1, '2026-09-06'), mc(2, '2026-09-20'), mc(3, '2026-10-04'), mc(4, '2026-10-11'), mc(5, '2026-10-18'), mc(9, '2026-10-12', 'c1', 'Amical')]
  const stats = [sj(1, 'p1', true), sj(2, 'p1', true), sj(3, 'p1', true)]
  const [l] = bilanJoueurs(matchs, stats, joueurs, '2026-2027', '2026-10-05')
  assert.equal(l.statut, 'trois')
  assert.equal(l.dateEffet, '2026-10-18') // 1er après le 04/10 : 11/10 (joue), 2e : 18/10 (suspendu) ; amical ignoré
  const [apres] = bilanJoueurs(matchs, stats, joueurs, '2026-2027', '2026-10-20')
  assert.equal(apres.statut, 'purge')
})

test('rouge : suspension immédiate au prochain match, puis plus d\'alerte quand il est passé', () => {
  const matchs = [mc(1, '2026-09-06'), mc(2, '2026-09-20'), mc(3, '2026-10-04')]
  const stats = [sj(2, 'p1', false, true)]
  assert.equal(bilanJoueurs(matchs, stats, joueurs, '2026-2027', '2026-09-25')[0].statut, 'rouge')
  assert.equal(bilanJoueurs(matchs, stats, joueurs, '2026-2027', '2026-09-25')[0].dateEffet, '2026-10-04')
  assert.equal(bilanJoueurs(matchs, stats, joueurs, '2026-2027', '2026-10-05')[0].statut, 'rouge_passe')
})

test('deux jaunes : menace ; match amical ignoré', () => {
  const matchs = [mc(1, '2026-09-06'), mc(2, '2026-09-20'), mc(3, '2026-09-27', 'c1', 'Amical')]
  const stats = [sj(1, 'p1', true), sj(2, 'p1', true), sj(3, 'p1', true)]
  const [l] = bilanJoueurs(matchs, stats, joueurs, '2026-2027', '2026-09-30')
  assert.equal(l.statut, 'menace'); assert.equal(l.jaunes, 2)
})
