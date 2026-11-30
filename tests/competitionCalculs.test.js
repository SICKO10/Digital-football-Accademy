import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculerClassement,
  rangParJournee,
  seriesEnCours,
  bilanDomExt,
  matchsDuClub,
  historiqueConfrontations,
  calculerObjectifs,
  calculerStatsPoule,
} from '../src/lib/competition/calculs.js'
import { getCompetitionsEquipe, getClassement, getStatsPoule } from '../src/lib/competition/index.js'

// Mini poule de 4 clubs (A, B, C, D), 6 journées, les 3 premières jouées.
// Spécification compacte : [journée, domicile, extérieur, buts dom, buts ext | null]
function poule(specs, { nbJournees = 6, montee = 1, relegation = 1 } = {}) {
  const ids = ['A', 'B', 'C', 'D']
  const journees = []
  for (let n = 1; n <= nbJournees; n++) {
    const matchs = specs
      .filter((s) => s[0] === n)
      .map(([, d, e, bd, be], i) => ({
        id: `J${n}-${i + 1}`,
        journee: n,
        date: `2026-11-${String(n).padStart(2, '0')}T15:00:00`,
        domicileId: d,
        exterieurId: e,
        score: bd == null ? null : { domicile: bd, exterieur: be },
        statut: bd == null ? 'a_venir' : 'joue',
      }))
    journees.push({ numero: n, date: `2026-11-${String(n).padStart(2, '0')}`, matchs })
  }
  return {
    id: 'p',
    avecClassement: true,
    nbEquipes: 4,
    nbJournees,
    placesMontee: montee,
    placesRelegation: relegation,
    clubs: ids.map((id) => ({ id, nom: id, estClubConnecte: id === 'A' })),
    journees,
  }
}

const MI_SAISON = poule([
  [1, 'A', 'B', 2, 0],
  [1, 'C', 'D', 1, 1],
  [2, 'A', 'C', 1, 1],
  [2, 'B', 'D', 3, 0],
  [3, 'D', 'A', 1, 0],
  [3, 'B', 'C', 2, 2],
  [4, 'B', 'A', null],
  [4, 'D', 'C', null],
  [5, 'C', 'A', null],
  [5, 'D', 'B', null],
  [6, 'D', 'A', null],
  [6, 'C', 'B', null],
])

test('classement calculé à la main : points, J G N P, buts, différence', () => {
  const l = Object.fromEntries(calculerClassement(MI_SAISON).map((x) => [x.clubId, x]))
  assert.deepEqual(
    [l.A.J, l.A.G, l.A.N, l.A.P, l.A.BP, l.A.BC, l.A.diff, l.A.points],
    [3, 1, 1, 1, 3, 2, 1, 4],
  )
  assert.deepEqual(
    [l.B.J, l.B.G, l.B.N, l.B.P, l.B.BP, l.B.BC, l.B.diff, l.B.points],
    [3, 1, 1, 1, 5, 4, 1, 4],
  )
  assert.deepEqual([l.C.G, l.C.N, l.C.P, l.C.BP, l.C.BC, l.C.diff, l.C.points], [0, 3, 0, 4, 4, 0, 3])
  assert.deepEqual([l.D.G, l.D.N, l.D.P, l.D.BP, l.D.BC, l.D.diff, l.D.points], [1, 1, 1, 2, 4, -2, 4])
})

test('départage : points, puis différence, puis buts marqués', () => {
  // B, A et D ont 4 points. B et A (diff +1) devant D (diff -2) ; B devant A (5 buts contre 3).
  const ordre = calculerClassement(MI_SAISON).map((x) => x.clubId)
  assert.deepEqual(ordre, ['B', 'A', 'D', 'C'])
  assert.deepEqual(calculerClassement(MI_SAISON).map((x) => x.rang), [1, 2, 3, 4])
})

