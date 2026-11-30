import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { alpha } from '../../tokens'
import { saisonActuelle, libelleSaison } from '../../lib/saison'
import {
  libelleMotif, libelleDuree, formaterDate, chargerSanctions, chargerRegistreForcages,
  libelleRaisonForcage, cleCategorieSanction, filtrerRegistre, totalAmendes, totauxParGroupe, formaterEuros,
} from '../../lib/sanctions'

// Registre discipline du club (bloc 7 du chantier Discipline).
// Toutes les sanctions du club, en cours et passées, filtrées par catégorie,
// saison et état, avec le total des amendes et la liste des forçages de
// convocation. Lecture seule : la saisie reste dans la fiche du joueur.
// Les droits sont ceux de la base (RLS) : un secrétaire ou un trésorier voit les
// sanctions et les amendes mais pas les forçages ; un staff voit les catégories
// qu'il couvre. Les sanctions annulées restent visibles mais ne comptent pas
// dans les amendes. La précision interne n'est jamais affichée ici.
// categories : club_categories du club (pour les noms).

const ETATS = [
  { id: 'toutes', libelle: 'Toutes' },
  { id: 'en_cours', libelle: 'En cours' },
  { id: 'terminees', libelle: 'Terminées' },
  { id: 'annulees', libelle: 'Annulées' },
]

