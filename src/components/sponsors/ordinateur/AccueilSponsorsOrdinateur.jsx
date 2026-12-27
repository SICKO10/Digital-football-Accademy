import { useEffect, useState } from 'react'
import { supabase } from '../../../supabase'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { Etiquette, Icone } from '../../identite'
import { Barre } from '../../club/UiFinance'
import { styleChiffreHeros, styleBoutonSecondaire, CLASSE_BOUTON_SECONDAIRE } from '../../../lib/identite'
import { ChevronRight } from 'lucide-react'
import AvatarSponsor from '../mobile/AvatarSponsor'
import { texteAlerte } from '../texteAlerte'

const euros = (n) => `${Math.round(n).toLocaleString('fr-FR')}\u00A0€`
const dateFr = (d) => new Date(d).toLocaleDateString('fr-FR')
const jourMois = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const COLONNES = 'minmax(0, 2.4fr) minmax(0, 1fr) minmax(0, 1.6fr) minmax(0, 1fr)'

function LigneAFaire({ texte, detail, onClick }) {
  const colors = useColors()
  return (
    <button type="button" onClick={onClick}
      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 0', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: colors.text.primary }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: '14px', fontWeight: 600 }}>{texte}</span>
        {detail && <span style={{ display: 'block', fontSize: '12px', color: colors.text.secondary, marginTop: '2px' }}>{detail}</span>}
      </span>
      <Icone icone={ChevronRight} taille={16} />
    </button>
  )
}

