/* ============================================================
   WINKX CAR — ficha estruturada, preço e links de mercado
   ============================================================ */

export const CAR_PROMPT = `Identifica o veículo na foto e responde APENAS com um objeto JSON válido, sem markdown, com estas chaves: detected, make, model, trim, year, year_range, hp, engine, fuel, color, plate, category, confidence, price_eur_low, price_eur_high, price_note, description. Usa números inteiros em year, hp e preços em euros. Se não tiveres 100% certeza, dá a tua melhor estimativa para year e hp com base no modelo reconhecido (não uses null se reconheceres o carro). plate só se estiver visível, senão null. color, fuel, category e description em português de Portugal. Preço estimado para Portugal com base em AutoScout24, mobile.de e OLX. year_range é a geração aproximada (ex: 2017-2020). description: 1 a 2 frases. detected=false se não houver carro na imagem.`

const COLOR_MAP = {
  preto: 'Preto',
  black: 'Preto',
  branco: 'Branco',
  white: 'Branco',
  prateado: 'Prateado',
  silver: 'Prateado',
  cinzento: 'Cinzento',
  cinza: 'Cinzento',
  grey: 'Cinzento',
  gray: 'Cinzento',
  vermelho: 'Vermelho',
  red: 'Vermelho',
  azul: 'Azul',
  blue: 'Azul',
  verde: 'Verde',
  green: 'Verde',
  amarelo: 'Amarelo',
  yellow: 'Amarelo',
  laranja: 'Laranja',
  orange: 'Laranja',
  castanho: 'Castanho',
  brown: 'Castanho',
  bege: 'Bege',
  beige: 'Bege',
  dourado: 'Dourado',
  gold: 'Dourado',
  roxo: 'Roxo',
  purple: 'Roxo',
  rosa: 'Rosa',
  pink: 'Rosa',
  bordo: 'Bordô',
  vinho: 'Bordô',
  champagne: 'Champanhe',
  bronze: 'Bronze',
  creme: 'Creme',
}

const COLOR_HEX = {
  Preto: '#0a0a0b',
  Branco: '#e8e6e1',
  Prateado: '#9a9da3',
  Cinzento: '#55595f',
  Vermelho: '#c8272d',
  Azul: '#2957c9',
  Verde: '#2f8f4e',
  Amarelo: '#e8c51d',
  Laranja: '#e87420',
  Castanho: '#6b4a2f',
  Bege: '#cbb994',
  Dourado: '#b9963e',
  Roxo: '#6d3ca8',
  Rosa: '#d95b8a',
  Bordô: '#6d1f2b',
  Champanhe: '#c9b896',
  Bronze: '#9b6a3c',
  Creme: '#e6dcc3',
}

function titleCase(value) {
  const s = String(value || '').trim()
  if (!s) return ''
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function normalizeColor(raw) {
  const s = String(raw || '').trim()
  if (!s) return ''
  const key = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z ]/g, '')
    .trim()
  for (const [term, label] of Object.entries(COLOR_MAP)) {
    const t = term.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (key === t || key.startsWith(t + ' ') || key.includes(' ' + t)) return label
  }
  return titleCase(s)
}

export function colorHexFor(raw, fallback = '#777777') {
  const norm = normalizeColor(raw)
  return COLOR_HEX[norm] || fallback || '#777777'
}

export function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string') return null
  const cleaned = value.replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')
  const match = cleaned.match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const n = Number(match[0])
  return Number.isFinite(n) ? n : null
}

function parseIntSafe(value) {
  const n = toNumber(value)
  return n == null ? null : Math.round(n)
}

function normalizeYear(value, rangeValue) {
  let year = parseIntSafe(value)
  if (year && (year < 1900 || year > 2030)) year = null
  let yearRange = String(rangeValue || '').trim()
  if (!year && yearRange) {
    const m = yearRange.match(/(19|20)\d{2}/)
    if (m) year = Number(m[0])
  }
  if (year && !yearRange) yearRange = String(year)
  if (!yearRange || /^(null|undefined|n\/a)$/i.test(yearRange)) yearRange = ''
  return { year, yearRange }
}

