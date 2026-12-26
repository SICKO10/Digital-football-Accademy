import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabase'
import { useSt } from '../../lib/useStFinance'
import { useColors } from '../../lib/theme'
import { GroupeChoix, Barre } from '../club/UiFinance'
import { Etiquette, Jauge } from '../identite'
import { styleMontant, carteStatut } from '../../lib/identiteFinance'
import { styleCarte, styleChiffreHeros, styleBoutonSecondaire, CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { forme } from '../../tokens'
import { Message } from '../categories/UiCategories'
import { Icone } from '../identite'
import { Link2, Camera, Ruler, FileText, CircleCheck, TriangleAlert } from 'lucide-react'
import { useWindowWidth } from '../../hooks/useWindowWidth'
import CatalogueOffres from './CatalogueOffres'
import ValorisationClub from './ValorisationClub'
import StatsSponsors from './StatsSponsors'
import { NavSponsorsMobile, ListePlus, RetourPlus, BoutonAjoutFlottant } from './mobile/NavSponsorsMobile'
import AccueilSponsorsMobile from './mobile/AccueilSponsorsMobile'
import ListeSponsorsMobile from './mobile/ListeSponsorsMobile'
import FicheSponsorMobile from './mobile/FicheSponsorMobile'
import ListeProspectsMobile from './mobile/ListeProspectsMobile'
import { RUBRIQUES_PLUS } from './mobile/rubriquesMobile'
import OffreQrClub from './OffreQrClub'
import Chiffres from '../espaceSponsor/Chiffres'
import DossierCommercialTemplate from './DossierCommercialTemplate'
import { PERMISSION_DEFAULTS } from '../../lib/permissionsClub'
import { retirerAncienFichier } from '../../lib/stockage'

const COULEURS_NIVEAU = [
  { val: '#22c55e', label: 'Vert' },
  { val: '#fbbf24', label: 'Or' },
  { val: '#9ca3af', label: 'Argent' },
  { val: '#b45309', label: 'Bronze' },
  { val: '#3b82f6', label: 'Bleu' },
  { val: '#ef4444', label: 'Rouge' },
]

const MODES_PAIEMENT = ['Virement', 'Chèque', 'Espèces', 'Autre']
const SAISONS = ['2026-2027', '2025-2026', '2024-2025', '2023-2024']

const ROLES_SPONSOR = [
  { val: '', label: '— Non défini —' },
  { val: 'maillot', label: 'Maillot' },
  { val: 'equipementier', label: 'Équipementier' },
  { val: 'partenaire_officiel', label: 'Partenaire officiel' },
  { val: 'fournisseur', label: 'Fournisseur' },
  { val: 'media', label: 'Média' },
  { val: 'naming', label: 'Naming' },
  { val: 'autre', label: 'Autre' },
]
// Les clés Supabase Storage refusent accents/espaces/caractères spéciaux
// ("Invalid key") — les noms de fichiers uploadés par l'utilisateur (ex :
// captures ChatGPT, photos de téléphone) en contiennent presque toujours.
const nomFichierSur = (nom) => nom.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_')

const ROLE_LABEL = (role) => ROLES_SPONSOR.find(r => r.val === role)?.label || 'Autre'

const CONTACT_ROLES = [
  { val: '', label: '— Sélectionner —' },
  { val: 'pdg', label: 'PDG / Directeur Général' },
  { val: 'directeur_marketing', label: 'Directeur Marketing' },
  { val: 'responsable_marketing', label: 'Responsable Marketing' },
  { val: 'responsable_communication', label: 'Responsable Communication' },
  { val: 'secretaire', label: 'Secrétaire' },
  { val: 'comptable', label: 'Comptable' },
  { val: 'autre', label: 'Autre' },
]
const CONTACT_ROLE_LABEL = (role) => CONTACT_ROLES.find(r => r.val === role)?.label || null

// ── CRM prospects (pipeline commercial, avant signature) ─────────────────────
const STATUTS_PROSPECT = [
  { val: 'nouveau', label: 'Nouveau', couleur: '#6b7280' },
  { val: 'contacte', label: 'Contacté', couleur: '#60a5fa' },
  { val: 'proposition', label: 'Proposition envoyée', couleur: '#a78bfa' },
  { val: 'negociation', label: 'Négociation', couleur: '#f59e0b' },
  { val: 'gagne', label: 'Gagné', couleur: '#22c55e' },
  { val: 'perdu', label: 'Perdu', couleur: '#ef4444' },
]
const TYPES_ECHANGE = [
  { val: 'note', label: 'Note' },
  { val: 'appel', label: 'Appel' },
  { val: 'email', label: 'Email' },
  { val: 'rdv', label: 'RDV' },
]


// ── Calculs (fonctions pures, hors composant) ────────────────────────────────
const getMontantRecu = (sponsor) => {
  const paiements = Array.isArray(sponsor.paiements) ? sponsor.paiements : []
  return paiements.reduce((sum, p) => sum + (Number(p.montant) || 0), 0)
}

const getStatutPaiement = (sponsor) => {
  const recu = getMontantRecu(sponsor)
  const total = Number(sponsor.montant_contrat) || 0
  if (total === 0) return { label: 'Non défini', color: '#6b7280' }
  if (recu >= total) return { label: 'Payé', color: '#22c55e' }
  if (recu > 0) return { label: 'Partiel', color: '#f59e0b' }
  if (sponsor.date_fin && new Date(sponsor.date_fin) < new Date()) return { label: 'En retard', color: '#ef4444' }
  return { label: 'En attente', color: '#6b7280' }
}

const getAlerts = (sponsors) => {
  const alerts = []
  const today = new Date()
  const in30days = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000)
  const in7days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
  sponsors.forEach(s => {
    if (s.date_fin) {
      const fin = new Date(s.date_fin)
      if (fin > today && fin < in30days) alerts.push({ type: 'expiration', sponsor: s })
    }
    if (getStatutPaiement(s).label === 'En retard') alerts.push({ type: 'retard', sponsor: s })
    // Anniversaire du partenariat — même jour/mois que la signature, dans les 7 prochains jours.
    if (s.date_signature) {
      const sign = new Date(s.date_signature)
      const anniversaire = new Date(today.getFullYear(), sign.getMonth(), sign.getDate())
      if (anniversaire >= today && anniversaire <= in7days) alerts.push({ type: 'anniversaire', sponsor: s })
    }
    const engagementsEnRetard = (s.contreparties_suivi || []).filter(it => it.statut !== 'fait' && it.echeance && new Date(it.echeance) < today)
    if (engagementsEnRetard.length > 0) alerts.push({ type: 'contrepartie_retard', sponsor: s, nb: engagementsEnRetard.length })
    if (s.demande_renouvellement) alerts.push({ type: 'demande_renouvellement', sponsor: s })
  })
  return alerts
}

// ── Petits composants de présentation ────────────────────────────────────────
function StatutBadge({ statut }) {
  const st = useSt()
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: st.bgRaised, border: `1px solid ${st.border}`, color: st.text, fontSize: '12px', fontWeight: 600, padding: '2px 8px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
      <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: statut.color, flexShrink: 0 }} />
      {statut.label}
    </span>
  )
}

// Bloc « Espace sponsor » d'une fiche : invitation du sponsor à son compte
// gratuit. Les droits sont vérifiés côté serveur ; l'état vient d'un seul
// appel (etats_acces_sponsors) fait par le parent.
const messageErreurAcces = (error) => ({
  ACCES_REFUSE: 'Vous n\'avez pas le droit de gérer l\'accès des sponsors.',
  OUTIL_FERME: 'L\'outil Finances est fermé pour ce club.',
  DEJA_RATTACHEE: 'Cette fiche est déjà rattachée à un compte sponsor.',
  EMAIL_INVALIDE: 'L\'adresse e-mail n\'est pas valide.',
}[error?.message] || error?.details || error?.message || 'Une erreur est survenue.')

const dateCourte = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '')

function messageInvitation(clubNom, entreprise, lien, expireLe) {
  return [
    `Bonjour,`,
    ``,
    `${clubNom || 'Votre club'} vous ouvre l'accès à votre espace sponsor sur Digital Football : votre contrat, vos versements et vos contreparties, au même endroit. C'est gratuit.`,
    ``,
    `Pour ${entreprise}, ouvrez ce lien : ${lien}`,
    `Il est valable jusqu'au ${dateCourte(expireLe)}.`,
    ``,
    `À bientôt.`,
  ].join('\n')
}

function BlocEspaceSponsor({ sponsor, acces, clubNom, onChange }) {
  const st = useSt()
  const [email, setEmail] = useState(sponsor.contact_email || '')
  const [busy, setBusy] = useState(false)

  if (!acces) return null

  const inviter = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('creer_invitation_sponsor', { p_sponsor_id: sponsor.id, p_email: email.trim() })
    setBusy(false)
    if (error) { alert(messageErreurAcces(error)); return }
    await onChange()
  }
  const retirer = async () => {
    const texte = acces.etat === 'rattache'
      ? `Retirer l'accès de ${acces.compte_raison_sociale || 'ce sponsor'} ? La fiche sera détachée de son compte et il devra confirmer de nouveau les termes s'il est ré-invité.`
      : 'Annuler cette invitation ? Le lien ne fonctionnera plus.'
    if (!confirm(texte)) return
    setBusy(true)
    const { error } = await supabase.rpc('retirer_acces_sponsor', { p_sponsor_id: sponsor.id })
    setBusy(false)
    if (error) { alert(messageErreurAcces(error)); return }
    await onChange()
  }

  const lien = acces.jeton ? `${window.location.origin}/sponsor/invitation/${acces.jeton}` : null
  const copier = async () => {
    try { await navigator.clipboard.writeText(lien); alert('Lien copié.') } catch { prompt('Copiez ce lien :', lien) }
  }
  const texte = lien ? messageInvitation(clubNom, sponsor.entreprise, lien, acces.expire_le) : ''
  const objet = `Invitation à votre espace sponsor ${clubNom || ''}`.trim()
  const hrefMail = lien ? `mailto:${acces.email_invite || email.trim()}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(texte)}` : null
  const hrefWhatsApp = lien ? `https://wa.me/?text=${encodeURIComponent(texte)}` : null
  const lienBtn = { ...st.btnSecondary, textDecoration: 'none', display: 'inline-block' }

  return (
    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: `1px solid ${st.border}` }}>
      <p style={st.label}>Espace sponsor</p>

      {acces.etat === 'rattache' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: st.text }}>Rattaché à {acces.compte_raison_sociale || 'un compte sponsor'}</span>
          <span style={{ fontSize: '12px', fontWeight: 700, color: acces.termes_confirmes ? '#22c55e' : '#f59e0b' }}>
            {acces.termes_confirmes ? 'Termes confirmés' : 'Termes à confirmer'}
          </span>
          <button onClick={retirer} disabled={busy} style={st.btn('#ef4444')}>Retirer l'accès</button>
        </div>
      )}

      {acces.etat === 'invite' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <p style={{ margin: 0, fontSize: '13px', color: st.text }}>
            Invitation envoyée à {acces.email_invite}, valable jusqu'au {dateCourte(acces.expire_le)}.
          </p>
          {lien ? (
            <>
              <input readOnly value={lien} onFocus={e => e.target.select()} style={{ ...st.input, fontSize: '12px' }} />
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button onClick={copier} style={st.btn()}>Copier le lien</button>
                <a href={hrefMail} style={lienBtn}>Envoyer par e-mail</a>
                <a href={hrefWhatsApp} target="_blank" rel="noopener noreferrer" style={lienBtn}>Envoyer par WhatsApp</a>
                <button onClick={retirer} disabled={busy} style={st.btn('#ef4444')}>Retirer l'accès</button>
              </div>
            </>
          ) : (
            <p style={{ margin: 0, fontSize: '12px', color: st.textFaint }}>Seuls les membres qui peuvent modifier les sponsors voient le lien.</p>
          )}
        </div>
      )}

      {acces.etat === 'invitation_expiree' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: '#f59e0b' }}>Le lien envoyé à {acces.email_invite} a expiré le {dateCourte(acces.expire_le)}.</span>
          <button onClick={inviter} disabled={busy || !email.trim()} style={st.btn()}>Générer un nouveau lien</button>
        </div>
      )}

      {acces.etat === 'aucun' && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="email" placeholder="E-mail du sponsor" value={email} onChange={e => setEmail(e.target.value)} style={{ ...st.input, flex: 1, minWidth: '200px' }} />
          <button onClick={inviter} disabled={busy || !email.trim()} style={st.btn()}>Donner accès à l'espace sponsor</button>
        </div>
      )}
      {(acces.etat === 'invitation_expiree') && (
        <input type="email" placeholder="E-mail du sponsor" value={email} onChange={e => setEmail(e.target.value)} style={{ ...st.input, marginTop: '8px' }} />
      )}
    </div>
  )
}

