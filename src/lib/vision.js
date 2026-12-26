import { createWorker } from 'tesseract.js'

/* ============================================================
   WINKX VISION — IA local no dispositivo
   - MobileViT (Transformers.js) classifica o veículo
   - Análise de píxeis identifica a cor dominante
   - Tesseract.js lê a matrícula (OCR)
   Tudo corre no browser (sem chaves, sem servidor).
   ============================================================ */

let classifierPromise = null
let ocrWorkerPromise = null

const CAR_TYPE_RULES = [
  [/sports car|sport car|race car|racer/i, 'Desportivo'],
  [/convertible/i, 'Conversível'],
  [/jeep|landrover|land rover/i, 'SUV / 4x4'],
  [/pickup/i, 'Pickup'],
  [/minivan/i, 'Monovolume'],
  [/station wagon|beach wagon/i, 'Station Wagon'],
  [/limousine/i, 'Limousine'],
  [/cab|taxicab|taxi/i, 'Citadino'],
  [/moving van|police van|van/i, 'Furgão'],
  [/passenger car|coach|carriage/i, 'Ligeiro de passageiros'],
  [/tow truck/i, 'Reboque'],
  [/golfcart/i, 'Carrinho de golfe'],
]

const COLOR_NAMES = [
  [0, 'Vermelho'],
  [18, 'Laranja'],
  [38, 'Amarelo'],
  [70, 'Verde'],
  [160, 'Ciano'],
  [190, 'Azul'],
  [255, 'Roxo'],
  [290, 'Rosa'],
  [330, 'Vermelho'],
]

async function getClassifier(onProgress) {
  if (!classifierPromise) {
    classifierPromise = (async () => {
      const { pipeline, env } = await import('@xenova/transformers')
      env.allowLocalModels = false
      env.useBrowserCache = true
      return pipeline('image-classification', 'Xenova/mobilevit-small', {
        quantized: false,
        progress_callback: (p) => {
          if (!onProgress) return
          if (p?.status === 'progress' && p.total && p.loaded) {
            onProgress({ phase: 'model', pct: Math.round((p.loaded / p.total) * 100), file: p.file })
          }
        },
      })
    })().catch((err) => {
      classifierPromise = null
      throw err
    })
  }
  return classifierPromise
}

async function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem.'))
    img.src = dataUrl
  })
}

