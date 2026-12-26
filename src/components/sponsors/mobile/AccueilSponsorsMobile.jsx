import { useEffect, useState } from 'react'
import { supabase } from '../../../supabase'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { Etiquette, Icone } from '../../identite'
import { Barre } from '../../club/UiFinance'
import { styleChiffreHeros } from '../../../lib/identite'
import { ChevronRight } from 'lucide-react'

const euros = (n) => `${Math.round(n).toLocaleString('fr-FR')}\u00A0€`
const jourMois = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

const texteAlerte = (a) => {
  const nom = a.sponsor.entreprise
  if (a.type === 'expiration') return `Contrat ${nom} : fin dans moins de 30 jours`
  if (a.type === 'retard') return `Paiement en retard : ${nom}`
  if (a.type === 'anniversaire') return `Anniversaire du partenariat avec ${nom} cette semaine`
  if (a.type === 'contrepartie_retard') return `${a.nb} contrepartie${a.nb > 1 ? 's' : ''} en retard : ${nom}`
  if (a.type === 'demande_renouvellement') return `${nom} a demandé un renouvellement`
  return nom
}

function Ligne({ texte, detail, onClick }) {
  const colors = useColors()
  return (
    <button type="button" onClick={onClick}
      style={{ width: '100%', minHeight: '48px', display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: colors.text.primary }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: '14px', fontWeight: 600 }}>{texte}</span>
        {detail && <span style={{ display: 'block', fontSize: '12px', color: colors.text.secondary, marginTop: '2px' }}>{detail}</span>}
      </span>
      <Icone icone={ChevronRight} taille={16} />
    </button>
  )
}

// Accueil mobile de Finance > Sponsors. Lecture seule des données déjà chargées
// par GestionSponsors, sauf le comptage des clics de l'année (une requête).
export default function AccueilSponsorsMobile({
  clubId, sponsors, prospects, prospectsVisibles, alertes, budgetTotal, encaisse, getRecu,
  readOnly, onOuvrirSponsor, onPaiement, onOuvrirProspect, onVoirStats,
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

  // « À faire » : 3 lignes maximum, dans cet ordre de priorité.
  const aFaire = []
  const aEncaisser = [...sponsors]
    .map(s => ({ s, reste: (Number(s.montant_contrat) || 0) - getRecu(s) }))
    .filter(x => x.reste > 0)
    .sort((a, b) => b.reste - a.reste)[0]
  if (aEncaisser) {
    aFaire.push({
      cle: 'paiement', texte: `Encaisser ${euros(aEncaisser.reste)} chez ${aEncaisser.s.entreprise}`,
      detail: 'Plus gros paiement restant',
      action: () => (readOnly ? onOuvrirSponsor(aEncaisser.s) : onPaiement(aEncaisser.s)),
    })
  }
  const aujourdhui = new Date().toISOString().split('T')[0]
  const aRelancer = prospectsVisibles
    ? prospects.filter(p => p.date_relance && p.date_relance < aujourdhui && !['gagne', 'perdu'].includes(p.statut))
        .sort((a, b) => a.date_relance.localeCompare(b.date_relance))[0]
    : null
  if (aRelancer) {
    aFaire.push({
      cle: 'relance', texte: `Relancer ${aRelancer.nom_entreprise}`,
      detail: `Relance prévue le ${jourMois(aRelancer.date_relance)}`, action: () => onOuvrirProspect(aRelancer),
    })
  }
  if (clics > 0) {
    aFaire.push({
      cle: 'clics', texte: `${clics.toLocaleString('fr-FR')} clic${clics > 1 ? 's' : ''} sur vos sponsors cette année`,
      detail: 'Voir les statistiques', action: onVoirStats,
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={st.card}>
        <Etiquette as="p">Objectif de la saison</Etiquette>
        <p style={{ ...styleChiffreHeros(colors, 40), margin: '10px 0 2px' }}>{euros(encaisse)}</p>
        <p style={{ margin: '0 0 12px', fontSize: '13px', color: colors.text.secondary }}>
          sur {euros(budgetTotal)} · {pct} %
        </p>
        <Barre part={budgetTotal > 0 ? (encaisse / budgetTotal) * 100 : 0} couleur={colors.accent.success} hauteur={10} />
        <p style={{ margin: '12px 0 0', fontSize: '13px', color: colors.text.secondary }}>
          Reste à encaisser : {euros(restant)} · {sponsors.length} sponsor{sponsors.length > 1 ? 's' : ''} actif{sponsors.length > 1 ? 's' : ''}
        </p>
      </div>

      {alertes.length > 0 && (
        <div style={{ ...st.card, padding: '4px 14px 4px 17px', boxShadow: `inset 3px 0 0 ${colors.accent.amber}` }}>
          {alertes.map((a, i) => (
            <div key={i} style={i ? { borderTop: `1px solid ${colors.border.subtle}` } : undefined}>
              <Ligne texte={texteAlerte(a)} onClick={() => onOuvrirSponsor(a.sponsor)} />
            </div>
          ))}
        </div>
      )}

      <div style={{ ...st.card, padding: '14px 14px 6px' }}>
        <Etiquette as="p">À faire</Etiquette>
        {aFaire.length === 0 ? (
          <p style={{ margin: '10px 0 8px', fontSize: '14px', color: colors.text.secondary }}>Rien d'urgent pour l'instant.</p>
        ) : aFaire.map((l, i) => (
          <div key={l.cle} style={i ? { borderTop: `1px solid ${colors.border.subtle}` } : undefined}>
            <Ligne texte={l.texte} detail={l.detail} onClick={l.action} />
          </div>
        ))}
      </div>
    </div>
  )
}
