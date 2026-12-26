import { CAR_PROMPT, extractJson, normalizeCarResult } from './car'

const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash']

export async function scanWithGemini(dataUrl, apiKey) {
  if (!apiKey) return null
  const comma = dataUrl.indexOf(',')
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const mimeType = /^data:([^;]+)/i.exec(dataUrl)?.[1] || 'image/jpeg'

  let lastError = null
  for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ inline_data: { mime_type: mimeType, data: base64 } }, { text: CAR_PROMPT }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const apiMessage = data?.error?.message || `Erro Gemini (${res.status})`
        const err = new Error(apiMessage)
        err.status = res.status
        throw err
      }
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('') || ''
      const parsed = extractJson(text)
      if (!parsed) throw new Error('Resposta da IA inválida.')
      const label = model.includes('2.5') ? 'Gemini 2.5 Flash' : 'Gemini 2.0 Flash'
      return normalizeCarResult(parsed, label)
    } catch (err) {
      lastError = err
      // Se o modelo não existe/foi descontinuado, tenta o seguinte.
      if (err?.status === 404 || err?.status === 400) continue
      throw err
    }
  }
  throw lastError || new Error('Gemini indisponível.')
}