/* Redimensiona e comprime qualquer foto (câmara, galeria ou exemplo) para JPEG */
export async function compressImageSource(source, maxSide = 1280, quality = 0.86) {
  let src = source
  let objectUrl = null
  if (typeof Blob !== 'undefined' && source instanceof Blob) {
    src = URL.createObjectURL(source)
    objectUrl = src
  }
  try {
    const img = await loadImage(src)
    const width = img.naturalWidth || img.width
    const height = img.naturalHeight || img.height
    if (!width || !height) throw new Error('Imagem inválida.')
    const scale = Math.min(1, maxSide / Math.max(width, height))
    const w = Math.max(1, Math.round(width * scale))
    const h = Math.max(1, Math.round(height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', quality)
  } catch {
    throw new Error('Não foi possível ler a imagem. Tenta uma foto JPEG ou PNG.')
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }
}

export async function extractColor(dataUrl) {
  try {
    const img = await loadImage(dataUrl)
    const c = document.createElement('canvas')
    const w = 96
    const h = Math.max(1, Math.round((img.height / img.width) * w))
    c.width = w
    c.height = h
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)
    let r = 0, g = 0, b = 0, satCount = 0, bright = 0, count = 0
    const hueBins = new Array(36).fill(0)
    // Zona central do veículo (evita céu, estrada e moldura da foto)
    for (let y = Math.floor(h * 0.36); y < Math.floor(h * 0.8); y += 2) {
      for (let x = Math.floor(w * 0.24); x < Math.floor(w * 0.76); x += 2) {
        const i = (y * w + x) * 4
        const rr = data[i], gg = data[i + 1], bb = data[i + 2]
        const max = Math.max(rr, gg, bb)
        const min = Math.min(rr, gg, bb)
        const lum = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb
        count++
        bright += lum
        if (lum < 24 || lum > 246) continue
        const sat = max === 0 ? 0 : (max - min) / max
        if (sat > 0.32 && max > 75) {
          let hh = 0
          const d = max - min
          if (d > 0) {
            if (max === rr) hh = ((gg - bb) / d) % 6
            else if (max === gg) hh = (bb - rr) / d + 2
            else hh = (rr - gg) / d + 4
            hh *= 60
            if (hh < 0) hh += 360
          }
          satCount++
          hueBins[Math.floor(hh / 10) % 36] += sat
          r += rr; g += gg; b += bb
        }
      }
    }
    if (!count) return { name: 'Desconhecida', hex: '#777777' }
    if (satCount / count > 0.22) {
      const bestBin = hueBins.indexOf(Math.max(...hueBins))
      const hue = bestBin * 10 + 5
      let name = 'Vermelho'
      for (const [maxHue, label] of COLOR_NAMES) {
        if (hue < maxHue) { name = label; break }
      }
      const avgR = Math.round(r / satCount)
      const avgG = Math.round(g / satCount)
      const avgB = Math.round(b / satCount)
      return {
        name,
        hex: `#${[avgR, avgG, avgB].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`,
      }
    }
    const avgLum = bright / count
    if (avgLum < 78) return { name: 'Preto', hex: '#0a0a0b' }
    if (avgLum < 132) return { name: 'Cinzento escuro', hex: '#3a3b3e' }
    if (avgLum < 192) return { name: 'Prateado', hex: '#9a9da3' }
    return { name: 'Branco', hex: '#e8e6e1' }
  } catch {
    return { name: 'Desconhecida', hex: '#777777' }
  }
}

export function mapCarClass(label) {
  for (const [re, pt] of CAR_TYPE_RULES) {
    if (re.test(String(label || ''))) return pt
  }
  return null
}

export async function classifyVehicle(dataUrl, onProgress) {
  try {
    const classifier = await getClassifier(onProgress)
    onProgress?.({ phase: 'infer', pct: 70 })
    const output = await classifier(dataUrl, { topk: 5 })
    const list = Array.isArray(output) ? output : output ? [output] : []
    const normalized = list.map((p) => ({
      label: String(p.label || ''),
      score: Number(p.score) || 0,
    }))
    let found = null
    for (const p of normalized) {
      const mapped = mapCarClass(p.label)
      if (mapped) {
        found = { category: mapped, rawLabel: p.label, confidence: Math.round(p.score * 1000) / 1000 }
        break
      }
    }
    if (!found) {
      const top = normalized[0]
      found = {
        category: 'Veículo',
        rawLabel: top?.label || 'veículo',
        confidence: Math.round((top?.score || 0.35) * 0.75 * 1000) / 1000,
      }
    }
    return { ...found, predictions: normalized, engine: 'WinkX Vision (local)' }
  } catch (err) {
    return {
      category: 'Veículo',
      rawLabel: 'modelo local indisponível',
      confidence: 0.35,
      predictions: [],
      engine: 'WinkX Vision (modo básico)',
      warning: err?.message || 'Falha na IA local',
    }
  }
}

export async function readPlate(dataUrl, onProgress) {
  try {
    onProgress?.({ phase: 'ocr', pct: 80 })
    if (!ocrWorkerPromise) {
      ocrWorkerPromise = (async () => {
        const worker = await createWorker('eng', 1, {
          logger: (m) => {
            if (m?.status === 'recognizing text') {
              onProgress?.({ phase: 'ocr', pct: 80 + Math.round((m.progress || 0) * 15) })
            }
          },
        })
        await worker.setParameters({
          tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',
          preserve_interword_spaces: '1',
        })
        return worker
      })().catch((err) => {
        ocrWorkerPromise = null
        throw err
      })
    }
    const worker = await ocrWorkerPromise
    const res = await worker.recognize(dataUrl)
    const text = String(res?.data?.text || '')
    const confidence = Math.round(Number(res?.data?.confidence) || 0)
    return { plate: parsePlate(text), text, confidence }
  } catch {
    return { plate: null, text: '', confidence: 0 }
  }
}

export function parsePlate(rawText) {
  const cleaned = String(rawText || '').toUpperCase()
  const compact = cleaned
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, '0')
    .replace(/I/g, '1')
  const candidates = []
  const re1 = /[A-Z]{2}\d{2}[A-Z]{2}/g
  const re2 = /\d{2}[A-Z]{2}\d{2}/g
  const re3 = /[A-Z]{2}\d{2}\d{2}/g
  for (const re of [re1, re2, re3]) {
    const m = compact.match(re)
    if (m) candidates.push(...m)
  }
  if (!candidates.length) return null
  const best = candidates[0]
  if (best.length !== 6) return null
  return `${best.slice(0, 2)}-${best.slice(2, 4)}-${best.slice(4, 6)}`
}
