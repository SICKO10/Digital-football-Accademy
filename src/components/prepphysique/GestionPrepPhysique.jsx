import { useState, useEffect } from 'react'
import { supabase } from '../../supabase'
import { t } from '../../lib/translations'
import { useStPalette as useSt } from '../../lib/useStFinance'
import { TitreEcran, Etiquette, Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP } from '../../lib/identite'
import ChargeTravailEquipe from './ChargeTravailEquipe'
import AccueilPrepPhysique from './AccueilPrepPhysique'
import { useChargeEquipe } from './useChargeEquipe'
import ListeProgrammesPhysiques from './ListeProgrammesPhysiques'
import { calculerSuivi } from '../../lib/suiviProgrammes'
import { construireProgramme, dateDepartModele, dateFinProgramme, equipeTropJeune } from '../../lib/modelesProgrammes'
import { fetchToutesLignesIn } from '../../lib/supabasePagination'

import { Star, Check, X, ArrowLeft, Lock } from 'lucide-react'

const TYPES_SEANCE = [
  { value: 'course', label: 'Footing / Course' },
  { value: 'renforcement', label: 'Renforcement' },
  { value: 'fractionne', label: 'Fractionné' },
  { value: 'circuit', label: 'Circuit training' },
  { value: 'gainage', label: 'Gainage / Mobilité' },
  { value: 'repos', label: 'Repos / Étirements' },
]

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

const getSaison = () => {
  const now = new Date()
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
  return `${y}-${y + 1}`
}

const JOURS_LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

