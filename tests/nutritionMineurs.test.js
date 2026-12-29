// Tests du lot 6a du dashboard joueur (PLAN-dashboard-joueur.md) : règle des mineurs en Nutrition.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ageDepuisDate, statutMineur, etatDeRepli, normaliserEtat, lireEtatChiffres, reglerChiffres } from '../src/lib/nutritionMineurs.js'

const LE_29_DEC_2026 = new Date(2026, 11, 29)

test("âge en années pleines, anniversaire pas encore passé ou passé", () => {
  assert.equal(ageDepuisDate('2008-12-30', LE_29_DEC_2026), 17)
  assert.equal(ageDepuisDate('2008-12-29', LE_29_DEC_2026), 18)
  assert.equal(ageDepuisDate('2005-06-15', LE_29_DEC_2026), 21)
})

test('date vide, illisible ou dans le futur : pas d’âge', () => {
  assert.equal(ageDepuisDate(null, LE_29_DEC_2026), null)
  assert.equal(ageDepuisDate('pas une date', LE_29_DEC_2026), null)
  assert.equal(ageDepuisDate('2027-01-02', LE_29_DEC_2026), null)
})

test('le plus jeune des âges connus décide', () => {
  assert.equal(statutMineur([21, 15]), 'oui')
  assert.equal(statutMineur([17]), 'oui')
  assert.equal(statutMineur([18, 30]), 'non')
})

test('aucun âge valable : inconnu', () => {
  assert.equal(statutMineur([]), 'inconnu')
  assert.equal(statutMineur([null, '', undefined]), 'inconnu')
  assert.equal(statutMineur([0, 150, 2.5]), 'inconnu')
  assert.equal(statutMineur([150, 21]), 'non')
})

test('repli sur l’âge saisi : seul un majeur voit les chiffres', () => {
  assert.deepEqual(etatDeRepli(19), { mineur: 'non', reactive: false, visibles: true, repli: true })
  assert.equal(etatDeRepli(16).visibles, false)
  assert.equal(etatDeRepli(null).visibles, false)
})

test('une réponse douteuse de la base cache les chiffres', () => {
  assert.equal(normaliserEtat(null), null)
  assert.equal(normaliserEtat({ mineur: 'oui', reactive: false, visibles: true }).visibles, false)
  assert.equal(normaliserEtat({ mineur: 'peut-être', visibles: true }).visibles, false)
  assert.equal(normaliserEtat({ mineur: 'oui', reactive: true, visibles: true }).visibles, true)
})

const faux = (reponse) => ({ calls: [], async rpc(nom, args) { this.calls.push([nom, args]); if (reponse instanceof Error) throw reponse; return reponse } })

test('lit l’état en base, sans identifiant pour le joueur connecté', async () => {
  const sb = faux({ data: { mineur: 'oui', reactive: false, visibles: false }, error: null })
  const etat = await lireEtatChiffres(sb, { ageNutrition: 25 })
  assert.deepEqual(sb.calls[0], ['nutrition_etat_chiffres', {}])
  assert.equal(etat.visibles, false)
  assert.equal(etat.repli, false)
})

test('base absente ou en erreur : repli sur l’âge saisi en Nutrition', async () => {
  const ancien = console.error
  console.error = () => {}
  try {
    const e1 = await lireEtatChiffres(faux({ data: null, error: { code: 'PGRST202' } }), { ageNutrition: 15 })
    assert.equal(e1.visibles, false)
    assert.equal(e1.repli, true)
    const e2 = await lireEtatChiffres(faux(new Error('réseau')), { ageNutrition: 22 })
    assert.equal(e2.visibles, true)
  } finally { console.error = ancien }
})

test('réglage refusé : message lisible ; réglage accepté : nouvel état', async () => {
  const ancien = console.error
  console.error = () => {}
  try {
    const refus = await reglerChiffres(faux({ data: null, error: { code: '42501' } }), 'j1', true)
    assert.equal(refus.erreur, "Réservé à l'éducateur ou au club du joueur.")
    const sb = faux({ data: { mineur: 'oui', reactive: true, visibles: true }, error: null })
    const ok = await reglerChiffres(sb, 'j1', true)
    assert.deepEqual(sb.calls[0], ['nutrition_regler_chiffres', { p_joueur_id: 'j1', p_autorise: true }])
    assert.equal(ok.etat.visibles, true)
  } finally { console.error = ancien }
})
