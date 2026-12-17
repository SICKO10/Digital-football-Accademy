import { useNavigate } from 'react-router-dom'
import { useColors } from '../lib/theme'
import { CONTACT_EMAIL } from '../lib/stripeLinks'

const Section = ({ titre, children }) => {
  const colors = useColors()
  return (
  <div style={{ marginBottom: '2.5rem' }}>
    <h2 style={{ fontSize: '17px', fontWeight: '700', color: colors.accent.green, marginBottom: '0.75rem', borderBottom: `1px solid ${colors.border.default}`, paddingBottom: '0.5rem' }}>
      {titre}
    </h2>
    <div style={{ fontSize: '14px', color: colors.text.secondary, lineHeight: '1.7' }}>{children}</div>
  </div>
  )
}

const P = ({ children }) => <p style={{ margin: '0 0 0.75rem' }}>{children}</p>

const Li = ({ children }) => (
  <li style={{ marginBottom: '6px', paddingLeft: '4px' }}>{children}</li>
)

const Liste = ({ children }) => <ul style={{ paddingLeft: '1.5rem', margin: '0 0 0.75rem' }}>{children}</ul>

function CGUSponsor() {
  const colors = useColors()
  const navigate = useNavigate()

  return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, fontFamily: 'Barlow, sans-serif' }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 2rem', borderBottom: `1px solid ${colors.border.default}` }}>
        <div style={{ fontSize: '18px', fontWeight: '700', cursor: 'pointer' }} onClick={() => navigate('/')}>
          Digital<span style={{ color: colors.accent.green }}>Football</span>
        </div>
        <button
          onClick={() => navigate(-1)}
          style={{ background: 'transparent', border: `1px solid ${colors.border.strong}`, color: colors.text.secondary, padding: '6px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px' }}
        >
          ← Retour
        </button>
      </nav>

      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '3rem 1.5rem' }}>
        <div style={{ marginBottom: '3rem' }}>
          <h1 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '8px' }}>
            Conditions d'utilisation de l'espace sponsor
          </h1>
          <p style={{ color: colors.text.faint, fontSize: '14px' }}>Dernière mise à jour : décembre 2026</p>
          <p style={{ color: colors.text.secondary, fontSize: '14px', lineHeight: 1.7, marginTop: '1rem' }}>
            Ces conditions s'ajoutent aux <a href="/cgu" style={{ color: colors.accent.green }}>Conditions Générales d'Utilisation</a> de
            la plateforme. Elles concernent les offres en caisse (carte à QR code) proposées par un sponsor aux adhérents d'un club.
            Le gérant du compte les accepte une fois, avant de créer sa première offre.
          </p>
        </div>

        <Section titre="1. Qui est concerné">
          <P>
            Le compte sponsor représente une entreprise. Le <strong>gérant</strong> crée les offres, invite et retire les vendeurs,
            consulte les chiffres et peut annuler un achat. Un <strong>vendeur</strong> utilise seulement l'écran de caisse :
            il ne voit ni les contrats, ni les chiffres cumulés.
          </P>
          <P>
            Le gérant est responsable de l'usage que font ses vendeurs de leur accès. Lorsqu'un vendeur quitte
            l'entreprise, le gérant retire son accès sans attendre.
          </P>
        </Section>

        <Section titre="2. Votre compte et votre secteur d'activité">
          <Liste>
            <Li>Les informations données à l'inscription (raison sociale, SIRET, secteur, adresse, contact) doivent être exactes. Vous les mettez à jour si elles changent.</Li>
            <Li>Le secteur d'activité déclenche des règles. Les secteurs du tabac et de la cigarette électronique sont refusés. Les secteurs de l'alcool et des jeux d'argent demandent une validation de notre part avant l'ouverture du compte.</Li>
            <Li>Les offres en caisse ne sont pas possibles pour le secteur des jeux d'argent et paris : le public des clubs compte de nombreux mineurs.</Li>
            <Li>Pour le secteur de l'alcool, une offre n'est possible que si vous déclarez qu'elle ne porte pas sur de l'alcool. Elle est alors réservée aux adhérents majeurs.</Li>
          </Liste>
        </Section>

        <Section titre="3. Vos offres">
          <Liste>
            <Li>Une offre est liée à un partenariat avec un club : une seule offre active à la fois par partenariat.</Li>
            <Li>Vous la proposez, le club la relit, puis c'est le club qui la publie. Aucune offre n'est visible des adhérents avant cette publication. Si vous modifiez une offre publiée, elle repasse en relecture par le club.</Li>
            <Li>Vous honorez la remise et les conditions annoncées dans l'offre, pendant ses dates de validité.</Li>
            <Li>Le club peut retirer l'offre à tout moment, et elle cesse de fonctionner à la fin du partenariat. Dès le retrait, les cartes ne sont plus acceptées pour cette offre.</Li>
            <Li>Vous pouvez réserver une offre aux majeurs. Cette réserve est imposée pour le secteur de l'alcool.</Li>
          </Liste>
        </Section>

        <Section titre="4. Respect des adhérents">
          <P>En caisse, vous voyez seulement que la carte est valable, le nom du club et la remise. Vous vous engagez, vous et vos vendeurs, à :</P>
          <Liste>
            <Li>ne pas chercher à identifier un adhérent, ni à le faire identifier par un tiers ;</Li>
            <Li>ne pas demander son nom, ne pas photographier ou enregistrer sa carte, son QR code ou son code court ;</Li>
            <Li>ne pas rapprocher les achats d'un autre fichier (clients, fidélité, caisse) pour retrouver une personne ;</Li>
            <Li>ne pas utiliser le service pour contacter, démarcher ou relancer les adhérents ;</Li>
            <Li>ne pas inciter un adhérent à acheter de l'alcool, du tabac ou un jeu d'argent.</Li>
          </Liste>
          <P>
            Une carte refusée affiche seulement « carte non valable ». Vous n'avez pas à demander ni à donner la raison.
          </P>
        </Section>

        <Section titre="5. Montants saisis en caisse">
          <Liste>
            <Li>Vous saisissez le <strong>montant réel du ticket, avant remise</strong>, sans l'arrondir ni le modifier. L'application calcule la remise.</Li>
            <Li>Une erreur de saisie peut être annulée dans les 24 heures qui suivent, par le gérant ou par le vendeur qui l'a saisie. L'achat annulé reste tracé et sort des chiffres.</Li>
            <Li>Passé ce délai, l'achat ne peut plus être annulé depuis l'application.</Li>
            <Li>Les montants sont déclaratifs : ils sont saisis par le commerçant. Ils ne constituent pas une preuve comptable, et Digital Football ne les certifie pas.</Li>
            <Li>Saisir de faux montants, rejouer le même code pour plusieurs achats ou contourner une règle de l'application peut entraîner la suspension de l'accès.</Li>
          </Liste>
        </Section>

        <Section titre="6. Les chiffres du partenariat">
          <Liste>
            <Li>Vous voyez, pour chaque club partenaire, le chiffre d'affaires, le nombre d'achats et les remises. Le club voit les mêmes chiffres.</Li>
            <Li>Le nombre d'adhérents qui ont utilisé votre offre n'est jamais donné précisément : « moins de 5 » tant qu'il y en a moins de 5, puis par tranches de 5.</Li>
            <Li>Vous ne recevez jamais le nom, la photo ni aucune information permettant d'identifier un adhérent. Ces chiffres servent à suivre votre partenariat, pas à identifier des personnes.</Li>
          </Liste>
        </Section>

        <Section titre="7. Coût">
          <P>
            À ce jour, Digital Football ne prélève aucune commission sur les achats enregistrés et l'espace sponsor est gratuit.
            Si cela devait changer, nous vous en informerions avant toute application, et vous pourriez fermer votre compte.
          </P>
        </Section>

        <Section titre="8. Suspension et fin">
          <Liste>
            <Li>Digital Football peut suspendre un compte ou une offre qui ne respecte pas ces conditions, après vous en avoir informé quand c'est possible.</Li>
            <Li>Le club peut mettre fin au partenariat : le scan de cartes s'arrête alors pour ce club.</Li>
            <Li>Vous pouvez demander la fermeture de votre compte à tout moment à l'adresse ci-dessous.</Li>
          </Liste>
        </Section>

        <Section titre="9. Données personnelles">
          <P>
            Le traitement des données des adhérents et des sponsors est décrit dans la <a href="/confidentialite" style={{ color: colors.accent.green }}>Politique de Confidentialité</a>.
            Les adhérents ne sont concernés que s'ils ont activé les avantages partenaires, et ils peuvent les désactiver à tout moment.
          </P>
        </Section>

        <Section titre="10. Modifications">
          <P>
            Nous pouvons mettre à jour ces conditions. La date de dernière mise à jour figure en haut de cette page. En cas de
            changement important, nous vous en informons.
          </P>
        </Section>

        <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '1.5rem', textAlign: 'center', color: colors.text.faint, fontSize: '13px' }}>
          <p style={{ margin: '0 0 4px' }}>Une question : <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: colors.accent.green }}>{CONTACT_EMAIL}</a></p>
        </div>
      </div>
    </div>
  )
}

export default CGUSponsor
