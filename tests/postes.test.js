// Tests du lot 4 du dashboard joueur (PLAN-dashboard-joueur.md) : source unique du poste affiché.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { posteAffiche, posteNutrition } from '../src/lib/postes.js'

test("le poste de l'éducateur passe avant celui du profil", () => {
  assert.equal(posteAffiche('Défenseur central', 'Milieu central'), 'Défenseur central')
})

test('sans poste éducateur, on prend le poste du profil', () => {
  assert.equal(posteAffiche(null, 'Milieu central'), 'Milieu central')
  assert.equal(posteAffiche('  ', 'Gardien'), 'Gardien')
})

test("rien d'inventé quand tout est vide", () => {
  assert.equal(posteAffiche(null, undefined), '')
  assert.equal(posteAffiche('', ''), '')
})

test('posteNutrition rend les 4 valeurs du menu Nutrition', () => {
  assert.equal(posteNutrition('Gardien'), 'gardien')
  assert.equal(posteNutrition('Défenseur central'), 'defenseur')
  assert.equal(posteNutrition('Latéral droit'), 'defenseur')
  assert.equal(posteNutrition('Ailier gauche'), 'attaquant')
  assert.equal(posteNutrition('Milieu offensif'), 'milieu')
})

test("posteNutrition est vide si le poste n'est pas connu", () => {
  assert.equal(posteNutrition(''), '')
  assert.equal(posteNutrition(null), '')
})
