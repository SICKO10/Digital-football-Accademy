import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculerNoteCarte, preparerMatchsNote, infosMatchsEquipe } from '../src/lib/noteCarteJoueur.js'
import { resultatMatch } from '../src/lib/resultatMatch.js'

// Fabrique n matchs complets (90 min) : `v` gagnés, le reste perdus, avec
// buts / passes / jaunes / clean sheets répartis sur les premiers matchs.
function matchsComplets(n, { v = 0, buts = 0, passes = 0, jaunes = 0, rouges = 0, cs = 0, minutes = 90 } = {}) {
  return Array.from({ length: n }, (_, i) => ({
    minutes, duree: 90,
    buts: i === 0 ? buts : 0, passes: i === 0 ? passes : 0,
    jaunes: i < jaunes ? 1 : 0, rouges: i < rouges ? 1 : 0,
    resultat: i < v ? 'V' : 'D', cleanSheet: i < cs,
  }))
}

test('milieu 19 matchs sur 21, 12 victoires, 1 passe, 2 jaunes, 95 % : 68', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(19, { v: 12, passes: 1, jaunes: 2 }), famille: 'Milieu', minutesPossibles: 21 * 90, presencePct: 95 })
  assert.equal(r.note, 68)
})

test('le même milieu avec 5 clean sheets : 72', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(19, { v: 12, passes: 1, jaunes: 2, cs: 5 }), famille: 'Milieu', minutesPossibles: 21 * 90, presencePct: 95 })
  assert.equal(r.note, 72)
})

test('attaquant 15 sur 16, 11 victoires, 12 buts, 5 passes, 1 jaune, 90 %, 2 joueur du mois : 88', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(15, { v: 11, buts: 12, passes: 5, jaunes: 1 }), famille: 'Attaquant', minutesPossibles: 16 * 90, presencePct: 90, joueurDuMois: 2 })
  assert.equal(r.note, 88)
  assert.equal(r.detail.joueurMois, 5) // plafond
})

test('gardien 50 % de clean sheets et 100 % de victoires : au moins 85', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(10, { v: 10, cs: 5 }), famille: 'Gardien', minutesPossibles: 10 * 90, presencePct: 80 })
  assert.ok(r.note >= 85, `note ${r.note}`)
  assert.equal(r.note, 92)
})

test('1 match gagné avec 1 but : note modérée grâce à la fiabilité', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(1, { v: 1, buts: 1 }), famille: 'Attaquant', minutesPossibles: 10 * 90, presencePct: 80 })
  assert.equal(r.detail.fiabilite, 0.2)
  assert.equal(r.note, 53)
})

test('0 match, 0 % de présence : 40, pas de division par zéro', () => {
  const r = calculerNoteCarte({ matchs: [], famille: 'Milieu', minutesPossibles: 0, presencePct: 0 })
  assert.equal(r.note, 40)
  assert.ok(r.signaux.includes('matchs_equipe_inconnus'))
})

test('0 match : seuls présence, joueur du mois et tournois comptent', () => {
  const r = calculerNoteCarte({ matchs: [], famille: 'Attaquant', minutesPossibles: 900, presencePct: 100, joueurDuMois: 1, tournoisGagnes: 1 })
  assert.equal(r.note, 40 + 8 + 3 + 2)
})

test('jamais au-dessus de 99', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(20, { v: 20, buts: 40, passes: 20 }), famille: 'Attaquant', minutesPossibles: 20 * 90, presencePct: 100, joueurDuMois: 5, tournoisGagnes: 5 })
  assert.equal(r.note, 99)
})

test('jamais en dessous de 40, même avec beaucoup de cartons', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(10, { jaunes: 10, rouges: 10 }), famille: 'Milieu', minutesPossibles: 2000, presencePct: 0 })
  assert.equal(r.detail.malus, 10)
  assert.equal(r.note, 40)
})

test('matchs de l\'équipe inconnus : temps de jeu à 0 et signalé', () => {
  const r = calculerNoteCarte({ matchs: matchsComplets(5, { v: 5 }), famille: 'Milieu', minutesPossibles: null })
  assert.equal(r.detail.tempsDeJeu, 0)
  assert.ok(r.signaux.includes('matchs_equipe_inconnus'))
})

