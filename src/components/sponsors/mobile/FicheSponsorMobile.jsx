import { useState } from 'react'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { Etiquette, Icone } from '../../identite'
import { Barre } from '../../club/UiFinance'
import { ChevronLeft, X, Ellipsis, Link2, Camera } from 'lucide-react'
import AvatarSponsor from './AvatarSponsor'
import { totalDu } from '../../../lib/encartsSponsor'

const euros = (n) => `${Math.round(n).toLocaleString('fr-FR')}\u00A0€`
const dateFr = (d) => new Date(d).toLocaleDateString('fr-FR')
const courte = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

function Section({ titre, droite, children }) {
  const st = useSt()
  return (
    <div style={st.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
        <Etiquette as="p">{titre}</Etiquette>
        {droite && <span style={{ fontSize: '12px', opacity: 0.7 }}>{droite}</span>}
      </div>
      {children}
    </div>
  )
}

// Fiche sponsor en plein écran (mobile). La présentation seule est ici :
// chaque action et chaque bloc d'invitation, d'offre QR ou de chiffres vient de
// GestionSponsors (mêmes fonctions et mêmes composants que sur ordinateur).
// variante="panneau" : même contenu dans le panneau latéral ordinateur (croix de
// fermeture à la place de la flèche, pas de marge basse pour le menu mobile).
export default function FicheSponsorMobile({
  sponsor, recu, readOnly, onRetour, onModifier, onSupprimer, onPaiement, onLien, onRenouveler, onCloturer,
  onToggleContrepartie, onEcheance, onPreuve, blocEspaceSponsor, blocEncarts, blocOffreQr, blocChiffres, blocVersions,
  variante = 'mobile', roleLabel = null, contactRoleLabel = null,
}) {
  const panneau = variante === 'panneau'
  const cloture = !!sponsor.cloture_le
  // Fiche clôturée : lecture seule (la base refuse toute écriture).
  const ecriture = !readOnly && !cloture
  const colors = useColors()
  const st = useSt()
  const [menu, setMenu] = useState(false)
  const [toutVoir, setToutVoir] = useState(false)
  const [maintenant] = useState(() => Date.now())

  const total = totalDu(sponsor)
  const reste = Math.max(0, total - recu)
  const niveau = sponsor.niveaux_partenariat
  const engagements = sponsor.contreparties_suivi || []
  const faites = engagements.filter(e => e.statut === 'fait').length
  const paiements = [...(Array.isArray(sponsor.paiements) ? sponsor.paiements : [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
  const visibles = toutVoir ? paiements : paiements.slice(0, 3)
  const finProche = sponsor.date_fin && new Date(sponsor.date_fin) < new Date(maintenant + 30 * 24 * 60 * 60 * 1000)
  const sousTitre = [niveau?.nom, roleLabel, sponsor.saison, sponsor.date_fin ? `fin ${dateFr(sponsor.date_fin)}` : null].filter(Boolean).join(' · ')
  const aujourdhui = new Date(maintenant)

  const caseChiffre = (label, valeur, couleur) => (
    <div style={{ ...st.card, padding: '10px 12px', flex: 1, minWidth: 0 }}>
      <p style={{ margin: 0, fontSize: '11px', color: colors.text.secondary }}>{label}</p>
      <p style={{ margin: '2px 0 0', fontSize: '15px', fontWeight: 700, color: couleur || colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>{valeur}</p>
    </div>
  )
  const bouton = { minHeight: '44px', flex: 1, borderRadius: '10px', fontSize: '14px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }
  const itemMenu = { width: '100%', minHeight: '44px', textAlign: 'left', padding: '0 14px', background: 'none', border: 'none', fontSize: '14px', cursor: 'pointer' }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: panneau ? 0 : '80px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button type="button" onClick={onRetour} aria-label={panneau ? 'Fermer la fiche' : 'Retour à la liste'}
          style={{ width: '40px', height: '40px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: colors.text.primary, cursor: 'pointer', marginLeft: '-8px' }}>
          <Icone icone={panneau ? X : ChevronLeft} taille={22} />
        </button>
        <AvatarSponsor sponsor={sponsor} taille={44} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: '17px', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sponsor.entreprise}</p>
          {sousTitre && <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.secondary }}>{sousTitre}</p>}
        </div>
        {ecriture && (
          <div style={{ position: 'relative' }}>
            <button type="button" onClick={() => setMenu(m => !m)} aria-label="Plus d'actions" aria-expanded={menu}
              style={{ width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: colors.text.primary, cursor: 'pointer' }}>
              <Icone icone={Ellipsis} taille={22} />
            </button>
            {menu && (
              <div style={{ position: 'absolute', right: 0, top: '42px', zIndex: 20, minWidth: '160px', background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '10px', overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.3)' }}>
                <button type="button" onClick={() => { setMenu(false); onModifier(sponsor) }} style={{ ...itemMenu, color: colors.text.primary }}>Modifier</button>
                <button type="button" onClick={() => { setMenu(false); onSupprimer(sponsor) }} style={{ ...itemMenu, borderTop: `1px solid ${colors.border.subtle}`, color: colors.accent.red }}>Supprimer</button>
                <button type="button" onClick={() => { setMenu(false); onCloturer(sponsor) }} style={{ ...itemMenu, borderTop: `1px solid ${colors.border.subtle}`, color: colors.accent.red }}>Clôturer le partenariat</button>
              </div>
            )}
          </div>
        )}
      </div>

      {(sponsor.contact_nom || sponsor.contact_email) && (
        <p style={{ margin: 0, fontSize: '12px', color: colors.text.secondary }}>{[sponsor.contact_nom, contactRoleLabel, sponsor.contact_email].filter(Boolean).join(' · ')}</p>
      )}

      {cloture && (
        <div style={{ ...st.card, padding: '10px 14px', fontSize: '13px', lineHeight: 1.5, boxShadow: `inset 3px 0 0 ${colors.border.strong}` }}>
          <strong>Partenariat clôturé le {dateFr(sponsor.cloture_le)}.</strong> Fiche en lecture seule : l'offre QR et les encarts sont coupés, les termes, les sommes et les chiffres restent consultables.
        </div>
      )}

      {sponsor.demande_renouvellement && !cloture && (
        <div style={{ ...st.card, padding: '10px 14px', fontSize: '13px', fontWeight: 700, boxShadow: `inset 3px 0 0 ${colors.accent.amber}` }}>
          Le partenaire a demandé un renouvellement
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px' }}>
        {caseChiffre(Number(sponsor.encarts_montant) > 0 ? 'Total dû' : 'Contrat', total > 0 ? euros(total) : 'À saisir', total > 0 ? undefined : colors.accent.red)}
        {caseChiffre('Reçu', euros(recu))}
        {caseChiffre('Reste', euros(reste), reste > 0 ? colors.accent.orange : colors.text.secondary)}
      </div>
      {Number(sponsor.encarts_montant) > 0 && (
        <p style={{ margin: 0, fontSize: '12px', color: colors.text.secondary }}>
          Dont contrat {euros(Number(sponsor.montant_contrat) || 0)} et encarts {euros(Number(sponsor.encarts_montant))}
        </p>
      )}
      {total > 0 && <Barre part={(recu / total) * 100} couleur={colors.accent.success} hauteur={6} />}

      {ecriture && (
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" onClick={() => onPaiement(sponsor)} style={{ ...bouton, border: 'none', background: colors.accent.brand, color: colors.accent.onBrand }}>+ Paiement</button>
          <button type="button" onClick={() => onLien(sponsor)} style={{ ...bouton, background: 'transparent', border: `1px solid ${colors.border.default}`, color: colors.text.primary }}>
            <Icone icone={Link2} taille={16} /> Lien partenaire
          </button>
        </div>
      )}
      {ecriture && finProche && (
        <button type="button" onClick={() => onRenouveler(sponsor)} style={{ ...bouton, flex: 'none', background: 'transparent', border: `1px solid ${colors.accent.amber}`, color: colors.text.primary }}>Proposer un renouvellement</button>
      )}

      {engagements.length > 0 && (
        <Section titre="Contreparties" droite={`${faites} / ${engagements.length} faites`}>
          {engagements.map((item, i) => {
            const fait = item.statut === 'fait'
            const retard = !fait && item.echeance && new Date(item.echeance) < aujourdhui
            return (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '48px', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none' }}>
                <button type="button" onClick={() => ecriture && onToggleContrepartie(sponsor, item)} disabled={!ecriture} aria-pressed={fait}
                  style={{ flex: 1, minWidth: 0, minHeight: '44px', display: 'flex', alignItems: 'center', gap: '10px', background: 'none', border: 'none', textAlign: 'left', cursor: ecriture ? 'pointer' : 'default', color: colors.text.primary, fontSize: '14px', padding: 0 }}>
                  <span aria-hidden="true" style={{ width: '22px', height: '22px', flexShrink: 0, borderRadius: '6px', border: `2px solid ${fait ? colors.accent.success : colors.border.strong}`, background: fait ? colors.accent.success : 'transparent', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 800 }}>{fait ? '✓' : ''}</span>
                  <span style={{ textDecoration: fait ? 'line-through' : 'none', opacity: fait ? 0.6 : 1 }}>{item.label}</span>
                </button>
                <label style={{ position: 'relative', flexShrink: 0, fontSize: '12px', fontWeight: retard ? 700 : 500, color: retard ? colors.accent.red : colors.text.secondary, cursor: ecriture ? 'pointer' : 'default', textAlign: 'right' }}>
                  {item.echeance ? (retard ? `En retard · ${courte(item.echeance)}` : courte(item.echeance)) : (ecriture ? 'Ajouter une date' : '')}
                  {ecriture && (
                    <input type="date" value={item.echeance || ''} onChange={e => onEcheance(sponsor, item, e.target.value)} aria-label={`Échéance : ${item.label}`}
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
                  )}
                </label>
                {item.preuve_url ? (
                  <a href={item.preuve_url} target="_blank" rel="noreferrer" aria-label="Voir la preuve" style={{ color: colors.text.primary, display: 'flex' }}><Icone icone={Camera} taille={18} /></a>
                ) : ecriture && (
                  <label aria-label="Ajouter une preuve" style={{ color: colors.text.secondary, display: 'flex', cursor: 'pointer' }}>
                    <Icone icone={Camera} taille={18} />
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files[0] && onPreuve(sponsor, item, e.target.files[0])} />
                  </label>
                )}
              </div>
            )
          })}
        </Section>
      )}

      {blocEspaceSponsor && <div style={st.card}>{blocEspaceSponsor}</div>}
      {blocEncarts && <div style={st.card}>{blocEncarts}</div>}
      {(blocOffreQr || blocChiffres) && <div style={st.card}>{blocOffreQr}{blocChiffres}</div>}
      {blocVersions}

      <Section titre="Paiements" droite={paiements.length > 0 ? `${paiements.length}` : null}>
        {paiements.length === 0 ? (
          <p style={{ margin: 0, fontSize: '14px', color: colors.text.secondary }}>Aucun paiement enregistré.</p>
        ) : visibles.map((p, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '10px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none' }}>
            <span>
              <span style={{ display: 'block', fontSize: '14px' }}>{p.date ? dateFr(p.date) : 'Date non renseignée'}</span>
              <span style={{ display: 'block', fontSize: '12px', color: colors.text.secondary }}>{[p.mode, p.reference].filter(Boolean).join(' · ')}</span>
            </span>
            <span style={{ fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{euros(Number(p.montant) || 0)}</span>
          </div>
        ))}
        {paiements.length > 3 && (
          <button type="button" onClick={() => setToutVoir(v => !v)}
            style={{ marginTop: '6px', minHeight: '40px', background: 'none', border: 'none', color: colors.text.primary, fontSize: '13px', fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
            {toutVoir ? 'Réduire' : 'Tout voir'}
          </button>
        )}
      </Section>
    </div>
  )
}