export default function RegistreDiscipline({ clubId, categories = [], isMobile = false }) {
  const colors = useColors()
  const [sanctions, setSanctions] = useState(null)
  const [forcages, setForcages] = useState([])
  const [erreur, setErreur] = useState('')
  const [categorie, setCategorie] = useState('toutes')
  const [saison, setSaison] = useState(saisonActuelle())
  const [etat, setEtat] = useState('toutes')

  useEffect(() => {
    let annule = false
    ;(async () => {
      try {
        const toutes = (await chargerSanctions(supabase)).filter(s => s.club_id === clubId)
        if (annule) return
        setSanctions(toutes)
        try {
          const f = await chargerRegistreForcages(supabase, toutes)
          if (!annule) setForcages(f)
        } catch { if (!annule) setForcages([]) }
      } catch (e) {
        if (!annule) setErreur(`Impossible de charger le registre : ${e.message}`)
      }
    })()
    return () => { annule = true }
  }, [clubId])

  const nomCategorie = useMemo(() => {
    const parId = new Map(categories.map(c => [c.id, c.nom]))
    return (cle) => parId.get(cle) || (cle === 'sans' ? 'Sans catégorie' : cle)
  }, [categories])

  const lignes = useMemo(() => sanctions || [], [sanctions])
  const saisons = useMemo(() => {
    const set = new Set([saisonActuelle(), ...lignes.map(s => s.saison).filter(Boolean)])
    return [...set].sort().reverse()
  }, [lignes])
  const categoriesPresentes = useMemo(() => {
    const cles = new Set(lignes.map(cleCategorieSanction))
    return [...cles].map(cle => ({ cle, nom: nomCategorie(cle) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }, [lignes, nomCategorie])

  const filtrees = useMemo(() => filtrerRegistre(lignes, { categorie, saison, etat }), [lignes, categorie, saison, etat])
  // Les totaux suivent catégorie et saison, pas l'état : le total des amendes ne
  // doit pas changer parce qu'on regarde « En cours ».
  const pourTotaux = useMemo(() => filtrerRegistre(lignes, { categorie, saison }), [lignes, categorie, saison])
  const total = totalAmendes(pourTotaux)
  const parCategorie = useMemo(
    () => totauxParGroupe(pourTotaux, cleCategorieSanction)
      .map(g => ({ ...g, nom: nomCategorie(g.cle) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    [pourTotaux, nomCategorie])
  const forcagesAffiches = forcages.filter(f => (categorie === 'toutes' || f.categorie === categorie))
  const sanctionsDe = new Map(lignes.map(s => [s.id, s]))
  const forcagesSaison = forcagesAffiches.filter(f => {
    const s = sanctionsDe.get(f.sanction_id)
    return saison === 'toutes' || !s || s.saison === saison
  })

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '12px', padding: isMobile ? '12px' : '14px 16px' }
  const champ = { padding: '9px 10px', borderRadius: '8px', border: `1px solid ${colors.border.default}`, background: colors.background.sunken, color: colors.text.primary, fontSize: '14px', minHeight: '44px', boxSizing: 'border-box', width: '100%' }
  const etiquette = { fontSize: '11px', color: colors.text.dim, textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: '4px' }

  const pastille = (s) => {
    if (s.statutAffiche === 'annulee') return { texte: 'Annulée', couleur: colors.text.faint }
    if (s.statutAffiche === 'suspendu') return { texte: 'En cours', couleur: colors.accent.red }
    return { texte: 'Terminée', couleur: colors.accent.green }
  }

  if (erreur) return <p role="alert" style={{ color: colors.accent.red, fontSize: '14px' }}>{erreur}</p>
  if (!sanctions) return <p style={{ color: colors.text.muted, fontSize: '14px' }}>Chargement du registre…</p>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '980px' }}>
      <p style={{ margin: 0, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
        Les décisions officielles de la commission, catégorie par catégorie. Pour saisir ou corriger une sanction, ouvre la fiche du joueur.
      </p>

      {/* Filtres */}
      <div style={{ ...carte, display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: '10px' }}>
        <label>
          <span style={etiquette}>Catégorie</span>
          <select value={categorie} onChange={e => setCategorie(e.target.value)} style={champ}>
            <option value="toutes">Toutes les catégories</option>
            {categoriesPresentes.map(c => <option key={c.cle} value={c.cle}>{c.nom}</option>)}
          </select>
        </label>
        <label>
          <span style={etiquette}>Saison</span>
          <select value={saison} onChange={e => setSaison(e.target.value)} style={champ}>
            <option value="toutes">Toutes les saisons</option>
            {saisons.map(s => <option key={s} value={s}>{libelleSaison(s)}</option>)}
          </select>
        </label>
        <label>
          <span style={etiquette}>État</span>
          <select value={etat} onChange={e => setEtat(e.target.value)} style={champ}>
            {ETATS.map(e => <option key={e.id} value={e.id}>{e.libelle}</option>)}
          </select>
        </label>
      </div>

      {/* Total des amendes */}
      <div style={carte}>
        <p style={{ margin: 0, fontSize: '12px', color: colors.text.dim, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total des amendes</p>
        <p data-testid="total-amendes" style={{ margin: '2px 0 0', fontSize: '26px', fontWeight: 800, color: colors.text.primary }}>{formaterEuros(total)}</p>
        <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.faint }}>
          {saison === 'toutes' ? 'Toutes saisons' : `Saison ${libelleSaison(saison)}`}. Les sanctions annulées ne comptent pas.
        </p>
        {parCategorie.length > 0 && (
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {parCategorie.map(g => (
              <li key={g.cle} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '13px', color: colors.text.secondary, borderTop: `1px solid ${colors.border.faint}`, paddingTop: '4px' }}>
                <span>{g.nom} · {g.nb} {g.nb > 1 ? 'sanctions' : 'sanction'}</span>
                <strong style={{ color: colors.text.primary }}>{formaterEuros(g.total)}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Sanctions */}
      <div>
        <p style={{ margin: '0 0 8px', fontWeight: 700, fontSize: '13px', color: colors.text.primary }}>
          Sanctions ({filtrees.length})
        </p>
        {filtrees.length === 0 ? (
          <div style={carte}>
            <p style={{ margin: 0, fontSize: '13px', color: colors.text.muted }}>
              {lignes.length === 0 ? 'Aucune sanction enregistrée pour le moment.' : 'Aucune sanction avec ces filtres.'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filtrees.map(s => {
              const p = pastille(s)
              const duree = s.statutAffiche === 'suspendu' ? libelleDuree(s) : ''
              return (
                <div key={s.id} style={{ ...carte, borderLeft: `3px solid ${p.couleur}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', alignItems: 'baseline' }}>
                    <strong style={{ fontSize: '14px', color: colors.text.primary }}>{s.joueur_nom || 'Joueur'}</strong>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: p.couleur, background: p.couleur + alpha.light, borderRadius: '999px', padding: '2px 10px' }}>{p.texte}</span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: colors.text.secondary }}>
                    {nomCategorie(cleCategorieSanction(s))} · {libelleMotif(s.motif)}
                  </p>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>
                    Décision du {formaterDate(s.date_decision)}
                    {s.nb_matchs_fermes ? ` · ${s.nb_matchs_fermes} ${s.nb_matchs_fermes > 1 ? 'matchs' : 'match'}` : ''}
                    {s.nb_matchs_sursis ? ` dont ${s.nb_matchs_sursis} avec sursis` : ''}
                    {s.date_fin ? ` · jusqu'au ${formaterDate(s.date_fin)}` : ''}
                    {duree ? ` · ${duree}` : ''}
                    {s.amende_centimes != null && s.statut !== 'annulee' ? ` · amende ${formaterEuros(s.amende_centimes)}` : ''}
                    {` · saison ${libelleSaison(s.saison)}`}
                  </p>
                  {s.statut === 'annulee' && s.annulation_motif && (
                    <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>Raison de l'annulation : {s.annulation_motif}</p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Forçages */}
      {forcagesSaison.length > 0 && (
        <div>
          <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '13px', color: colors.text.primary }}>
            Joueurs convoqués malgré une suspension ({forcagesSaison.length})
          </p>
          <p style={{ margin: '0 0 8px', fontSize: '12px', color: colors.text.faint }}>
            Chaque forçage est noté : qui l'a fait, quand, pour quel match et pour quelle raison.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {forcagesSaison.map(f => (
              <div key={f.id} style={{ ...carte, borderLeft: `3px solid ${colors.accent.amber}` }}>
                <strong style={{ fontSize: '14px', color: colors.text.primary }}>{f.joueur_nom || 'Joueur'}</strong>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: colors.text.secondary }}>
                  {f.match
                    ? `Match du ${formaterDate(String(f.match.date).slice(0, 10))}${f.match.adversaire ? ` contre ${f.match.adversaire}` : ''}`
                    : 'Match non retrouvé'}
                </p>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>
                  Forcé par {f.auteur || 'un membre du club'} le {formaterDate(String(f.force_le).slice(0, 10))}
                  {' · '}{libelleRaisonForcage(f.raison)}
                  {f.precision_raison ? ` : ${f.precision_raison}` : ''}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