// Accueil ordinateur de Finance > Sponsors : un bandeau d'objectif, le tableau des
// sponsors de la saison, et à droite « À faire » et « Par niveau ». Données déjà
// chargées par GestionSponsors, sauf le comptage des clics de l'année.
export default function AccueilSponsorsOrdinateur({
  clubId, sponsors, niveaux, prospects, prospectsVisibles, alertes, budgetTotal, encaisse,
  getRecu, readOnly, onOuvrirSponsor, onPaiement, onOuvrirProspect, onVoirStats, onRelancer, onExporter,
}) {
  const colors = useColors()
  const st = useSt()
  const [clics, setClics] = useState(0)

  useEffect(() => {
    if (!clubId) return
    const depuis = new Date(); depuis.setMonth(depuis.getMonth() - 12)
    supabase.from('sponsor_clics_log').select('id', { count: 'exact', head: true })
      .eq('club_id', clubId).gte('created_at', depuis.toISOString())
      .then(({ count, error }) => setClics(error ? 0 : (count || 0)))
  }, [clubId])

  const restant = Math.max(0, budgetTotal - encaisse)
  const pct = budgetTotal > 0 ? Math.round((encaisse / budgetTotal) * 100) : 0

  // « À faire » : alertes, puis plus gros paiement restant, relance de prospect, clics.
  const aFaire = alertes.map((a, i) => ({ cle: `a${i}`, texte: texteAlerte(a), action: () => onOuvrirSponsor(a.sponsor) }))
  const aEncaisser = [...sponsors]
    .map(s => ({ s, reste: (Number(s.montant_contrat) || 0) - getRecu(s) }))
    .filter(x => x.reste > 0)
    .sort((a, b) => b.reste - a.reste)[0]
  if (aEncaisser) {
    aFaire.push({ cle: 'paiement', texte: `Encaisser ${euros(aEncaisser.reste)} chez ${aEncaisser.s.entreprise}`, detail: 'Plus gros paiement restant',
      action: () => (readOnly ? onOuvrirSponsor(aEncaisser.s) : onPaiement(aEncaisser.s)) })
  }
  const aujourdhui = new Date().toISOString().split('T')[0]
  const aRelancer = prospectsVisibles
    ? prospects.filter(p => p.date_relance && p.date_relance < aujourdhui && !['gagne', 'perdu'].includes(p.statut))
        .sort((a, b) => a.date_relance.localeCompare(b.date_relance))[0]
    : null
  if (aRelancer) {
    aFaire.push({ cle: 'relance', texte: `Relancer ${aRelancer.nom_entreprise}`, detail: `Relance prévue le ${jourMois(aRelancer.date_relance)}`, action: () => onOuvrirProspect(aRelancer) })
  }
  if (clics > 0) {
    aFaire.push({ cle: 'clics', texte: `${clics.toLocaleString('fr-FR')} clic${clics > 1 ? 's' : ''} sur vos sponsors cette année`, detail: 'Voir les statistiques', action: onVoirStats })
  }

  const boutonDiscret = { ...styleBoutonSecondaire(colors), minHeight: '32px', padding: '0 12px', fontSize: '13px' }
  const enTete = { fontSize: '12px', color: colors.text.secondary, fontWeight: 600 }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: '20px', alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
        <div style={st.card}>
          <Etiquette as="p">Objectif de la saison</Etiquette>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', margin: '10px 0 12px' }}>
            <span style={{ ...styleChiffreHeros(colors, 40) }}>{euros(encaisse)}</span>
            <span style={{ fontSize: '14px', color: colors.text.secondary }}>sur {euros(budgetTotal)} · {pct} %</span>
          </div>
          <Barre part={budgetTotal > 0 ? (encaisse / budgetTotal) * 100 : 0} couleur={colors.accent.success} hauteur={10} />
          <p style={{ margin: '12px 0 0', fontSize: '13px', color: colors.text.secondary }}>
            Reste à encaisser : {euros(restant)} · {sponsors.length} sponsor{sponsors.length > 1 ? 's' : ''} actif{sponsors.length > 1 ? 's' : ''}
          </p>
        </div>

        <div style={{ ...st.card, padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '12px 16px' }}>
            <Etiquette as="p">Sponsors de la saison</Etiquette>
            <div style={{ display: 'flex', gap: '8px' }}>
              {!readOnly && <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={onRelancer} style={boutonDiscret}>Relancer</button>}
              <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={onExporter} style={boutonDiscret}>Exporter le rapport</button>
            </div>
          </div>
          {sponsors.length === 0 ? (
            <p style={{ margin: 0, padding: '1.5rem 16px', fontSize: '14px', color: colors.text.secondary }}>Aucun sponsor pour cette saison.</p>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: COLONNES, gap: '14px', padding: '8px 16px', borderTop: `1px solid ${colors.border.subtle}`, ...enTete }}>
                <span>Sponsor</span><span>Niveau</span><span>Reçu / contrat</span><span>Fin de contrat</span>
              </div>
              {sponsors.map(s => {
                const recu = getRecu(s)
                const total = Number(s.montant_contrat) || 0
                const part = total > 0 ? Math.min(100, (recu / total) * 100) : 0
                const statut = recu >= total && total > 0 ? colors.accent.success : colors.accent.amber
                return (
                  <button key={s.id} type="button" onClick={() => onOuvrirSponsor(s)}
                    style={{ width: '100%', display: 'grid', gridTemplateColumns: COLONNES, gap: '14px', alignItems: 'center', padding: '10px 16px', background: 'none', border: 'none', borderTop: `1px solid ${colors.border.subtle}`, textAlign: 'left', cursor: 'pointer', color: colors.text.primary }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <AvatarSponsor sponsor={s} taille={34} />
                      <span style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.entreprise}</span>
                    </span>
                    <span style={{ fontSize: '13px', color: colors.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.niveaux_partenariat?.nom || '—'}</span>
                    <span>
                      {total === 0 ? (
                        <span style={{ fontSize: '13px', fontWeight: 600, color: colors.accent.red }}>Contrat à saisir</span>
                      ) : (
                        <>
                          <span style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '5px' }}>{euros(recu)} / {euros(total)}</span>
                          <Barre part={part} couleur={statut} hauteur={4} />
                        </>
                      )}
                    </span>
                    <span style={{ fontSize: '13px', color: colors.text.secondary }}>{s.date_fin ? dateFr(s.date_fin) : '—'}</span>
                  </button>
                )
              })}
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
        <div style={{ ...st.card, padding: '14px 16px 6px', ...(alertes.length ? { boxShadow: `inset 3px 0 0 ${colors.accent.amber}` } : {}) }}>
          <Etiquette as="p">À faire</Etiquette>
          {aFaire.length === 0 ? (
            <p style={{ margin: '10px 0 8px', fontSize: '14px', color: colors.text.secondary }}>Rien d'urgent pour l'instant.</p>
          ) : aFaire.map((l, i) => (
            <div key={l.cle} style={i ? { borderTop: `1px solid ${colors.border.subtle}` } : undefined}>
              <LigneAFaire texte={l.texte} detail={l.detail} onClick={l.action} />
            </div>
          ))}
        </div>

        {niveaux.length > 0 && (
          <div style={st.card}>
            <Etiquette as="p" style={{ marginBottom: '12px' }}>Par niveau</Etiquette>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {niveaux.map(n => {
                const liste = sponsors.filter(s => s.niveau_id === n.id)
                const montant = liste.reduce((t, sp) => t + (Number(sp.montant_contrat) || 0), 0)
                const recu = liste.reduce((t, sp) => t + getRecu(sp), 0)
                return (
                  <div key={n.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '14px', marginBottom: '5px' }}>
                      <span style={{ fontWeight: 700 }}>{n.nom} <span style={{ fontWeight: 400, color: colors.text.secondary }}>· {liste.length}</span></span>
                      <span style={{ fontWeight: 600 }}>{euros(montant)}</span>
                    </div>
                    <Barre part={montant > 0 ? (recu / montant) * 100 : 0} couleur={n.couleur} hauteur={4} />
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