test('départage final : ordre alphabétique, jamais de hasard', () => {
  const p = poule([
    [1, 'A', 'B', 1, 1],
    [1, 'C', 'D', 1, 1],
  ])
  assert.deepEqual(calculerClassement(p).map((x) => x.clubId), ['A', 'B', 'C', 'D'])
})

test('forme : cinq derniers résultats, du plus ancien au plus récent', () => {
  const l = Object.fromEntries(calculerClassement(MI_SAISON).map((x) => [x.clubId, x]))
  assert.deepEqual(l.A.forme, ['V', 'N', 'D'])
  assert.deepEqual(l.B.forme, ['D', 'V', 'N'])
  assert.deepEqual(l.C.forme, ['N', 'N', 'N'])
  assert.deepEqual(l.D.forme, ['N', 'D', 'V'])
  // Sur plus de 5 matchs, on garde les 5 derniers.
  const longue = poule(
    [1, 2, 3, 4, 5, 6].map((n) => [n, 'A', 'B', n, 0]),
    { nbJournees: 6 },
  )
  assert.equal(calculerClassement(longue).find((x) => x.clubId === 'A').forme.length, 5)
})

test('classement à une journée donnée', () => {
  const apresJ1 = calculerClassement(MI_SAISON, { jusquaJournee: 1 })
  assert.deepEqual(apresJ1.map((x) => x.clubId), ['A', 'C', 'D', 'B'])
  assert.equal(apresJ1[0].J, 1)
})

test('rang journée par journée (courbe de saison)', () => {
  const r = rangParJournee(MI_SAISON)
  assert.deepEqual(r.A, [1, 1, 2])
  assert.deepEqual(r.B, [4, 2, 1])
  assert.deepEqual(r.C, [2, 3, 4])
  assert.deepEqual(r.D, [3, 4, 3])
})

test('séries en cours', () => {
  const s = (txt) => seriesEnCours(txt.split('').map((resultat) => ({ resultat })))
  assert.deepEqual(s('DVVV'), { victoires: 3, invaincu: 3, defaites: 0, sansVictoire: 0, principale: { type: 'victoires', nb: 3 } })
  assert.equal(s('VDD').principale.type, 'defaites')
  assert.deepEqual(s('VNNV'), { victoires: 1, invaincu: 4, defaites: 0, sansVictoire: 0, principale: { type: 'invaincu', nb: 4 } })
  assert.deepEqual(s('VNND').principale, { type: 'sansVictoire', nb: 3 })
  assert.equal(s('VD').principale, null)
  assert.equal(s('').victoires, 0)
  const liste = matchsDuClub(MI_SAISON, 'C')
  assert.equal(seriesEnCours(liste).principale.type, 'invaincu')
})

test('bilan domicile / extérieur et moyennes de buts', () => {
  const b = bilanDomExt(matchsDuClub(MI_SAISON, 'A'))
  // A reçoit B (2-0) et C (1-1), se déplace chez D (0-1).
  assert.deepEqual([b.domicile.J, b.domicile.G, b.domicile.N, b.domicile.P, b.domicile.points], [2, 1, 1, 0, 4])
  assert.deepEqual([b.domicile.BP, b.domicile.BC, b.domicile.diff], [3, 1, 2])
  assert.equal(b.domicile.moyenneBP, 1.5)
  assert.equal(b.domicile.moyenneBC, 0.5)
  assert.deepEqual([b.exterieur.J, b.exterieur.P, b.exterieur.points, b.exterieur.BC], [1, 1, 0, 1])
  assert.equal(b.total.J, 3)
  assert.equal(b.total.moyenneBP, 1)
  assert.equal(b.total.moyenneBC, 0.67)
  // Aucun match : pas de division par zéro.
  assert.equal(bilanDomExt([]).total.moyenneBP, 0)
})