// Liste repliable des séances d'un modèle, semaine par semaine, avant de créer.
function ApercuSeances({ modele, st, lang }) {
  const semaines = [...new Set(modele.seances.map(s => s.semaine))].sort((a, b) => a - b)
  return (
    <details style={{ border: `1px solid ${st.border}`, borderRadius: 6, background: st.card2 }}>
      <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', padding: '0 14px', cursor: 'pointer', color: st.text, fontSize: 14, fontWeight: 600 }}>{t('prepa_modele_apercu', lang)}</summary>
      <div style={{ padding: '0 14px 12px', maxHeight: 240, overflowY: 'auto' }}>
        {semaines.map(sem => (
          <div key={sem} style={{ marginTop: 10 }}>
            <div style={{ color: st.text, fontSize: 13, fontWeight: 800 }}>Semaine {sem}</div>
            <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: st.muted, fontSize: 13, lineHeight: 1.5 }}>
              {modele.seances.filter(s => s.semaine === sem).sort((a, b) => a.jour - b.jour).map(s => (
                <li key={`${s.semaine}-${s.jour}`}>{JOURS_LONGS[s.jour - 1]} : {s.titre}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  )
}

function ModalCreerProgramme({ onClose, onSave, educateurId, equipeActiveId, equipeActiveNom = null, modele = null, lang = 'fr' }) {
  const st = useSt()
  const [form, setForm] = useState(() => {
    if (!modele) return { titre: '', description: '', date_debut: '', date_fin: '', nb_semaines: 2 }
    const depart = dateDepartModele(new Date().toISOString().slice(0, 10))
    const { programme } = construireProgramme(modele, depart)
    return { titre: programme.titre, description: programme.description, date_debut: depart, date_fin: programme.date_fin, nb_semaines: programme.nb_semaines }
  })
  const [loading, setLoading] = useState(false)
  const [erreur, setErreur] = useState(null)

  const changerDebut = (valeur) => setForm(f => ({
    ...f, date_debut: valeur,
    ...(modele ? { date_fin: valeur ? dateFinProgramme(valeur, modele.nbSemaines) || '' : '' } : {}),
  }))

  const handleSave = async () => {
    if (!form.titre || !form.date_debut || !form.date_fin) return
    setLoading(true)
    setErreur(null)
    const { data, error } = await supabase.from('programmes_prep').insert({
      educateur_id: educateurId,
      club_categorie_id: equipeActiveId || null,
      titre: form.titre,
      description: form.description,
      date_debut: form.date_debut,
      date_fin: form.date_fin,
      nb_semaines: form.nb_semaines,
      saison: getSaison(),
      statut: 'actif',
    }).select().single()
    if (error) { setLoading(false); setErreur("Le programme n'a pas été enregistré. Réessaie dans un instant."); return }
    if (modele) {
      const { seances } = construireProgramme(modele, form.date_debut)
      const { error: errSeances } = await supabase.from('seances_prep').insert(seances.map(s => ({ ...s, programme_id: data.id })))
      if (errSeances) {
        // Pas de programme à moitié rempli : on retire celui qu'on vient de créer.
        await supabase.from('programmes_prep').delete().eq('id', data.id)
        setLoading(false)
        setErreur("Les séances du modèle n'ont pas pu être enregistrées, rien n'a été créé. Réessaie dans un instant.")
        return
      }
    }
    setLoading(false)
    onSave(data)
  }

  const inp = { width: '100%', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 16, boxSizing: 'border-box' }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 32, width: 480, maxWidth: '90vw' }}>
        <h3 style={{ color: st.text, marginBottom: 24, fontFamily: st.police.titre, fontWeight: 700, fontSize: 24, textTransform: 'uppercase', letterSpacing: '0.02em' }}>{modele ? modele.titre : 'Créer un programme'}</h3>
        {modele && equipeTropJeune(modele, equipeActiveNom) && (
          <p role="note" style={{ margin: '0 0 16px', color: st.text, fontSize: 13, lineHeight: 1.5, padding: '6px 10px', border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.yellow}`, borderRadius: 4 }}>
            {t('prepa_modele_age_alerte', lang).replace('{n}', modele.ageMin).replace('{equipe}', equipeActiveNom)}
          </p>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Titre *</label>
            <input value={form.titre} onChange={e => setForm(f => ({ ...f, titre: e.target.value }))} placeholder="Ex: Pré-reprise U18 R2 2026-2027" className={CLASSE_CHAMP} style={inp} />
          </div>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Description</label>
            <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} placeholder="Instructions générales..." className={CLASSE_CHAMP} style={{ ...inp, resize: 'vertical' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Date début *</label>
              <input type="date" value={form.date_debut} onChange={e => changerDebut(e.target.value)} className={CLASSE_CHAMP} style={inp} />
            </div>
            <div>
              <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Date fin *</label>
              <input type="date" value={form.date_fin} readOnly={!!modele} onChange={e => setForm(f => ({ ...f, date_fin: e.target.value }))} className={CLASSE_CHAMP} style={inp} />
            </div>
          </div>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Nombre de semaines</label>
            <select value={form.nb_semaines} disabled={!!modele} onChange={e => setForm(f => ({ ...f, nb_semaines: parseInt(e.target.value) }))} className={CLASSE_CHAMP} style={inp}>
              {[...new Set([1, 2, 3, 4, 6, 8, form.nb_semaines])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} semaine{n > 1 ? 's' : ''}</option>)}
            </select>
          </div>
          {modele && <ApercuSeances modele={modele} st={st} lang={lang} />}
        </div>
        {erreur && <p role="alert" style={{ margin: '16px 0 0', color: st.text, fontSize: 14, padding: '6px 10px', border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.red}`, borderRadius: 4 }}>{erreur}</p>}
        <div style={{ display: 'flex', gap: 12, marginTop: 24, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>Annuler</button>
          <button onClick={handleSave} disabled={loading} style={{ padding: '10px 20px', background: st.brand, border: '1px solid transparent', borderRadius: 6, color: st.surBrand, fontWeight: 700, cursor: 'pointer' }}>{loading ? '...' : 'Créer'}</button>
        </div>
      </div>
    </div>
  )
}

function EtoilesNote({ valeur, onChange, label, st }) {
  return (
    <div>
      <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>{label}</label>
      <div style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" onClick={() => onChange(n)}
            aria-label={`${n} sur 5`} aria-pressed={n <= valeur}
            style={{ background: 'none', border: 'none', cursor: 'pointer', width: 44, height: 44, padding: 0, color: n <= valeur ? st.text : st.border, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <Star size={24} strokeWidth={2} fill={n <= valeur ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}

function ModalClotureProgramme({ programme, onClose, onSave }) {
  const st = useSt()
  const [form, setForm] = useState({
    ressenti_general: programme.ressenti_general || '',
    nb_blesses: programme.nb_blesses ?? 0,
    note_capacite_match: programme.note_capacite_match || 0,
    note_reperes_tactiques: programme.note_reperes_tactiques || 0,
    note_qualite_technique: programme.note_qualite_technique || 0,
  })
  const [loading, setLoading] = useState(false)
  const [erreur, setErreur] = useState(null)

  const handleCloturer = async () => {
    setLoading(true)
    setErreur(null)
    // La base n'accepte que des notes de 1 à 5 : une note laissée vide (0)
    // est enregistrée comme « non renseignée » au lieu de bloquer la clôture.
    const { data, error } = await supabase.from('programmes_prep').update({
      ...form,
      note_capacite_match: form.note_capacite_match || null,
      note_reperes_tactiques: form.note_reperes_tactiques || null,
      note_qualite_technique: form.note_qualite_technique || null,
      statut: 'cloture',
      cloture_le: new Date().toISOString(),
    }).eq('id', programme.id).select().single()
    setLoading(false)
    if (error) { setErreur("La clôture n'a pas été enregistrée. Réessaie dans un instant."); return }
    onSave(data)
  }

  const inp = { width: '100%', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 16, boxSizing: 'border-box' }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 32, width: 480, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ color: st.text, marginBottom: 4, fontFamily: st.police.titre, fontWeight: 700, fontSize: 24, textTransform: 'uppercase', letterSpacing: '0.02em' }}>Clôturer le programme</h3>
        <p style={{ color: st.muted, fontSize: 13, marginBottom: 24 }}>{programme.titre}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Ressenti général</label>
            <textarea value={form.ressenti_general} onChange={e => setForm(f => ({ ...f, ressenti_general: e.target.value }))} rows={4} placeholder="Bilan de la préparation : ce qui a fonctionné, ce qui a manqué..." className={CLASSE_CHAMP} style={{ ...inp, resize: 'vertical' }} />
          </div>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Nombre de joueurs blessés sur la période</label>
            <input type="number" min="0" value={form.nb_blesses} onChange={e => setForm(f => ({ ...f, nb_blesses: parseInt(e.target.value) || 0 }))} className={CLASSE_CHAMP} style={{ ...inp, width: 100 }} />
          </div>
          <EtoilesNote label="Capacité à tenir un match de 90 min" valeur={form.note_capacite_match} onChange={n => setForm(f => ({ ...f, note_capacite_match: n }))} st={st} />
          <EtoilesNote label="Repères tactiques" valeur={form.note_reperes_tactiques} onChange={n => setForm(f => ({ ...f, note_reperes_tactiques: n }))} st={st} />
          <EtoilesNote label="Qualité technique" valeur={form.note_qualite_technique} onChange={n => setForm(f => ({ ...f, note_qualite_technique: n }))} st={st} />
        </div>
        {erreur && <p role="alert" style={{ color: st.text, fontSize: 13, fontWeight: 600, marginTop: 16, padding: '10px 12px', borderRadius: 6, border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.brand}` }}>{erreur}</p>}
        <div style={{ display: 'flex', gap: 12, marginTop: 24, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>Annuler</button>
          <button onClick={handleCloturer} disabled={loading} style={{ padding: '10px 20px', background: st.brand, border: '1px solid transparent', borderRadius: 6, color: st.surBrand, fontWeight: 700, cursor: 'pointer' }}>{loading ? '...' : 'Clôturer'}</button>
        </div>
      </div>
    </div>
  )
}

function ModalSeance({ seance, programmeId, semaine, jour, onClose, onSave }) {
  const st = useSt()
  const [form, setForm] = useState(seance || { type_seance: 'course', titre: '', description: '', duree_cible: '', distance_cible: '', semaine, jour })
  const [loading, setLoading] = useState(false)

  const handleSave = async () => {
    if (!form.titre) return
    setLoading(true)
    const payload = { programme_id: programmeId, semaine: form.semaine, jour: form.jour, type_seance: form.type_seance, titre: form.titre, description: form.description, duree_cible: form.duree_cible ? parseInt(form.duree_cible) : null, distance_cible: form.distance_cible ? parseFloat(form.distance_cible) : null }
    const { error } = seance?.id
      ? await supabase.from('seances_prep').update(payload).eq('id', seance.id)
      : await supabase.from('seances_prep').insert(payload)
    setLoading(false)
    if (!error) onSave()
  }

  const inp = { width: '100%', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 16, boxSizing: 'border-box' }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 32, width: 480, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ color: st.text, marginBottom: 24, fontFamily: st.police.titre, fontWeight: 700, fontSize: 24, textTransform: 'uppercase', letterSpacing: '0.02em' }}>{seance ? 'Modifier' : `Séance S${semaine} J${jour}`}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Type</label>
            <select value={form.type_seance} onChange={e => setForm(f => ({ ...f, type_seance: e.target.value }))} className={CLASSE_CHAMP} style={inp}>
              {TYPES_SEANCE.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Titre *</label>
            <input value={form.titre} onChange={e => setForm(f => ({ ...f, titre: e.target.value }))} placeholder="Ex: Footing 35 min + gainage" className={CLASSE_CHAMP} style={inp} />
          </div>
          <div>
            <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Consignes</label>
            <textarea value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} className={CLASSE_CHAMP} style={{ ...inp, resize: 'vertical' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Durée cible (min)</label>
              <input type="number" value={form.duree_cible || ''} onChange={e => setForm(f => ({ ...f, duree_cible: e.target.value }))} placeholder="35" className={CLASSE_CHAMP} style={inp} />
            </div>
            <div>
              <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Distance cible (km)</label>
              <input type="number" step="0.1" value={form.distance_cible || ''} onChange={e => setForm(f => ({ ...f, distance_cible: e.target.value }))} placeholder="5.0" className={CLASSE_CHAMP} style={inp} />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 24, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>Annuler</button>
          <button onClick={handleSave} disabled={loading} style={{ padding: '10px 20px', background: st.brand, border: '1px solid transparent', borderRadius: 6, color: st.surBrand, fontWeight: 700, cursor: 'pointer' }}>{loading ? '...' : 'Enregistrer'}</button>
        </div>
      </div>
    </div>
  )
}

function ModalSoumission({ soumission, joueurNom, onClose }) {
  const st = useSt()
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 32, width: 520, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ color: st.text, marginBottom: 4, fontFamily: st.police.titre, fontWeight: 700, fontSize: 24, textTransform: 'uppercase', letterSpacing: '0.02em' }}>Soumission de {joueurNom}</h3>
        <p style={{ color: st.muted, fontSize: 13, marginBottom: 24 }}>Soumis le {new Date(soumission.created_at).toLocaleDateString('fr-FR')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
          {soumission.duree_reelle && <div style={{ background: st.card2, borderRadius: 6, padding: 12 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>DURÉE</div><div style={{ color: st.text, fontWeight: 700 }}>{soumission.duree_reelle} min</div></div>}
          {soumission.distance_reelle && <div style={{ background: st.card2, borderRadius: 6, padding: 12 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>DISTANCE</div><div style={{ color: st.text, fontWeight: 700 }}>{soumission.distance_reelle} km</div></div>}
          {soumission.allure && <div style={{ background: st.card2, borderRadius: 6, padding: 12 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>ALLURE</div><div style={{ color: st.text, fontWeight: 700 }}>{soumission.allure} /km</div></div>}
          {soumission.calories && <div style={{ background: st.card2, borderRadius: 6, padding: 12 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>CALORIES</div><div style={{ color: st.text, fontWeight: 700 }}>{soumission.calories} kcal</div></div>}
          {soumission.fc_moyenne && <div style={{ background: st.card2, borderRadius: 6, padding: 12 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>FC MOYENNE</div><div style={{ color: st.text, fontWeight: 700 }}>{soumission.fc_moyenne} bpm</div></div>}
          {soumission.rpe && <div style={{ background: st.card2, borderRadius: 6, padding: 12 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>RPE</div><div style={{ color: st.text, fontWeight: 700 }}>{soumission.rpe}/10</div></div>}
        </div>
        {soumission.notes && <div style={{ background: st.card2, borderRadius: 6, padding: 12, marginBottom: 16 }}><div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>NOTES</div><div style={{ color: st.text, fontSize: 14 }}>{soumission.notes}</div></div>}
        {soumission.proof_url && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ color: st.muted, fontSize: 12, marginBottom: 8 }}>CAPTURE D'ÉCRAN</div>
            <img src={soumission.proof_url} alt="Preuve" style={{ width: '100%', borderRadius: 6, border: `1px solid ${st.border}` }} />
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>Fermer</button>
        </div>
      </div>
    </div>
  )
}

function NavBarVues({ vue, programmeTitre, onBack, onSuivi, onStats, onClassement }) {
  const st = useSt()
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <button onClick={onBack} className={CLASSE_BOUTON_SECONDAIRE} style={{ background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, minHeight: 44, padding: '0 16px', color: st.text, cursor: 'pointer', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone icone={ArrowLeft} />Programme</button>
        <span style={{ flex: 1, minWidth: 0, color: st.muted, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{programmeTitre}</span>
      </div>
      <div role="group" aria-label="Vue du programme" style={{ display: 'flex', gap: 6, background: st.card2, borderRadius: 6, padding: 4 }}>
        {[
          { key: 'suivi', label: 'Suivi', fn: onSuivi },
          { key: 'stats', label: 'Stats', fn: onStats },
          { key: 'classement', label: 'Classement', fn: onClassement },
        ].map(tab => (
          <button key={tab.key} onClick={tab.fn} aria-pressed={vue === tab.key}
            style={{ flex: 1, minHeight: 44, borderRadius: 4, border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 14,
              background: vue === tab.key ? st.brand : 'transparent',
              color: vue === tab.key ? st.surBrand : st.text, transition: 'all 0.15s' }}>
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function GestionPrepPhysique({ educateurId, clubId, equipeActiveId, equipeUnique = true, equipeActiveNom = null, chargeAcces = false, readOnly = false, isMobile = false, lang = 'fr', ressenti = null, ouverture = null }) {
  const st = useSt()
  const [vue, setVue] = useState('accueil') // accueil (3 blocs) | programmes | tests | charge | detail | suivi | stats | classement
  const [programmes, setProgrammes] = useState([])
  const [selectedProgramme, setSelectedProgramme] = useState(null)
  const [seances, setSeances] = useState([])
  const [soumissions, setSoumissions] = useState([])
  const [joueurs, setJoueurs] = useState([])
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showCreerProgramme, setShowCreerProgramme] = useState(false)
  const [modeleChoisi, setModeleChoisi] = useState(null)
  const [showClotureProgramme, setShowClotureProgramme] = useState(false)
  const [filtreProgrammes, setFiltreProgrammes] = useState('en_cours') // 'en_cours' | 'archivees'
  const [modalSeance, setModalSeance] = useState(null)
  const [modalSoumission, setModalSoumission] = useState(null)
  const [scanLoading, setScanLoading] = useState(false)
  const [scanResultat, setScanResultat] = useState(null)
  const [suivis, setSuivis] = useState({}) // programme_id -> résultat de calculerSuivi (cartes « En cours »)
  const [suiviEnCours, setSuiviEnCours] = useState(false)
  const [joueurOuvert, setJoueurOuvert] = useState(null) // id du joueur déplié dans l'onglet Stats
  // Lecture unique de la charge : chiffre clé de l'accueil et vue Charge de travail.
  const charge = useChargeEquipe(equipeActiveId, chargeAcces && !readOnly)
  // Vue Charge de travail : Par joueur ou Par séance (ressenti RPE), mémorisée pendant la session.
  const [chargeMode, setChargeModeBrut] = useState(() => { try { return sessionStorage.getItem('df_charge_mode') === 'seance' ? 'seance' : 'joueur' } catch { return 'joueur' } })
  const setChargeMode = (m) => { setChargeModeBrut(m); try { sessionStorage.setItem('df_charge_mode', m) } catch { /* stockage indisponible : pas grave */ } }
  // Lien profond (ex. « Voir le détail » d'une séance) : ouvre Charge de travail sur la vue demandée.
  const [demandeIdOuverte, setDemandeIdOuverte] = useState(null)
  useEffect(() => {
    if (!ouverture || ouverture.vue !== 'charge' || !chargeAcces) return
    setChargeMode(ouverture.mode === 'seance' ? 'seance' : 'joueur')
    setDemandeIdOuverte(ouverture.demandeId || null)
    setVue('charge')
  }, [ouverture, chargeAcces]) // eslint-disable-line react-hooks/exhaustive-deps
  const [testForm, setTestForm] = useState({ joueur_id: '', date_test: new Date().toISOString().split('T')[0], cmj_cm: '', sprint_10m_s: '', sprint_30m_s: '', test_30_15_kmh: '', notes: '' })
  const [savingTest, setSavingTest] = useState(false)
  const [testEnEdition, setTestEnEdition] = useState(null) // ligne tests_physiques en cours d'édition, ou null
  const [formEditTest, setFormEditTest] = useState({})
  const [savingEditTest, setSavingEditTest] = useState(false)

  const loadProgrammes = async () => {
    setLoading(true)
    // Filtre appliqué côté client : reste robuste même si club_categorie_id
    // n'existe pas encore en base (migration pas encore lancée).
    const { data, error } = await supabase.from('programmes_prep').select('*').eq('educateur_id', educateurId).order('created_at', { ascending: false })
    if (error?.code === '42P01') { setError('tables_missing'); setLoading(false); return }
    const filtres = equipeActiveId
      ? (data || []).filter(p => p.club_categorie_id === equipeActiveId || (p.club_categorie_id == null && equipeUnique))
      : (data || [])
    setProgrammes(filtres)
    setLoading(false)
  }

  useEffect(() => { loadProgrammes() }, [equipeActiveId])

  const loadSeances = async (programmeId) => {
    const { data } = await supabase.from('seances_prep').select('*').eq('programme_id', programmeId).order('semaine').order('jour')
    setSeances(data || [])
  }

  const loadSoumissions = async (programmeId) => {
    const { data: seancesData } = await supabase.from('seances_prep').select('id').eq('programme_id', programmeId)
    const ids = (seancesData || []).map(s => s.id)
    if (!ids.length) { setSoumissions([]); return }
    const { data } = await supabase.from('soumissions_prep').select('*').in('seance_id', ids).order('created_at', { ascending: false })
    setSoumissions(data || [])
  }

  const loadJoueurs = async () => {
    // Seuls les joueurs affiliés (statut='accepte') à cet éducateur — pas tous les
    // comptes pro/fan de la plateforme. Même chemin que PrepPhysiqueJoueur/GestionCloturesSaison.
    const { data } = await supabase
      .from('affiliations')
      .select('equipe_joueur_id, profiles:profiles_public!affiliations_joueur_id_fkey(id, nom, prenom)')
      .eq('educateur_id', educateurId)
      .eq('statut', 'accepte')
    let afData = data || []
    // Un coach peut gérer plusieurs équipes (switcher) — restreint à celle
    // active via equipe_joueurs.club_categorie_id (affiliations elle-même n'a
    // pas cette colonne), même pattern que GestionCloturesSaison.load().
    if (equipeActiveId) {
      const equipeJoueurIdsBrut = [...new Set(afData.map(a => a.equipe_joueur_id).filter(Boolean))]
      const { data: ejData } = equipeJoueurIdsBrut.length > 0
        ? await supabase.from('equipe_joueurs').select('id, club_categorie_id').in('id', equipeJoueurIdsBrut)
        : { data: [] }
      const idsEquipeActive = new Set((ejData || []).filter(e => e.club_categorie_id === equipeActiveId).map(e => e.id))
      afData = afData.filter(a => idsEquipeActive.has(a.equipe_joueur_id))
    }
    const liste = afData.map(a => a.profiles).filter(Boolean)
    setJoueurs(liste)
    return liste
  }

  // Les tests physiques ne sont plus scopés à un programme (colonne
  // tests_physiques.programme_id supprimée) — chargés pour tout le roster de
  // cet éducateur, réutilisés à la fois par le classement (dans un programme)
  // et par l'onglet autonome "Tests physiques".
  const loadTests = async () => {
    const { data } = await supabase.from('tests_physiques').select('*, joueur:profiles_public!fk_tests_physiques_joueur(id, nom, prenom)').eq('educateur_id', educateurId).order('date_test', { ascending: false })
    const filtres = equipeActiveId
      ? (data || []).filter(tt => tt.club_categorie_id === equipeActiveId || (tt.club_categorie_id == null && equipeUnique))
      : (data || [])
    setTests(filtres)
  }

  // Chiffre clé « Tests physiques » de l'accueil : même lecture que la vue Tests, faite plus tôt.
  useEffect(() => { loadTests() }, [equipeActiveId])

  const ouvrirProgramme = async (p) => {
    setSelectedProgramme(p); setVue('detail')
    await Promise.all([loadSeances(p.id), loadJoueurs()])
  }

  // Cartes « En cours » : séances et cochages de tous les programmes actifs en 2 requêtes
  // groupées, plus la liste des joueurs de l'équipe. Rien n'est lu hors de la liste des programmes.
  useEffect(() => {
    if (vue !== 'programmes') return
    const actifs = programmes.filter(p => p.statut === 'actif')
    if (actifs.length === 0) return
    let annule = false
    ;(async () => {
      setSuiviEnCours(true)
      try {
        const listeJoueurs = await loadJoueurs()
        const { data: seancesData, error: errSeances } = await fetchToutesLignesIn(actifs.map(p => p.id),
          ids => supabase.from('seances_prep').select('id, programme_id, semaine, jour, type_seance').in('programme_id', ids).order('id'))
        const idsSeances = (seancesData || []).filter(x => x.type_seance !== 'repos').map(x => x.id)
        const { data: soumData, error: errSoum } = await fetchToutesLignesIn(idsSeances,
          ids => supabase.from('soumissions_prep').select('id, seance_id, joueur_id').in('seance_id', ids).order('id'))
        if (annule) return
        if (errSeances || errSoum) { setSuivis({}); return }
        const jour = new Date()
        const aujourdhui = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, '0')}-${String(jour.getDate()).padStart(2, '0')}`
        const resultat = {}
        for (const p of actifs) {
          const seancesP = (seancesData || []).filter(x => x.programme_id === p.id)
          resultat[p.id] = calculerSuivi({ dateDebut: p.date_debut, seances: seancesP, soumissions: soumData || [], joueurIds: (listeJoueurs || []).map(j => j.id), aujourdhui })
        }
        setSuivis(resultat)
      } finally {
        if (!annule) setSuiviEnCours(false)
      }
    })()
    return () => { annule = true }
  }, [vue, programmes, equipeActiveId]) // eslint-disable-line react-hooks/exhaustive-deps

  // « Voir le suivi » depuis une carte : charge ce qu'il faut pour le tableau, sans passer par la grille.
  const ouvrirSuiviDe = async (p) => {
    setSelectedProgramme(p); setVue('suivi')
    await Promise.all([loadSeances(p.id), loadJoueurs(), loadSoumissions(p.id)])
  }

  // Vue autonome, pas liée à un programme (contrairement aux vues detail/
  // suivi/stats/classement, qui nécessitent selectedProgramme).
  const ouvrirTests = async () => {
    setVue('tests')
    await Promise.all([loadJoueurs(), loadTests()])
  }

  const objectifsTests = {
    cmj_cm: { label: 'CMJ — Saut vertical', unit: 'cm', cible: 38, gt: true, placeholder: '38' },
    sprint_10m_s: { label: 'Sprint 10m', unit: 's', cible: 1.80, gt: false, placeholder: '1.80' },
    sprint_30m_s: { label: 'Sprint 30m', unit: 's', cible: 4.30, gt: false, placeholder: '4.30' },
    test_30_15_kmh: { label: '30-15 IFT (VIFT)', unit: ' km/h', cible: 18, gt: true, placeholder: '18.5' },
  }

  const objectifAtteint = (cle, valeur) => {
    if (valeur === '' || valeur == null) return null
    const o = objectifsTests[cle]
    const v = parseFloat(valeur)
    return o.gt ? v >= o.cible : v <= o.cible
  }

  const enregistrerTest = async () => {
    if (!testForm.joueur_id || !testForm.date_test) return
    const payload = {
      joueur_id: testForm.joueur_id,
      educateur_id: educateurId,
      club_id: clubId || null,
      club_categorie_id: equipeActiveId || null,
      date_test: testForm.date_test,
      cmj_cm: testForm.cmj_cm !== '' ? parseFloat(testForm.cmj_cm) : null,
      sprint_10m_s: testForm.sprint_10m_s !== '' ? parseFloat(testForm.sprint_10m_s) : null,
      sprint_30m_s: testForm.sprint_30m_s !== '' ? parseFloat(testForm.sprint_30m_s) : null,
      test_30_15_kmh: testForm.test_30_15_kmh !== '' ? parseFloat(testForm.test_30_15_kmh) : null,
      notes: testForm.notes.trim() || null,
    }
    // Optimistic : le formulaire se réinitialise tout de suite (l'éducateur
    // peut enchaîner la saisie du joueur suivant) sans attendre la réponse
    // Supabase, qui continue en arrière-plan. Erreur → saisie restaurée.
    const snapshot = { ...testForm }
    setSavingTest(true)
    setTestForm({ joueur_id: '', date_test: new Date().toISOString().split('T')[0], cmj_cm: '', sprint_10m_s: '', sprint_30m_s: '', test_30_15_kmh: '', notes: '' })
    const { error } = await supabase.from('tests_physiques').insert(payload)
    setSavingTest(false)
    if (error) { alert('Erreur : ' + error.message); setTestForm(snapshot); return }
    await loadTests()
  }

  const ouvrirEditionTest = (test) => {
    setTestEnEdition(test)
    setFormEditTest({
      cmj_cm: test.cmj_cm ?? '', sprint_10m_s: test.sprint_10m_s ?? '',
      sprint_30m_s: test.sprint_30m_s ?? '', test_30_15_kmh: test.test_30_15_kmh ?? '',
      notes: test.notes || '',
    })
  }

  const sauvegarderTestEdit = async () => {
    const payload = {
      cmj_cm: formEditTest.cmj_cm !== '' ? parseFloat(formEditTest.cmj_cm) : null,
      sprint_10m_s: formEditTest.sprint_10m_s !== '' ? parseFloat(formEditTest.sprint_10m_s) : null,
      sprint_30m_s: formEditTest.sprint_30m_s !== '' ? parseFloat(formEditTest.sprint_30m_s) : null,
      test_30_15_kmh: formEditTest.test_30_15_kmh !== '' ? parseFloat(formEditTest.test_30_15_kmh) : null,
      notes: formEditTest.notes.trim() || null,
    }
    const id = testEnEdition.id
    // Optimiste : la ligne du tableau se met à jour et la modale se ferme tout
    // de suite, la requête continue en arrière-plan (même schéma qu'enregistrerTest).
    setTests(prev => prev.map(t => (t.id === id ? { ...t, ...payload } : t)))
    setTestEnEdition(null)
    setSavingEditTest(true)
    const { error } = await supabase.from('tests_physiques').update(payload).eq('id', id)
    setSavingEditTest(false)
    if (error) { alert('Erreur : ' + error.message); await loadTests() }
  }

  const supprimerTest = async (test) => {
    if (!confirm('Supprimer ce test ?')) return
    setTests(prev => prev.filter(t => t.id !== test.id))
    const { error } = await supabase.from('tests_physiques').delete().eq('id', test.id)
    if (error) { alert('Erreur : ' + error.message); await loadTests() }
  }

  const ouvrirSuivi = async () => {
    setVue('suivi')
    await loadSoumissions(selectedProgramme.id)
  }

  const ouvrirClassement = async () => {
    setVue('classement')
    await Promise.all([loadSoumissions(selectedProgramme.id), loadTests(), loadJoueurs()])
  }

  const ouvrirStats = async () => {
    setVue('stats')
    await loadSoumissions(selectedProgramme.id)
  }

  const supprimerSeance = async (seanceId) => {
    if (!confirm('Supprimer cette séance ?')) return
    await supabase.from('seances_prep').delete().eq('id', seanceId)
    await loadSeances(selectedProgramme.id)
  }

  const supprimerProgramme = async (progId) => {
    if (!confirm('Supprimer ce programme et toutes ses séances ?')) return
    await supabase.from('seances_prep').delete().eq('programme_id', progId)
    await supabase.from('programmes_prep').delete().eq('id', progId)
    await loadProgrammes()
  }

  const handleScanProgramme = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setScanLoading(true)

    const reader = new FileReader()
    reader.onload = async (ev) => {
      const base64 = ev.target.result.split(',')[1]

      const { data, error } = await supabase.functions.invoke('scan-programme', {
        body: { imageBase64: base64, mimeType: file.type },
      })

      setScanLoading(false)
      if (error || data?.error) {
        alert('Erreur lors du scan : ' + (error?.message || data?.error))
        return
      }
      setScanResultat(data.programme)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  // Jours 1-indexés (lundi=1 … dimanche=7), pour matcher la grille (jour = ji + 1
  // dans la vue Détail) — pas d'index 0, sinon les séances du lundi n'apparaîtraient
  // jamais et les autres jours seraient décalés d'une case.
  const JOUR_INDEX = { lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, dimanche: 7 }

  const confirmerScanProgramme = async () => {
    if (!scanResultat) return
    // Le scan ne donne que des semaines relatives (S1, S2...), pas de vraies dates :
    // on démarre le programme aujourd'hui pour nb_semaines.
    const dateDebut = new Date()
    const dateFin = new Date(dateDebut.getTime() + (scanResultat.nb_semaines || 1) * 7 * 24 * 60 * 60 * 1000)
    const { data: prog, error } = await supabase.from('programmes_prep').insert({
      educateur_id: educateurId,
      club_categorie_id: equipeActiveId || null,
      titre: scanResultat.titre,
      saison: getSaison(),
      nb_semaines: scanResultat.nb_semaines,
      date_debut: dateDebut.toISOString().split('T')[0],
      date_fin: dateFin.toISOString().split('T')[0],
      statut: 'actif',
    }).select().single()

    if (error) { alert('Erreur création programme : ' + error.message); return }

    const seances = []
    for (const sem of scanResultat.semaines) {
      for (const j of sem.jours) {
        if (!j.repos && j.exercice) {
          seances.push({
            programme_id: prog.id,
            semaine: sem.numero,
            jour: JOUR_INDEX[j.jour] ?? 1,
            type_seance: j.type || 'course',
            titre: j.exercice,
            description: j.exercice,
          })
        }
      }
    }

    if (seances.length > 0) {
      const { error: errSeances } = await supabase.from('seances_prep').insert(seances)
      if (errSeances) { alert('Programme créé, mais erreur sur les séances : ' + errSeances.message) }
    }

    setScanResultat(null)
    setProgrammes(prev => [prog, ...prev])
    alert('Programme créé avec succès !')
  }

  const getClassement = () => {
    const nbTotal = seances.filter(s => s.type_seance !== 'repos').length
    return joueurs.map(j => {
      const sj = soumissions.filter(s => s.joueur_id === j.id)
      const validees = sj.filter(s => s.statut === 'valide').length
      const taux = nbTotal > 0 ? Math.round((validees / nbTotal) * 100) : 0
      const points = sj.reduce((acc, s) => acc + (s.bonus ? 2 : 1), 0)
      const nbBonus = sj.filter(s => s.bonus).length
      const t = tests.find(t => t.joueur_id === j.id)
      return { ...j, validees, total: nbTotal, taux, points, nbBonus, cmj: t?.cmj_cm, s10: t?.sprint_10m_s, s30: t?.sprint_30m_s, ift: t?.test_30_15_kmh }
    }).sort((a, b) => b.points - a.points)
  }

  const joueurAFait = (joueurId, seanceId) =>
    soumissions.some(s => s.joueur_id === joueurId && s.seance_id === seanceId)

  const getSoumission = (joueurId, seanceId) =>
    soumissions.find(s => s.joueur_id === joueurId && s.seance_id === seanceId)

  if (loading) return <div style={{ color: st.muted, textAlign: 'center', padding: 40 }}>{t('btn_chargement', lang)}</div>

  if (error === 'tables_missing') return (
    <div style={{ background: st.card, border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.yellow}`, borderRadius: 6, padding: 20, margin: 16 }}>
      <div style={{ color: st.text, fontWeight: 700, marginBottom: 8 }}>{t('phys_migration_requise', lang)}</div>
      <div style={{ color: st.muted, fontSize: 14 }}>{t('phys_lance_migration', lang)}</div>
    </div>
  )

  // Fenêtres communes à l'accueil et à la liste des programmes (création, résultat du scan, analyse en cours).
  const modalesProgrammes = (
    <>
      {showCreerProgramme && (
        <ModalCreerProgramme educateurId={educateurId} equipeActiveId={equipeActiveId} equipeActiveNom={equipeActiveNom} modele={modeleChoisi} lang={lang}
          onClose={() => { setShowCreerProgramme(false); setModeleChoisi(null) }}
          onSave={(p) => { setProgrammes(prev => [p, ...prev]); setShowCreerProgramme(false); setModeleChoisi(null); ouvrirProgramme(p) }} />
      )}

      {scanResultat && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: st.card, borderRadius: 6, padding: 32,
            width: 600, maxWidth: '95vw', maxHeight: '80vh', overflowY: 'auto', border: `1px solid ${st.border}`,
          }}>
            <h2 style={{ color: st.text, marginBottom: 8, fontFamily: st.police.titre, fontWeight: 700, fontSize: 24, textTransform: 'uppercase' }}>
              Programme détecté : {scanResultat.titre}
            </h2>
            <p style={{ color: st.muted, marginBottom: 24 }}>
              {scanResultat.nb_semaines} semaine(s) • Vérifiez avant de confirmer
            </p>

            {scanResultat.semaines.map(sem => (
              <div key={sem.numero} style={{ marginBottom: 20 }}>
                <Etiquette as="div" style={{ marginBottom: 10 }}>
                  Semaine {sem.numero}
                </Etiquette>
                {sem.jours.map(j => (
                  <div key={j.jour} style={{
                    display: 'flex', gap: 12, padding: '8px 12px',
                    background: j.repos ? st.bg : st.card2,
                    borderRadius: 6, marginBottom: 4,
                  }}>
                    <span style={{ color: st.muted, width: 80, textTransform: 'capitalize' }}>
                      {j.jour}
                    </span>
                    <span style={{ color: j.repos ? st.muted : st.text }}>
                      {j.repos ? '— Repos' : j.exercice}
                    </span>
                  </div>
                ))}
              </div>
            ))}

            <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
              <button
                onClick={confirmerScanProgramme}
                style={{
                  flex: 1, padding: 14, background: st.brand, border: '1px solid transparent',
                  borderRadius: 6, color: st.surBrand, fontWeight: 700, cursor: 'pointer',
                }}>
                Confirmer et remplir la grille
              </button>
              <button
                onClick={() => setScanResultat(null)}
                style={{
                  padding: '14px 24px', background: st.card2, border: `1px solid ${st.border}`,
                  borderRadius: 6, color: st.text, cursor: 'pointer',
                }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {scanLoading && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999,
        }}>
          <div style={{ color: '#fff', fontSize: 18, fontWeight: 700 }} role="status">
            Analyse du programme en cours...
          </div>
        </div>
      )}
    </>
  )

  // ACCUEIL : 3 blocs (Programmes, Tests, Charge de travail)
  if (vue === 'accueil') return (
    <>
      <AccueilPrepPhysique programmes={programmes} tests={tests} charge={charge} chargeAcces={chargeAcces} readOnly={readOnly}
        scanLoading={scanLoading} isMobile={isMobile} lang={lang}
        onProgrammes={() => { setFiltreProgrammes('en_cours'); setVue('programmes') }}
        onCreer={() => { setModeleChoisi(null); setShowCreerProgramme(true) }}
        onScanner={handleScanProgramme}
        onTests={ouvrirTests}
        onCharge={() => setVue('charge')} />
      {modalesProgrammes}
    </>
  )

  // VUE PROGRAMMES
  if (vue === 'programmes') return (
    <>
      <ListeProgrammesPhysiques programmes={programmes} suivis={suivis} suiviEnCours={suiviEnCours} equipeNom={equipeActiveNom}
        filtre={filtreProgrammes} onFiltre={setFiltreProgrammes} readOnly={readOnly} isMobile={isMobile} lang={lang} scanLoading={scanLoading}
        onRetour={() => setVue('accueil')} onCreer={() => { setModeleChoisi(null); setShowCreerProgramme(true) }} onScanner={handleScanProgramme}
        onChoisirModele={(m) => { setModeleChoisi(m); setShowCreerProgramme(true) }}
        onOuvrir={ouvrirProgramme} onVoirSuivi={ouvrirSuiviDe} onSupprimer={supprimerProgramme} />
      {modalesProgrammes}
    </>
  )

  // VUE TESTS PHYSIQUES — autonome, pas liée à un programme
  if (vue === 'charge') return (
    <ChargeTravailEquipe equipeId={equipeActiveId} equipeNom={equipeActiveNom} educateurId={educateurId} donnees={charge} ressenti={ressenti ? { ...ressenti, demandeIdOuverte } : null} mode={chargeMode} onMode={setChargeMode} equipeUnique={equipeUnique} isMobile={isMobile} lang={lang} onRetour={() => setVue('accueil')} />
  )

  if (vue === 'tests') return (
    <div style={{ padding: 16 }}>
      <TitreEcran titre={t('prepa_tests_titre', lang)} actions={(
        <button onClick={() => setVue('accueil')} className={CLASSE_BOUTON_SECONDAIRE} style={{ minHeight: 44, padding: '0 16px', background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone icone={ArrowLeft} />Retour</button>
      )} />

      {!readOnly && (
        <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 20, marginBottom: 24 }}>
          <h3 style={{ color: st.text, margin: '0 0 16px', fontSize: 15 }}>Nouveau test</h3>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Joueur</label>
              <select value={testForm.joueur_id} onChange={e => setTestForm(f => ({ ...f, joueur_id: e.target.value }))}
                className={CLASSE_CHAMP} style={{ width: '100%', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 16, boxSizing: 'border-box' }}>
                <option value="">— Choisir —</option>
                {joueurs.map(j => <option key={j.id} value={j.id}>{j.prenom} {j.nom}</option>)}
              </select>
            </div>
            <div>
              <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Date du test</label>
              <input type="date" value={testForm.date_test} onChange={e => setTestForm(f => ({ ...f, date_test: e.target.value }))}
                className={CLASSE_CHAMP} style={{ width: '100%', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 16, boxSizing: 'border-box' }} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 12, marginBottom: 12 }}>
            {Object.entries(objectifsTests).map(([cle, o]) => {
              const atteint = objectifAtteint(cle, testForm[cle])
              return (
                <div key={cle}>
                  <label style={{ color: st.muted, fontSize: 11, display: 'block', marginBottom: 6 }}>{o.label} ({o.unit})</label>
                  <input type="number" step="0.01" value={testForm[cle]} onChange={e => setTestForm(f => ({ ...f, [cle]: e.target.value }))}
                    placeholder={`Objectif : ${o.gt ? '≥' : '≤'} ${o.placeholder}`}
                    className={CLASSE_CHAMP} style={{ width: '100%', background: st.card2, border: `1px solid ${atteint === true ? st.green : atteint === false ? st.red : st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 16, boxSizing: 'border-box' }} />
                  {atteint != null && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: st.text}}>{atteint ? 'Objectif atteint' : 'Objectif non atteint'}</span>
                  )}
                </div>
              )
            })}
          </div>
          <label style={{ color: st.muted, fontSize: 12, display: 'block', marginBottom: 6 }}>Notes / ressenti</label>
          <textarea value={testForm.notes} onChange={e => setTestForm(f => ({ ...f, notes: e.target.value }))} rows={2}
            className={CLASSE_CHAMP} style={{ width: '100%', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, padding: '10px 14px', color: st.text, fontSize: 14, resize: 'vertical', boxSizing: 'border-box', marginBottom: 16 }} />
          <button onClick={enregistrerTest} disabled={savingTest || !testForm.joueur_id || !testForm.date_test}
            style={{ padding: '10px 24px', background: st.brand, border: '1px solid transparent', borderRadius: 6, color: st.surBrand, fontWeight: 700, cursor: 'pointer', opacity: (savingTest || !testForm.joueur_id || !testForm.date_test) ? 0.5 : 1 }}>
            {savingTest ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      )}

      <h3 style={{ color: st.text, margin: '0 0 12px', fontSize: 15 }}>Historique de l'équipe</h3>
      {tests.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 30, color: st.muted, background: st.card, border: `1px solid ${st.border}`, borderRadius: 6 }}>Aucun test enregistré pour le moment.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${st.border}` }}>
                {['Date', 'Joueur', 'CMJ', 'Sprint 10m', 'Sprint 30m', '30-15 IFT', 'Notes'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 10px', color: st.muted, fontSize: 11, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
                {!readOnly && <th style={{ padding: '8px 10px' }} />}
              </tr>
            </thead>
            <tbody>
              {tests.map(test => (
                <tr key={test.id} style={{ borderBottom: `1px solid ${st.border}` }}>
                  <td style={{ padding: '8px 10px', color: st.text, whiteSpace: 'nowrap' }}>{new Date(test.date_test).toLocaleDateString('fr-FR')}</td>
                  <td style={{ padding: '8px 10px', color: st.text, whiteSpace: 'nowrap' }}>{test.joueur ? `${test.joueur.prenom} ${test.joueur.nom}` : '—'}</td>
                  {['cmj_cm', 'sprint_10m_s', 'sprint_30m_s', 'test_30_15_kmh'].map(cle => {
                    const valeur = test[cle]
                    const atteint = objectifAtteint(cle, valeur)
                    return (
                      <td key={cle} style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                        {valeur != null ? (
                          <span style={{ color: st.text, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4, fontVariantNumeric: 'tabular-nums', boxShadow: `inset 0 -2px 0 ${atteint ? st.green : st.red}` }}>
                            <Icone icone={atteint ? Check : X} taille={14} libelle={atteint ? 'Objectif atteint' : 'Objectif non atteint'} /> {valeur}{objectifsTests[cle].unit}
                          </span>
                        ) : <span style={{ color: st.muted }}>—</span>}
                      </td>
                    )
                  })}
                  <td style={{ padding: '8px 10px', color: st.muted, fontStyle: 'italic', maxWidth: 200 }}>{test.notes || ''}</td>
                  {!readOnly && (
                    <td style={{ padding: '8px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button onClick={() => ouvrirEditionTest(test)}
                        style={{ background: 'transparent', border: `1px solid ${st.border}`, color: st.muted, borderRadius: 6, padding: '4px 10px', fontSize: 11, cursor: 'pointer', marginRight: 6 }}>

                      </button>
                      <button onClick={() => supprimerTest(test)}
                        style={{ background: 'transparent', border: `1px solid ${st.red}`, color: st.text, borderRadius: 6, padding: '4px 10px', fontSize: 11, cursor: 'pointer' }}>

                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {testEnEdition && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setTestEnEdition(null)}>
          <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 24, width: 480, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}
            onClick={e => e.stopPropagation()}>
            <p style={{ fontWeight: 700, fontSize: 15, margin: 0, color: st.text }}>
              Modifier le test — {testEnEdition.joueur ? `${testEnEdition.joueur.prenom} ${testEnEdition.joueur.nom}` : ''}
            </p>
            <p style={{ margin: 0, fontSize: 12, color: st.muted }}>{new Date(testEnEdition.date_test).toLocaleDateString('fr-FR')}</p>

            {Object.entries(objectifsTests).map(([cle, o]) => {
              const atteint = objectifAtteint(cle, formEditTest[cle])
              return (
                <div key={cle}>
                  <label style={{ fontSize: 12, color: st.muted, display: 'block', marginBottom: 6 }}>{o.label} ({o.unit.trim()})</label>
                  <input type="number" step="0.01" value={formEditTest[cle]} onChange={e => setFormEditTest(p => ({ ...p, [cle]: e.target.value }))}
                    className={CLASSE_CHAMP} style={{ width: '100%', background: st.bg, border: `1px solid ${atteint === true ? st.green : atteint === false ? st.red : st.border}`, borderRadius: 6, padding: '8px 12px', color: st.text, fontSize: 13, outline: 'none', boxSizing: 'border-box' }} />
                </div>
              )
            })}

            <div>
              <label style={{ fontSize: 12, color: st.muted, display: 'block', marginBottom: 6 }}>Notes</label>
              <textarea value={formEditTest.notes} onChange={e => setFormEditTest(p => ({ ...p, notes: e.target.value }))}
                style={{ width: '100%', background: st.bg, border: `1px solid ${st.border}`, borderRadius: 6, padding: '8px 12px', color: st.text, fontSize: 13, outline: 'none', minHeight: 60, resize: 'vertical', boxSizing: 'border-box' }} />
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
              <button onClick={() => setTestEnEdition(null)}
                style={{ background: 'transparent', border: `1px solid ${st.border}`, color: st.muted, borderRadius: 6, padding: '9px 18px', fontSize: 13, cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={sauvegarderTestEdit} disabled={savingEditTest}
                style={{ background: st.brand, color: st.surBrand, border: '1px solid transparent', borderRadius: 6, minHeight: 44, padding: '0 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: savingEditTest ? 0.6 : 1 }}>
                Sauvegarder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  // VUE DETAIL (grille semaines/jours)
  if (vue === 'detail') {
    const nbSemaines = selectedProgramme.nb_semaines || 2
    return (
      <div style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', gap: 12, marginBottom: 24 }}>
          <button onClick={() => setVue('programmes')} className={CLASSE_BOUTON_SECONDAIRE} style={{ background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, minHeight: 44, padding: '0 16px', color: st.text, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone icone={ArrowLeft} />{t('phys_retour', lang)}</button>
          <h2 style={{ color: st.text, margin: 0, fontFamily: st.police.titre, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', fontSize: isMobile ? 22 : 28, flex: isMobile ? 'none' : 1 }}>{selectedProgramme.titre}</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={ouvrirSuivi} style={{ padding: '8px 16px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>{t('phys_suivi', lang)}</button>
            <button onClick={ouvrirStats} style={{ padding: '8px 16px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>{t('nav_stats', lang)}</button>
            <button onClick={ouvrirClassement} style={{ padding: '8px 16px', background: st.card2, border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer' }}>{t('phys_classement', lang)}</button>
            {!readOnly && selectedProgramme.statut === 'actif' && (
              <button onClick={() => setShowClotureProgramme(true)} className={CLASSE_BOUTON_SECONDAIRE} style={{ minHeight: 44, padding: '0 16px', background: 'transparent', border: `1px solid ${st.yellow}`, borderRadius: 6, color: st.text, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone icone={Lock} />Clôturer</button>
            )}
          </div>
        </div>
        {selectedProgramme.statut !== 'actif' && (
          <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 20, marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <p style={{ color: st.text, fontWeight: 700, margin: 0 }}>Bilan de clôture</p>
              {selectedProgramme.cloture_le && <span style={{ color: st.muted, fontSize: 12 }}>{new Date(selectedProgramme.cloture_le).toLocaleDateString('fr-FR')}</span>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)', gap: 16, marginBottom: selectedProgramme.ressenti_general ? 16 : 0 }}>
              <div>
                <div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>Joueurs blessés</div>
                <div style={{ color: st.text, fontSize: 18, fontWeight: 700 }}>{selectedProgramme.nb_blesses ?? '—'}</div>
              </div>
              {[
                ['Capacité match 90 min', selectedProgramme.note_capacite_match],
                ['Repères tactiques', selectedProgramme.note_reperes_tactiques],
                ['Qualité technique', selectedProgramme.note_qualite_technique],
              ].map(([label, note]) => (
                <div key={label}>
                  <div style={{ color: st.muted, fontSize: 11, marginBottom: 4 }}>{label}</div>
                  <div style={{ color: st.text, fontFamily: st.police.titre, fontWeight: 600, fontSize: 18 }}>{note ? `${note} / 5` : '—'}</div>
                </div>
              ))}
            </div>
            {selectedProgramme.ressenti_general && (
              <p style={{ color: st.muted, fontSize: 13, lineHeight: 1.5, margin: 0, whiteSpace: 'pre-wrap' }}>{selectedProgramme.ressenti_general}</p>
            )}
          </div>
        )}
        {Array.from({ length: nbSemaines }, (_, i) => i + 1).map(sem => (
          <div key={sem} style={{ marginBottom: 24 }}>
            <Etiquette as="h3" style={{ marginBottom: 12 }}>Semaine {sem}</Etiquette>
            <div style={{ overflowX: isMobile ? 'auto' : 'visible', WebkitOverflowScrolling: 'touch' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(110px, 1fr))', gap: 8, minWidth: isMobile ? 770 : 'auto' }}>
                {JOURS.map((jourLabel, ji) => {
                  const jour = ji + 1
                  const seance = seances.find(s => s.semaine === sem && s.jour === jour)
                  const isRepos = seance?.type_seance === 'repos'
                  return (
                    <div key={jour}>
                      <div style={{ color: st.muted, fontSize: isMobile ? 11 : 13, textAlign: 'center', marginBottom: 4, fontWeight: 600 }}>{jourLabel}</div>
                      <div onClick={() => !readOnly && setModalSeance({ semaine: sem, jour, seance })}
                        style={{ background: seance ? st.card2 : st.card, border: `1px solid ${seance ? (isRepos ? st.border : st.green) : st.border}`, borderRadius: 6, padding: 10, minHeight: 80, cursor: readOnly ? 'default' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: isRepos ? 0.5 : 1 }}
                        onMouseEnter={e => { if (!readOnly) e.currentTarget.style.borderColor = st.green }}
                        onMouseLeave={e => e.currentTarget.style.borderColor = seance ? (isRepos ? st.border : st.green) : st.border}>
                        {seance ? (
                          <>
                            <div style={{ color: st.text, fontSize: 10, textAlign: 'center', lineHeight: 1.3 }}>{seance.titre}</div>
                            {seance.duree_cible && <div style={{ color: st.muted, fontSize: 10 }}>{seance.duree_cible}min</div>}
                          </>
                        ) : !readOnly && <div style={{ color: st.border, fontSize: 20 }}>+</div>}
                      </div>
                      {seance && !readOnly && <button onClick={e => { e.stopPropagation(); supprimerSeance(seance.id) }} style={{ width: '100%', marginTop: 3, background: 'transparent', border: 'none', color: st.muted, fontSize: 10, cursor: 'pointer' }}>suppr.</button>}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ))}
        {modalSeance && <ModalSeance {...modalSeance} programmeId={selectedProgramme.id} onClose={() => setModalSeance(null)} onSave={async () => { await loadSeances(selectedProgramme.id); setModalSeance(null) }} />}
        {showClotureProgramme && (
          <ModalClotureProgramme programme={selectedProgramme} onClose={() => setShowClotureProgramme(false)}
            onSave={(updated) => {
              setSelectedProgramme(updated)
              setProgrammes(prev => prev.map(p => p.id === updated.id ? updated : p))
              setShowClotureProgramme(false)
            }} />
        )}
      </div>
    )
  }

  // VUE SUIVI — tableau fait/pas fait (aucune validation requise : une soumission = fait)
  if (vue === 'suivi') {
    const seancesActives = seances.filter(s => s.type_seance !== 'repos')
    return (
      <div style={{ padding: 16 }}>
        <NavBarVues vue={vue} programmeTitre={selectedProgramme?.titre} onBack={() => setVue('detail')} onSuivi={ouvrirSuivi} onStats={ouvrirStats} onClassement={ouvrirClassement} />
        {joueurs.length === 0 || seancesActives.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: st.muted }}>
            <div style={{ color: st.text, marginBottom: 8 }}>{joueurs.length === 0 ? t('phys_aucun_joueur_affilie', lang) : t('phys_aucune_seance_prog', lang)}</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ color: st.muted, textAlign: 'left', padding: 8 }}>Joueur</th>
                  {seancesActives.map(s => (
                    <th key={s.id} style={{ color: st.muted, textAlign: 'center', padding: 8, fontSize: 11, whiteSpace: 'nowrap' }}>
                      S{s.semaine} {['L', 'M', 'Me', 'J', 'V', 'S', 'D'][s.jour - 1]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {joueurs.map(j => (
                  <tr key={j.id} style={{ borderTop: `1px solid ${st.border}` }}>
                    <td style={{ padding: '10px 8px', color: st.text, fontWeight: 600, whiteSpace: 'nowrap' }}>{j.prenom} {j.nom}</td>
                    {seancesActives.map(s => {
                      const fait = joueurAFait(j.id, s.id)
                      const sub = fait ? getSoumission(j.id, s.id) : null
                      return (
                        <td key={s.id} style={{ textAlign: 'center', padding: 8 }}>
                          {fait ? (
                            <button onClick={() => setModalSoumission({ soumission: sub, joueurNom: `${j.prenom} ${j.nom}` })}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, margin: '0 auto' }}>
                              <span style={{ color: st.text, display: 'inline-flex' }}><Icone icone={Check} libelle="Séance faite" /></span>
                              {sub?.proof_url && <span aria-label="Preuve jointe" role="img" style={{ width: 6, height: 6, borderRadius: 1, background: st.green }} />}
                            </button>
                          ) : <span style={{ color: st.border, fontSize: 16 }}>—</span>}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {modalSoumission && <ModalSoumission {...modalSoumission} onClose={() => setModalSoumission(null)} />}
      </div>
    )
  }

  // VUE STATS
  if (vue === 'stats') {
    return (
      <div style={{ padding: 16 }}>
        <NavBarVues vue={vue} programmeTitre={selectedProgramme?.titre} onBack={() => setVue('detail')} onSuivi={ouvrirSuivi} onStats={ouvrirStats} onClassement={ouvrirClassement} />
        {joueurs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: st.muted }}>{t('phys_aucun_joueur_affilie', lang)}</div>
        ) : (
          joueurs.map(j => {
            const soumJ = soumissions.filter(s => s.joueur_id === j.id)
            const distTotal = soumJ.reduce((acc, s) => acc + (s.distance_reelle || 0), 0)
            const dureeTotal = soumJ.reduce((acc, s) => acc + (s.duree_reelle || 0), 0)
            const allureMoy = distTotal > 0 ? (dureeTotal / distTotal).toFixed(1) : '—'
            const ouvert = joueurOuvert === j.id
            return (
              <div key={j.id} style={{ background: st.card2, borderRadius: 6, marginBottom: 8, overflow: 'hidden' }}>
                <button onClick={() => setJoueurOuvert(ouvert ? null : j.id)}
                  style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: 16, background: 'none', border: 'none', cursor: 'pointer', flexWrap: 'wrap' }}>
                  <span style={{ color: st.text, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{ouvert ? '▼' : '▶'}</span> {j.prenom} {j.nom}
                  </span>
                  <span style={{ color: st.muted, fontSize: 13 }}>{soumJ.length} séances</span>
                </button>
                {ouvert && (
                  <div>
                    <div style={{ display: 'flex', gap: 20, color: st.muted, fontSize: 13, flexWrap: 'wrap', padding: '0 16px 12px' }}>
                      <span>{distTotal.toFixed(1)} km</span>
                      <span>{dureeTotal} min</span>
                      <span>{allureMoy} min/km</span>
                    </div>
                    {soumJ.length === 0 ? (
                      <div style={{ padding: '8px 16px 16px', color: st.border, fontSize: 13 }}>{t('phys_aucune_seance_soumise', lang)}</div>
                    ) : soumJ.map(s => {
                      const seance = seances.find(se => se.id === s.seance_id)
                      return (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 16px', borderTop: `1px solid ${st.border}`, flexWrap: 'wrap', gap: 8 }}>
                          <span style={{ color: st.muted, fontSize: 13 }}>{seance?.titre || 'Séance'}</span>
                          <div style={{ display: 'flex', gap: 16, alignItems: 'center', fontSize: 13 }}>
                            <span style={{ color: st.muted }}>{s.distance_reelle ? `${s.distance_reelle} km` : '—'}</span>
                            <span style={{ color: st.muted }}>{s.duree_reelle ? `${s.duree_reelle} min` : '—'}</span>
                            <a href={s.proof_url || '#'} target={s.proof_url ? '_blank' : '_self'} rel="noreferrer"
                              onClick={!s.proof_url ? e => e.preventDefault() : undefined}
                              style={{ padding: '3px 10px', background: st.bg, border: `1px solid ${s.proof_url ? st.green : st.border}`, borderRadius: 6, color: st.text, fontSize: 12, textDecoration: 'none', cursor: s.proof_url ? 'pointer' : 'default' }}>
                              {s.proof_url ? 'Voir' : 'Aucun'}
                            </a>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    )
  }

  // VUE CLASSEMENT
  if (vue === 'classement') {
    const classement = getClassement()
    return (
      <div style={{ padding: 16 }}>
        <NavBarVues vue={vue} programmeTitre={selectedProgramme?.titre} onBack={() => setVue('detail')} onSuivi={ouvrirSuivi} onStats={ouvrirStats} onClassement={ouvrirClassement} />
        <div style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, overflow: 'hidden', overflowX: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 90px 65px 65px 65px 65px 70px', padding: '12px 16px', background: st.card2, color: st.muted, fontSize: 11, fontWeight: 700, gap: 8 }}>
            <div>#</div><div>JOUEUR</div><div style={{ textAlign: 'center' }}>POINTS</div><div style={{ textAlign: 'center' }}>RÉGULARITÉ</div>
            <div style={{ textAlign: 'center' }}>BONUS</div>
            <div style={{ textAlign: 'center' }}>CMJ</div><div style={{ textAlign: 'center' }}>10m</div>
            <div style={{ textAlign: 'center' }}>30m</div><div style={{ textAlign: 'center' }}>30-15</div>
          </div>
          {classement.map((j, idx) => (
            <div key={j.id} style={{ display: 'grid', gridTemplateColumns: '40px 1fr 70px 90px 65px 65px 65px 65px 70px', padding: '12px 16px', borderTop: `1px solid ${st.border}`, gap: 8, alignItems: 'center', background: idx === 0 ? st.card2 : 'transparent' }}>
              <div style={{ color: st.text, fontFamily: st.police.titre, fontWeight: 700, fontSize: 18 }}>{idx + 1}</div>
              <div style={{ color: st.text, fontWeight: idx < 3 ? 700 : 400 }}>{j.full_name || `${j.prenom || ''} ${j.nom || ''}`}</div>
              <div style={{ textAlign: 'center', color: st.text, fontFamily: st.police.titre, fontWeight: 700, fontSize: 18 }}>{j.points} pts</div>
              <div style={{ textAlign: 'center' }}>
                <span style={{ color: st.text, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 1, background: j.taux >= 80 ? st.green : j.taux >= 50 ? st.yellow : st.red }} />{j.taux}%</span>
                <div style={{ color: st.muted, fontSize: 10 }}>{j.validees}/{j.total}</div>
              </div>
              <div style={{ textAlign: 'center', color: st.text}}>{j.nbBonus > 0 ? `x${j.nbBonus}` : '—'}</div>
              <div style={{ textAlign: 'center', color: j.cmj ? st.text : st.border }}>{j.cmj ? `${j.cmj}cm` : '—'}</div>
              <div style={{ textAlign: 'center', color: j.s10 ? st.text : st.border }}>{j.s10 ? `${j.s10}s` : '—'}</div>
              <div style={{ textAlign: 'center', color: j.s30 ? st.text : st.border }}>{j.s30 ? `${j.s30}s` : '—'}</div>
              <div style={{ textAlign: 'center', color: j.ift ? st.text : st.border }}>{j.ift ? `${j.ift}km/h` : '—'}</div>
            </div>
          ))}
          {classement.length === 0 && <div style={{ padding: 32, textAlign: 'center', color: st.muted }}>{t('phys_aucun_joueur', lang)}</div>}
        </div>
      </div>
    )
  }

  return null
}