export function normalizePlate(raw) {
  if (raw == null) return null
  let s = String(raw).trim().toUpperCase()
  if (!s || /^(NULL|NONE|N\/A|SEM MATR|UNKNOWN|INDISPONIVEL|INDISPONÍVEL)$/i.test(s)) return null
  s = s.replace(/[^A-Z0-9\- ]/g, '').replace(/\s+/g, ' ').trim()
  const compact = s.replace(/[^A-Z0-9]/g, '')
  if (compact.length < 5) return null
  // Formatos portugueses: AA-00-AA, 00-AA-00, AA-00-00
  const patterns = [
    [/^[A-Z]{2}\d{2}[A-Z]{2}$/, (c) => `${c.slice(0, 2)}-${c.slice(2, 4)}-${c.slice(4, 6)}`],
    [/^\d{2}[A-Z]{2}\d{2}$/, (c) => `${c.slice(0, 2)}-${c.slice(2, 4)}-${c.slice(4, 6)}`],
    [/^[A-Z]{2}\d{4}$/, (c) => `${c.slice(0, 2)}-${c.slice(2, 4)}-${c.slice(4, 6)}`],
  ]
  for (const [re, fmt] of patterns) {
    if (compact.length === 6 && re.test(compact)) return fmt(compact)
  }
  return s.slice(0, 12)
}

export function extractJson(text) {
  if (text && typeof text === 'object') return text
  const raw = String(text || '').trim()
  if (!raw) return null
  const cleaned = raw
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    /* tenta extrair o primeiro objeto */
  }
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start >= 0 && end > start) {
    const candidate = cleaned
      .slice(start, end + 1)
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/,\s*([}\]])/g, '$1')
    try {
      return JSON.parse(candidate)
    } catch {
      /* ignore */
    }
  }
  return null
}

export function looksLikeNoCar(text) {
  return /(não (é|se trata de)|nao (e|se trata de)).{0,40}(carro|veículo|veiculo|automóvel|automovel)|não consigo (identificar|ver|encontrar).{0,40}(carro|veículo|veiculo)|no (car|vehicle|automobile)|not a (photograph of a )?(car|vehicle)|sem (carro|veículo|veiculo)|cannot identify a (car|vehicle)/i.test(
    String(text || ''),
  )
}

export function normalizeCarResult(parsed, engineLabel = 'WinkX Vision AI') {
  if (!parsed || typeof parsed !== 'object') {
    return {
      detected: false,
      engineLabel,
      confidence: 0,
      warning: '',
    }
  }
  const make = titleCase(parsed.make)
  const model = titleCase(parsed.model)
  const trim = titleCase(parsed.trim || parsed.version)
  const engine = String(parsed.engine || parsed.motor || '').trim()
  const fuel = titleCase(parsed.fuel || parsed.combustivel)
  const category = titleCase(parsed.category || parsed.segment || '')
  const color = normalizeColor(parsed.color || parsed.cor)
  const description = String(parsed.description || parsed.descricao || '').trim()
  const { year, yearRange } = normalizeYear(parsed.year, parsed.year_range || parsed.yearRange)
  let hp = parseIntSafe(parsed.hp ?? parsed.power_hp ?? parsed.cavalos)
  if (hp != null && (hp < 20 || hp > 2000)) hp = null
  let confidence = toNumber(parsed.confidence)
  if (confidence == null) confidence = 0.75
  if (confidence > 1) confidence = confidence / 100
  confidence = Math.max(0, Math.min(1, confidence))

  let priceLow = parseIntSafe(parsed.price_eur_low ?? parsed.price_low ?? parsed.preco_min)
  let priceHigh = parseIntSafe(parsed.price_eur_high ?? parsed.price_high ?? parsed.preco_max)
  if (priceLow != null && priceLow < 200) priceLow = null
  if (priceHigh != null && priceHigh < 200) priceHigh = null
  if (priceLow && priceHigh && priceLow > priceHigh) [priceLow, priceHigh] = [priceHigh, priceLow]
  if (priceLow && !priceHigh) priceHigh = Math.round(priceLow * 1.12)
  if (!priceLow && priceHigh) priceLow = Math.round(priceHigh * 0.88)

  const detected =
    parsed.detected === false
      ? false
      : Boolean(make || model || category || parsed.detected === true)

  return {
    detected,
    make,
    model,
    trim,
    engine,
    fuel,
    category,
    color,
    plate: normalizePlate(parsed.plate),
    year,
    yearRange,
    hp,
    confidence,
    description,
    priceLow: priceLow || null,
    priceHigh: priceHigh || null,
    priceNote: String(parsed.price_note || parsed.priceNote || '').trim(),
    engineLabel,
    warning: '',
  }
}

