import { COUPES, TOURS } from '../lib/coupes'
import { estCoupe } from '../lib/resultatMatch'

// Listes « Coupe » puis « Tour » (et nom libre pour « Autre coupe »), affichées
// seulement quand le type de match est Coupe. `valeur` = { competition, coupe,
// coupe_tour, coupe_nom_libre } ; `surChangement(patch)` reçoit les champs modifiés.
export default function ChampsCoupe({ valeur, surChangement, classe, styleChamp, styleLabel, pleineLargeur }) {
  if (!estCoupe(valeur?.competition)) return null
  const coupe = valeur.coupe || ''
  const cadre = pleineLargeur ? { gridColumn: '1 / -1' } : undefined
  return (
    <>
      <div style={cadre}>
        <label style={styleLabel}>Coupe</label>
        <select
          className={classe}
          style={styleChamp}
          value={coupe}
          onChange={e => {
            const v = e.target.value
            surChangement({ coupe: v, ...(v ? {} : { coupe_tour: '' }), ...(v === 'autre' ? {} : { coupe_nom_libre: '' }) })
          }}
        >
          <option value="">Non précisée</option>
          {COUPES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
      </div>
      {coupe === 'autre' && (
        <div style={cadre}>
          <label style={styleLabel}>Nom de la coupe</label>
          <input
            className={classe}
            style={styleChamp}
            maxLength={80}
            placeholder="Ex : Coupe du club"
            value={valeur.coupe_nom_libre || ''}
            onChange={e => surChangement({ coupe_nom_libre: e.target.value })}
          />
        </div>
      )}
      {coupe && (
        <div style={cadre}>
          <label style={styleLabel}>Tour</label>
          <select className={classe} style={styleChamp} value={valeur.coupe_tour || ''} onChange={e => surChangement({ coupe_tour: e.target.value })}>
            <option value="">Non précisé</option>
            {TOURS.map(t => <option key={t.code} value={t.code}>{t.label}</option>)}
          </select>
        </div>
      )}
    </>
  )
}
