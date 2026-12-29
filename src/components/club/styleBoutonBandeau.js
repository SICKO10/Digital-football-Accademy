import { police } from '../../tokens'

// Boutons posés sur le bandeau photo : principal (blanc, texte de la couleur du club) ou secondaire (contour blanc).
export const styleBoutonBandeau = (principal, accent) => principal
  ? { background: '#ffffff', color: accent, border: '1px solid #ffffff', borderRadius: '6px', padding: '0 18px', minHeight: '40px', fontSize: '14px', fontWeight: 700, cursor: 'pointer', fontFamily: police.texte }
  : { display: 'inline-flex', alignItems: 'center', background: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.7)', borderRadius: '6px', padding: '0 16px', minHeight: '40px', fontSize: '14px', fontWeight: 600, textDecoration: 'none', cursor: 'pointer', fontFamily: police.texte }
