import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  chargeSeance, chargesJournalieres, chargeSemaine, ratioAiguChronique, monotonie,
  contrainte, tauxReponse, historiqueJours, feu, semainesGraphique,
  trierParPreoccupation, activeParDefaut, syntheseJoueur, analyserEquipe,
} from '../src/lib/chargeTravail.js'

const FIN = '2026-12-27'
// Ligne répondue, `j` jours avant FIN.
function ligne(j, rpe, minutes = 90, statut = 'repondu') {
  const d = new Date(Date.UTC(2026, 11, 27 - j)).toISOString().slice(0, 10)
  return { date_activite: d, rpe, duree_minutes: minutes, statut }
}

test('charge d\'une séance = RPE x minutes, RPE vide = null (pas 0)', () => {
  assert.equal(chargeSeance(6, 90), 540)
  assert.equal(chargeSeance(0, 90), 0)
  assert.equal(chargeSeance(null, 90), null)
  assert.equal(chargeSeance(6, 0), null)
})

test('semaine sans activité : charge 0, ratio null, aucune erreur', () => {
  assert.equal(chargeSemaine([], FIN), 0)
  assert.equal(ratioAiguChronique([], FIN), null)
  assert.equal(chargesJournalieres([], FIN, 28).length, 28)
  assert.equal(monotonie([], FIN), null)
})

test('chargesJournalieres : jours vides à 0, deux activités le même jour s\'additionnent', () => {
  const j = chargesJournalieres([ligne(0, 5, 60), ligne(0, 4, 30), ligne(2, 6, 60)], FIN, 7)
  assert.equal(j.length, 7)
  assert.equal(j[6].charge, 420)
  assert.equal(j[4].charge, 360)
  assert.equal(j[0].charge, 0)
})

test('une réponse sans RPE, une absence et un sans réponse ne comptent pas', () => {
  const l = [ligne(1, null), ligne(2, 7, 90, 'absent'), ligne(3, null, 90, 'sans_reponse'), ligne(4, 5, 60)]
  assert.equal(chargeSemaine(l, FIN), 300)
})

test('ratio aigu / chronique : charge régulière = 1', () => {
  const l = []
  for (let s = 0; s < 4; s++) l.push(ligne(s * 7 + 1, 5, 100))
  assert.equal(ratioAiguChronique(l, FIN), 1)
})

test('ratio : semaine double de la moyenne', () => {
  const l = [ligne(1, 5, 100), ligne(2, 5, 100), ligne(8, 5, 100), ligne(15, 5, 100), ligne(22, 5, 100)]
  // aigu 1000, chronique (500*3 + 1000)/4 = 625
  assert.equal(ratioAiguChronique(l, FIN), 1000 / 625)
})

test('monotonie : écart-type nul = null (jamais de division par zéro)', () => {
  const tous = [0, 1, 2, 3, 4, 5, 6].map(j => ligne(j, 5, 60))
  assert.equal(monotonie(tous, FIN), null)
  assert.equal(contrainte(tous, FIN), null)
})

test('monotonie et contrainte : valeurs calculées', () => {
  const l = [ligne(0, 5, 60), ligne(2, 5, 60)] // 300 deux jours sur 7
  const moy = 600 / 7
  const ecart = Math.sqrt((2 * (300 - moy) ** 2 + 5 * moy ** 2) / 7)
  assert.ok(Math.abs(monotonie(l, FIN) - moy / ecart) < 1e-9)
  assert.ok(Math.abs(contrainte(l, FIN) - 600 * (moy / ecart)) < 1e-9)
})

test('taux de réponse : les absences sortent du calcul', () => {
  const l = [ligne(1, 5), ligne(3, 5), ligne(5, null, 90, 'sans_reponse'), ligne(7, 5, 90, 'absent')]
  const t = tauxReponse(l, FIN)
  assert.equal(t.demande, 3)
  assert.equal(t.repondu, 2)
  assert.ok(Math.abs(t.taux - 2 / 3) < 1e-9)
  assert.equal(tauxReponse([ligne(7, 5, 90, 'absent')], FIN), null)
  assert.equal(tauxReponse([ligne(40, 5)], FIN), null) // hors des 28 jours
})

test('feu : historique incomplet ou peu de réponses = gris', () => {
  assert.equal(feu(1, 20, 1).couleur, 'gris')
  assert.equal(feu(1, 21, 0.49).couleur, 'gris')
  assert.equal(feu(null, 30, 1).couleur, 'gris')
  assert.equal(feu(1, 30, null).couleur, 'gris')
  assert.equal(feu(1, 21, 0.5).couleur, 'vert')
})