function SponsorCard({ sponsor, onEdit, onDelete, onAjouterPaiement, onToggleStatutContrepartie, onEcheanceContrepartie, onUploadPreuve, onRenouveler, onCopierLien, acces, clubNom, onChangeAcces, offreQr, onChangeOffreQr, readOnly = false }) {
  const st = useSt()
  const niveau = sponsor.niveaux_partenariat
  const recu = getMontantRecu(sponsor)
  const total = Number(sponsor.montant_contrat) || 0
  const pct = total > 0 ? Math.min(100, Math.round((recu / total) * 100)) : 0
  const statut = getStatutPaiement(sponsor)
  const engagements = sponsor.contreparties_suivi || []
  const finProche = sponsor.date_fin && new Date(sponsor.date_fin) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  return (
    <div style={st.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <p style={{ margin: 0, fontWeight: 800, fontSize: '16px' }}>{sponsor.entreprise}</p>
            {niveau && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: st.bgRaised, border: `1px solid ${st.border}`, color: st.text, fontSize: '12px', fontWeight: 600, padding: '2px 8px', borderRadius: '4px' }}><span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: niveau.couleur, flexShrink: 0 }} />{niveau.nom}</span>
            )}
            <StatutBadge statut={statut} />
            {sponsor.role && (
              <span style={{ fontSize: '11px', background: st.bgRaised, border: `1px solid ${st.border}`, borderRadius: '4px', padding: '2px 8px', color: st.textDim }}>
                {ROLE_LABEL(sponsor.role)}
              </span>
            )}
          </div>
          {(sponsor.contact_nom || sponsor.contact_email) && (
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: st.textFaint }}>
              {[sponsor.contact_nom, CONTACT_ROLE_LABEL(sponsor.contact_role), sponsor.contact_email].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {!readOnly && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={() => onCopierLien(sponsor)} style={st.btn()}><Icone icone={Link2} taille={14} /> Lien partenaire</button>
            <button onClick={() => onAjouterPaiement(sponsor)} style={st.btn('#60a5fa')}>+ Paiement</button>
            <button onClick={() => onEdit(sponsor)} style={st.btnSecondary}>Modifier</button>
            <button onClick={() => onDelete(sponsor)} style={st.btn('#ef4444')}>Supprimer</button>
          </div>
        )}
      </div>
      {sponsor.demande_renouvellement && (
        <div style={{ background: st.bgRaised, boxShadow: 'inset 3px 0 0 #f59e0b', borderRadius: '6px', padding: '8px 12px 8px 15px', marginBottom: '10px', color: st.text, fontSize: '13px', fontWeight: 700 }}>
          ↻ Le partenaire a demandé un renouvellement
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '10px' }}>
        <div>
          <p style={st.label}>Contrat</p>
          <p style={{ margin: 0, fontWeight: 700 }}>{total.toLocaleString('fr-FR')} €</p>
        </div>
        <div>
          <p style={st.label}>Reçu</p>
          <p style={{ margin: 0, fontFamily: st.police.titre, fontWeight: 700, fontSize: '20px', color: st.text, fontVariantNumeric: 'tabular-nums' }}>{recu.toLocaleString('fr-FR')} €</p>
        </div>
        <div>
          <p style={st.label}>Reste</p>
          <p style={{ margin: 0, fontWeight: 700, color: total - recu > 0 ? '#f59e0b' : st.textFaint }}>{Math.max(0, total - recu).toLocaleString('fr-FR')} €</p>
        </div>
      </div>

      <div style={{ background: st.bgRaised, borderRadius: '6px', height: '6px', overflow: 'hidden', marginBottom: '10px' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: statut.color }} />
      </div>

      {sponsor.date_fin && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
          <p style={{ margin: 0, fontSize: '12px', color: st.textFaint }}>Fin de contrat : {new Date(sponsor.date_fin).toLocaleDateString('fr-FR')}</p>
          {finProche && !readOnly && (
            <button onClick={() => onRenouveler(sponsor)} style={st.btn('#f59e0b')}>↻ Proposer un renouvellement</button>
          )}
        </div>
      )}

      {engagements.length > 0 && (
        <div>
          <p style={st.label}>Contreparties</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {engagements.map(item => {
              const enRetard = item.statut !== 'fait' && item.echeance && new Date(item.echeance) < new Date()
              return (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button onClick={() => !readOnly && onToggleStatutContrepartie(sponsor, item)} disabled={readOnly}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', color: item.statut === 'fait' ? '#22c55e' : enRetard ? '#ef4444' : st.textFaint, cursor: readOnly ? 'default' : 'pointer', fontSize: '13px', padding: '2px 0', textAlign: 'left', flex: 1, minWidth: '160px' }}>
                    <span>{item.statut === 'fait' ? '✓' : '○'}</span> {item.label}
                  </button>
                  {!readOnly && (
                    <input type="date" value={item.echeance || ''} onChange={e => onEcheanceContrepartie(sponsor, item, e.target.value)}
                      style={{ ...st.input, width: '130px', padding: '4px 8px', fontSize: '11px' }} />
                  )}
                  {item.preuve_url ? (
                    <a href={item.preuve_url} target="_blank" rel="noreferrer" style={{ fontSize: '13px', color: st.text, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'underline' }}><Icone icone={Camera} taille={14} /> Voir la preuve</a>
                  ) : !readOnly && (
                    <label style={{ fontSize: '11px', color: st.textFaint, cursor: 'pointer', textDecoration: 'underline' }}>
                      <Icone icone={Camera} taille={14} /> Ajouter une preuve
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files[0] && onUploadPreuve(sponsor, item, e.target.files[0])} />
                    </label>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
      {!readOnly && <BlocEspaceSponsor sponsor={sponsor} acces={acces} clubNom={clubNom} onChange={onChangeAcces} />}
      {!readOnly && <OffreQrClub offre={offreQr} onChange={onChangeOffreQr} />}
      <ChiffresClub sponsorId={sponsor.id} peutExporter={!readOnly} />
    </div>
  )
}

// Chiffres des achats en caisse d'un sponsor : mêmes valeurs que dans l'espace sponsor
// (même fonction en base). Chargés seulement à l'ouverture, pour ne pas lancer un
// appel par fiche. L'export est réservé au droit d'édition.
function ChiffresClub({ sponsorId, peutExporter }) {
  const st = useSt()
  const [ouvert, setOuvert] = useState(false)
  return (
    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: `1px solid ${st.border}` }}>
      <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert} style={{ ...st.btnSecondary, minHeight: '44px' }}>
        {ouvert ? 'Masquer les chiffres des achats en caisse' : 'Voir les chiffres des achats en caisse'}
      </button>
      {ouvert && <div style={{ marginTop: '12px' }}><Chiffres sponsorId={sponsorId} peutExporter={peutExporter} /></div>}
    </div>
  )
}

function NiveauCard({ niveau, nbSponsors, montantTotal, onEdit, onDelete, readOnly = false }) {
  const st = useSt()
  return (
    <div style={{ ...st.card, borderTop: `3px solid ${niveau.couleur}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
        <div>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '15px', color: niveau.couleur }}>{niveau.nom}</p>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: st.textFaint }}>{Number(niveau.montant_annuel || 0).toLocaleString('fr-FR')} € / an indicatif</p>
        </div>
        {!readOnly && (
          <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
            <button onClick={() => onEdit(niveau)} style={st.btnSecondary}>Modifier</button>
            <button onClick={() => onDelete(niveau)} style={st.btn('#ef4444')}>Supprimer</button>
          </div>
        )}
      </div>
      {niveau.contreparties?.length > 0 && (
        <ul style={{ margin: '10px 0 0', paddingLeft: '18px', color: st.textDim, fontSize: '12px' }}>
          {niveau.contreparties.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
      )}
      <p style={{ margin: '10px 0 0', fontSize: '11px', color: st.textFaint }}>{nbSponsors} sponsor{nbSponsors > 1 ? 's' : ''} · {montantTotal.toLocaleString('fr-FR')} € cette saison</p>
    </div>
  )
}

// ── Modales (composants module-level : évite le remount/perte de focus) ─────
function ModalSponsor({ sponsor, niveaux, onClose, onSave, onAjouterDocument, onSupprimerDocument, onAjouterLogo, onAjouterBanniere, saving, accentColor = '#4ade80' }) {
  const st = useSt()
  const isMobile = useWindowWidth() < 768
  const [form, setForm] = useState(() => ({
    entreprise: sponsor?.entreprise || '',
    contact_nom: sponsor?.contact_nom || '',
    contact_role: sponsor?.contact_role || '',
    role: sponsor?.role || '',
    contact_email: sponsor?.contact_email || '',
    contact_telephone: sponsor?.contact_telephone || '',
    niveau_id: sponsor?.niveau_id || '',
    montant_contrat: sponsor?.montant_contrat != null ? String(sponsor.montant_contrat) : '',
    date_signature: sponsor?.date_signature || '',
    date_fin: sponsor?.date_fin || '',
    notes: sponsor?.notes || '',
    lien_url: sponsor?.lien_url || '',
    afficher_bandeau: sponsor?.afficher_bandeau || false,
  }))

  const champ = (key, value) => setForm(f => ({ ...f, [key]: value }))

  const changerNiveau = (niveauId) => {
    const niveau = niveaux.find(n => n.id === niveauId)
    setForm(f => ({
      ...f,
      niveau_id: niveauId,
      montant_contrat: (!f.montant_contrat && niveau) ? String(niveau.montant_annuel || '') : f.montant_contrat,
    }))
  }

  const valide = form.entreprise.trim().length > 0

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
      <div onClick={e => e.stopPropagation()} style={{ background: st.modalBg, border: `1px solid ${st.modalBorder}`, borderRadius: '6px', width: '100%', maxWidth: '520px', padding: '24px', margin: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '16px' }}>{sponsor ? 'Modifier le sponsor' : 'Nouveau sponsor'}</p>
          <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', color: st.textFaint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={st.label}>Entreprise *</label>
            <input style={st.input} value={form.entreprise} onChange={e => champ('entreprise', e.target.value)} />
          </div>
          <div>
            <label style={st.label}>Type de partenariat</label>
            <select style={st.input} value={form.role} onChange={e => champ('role', e.target.value)}>
              {ROLES_SPONSOR.map(r => <option key={r.val} value={r.val}>{r.label}</option>)}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Contact — nom</label>
              <input style={st.input} value={form.contact_nom} onChange={e => champ('contact_nom', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Contact — téléphone</label>
              <input style={st.input} value={form.contact_telephone} onChange={e => champ('contact_telephone', e.target.value)} />
            </div>
          </div>
          <div>
            <label style={st.label}>Contact — email</label>
            <input style={st.input} type="email" value={form.contact_email} onChange={e => champ('contact_email', e.target.value)} />
          </div>
          <div>
            <label style={st.label}>Contact — rôle</label>
            <select style={st.input} value={form.contact_role} onChange={e => champ('contact_role', e.target.value)}>
              {CONTACT_ROLES.map(r => <option key={r.val} value={r.val}>{r.label}</option>)}
            </select>
          </div>
          <div>
            <label style={st.label}>Niveau de partenariat</label>
            <select style={st.input} value={form.niveau_id} onChange={e => changerNiveau(e.target.value)}>
              <option value="">— Aucun —</option>
              {niveaux.map(n => <option key={n.id} value={n.id}>{n.nom}</option>)}
            </select>
          </div>
          <div>
            <label style={st.label}>Montant du contrat (€)</label>
            <input style={st.input} type="number" min="0" step="0.01" value={form.montant_contrat} onChange={e => champ('montant_contrat', e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Date de signature</label>
              <input style={st.input} type="date" value={form.date_signature} onChange={e => champ('date_signature', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Date de fin</label>
              <input style={st.input} type="date" value={form.date_fin} onChange={e => champ('date_fin', e.target.value)} />
            </div>
          </div>

          <div>
            <label style={st.label}>Notes</label>
            <textarea style={{ ...st.input, resize: 'vertical', fontFamily: 'inherit' }} rows={3} value={form.notes} onChange={e => champ('notes', e.target.value)} />
          </div>

          <div style={{ borderTop: `1px solid ${st.modalBorder}`, paddingTop: '12px', marginTop: '4px' }}>
            <label style={{ ...st.label, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.afficher_bandeau} onChange={e => champ('afficher_bandeau', e.target.checked)} />
              Afficher dans le bandeau "Nos partenaires" sur les dashboards
            </label>
          </div>
          {form.afficher_bandeau && (
            <>
              <div>
                <label style={st.label}>Lien du site sponsor (optionnel)</label>
                <input style={st.input} value={form.lien_url} onChange={e => champ('lien_url', e.target.value)} placeholder="https://..." />
              </div>
              {sponsor && (
                <>
                  <div>
                    <label style={st.label}>Logo affiché dans le bandeau</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {sponsor.logo_url && <img src={sponsor.logo_url} alt="" style={{ height: '28px', maxWidth: '80px', objectFit: 'contain' }} />}
                      <label style={{ fontSize: '12px', color: st.textFaint, cursor: 'pointer', textDecoration: 'underline' }}>
                        {sponsor.logo_url ? 'Changer le logo' : '+ Ajouter un logo'}
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files[0] && onAjouterLogo(sponsor, e.target.files[0])} />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label style={st.label}>Bannière large (optionnelle — prend le pas sur le logo dans le bandeau)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {sponsor.banniere_url && <img src={sponsor.banniere_url} alt="" style={{ height: '28px', maxWidth: '160px', objectFit: 'contain' }} />}
                      <label style={{ fontSize: '12px', color: st.textFaint, cursor: 'pointer', textDecoration: 'underline' }}>
                        {sponsor.banniere_url ? 'Changer la bannière' : '+ Ajouter une bannière'}
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files[0] && onAjouterBanniere(sponsor, e.target.files[0])} />
                      </label>
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: '11px', color: st.textFaint }}>
                      <Icone icone={Ruler} taille={14} style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: '4px' }} />Format recommandé : 1200 × 80 px — JPEG ou WebP, fond transparent possible. Ratio paysage obligatoire (min. 8:1). Taille max conseillée : 200 Ko.
                    </p>
                  </div>
                </>
              )}
              {!sponsor && (
                <p style={{ margin: 0, fontSize: '11px', color: st.textFaint }}>Le logo et la bannière pourront être ajoutés après la création du sponsor.</p>
              )}
            </>
          )}

          {sponsor && (
            <div>
              <label style={st.label}>Documents (contrat, facture...) — visibles par le partenaire</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
                {(sponsor.documents || []).map((d, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: st.bgRaised, borderRadius: '6px', padding: '6px 10px' }}>
                    <a href={d.url} target="_blank" rel="noreferrer" style={{ color: st.text, fontSize: '13px', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Icone icone={FileText} taille={14} /> {d.label}</a>
                    <button onClick={() => onSupprimerDocument(sponsor, i)} style={{ background: 'none', border: 'none', color: st.text, textDecoration: 'underline', cursor: 'pointer', fontSize: '16px' }}>×</button>
                  </div>
                ))}
              </div>
              <label style={{ fontSize: '12px', color: st.textFaint, cursor: 'pointer', textDecoration: 'underline' }}>
                + Ajouter un document
                <input type="file" style={{ display: 'none' }} onChange={e => e.target.files[0] && onAjouterDocument(sponsor, e.target.files[0])} />
              </label>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button onClick={() => onSave(form)} disabled={!valide || saving} style={{ ...st.btnSolid(accentColor), flex: 1, opacity: (!valide || saving) ? 0.5 : 1 }}>
            {saving ? 'Enregistrement...' : sponsor ? 'Enregistrer' : 'Créer le sponsor'}
          </button>
          <button onClick={onClose} style={st.btnSecondary}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

function ModalPaiement({ sponsor, onClose, onSave, saving }) {
  const st = useSt()
  const [montant, setMontant] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [mode, setMode] = useState(MODES_PAIEMENT[0])
  const [reference, setReference] = useState('')

  const valide = Number(montant) > 0

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
      <div onClick={e => e.stopPropagation()} style={{ background: st.modalBg, border: `1px solid ${st.modalBorder}`, borderRadius: '6px', width: '100%', maxWidth: '400px', padding: '24px', margin: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '16px' }}>Ajouter un paiement — {sponsor.entreprise}</p>
          <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', color: st.textFaint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={st.label}>Montant (€)</label>
            <input style={st.input} type="number" min="0" step="0.01" value={montant} onChange={e => setMontant(e.target.value)} autoFocus />
          </div>
          <div>
            <label style={st.label}>Date du paiement</label>
            <input style={st.input} type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <label style={st.label}>Mode</label>
            <select style={st.input} value={mode} onChange={e => setMode(e.target.value)}>
              {MODES_PAIEMENT.map(m => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label style={st.label}>Référence (optionnel)</label>
            <input style={st.input} value={reference} onChange={e => setReference(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button
            onClick={() => onSave({ montant: Number(montant), date, mode, reference: reference || null, id: Date.now() })}
            disabled={!valide || saving} style={{ ...st.btnSolid('#60a5fa'), flex: 1, opacity: (!valide || saving) ? 0.5 : 1 }}>
            {saving ? 'Enregistrement...' : 'Ajouter le paiement'}
          </button>
          <button onClick={onClose} style={st.btnSecondary}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

function ModalNiveau({ niveau, suggestionsContreparties = [], onClose, onSave, saving, accentColor = '#4ade80' }) {
  const st = useSt()
  const [nom, setNom] = useState(niveau?.nom || '')
  const [montantAnnuel, setMontantAnnuel] = useState(niveau?.montant_annuel != null ? String(niveau.montant_annuel) : '')
  const [couleur, setCouleur] = useState(niveau?.couleur || COULEURS_NIVEAU[0].val)
  const [contreparties, setContreparties] = useState(niveau?.contreparties || [])
  const [nouvelleContrepartie, setNouvelleContrepartie] = useState('')

  const ajouterContrepartie = () => {
    const val = nouvelleContrepartie.trim()
    if (!val) return
    setContreparties(c => [...c, val])
    setNouvelleContrepartie('')
  }
  const supprimerContrepartie = (i) => setContreparties(c => c.filter((_, j) => j !== i))

  const valide = nom.trim().length > 0

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
      <div onClick={e => e.stopPropagation()} style={{ background: st.modalBg, border: `1px solid ${st.modalBorder}`, borderRadius: '6px', width: '100%', maxWidth: '440px', padding: '24px', margin: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '16px' }}>{niveau ? 'Modifier le niveau' : 'Nouveau niveau'}</p>
          <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', color: st.textFaint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={st.label}>Nom * (ex: Partenaire Or)</label>
            <input style={st.input} value={nom} onChange={e => setNom(e.target.value)} />
          </div>
          <div>
            <label style={st.label}>Montant annuel indicatif (€)</label>
            <input style={st.input} type="number" min="0" step="0.01" value={montantAnnuel} onChange={e => setMontantAnnuel(e.target.value)} />
          </div>
          <div>
            <label style={st.label}>Couleur</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              {COULEURS_NIVEAU.map(c => (
                <button key={c.val} onClick={() => setCouleur(c.val)} title={c.label}
                  style={{ width: '28px', height: '28px', borderRadius: '50%', background: c.val, border: couleur === c.val ? `2px solid ${st.text}` : `1px solid ${st.borderStrong}`, cursor: 'pointer' }} />
              ))}
            </div>
          </div>
          <div>
            <label style={st.label}>Contreparties</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '8px' }}>
              {contreparties.map((c, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: st.bgRaised, borderRadius: '6px', padding: '6px 10px' }}>
                  <span style={{ flex: 1, fontSize: '13px', color: st.textDim }}>{c}</span>
                  <button onClick={() => supprimerContrepartie(i)} aria-label="Supprimer cette contrepartie" style={{ background: 'none', border: 'none', color: st.textDim, cursor: 'pointer' }}>✕</button>
                </div>
              ))}
            </div>
            {/* Liste déroulante des prestations déjà utilisées sur d'autres niveaux de
                ce club (niveaux_partenariat.contreparties, dédupliquées) — en choisir
                une l'ajoute directement à ce niveau sans avoir à la retaper. Elle
                reste disponible pour être réutilisée sur n'importe quel autre niveau
                (retirée uniquement de CETTE liste tant qu'elle est déjà dans ce
                niveau, jamais supprimée de la liste globale). */}
            {suggestionsContreparties.filter(c => !contreparties.includes(c)).length > 0 && (
              <select style={{ ...st.input, marginBottom: '8px' }} value=""
                onChange={e => { if (e.target.value) { setContreparties(c => [...c, e.target.value]) } }}>
                <option value="">— Choisir une prestation existante —</option>
                {suggestionsContreparties.filter(c => !contreparties.includes(c)).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <div style={{ display: 'flex', gap: '8px' }}>
              <input style={st.input} placeholder="Ou saisir une nouvelle prestation" value={nouvelleContrepartie}
                onChange={e => setNouvelleContrepartie(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ajouterContrepartie() } }} />
              <button onClick={ajouterContrepartie} style={st.btnSecondary}>+ Ajouter</button>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button
            onClick={() => onSave({ nom: nom.trim(), montant_annuel: Number(montantAnnuel) || 0, couleur, contreparties })}
            disabled={!valide || saving} style={{ ...st.btnSolid(accentColor), flex: 1, opacity: (!valide || saving) ? 0.5 : 1 }}>
            {saving ? 'Enregistrement...' : niveau ? 'Enregistrer' : 'Créer le niveau'}
          </button>
          <button onClick={onClose} style={st.btnSecondary}>Annuler</button>
        </div>
      </div>
    </div>
  )
}

// Fiche prospect complète : édition des infos + statut/pipeline + historique
// des échanges + conversion en sponsor signé une fois gagné. Un seul modal
// plutôt qu'un modal liste + un modal détail séparés, pour rester simple.
// readOnly : consultation seule (droit de lecture sans droit d'édition sur
// les sponsors du club) — champs désactivés, historique visible, aucune
// action d'écriture proposée.
function ModalProspect({ prospect, echanges, onClose, onSave, onDelete, onAjouterEchange, onConvertir, onGenererDossier, saving, accentColor = '#4ade80', readOnly = false }) {
  const st = useSt()
  const isMobile = useWindowWidth() < 768
  const [form, setForm] = useState(() => ({
    nom_entreprise: prospect?.nom_entreprise || '',
    secteur: prospect?.secteur || '',
    adresse: prospect?.adresse || '',
    ville: prospect?.ville || '',
    contact_nom: prospect?.contact_nom || '',
    contact_fonction: prospect?.contact_fonction || '',
    contact_email: prospect?.contact_email || '',
    contact_telephone: prospect?.contact_telephone || '',
    recommande_par: prospect?.recommande_par || '',
    interets: prospect?.interets || '',
    equipe_interessee: prospect?.equipe_interessee || '',
    budget_estime: prospect?.budget_estime != null ? String(prospect.budget_estime) : '',
    montant_potentiel: prospect?.montant_potentiel != null ? String(prospect.montant_potentiel) : '',
    probabilite: prospect?.probabilite ?? 20,
    statut: prospect?.statut || 'nouveau',
    responsable: prospect?.responsable || '',
    prochaine_action: prospect?.prochaine_action || '',
    date_relance: prospect?.date_relance || '',
    offre_proposee: prospect?.offre_proposee || '',
    motif_refus: prospect?.motif_refus || '',
    relance_saison_suivante: prospect?.relance_saison_suivante || false,
  }))
  const [nouvelEchange, setNouvelEchange] = useState('')
  const [typeEchange, setTypeEchange] = useState('note')

  const champ = (key, value) => setForm(f => ({ ...f, [key]: value }))
  const valide = form.nom_entreprise.trim().length > 0

  // Le champ n'est vidé que si l'échange a réellement été enregistré.
  const ajouterEchange = async () => {
    if (!nouvelEchange.trim()) return
    if (await onAjouterEchange(prospect.id, typeEchange, nouvelEchange.trim())) setNouvelEchange('')
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
      <div onClick={e => e.stopPropagation()} style={{ background: st.modalBg, border: `1px solid ${st.modalBorder}`, borderRadius: '6px', width: '100%', maxWidth: '640px', padding: '24px', margin: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '16px' }}>{readOnly ? 'Prospect (consultation)' : prospect ? 'Modifier le prospect' : 'Nouveau prospect'}</p>
          <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', color: st.textFaint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
        </div>

        <fieldset disabled={readOnly} style={{ border: 'none', margin: 0, padding: 0, minWidth: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '2fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Entreprise *</label>
              <input style={st.input} value={form.nom_entreprise} onChange={e => champ('nom_entreprise', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Secteur</label>
              <input style={st.input} value={form.secteur} onChange={e => champ('secteur', e.target.value)} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Adresse</label>
              <input style={st.input} value={form.adresse} onChange={e => champ('adresse', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Ville / zone</label>
              <input style={st.input} value={form.ville} onChange={e => champ('ville', e.target.value)} />
            </div>
          </div>

          <div style={{ height: 1, background: st.border, margin: '4px 0' }} />

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Contact — nom</label>
              <input style={st.input} value={form.contact_nom} onChange={e => champ('contact_nom', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Contact — fonction</label>
              <input style={st.input} value={form.contact_fonction} onChange={e => champ('contact_fonction', e.target.value)} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Contact — email</label>
              <input style={st.input} type="email" value={form.contact_email} onChange={e => champ('contact_email', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Contact — téléphone</label>
              <input style={st.input} value={form.contact_telephone} onChange={e => champ('contact_telephone', e.target.value)} />
            </div>
          </div>
          <div>
            <label style={st.label}>Recommandé par</label>
            <input style={st.input} value={form.recommande_par} onChange={e => champ('recommande_par', e.target.value)} />
          </div>

          <div style={{ height: 1, background: st.border, margin: '4px 0' }} />

          <div>
            <label style={st.label}>Statut</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {STATUTS_PROSPECT.map(s => (
                <button key={s.val} onClick={() => champ('statut', s.val)} style={{ padding: '6px 12px', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 700, fontSize: '12px', background: form.statut === s.val ? s.couleur : st.bgRaised, color: form.statut === s.val ? '#000' : st.textFaint }}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {form.statut === 'perdu' && (
            <div>
              <label style={st.label}>Motif du refus</label>
              <input style={st.input} value={form.motif_refus} onChange={e => champ('motif_refus', e.target.value)} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: st.textDim, marginTop: '8px', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.relance_saison_suivante} onChange={e => champ('relance_saison_suivante', e.target.checked)} />
                À relancer la saison prochaine
              </label>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Budget estimé (€)</label>
              <input style={st.input} type="number" min="0" step="0.01" value={form.budget_estime} onChange={e => champ('budget_estime', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Montant potentiel (€)</label>
              <input style={st.input} type="number" min="0" step="0.01" value={form.montant_potentiel} onChange={e => champ('montant_potentiel', e.target.value)} />
            </div>
          </div>
          <div>
            <label style={st.label}>Probabilité de signature — {form.probabilite}%</label>
            <input type="range" min="0" max="100" step="10" value={form.probabilite} onChange={e => champ('probabilite', Number(e.target.value))} style={{ width: '100%' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Équipe / projet intéressant</label>
              <input style={st.input} value={form.equipe_interessee} onChange={e => champ('equipe_interessee', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Responsable commercial</label>
              <input style={st.input} value={form.responsable} onChange={e => champ('responsable', e.target.value)} />
            </div>
          </div>
          <div>
            <label style={st.label}>Intérêts identifiés</label>
            <input style={st.input} value={form.interets} onChange={e => champ('interets', e.target.value)} />
          </div>
          <div>
            <label style={st.label}>Offre proposée</label>
            <input style={st.input} value={form.offre_proposee} onChange={e => champ('offre_proposee', e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={st.label}>Prochaine action</label>
              <input style={st.input} value={form.prochaine_action} onChange={e => champ('prochaine_action', e.target.value)} />
            </div>
            <div>
              <label style={st.label}>Date de relance</label>
              <input style={st.input} type="date" value={form.date_relance} onChange={e => champ('date_relance', e.target.value)} />
            </div>
          </div>

          {prospect && (
            <>
              <div style={{ height: 1, background: st.border, margin: '4px 0' }} />
              <div>
                <label style={st.label}>Historique des échanges</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px', maxHeight: '160px', overflowY: 'auto' }}>
                  {(echanges || []).length === 0 ? (
                    <p style={{ color: st.textGhost, fontSize: '12px', fontStyle: 'italic', margin: 0 }}>Aucun échange enregistré.</p>
                  ) : echanges.map(e => (
                    <div key={e.id} style={{ background: st.bgRaised, borderRadius: '6px', padding: '8px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: st.textFaint, marginBottom: '2px' }}>
                        <span>{TYPES_ECHANGE.find(t => t.val === e.type)?.label || e.type}</span>
                        <span>{new Date(e.created_at).toLocaleDateString('fr-FR')}</span>
                      </div>
                      <div style={{ fontSize: '13px', color: st.textDim }}>{e.contenu}</div>
                    </div>
                  ))}
                </div>
                {!readOnly && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select style={{ ...st.input, width: 'auto' }} value={typeEchange} onChange={e => setTypeEchange(e.target.value)}>
                      {TYPES_ECHANGE.map(t => <option key={t.val} value={t.val}>{t.label}</option>)}
                    </select>
                    <input style={{ ...st.input, flex: 1 }} placeholder="Ajouter une note..." value={nouvelEchange}
                      onChange={e => setNouvelEchange(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') ajouterEchange() }} />
                    <button onClick={ajouterEchange} style={st.btnSecondary}>Ajouter</button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        </fieldset>

        {prospect && (
          <button onClick={() => onGenererDossier(prospect)} style={{ ...st.btnSecondary, marginTop: '16px', width: '100%' }}>
            <Icone icone={FileText} /> Générer un dossier commercial personnalisé
          </button>
        )}

        {!readOnly && prospect && form.statut === 'gagne' && !prospect.sponsor_id && (
          <div style={{ background: accentColor + '15', border: `1px solid ${accentColor}40`, borderRadius: '6px', padding: '12px 14px', marginTop: '16px' }}>
            <p style={{ margin: '0 0 8px', fontSize: '13px', color: st.text, fontWeight: 700 }}>Prospect gagné !</p>
            <button onClick={() => onConvertir(prospect)} style={st.btnSolid(accentColor)}>Créer la fiche sponsor signé</button>
          </div>
        )}
        {prospect?.sponsor_id && (
          <p style={{ color: st.text, fontSize: '13px', fontWeight: 700, marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}><span style={{ display: 'inline-flex', color: '#22c55e' }}><Icone icone={CircleCheck} taille={16} /></span> Converti en sponsor signé</p>
        )}

        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          {!readOnly && (
            <button onClick={() => onSave(form)} disabled={!valide || saving} style={{ ...st.btnSolid(accentColor), flex: 1, opacity: (!valide || saving) ? 0.5 : 1 }}>
              {saving ? 'Enregistrement...' : prospect ? 'Enregistrer' : 'Créer le prospect'}
            </button>
          )}
          {!readOnly && prospect && <button onClick={() => onDelete(prospect.id)} style={{ ...st.btnSecondary, borderColor: '#ef4444' }}>Supprimer</button>}
          <button onClick={onClose} style={readOnly ? { ...st.btnSecondary, flex: 1 } : st.btnSecondary}>{readOnly ? 'Fermer' : 'Annuler'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Composant principal ──────────────────────────────────────────────────────
// ── Droits sur les prospects ──
// États : 'chargement' (pas encore connu), 'base' (réponse de
// sponsors_peut_acceder, la fonction qu'utilisent les policies de la phase
// 3b), 'compat' (fonction pas encore déployée — phase 1 absente — : même
// règle recalculée ici), 'erreur' (vérification impossible). Seuls 'base' et
// 'compat' peuvent accorder un droit ; 'chargement' et 'erreur' n'accordent
// jamais l'édition.
const DROITS_INCONNUS = { etat: 'chargement', lecture: false, edition: false }

const fonctionAbsente = (err) => err?.code === 'PGRST202' || err?.code === '42883'

// Compatibilité avant la phase 1 : même règle que sponsors_peut_acceder —
// compte club de plan 'club' ; staff 'president' ; sinon ligne
// role_permissions('sponsors') (lecture = can_view, édition = can_view ET
// can_edit) ; sinon PERMISSION_DEFAULTS.sponsors. Rôle NULL : aucun droit
// (jamais traité comme président).
async function calculerDroitsCompat(clubId, userId) {
  const erreur = (e) => ({ etat: 'erreur', lecture: false, edition: false, message: e.message })
  const droits = (lecture, edition) => ({ etat: 'compat', lecture, edition })
  if (userId === clubId) {
    const { data, error } = await supabase.from('profiles').select('plan').eq('id', clubId).maybeSingle()
    if (error) return erreur(error)
    return data?.plan === 'club' ? droits(true, true) : droits(false, false)
  }
  const { data: staff, error } = await supabase.from('staff_club').select('role').eq('club_id', clubId).eq('user_id', userId).maybeSingle()
  if (error) return erreur(error)
  if (!staff || !staff.role) return droits(false, false)
  if (staff.role === 'president') return droits(true, true)
  const { data: ligne, error: errLigne } = await supabase.from('role_permissions').select('can_view, can_edit')
    .eq('club_id', clubId).eq('role', staff.role).eq('section', 'sponsors').maybeSingle()
  if (errLigne) return erreur(errLigne)
  if (ligne) return droits(!!ligne.can_view, !!(ligne.can_view && ligne.can_edit))
  const parDefaut = (PERMISSION_DEFAULTS.sponsors || []).includes(staff.role)
  return droits(parDefaut, parDefaut)
}

async function chargerDroitsProspects(clubId, userId) {
  const [lecture, edition] = await Promise.all([
    supabase.rpc('sponsors_peut_acceder', { p_club_id: clubId, p_edition: false }),
    supabase.rpc('sponsors_peut_acceder', { p_club_id: clubId, p_edition: true }),
  ])
  const err = lecture.error || edition.error
  if (!err) return { etat: 'base', lecture: lecture.data === true, edition: edition.data === true }
  if (fonctionAbsente(lecture.error) && fonctionAbsente(edition.error)) return calculerDroitsCompat(clubId, userId)
  return { etat: 'erreur', lecture: false, edition: false, message: err.message }
}

export default function GestionSponsors({ clubId, saison, readOnly = false, accentColor = '#4ade80' }) {
  const st = useSt()
  const colors = useColors()
  const isMobile = useWindowWidth() < 768
  const [vue, setVue] = useState('dashboard')
  const [ficheId, setFicheId] = useState(null) // mobile : sponsor ouvert en plein écran
  const [saisonActive, setSaisonActive] = useState(saison)
  const [niveaux, setNiveaux] = useState([])
  const [sponsors, setSponsors] = useState([])
  const [offresQr, setOffresQr] = useState({}) // sponsor_id -> offre QR (lecture seule exclue)
  const [etatsAcces, setEtatsAcces] = useState({}) // sponsor_id -> état d'accès à l'espace sponsor
  const [clubNom, setClubNom] = useState('')
  const [loading, setLoading] = useState(true)
  const [tableMissing, setTableMissing] = useState(false)
  const [modalSponsor, setModalSponsor] = useState(null) // null | 'new' | sponsor
  const [modalNiveau, setModalNiveau] = useState(null) // null | 'new' | niveau
  const [modalPaiement, setModalPaiement] = useState(null) // null | sponsor
  const [saving, setSaving] = useState(false)
  const [triSponsors, setTriSponsors] = useState('defaut')
  // ── CRM prospects (pipeline, indépendant de la saison) ──
  const [prospects, setProspects] = useState([])
  const [modalProspect, setModalProspect] = useState(null) // null | 'new' | prospect
  const [echangesProspect, setEchangesProspect] = useState([])
  // ── Dossier commercial (PDF personnalisé) ──
  const [modalDossier, setModalDossier] = useState(null) // null | prospect
  const [clubInfoDossier, setClubInfoDossier] = useState(null)
  const [valorisationDossier, setValorisationDossier] = useState(null)
  const [offresDossier, setOffresDossier] = useState([])
  const [offresSelectionnees, setOffresSelectionnees] = useState([])
  const [logoProspectDossier, setLogoProspectDossier] = useState(null)
  const [dossierLoading, setDossierLoading] = useState(false)
  const pdfDossierRef = useRef(null)
  // Droits sur les prospects (cf. chargerDroitsProspects) pour le couple
  // (club, utilisateur connecté). Le prop readOnly (canEditSection côté
  // DashboardClub) traite un rôle staff NULL comme président : il peut
  // seulement RESTREINDRE, jamais accorder.
  // Le résultat est mémorisé avec sa clé club:utilisateur ; tant que la clé
  // ne correspond pas au couple courant (changement de club, de compte,
  // déconnexion), les droits valent DROITS_INCONNUS — aucun droit précédent
  // n'est réutilisé.
  const conversionEnCoursRef = useRef(false)
  const [sessionUserId, setSessionUserId] = useState(undefined)
  const [droitsProspectsMemo, setDroitsProspectsMemo] = useState(null)
  useEffect(() => {
    const { data: abonnement } = supabase.auth.onAuthStateChange((_evenement, session) => {
      setSessionUserId(session?.user?.id ?? null)
    })
    return () => abonnement.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!clubId || !sessionUserId) return
    let annule = false
    const cle = `${clubId}:${sessionUserId}`
    chargerDroitsProspects(clubId, sessionUserId)
      .catch(e => ({ etat: 'erreur', lecture: false, edition: false, message: e?.message }))
      .then(resultat => { if (!annule) setDroitsProspectsMemo({ ...resultat, cle }) })
    return () => { annule = true }
  }, [clubId, sessionUserId])
  const cleDroitsCourante = clubId && sessionUserId ? `${clubId}:${sessionUserId}` : null
  const droitsProspects = droitsProspectsMemo && droitsProspectsMemo.cle === cleDroitsCourante ? droitsProspectsMemo : DROITS_INCONNUS
  const prospectsLectureSeule = readOnly || droitsProspects.edition !== true

  // Un seul appel pour toutes les fiches du club. En cas d'échec (fonction absente,
  // droit refusé), le bloc « Espace sponsor » reste simplement masqué.
  const chargerAccesSponsors = async () => {
    const [{ data, error }, { data: profilClub }] = await Promise.all([
      supabase.rpc('etats_acces_sponsors', { p_club_id: clubId }),
      supabase.from('profiles').select('club').eq('id', clubId).maybeSingle(),
    ])
    setClubNom(profilClub?.club || '')
    if (error) { setEtatsAcces({}); return }
    setEtatsAcces(Object.fromEntries((data || []).map(l => [l.sponsor_id, l])))
  }

  // Une seule lecture pour toutes les offres QR du club. Refusée ou absente : le bloc reste masqué.
  const chargerOffresQr = async () => {
    const { data, error } = await supabase.rpc('offres_qr_club', { p_club_id: clubId })
    if (error) { setOffresQr({}); return }
    setOffresQr(Object.fromEntries((data || []).map(l => [l.sponsor_id, l])))
  }

  const loadData = async () => {
    setLoading(true)
    const [{ data: niv, error: errNiv }, { data: spon, error: errSpon }] = await Promise.all([
      supabase.from('niveaux_partenariat').select('*').eq('club_id', clubId).order('ordre'),
      supabase.from('sponsors').select('*, niveaux_partenariat(nom, couleur, contreparties)').eq('club_id', clubId).eq('saison', saisonActive),
    ])
    if (!readOnly) { chargerAccesSponsors(); chargerOffresQr() }
    if (errNiv?.code === '42P01' || errSpon?.code === '42P01') {
      setTableMissing(true)
      setLoading(false)
      return
    }
    setTableMissing(false)
    setNiveaux(niv || [])
    setSponsors(spon || [])
    setLoading(false)
  }

  const loadProspects = async () => {
    const { data } = await supabase.from('prospects_sponsors').select('*').eq('club_id', clubId).order('created_at', { ascending: false })
    setProspects(data || [])
  }

  useEffect(() => { if (clubId) loadData() }, [clubId, saisonActive])
  useEffect(() => { if (clubId) loadProspects() }, [clubId])

  // ── CRUD prospects ──
  const sauvegarderProspect = async (form) => {
    if (prospectsLectureSeule) return
    setSaving(true)
    const estEdition = modalProspect && modalProspect !== 'new'
    const payload = {
      club_id: clubId,
      nom_entreprise: form.nom_entreprise.trim(),
      secteur: form.secteur || null,
      adresse: form.adresse || null,
      ville: form.ville || null,
      contact_nom: form.contact_nom || null,
      contact_fonction: form.contact_fonction || null,
      contact_email: form.contact_email || null,
      contact_telephone: form.contact_telephone || null,
      recommande_par: form.recommande_par || null,
      interets: form.interets || null,
      equipe_interessee: form.equipe_interessee || null,
      budget_estime: form.budget_estime ? Number(form.budget_estime) : null,
      montant_potentiel: form.montant_potentiel ? Number(form.montant_potentiel) : null,
      probabilite: form.probabilite,
      statut: form.statut,
      responsable: form.responsable || null,
      prochaine_action: form.prochaine_action || null,
      date_relance: form.date_relance || null,
      offre_proposee: form.offre_proposee || null,
      motif_refus: form.motif_refus || null,
      relance_saison_suivante: form.relance_saison_suivante,
      updated_at: new Date().toISOString(),
    }
    const { data, error } = estEdition
      ? await supabase.from('prospects_sponsors').update(payload).eq('id', modalProspect.id).select().single()
      : await supabase.from('prospects_sponsors').insert(payload).select().single()
    setSaving(false)
    // .single() renvoie déjà une erreur si la RLS masque la ligne (0 ligne
    // modifiée) ; !data couvre le cas restant, sans fermer le modal.
    if (error || !data) { alert('Erreur : ' + (error?.message || 'prospect non enregistré')); return }
    setModalProspect(null)
    setProspects(prev => estEdition ? prev.map(p => (p.id === data.id ? data : p)) : [data, ...prev])
  }

  const supprimerProspect = async (id) => {
    if (prospectsLectureSeule) return
    if (!confirm('Supprimer ce prospect ?')) return
    // .select('id') : la RLS ne lève pas d'erreur quand elle masque la ligne,
    // elle supprime simplement 0 ligne — seul le résultat permet de savoir.
    const { data, error } = await supabase.from('prospects_sponsors').delete().eq('id', id).select('id')
    if (error) { alert('Erreur : ' + error.message); return }
    if (!data || data.length === 0) { alert('Suppression non effectuée : droits insuffisants ou prospect déjà supprimé.'); return }
    setProspects(prev => prev.filter(p => p.id !== id))
    setModalProspect(null)
  }

  const ouvrirProspect = async (prospect) => {
    setModalProspect(prospect)
    const { data } = await supabase.from('prospects_echanges').select('*').eq('prospect_id', prospect.id).order('created_at', { ascending: false })
    setEchangesProspect(data || [])
  }

  // Renvoie true seulement si l'échange est réellement enregistré (le modal
  // ne vide la saisie que dans ce cas).
  const ajouterEchangeProspect = async (prospectId, type, contenu) => {
    if (prospectsLectureSeule) return false
    const { data, error } = await supabase.from('prospects_echanges').insert({ prospect_id: prospectId, type, contenu }).select().single()
    if (error || !data) { alert('Erreur : ' + (error?.message || 'échange non enregistré')); return false }
    setEchangesProspect(prev => [data, ...prev])
    return true
  }

  // Dossier commercial personnalisé — charge la valorisation du club et son
  // catalogue d'offres actives, pour laisser le club choisir lesquelles
  // recommander à ce prospect précis avant de générer le PDF.
  const ouvrirDossier = async (prospect) => {
    setModalDossier(prospect)
    setOffresSelectionnees([])
    setLogoProspectDossier(null)
    const [{ data: club }, { data: valo }, { data: off }] = await Promise.all([
      supabase.from('profiles').select('club, avatar_url, couleur_principale, couleur_secondaire').eq('id', clubId).maybeSingle(),
      supabase.from('club_valorisation').select('*').eq('club_id', clubId).maybeSingle(),
      supabase.from('offres_sponsoring').select('*').eq('club_id', clubId).eq('actif', true).order('prix', { ascending: false }),
    ])
    setClubInfoDossier(club || null)
    setValorisationDossier(valo || null)
    setOffresDossier(off || [])
  }

  const handleLogoProspect = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onloadend = () => setLogoProspectDossier(reader.result)
    reader.readAsDataURL(file)
  }

  const genererDossierPDF = async () => {
    if (!pdfDossierRef.current || !modalDossier) return
    setDossierLoading(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const canvas = await html2canvas(pdfDossierRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff', width: 1200 })
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const imgWidth = pageWidth
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      const imgData = canvas.toDataURL('image/png')
      let heightLeft = imgHeight
      let position = 0
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight
      while (heightLeft > 0) {
        position -= pageHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }
      pdf.save(`dossier-commercial-${modalDossier.nom_entreprise.replace(/\s+/g, '-')}.pdf`)
      setModalDossier(null)
    } catch (e) {
      console.error('Erreur génération dossier commercial:', e)
      alert('Erreur lors de la génération du PDF.')
    } finally {
      setDossierLoading(false)
    }
  }

  // Convertit un prospect gagné en ligne réelle de la table sponsors (celle
  // gérée par l'onglet "Sponsors" pour le suivi post-signature) — le prospect
  // reste dans le pipeline (statut "gagne") mais pointe désormais vers sa
  // fiche sponsor via sponsor_id, pour ne pas le proposer deux fois.
  //
  // Sans transaction côté client (création de la fiche puis lien = deux
  // requêtes), la conversion est rendue rejouable sans doublon :
  //   1. l'état RÉEL du prospect est relu : déjà lié => rien n'est créé ;
  //   2. une fiche du même club, de la même saison et au même nom
  //      d'entreprise, liée à aucun prospect (reste d'un essai interrompu),
  //      est réutilisée après confirmation au lieu d'en créer une seconde ;
  //   3. le lien n'est posé que si le prospect n'en a toujours pas
  //      (sponsor_id IS NULL) : deux essais ne peuvent pas lier deux fiches ;
  //   4. un verrou empêche deux conversions simultanées depuis cet écran.
  // L'atomicité complète demande une fonction SQL transactionnelle :
  // proposition séparée, supabase_sponsors_phase3c_conversion_rpc.sql.
  const convertirEnSponsor = async (prospect) => {
    if (prospectsLectureSeule || conversionEnCoursRef.current) return
    conversionEnCoursRef.current = true
    const terminer = () => { setModalProspect(null); setVue('sponsors') }
    try {
      const { data: actuel, error: errActuel } = await supabase.from('prospects_sponsors').select('id, sponsor_id').eq('id', prospect.id).maybeSingle()
      if (errActuel) { alert('Erreur : ' + errActuel.message); return }
      if (!actuel) { alert('Prospect introuvable ou inaccessible.'); return }
      if (actuel.sponsor_id) {
        setProspects(prev => prev.map(p => (p.id === prospect.id ? { ...p, sponsor_id: actuel.sponsor_id } : p)))
        alert('Ce prospect est déjà converti : aucune nouvelle fiche créée.')
        terminer()
        return
      }

      const { data: candidats, error: errCandidats } = await supabase.from('sponsors').select('*')
        .eq('club_id', clubId).eq('saison', saisonActive).eq('entreprise', prospect.nom_entreprise)
      if (errCandidats) { alert('Erreur : ' + errCandidats.message); return }
      let fiche = null
      if (candidats && candidats.length > 0) {
        const { data: dejaLies, error: errLies } = await supabase.from('prospects_sponsors').select('sponsor_id')
          .in('sponsor_id', candidats.map(c => c.id))
        if (errLies) { alert('Erreur : ' + errLies.message); return }
        const idsLies = new Set((dejaLies || []).map(l => l.sponsor_id))
        const libres = candidats.filter(c => !idsLies.has(c.id))
        if (libres.length > 1) {
          alert(`Plusieurs fiches sponsor « ${prospect.nom_entreprise} » sans prospect lié existent déjà pour la saison ${saisonActive}. Supprime les doublons dans l'onglet Sponsors avant de convertir.`)
          return
        }
        if (libres.length === 1) {
          if (!confirm(`Une fiche sponsor « ${prospect.nom_entreprise} » existe déjà pour la saison ${saisonActive}, sans prospect lié (conversion précédente interrompue ?). La lier à ce prospect au lieu d'en créer une nouvelle ?`)) return
          fiche = libres[0]
        }
      }

      if (!fiche) {
        const { data, error } = await supabase.from('sponsors').insert({
          club_id: clubId,
          saison: saisonActive,
          entreprise: prospect.nom_entreprise,
          contact_nom: prospect.contact_nom || null,
          contact_role: prospect.contact_fonction || null,
          contact_email: prospect.contact_email || null,
          contact_telephone: prospect.contact_telephone || null,
          montant_contrat: prospect.montant_potentiel || 0,
          notes: prospect.interets || null,
          paiements: [],
        }).select().single()
        if (error || !data) { alert('Erreur : ' + (error?.message || 'fiche sponsor non créée')); return }
        fiche = data
        setSponsors(prev => [...prev, data])
      }

      const { data: lien, error: errLien } = await supabase.from('prospects_sponsors').update({ sponsor_id: fiche.id })
        .eq('id', prospect.id).is('sponsor_id', null).select('id')
      if (errLien || !lien || lien.length === 0) {
        alert('La fiche sponsor existe, mais le lien avec le prospect n\'a pas pu être enregistré'
          + (errLien ? ' : ' + errLien.message : ' (prospect déjà lié entre-temps ou droits insuffisants).')
          + ' Un nouvel essai réutilisera cette fiche au lieu d\'en créer une autre.')
        terminer()
        return
      }
      setProspects(prev => prev.map(p => (p.id === prospect.id ? { ...p, sponsor_id: fiche.id } : p)))
      terminer()
    } finally {
      conversionEnCoursRef.current = false
    }
  }

  // ── CRUD sponsors ──
  const sauvegarderSponsor = async (form) => {
    setSaving(true)
    const estEdition = modalSponsor && modalSponsor !== 'new'
    const payload = {
      club_id: clubId,
      saison: saisonActive,
      entreprise: form.entreprise.trim(),
      contact_nom: form.contact_nom || null,
      contact_role: form.contact_role || null,
      role: form.role || null,
      contact_email: form.contact_email || null,
      contact_telephone: form.contact_telephone || null,
      niveau_id: form.niveau_id || null,
      montant_contrat: Number(form.montant_contrat) || 0,
      date_signature: form.date_signature || null,
      date_fin: form.date_fin || null,
      notes: form.notes || null,
      lien_url: form.lien_url || null,
      afficher_bandeau: !!form.afficher_bandeau,
    }
    // Nouveau sponsor rattaché à un niveau : pré-remplit contreparties_suivi
    // (tableau structuré avec échéance/statut/preuve) depuis les contreparties
    // du niveau, pour ne pas resaisir la liste à la main.
    if (!estEdition && form.niveau_id) {
      const niveau = niveaux.find(n => n.id === form.niveau_id)
      payload.contreparties_suivi = (niveau?.contreparties || []).map(label => ({
        id: crypto.randomUUID(), label, echeance: null, statut: 'a_faire', preuve_url: null,
      }))
    }
    // ModalSponsor garde son propre état de formulaire local (initialisé depuis
    // le sponsor passé en prop) — fermer la modale avant confirmation de
    // l'écriture perdrait la saisie en cas d'erreur, donc pas de fermeture
    // optimiste ici. En revanche .select().single() sur l'écriture elle-même
    // évite le rechargement complet (loadData) qui suivait : la ligne locale
    // se met à jour directement avec la vraie donnée renvoyée par Supabase.
    const { data, error } = estEdition
      ? await supabase.from('sponsors').update(payload).eq('id', modalSponsor.id).select('*, niveaux_partenariat(nom, couleur, contreparties)').single()
      : await supabase.from('sponsors').insert({ ...payload, paiements: [] }).select('*, niveaux_partenariat(nom, couleur, contreparties)').single()
    setSaving(false)
    if (error) { alert('Erreur : ' + error.message); return }
    if (!data) { setModalSponsor(null); await loadData(); return }
    setSponsors(prev => estEdition ? prev.map(s => (s.id === data.id ? data : s)) : [...prev, data])
    // Création : on garde la modale ouverte en mode édition (sponsor = data,
    // plus 'new') plutôt que de la fermer — l'upload du logo et des documents
    // (ModalSponsor) n'apparaît que si `sponsor` existe déjà (besoin de son id
    // pour le chemin de stockage), donc invisible tant que la création n'est
    // pas passée par là. Sans ça, il fallait valider une première fois puis
    // rouvrir en modification pour voir ces options apparaître.
    setModalSponsor(estEdition ? null : data)
  }

  // Duplique un sponsor en fin de contrat vers la saison suivante — pas de
  // signature auto (le club renégocie), juste une proposition pré-remplie
  // pour éviter de ressaisir contact/niveau/contreparties à chaque saison.
  const proposerRenouvellement = async (sponsor) => {
    const idxSaison = SAISONS.indexOf(sponsor.saison)
    const saisonSuivante = idxSaison > 0 ? SAISONS[idxSaison - 1] : SAISONS[0]
    if (!confirm(`Créer une proposition de renouvellement de "${sponsor.entreprise}" pour la saison ${saisonSuivante} ?`)) return
    const { data, error } = await supabase.from('sponsors').insert({
      club_id: clubId,
      saison: saisonSuivante,
      entreprise: sponsor.entreprise,
      contact_nom: sponsor.contact_nom,
      contact_role: sponsor.contact_role,
      role: sponsor.role,
      contact_email: sponsor.contact_email,
      contact_telephone: sponsor.contact_telephone,
      niveau_id: sponsor.niveau_id,
      montant_contrat: sponsor.montant_contrat,
      notes: `Renouvellement proposé depuis ${sponsor.saison}.`,
      paiements: [],
    }).select('*, niveaux_partenariat(nom, couleur, contreparties)').single()
    if (error) { alert('Erreur : ' + error.message); return }
    alert(`Proposition créée pour la saison ${saisonSuivante} — passe sur cette saison pour la retrouver et la compléter.`)
    if (saisonSuivante === saisonActive) setSponsors(prev => [...prev, data])
  }

  const supprimerSponsor = async (sponsor) => {
    if (!confirm(`Supprimer le sponsor "${sponsor.entreprise}" ?`)) return
    const { error } = await supabase.from('sponsors').delete().eq('id', sponsor.id)
    if (error) { alert('Erreur : ' + error.message); return }
    await loadData()
  }

  // Contrat/facture visibles ensuite dans le portail partenaire (sponsor.documents).
  // Bucket "documents" déjà utilisé ailleurs dans l'app, policies ouvertes aux
  // utilisateurs connectés.
  const ajouterDocumentSponsor = async (sponsor, file) => {
    const label = prompt('Nom du document (ex : Contrat 2026-2027, Facture n°42)', file.name)
    if (!label) return
    const path = `sponsors/${sponsor.id}/${Date.now()}_${nomFichierSur(file.name)}`
    const { error: uploadError } = await supabase.storage.from('documents').upload(path, file, { upsert: true })
    if (uploadError) { alert('Erreur upload : ' + uploadError.message); return }
    const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path)
    const nouveaux = [...(sponsor.documents || []), { label, url: urlData.publicUrl }]
    const { error } = await supabase.from('sponsors').update({ documents: nouveaux }).eq('id', sponsor.id)
    if (error) { alert('Erreur : ' + error.message); return }
    setSponsors(prev => prev.map(s => (s.id === sponsor.id ? { ...s, documents: nouveaux } : s)))
    setModalSponsor(prev => (prev && prev !== 'new' && prev.id === sponsor.id) ? { ...prev, documents: nouveaux } : prev)
  }

  // Logo affiché dans le bandeau public — même bucket "documents" que les
  // contrats/factures (déjà ouvert aux utilisateurs connectés), un seul
  // fichier par sponsor donc pas de tableau comme pour documents[].
  const ajouterLogoSponsor = async (sponsor, file) => {
    const path = `sponsors/${sponsor.id}/logo_${Date.now()}_${nomFichierSur(file.name)}`
    const { error: uploadError } = await supabase.storage.from('documents').upload(path, file, { upsert: true })
    if (uploadError) { alert('Erreur upload : ' + uploadError.message); return }
    const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path)
    const { error } = await supabase.from('sponsors').update({ logo_url: urlData.publicUrl }).eq('id', sponsor.id)
    if (error) { alert('Erreur : ' + error.message); return }
    retirerAncienFichier('documents', sponsor.logo_url, path, `sponsors/${sponsor.id}/logo_`)
    setSponsors(prev => prev.map(s => (s.id === sponsor.id ? { ...s, logo_url: urlData.publicUrl } : s)))
    setModalSponsor(prev => (prev && prev !== 'new' && prev.id === sponsor.id) ? { ...prev, logo_url: urlData.publicUrl } : prev)
  }

  // Bannière large — même logique que le logo, prend le pas dessus dans
  // SponsorsBar.jsx quand les deux sont renseignés (cf. supabase_sponsors_banniere.sql).
  const ajouterBanniereSponsor = async (sponsor, file) => {
    const path = `sponsors/${sponsor.id}/banniere_${Date.now()}_${nomFichierSur(file.name)}`
    const { error: uploadError } = await supabase.storage.from('documents').upload(path, file, { upsert: true })
    if (uploadError) { alert('Erreur upload : ' + uploadError.message); return }
    const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path)
    const { error } = await supabase.from('sponsors').update({ banniere_url: urlData.publicUrl }).eq('id', sponsor.id)
    if (error) { alert('Erreur : ' + error.message); return }
    retirerAncienFichier('documents', sponsor.banniere_url, path, `sponsors/${sponsor.id}/banniere_`)
    setSponsors(prev => prev.map(s => (s.id === sponsor.id ? { ...s, banniere_url: urlData.publicUrl } : s)))
    setModalSponsor(prev => (prev && prev !== 'new' && prev.id === sponsor.id) ? { ...prev, banniere_url: urlData.publicUrl } : prev)
  }

  const supprimerDocumentSponsor = async (sponsor, index) => {
    const nouveaux = (sponsor.documents || []).filter((_, i) => i !== index)
    const { error } = await supabase.from('sponsors').update({ documents: nouveaux }).eq('id', sponsor.id)
    if (error) { alert('Erreur : ' + error.message); return }
    setSponsors(prev => prev.map(s => (s.id === sponsor.id ? { ...s, documents: nouveaux } : s)))
    setModalSponsor(prev => (prev && prev !== 'new' && prev.id === sponsor.id) ? { ...prev, documents: nouveaux } : prev)
  }

  const copierLienPartenaire = async (sponsor) => {
    const lien = `${window.location.origin}/partenaire/${sponsor.acces_token}`
    try {
      await navigator.clipboard.writeText(lien)
      alert('Lien copié ! Il donne accès en lecture seule à son contrat, ses contreparties et ses documents — à envoyer directement au partenaire.')
    } catch {
      prompt('Copie ce lien à envoyer au partenaire :', lien)
    }
  }

  const ajouterPaiement = async (paiement) => {
    if (!modalPaiement) return
    setSaving(true)
    const nouveauxPaiements = [...(modalPaiement.paiements || []), paiement]
    const { error } = await supabase.from('sponsors').update({ paiements: nouveauxPaiements }).eq('id', modalPaiement.id)
    setSaving(false)
    if (error) { alert('Erreur : ' + error.message); return }
    setModalPaiement(null)
    setSponsors(prev => prev.map(s => (s.id === modalPaiement.id ? { ...s, paiements: nouveauxPaiements } : s)))
  }

  // Met à jour un seul élément du tableau contreparties_suivi (statut,
  // échéance ou preuve) sans toucher aux autres — optimiste puis persisté.
  const majContrepartieSuivi = async (sponsor, itemId, patch) => {
    const actuelles = sponsor.contreparties_suivi || []
    const nouvelles = actuelles.map(it => (it.id === itemId ? { ...it, ...patch } : it))
    setSponsors(prev => prev.map(s => (s.id === sponsor.id ? { ...s, contreparties_suivi: nouvelles } : s)))
    const { error } = await supabase.from('sponsors').update({ contreparties_suivi: nouvelles }).eq('id', sponsor.id)
    if (error) {
      alert('Erreur : ' + error.message)
      setSponsors(prev => prev.map(s => (s.id === sponsor.id ? { ...s, contreparties_suivi: actuelles } : s)))
      return false
    }
    return true
  }

  const toggleStatutContrepartie = (sponsor, item) => {
    majContrepartieSuivi(sponsor, item.id, { statut: item.statut === 'fait' ? 'a_faire' : 'fait' })
  }

  // Photo du panneau/maillot installé ou capture d'une publication — même
  // bucket "proofs" que le suivi de préparation physique (déjà en place,
  // policies ouvertes aux utilisateurs connectés).
  const uploaderPreuveContrepartie = async (sponsor, item, file) => {
    const ext = file.name.split('.').pop()
    const path = `sponsors/${sponsor.id}/${item.id}_${Date.now()}.${ext}`
    const { error: uploadError } = await supabase.storage.from('proofs').upload(path, file, { upsert: true })
    if (uploadError) { alert('Erreur upload : ' + uploadError.message); return }
    const { data: urlData } = supabase.storage.from('proofs').getPublicUrl(path)
    if (await majContrepartieSuivi(sponsor, item.id, { preuve_url: urlData.publicUrl })) {
      retirerAncienFichier('proofs', item.preuve_url, path, `sponsors/${sponsor.id}/${item.id}_`)
    }
  }

  // ── CRUD niveaux ──
  const sauvegarderNiveau = async (form) => {
    setSaving(true)
    const estEdition = modalNiveau && modalNiveau !== 'new'
    const { data, error } = estEdition
      ? await supabase.from('niveaux_partenariat').update(form).eq('id', modalNiveau.id).select().single()
      : await supabase.from('niveaux_partenariat').insert({ club_id: clubId, ordre: niveaux.length, ...form }).select().single()
    setSaving(false)
    if (error) { alert('Erreur : ' + error.message); return }
    setModalNiveau(null)
    if (data) {
      setNiveaux(prev => estEdition ? prev.map(n => (n.id === data.id ? data : n)) : [...prev, data])
    } else {
      await loadData()
    }
  }

  const supprimerNiveau = async (niveau) => {
    if (!confirm(`Supprimer le niveau "${niveau.nom}" ? Les sponsors qui y sont rattachés le perdront (mais resteront).`)) return
    const { error } = await supabase.from('niveaux_partenariat').delete().eq('id', niveau.id)
    if (error) { alert('Erreur : ' + error.message); return }
    await loadData()
  }

  const exporterRapport = () => {
    const header = ['Entreprise', 'Niveau', 'Contrat (€)', 'Reçu (€)', 'Reste (€)', 'Statut']
    const rows = sponsors.map(s => {
      const recu = getMontantRecu(s)
      const total = Number(s.montant_contrat) || 0
      return [s.entreprise, s.niveaux_partenariat?.nom || '', total, recu, Math.max(0, total - recu), getStatutPaiement(s).label]
    })
    const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sponsors_${saisonActive}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const relancerSponsors = () => {
    const impayes = sponsors.filter(s => getStatutPaiement(s).label !== 'Payé' && s.contact_email)
    if (impayes.length === 0) { alert('Aucun sponsor à relancer.'); return }
    window.location.href = `mailto:?bcc=${impayes.map(s => s.contact_email).join(',')}&subject=${encodeURIComponent('Rappel de paiement — partenariat')}`
  }

  if (tableMissing) {
    return (
      <Message ton="alerte">
        Les tables <code>sponsors</code> et <code>niveaux_partenariat</code> n'existent pas encore en base — exécute la migration SQL dans Supabase avant d'utiliser cette rubrique.
      </Message>
    )
  }

  if (loading) return <p style={{ color: st.textGhost, fontSize: '13px' }}>Chargement...</p>

  // Tri/filtre appliqué uniquement à l'affichage de l'onglet "Sponsors" — ne
  // touche ni les KPI ni le dashboard, calculés sur `sponsors` en entier.
  const sponsorsAffiches = (() => {
    if (triSponsors === 'date_fin') {
      return [...sponsors].sort((a, b) => {
        if (!a.date_fin) return 1
        if (!b.date_fin) return -1
        return new Date(a.date_fin) - new Date(b.date_fin)
      })
    }
    if (triSponsors === 'montant') {
      return [...sponsors].sort((a, b) => (Number(b.montant_contrat) || 0) - (Number(a.montant_contrat) || 0))
    }
    if (triSponsors === 'impayes') {
      return sponsors.filter(s => getStatutPaiement(s).label !== 'Payé')
    }
    return sponsors
  })()

  const alerts = getAlerts(sponsors)
  const budgetTotal = sponsors.reduce((s, sp) => s + (Number(sp.montant_contrat) || 0), 0)
  const encaisse = sponsors.reduce((s, sp) => s + getMontantRecu(sp), 0)
  const restant = Math.max(0, budgetTotal - encaisse)

  return (
    <div>
      {isMobile && (
        <NavSponsorsMobile vue={vue} onChoisir={(v) => { setFicheId(null); setVue(v) }} saison={saisonActive} saisons={SAISONS} onSaison={setSaisonActive} nbProspects={prospects.length} />
      )}
      {isMobile && RUBRIQUES_PLUS.some(r => r.id === vue) && (
        <RetourPlus onRetour={() => setVue('plus')} titre={RUBRIQUES_PLUS.find(r => r.id === vue).label} />
      )}
      {isMobile && vue === 'plus' && <ListePlus onChoisir={setVue} />}
      {!isMobile && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '1.25rem' }}>
        <GroupeChoix libelle="Rubriques sponsors" valeur={vue} onChoisir={setVue}
          choix={[
            { id: 'dashboard', label: 'Tableau de bord' },
            { id: 'prospects', label: `Prospects${prospects.length ? ` (${prospects.length})` : ''}` },
            { id: 'sponsors', label: 'Sponsors' },
            { id: 'contreparties', label: 'Contreparties' },
            { id: 'niveaux', label: 'Niveaux' },
            { id: 'offres', label: 'Offres' },
            { id: 'valorisation', label: 'Valorisation' },
            { id: 'stats', label: 'Statistiques' },
          ]} />
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {vue === 'prospects' ? (
            !prospectsLectureSeule && <button onClick={() => setModalProspect('new')} style={st.btnSolid(accentColor)}>+ Nouveau prospect</button>
          ) : ['offres', 'valorisation', 'stats'].includes(vue) ? null : (
            <>
              <select style={{ ...st.input, width: 'auto' }} value={saisonActive} onChange={e => setSaisonActive(e.target.value)}>
                {SAISONS.map(s => <option key={s}>{s}</option>)}
              </select>
              {!readOnly && vue !== 'contreparties' && (
                <button onClick={() => setModalSponsor('new')} style={st.btnSolid(accentColor)}>+ Ajouter un sponsor</button>
              )}
            </>
          )}
        </div>
      </div>}

      {vue === 'dashboard' && isMobile && (
        <AccueilSponsorsMobile
          clubId={clubId} sponsors={sponsors} prospects={prospects} prospectsVisibles={droitsProspects.lecture === true}
          alertes={alerts} budgetTotal={budgetTotal} encaisse={encaisse} getRecu={getMontantRecu} readOnly={readOnly}
          onOuvrirSponsor={(sp) => { setFicheId(sp.id); setVue('sponsors') }} onPaiement={setModalPaiement}
          onOuvrirProspect={(p) => { setVue('prospects'); ouvrirProspect(p) }} onVoirStats={() => setVue('stats')} />
      )}

      {vue === 'dashboard' && !isMobile && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px', marginBottom: '1.5rem' }}>
            <div style={{ ...styleCarte(colors), padding: '16px 16px 16px 19px', boxShadow: `inset ${forme.lisere} 0 0 ${colors.accent.brand}` }}>
              <Etiquette as="p">Sponsors actifs</Etiquette>
              <p style={{ ...styleChiffreHeros(colors, 36), margin: '10px 0 0' }}>{sponsors.length}</p>
            </div>
            <div style={{ ...styleCarte(colors), padding: '16px' }}>
              <Etiquette as="p">Budget total</Etiquette>
              <p style={{ ...styleChiffreHeros(colors, 36), margin: '10px 0 0' }}>{budgetTotal.toLocaleString('fr-FR')}<span style={{ fontSize: '0.55em', fontWeight: 600 }}>{'\u00A0'}€</span></p>
            </div>
            <div style={carteStatut(colors, colors.accent.success)}>
              <Etiquette as="p">Encaissé</Etiquette>
              <p style={{ ...styleChiffreHeros(colors, 36), margin: '10px 0 10px' }}>{encaisse.toLocaleString('fr-FR')}<span style={{ fontSize: '0.55em', fontWeight: 600 }}>{'\u00A0'}€</span></p>
              <Barre part={budgetTotal > 0 ? encaisse / budgetTotal * 100 : 0} couleur={colors.accent.success} />
            </div>
            <div style={carteStatut(colors, colors.accent.amber)}>
              <Etiquette as="p">Restant à recevoir</Etiquette>
              <p style={{ ...styleChiffreHeros(colors, 36), margin: '10px 0 10px' }}>{restant.toLocaleString('fr-FR')}<span style={{ fontSize: '0.55em', fontWeight: 600 }}>{'\u00A0'}€</span></p>
              <Barre part={budgetTotal > 0 ? restant / budgetTotal * 100 : 0} couleur={colors.accent.amber} />
            </div>
          </div>

          {alerts.length > 0 && (
            <Message ton="alerte" style={{ marginBottom: '1.5rem' }}>
              <p style={{ margin: '0 0 8px', fontWeight: 700 }}>Alertes</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {alerts.map((a, i) => (
                  <p key={i} style={{ margin: 0, fontSize: '14px', color: st.textDim }}>
                    {a.type === 'expiration' && `Contrat ${a.sponsor.entreprise} expire dans moins de 30 jours`}
                    {a.type === 'retard' && `Paiement en retard — ${a.sponsor.entreprise}`}
                    {a.type === 'anniversaire' && `Anniversaire du partenariat avec ${a.sponsor.entreprise} cette semaine`}
                    {a.type === 'contrepartie_retard' && `${a.nb} contrepartie${a.nb > 1 ? 's' : ''} en retard — ${a.sponsor.entreprise}`}
                    {a.type === 'demande_renouvellement' && `↻ ${a.sponsor.entreprise} a demandé un renouvellement`}
                  </p>
                ))}
              </div>
            </Message>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 340px', gap: '20px', alignItems: 'start' }}>

            {/* Colonne gauche : niveaux + derniers sponsors */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {niveaux.length > 0 && (
                <div style={st.card}>
                  <Etiquette as="p" style={{ marginBottom: '14px' }}>Répartition par niveau</Etiquette>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {niveaux.map(n => {
                      const sponsorsNiveau = sponsors.filter(s => s.niveau_id === n.id)
                      const montant = sponsorsNiveau.reduce((s, sp) => s + (Number(sp.montant_contrat) || 0), 0)
                      const encaisseNiveau = sponsorsNiveau.reduce((s, sp) => s + getMontantRecu(sp), 0)
                      return (
                        <div key={n.id} style={{ padding: '12px 16px 12px 19px', borderRadius: '6px', background: st.bgRaised, boxShadow: `inset ${forme.lisere} 0 0 ${n.couleur}` }}>
                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '6px' }}>
                            <span style={{ color: st.text, fontWeight: 700, fontSize: '15px' }}>{n.nom}</span>
                            <span style={styleMontant(colors, 20)}>{montant.toLocaleString('fr-FR')} €</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '13px', color: st.textDim }}>
                            <span>{sponsorsNiveau.length} sponsor{sponsorsNiveau.length > 1 ? 's' : ''}</span>
                            <span>{encaisseNiveau.toLocaleString('fr-FR')} € encaissé</span>
                          </div>
                          <Barre part={montant > 0 ? encaisseNiveau / montant * 100 : 0} couleur={n.couleur} />
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div style={st.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <Etiquette as="p">Derniers sponsors</Etiquette>
                  <button type="button" onClick={() => setVue('sponsors')} style={{ color: st.text, background: 'none', border: 'none', fontSize: '13px', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px' }}>Voir tous</button>
                </div>
                {sponsors.length === 0 ? (
                  <p style={{ color: st.textDim, fontSize: '14px', margin: 0 }}>Aucun sponsor pour l'instant.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[...sponsors].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5).map(s => (
                      <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '6px', background: st.bgRaised }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ margin: 0, fontWeight: 600, fontSize: '15px' }}>{s.entreprise}</p>
                          {s.niveaux_partenariat?.nom && <p style={{ margin: '2px 0 0', fontSize: '13px', color: st.textDim }}>{s.niveaux_partenariat.nom}</p>}
                        </div>
                        <span style={{ ...styleMontant(colors, 18), flexShrink: 0 }}>{getMontantRecu(s).toLocaleString('fr-FR')} €</span>
                        <StatutBadge statut={getStatutPaiement(s)} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Colonne droite : objectif + actions rapides */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              <div style={st.card}>
                <Etiquette as="p" style={{ marginBottom: '14px' }}>Objectif saison</Etiquette>
                <Jauge hauteur={10} pourcentages legende={false}
                  segments={[{ libelle: 'Encaissé', valeur: Math.min(encaisse, budgetTotal), couleur: colors.accent.success }, { libelle: 'Restant', valeur: Math.max(0, budgetTotal - encaisse), couleur: colors.border.default }]} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '10px' }}>
                  <span style={{ color: st.textDim, fontSize: '14px' }}>{encaisse.toLocaleString('fr-FR')} € / {budgetTotal.toLocaleString('fr-FR')} €</span>
                  <span style={styleMontant(colors, 20)}>{budgetTotal > 0 ? Math.round(encaisse / budgetTotal * 100) : 0} %</span>
                </div>
                <p style={{ color: st.textDim, fontSize: '13px', marginTop: '10px', marginBottom: 0 }}>{restant.toLocaleString('fr-FR')} € restant à encaisser</p>
              </div>

              <div style={st.card}>
                <Etiquette as="p" style={{ marginBottom: '14px' }}>Actions rapides</Etiquette>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[
                    !readOnly && !isMobile && { label: 'Ajouter un sponsor', action: () => setModalSponsor('new') },
                    !readOnly && { label: 'Gérer les niveaux', action: () => setVue('niveaux') },
                    { label: 'Relancer les sponsors', action: relancerSponsors },
                    { label: 'Exporter le rapport', action: exporterRapport },
                  ].filter(Boolean).map(a => (
                    <button key={a.label} type="button" onClick={a.action} className={CLASSE_BOUTON_SECONDAIRE}
                      style={{ ...styleBoutonSecondaire(colors), justifyContent: 'flex-start', width: '100%' }}>
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {vue === 'prospects' && (
        <div>
          {droitsProspects.etat === 'erreur' && (
            <div style={{ ...st.card, marginBottom: '12px', padding: '10px 14px', fontSize: '14px', color: st.text, boxShadow: 'inset 3px 0 0 #f59e0b' }}>
              Impossible de vérifier tes droits sur les prospects : consultation seule pour le moment.
            </div>
          )}
          {droitsProspects.etat === 'chargement' ? (
            <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>Vérification des droits...</div>
          ) : ['base', 'compat'].includes(droitsProspects.etat) && !droitsProspects.lecture ? (
            <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>
              Ton rôle ne donne pas accès aux prospects de ce club.
            </div>
          ) : prospects.length === 0 ? (
            <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>
              Aucun prospect pour l'instant. Clique sur {isMobile ? 'le bouton +' : '"+ Nouveau prospect"'} pour démarrer ton pipeline commercial.
            </div>
          ) : isMobile ? (
            <ListeProspectsMobile prospects={prospects} statuts={STATUTS_PROSPECT} onOuvrir={ouvrirProspect} />
          ) : (
            <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '8px' }}>
              {STATUTS_PROSPECT.map(statutInfo => {
                const prospectsColonne = prospects.filter(p => p.statut === statutInfo.val)
                const totalColonne = prospectsColonne.reduce((s, p) => s + (Number(p.montant_potentiel) || 0), 0)
                return (
                  <div key={statutInfo.val} style={{ flex: '0 0 260px', width: '260px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', marginBottom: '8px' }}>
                      <span style={{ color: st.text, fontWeight: 600, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.08em', boxShadow: `inset 0 -2px 0 ${statutInfo.couleur}`, paddingBottom: '2px' }}>{statutInfo.label}</span>
                      <span style={{ color: st.textFaint, fontSize: '11px' }}>{prospectsColonne.length}</span>
                    </div>
                    {totalColonne > 0 && (
                      <p style={{ margin: '0 0 8px', padding: '0 10px', color: st.textFaint, fontSize: '11px' }}>{totalColonne.toLocaleString('fr-FR')} € potentiel</p>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {prospectsColonne.map(p => (
                        <div key={p.id} onClick={() => ouvrirProspect(p)}
                          style={{ ...st.card, padding: '12px 14px', cursor: 'pointer', borderTop: `3px solid ${statutInfo.couleur}` }}>
                          <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '13px' }}>{p.nom_entreprise}</p>
                          {p.secteur && <p style={{ margin: '0 0 6px', color: st.textFaint, fontSize: '11px' }}>{p.secteur}</p>}
                          {p.montant_potentiel != null && (
                            <p style={{ margin: '0 0 4px', color: st.text, fontSize: '14px', fontWeight: 700 }}>{Number(p.montant_potentiel).toLocaleString('fr-FR')} €</p>
                          )}
                          <p style={{ margin: 0, color: st.textFaint, fontSize: '11px' }}>{p.probabilite}% de probabilité</p>
                          {p.prochaine_action && (
                            <p style={{ margin: '6px 0 0', color: st.textDim, fontSize: '11px', borderTop: `1px solid ${st.border}`, paddingTop: '6px' }}>
                              → {p.prochaine_action}{p.date_relance ? ` (${new Date(p.date_relance).toLocaleDateString('fr-FR')})` : ''}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {vue === 'sponsors' && isMobile && (() => {
        const fiche = ficheId ? sponsors.find(x => x.id === ficheId) : null
        if (!fiche) {
          return <ListeSponsorsMobile sponsors={sponsors} saison={saisonActive} getRecu={getMontantRecu} getStatut={getStatutPaiement}
            etatsAcces={etatsAcces} offresQr={offresQr} onOuvrir={(sp) => { setFicheId(sp.id); window.scrollTo?.(0, 0) }} />
        }
        return <FicheSponsorMobile sponsor={fiche} recu={getMontantRecu(fiche)} readOnly={readOnly}
          onRetour={() => setFicheId(null)} onModifier={setModalSponsor} onSupprimer={supprimerSponsor}
          onPaiement={setModalPaiement} onLien={copierLienPartenaire} onRenouveler={proposerRenouvellement}
          onToggleContrepartie={toggleStatutContrepartie}
          onEcheance={(sp, item, val) => majContrepartieSuivi(sp, item.id, { echeance: val || null })}
          onPreuve={uploaderPreuveContrepartie}
          blocEspaceSponsor={!readOnly && etatsAcces[fiche.id] ? <BlocEspaceSponsor sponsor={fiche} acces={etatsAcces[fiche.id]} clubNom={clubNom} onChange={chargerAccesSponsors} /> : null}
          blocOffreQr={!readOnly && offresQr[fiche.id] ? <OffreQrClub offre={offresQr[fiche.id]} onChange={chargerOffresQr} /> : null}
          blocChiffres={<ChiffresClub sponsorId={fiche.id} peutExporter={!readOnly} />} />
      })()}

      {vue === 'sponsors' && !isMobile && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '1.25rem' }}>
            {!readOnly && !isMobile ? (
              <button onClick={() => setModalSponsor('new')} style={st.btnSolid(accentColor)}>+ Nouveau sponsor</button>
            ) : <span />}
            {sponsors.length > 0 && (
              <select style={{ ...st.input, width: 'auto' }} value={triSponsors} onChange={e => setTriSponsors(e.target.value)}>
                <option value="defaut">Trier / filtrer</option>
                <option value="date_fin">Date de fin de contrat</option>
                <option value="montant">Sponsor le plus élevé</option>
                <option value="impayes">Impayés</option>
              </select>
            )}
          </div>
          {sponsors.length === 0 ? (
            <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>
              Aucun sponsor pour la saison {saisonActive}. Clique sur {isMobile ? 'le bouton +' : '"+ Nouveau sponsor"'} pour commencer.
            </div>
          ) : sponsorsAffiches.length === 0 ? (
            <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>
              Aucun sponsor impayé — tout est à jour
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {sponsorsAffiches.map(s => (
                <SponsorCard key={s.id} sponsor={s}
                  onEdit={setModalSponsor}
                  onDelete={supprimerSponsor}
                  onAjouterPaiement={setModalPaiement}
                  onToggleStatutContrepartie={toggleStatutContrepartie}
                  onEcheanceContrepartie={(sp, item, val) => majContrepartieSuivi(sp, item.id, { echeance: val || null })}
                  onUploadPreuve={uploaderPreuveContrepartie}
                  onRenouveler={proposerRenouvellement}
                  onCopierLien={copierLienPartenaire}
                  acces={etatsAcces[s.id]}
                  clubNom={clubNom}
                  onChangeAcces={chargerAccesSponsors}
                  offreQr={offresQr[s.id]}
                  onChangeOffreQr={chargerOffresQr}
                  readOnly={readOnly}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {vue === 'contreparties' && (() => {
        const lignes = sponsors.flatMap(s => (s.contreparties_suivi || []).map(item => ({ sponsor: s, item })))
          .sort((a, b) => {
            if (!a.item.echeance) return 1
            if (!b.item.echeance) return -1
            return a.item.echeance.localeCompare(b.item.echeance)
          })
        if (isMobile && lignes.length > 0) {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {lignes.map(({ sponsor, item }) => {
                const fait = item.statut === 'fait'
                const enRetard = !fait && item.echeance && new Date(item.echeance) < new Date()
                return (
                  <div key={item.id} style={{ ...st.card, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button type="button" onClick={() => !readOnly && toggleStatutContrepartie(sponsor, item)} disabled={readOnly} aria-pressed={fait} aria-label={fait ? 'Marquer à faire' : 'Marquer fait'}
                      style={{ width: '44px', height: '44px', flexShrink: 0, background: 'none', border: 'none', cursor: readOnly ? 'default' : 'pointer', padding: 0 }}>
                      <span style={{ display: 'flex', width: '22px', height: '22px', margin: 'auto', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', border: `2px solid ${fait ? colors.accent.success : colors.border.strong}`, background: fait ? colors.accent.success : 'transparent', color: '#000', fontSize: '14px', fontWeight: 800 }}>{fait ? '✓' : ''}</span>
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>{item.label}</p>
                      <p style={{ margin: '2px 0 0', fontSize: '12px', color: enRetard ? colors.accent.red : colors.text.secondary, fontWeight: enRetard ? 700 : 400 }}>
                        {sponsor.entreprise} · {item.echeance ? `${enRetard ? 'En retard · ' : ''}${new Date(item.echeance).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : 'sans date'}
                      </p>
                    </div>
                    {item.preuve_url ? (
                      <a href={item.preuve_url} target="_blank" rel="noreferrer" aria-label="Voir la preuve" style={{ color: colors.text.primary, display: 'flex' }}><Icone icone={Camera} taille={18} /></a>
                    ) : !readOnly && (
                      <label aria-label="Ajouter une preuve" style={{ color: colors.text.secondary, display: 'flex', cursor: 'pointer' }}>
                        <Icone icone={Camera} taille={18} />
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files[0] && uploaderPreuveContrepartie(sponsor, item, e.target.files[0])} />
                      </label>
                    )}
                  </div>
                )
              })}
            </div>
          )
        }
        return lignes.length === 0 ? (
          <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>
            Aucune contrepartie à suivre pour la saison {saisonActive} — elles apparaissent ici dès qu'un sponsor est rattaché à un niveau avec des contreparties définies.
          </div>
        ) : (
          <div style={{ ...st.card, padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: st.bgRaised }}>
                    {['Partenaire', 'Engagement du club', 'Échéance', 'Statut', ''].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '10px 14px', color: st.textFaint, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map(({ sponsor, item }) => {
                    const enRetard = item.statut !== 'fait' && item.echeance && new Date(item.echeance) < new Date()
                    return (
                      <tr key={item.id} style={{ borderTop: `1px solid ${st.border}` }}>
                        <td style={{ padding: '10px 14px', fontWeight: 700 }}>{sponsor.entreprise}</td>
                        <td style={{ padding: '10px 14px', color: st.textDim }}>{item.label}</td>
                        <td style={{ padding: '10px 14px' }}>
                          {!readOnly ? (
                            <input type="date" value={item.echeance || ''} onChange={e => majContrepartieSuivi(sponsor, item.id, { echeance: e.target.value || null })}
                              style={{ ...st.input, width: '140px', padding: '5px 8px' }} />
                          ) : item.echeance ? new Date(item.echeance).toLocaleDateString('fr-FR') : '—'}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <button onClick={() => !readOnly && toggleStatutContrepartie(sponsor, item)} disabled={readOnly}
                            style={{ background: item.statut === 'fait' ? '#22c55e20' : enRetard ? '#ef444420' : st.bgRaised, border: 'none', borderRadius: '4px', padding: '4px 12px', fontSize: '11px', fontWeight: 700, color: item.statut === 'fait' ? '#22c55e' : enRetard ? '#ef4444' : st.textFaint, cursor: readOnly ? 'default' : 'pointer' }}>
                            {item.statut === 'fait' ? 'Fait' : enRetard ? 'En retard' : 'À faire'}
                          </button>
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          {item.preuve_url ? (
                            <a href={item.preuve_url} target="_blank" rel="noreferrer" style={{ fontSize: '13px', color: st.text, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'underline' }}><Icone icone={Camera} taille={14} /> Preuve</a>
                          ) : !readOnly && (
                            <label style={{ fontSize: '12px', color: st.textFaint, cursor: 'pointer', textDecoration: 'underline' }}>
                              <Icone icone={Camera} taille={14} /> Ajouter
                              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files[0] && uploaderPreuveContrepartie(sponsor, item, e.target.files[0])} />
                            </label>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      })()}

      {vue === 'niveaux' && (
        <div>
          {!readOnly && (
            <button onClick={() => setModalNiveau('new')} style={{ ...st.btnSolid(accentColor), marginBottom: '1.25rem' }}>+ Ajouter un niveau</button>
          )}
          {niveaux.length === 0 ? (
            <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: st.textFaint }}>
              Commence par créer tes niveaux de partenariat (ex: Bronze 500€, Silver 1000€, Gold 2000€).
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
              {niveaux.map(n => {
                const sponsorsNiveau = sponsors.filter(s => s.niveau_id === n.id)
                const montant = sponsorsNiveau.reduce((s, sp) => s + (Number(sp.montant_contrat) || 0), 0)
                return (
                  <NiveauCard key={n.id} niveau={n} nbSponsors={sponsorsNiveau.length} montantTotal={montant}
                    onEdit={setModalNiveau} onDelete={supprimerNiveau} readOnly={readOnly} />
                )
              })}
            </div>
          )}
        </div>
      )}

      {vue === 'offres' && (
        <CatalogueOffres clubId={clubId} readOnly={readOnly} accentColor={accentColor} />
      )}

      {vue === 'valorisation' && (
        <ValorisationClub clubId={clubId} readOnly={readOnly} accentColor={accentColor} />
      )}

      {vue === 'stats' && (
        <StatsSponsors clubId={clubId} sponsors={sponsors} accentColor={accentColor} />
      )}

      {isMobile && !modalSponsor && !modalProspect && !modalPaiement && !modalNiveau && !modalDossier && (
        (vue === 'dashboard' || vue === 'sponsors') && !readOnly ? (
          <BoutonAjoutFlottant label="Ajouter un sponsor" onClick={() => setModalSponsor('new')} />
        ) : vue === 'prospects' && !prospectsLectureSeule ? (
          <BoutonAjoutFlottant label="Ajouter un prospect" onClick={() => setModalProspect('new')} />
        ) : null
      )}

      {modalSponsor && !readOnly && (
        <ModalSponsor
          sponsor={modalSponsor === 'new' ? null : modalSponsor}
          niveaux={niveaux}
          onClose={() => setModalSponsor(null)}
          onSave={sauvegarderSponsor}
          onAjouterDocument={ajouterDocumentSponsor}
          onSupprimerDocument={supprimerDocumentSponsor}
          onAjouterLogo={ajouterLogoSponsor}
          onAjouterBanniere={ajouterBanniereSponsor}
          saving={saving}
          accentColor={accentColor}
        />
      )}
      {modalNiveau && !readOnly && (
        <ModalNiveau
          niveau={modalNiveau === 'new' ? null : modalNiveau}
          suggestionsContreparties={[...new Set(niveaux.flatMap(n => n.contreparties || []))]}
          onClose={() => setModalNiveau(null)}
          onSave={sauvegarderNiveau}
          saving={saving}
          accentColor={accentColor}
        />
      )}
      {modalPaiement && (
        <ModalPaiement
          sponsor={modalPaiement}
          onClose={() => setModalPaiement(null)}
          onSave={ajouterPaiement}
          saving={saving}
        />
      )}
      {modalProspect && (
        <ModalProspect
          prospect={modalProspect === 'new' ? null : modalProspect}
          echanges={echangesProspect}
          onClose={() => setModalProspect(null)}
          onSave={sauvegarderProspect}
          onDelete={supprimerProspect}
          onAjouterEchange={ajouterEchangeProspect}
          onConvertir={convertirEnSponsor}
          onGenererDossier={ouvrirDossier}
          saving={saving}
          accentColor={accentColor}
          readOnly={prospectsLectureSeule}
        />
      )}

      {modalDossier && (
        <div onClick={() => setModalDossier(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: st.modalBg, border: `1px solid ${st.modalBorder}`, borderRadius: '6px', width: '100%', maxWidth: '520px', padding: '24px', margin: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <p style={{ margin: 0, fontWeight: 800, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}><Icone icone={FileText} /> Dossier commercial — {modalDossier.nom_entreprise}</p>
              <button onClick={() => setModalDossier(null)} aria-label="Fermer" style={{ background: 'none', border: 'none', color: st.textFaint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={st.label}>Logo du prospect (optionnel)</label>
                <input type="file" accept="image/*" onChange={handleLogoProspect} style={st.input} />
              </div>

              <div>
                <label style={st.label}>Offres à recommander</label>
                {offresDossier.length === 0 ? (
                  <p style={{ color: st.textGhost, fontSize: '12px', fontStyle: 'italic', margin: 0 }}>
                    Aucune offre active dans ton catalogue — ajoutes-en depuis l'onglet "Offres" pour les proposer ici.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {offresDossier.map(o => (
                      <label key={o.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: st.textDim, cursor: 'pointer' }}>
                        <input type="checkbox" checked={offresSelectionnees.includes(o.id)}
                          onChange={() => setOffresSelectionnees(prev => prev.includes(o.id) ? prev.filter(id => id !== o.id) : [...prev, o.id])} />
                        {o.nom} — {Number(o.prix).toLocaleString('fr-FR')} €
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {!valorisationDossier && (
                <p style={{ color: st.text, fontSize: '13px', margin: 0 }}>
                  <Icone icone={TriangleAlert} taille={14} style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: '6px' }} />Aucune donnée de valorisation renseignée — complète l'onglet "Valorisation" pour un dossier plus convaincant.
                </p>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
              <button onClick={genererDossierPDF} disabled={dossierLoading} style={{ ...st.btnSolid(accentColor), flex: 1, opacity: dossierLoading ? 0.6 : 1 }}>
                {dossierLoading ? 'Génération...' : 'Générer le PDF'}
              </button>
              <button onClick={() => setModalDossier(null)} style={st.btnSecondary}>Annuler</button>
            </div>
          </div>
        </div>
      )}

      {/* Template caché utilisé pour la capture html2canvas du dossier commercial */}
      {modalDossier && (
        <div style={{ position: 'absolute', left: -9999, top: 0 }}>
          <DossierCommercialTemplate
            ref={pdfDossierRef}
            club={clubInfoDossier}
            valorisation={valorisationDossier}
            offres={offresDossier.filter(o => offresSelectionnees.includes(o.id))}
            prospect={modalDossier}
            logoProspect={logoProspectDossier}
            couleurPrimaire={clubInfoDossier?.couleur_principale || accentColor}
            couleurSecondaire={clubInfoDossier?.couleur_secondaire}
          />
        </div>
      )}
    </div>
  )
}