test('tournois : 2 points chacun, plafond 4', () => {
  const base = { matchs: [], famille: 'Milieu', minutesPossibles: 900 }
  assert.equal(calculerNoteCarte({ ...base, tournoisGagnes: 2 }).detail.tournois, 4)
  assert.equal(calculerNoteCarte({ ...base, tournoisGagnes: 3 }).detail.tournois, 4)
  assert.equal(calculerNoteCarte({ ...base, tournoisGagnes: 1 }).detail.tournois, 2)
})

test('remplaçant 10 x 10 min contre titulaire 10 x 90 min, mêmes résultats : le remplaçant a moins', () => {
  const opts = { v: 6, cs: 4 }
  const titulaire = calculerNoteCarte({ matchs: matchsComplets(10, opts), famille: 'Défenseur', minutesPossibles: 900, presencePct: 90 })
  const remplacant = calculerNoteCarte({ matchs: matchsComplets(10, { ...opts, minutes: 10 }), famille: 'Défenseur', minutesPossibles: 900, presencePct: 90 })
  assert.ok(titulaire.note - remplacant.note >= 15, `${titulaire.note} contre ${remplacant.note}`)
  assert.ok(remplacant.detail.tempsDeJeu < 1.2)
})

test('un joueur moyen prend environ la moitié de l\'apport, quel que soit son poste', () => {
  // Moyennes réelles de la plateforme (déc. 2026), 100 matchs complets.
  const moyen = (buts, passes, cs) => Array.from({ length: 100 }, (_, i) => ({
    minutes: 90, duree: 90, buts: i < buts ? 1 : 0, passes: i < passes ? 1 : 0, jaunes: 0, rouges: 0, resultat: 'N', cleanSheet: i < cs,
  }))
  const apport = (famille, m) => calculerNoteCarte({ matchs: m, famille, minutesPossibles: 9000 }).detail.apport
  const valeurs = [apport('Attaquant', moyen(55, 27, 28)), apport('Milieu', moyen(12, 13, 28)), apport('Défenseur', moyen(4, 9, 28)), apport('Gardien', moyen(0, 0, 28))]
  valeurs.forEach(v => assert.ok(v >= 8 && v <= 11, `apport ${v}`))
})

test('infosMatchsEquipe : durée = plus grand temps saisi, médiane à défaut, matchs futurs exclus', () => {
  const r = infosMatchsEquipe({
    matchsEquipe: [
      { id: 1, date: '2026-10-01', score_nous: 2, score_eux: 0 },
      { id: 2, date: '2026-10-08', score_nous: 1, score_eux: 3 },
      { id: 3, date: '2026-10-15', score_nous: 1, score_eux: 1 },
      { id: 4, date: '2027-01-15', score_nous: null, score_eux: null },
      { id: 5, date: '2025-10-01', score_nous: 1, score_eux: 0 },
    ],
    lignesEquipe: [{ match_id: 1, minutes: 60 }, { match_id: 1, minutes: 45 }, { match_id: 2, minutes: 60 }],
    resultat: resultatMatch, debut: '2026-07-01', fin: '2027-06-30', aujourdHui: '2026-12-27',
  })
  assert.equal(r.nbMatchsEquipe, 3)
  assert.equal(r.minutesPossibles, 180) // 60 + 60 + 60 (médiane pour le match 3)
  assert.equal(r.parMatch[1].resultat, 'V')
  assert.equal(r.parMatch[1].encaisse, 0)
})

test('preparerMatchsNote : relie éducateur par id et joueur par match_id, clean sheet par le score', () => {
  const parMatch = { 10: { resultat: 'V', duree: 60, encaisse: 0 }, 11: { resultat: 'D', duree: 60, encaisse: 2 } }
  const lignes = preparerMatchsNote([
    { origine: 'educateur', id: 10, minutes: 30, buts: 1, passes_decisives: 0, clean_sheet: false, cartons_jaunes: 1, cartons_rouges: 0 },
    { origine: 'joueur', id: 'x', match_id: 11, minutes: 90, buts: 0, passes_decisives: 2, cartons_jaunes: 0, cartons_rouges: 0 },
    { origine: 'joueur', id: 'y', match_id: null, minutes: 0 },
  ], parMatch)
  assert.equal(lignes.length, 2)
  assert.deepEqual([lignes[0].resultat, lignes[0].cleanSheet, lignes[0].jaunes], ['V', true, 1])
  assert.equal(lignes[1].minutes, 60) // ramené à la durée du match
  assert.equal(lignes[1].passes, 2)
})
