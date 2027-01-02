import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  lireHeure, heureEnvoiRpe, heureEnvoiTexte, rpeAutoConcerne, estPreAnnulation, etatRpeAuto, lignePreAnnulation,
  normaliserTelephone, chiffresTelephone, lienWhatsapp, lienSms, assemblerMessage,
  etatLigneSuivi, resumerSuivi, joursDepuis,
} from '../src/lib/rpeAuto.js'

// Valeurs attendues relevées sur PostgreSQL (public.rpe_heure_envoi, base de
// production, lecture seule, 2027-01-02) : 880 cas comparés, dont les deux
// changements d'heure de 2027 balayés de quart d'heure en quart d'heure.
const utc = (d, h) => heureEnvoiRpe(d, h)?.toISOString()

test('heure renseignée : début à Paris + 2 heures', () => {
  assert.equal(utc('2027-01-05', '20:00'), '2027-01-05T21:00:00.000Z') // mardi d'hiver : 22:00 Paris
  assert.equal(utc('2027-07-14', '20h30'), '2027-07-14T20:30:00.000Z') // été : 22:30 Paris
  assert.equal(heureEnvoiTexte(heureEnvoiRpe('2027-01-05', '20:00')), '22:00')
})

test('pas d\'heure : lendemain à 00:00 heure de Paris', () => {
  assert.equal(utc('2027-01-05', null), '2027-01-05T23:00:00.000Z')
  assert.equal(utc('2027-01-05', ''), '2027-01-05T23:00:00.000Z')
  assert.equal(utc('2027-07-14', null), '2027-07-14T22:00:00.000Z')
  assert.equal(utc('2026-12-31', null), '2026-12-31T23:00:00.000Z') // passage d'année
})

test('passage à minuit', () => {
  assert.equal(utc('2027-01-05', '23:15'), '2027-01-06T00:15:00.000Z') // 01:15 Paris le lendemain
})

test('changement d\'heure de mars : 2 heures réelles', () => {
  assert.equal(utc('2027-03-28', '01:30'), '2027-03-28T02:30:00.000Z') // 04:30 heure d'été
  assert.equal(utc('2027-03-28', '02:30'), '2027-03-28T03:30:00.000Z') // heure qui n'existe pas : lue en hiver
  assert.equal(utc('2027-03-27', null), '2027-03-27T23:00:00.000Z') // veille : 00:00 Paris le 28
})

test('changement d\'heure d\'octobre : heure double lue en hiver', () => {
  assert.equal(utc('2027-10-31', '02:30'), '2027-10-31T03:30:00.000Z')
  assert.equal(utc('2027-10-31', '01:30'), '2027-10-31T01:30:00.000Z') // encore en été
})

test('formats acceptés et heures illisibles', () => {
  assert.deepEqual(lireHeure('20:00'), { h: 20, mi: 0 })
  assert.deepEqual(lireHeure('20h00'), { h: 20, mi: 0 })
  assert.deepEqual(lireHeure('20h'), { h: 20, mi: 0 })
  assert.deepEqual(lireHeure('9:05'), { h: 9, mi: 5 })
  assert.deepEqual(lireHeure(' 20 h 30 '), { h: 20, mi: 30 })
  for (const h of ['20:7', '25:00', '24:00', '20:60', '??', '020:00', null, undefined, '']) assert.equal(lireHeure(h), null, String(h))
  assert.equal(utc('2027-01-05', '??'), utc('2027-01-05', null))
  assert.equal(utc('2027-01-05', '25:00'), utc('2027-01-05', null))
  assert.equal(heureEnvoiRpe(null, '20:00'), null)
})

test('concerné seulement après l\'activation, interrupteur allumé', () => {
  const reglage = { rpe_auto: true, rpe_auto_depuis: '2027-01-05T12:00:00Z' }
  assert.ok(rpeAutoConcerne('2027-01-05', '20:00', reglage)) // envoi 21:00Z, après l'activation
  assert.equal(rpeAutoConcerne('2027-01-05', '10:00', reglage), null) // envoi 11:00Z, avant : pas de rattrapage
  assert.equal(rpeAutoConcerne('2027-01-05', '20:00', { ...reglage, rpe_auto: false }), null)
  assert.equal(rpeAutoConcerne('2027-01-05', '20:00', null), null)
  assert.equal(rpeAutoConcerne('2027-01-05', '20:00', { rpe_auto: true, rpe_auto_depuis: null }), null)
})

