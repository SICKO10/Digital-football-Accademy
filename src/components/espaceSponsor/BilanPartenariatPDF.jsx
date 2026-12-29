import { forwardRef } from 'react'
import { formatEuros, formatDate } from './formatSponsor'
import { libelleAdherents, formatRatio, formatTauxClic } from '../../lib/chiffresSponsor'

// Page A4 du bilan de partenariat (794 x 1123 px), toujours claire, capturée en image
// puis posée dans un PDF par Chiffres. Aucune donnée n'est calculée ici : ce sont les
// valeurs déjà affichées à l'écran (stats_partenariat et stats_audience_partenariat).
const police = 'Inter, sans-serif'

function Tuile({ nom, valeur, aide }) {
  return (
    <div style={{ border: '1px solid #e5e7eb', borderTop: '4px solid #15803d', borderRadius: 12, padding: '12px 14px' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#4b5563' }}>{nom}</div>
      <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, margin: '4px 0 2px' }}>{valeur}</div>
      {aide && <div style={{ fontSize: 11, color: '#6b7280', lineHeight: 1.4 }}>{aide}</div>}
    </div>
  )
}

const BilanPartenariatPDF = forwardRef(function BilanPartenariatPDF({ stats, audience, dateTexte }, ref) {
  const titreSection = { margin: '0 0 12px', fontSize: 15, fontWeight: 800, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.6px' }
  return (
    <div ref={ref} style={{ width: 794, height: 1123, boxSizing: 'border-box', overflow: 'hidden', background: '#ffffff', color: '#111827', fontFamily: police, display: 'flex', flexDirection: 'column' }}>
      <div style={{ background: '#14532d', color: '#ffffff', padding: '36px 40px 30px' }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '1.4px', textTransform: 'uppercase', opacity: 0.85 }}>Bilan de partenariat</div>
        <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.15, margin: '6px 0 4px' }}>{stats.entreprise}</div>
        <div style={{ fontSize: 15, opacity: 0.9 }}>{stats.club_nom}{stats.saison ? `, saison ${stats.saison}` : ''}</div>
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 10 }}>Du {formatDate(stats.debut)} au {formatDate(stats.fin)}</div>
      </div>

      <div style={{ padding: '28px 40px 0', flex: 1, minHeight: 0 }}>
        <h2 style={titreSection}>Les retombées en caisse</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 26 }}>
          <Tuile nom="Chiffre d'affaires" valeur={formatEuros(stats.ca)} aide="Tickets avant remise" />
          <Tuile nom="Remises accordées" valeur={formatEuros(stats.remises)} />
          <Tuile nom="Encaissé après remises" valeur={formatEuros(stats.encaisse)} />
          <Tuile nom="Achats" valeur={String(stats.passages)} aide={stats.passages_annules > 0 ? `${stats.passages_annules} annulé${stats.passages_annules > 1 ? 's' : ''}, non comptés` : undefined} />
          <Tuile nom="Panier moyen" valeur={stats.panier_moyen == null ? '-' : formatEuros(stats.panier_moyen)} />
          <Tuile nom="Adhérents concernés" valeur={libelleAdherents(stats)} aide="Jamais exact, pour garder l'anonymat" />
        </div>

        {(stats.roi != null || stats.contreparties_prevues > 0) && (
          <div style={{ marginBottom: 26 }}>
            <h2 style={titreSection}>Le contrat</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              {stats.roi != null && <Tuile nom="Ventes pour 1 € de contrat" valeur={formatRatio(stats.roi)} aide={`Contrat : ${formatEuros(stats.montant_contrat)}`} />}
              {stats.contreparties_prevues > 0 && <Tuile nom="Contreparties livrées" valeur={`${stats.contreparties_faites} sur ${stats.contreparties_prevues}`} />}
            </div>
          </div>
        )}

        {audience && (
          <div>
            <h2 style={titreSection}>L'audience du bandeau</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              <Tuile nom="Affichages" valeur={String(audience.affichages)} aide="Au plus 3 par personne et par jour" />
              <Tuile nom="Clics" valeur={String(audience.clics)} aide={`${audience.clics_banniere} sur la bannière, ${audience.clics_bouton} sur le bouton`} />
              <Tuile nom="Taux de clic" valeur={formatTauxClic(audience.taux_clic)} />
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 11, color: '#6b7280', lineHeight: 1.5 }}>
              {audience.affichages_depuis
                ? `Les affichages sont comptés depuis le ${formatDate(audience.affichages_depuis)} : avant cette date, seuls les clics existent.`
                : 'Les affichages ne sont pas encore comptés pour ce partenariat.'}
            </p>
          </div>
        )}
      </div>

      <div style={{ padding: '14px 40px 22px', borderTop: '1px solid #e5e7eb', fontSize: 10.5, color: '#6b7280', lineHeight: 1.55 }}>
        Les montants sont ceux saisis en caisse par le commerçant. Chiffres comptés automatiquement par la plateforme, arrêtés au {dateTexte}.
      </div>
    </div>
  )
})

export default BilanPartenariatPDF
