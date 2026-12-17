import { useColors } from '../../lib/theme'
import { styleCarte, styleBoutonSecondaire, CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { police } from '../../tokens'
import { TitreEcran, Etiquette } from '../identite'
import { secteurParCode } from '../../lib/secteursSponsor'
import { formatDate } from './formatSponsor'
import GuideInstallation from './GuideInstallation'
import IdentiteSponsor from './IdentiteSponsor'

// Page Compte : informations de l'entreprise, conditions d'utilisation, déconnexion.
export default function CompteSponsor({ compte, onDeconnexion, afficherDeconnexion }) {
  const colors = useColors()
  const lignes = [
    ['Entreprise', compte.raison_sociale],
    ['Secteur', secteurParCode(compte.secteur)?.label],
    ['Rôle', compte.role === 'gerant' ? 'Gérant' : 'Vendeur'],
    ['Contact', compte.contact_email],
  ].filter(l => l[1])
  return (
    <div>
      <TitreEcran titre="Compte" sousTitre="Votre entreprise et vos conditions d'utilisation." />
      {compte.role === 'gerant' && compte.statut === 'actif' && <IdentiteSponsor compte={compte} />}
      <section style={{ ...styleCarte(colors), marginBottom: '14px' }} aria-label="Informations de l'entreprise">
        <Etiquette as="h2" style={{ display: 'block', marginBottom: '8px' }}>Entreprise</Etiquette>
        <dl style={{ margin: 0, fontFamily: police.texte }}>
          {lignes.map(([k, v], i) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', padding: '10px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none', fontSize: '14px' }}>
              <dt style={{ color: colors.text.secondary }}>{k}</dt>
              <dd style={{ margin: 0, fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <GuideInstallation style={{ marginBottom: '14px' }} />
      <section style={{ ...styleCarte(colors), marginBottom: '14px' }} aria-label="Conditions d'utilisation">
        <Etiquette as="h2" style={{ display: 'block', marginBottom: '8px' }}>Conditions d'utilisation</Etiquette>
        <p style={{ margin: '0 0 12px', fontFamily: police.texte, fontSize: '14px', lineHeight: 1.5, color: colors.text.secondary }}>
          {compte.cgu_acceptees_le ? `Acceptées le ${formatDate(compte.cgu_acceptees_le)}.` : 'Les conditions de l\'espace sponsor.'}
        </p>
        <a href="/cgu-sponsor" target="_blank" rel="noreferrer" className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), display: 'inline-flex', alignItems: 'center', minHeight: '44px', textDecoration: 'none' }}>
          Lire les conditions
        </a>
      </section>
      {afficherDeconnexion && (
        <button type="button" onClick={onDeconnexion} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>
          Se déconnecter
        </button>
      )}
    </div>
  )
}