test('pré-annulation et état d\'une séance', () => {
  const reglage = { rpe_auto: true, rpe_auto_depuis: '2027-01-01T00:00:00Z' }
  const pre = { auto: true, statut: 'fermee', joueurs_cibles: [] }
  assert.equal(estPreAnnulation(pre), true)
  assert.equal(estPreAnnulation(pre, 1), false) // une réponse : plus une simple pré-annulation
  assert.equal(estPreAnnulation({ ...pre, joueurs_cibles: ['x'] }), false) // demande partie puis annulée
  assert.equal(estPreAnnulation({ ...pre, auto: false }), false) // demande manuelle
  assert.equal(estPreAnnulation(null), false)
  assert.equal(etatRpeAuto({ date: '2027-01-05', heure: '20:00', reglage, demande: null }), 'prevu')
  assert.equal(etatRpeAuto({ date: '2027-01-05', heure: '20:00', reglage, demande: pre }), 'evite')
  assert.equal(etatRpeAuto({ date: '2027-01-05', heure: '20:00', reglage, demande: { auto: true, statut: 'ouverte', joueurs_cibles: ['x'] } }), null)
  assert.equal(etatRpeAuto({ date: '2027-01-05', heure: '20:00', reglage: null, demande: null }), null)
})

test('match de plus de 7 jours : plus rien de prévu', () => {
  const reglage = { rpe_auto: true, rpe_auto_depuis: '2027-01-01T00:00:00Z' }
  const maintenant = new Date('2027-01-20T10:00:00Z')
  assert.equal(etatRpeAuto({ date: '2027-01-13', heure: '15:00', reglage, demande: null, match: true, maintenant }), 'prevu')
  assert.equal(etatRpeAuto({ date: '2027-01-12', heure: '15:00', reglage, demande: null, match: true, maintenant }), null)
  assert.equal(etatRpeAuto({ date: '2027-01-12', heure: '15:00', reglage, demande: null, maintenant }), 'prevu') // séance : pas de limite
})

test('ligne de pré-annulation : séance ou match', () => {
  const s = lignePreAnnulation({ id: 'e1', date: '2027-01-05', club_categorie_id: 'c1' }, 'seance', 'u1', 'Séance du mardi 5 janvier 2027')
  assert.deepEqual(s, { entrainement_id: 'e1', educateur_id: 'u1', club_categorie_id: 'c1', titre: 'Séance du mardi 5 janvier 2027', date_seance: '2027-01-05', statut: 'fermee', joueurs_cibles: [], auto: true })
  const m = lignePreAnnulation({ id: 'm1', date: '2027-01-09' }, 'match', 'u1', 'Match')
  assert.equal(m.match_id, 'm1')
  assert.equal(m.entrainement_id, undefined)
  assert.equal(m.club_categorie_id, null)
})

// ── Lot 4 : numéro de l'éducateur et liens ──

test('numéro : espaces, points, tirets et parenthèses retirés', () => {
  assert.deepEqual(normaliserTelephone('+33 6 12 34 56 78'), { ok: true, valeur: '+33612345678' })
  assert.deepEqual(normaliserTelephone(' +33.6.12.34.56.78 '), { ok: true, valeur: '+33612345678' })
  assert.deepEqual(normaliserTelephone('+351 (912) 345-678'), { ok: true, valeur: '+351912345678' })
})

test('numéro : 00 devient +, saisie vide acceptée (effacer le numéro)', () => {
  assert.deepEqual(normaliserTelephone('0033 6 12 34 56 78'), { ok: true, valeur: '+33612345678' })
  assert.deepEqual(normaliserTelephone(''), { ok: true, valeur: null })
  assert.deepEqual(normaliserTelephone(null), { ok: true, valeur: null })
  assert.deepEqual(normaliserTelephone('   '), { ok: true, valeur: null })
})

