import { useState, Fragment } from 'react'
import { useColors } from '../../lib/theme'
import { styleTableau, styleCarte, styleEtiquette } from '../../lib/identite'
import { police } from '../../tokens'
import { useIsMobileOrTablet } from '../../hooks/useIsMobileOrTablet'
import PastilleResultat from '../identite/PastilleResultat'
import EcussonGenere from './EcussonGenere'

// Tableau de classement d'une poule. Sur téléphone, les colonnes secondaires
// (G, N, P, BP, BC, forme) se replient : un appui sur la ligne les déplie.
export default function ClassementPoule({ poule, lignes, onOuvrirClub }) {
  const colors = useColors()
  const mobile = useIsMobileOrTablet()
  const tab = styleTableau(colors)
  if (mobile) { tab.entete.padding = '8px 6px'; tab.enteteChiffre.padding = '8px 6px'; tab.cellule.padding = '9px 6px'; tab.celluleChiffre.padding = '9px 6px' }
  const [ouvert, setOuvert] = useState(null)
  // Ton équipe : bleu de l'espace éducateur, distinct du vert (montée) et du rouge (relégation).
  const marque = colors.accent.blue
  const clubs = new Map(poule.clubs.map(c => [c.id, c]))
  const nbLignes = lignes.length

  const zone = (rang) => {
    if (poule.placesMontee > 0 && rang <= poule.placesMontee) return { couleur: colors.accent.success, libelle: 'Zone de montée' }
    if (poule.placesRelegation > 0 && rang > nbLignes - poule.placesRelegation) return { couleur: colors.accent.red, libelle: 'Zone de relégation' }
    return null
  }

  const colonnes = mobile ? 3 : 10
  const teinte = marque + '22'
  const legende = { ...styleEtiquette(colors), fontSize: '11px' }

  return (
    <div style={{ ...styleCarte(colors), padding: 0, overflow: 'hidden' }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={tab.tableau}>
          <thead>
            <tr>
              <th style={{ ...tab.entete, width: '36px' }} scope="col">#</th>
              <th style={tab.entete} scope="col">Club</th>
              <th style={tab.enteteChiffre} scope="col" title="Matchs joués">J</th>
              {!mobile && <>
                <th style={tab.enteteChiffre} scope="col" title="Victoires">G</th>
                <th style={tab.enteteChiffre} scope="col" title="Nuls">N</th>
                <th style={tab.enteteChiffre} scope="col" title="Défaites">P</th>
                <th style={tab.enteteChiffre} scope="col" title="Buts marqués">BP</th>
                <th style={tab.enteteChiffre} scope="col" title="Buts encaissés">BC</th>
              </>}
              <th style={tab.enteteChiffre} scope="col" title="Différence de buts">Diff</th>
              <th style={tab.enteteChiffre} scope="col" title="Points">Pts</th>
              {!mobile && <th style={{ ...tab.entete, textAlign: 'center' }} scope="col">Forme</th>}
            </tr>
          </thead>
          <tbody>
            {lignes.map(l => {
              const club = clubs.get(l.clubId)
              const z = zone(l.rang)
              const moi = l.estClubConnecte
              const deplie = mobile && ouvert === l.clubId
              const fond = moi ? teinte : 'transparent'
              const cel = { ...tab.cellule, background: fond }
              const celChiffre = { ...tab.celluleChiffre, background: fond }
              return (
                <Fragment key={l.clubId}>
                  <tr onClick={mobile ? () => setOuvert(deplie ? null : l.clubId) : undefined}
                    style={{ cursor: mobile ? 'pointer' : 'default' }}>
                    <td style={{ ...cel, boxShadow: z ? `inset 3px 0 0 ${z.couleur}` : (moi ? `inset 3px 0 0 ${marque}` : 'none'), fontFamily: police.titre, fontWeight: 700, textAlign: 'center' }}
                      title={z?.libelle}>{l.rang}</td>
                    <td style={{ ...cel, fontWeight: moi ? 700 : 500, minWidth: 0 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <EcussonGenere nom={l.nom} couleurs={club?.couleurs} logoUrl={club?.logoUrl} taille={26} />
                        {mobile || !onOuvrirClub
                          ? <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: mobile ? 'normal' : 'nowrap' }}>{l.nom}</span>
                          : <button type="button" onClick={() => onOuvrirClub(l.clubId)} title={`Voir la fiche de ${l.nom}`}
                              style={{ all: 'unset', cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'underline', textDecorationColor: colors.border.subtle, textUnderlineOffset: '3px' }}>{l.nom}</button>}
                      </span>
                    </td>
                    <td style={celChiffre}>{l.J}</td>
                    {!mobile && <>
                      <td style={celChiffre}>{l.G}</td>
                      <td style={celChiffre}>{l.N}</td>
                      <td style={celChiffre}>{l.P}</td>
                      <td style={celChiffre}>{l.BP}</td>
                      <td style={celChiffre}>{l.BC}</td>
                    </>}
                    <td style={celChiffre}>{l.diff > 0 ? `+${l.diff}` : l.diff}</td>
                    <td style={{ ...celChiffre, fontWeight: 800 }}>{l.points}</td>
                    {!mobile && (
                      <td style={{ ...cel, textAlign: 'center' }}>
                        <span style={{ display: 'inline-flex', gap: '3px' }}>
                          {l.forme.map((r, i) => <PastilleResultat key={i} resultat={r} taille={20} />)}
                        </span>
                      </td>
                    )}
                  </tr>
                  {deplie && (
                    <tr>
                      <td colSpan={colonnes} style={{ ...cel, padding: '8px 12px 12px 48px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary }}>
                          <span>{l.G} victoire{l.G > 1 ? 's' : ''}</span>
                          <span>{l.N} nul{l.N > 1 ? 's' : ''}</span>
                          <span>{l.P} défaite{l.P > 1 ? 's' : ''}</span>
                          <span>Buts {l.BP} - {l.BC}</span>
                        </div>
                        <span style={{ display: 'inline-flex', gap: '3px', marginTop: '8px' }}>
                          {l.forme.map((r, i) => <PastilleResultat key={i} resultat={r} taille={22} />)}
                        </span>
                        {onOuvrirClub && (
                          <button type="button" className="df-bouton df-bouton-secondaire" style={{ display: 'block', marginTop: '10px' }}
                            onClick={(e) => { e.stopPropagation(); onOuvrirClub(l.clubId) }}>Voir la fiche du club</button>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {(poule.placesMontee > 0 || poule.placesRelegation > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', padding: '10px 14px' }}>
          {poule.placesMontee > 0 && <LegendeZone couleur={colors.accent.success} texte={`Montée (${poule.placesMontee} place${poule.placesMontee > 1 ? 's' : ''})`} style={legende} />}
          {poule.placesRelegation > 0 && <LegendeZone couleur={colors.accent.red} texte={`Relégation (${poule.placesRelegation} place${poule.placesRelegation > 1 ? 's' : ''})`} style={legende} />}
          <LegendeZone couleur={teinte} bordure={marque} texte="Ton équipe" style={legende} />
        </div>
      )}
    </div>
  )
}

function LegendeZone({ couleur, bordure, texte, style }) {
  return (
    <span style={{ ...style, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <span aria-hidden="true" style={{ width: '10px', height: '10px', borderRadius: '2px', background: couleur, border: bordure ? `1px solid ${bordure}` : 'none', boxSizing: 'border-box' }} />
      {texte}
    </span>
  )
}
