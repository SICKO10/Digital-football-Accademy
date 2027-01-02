import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { t } from '../../lib/translations'
import { normaliserTelephone } from '../../lib/rpeAuto'

// Bloc « Téléphone pour mes joueurs » du profil éducateur (PLAN-rpe-automatique.md, lot 4).
// Le numéro vit dans educateur_contact_joueurs (pas dans le profil) : seul l'éducateur
// lit sa ligne, ses joueurs et leurs parents le reçoivent par telephone_coach, et
// seulement si la case « Visible par mes joueurs » est cochée (décochée par défaut).
export default function TelephonePourMesJoueurs({ educateurId, lang, style, classeChamp, classeBouton }) {
  const colors = useColors()
  const [saisie, setSaisie] = useState('')
  const [visible, setVisible] = useState(false)
  const [charge, setCharge] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [etat, setEtat] = useState('') // '' | invalide | ok | erreur

  useEffect(() => {
    if (!educateurId) return undefined
    let annule = false
    supabase.from('educateur_contact_joueurs').select('telephone, visible_joueurs').eq('educateur_id', educateurId).maybeSingle()
      .then(({ data, error }) => {
        if (annule) return
        if (error) console.error('educateur_contact_joueurs error:', error)
        setSaisie(data?.telephone || '')
        setVisible(!!data?.visible_joueurs)
        setCharge(true)
      })
    return () => { annule = true }
  }, [educateurId])

  async function enregistrer() {
    const n = normaliserTelephone(saisie)
    if (!n.ok) { setEtat('invalide'); return }
    setEnvoi(true); setEtat('')
    const { error } = await supabase.from('educateur_contact_joueurs').upsert({
      educateur_id: educateurId,
      telephone: n.valeur,
      // Pas de numéro : la case ne peut pas rester cochée.
      visible_joueurs: n.valeur ? visible : false,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'educateur_id' })
    setEnvoi(false)
    if (error) { console.error('educateur_contact_joueurs upsert error:', error); setEtat('erreur'); return }
    setSaisie(n.valeur || '')
    if (!n.valeur) setVisible(false)
    setEtat('ok')
  }

  return (
    <div className="profil-telephone-joueurs" style={style.card}>
      <p style={{ margin: '0 0 6px', fontWeight: 700, fontSize: '14px' }}>{t('rpe_tel_titre', lang)}</p>
      <p style={{ margin: '0 0 14px', fontSize: '12px', lineHeight: 1.5, color: colors.text.faint }}>{t('rpe_tel_aide', lang)}</p>
      <label style={style.label} htmlFor="rpe-tel-joueurs">{t('rpe_tel_champ', lang)}</label>
      <input id="rpe-tel-joueurs" className={classeChamp} style={style.input} type="tel" inputMode="tel" autoComplete="off"
        value={saisie} disabled={!charge} placeholder="+33 6 12 34 56 78"
        onChange={e => { setSaisie(e.target.value); setEtat('') }} />
      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', marginTop: '8px', fontSize: '14px', cursor: 'pointer' }}>
        <input type="checkbox" checked={visible} disabled={!charge} style={{ width: '20px', height: '20px' }}
          onChange={e => { setVisible(e.target.checked); setEtat('') }} />
        {t('rpe_tel_visible', lang)}
      </label>
      <button type="button" className={classeBouton} style={{ ...style.btnSolid, marginTop: '8px' }} onClick={enregistrer} disabled={!charge || envoi}>
        {t('rpe_tel_enregistrer', lang)}
      </button>
      {etat === 'invalide' && <div role="alert" style={{ color: colors.accent.red, fontSize: '13px', marginTop: '10px' }}>{t('rpe_tel_invalide', lang)}</div>}
      {etat === 'erreur' && <div role="alert" style={{ color: colors.accent.red, fontSize: '13px', marginTop: '10px' }}>{t('rpe_tel_erreur', lang)}</div>}
      {etat === 'ok' && <div role="status" style={{ color: colors.accent.green, fontSize: '13px', marginTop: '10px' }}>{t('rpe_tel_ok', lang)}</div>}
    </div>
  )
}
