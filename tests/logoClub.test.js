// Tests de src/lib/logoClub.js — contrôles du logo avant envoi (PLAN-bannieres-club.md, bloc 8).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluerLogo, POIDS_MAX_LOGO } from '../src/lib/logoClub.js'

const MO = 1024 * 1024

test('formats acceptés : png, jpg, webp ; gif, heic, svg, pdf refusés', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) assert.equal(evaluerLogo({ type, size: MO }).erreur, null, type)
  for (const type of ['image/gif', 'image/heic', 'image/heif', 'image/svg+xml', 'application/pdf', '', undefined]) {
    assert.match(evaluerLogo({ type, size: MO }).erreur, /Format non accepté/, String(type))
  }
})

test('poids : 5 Mo accepté, au-dessus refusé, fichier vide refusé', () => {
  assert.equal(evaluerLogo({ type: 'image/png', size: POIDS_MAX_LOGO }).erreur, null)
  assert.match(evaluerLogo({ type: 'image/png', size: POIDS_MAX_LOGO + 1 }).erreur, /trop lourde/)
  assert.match(evaluerLogo({ type: 'image/png', size: 7.5 * MO }).erreur, /7,5 Mo/)
  assert.match(evaluerLogo({ type: 'image/png', size: 0 }).erreur, /vide/)
})

test('dimensions : sous 128 px refusé, sous 512 px signalé, 512 px et carré sans avertissement', () => {
  const base = { type: 'image/png', size: MO }
  assert.match(evaluerLogo({ ...base, width: 100, height: 600 }).erreur, /trop petite/)
  const petit = evaluerLogo({ ...base, width: 300, height: 300 })
  assert.equal(petit.erreur, null)
  assert.equal(petit.avertissements.length, 1)
  assert.match(petit.avertissements[0], /flou/)
  assert.deepEqual(evaluerLogo({ ...base, width: 512, height: 512 }), { erreur: null, avertissements: [] })
  assert.deepEqual(evaluerLogo({ ...base, width: 1024, height: 1000 }), { erreur: null, avertissements: [] })
})

test('image pas carrée et JPG signalés sans bloquer', () => {
  const large = evaluerLogo({ type: 'image/png', size: MO, width: 1200, height: 600 })
  assert.equal(large.erreur, null)
  assert.match(large.avertissements.join(' '), /pas carrée/)
  const jpg = evaluerLogo({ type: 'image/jpeg', size: MO, width: 600, height: 600 })
  assert.equal(jpg.erreur, null)
  assert.match(jpg.avertissements.join(' '), /fond transparent/)
})

test('dimensions pas encore lues : seuls format et poids sont contrôlés', () => {
  assert.deepEqual(evaluerLogo({ type: 'image/webp', size: MO }), { erreur: null, avertissements: [] })
})
