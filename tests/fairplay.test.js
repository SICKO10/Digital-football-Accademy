import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bilanFairPlay, formaterMoyenne } from '../src/lib/fairplay.js'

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