test('numéro : refus du format national, des lettres, du trop court ou trop long', () => {
  for (const mauvais of ['06 12 34 56 78', '0612345678', '+0612345678', '+33 6 12 AB 56 78', '+3361234', '+3361234567890123', '33612345678', '++33612345678'])
    assert.equal(normaliserTelephone(mauvais).ok, false, mauvais)
})

test('liens WhatsApp et SMS : numéro nettoyé, message encodé', () => {
  const msg = "Bonjour coach, je n'étais pas à la séance du lundi 4 janvier (blessé) : "
  assert.equal(chiffresTelephone('+33612345678'), '33612345678')
  assert.equal(lienWhatsapp('+33612345678', msg), `https://wa.me/33612345678?text=${encodeURIComponent(msg)}`)
  assert.equal(lienSms('+33612345678', msg), `sms:+33612345678?&body=${encodeURIComponent(msg)}`)
  assert.ok(!lienWhatsapp('+33612345678', msg).includes(' '))
  assert.ok(lienWhatsapp('+33612345678', msg).includes('%C3%A9'))
  assert.equal(lienWhatsapp(null, msg), null)
  assert.equal(lienSms('', msg), null)
})

test('message : date et motif insérés dans le modèle', () => {
  assert.equal(assemblerMessage('Bonjour coach, je n\'étais pas à la séance du {date} ({motif}) : ', 'lundi 4 janvier', 'blessé'),
    "Bonjour coach, je n'étais pas à la séance du lundi 4 janvier (blessé) : ")
})

// ── Lot 5 : suivi éducateur ──
const lg = (o) => ({ demande_id: 'd1', statut_demande: 'ouverte', envoi_a: '2027-01-05T21:00:00Z', joueur_id: 'j', a_repondu: false, motif: null, appel: null, ecarte: false, discordance: false, ...o })

test('suivi : état d\'une ligne (répondu, déclaré A/B/M, écarté, annulé, sans réponse)', () => {
  assert.equal(etatLigneSuivi(lg({ a_repondu: true })), 'repondu')
  assert.equal(etatLigneSuivi(lg({ motif: 'B' })), 'declare')
  assert.equal(etatLigneSuivi(lg({ ecarte: true })), 'ecarte')
  assert.equal(etatLigneSuivi(lg({ statut_demande: 'fermee' })), 'annule')
  assert.equal(etatLigneSuivi(lg({})), 'sans_reponse')
  // une réponse donnée avant l'annulation reste une réponse
  assert.equal(etatLigneSuivi(lg({ statut_demande: 'fermee', a_repondu: true })), 'repondu')
})

test('suivi : compte par demande et taux de réponse (A/B/M = réponses, écartés et annulés hors taux)', () => {
  const maintenant = new Date('2027-01-10T12:00:00Z')
  const { parDemande, taux } = resumerSuivi([
    lg({ joueur_id: '1', a_repondu: true }),
    lg({ joueur_id: '2', a_repondu: true }),
    lg({ joueur_id: '3', motif: 'A' }),
    lg({ joueur_id: '4' }),
    lg({ joueur_id: '5', ecarte: true }),
    lg({ demande_id: 'd2', statut_demande: 'fermee', joueur_id: '1' }),
    lg({ demande_id: 'd3', envoi_a: '2027-01-11T00:00:00Z', joueur_id: '1' }), // pas encore partie
  ], maintenant)
  assert.deepEqual({ r: parDemande.d1.repondu, d: parDemande.d1.declares, s: parDemande.d1.sansReponse }, { r: 2, d: 1, s: 1 })
  assert.deepEqual(taux, { recu: 4, repondu: 3, pct: 75 })
})

test('suivi : taux vide sans demande reçue ; jours depuis l\'envoi', () => {
  assert.equal(resumerSuivi([]).taux.pct, null)
  assert.equal(resumerSuivi(null).taux.recu, 0)
  const m = new Date('2027-01-08T12:00:00Z')
  assert.equal(joursDepuis('2027-01-08T10:00:00Z', m), 0)
  assert.equal(joursDepuis('2027-01-06T11:00:00Z', m), 2)
  assert.equal(joursDepuis(null, m), 0)
})
