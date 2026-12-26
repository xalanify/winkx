import { CAR_PROMPT, extractJson, looksLikeNoCar, normalizeCarResult, parseCarProse } from './car'

/* ============================================================
   WINKX VISION AI — IA de visão online (sem chave, sem conta)
   - Envia a foto para serviços gratuitos de descrição/visão
   - Pede uma ficha JSON estruturada (marca, modelo, ano, cv, preço)
   - Fallback automático entre dois endpoints compatíveis
   - Se a visão responder em texto livre, extrai a ficha localmente
   ============================================================ */

const ENDPOINTS = [
  { url: 'https://describeimage.dev/api/describe', field: 'question' },
  { url: 'https://visionapi.dev/api/vision/describe', field: 'instruction' },
]

const REQUEST_TIMEOUT_MS = 45000

function fetchWithTimeout(url, options, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer))
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl)
  return res.blob()
}

async function callEndpoint(endpoint, blob, prompt) {
  const form = new FormData()
  form.append('image', blob, 'winkx-scan.jpg')
  form.append(endpoint.field, prompt)

  try {
    const res = await fetchWithTimeout(endpoint.url, {
      method: 'POST',
      body: form,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json().catch(() => null)
    const text = String(data?.text || data?.response || '').trim()
    if (!text) throw new Error('Resposta vazia da IA de visão.')
    return text
  } catch (err) {
    if (err?.name === 'AbortError') throw new Error('Tempo esgotado na IA de visão.')
    throw err
  }
}

export async function scanWithWinkAI(dataUrl, onStatus) {
  const blob = await dataUrlToBlob(dataUrl)
  let lastError = null
  const rawTexts = []

  for (let i = 0; i < ENDPOINTS.length; i++) {
    const endpoint = ENDPOINTS[i]
    try {
      onStatus?.(
        i === 0
          ? 'A identificar marca, modelo, ano, cavalos e preço…'
          : 'A tentar uma segunda fonte de visão…',
      )
      const text = await callEndpoint(endpoint, blob, CAR_PROMPT)
      const parsed = extractJson(text)
      if (!parsed) {
        if (looksLikeNoCar(text)) {
          return {
            detected: false,
            engineLabel: 'WinkX Vision AI',
            confidence: 0,
            warning: '',
          }
        }
        rawTexts.push(text)
        throw new Error('A IA de visão não devolveu uma ficha estruturada.')
      }
      const normalized = normalizeCarResult(parsed, 'WinkX Vision AI')
      if (!normalized.description && normalized.detected) {
        normalized.description = `${[normalized.make, normalized.model].filter(Boolean).join(' ') || normalized.category || 'Veículo'} identificado pela IA de visão.`
      }
      return normalized
    } catch (err) {
      lastError = err
    }
  }

  // Se a visão devolveu uma descrição em texto (sem JSON), extrai a ficha localmente.
  for (const raw of rawTexts) {
    const parsed = parseCarProse(raw)
    if (parsed) {
      const normalized = normalizeCarResult(parsed, 'WinkX Vision AI')
      if (normalized.detected) return normalized
    }
  }

  throw new Error(lastError?.message || 'IA de visão indisponível.')
}