/* ---------- Leitura de descrições em texto livre (fallback sem JSON) ---------- */

const KNOWN_BRANDS = [
  'Alfa Romeo', 'Aston Martin', 'Land Rover', 'Range Rover', 'Mercedes-Benz', 'Mercedes', 'Rolls-Royce',
  'Volkswagen', 'Volvo', 'Toyota', 'Tesla', 'Subaru', 'Suzuki', 'Skoda', 'Škoda', 'Seat', 'Renault',
  'Porsche', 'Peugeot', 'Opel', 'Nissan', 'Mitsubishi', 'Mazda', 'Maserati', 'McLaren', 'Lexus', 'Kia',
  'Jaguar', 'Jeep', 'Hyundai', 'Honda', 'Ford', 'Fiat', 'Ferrari', 'Dacia', 'Cupra', 'Citroën', 'Citroen',
  'Chevrolet', 'Chev', 'Bugatti', 'Bentley', 'Audi', 'BMW', 'BYD', 'Polestar', 'Smart', 'Lamborghini',
  'Lotus', 'Genesis', 'Chrysler', 'Dodge', 'Cadillac', 'Infiniti', 'Acura', 'Isuzu', 'Saab', 'Abarth',
  'Alpine', 'Lancia', 'Maybach', 'Rimac', 'Lucid', 'Rivian', 'Jaecoo', 'Omoda', 'Zeekr', 'XPENG', 'NIO',
  'Leapmotor', 'MG', 'Mini', 'Datsun', 'Daewoo', 'SsangYong', 'Holden', 'Vauxhall', 'Skoda',
].sort((a, b) => b.length - a.length)

const MODEL_STOP = /\b(with|from|seen|driving|parked|is|are|was|were|in|on|at|the|a|an|and|or|of|for|by|to|around|roughly|about|approximately|specifically|which|that|has|had|its|model|version|generation|second|third|first|fourth|fifth|facelift|pre|restyling|produces|producing|could|appears|looks|sedan|saloon|berlina|suv|coupé|coupe|hatchback|wagon|convertible|colour|color|preto|preta|black|white|branco|branca|grey|gray|silver|prateado|red|blue|azul|vermelho|verde|amarelo|cinzento|cinza|laranja|castanho|bege|de|do|da|dos|das|com|em|para|num|numa|uma|um|é|e)\b/i

function parseAmount(raw) {
  const s = String(raw || '').replace(/\s/g, '')
  if (!s) return null
  let normalized
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) normalized = s.replace(/[.,]/g, '')
  else normalized = s.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

