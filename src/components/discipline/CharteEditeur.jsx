import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { libelleSaison } from '../../lib/saison'
import { modeleCharte, saisonsCharte, LIBELLE_STATUT_CHARTE } from '../../lib/charte'

// Éditeur de la charte (bloc 9). Pour le club : clubId = compte du club, écrit par
// le club ou le président. Pour un éducateur sans club : clubId = null, la base
// rattache la charte à son compte. Publiée = figée : la corriger crée une
// nouvelle version, que les familles doivent revalider.
export default function CharteEditeur({ clubId = null, nomClub = '', peutEditer = true }) {
  const colors = useColors()
  const saisons = useMemo(() => saisonsCharte(), [])
  const [saison, setSaison] = useState(saisons[0])
  const [versions, setVersions] = useState(null)
  const [nbValidations, setNbValidations] = useState(0)
  const [edition, setEdition] = useState(null) // { id|null, titre, texte }
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [confirmePublier, setConfirmePublier] = useState(false)

  const charger = useCallback(async () => {
    setErreur('')
    let q = supabase.from('chartes_discipline')
      .select('id, saison, version, titre, texte, statut, publiee_le').eq('saison', saison)
      .order('version', { ascending: false })
    q = clubId ? q.eq('club_id', clubId) : q.is('club_id', null)
    const { data, error } = await q
    if (error) { setErreur(`Impossible de charger la charte : ${error.message}`); setVersions([]); return }
    setVersions(data || [])
    const enVigueur = (data || []).find(c => c.statut === 'publiee')
    if (enVigueur) {
      const { count } = await supabase.from('validations_charte')
        .select('id', { count: 'exact', head: true }).eq('charte_id', enVigueur.id).eq('portee', 'validation')
      setNbValidations(count || 0)
    } else setNbValidations(0)
  }, [clubId, saison])

  useEffect(() => { setVersions(null); setEdition(null); setConfirmePublier(false); charger() }, [charger])

  const enVigueur = (versions || []).find(c => c.statut === 'publiee')
  const brouillon = (versions || []).find(c => c.statut === 'brouillon')

  const ouvrirEdition = (base) => {
    setErreur(''); setConfirmePublier(false)
    setEdition(base
      ? { id: base.statut === 'brouillon' ? base.id : null, titre: base.titre || '', texte: base.texte }
      : { id: null, titre: `Charte ${libelleSaison(saison)}`, texte: modeleCharte(nomClub, saison) })
  }

  const enregistrer = async (publier) => {
    if (!edition) return
    if (publier && !edition.texte.trim()) { setErreur('La charte est vide : rien à publier.'); return }
    setEnCours(true); setErreur('')
    const statut = publier ? 'publiee' : 'brouillon'
    const res = edition.id
      ? await supabase.from('chartes_discipline').update({ titre: edition.titre, texte: edition.texte, statut }).eq('id', edition.id)
      : await supabase.from('chartes_discipline').insert({ ...(clubId ? { club_id: clubId } : {}), saison, titre: edition.titre, texte: edition.texte, statut })
    setEnCours(false)
    if (res.error) { setErreur(`Enregistrement impossible : ${res.error.message}`); return }
    setEdition(null); setConfirmePublier(false); charger()
  }

  const retirer = async (c) => {
    setEnCours(true); setErreur('')
    const { error } = await supabase.from('chartes_discipline').update({ statut: 'retiree' }).eq('id', c.id)
    setEnCours(false)
    if (error) setErreur(`Retrait impossible : ${error.message}`)
    else charger()
  }

  const supprimerBrouillon = async (c) => {
    setEnCours(true); setErreur('')
    const { error } = await supabase.from('chartes_discipline').delete().eq('id', c.id)
    setEnCours(false)
    if (error) setErreur(`Suppression impossible : ${error.message}`)
    else charger()
  }

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: 12, padding: 14, marginBottom: 12 }
  const bouton = (couleur, plein) => ({
    minHeight: 40, padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer',
    border: `1px solid ${couleur}`, background: plein ? couleur : 'transparent', color: plein ? '#fff' : couleur,
  })

  if (versions === null) return <p style={{ color: colors.text.faint, fontSize: 13 }}>Chargement de la charte…</p>

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {saisons.map(s => (
          <button key={s} type="button" onClick={() => setSaison(s)} aria-pressed={s === saison}
            style={bouton(colors.accent.blue, s === saison)}>Saison {libelleSaison(s)}</button>
        ))}
      </div>

      {erreur && <p role="alert" style={{ color: colors.accent.red, fontSize: 13, fontWeight: 700, margin: '0 0 10px' }}>{erreur}</p>}

      {!edition && (
        <>
          <div style={carte}>
            <p style={{ margin: 0, fontWeight: 800, fontSize: 14, color: colors.text.primary }}>
              {enVigueur ? `Charte en vigueur : version ${enVigueur.version}` : 'Aucune charte publiée pour cette saison'}
            </p>
            {enVigueur ? (
              <>
                <p style={{ margin: '4px 0 8px', fontSize: 12, color: colors.text.faint }}>
                  {nbValidations === 0 ? 'Personne ne l\'a encore validée.' : `${nbValidations} validation${nbValidations > 1 ? 's' : ''} jusqu'ici.`}
                </p>
                <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, lineHeight: 1.55, color: colors.text.secondary, margin: '0 0 10px' }}>{enVigueur.texte}</pre>
                {peutEditer && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!brouillon && <button type="button" onClick={() => ouvrirEdition(enVigueur)} style={bouton(colors.accent.blue, true)}>Écrire une nouvelle version</button>}
                    <button type="button" disabled={enCours} onClick={() => retirer(enVigueur)} style={bouton(colors.text.secondary)}>Retirer la charte</button>
                  </div>
                )}
              </>
            ) : peutEditer && !brouillon && (
              <div style={{ marginTop: 8 }}>
                <p style={{ margin: '0 0 8px', fontSize: 13, color: colors.text.secondary }}>Un modèle prêt à adapter est proposé : tu le relis, tu le modifies, tu le publies.</p>
                <button type="button" onClick={() => ouvrirEdition(null)} style={bouton(colors.accent.blue, true)}>Écrire la charte à partir du modèle</button>
              </div>
            )}
            {!enVigueur && !peutEditer && <p style={{ margin: '6px 0 0', fontSize: 13, color: colors.text.faint }}>Le président du club peut en écrire une.</p>}
          </div>

          {brouillon && (
            <div style={carte}>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 14, color: colors.text.primary }}>Brouillon, version {brouillon.version}</p>
              <p style={{ margin: '4px 0 10px', fontSize: 12, color: colors.text.faint }}>Les familles ne le voient pas tant qu'il n'est pas publié.</p>
              {peutEditer && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => ouvrirEdition(brouillon)} style={bouton(colors.accent.blue, true)}>Reprendre le brouillon</button>
                  <button type="button" disabled={enCours} onClick={() => supprimerBrouillon(brouillon)} style={bouton(colors.accent.red)}>Supprimer le brouillon</button>
                </div>
              )}
            </div>
          )}

          {(versions || []).filter(c => c.statut === 'remplacee' || c.statut === 'retiree').length > 0 && (
            <p style={{ fontSize: 12, color: colors.text.faint }}>
              Versions passées : {(versions || []).filter(c => c.statut === 'remplacee' || c.statut === 'retiree')
                .map(c => `v${c.version} (${LIBELLE_STATUT_CHARTE[c.statut].toLowerCase()})`).join(', ')}
            </p>
          )}
        </>
      )}

      {edition && (
        <div style={carte}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: colors.text.secondary, marginBottom: 4 }}>Titre</label>
          <input value={edition.titre} maxLength={150} onChange={e => setEdition({ ...edition, titre: e.target.value })}
            style={{ width: '100%', boxSizing: 'border-box', minHeight: 40, padding: '8px 10px', borderRadius: 8, border: `1px solid ${colors.border.default}`, background: colors.background.raised, color: colors.text.primary, fontSize: 14, marginBottom: 10 }} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: colors.text.secondary, marginBottom: 4 }}>Texte de la charte</label>
          <textarea value={edition.texte} maxLength={20000} rows={18} onChange={e => setEdition({ ...edition, texte: e.target.value })}
            style={{ width: '100%', boxSizing: 'border-box', padding: 10, borderRadius: 8, border: `1px solid ${colors.border.default}`, background: colors.background.raised, color: colors.text.primary, fontSize: 14, lineHeight: 1.55, fontFamily: 'inherit', resize: 'vertical' }} />
          {confirmePublier ? (
            <div style={{ marginTop: 10 }}>
              <p style={{ margin: '0 0 8px', fontSize: 13, color: colors.text.secondary }}>
                {enVigueur
                  ? `Cette version remplace la version ${enVigueur.version}. ${nbValidations > 0 ? `Les ${nbValidations} validation${nbValidations > 1 ? 's' : ''} déjà données ne comptent plus : les familles devront valider à nouveau.` : ''}`
                  : 'Dès la publication, les joueurs et les parents voient la charte et peuvent la valider.'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" disabled={enCours} onClick={() => enregistrer(true)} style={bouton(colors.accent.blue, true)}>{enCours ? 'Publication…' : 'Oui, publier'}</button>
                <button type="button" disabled={enCours} onClick={() => setConfirmePublier(false)} style={bouton(colors.text.secondary)}>Retour</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button type="button" disabled={enCours} onClick={() => enregistrer(false)} style={bouton(colors.accent.blue)}>Enregistrer le brouillon</button>
              <button type="button" disabled={enCours} onClick={() => { setErreur(''); setConfirmePublier(true) }} style={bouton(colors.accent.blue, true)}>Publier</button>
              <button type="button" disabled={enCours} onClick={() => setEdition(null)} style={bouton(colors.text.secondary)}>Annuler</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
