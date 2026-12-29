import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { messageErreurSponsor } from '../../lib/secteursSponsor'
import { PERIODES_COMPARAISON, formatRatio, formatTauxClic } from '../../lib/chiffresSponsor'
import { formatEuros, couleurClub } from './formatSponsor'
import { Logo } from './PetitsElements'
import { SelecteurPeriode } from './Chiffres'

// Comparaison des clubs d'un sponsor (gérant seulement), triée par chiffre d'affaires.
function ComparaisonClubs({ onOuvrir }) {
  const colors = useColors()
  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '14px', padding: '16px', marginBottom: '14px' }
  const [periode, setPeriode] = useState('saison')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [requete, setRequete] = useState({ periode: 'saison', debut: null, fin: null })
  const [erreurLocale, setErreurLocale] = useState('')
  const [lignes, setLignes] = useState(null)
  const [audiences, setAudiences] = useState({})
  const [etat, setEtat] = useState('chargement')
  const [erreur, setErreur] = useState('')
  const [essai, setEssai] = useState(0)

  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data, error } = await supabase.rpc('stats_comparaison_clubs', { p_periode: requete.periode, p_debut: requete.debut, p_fin: requete.fin })
      if (!actif) return
      if (error) { setErreur(messageErreurSponsor(error)); setEtat('erreur'); return }
      setLignes(data || []); setEtat('ok')
      // Audience de chaque club, mêmes dates que la ligne (un plus : un échec se tait).
      const params = { p_periode: requete.periode, p_debut: requete.debut, p_fin: requete.fin }
      const rep = await Promise.all((data || []).map(l => supabase.rpc('stats_audience_partenariat', { p_sponsor_id: l.sponsor_id, ...params })))
      if (!actif) return
      const index = {}
      ;(data || []).forEach((l, i) => { const a = rep[i]?.data?.[0]; if (!rep[i]?.error && a) index[l.sponsor_id] = a })
      setAudiences(index)
    })()
    return () => { actif = false }
  }, [requete, essai])

  const recharger = () => { setEtat('chargement'); setErreur(''); setEssai(n => n + 1) }

  const choisir = code => {
    setPeriode(code); setErreurLocale('')
    if (code !== 'libre') { setEtat('chargement'); setRequete({ periode: code, debut: null, fin: null }) }
  }

  const appliquerLibre = () => {
    if (!debut || !fin) { setErreurLocale('Choisissez une date de début et une date de fin.'); return }
    if (debut > fin) { setErreurLocale('La date de début est après la date de fin.'); return }
    setErreurLocale(''); setEtat('chargement')
    setRequete({ periode: 'libre', debut, fin })
  }

  const maxCa = Math.max(...(lignes || []).map(l => Number(l.ca) || 0), 1)

  return (
    <div style={carte}>
      <h2 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 700 }}>Comparer mes clubs</h2>
      <SelecteurPeriode periodes={PERIODES_COMPARAISON} periode={periode} onChoisir={choisir} debut={debut} fin={fin} onDebut={setDebut} onFin={setFin} onAppliquer={appliquerLibre} erreurLocale={erreurLocale} />

      {etat === 'chargement' && !lignes && <p style={{ margin: 0, color: colors.text.secondary, fontSize: '14px' }}>Chargement...</p>}
      {etat === 'erreur' && (
        <div>
          <p style={{ margin: '0 0 10px', color: colors.accent.red, fontSize: '14px', lineHeight: 1.6 }}>{erreur || 'La comparaison n\'a pas pu être chargée.'}</p>
          <button type="button" onClick={recharger} style={{ background: 'transparent', color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 16px', minHeight: '44px', cursor: 'pointer', fontSize: '14px', fontWeight: 600 }}>Réessayer</button>
        </div>
      )}
      {lignes && etat !== 'erreur' && (
        <div style={{ opacity: etat === 'chargement' ? 0.5 : 1 }}>
          {lignes.length === 0 && <p style={{ margin: 0, color: colors.text.secondary, fontSize: '14px' }}>Aucun club à comparer.</p>}
          {lignes.map((l, i) => {
            const couleur = couleurClub(l.club_couleur)
            const ca = Number(l.ca) || 0
            return (
              <button key={l.sponsor_id} type="button" onClick={() => onOuvrir && onOuvrir(l.sponsor_id)}
                aria-label={`Ouvrir la fiche de ${l.club_nom || 'ce club'}`}
                style={{ display: 'block', width: '100%', textAlign: 'left', background: colors.background.raised, border: 'none', color: 'inherit', font: 'inherit', borderRadius: '10px', padding: '12px', marginTop: i ? '8px' : 0, cursor: 'pointer', minHeight: '44px' }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <Logo url={l.club_avatar_url} nom={l.club_nom} couleur={couleur} taille={36} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, overflowWrap: 'anywhere' }}>{l.club_nom || 'Club'}</div>
                    <div style={{ fontSize: '12px', color: colors.text.muted }}>Saison {l.saison}</div>
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 700 }}>{formatEuros(ca)}</div>
                </div>
                <div style={{ height: '6px', borderRadius: '3px', background: colors.border.default, marginTop: '10px' }} aria-hidden="true">
                  <div style={{ height: '6px', borderRadius: '3px', width: `${Math.round((ca / maxCa) * 100)}%`, background: colors.accent.green }} />
                </div>
                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '8px', fontSize: '12px', color: colors.text.secondary }}>
                  <span>{l.passages} achat{l.passages > 1 ? 's' : ''}</span>
                  <span>Panier moyen : {l.panier_moyen == null ? '-' : formatEuros(l.panier_moyen)}</span>
                  <span>Remises : {formatEuros(l.remises)}</span>
                  {audiences[l.sponsor_id] && (
                    <span>Bandeau : {audiences[l.sponsor_id].affichages} affichage{audiences[l.sponsor_id].affichages > 1 ? 's' : ''}, {audiences[l.sponsor_id].clics} clic{audiences[l.sponsor_id].clics > 1 ? 's' : ''} ({formatTauxClic(audiences[l.sponsor_id].taux_clic)})</span>
                  )}
                  {l.roi != null && <span>Chaque euro du contrat a rapporté {formatRatio(l.roi)}&nbsp;€ de ventes</span>}
                </div>
              </button>
            )
          })}
          <p style={{ margin: '10px 0 0', color: colors.text.dim, fontSize: '12px', lineHeight: 1.5 }}>
            Une ligne par club, avec la fiche de la saison en cours (sinon la plus récente). Le détail se trouve dans la fiche du club.
          </p>
        </div>
      )}
    </div>
  )
}

export default ComparaisonClubs
