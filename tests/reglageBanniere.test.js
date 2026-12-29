// Tests de src/lib/reglageBanniere.js (outil admin Bannières clubs, bloc 6). Aucune base.
// Lancer : npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normaliserHex, actionDepuisFormulaire, formulaireDepuisReglage, reglagesAvecFormulaire, filtreApercu, resumeReglage,
} from '../src/lib/reglageBanniere.js'

test('couleur : minuscules, # facultatif, espaces tolérés, reste refusé', () => {
  assert.equal(normaliserHex('#1E90FF'), '#1e90ff')
  assert.equal(normaliserHex('  1e90ff '), '#1e90ff')
  assert.equal(normaliserHex('#fff'), null)
  assert.equal(normaliserHex('#1e90fg'), null)
  assert.equal(normaliserHex(''), null)
  assert.equal(normaliserHex(null), null)
})

test('défaut du club : standard = retirer la ligne', () => {
  assert.deepEqual(actionDepuisFormulaire({ mode: 'standard' }, '*'), { action: 'supprimer' })
})

test('rubrique : suivre le défaut = retirer la ligne ; standard = ligne qui ignore le défaut', () => {
  assert.deepEqual(actionDepuisFormulaire({ mode: 'heritage' }, 'profil'), { action: 'supprimer' })
  assert.deepEqual(actionDepuisFormulaire({ mode: 'standard' }, 'profil'),
    { action: 'ecrire', ligne: { mode: 'standard', couleur: null, intensite: null } })
})

test('aucun : ni couleur ni intensité (la base l\'exige)', () => {
  assert.deepEqual(actionDepuisFormulaire({ mode: 'aucun', couleur: '#ff0000', intensite: 30 }, 'profil'),
    { action: 'ecrire', ligne: { mode: 'aucun', couleur: null, intensite: null } })
})

test('personnalisé : intensité obligatoire, couleur en minuscules, vide = couleur du club', () => {
  assert.deepEqual(actionDepuisFormulaire({ mode: 'personnalise', couleur: '#FF0000', intensite: '30' }, 'profil'),
    { action: 'ecrire', ligne: { mode: 'personnalise', couleur: '#ff0000', intensite: 30 } })
  assert.deepEqual(actionDepuisFormulaire({ mode: 'personnalise', couleur: '', intensite: 0 }, '*'),
    { action: 'ecrire', ligne: { mode: 'personnalise', couleur: null, intensite: 0 } })
  assert.ok(actionDepuisFormulaire({ mode: 'personnalise', couleur: '', intensite: 101 }, '*').erreur)
  assert.ok(actionDepuisFormulaire({ mode: 'personnalise', couleur: '', intensite: 12.5 }, '*').erreur)
  assert.ok(actionDepuisFormulaire({ mode: 'personnalise', couleur: '', intensite: '' }, '*').erreur)
  assert.ok(actionDepuisFormulaire({ mode: 'personnalise', couleur: 'rouge', intensite: 50 }, '*').erreur)
})

test('mode inconnu : erreur', () => {
  assert.ok(actionDepuisFormulaire({ mode: 'x' }, 'profil').erreur)
  assert.ok(actionDepuisFormulaire(null, 'profil').erreur)
})

test('un réglage relu en base redonne le même formulaire', () => {
  assert.deepEqual(formulaireDepuisReglage(null, '*'), { mode: 'standard', couleur: '', intensite: 100 })
  assert.deepEqual(formulaireDepuisReglage(null, 'profil'), { mode: 'heritage', couleur: '', intensite: 100 })
  assert.equal(formulaireDepuisReglage({ mode: 'aucun' }, 'profil').mode, 'aucun')
  assert.deepEqual(formulaireDepuisReglage({ mode: 'personnalise', couleur: '#ff0000', intensite: 30 }, 'profil'),
    { mode: 'personnalise', couleur: '#ff0000', intensite: 30 })
  assert.equal(formulaireDepuisReglage({ mode: 'standard' }, 'profil').mode, 'standard')
})

test('aperçu : une rubrique suit le défaut du club sauf si elle a son propre réglage', () => {
  const reglages = { '*': { mode: 'personnalise', couleur: null, intensite: 30 } }
  // suit le défaut
  assert.deepEqual(filtreApercu(reglages, 'profil', { mode: 'heritage' }), { mode: 'personnalise', couleur: null, intensite: 30 })
  // standard sur la rubrique : ignore le défaut, voile standard
  assert.equal(filtreApercu(reglages, 'profil', { mode: 'standard' }), null)
  // aucun sur la rubrique
  assert.deepEqual(filtreApercu(reglages, 'profil', { mode: 'aucun' }), { mode: 'aucun' })
  // le défaut lui-même, modifié dans le formulaire
  assert.deepEqual(filtreApercu({}, '*', { mode: 'aucun' }), { mode: 'aucun' })
  assert.equal(filtreApercu(reglages, '*', { mode: 'standard' }), null)
})

test('l\'aperçu ne modifie pas les réglages d\'origine', () => {
  const reglages = { profil: { mode: 'aucun', couleur: null, intensite: null } }
  const copie = JSON.stringify(reglages)
  reglagesAvecFormulaire(reglages, 'profil', { mode: 'heritage' })
  assert.equal(JSON.stringify(reglages), copie)
})

test('libellés du récapitulatif', () => {
  assert.equal(resumeReglage(null), null)
  assert.equal(resumeReglage({ mode: 'aucun' }), 'Sans filtre')
  assert.equal(resumeReglage({ mode: 'personnalise', intensite: 30 }), 'Filtre à 30 %')
  assert.equal(resumeReglage({ mode: 'standard' }), 'Filtre standard')
})