test('feu : chaque couleur et les bornes 0,8 / 1,3 / 1,5', () => {
  const c = (r) => feu(r, 30, 1).couleur
  assert.equal(c(0.79), 'bleu')
  assert.equal(c(0.8), 'vert')
  assert.equal(c(1.0), 'vert')
  assert.equal(c(1.3), 'vert')
  assert.equal(c(1.31), 'orange')
  assert.equal(c(1.5), 'orange')
  assert.equal(c(1.51), 'rouge')
  assert.equal(feu(1.6, 30, 1).libelle, 'Montée trop rapide')
  assert.equal(feu(0.5, 30, 1).libelle, 'Sous-charge')
})

test('historiqueJours : depuis la plus ancienne réponse avec RPE', () => {
  assert.equal(historiqueJours([], FIN), 0)
  assert.equal(historiqueJours([ligne(0, 5)], FIN), 1)
  assert.equal(historiqueJours([ligne(20, 5), ligne(3, 5), ligne(40, null)], FIN), 21)
})

test('semainesGraphique : 8 semaines, moyenne sur 4', () => {
  const l = [ligne(1, 5, 100), ligne(8, 5, 200), ligne(15, 5, 100)]
  const s = semainesGraphique(l, FIN, 8)
  assert.equal(s.length, 8)
  assert.equal(s[7].charge, 500)
  assert.equal(s[6].charge, 1000)
  assert.equal(s[5].charge, 500)
  assert.equal(s[0].charge, 0)
  assert.equal(s[7].moyenne4, (500 + 1000 + 500 + 0) / 4)
  assert.equal(s[0].moyenne4, 0)
})

test('tri : rouge, orange, gris, bleu, vert, puis ratio décroissant', () => {
  const j = (nom, couleur, ratio) => ({ nom, feu: { couleur }, ratio })
  const tri = trierParPreoccupation([
    j('v', 'vert', 1), j('b', 'bleu', 0.5), j('g', 'gris', null), j('o2', 'orange', 1.35),
    j('r', 'rouge', 1.6), j('o1', 'orange', 1.45),
  ]).map(x => x.nom)
  assert.deepEqual(tri, ['r', 'o1', 'o2', 'g', 'b', 'v'])
})

test('activation par catégorie : à partir des U13, filles comprises, et Seniors', () => {
  for (const c of ['U7', 'U12', 'U12F', 'Inconnue', '', null]) assert.equal(activeParDefaut(c), false, String(c))
  for (const c of ['U13', 'U13F', 'U15', 'U19', 'U20F', 'Seniors', 'SeniorsF']) assert.equal(activeParDefaut(c), true, c)
})

test('syntheseJoueur : joueur régulier = vert, peu de données = gris', () => {
  const reg = []
  for (let s = 0; s < 4; s++) reg.push(ligne(s * 7 + 1, 5, 100))
  const s = syntheseJoueur(reg, FIN)
  assert.equal(s.ratio, 1)
  assert.equal(s.feu.couleur, 'vert')
  assert.equal(s.chargeSemaine, 500)
  assert.equal(syntheseJoueur([ligne(1, 5)], FIN).feu.couleur, 'gris')
})

test('analyserEquipe : équipe sans réponse = aucun joueur fiable, compteurs à 0', () => {
  const a = analyserEquipe([], FIN)
  assert.equal(a.joueurs.length, 0)
  assert.equal(a.nbFiables, 0)
  assert.equal(a.demande, 0)
  assert.equal(a.nbMontee, 0)
})

test('analyserEquipe : un joueur régulier (vert) et un joueur sans historique (gris)', () => {
  const lignes = []
  for (let s = 0; s < 4; s++) lignes.push({ ...ligne(s * 7 + 1, 5, 100), joueur_id: 'a', prenom: 'A', nom: 'A', demande_id: `d${s}`, type_activite: 'seance' })
  lignes.push({ ...ligne(1, 5, 90), joueur_id: 'b', prenom: 'B', nom: 'B', demande_id: 'd0', type_activite: 'seance' })
  const a = analyserEquipe(lignes, FIN)
  assert.equal(a.joueurs.length, 2)
  assert.equal(a.nbFiables, 1)
  assert.equal(a.nbMontee, 0)
  assert.equal(a.nbSurveiller, 0)
})