export function parseCarProse(text) {
  const raw = String(text || '').trim()
  if (!raw) return null
  const lower = raw.toLowerCase()

  let make = ''
  let brandEnd = -1
  for (const brand of KNOWN_BRANDS) {
    const re = new RegExp(`(^|[^a-z])(${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=[^a-z]|$)`, 'i')
    const m = re.exec(raw)
    if (m) {
      make = brand === 'VW' ? 'Volkswagen' : brand === 'Chev' ? 'Chevrolet' : brand
      brandEnd = m.index + m[0].length
      break
    }
  }

  let model = ''
  let trim = ''
  if (brandEnd >= 0) {
    const tail = raw.slice(brandEnd, brandEnd + 70).replace(/^[\s,:;–—-]+/, '')
    let chunk = tail.split(/[.,;:()\n]/)[0] || ''
    const stopAt = chunk.search(MODEL_STOP)
    if (stopAt > 0) chunk = chunk.slice(0, stopAt)
    const tokens = chunk.trim().split(/\s+/).filter(Boolean).slice(0, 4)
    while (tokens.length && MODEL_STOP.test(tokens[tokens.length - 1])) tokens.pop()
    if (tokens.length) {
      const trimRe = /^(\d{2,4}[a-z]{1,3}|[a-z]\d{2,3}|4s|gts|gts?|turbo s?|gt|rs|sti|amg|gti|gtd|tdi|tsi|tfsi|tsi|hybrid|e-hybrid|m sport|s line|r-line)$/i
      if (tokens.length >= 2 && trimRe.test(tokens[tokens.length - 1])) {
        trim = tokens.pop()
      }
      model = tokens.join(' ')
    }
    if (!trim) {
      const trimHit = raw.slice(brandEnd, brandEnd + 130).match(/\b(\d{3}[a-z]|\d{2}[a-z]|4S|GTS|Turbo S?|GT|RS|STI|AMG|GTI|GTD|TDI|TSI|TFSI|M Sport|S Line|R-Line)\b/i)
      if (trimHit) trim = trimHit[1]
    }
  }

  // Ano / geração
  const years = [...raw.matchAll(/\b(19\d{2}|20[0-2]\d)\b/g)].map((m) => Number(m[1])).filter((y) => y >= 1980 && y <= 2030)
  let year = years.length ? years[0] : null
  let yearRange = ''
  const rangeMatch = raw.match(/\b(19\d{2}|20[0-2]\d)\s*(?:to|and|a|-|–|—)\s*(19\d{2}|20[0-2]\d)\b/i)
  if (rangeMatch) {
    const a = Number(rangeMatch[1])
    const b = Number(rangeMatch[2])
    if (b >= a && a >= 1980 && b <= 2030) {
      year = a
      yearRange = `${a}-${b}`
    }
  } else if (year) {
    yearRange = String(year)
  }

  // Potência
  let hp = null
  const hpMatch = raw.match(/\b(\d{2,4})\s*(?:hp|cv|cavalos|ps|horsepower)\b/i)
  if (hpMatch) {
    const n = Number(hpMatch[1])
    if (n >= 30 && n <= 2000) hp = n
  }

  // Preço / intervalo
  let priceLow = null
  let priceHigh = null
  const rangePrice = raw.match(
    /(?:between|from|entre|de)\s+(?:about\s+|around\s+|roughly\s+|cerca de\s+|aproximadamente\s+)?([\d][\d.,]*)\s*(?:€|euros?|eur)?\s*(?:and|to|a|-|–|—)\s*([\d][\d.,]*)\s*(?:€|euros?|eur)/i,
  )
  if (rangePrice) {
    priceLow = parseAmount(rangePrice[1])
    priceHigh = parseAmount(rangePrice[2])
  }
  if (!priceLow || !priceHigh) {
    const currencyNums = []
    for (const m of raw.matchAll(/(\d[\d.,]*)\s*(?:€|euros?|eur)\b/gi)) currencyNums.push(parseAmount(m[1]))
    for (const m of raw.matchAll(/(?:€|eur)\s*(\d[\d.,]*)/gi)) currencyNums.push(parseAmount(m[1]))
    const valid = currencyNums.filter((n) => n != null && n >= 500 && n <= 5000000)
    if (valid.length >= 2) {
      priceLow = Math.min(...valid)
      priceHigh = Math.max(...valid)
    } else if (valid.length === 1) {
      const p = valid[0]
      priceLow = Math.round(p * 0.9 / 100) * 100
      priceHigh = Math.round(p * 1.1 / 100) * 100
    }
  }
  if (priceLow && priceHigh && priceLow > priceHigh) [priceLow, priceHigh] = [priceHigh, priceLow]
  if (priceLow == null && priceHigh == null) {
    const nums = []
    for (const m of raw.matchAll(/\b(\d[\d.,]{2,})\b/g)) {
      const after = raw.slice(m.index + m[0].length, m.index + m[0].length + 8)
      if (/^\s*(km|kms|quil[oó]metros|miles|mi)\b/i.test(after)) continue
      const n = parseAmount(m[1])
      if (n != null && n >= 2000 && n <= 5000000 && !(n >= 1980 && n <= 2030)) nums.push(n)
    }
    if (nums.length >= 2) {
      priceLow = Math.min(...nums)
      priceHigh = Math.max(...nums)
    } else if (nums.length === 1) {
      priceLow = Math.round(nums[0] * 0.9 / 100) * 100
      priceHigh = Math.round(nums[0] * 1.1 / 100) * 100
    }
  }

  // Cor
  let color = ''
  const colorEntries = Object.entries(COLOR_MAP).sort((a, b) => b[0].length - a[0].length)
  for (const [term, label] of colorEntries) {
    const plain = term.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const re = new RegExp(`\\b${plain}\\b`, 'i')
    const rawPlain = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (re.test(rawPlain)) {
      color = label
      break
    }
  }

  // Matrícula
  let plate = null
  const plateCtx = raw.match(
    /(?:plate|matr[íi]cula|registration)[\s\S]{0,40}?\b([A-Z0-9]{2,4}[- ][A-Z0-9]{2,4}(?:[- ][A-Z0-9]{2,4})?)\b/i,
  )
  if (plateCtx) plate = normalizePlate(plateCtx[1])
  if (!plate) {
    const ptPlate = raw.match(/\b(?:[A-Z]{2}-\d{2}-[A-Z]{2}|\d{2}-[A-Z]{2}-\d{2}|[A-Z]{2}-\d{2}-\d{2})\b/)
    if (ptPlate) plate = normalizePlate(ptPlate[0])
  }

  // Categoria
  let category = ''
  if (/suv|crossover|4x4|jipe/i.test(raw)) category = 'SUV'
  else if (/pickup|pick-up/i.test(raw)) category = 'Pickup'
  else if (/convertible|cabrio|roadster|descapot/i.test(raw)) category = 'Conversível'
  else if (/coupé|coupe/i.test(raw)) category = 'Coupé'
  else if (/station wagon|wagon|familiar|estate/i.test(raw)) category = 'Station Wagon'
  else if (/hatchback|hatch|citadino|compact/i.test(raw)) category = 'Citadino'
  else if (/minivan|monovolume|van\b/i.test(raw)) category = 'Monovolume'
  else if (/sports?\s+saloon|berlina\s+desportiva|sports?\s+sedan/i.test(raw)) category = 'Berlina desportiva'
  else if (/sports?\s+car|supercar|desportivo/i.test(raw)) category = 'Desportivo'
  else if (/sedan|saloon|berlina|limousine/i.test(raw)) category = 'Berlina'
  else if (/luxury/i.test(raw)) category = 'Premium'

  // Combustível
  let fuel = ''
  if (/plug-in hybrid|híbrido plug|hibrido plug/i.test(raw)) fuel = 'Híbrido Plug-in'
  else if (/hybrid|híbrido|hibrido/i.test(raw)) fuel = 'Híbrido'
  else if (/electric|elétric|eletric|battery|ev\b/i.test(raw)) fuel = 'Elétrico'
  else if (/diesel|gasóleo|gasoleo|tdi|dci|hdi|bluetec/i.test(raw)) fuel = 'Gasóleo'
  else if (/petrol|gasolina|benzin|tsi|tfsi/i.test(raw)) fuel = 'Gasolina'

  let confidence = 0.65
  const confMatch = raw.match(/(?:confidence|confiança)[^.]{0,25}?(\d{1,3}(?:[.,]\d+)?)\s*(%?)/i)
  if (confMatch) {
    let c = Number(confMatch[1].replace(',', '.'))
    if (confMatch[2] === '%' || c > 1) c = c / 100
    if (Number.isFinite(c)) confidence = Math.max(0, Math.min(1, c))
  }

  if (!make && !model && !category) return null

  return {
    detected: true,
    make,
    model,
    trim,
    year,
    year_range: yearRange,
    hp,
    engine: '',
    fuel,
    color,
    plate,
    category,
    confidence,
    price_eur_low: priceLow || null,
    price_eur_high: priceHigh || null,
    price_note: priceLow || priceHigh ? 'Estimativa para Portugal com base em AutoScout24, mobile.de e OLX.' : '',
    description: raw.length > 500 ? raw.slice(0, 497).trimEnd() + '…' : raw,
  }
}

