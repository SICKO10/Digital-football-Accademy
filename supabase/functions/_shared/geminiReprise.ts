// Appel à Gemini avec nouvelles tentatives automatiques.
// Quand Google est saturé (« This model is currently experiencing high demand »),
// la réponse est un 429, 500 ou 503 : on attend un peu et on réessaie, au lieu
// d'afficher une erreur à l'utilisateur. Si la saturation dure, on renvoie un
// message clair en français, dans la même forme que les réponses de Gemini
// (`{ error: { message } }`), pour que chaque fonction le traite comme une erreur.

const CODES_A_REESSAYER = [429, 500, 503]
const PAUSES_MS = [2000, 5000]
const MESSAGE_SATURE = "Le service d'analyse est très sollicité en ce moment. Réessaie dans quelques minutes."

const attendre = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

export async function appelerGemini(url: string, init: RequestInit): Promise<Response> {
  for (let essai = 0; essai <= PAUSES_MS.length; essai++) {
    const response = await fetch(url, init)
    if (response.ok || !CODES_A_REESSAYER.includes(response.status)) return response

    if (essai < PAUSES_MS.length) {
      await attendre(PAUSES_MS[essai])
      continue
    }

    // Dernière tentative échouée : message clair, même forme que Gemini.
    return new Response(JSON.stringify({ error: { message: MESSAGE_SATURE } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  throw new Error('appelerGemini: boucle de reprise inattendue')
}
