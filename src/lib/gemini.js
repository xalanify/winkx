const PROMPT = `Analisa esta imagem de um carro. Responde APENAS com JSON válido (sem markdown, sem texto extra) com as chaves:
{"detected": boolean, "make": string, "model": string, "year": number|null, "color": string, "plate": string|null, "category": string, "confidence": number entre 0 e 1, "description": string em português de Portugal}
Se houver uma matrícula visível e legível, coloca-a em "plate" (formato português, ex: AA-00-AA). Se não houver carro, detected=false.`

function extractJson(text) {
  const s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(s)
  } catch {
    const m = s.match(/\{[\s\S]*\}/)
    if (m) {
      try { return JSON.parse(m[0]) } catch { /* ignore */ }
    }
  }
  return null
}

export async function scanWithGemini(dataUrl, apiKey) {
  if (!apiKey) return null
  const comma = dataUrl.indexOf(',')
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { inline_data: { mime_type: 'image/jpeg', data: base64 } },
            { text: PROMPT },
          ],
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
    throw new Error(data?.error?.message || `Erro Gemini (${res.status})`)
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  const parsed = extractJson(text)
  if (!parsed) throw new Error('Resposta da IA inválida.')
  return {
    detected: parsed.detected !== false,
    make: String(parsed.make || '').trim(),
    model: String(parsed.model || '').trim(),
    year: parsed.year ? Number(parsed.year) || null : null,
    color: String(parsed.color || '').trim(),
    plate: parsed.plate ? String(parsed.plate).toUpperCase().trim() : null,
    category: String(parsed.category || '').trim(),
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.7)),
    description: String(parsed.description || '').trim(),
    engine: 'Gemini 2.0 Flash (cloud)',
  }
}