/* ---------- Estimativa local de preço (fallback se a IA não devolver) ---------- */

const PREMIUM_MULT = [
  [/ferrari|lamborghini|mclaren|bugatti|koenigsegg|pagani|rolls[- ]?royce|bentley/i, 3.2],
  [/aston martin|maserati|lotus/i, 2.2],
  [/porsche/i, 2.2],
  [/mercedes|bmw|audi|lexus|jaguar|land[- ]?rover|tesla|volvo|alfa romeo|genesis|polestar/i, 1.38],
  [/dacia|sandero|spring/i, 0.72],
]

const SEGMENT_BASE = [
  [/desportivo|sport|supercar|exótico|exotico|hypercar/i, 62000],
  [/coupé|coupe/i, 48000],
  [/suv|4x4|jipe|crossover/i, 38000],
  [/pickup/i, 36000],
  [/station|familiar|wagon|touring|avant/i, 32000],
  [/monovolume|minivan|mpv/i, 32000],
  [/furgão|furgao|van/i, 28000],
  [/citadino|compacto|hatch|pequeno/i, 21000],
  [/berlina|sedan|limousine|limusina/i, 34000],
]

export function estimateLocalPrice({ make, model, year, hp, category } = {}) {
  if (!make && !model) return null
  const text = `${category || ''}`
  let base = 32000
  for (const [re, val] of SEGMENT_BASE) {
    if (re.test(text)) {
      base = val
      break
    }
  }
  const brandText = `${make || ''} ${model || ''}`
  let multiplier = 1
  for (const [re, val] of PREMIUM_MULT) {
    if (re.test(brandText)) {
      multiplier = val
      break
    }
  }
  base *= multiplier
  if (hp && hp >= 400) base *= 1.24
  else if (hp && hp >= 280) base *= 1.12
  else if (hp && hp < 90) base *= 0.85

  const currentYear = new Date().getFullYear()
  const age = year ? Math.max(0, currentYear - year) : 5
  const retention = age === 0 ? 1 : 0.86 * Math.pow(0.9, Math.max(0, age - 1))
  const value = Math.max(base * Math.max(retention, 0.1), 2500)
  const round = (n) => Math.max(500, Math.round(n / 500) * 500)
  return {
    low: round(value * 0.85),
    high: round(value * 1.15),
    note: 'Estimativa local aproximada (a IA não devolveu preço). Confirma os valores reais nos anúncios.',
    source: 'local',
  }
}

/* ---------- Helpers de apresentação ---------- */

export function formatEuro(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return ''
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(n)
  } catch {
    return `${Math.round(n)} €`
  }
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function marketLinks({ make, model } = {}) {
  const query = [make, model].filter(Boolean).join(' ').trim()
  if (!query) return []
  const slug = slugify(query)
  return [
    {
      id: 'autoscout24',
      label: 'AutoScout24',
      url: `https://www.autoscout24.pt/lst?atype=C&cy=P&desc=0&sort=price&ustate=N%2CU&q=${encodeURIComponent(query)}`,
    },
    {
      id: 'mobile',
      label: 'mobile.de',
      url: `https://suchen.mobile.de/auto/${slug}.html`,
    },
    {
      id: 'olx',
      label: 'OLX',
      url: `https://www.olx.pt/carros-motos-e-barcos/carros/q-${slug}/`,
    },
  ]
}
