import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  dedoublonnerReponses, dedoublonnerAbsences, resumeDemande, themesRetenus, niveauRessenti, libelleReponses,
} from '../src/lib/ressentiRpe.js'

const rep = (demande, joueur, rpe, plaisir = 4, extra = {}) => ({ demande_id: demande, joueur_id: joueur, rpe, notion_plaisir: plaisir, mots_cles: '', created_at: '2026-09-18T20:00:00Z', ...extra })

test('23 réponses sur une demande sans liste de visés : « 23 réponses », jamais de « / N »', () => {
  const demande = { id: 'd1', joueurs_cibles: null }
  const reponses = Array.from({ length: 23 }, (_, i) => rep('d1', `j${i}`, 6))
  const r = resumeDemande(demande, reponses, [])
  assert.equal(r.nbReponses, 23)
  assert.equal(r.total, null)
  assert.equal(libelleReponses(r), '23 réponses')
})

test('liste de 21 visés : total 21, « 17 réponses / 21 »', () => {
  const cibles = Array.from({ length: 21 }, (_, i) => `j${i}`)
  const demande = { id: 'd2', joueurs_cibles: cibles }
  const reponses = cibles.slice(0, 17).map(j => rep('d2', j, 5))
  const r = resumeDemande(demande, reponses, [])
  assert.equal(r.total, 21)
  assert.equal(libelleReponses(r), '17 réponses / 21')
})

test('jamais un total plus petit que le nombre de réponses', () => {
  const demande = { id: 'd3', joueurs_cibles: ['a', 'b'] }
  const reponses = ['a', 'b', 'c'].map(j => rep('d3', j, 5))
  const r = resumeDemande(demande, reponses, [])
  assert.equal(r.total, null)
  assert.equal(libelleReponses(r), '3 réponses')
})

test('une seule réponse par joueur : la plus récente gagne', () => {
  const anciennes = [
    rep('d4', 'j1', 3, 4, { created_at: '2026-09-18T20:00:00Z' }),
    rep('d4', 'j1', 9, 2, { created_at: '2026-09-18T21:00:00Z' }),
    rep('d4', 'j2', 5, 4),
  ]
  const uniques = dedoublonnerReponses(anciennes)
  assert.equal(uniques.length, 2)
  assert.equal(uniques.find(r => r.joueur_id === 'j1').rpe, 9)
  const r = resumeDemande({ id: 'd4' }, anciennes, [])
  assert.equal(r.nbReponses, 2)
  assert.equal(r.rpe.valeur, 7)
})

test('un joueur qui a répondu et déclaré une absence : la réponse prime, absence en double comptée une fois', () => {
  const reponses = [rep('d5', 'j1', 4)]
  const absences = [
    { demande_id: 'd5', joueur_id: 'j1' },
    { demande_id: 'd5', joueur_id: 'j2' },
    { demande_id: 'd5', joueur_id: 'j2' },
  ]
  assert.deepEqual(dedoublonnerAbsences(absences, reponses).map(a => a.joueur_id), ['j2'])
  const r = resumeDemande({ id: 'd5' }, reponses, absences)
  assert.equal(r.nbAbsents, 1)
})

test('une ancienne réponse (charge sur 5) rend la moyenne estimée (≈), convertie sur 10', () => {
  const reponses = [
    rep('d6', 'j1', 8),
    { demande_id: 'd6', joueur_id: 'j2', rpe: null, charge_travail: 3, notion_plaisir: 4, created_at: '2026-09-18T20:00:00Z' },
  ]
  const r = resumeDemande({ id: 'd6' }, reponses, [])
  assert.equal(r.rpe.estime, true)
  assert.equal(r.rpe.valeur, 7) // (8 + 3x2) / 2
  assert.equal(resumeDemande({ id: 'd6' }, [rep('d6', 'j1', 8)], []).rpe.estime, false)
})

test('les réponses d\'autres demandes sont ignorées ; aucune réponse : moyennes vides', () => {
  const r = resumeDemande({ id: 'dX' }, [rep('autre', 'j1', 5)], [])
  assert.equal(r.nbReponses, 0)
  assert.equal(r.rpe, null)
  assert.equal(r.plaisir, null)
  assert.deepEqual(r.themes, [])
})

test('thèmes retenus : les 3 plus cités, casse ignorée, un joueur compte une fois par mot', () => {
  const reponses = [
    { mots_cles: 'Finition, passes' },
    { mots_cles: 'finition / jeu long' },
    { mots_cles: 'passes; finition; finition' },
    { mots_cles: 'défense' },
    { mots_cles: './.' },
    { mots_cles: '' },
    { mots_cles: null },
  ]
  assert.deepEqual(themesRetenus(reponses), ['Finition', 'passes', 'jeu long'])
  assert.deepEqual(themesRetenus([{ mots_cles: '' }, { mots_cles: ' . / ' }]), [])
})

test('ressenti : dérivé du plaisir, abaissé quand l\'effort est très dur et le plaisir bas', () => {
  assert.equal(niveauRessenti(rep('d', 'j', 5, 5)), 'tres_bien')
  assert.equal(niveauRessenti(rep('d', 'j', 5, 3)), 'bien')
  assert.equal(niveauRessenti(rep('d', 'j', 9, 3)), 'moyen')
  assert.equal(niveauRessenti(rep('d', 'j', 5, 1)), 'difficile')
})