test('confrontations : joués, prochain match, bilan des deux côtés', () => {
  const h = historiqueConfrontations(MI_SAISON, 'A', 'B')
  assert.equal(h.joues.length, 1)
  assert.equal(h.joues[0].vainqueurId, 'A')
  assert.deepEqual(h.bilan, { victoiresA: 1, nuls: 0, victoiresB: 0, butsA: 2, butsB: 0 })
  assert.deepEqual([h.aVenir.journee, h.aVenir.domicileId], [4, 'B'])
  const inverse = historiqueConfrontations(MI_SAISON, 'B', 'A')
  assert.deepEqual(inverse.bilan, { victoiresA: 0, nuls: 0, victoiresB: 1, butsA: 0, butsB: 2 })
  const nul = historiqueConfrontations(MI_SAISON, 'C', 'D')
  assert.equal(nul.bilan.nuls, 1)
  assert.equal(nul.joues[0].vainqueurId, null)
})

test('objectifs en milieu de saison : écarts et phrases', () => {
  const lignes = calculerClassement(MI_SAISON)
  const o = (id) => calculerObjectifs(MI_SAISON, lignes, id)

  // C est dernier avec 3 points, 3 matchs à jouer.
  const c = o('C')
  assert.deepEqual([c.rang, c.points, c.matchsRestants, c.pointsMax], [4, 3, 3, 12])
  assert.deepEqual([c.montee.etat, c.montee.ecart], ['hors', 1])
  assert.equal(
    c.phrases[0],
    "Il faut 1 point sur les 3 derniers matchs pour rejoindre la place de montée (à ses points d'aujourd'hui).",
  )
  assert.equal(c.maintien.etat, 'zone')
  assert.equal(c.maintien.ecart, 1)
  assert.match(c.phrases[1], /^Zone de relégation : il faut 1 point sur les 3 derniers matchs/)

  // B est premier, à égalité de points avec le deuxième.
  const b = o('B')
  assert.equal(b.montee.etat, 'dans')
  assert.equal(b.montee.avance, 0)
  assert.equal(b.maintien.etat, 'hors_zone')
  assert.equal(b.maintien.avance, 1)
  assert.match(b.phrases[1], /avec 1 point d'avance sur la première équipe reléguée/)

  // A est deuxième, à égalité avec B : écart nul, phrase sans « 0 point ».
  const a = o('A')
  assert.equal(a.montee.ecart, 0)
  assert.match(a.phrases[0], /^À égalité de points avec la dernière place de montée/)
  assert.ok(!a.phrases.join(' ').includes('0 point'))

  assert.equal(o('inconnu'), null)
})

test('objectifs en fin de saison : montée assurée, montée impossible, relégation certaine', () => {
  const fini = poule(
    [
      [1, 'A', 'B', 1, 0],
      [1, 'C', 'D', 2, 0],
      [2, 'A', 'C', 1, 0],
      [2, 'B', 'D', 1, 0],
      [3, 'A', 'D', 2, 0],
      [3, 'B', 'C', 0, 0],
    ],
    { nbJournees: 3 },
  )
  const lignes = calculerClassement(fini)
  // C devant B à la différence de buts (+1 contre 0)
  assert.deepEqual(lignes.map((l) => [l.clubId, l.points]), [['A', 9], ['C', 4], ['B', 4], ['D', 0]])
  const o = (id) => calculerObjectifs(fini, lignes, id)
  assert.equal(o('A').montee.etat, 'assure')
  assert.equal(o('A').maintien.etat, 'assure')
  assert.equal(o('A').phrases[0], 'Montée assurée mathématiquement.')
  assert.equal(o('B').montee.etat, 'impossible')
  assert.equal(o('D').montee.etat, 'impossible')
  assert.equal(o('D').maintien.etat, 'perdu')
  assert.equal(o('D').matchsRestants, 0)
})

test('objectifs : poule sans montée ni relégation, aucune phrase', () => {
  const p = poule([[1, 'A', 'B', 1, 0]], { montee: 0, relegation: 0 })
  const o = calculerObjectifs(p, calculerClassement(p), 'A')
  assert.equal(o.montee.etat, 'aucun')
  assert.equal(o.maintien.etat, 'aucun')
  assert.deepEqual(o.phrases, [])
})

test('statistiques complètes : une entrée par club, dans l\'ordre du classement', () => {
  const stats = calculerStatsPoule(MI_SAISON)
  assert.deepEqual(stats.map((s) => s.clubId), ['B', 'A', 'D', 'C'])
  const a = stats.find((s) => s.clubId === 'A')
  assert.deepEqual(a.rangParJournee, [1, 1, 2])
  assert.equal(a.domicile.points, 4)
  assert.equal(a.moyenneBP, 1)
  assert.equal(a.objectifs.rang, 2)
  assert.equal(a.series.defaites, 1)
})

// ── Branchement sur la source exemple ─────────────────────────────────
const equipeU13 = {
  id: 'a1b2c3d4-0000-4000-8000-000000000013',
  nom: 'U13 C',
  categorie: 'U13',
  clubId: 'club-test',
  club: { nom: 'Club Test', ville: 'Testville', couleurs: ['#112233', '#ffeedd'] },
}

test('source exemple : classement U13 cohérent (12 lignes, buts et points qui se répondent)', async () => {
  const [competition] = await getCompetitionsEquipe(equipeU13)
  const pouleId = competition.phases[0].poules[0].id
  const { lignes } = await getClassement(pouleId)
  assert.equal(lignes.length, 12)
  assert.deepEqual(lignes.map((l) => l.rang), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  for (const l of lignes) {
    assert.equal(l.J, 10)
    assert.equal(l.G + l.N + l.P, l.J)
    assert.equal(l.points, 3 * l.G + l.N)
    assert.equal(l.diff, l.BP - l.BC)
  }
  const somme = (k) => lignes.reduce((t, l) => t + l[k], 0)
  assert.equal(somme('G'), somme('P'), 'autant de victoires que de défaites')
  assert.equal(somme('BP'), somme('BC'), 'buts marqués = buts encaissés')
  assert.equal(somme('points'), 3 * somme('G') + somme('N'))
  for (let i = 1; i < lignes.length; i++) {
    const [p, q] = [lignes[i - 1], lignes[i]]
    assert.ok(p.points > q.points || (p.points === q.points && (p.diff > q.diff || (p.diff === q.diff && p.BP >= q.BP))))
  }
  assert.equal(lignes.filter((l) => l.estClubConnecte).length, 1)
})

test('source exemple : statistiques U13 (courbe de saison et objectifs pour chaque club)', async () => {
  const [competition] = await getCompetitionsEquipe(equipeU13)
  const pouleId = competition.phases[0].poules[0].id
  const { equipes } = await getStatsPoule(pouleId)
  assert.equal(equipes.length, 12)
  const { lignes } = await getClassement(pouleId)
  for (const e of equipes) {
    assert.equal(e.rangParJournee.length, 10)
    assert.equal(e.rangParJournee[9], e.rang, 'le dernier point de la courbe = rang actuel')
    assert.equal(e.domicile.J + e.exterieur.J, 10)
    assert.equal(e.objectifs.matchsRestants, 12)
    assert.ok(e.objectifs.phrases.length >= 1)
  }
  assert.deepEqual(equipes.map((e) => e.clubId), lignes.map((l) => l.clubId))
})

test('source exemple : un plateau (U9) n\'a ni classement ni statistiques', async () => {
  const [competition] = await getCompetitionsEquipe({ ...equipeU13, id: 'a1b2c3d4-0000-4000-8000-000000000009', categorie: 'U9' })
  const pouleId = competition.phases[0].poules[0].id
  assert.equal((await getClassement(pouleId)).lignes.length, 0)
  assert.equal((await getStatsPoule(pouleId)).equipes.length, 0)
})
