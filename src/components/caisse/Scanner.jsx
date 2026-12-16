import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { colors } from '../../tokens'

// Lecteur de QR par la caméra arrière du téléphone (jsQR, qui marche aussi sur iPhone).
// La caméra exige HTTPS : sur une page non sécurisée, ou si l'autorisation est refusée,
// on prévient la caisse avec onIndisponible(message) et elle bascule sur le code court.
// La caméra est coupée dès que le composant est retiré ou qu'un code est lu.
function messageIndisponible(err) {
  if (err === 'non_supporte') return 'La caméra n\'est pas disponible sur cette page. Tapez le code de 8 caractères affiché sous le QR.'
  const nom = err?.name
  if (nom === 'NotAllowedError' || nom === 'SecurityError') return 'L\'accès à la caméra est refusé. Autorisez-la dans les réglages du navigateur, ou tapez le code de 8 caractères.'
  if (nom === 'NotFoundError' || nom === 'OverconstrainedError') return 'Aucune caméra trouvée sur cet appareil. Tapez le code de 8 caractères affiché sous le QR.'
  if (nom === 'NotReadableError') return 'La caméra est déjà utilisée par une autre application. Fermez-la, ou tapez le code de 8 caractères.'
  return 'La caméra n\'a pas pu démarrer. Tapez le code de 8 caractères affiché sous le QR.'
}

export default function Scanner({ onCode, onIndisponible, plein = false }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [pret, setPret] = useState(false)
  // Les fonctions du parent sont lues par référence : la caméra ne redémarre pas à chaque affichage.
  const rappels = useRef({ onCode, onIndisponible })
  useEffect(() => { rappels.current = { onCode, onIndisponible } })

  useEffect(() => {
    let arrete = false
    let flux = null
    let raf = 0
    let dernier = 0

    const couper = () => {
      arrete = true
      if (raf) cancelAnimationFrame(raf)
      if (flux) flux.getTracks().forEach(t => t.stop())
      flux = null
      const v = videoRef.current
      if (v) { try { v.pause() } catch { /* déjà arrêtée */ } v.srcObject = null }
    }

    const lire = (t) => {
      if (arrete) return
      raf = requestAnimationFrame(lire)
      if (t - dernier < 120) return // environ 8 lectures par seconde
      dernier = t
      const v = videoRef.current
      const c = canvasRef.current
      if (!v || !c || v.readyState < 2 || !v.videoWidth) return
      const l = Math.min(480, v.videoWidth)
      const h = Math.round(l * v.videoHeight / v.videoWidth)
      c.width = l
      c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(v, 0, 0, l, h)
      const img = ctx.getImageData(0, 0, l, h)
      const r = jsQR(img.data, l, h, { inversionAttempts: 'dontInvert' })
      if (r && r.data) {
        couper()
        try { navigator.vibrate?.(60) } catch { /* sans vibration */ }
        rappels.current.onCode(r.data)
      }
    }

    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        rappels.current.onIndisponible(messageIndisponible('non_supporte'))
        return
      }
      try {
        const f = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (arrete) { f.getTracks().forEach(t => t.stop()); return }
        flux = f
        const v = videoRef.current
        if (!v) { couper(); return }
        v.srcObject = f
        await v.play()
        if (arrete) return
        setPret(true)
        raf = requestAnimationFrame(lire)
      } catch (err) {
        if (arrete) return
        couper()
        rappels.current.onIndisponible(messageIndisponible(err))
      }
    })()

    return couper
  }, [])

  // plein : le lecteur remplit son parent (caisse plein écran) ; sinon un carré.
  const coin = { position: 'absolute', width: 44, height: 44, borderColor: colors.accent.green, borderStyle: 'solid', borderWidth: 0 }
  return (
    <div style={{ position: plein ? 'absolute' : 'relative', inset: plein ? 0 : undefined, width: '100%', height: plein ? '100%' : undefined, aspectRatio: plein ? undefined : '1 / 1', background: '#000', borderRadius: 16, overflow: 'hidden', border: `1px solid ${colors.border.default}` }}>
      <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      {pret ? (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ position: 'relative', width: 'min(72%, 300px)', aspectRatio: '1 / 1', boxShadow: '0 0 0 999px rgba(0,0,0,0.45)', borderRadius: 14 }}>
            <span style={{ ...coin, top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 14 }} />
            <span style={{ ...coin, top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 14 }} />
            <span style={{ ...coin, bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 14 }} />
            <span style={{ ...coin, bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 14 }} />
          </div>
        </div>
      ) : (
        <p style={{ position: 'absolute', inset: 0, margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 15, textAlign: 'center', padding: 16 }}>
          Ouverture de la caméra...
        </p>
      )}
    </div>
  )
}
