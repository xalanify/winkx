import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  ScanLine,
  Upload,
  X,
  RotateCcw,
  History as HistoryIcon,
  Info,
  Settings,
  ShieldCheck,
  Share,
  PlusSquare,
  Smartphone,
  ChevronRight,
  Check,
  AlertTriangle,
  Sparkles,
  Zap,
  Lock,
  Trash2,
  Download,
  Eye,
  EyeOff,
  Cpu,
  Image as ImageIcon,
} from 'lucide-react'
import { isIOS, isMobileDevice, isStandalonePWA, isSecureCameraContext } from './lib/platform'
import { classifyVehicle, extractColor, readPlate } from './lib/vision'
import { scanWithGemini } from './lib/gemini'
import { loadHistory, saveHistory } from './lib/history'

const VERSION = '0.1.0'
const APP_KEY = 'winkx.geminiKey'

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

/* ============================================================
   INSTALL GATE — aparece em telemóvel se não estiver em PWA
   ============================================================ */
function InstallGate({ onContinue, onInstalled }) {
  const ios = isIOS()
  const [deferred, setDeferred] = useState(null)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setDeferred(e)
    }
    const onInstalled = () => onInstalled?.()
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [onInstalled])

  const instalar = async () => {
    if (!deferred) return
    setInstalling(true)
    try {
      deferred.prompt()
      const choice = await deferred.userChoice
      if (choice?.outcome === 'accepted') onInstalled?.()
    } catch {
      /* ignore */
    } finally {
      setInstalling(false)
      setDeferred(null)
    }
  }

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <div className="gate-glow" aria-hidden="true" />
      <div className="gate-card">
        <div className="gate-brand">
          <img src="/winkx/icon-192.png" alt="" className="gate-icon" />
          <div>
            <p className="eyebrow">WinkX · Beta {VERSION}</p>
            <h1 id="gate-title" className="gate-title">
              Instala a app <em>WinkX</em>
            </h1>
          </div>
        </div>

        <p className="gate-lead">
          Estás a abrir o WinkX no navegador do telemóvel. Instala-o como <b>app PWA</b> para uma
          experiência em ecrã inteiro, mais rápida e com acesso direto à câmara.
        </p>

        {ios ? (
          <div className="gate-steps">
            <div className="gate-step">
              <span className="gate-step-num">1</span>
              <div>
                <strong>Toca em Partilhar</strong>
                <p>
                  Na barra do Safari, toca no ícone <Share className="inline-ico" /> (quadrado com
                  seta para cima).
                </p>
              </div>
            </div>
            <div className="gate-step">
              <span className="gate-step-num">2</span>
              <div>
                <strong>Adicionar ao Ecrã Principal</strong>
                <p>
                  Desliza o menu e escolhe <PlusSquare className="inline-ico" />{' '}
                  <b>Adicionar ao Ecrã Principal</b>.
                </p>
              </div>
            </div>
            <div className="gate-step">
              <span className="gate-step-num">3</span>
              <div>
                <strong>Abre o WinkX pelo ícone</strong>
                <p>O ecrã de instalação deixa de aparecer e entras direto no scanner.</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="gate-steps">
            {deferred ? (
              <button type="button" className="btn btn-primary btn-lg gate-install-btn" onClick={instalar} disabled={installing}>
                <Download className="h-5 w-5" /> {installing ? 'A instalar…' : 'Instalar WinkX'}
              </button>
            ) : (
              <div className="gate-android-tip">
                <span className="gate-step-num">1</span>
                <div>
                  <strong>Menu do navegador</strong>
                  <p>
                    Toca nos <b>três pontos ⋮</b> (Chrome/Edge) e escolhe <b>Instalar aplicação</b>{' '}
                    ou <b>Adicionar ao ecrã principal</b>.
                  </p>
                </div>
              </div>
            )}
            <div className="gate-step">
              <span className="gate-step-num">2</span>
              <div>
                <strong>Confirma a instalação</strong>
                <p>O WinkX fica no teu ecrã principal como uma app normal.</p>
              </div>
            </div>
            <div className="gate-step">
              <span className="gate-step-num">3</span>
              <div>
                <strong>Abre pelo ícone WinkX</strong>
                <p>Entras em modo app, em ecrã inteiro, com a câmara pronta a usar.</p>
              </div>
            </div>
          </div>
        )}

        <div className="gate-appinfo">
          <div className="gate-appinfo-row"><Smartphone className="h-4 w-4" /> PWA para Android e iPhone</div>
          <div className="gate-appinfo-row"><ShieldCheck className="h-4 w-4" /> IA local no teu dispositivo</div>
        </div>

        <button type="button" className="gate-skip" onClick={onContinue}>
          Continuar no navegador <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

/* ============================================================
   RESULTADO DO SCAN
   ============================================================ */
function ResultSheet({ result, onClose, onNewScan, onPlateChange }) {
  const [editPlate, setEditPlate] = useState(false)
  const [plateValue, setPlateValue] = useState(result.plate || '')

  useEffect(() => {
    setPlateValue(result.plate || '')
    setEditPlate(false)
  }, [result.id, result.plate])

  const aplicarPlate = () => {
    const clean = plateValue.trim().toUpperCase().slice(0, 12)
    onPlateChange?.(clean || null)
    setEditPlate(false)
  }

  if (!result.detected) {
    return (
      <div className="result-sheet" role="dialog" aria-modal="true" aria-label="Resultado do scan">
        <div className="result-scroll">
          <div className="result-photo">
            <img src={result.image} alt="Foto capturada" />
            <div className="result-photo-shade" />
            <button type="button" className="round-btn result-back" onClick={onClose} aria-label="Fechar">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="result-nodetect">
            <span className="result-nodetect-ico"><AlertTriangle className="h-7 w-7" /></span>
            <h2>Não consegui detetar um carro</h2>
            <p>Tenta outra vez com o carro inteiro dentro do enquadramento, boa luz e a matrícula visível.</p>
            <button type="button" className="btn btn-primary btn-lg" onClick={onNewScan}>
              <RotateCcw className="h-4 w-4" /> Tentar novamente
            </button>
          </div>
        </div>
      </div>
    )
  }

  const conf = Math.round((Number(result.confidence) || 0) * 100)

  return (
    <div className="result-sheet" role="dialog" aria-modal="true" aria-label="Resultado do scan">
      <div className="result-scroll">
        <div className="result-photo">
          <img src={result.image} alt="Foto do veículo" />
          <div className="result-photo-shade" />
          <span className="hud-corner tl" /><span className="hud-corner tr" />
          <span className="hud-corner bl" /><span className="hud-corner br" />
          <button type="button" className="round-btn result-back" onClick={onClose} aria-label="Fechar resultado">
            <X className="h-5 w-5" />
          </button>
          <div className="result-photo-tag">
            <span className="dot-live" /> VEÍCULO IDENTIFICADO
          </div>
          <div className="result-photo-engine">
            <Cpu className="h-3 w-3" /> {result.engineLabel}
          </div>
        </div>

        <div className="result-body">
          <div className="result-kicker">
            <span>WINKX SCAN</span>
            <span>{formatDate(result.ts)}</span>
          </div>

          <h2 className="result-title">{result.title}</h2>
          {result.subtitle && <p className="result-subtitle">{result.subtitle}</p>}

          <div className="plate-row">
            <div className="plate-box" aria-label={`Matrícula ${result.plate || 'não detetada'}`}>
              <span className="plate-eu">PT</span>
              <span className="plate-chars">{result.plate || 'SEM MATRÍCULA'}</span>
            </div>
            <div className="plate-side">
              {editPlate ? (
                <div className="plate-edit">
                  <input
                    value={plateValue}
                    onChange={(e) => setPlateValue(e.target.value.toUpperCase())}
                    maxLength={10}
                    placeholder="AA-00-AA"
                    aria-label="Corrigir matrícula"
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={aplicarPlate}>
                    OK
                  </button>
                </div>
              ) : (
                <button type="button" className="plate-correct" onClick={() => setEditPlate(true)}>
                  {result.plate ? 'A matrícula está errada?' : 'Adicionar matrícula'}
                </button>
              )}
              <span className="plate-source">
                {result.plateSource === 'ocr' ? 'OCR no dispositivo' : result.plateSource === 'cloud' ? 'IA avançada' : 'Sem leitura'}
              </span>
            </div>
          </div>

          <div className="result-grid">
            <div className="info-card">
              <span className="info-label">Classe</span>
              <strong>{result.category || 'Veículo'}</strong>
            </div>
            <div className="info-card">
              <span className="info-label">Cor</span>
              <strong className="color-value">
                <span className="color-dot" style={{ background: result.colorHex || '#777' }} />
                {result.color || 'Desconhecida'}
              </strong>
            </div>
            {result.year && (
              <div className="info-card">
                <span className="info-label">Ano</span>
                <strong>{result.year}</strong>
              </div>
            )}
            <div className="info-card">
              <span className="info-label">Confiança IA</span>
              <strong>{conf}%</strong>
              <div className="conf-bar"><span style={{ width: `${Math.max(5, Math.min(100, conf))}%` }} /></div>
            </div>
          </div>

          <div className="result-desc">
            <p className="result-desc-label"><Sparkles className="h-3.5 w-3.5" /> Leitura WinkX</p>
            <p>{result.description}</p>
          </div>

          {result.warning && (
            <p className="result-warning"><AlertTriangle className="h-4 w-4" /> {result.warning}</p>
          )}

          <div className="result-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={onNewScan}>
              <RotateCcw className="h-4 w-4" /> Novo scan
            </button>
            <button type="button" className="btn btn-ghost btn-lg" onClick={onClose}>
              <Check className="h-4 w-4" /> Guardado
            </button>
          </div>
          <p className="result-foot">Beta {VERSION} · resultados por IA podem variar</p>
        </div>
      </div>
    </div>
  )
}

/* ============================================================
   APP
   ============================================================ */
export default function App() {
  const [gateOpen, setGateOpen] = useState(() => isMobileDevice() && !isStandalonePWA())
  const [tab, setTab] = useState('scan')
  const [history, setHistory] = useState(() => loadHistory())
  const [result, setResult] = useState(null)
  const [resultOpen, setResultOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [geminiKey, setGeminiKey] = useState(() => {
    try { return localStorage.getItem(APP_KEY) || '' } catch { return '' }
  })
  const [showKey, setShowKey] = useState(false)

  const [cameraState, setCameraState] = useState('idle') // idle | requesting | ready | denied | unavailable
  const [cameraError, setCameraError] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanImage, setScanImage] = useState(null)
  const [scanStatus, setScanStatus] = useState('')
  const [scanPct, setScanPct] = useState(0)
  const [scanWarning, setScanWarning] = useState('')

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const canvasRef = useRef(null)
  const fileRef = useRef(null)

  const stopCamera = useCallback(() => {
    const stream = streamRef.current
    if (stream) {
      stream.getTracks().forEach((t) => {
        try { t.stop() } catch { /* ignore */ }
      })
    }
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const startCamera = useCallback(async () => {
    setCameraError('')
    if (!isSecureCameraContext()) {
      setCameraState('unavailable')
      setCameraError('A câmara só funciona em HTTPS ou localhost.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('unavailable')
      setCameraError('Este navegador não suporta acesso à câmara.')
      return
    }
    setCameraState('requesting')
    try {
      let stream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        })
      } catch (firstErr) {
        if (firstErr?.name === 'NotAllowedError' || firstErr?.name === 'SecurityError') throw firstErr
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment' } }).catch(
          () => navigator.mediaDevices.getUserMedia({ audio: false, video: true }),
        )
      }
      if (streamRef.current) {
        stream.getTracks().forEach((t) => t.stop())
      }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setCameraState('ready')
    } catch (err) {
      const name = err?.name || ''
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setCameraState('denied')
        setCameraError('Permissão de câmara negada. Ativa a câmara nas definições do navegador e tenta outra vez.')
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraState('unavailable')
        setCameraError('Não encontrei nenhuma câmara neste dispositivo. Podes escolher uma foto.')
      } else {
        setCameraState('unavailable')
        setCameraError('Não foi possível abrir a câmara. Podes tentar novamente ou escolher uma foto.')
      }
    }
  }, [])

  useEffect(() => {
    if (gateOpen || tab !== 'scan' || resultOpen || scanning) {
      stopCamera()
      return undefined
    }
    startCamera()
    return () => {
      stopCamera()
    }
  }, [gateOpen, tab, resultOpen, scanning, startCamera, stopCamera])

  useEffect(() => () => stopCamera(), [stopCamera])

  const saveKey = (value) => {
    const v = value.trim()
    setGeminiKey(v)
    try {
      if (v) localStorage.setItem(APP_KEY, v)
      else localStorage.removeItem(APP_KEY)
    } catch { /* ignore */ }
  }

  const addHistory = (item) => {
    setHistory((prev) => {
      const next = [item, ...prev].slice(0, 24)
      saveHistory(next)
      return next
    })
  }

  const analyze = useCallback(async (dataUrl) => {
    setScanning(true)
    setScanPct(4)
    setScanStatus('A preparar a imagem…')
    setScanWarning('')
    setScanImage(dataUrl)

    let cloud = null
    let cloudError = ''
    try {
      if (geminiKey) {
        try {
          setScanStatus('A consultar a IA avançada…')
          setScanPct(18)
          cloud = await scanWithGemini(dataUrl, geminiKey)
        } catch (e) {
          cloud = null
          cloudError = e?.message || 'IA avançada indisponível — usei a IA local.'
        }
      }

      let localClass = null
      let plateData = { plate: null, text: '', confidence: 0 }
      let color = { name: 'Desconhecida', hex: '#777777' }

      if (!cloud || !cloud.detected) {
        setScanStatus('A analisar a cor…')
        setScanPct(24)
        color = await extractColor(dataUrl)

        setScanStatus('A carregar o modelo de visão WinkX…')
        setScanPct(32)
        localClass = await classifyVehicle(dataUrl, (p) => {
          if (p.phase === 'model') {
            setScanStatus(`A carregar modelo de visão… ${p.pct || 0}%`)
            setScanPct(32 + Math.round((p.pct || 0) * 0.35))
          } else {
            setScanStatus('A identificar o veículo…')
            setScanPct(74)
          }
        })
        setScanPct(78)

        setScanStatus('A ler a matrícula (OCR)…')
        plateData = await readPlate(dataUrl, (p) => {
          if (p.phase === 'ocr') setScanPct(78 + Math.round(((p.pct || 0) - 80) * 2))
        })
        setScanPct(94)
      }

      if (cloud && cloud.detected) {
        const makeModel = [cloud.make, cloud.model].filter(Boolean).join(' ').trim()
        const item = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ts: Date.now(),
          image: dataUrl,
          detected: true,
          title: makeModel || cloud.category || 'Veículo',
          subtitle: makeModel && cloud.category ? cloud.category : '',
          category: cloud.category || 'Veículo',
          make: cloud.make || '',
          model: cloud.model || '',
          year: cloud.year || null,
          color: cloud.color || 'Desconhecida',
          colorHex: '#ff7a3d',
          plate: cloud.plate || null,
          plateSource: cloud.plate ? 'cloud' : null,
          confidence: cloud.confidence,
          description: cloud.description || 'Veículo identificado pela IA avançada.',
          engineLabel: 'Gemini 2.0 Flash',
          warning: '',
        }
        setResult(item)
        addHistory(item)
      } else if (cloud && cloud.detected === false) {
        const item = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ts: Date.now(),
          image: dataUrl,
          detected: false,
          engineLabel: 'Gemini 2.0 Flash',
        }
        setResult(item)
      } else {
        const cls = localClass || { category: 'Veículo', confidence: 0.35, rawLabel: '' }
        const plate = plateData.plate
        const detected = !cloud || cloud.detected !== false
        const description = `${cls.category} identificado com ${Math.round(cls.confidence * 100)}% de confiança. ${
          plate ? `Matrícula lida por OCR: ${plate}.` : 'Não foi possível ler a matrícula — podes adicioná-la manualmente na ficha.'
        } Cor dominante detetada: ${color.name.toLowerCase()}.`
        const item = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ts: Date.now(),
          image: dataUrl,
          detected,
          title: cls.category,
          subtitle: 'Leitura por IA local no dispositivo',
          category: cls.category,
          year: null,
          color: color.name,
          colorHex: color.hex,
          plate,
          plateSource: plate ? 'ocr' : null,
          confidence: cls.confidence,
          description,
          engineLabel: cls.engine || 'WinkX Vision (local)',
          warning: cls.warning ? 'Modelo local em modo básico: ' + cls.warning : cloudError || '',
        }
        setResult(item)
        if (detected) addHistory(item)
      }
    } catch (err) {
      setScanWarning(err?.message || 'O scan falhou. Tenta novamente.')
      setResult({
        id: `${Date.now()}`,
        ts: Date.now(),
        image: dataUrl,
        detected: false,
        engineLabel: 'WinkX',
      })
    } finally {
      setScanPct(100)
      setScanning(false)
      setResultOpen(true)
    }
  }, [geminiKey])

  const captureFrame = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const maxW = 1280
    const scale = Math.min(1, maxW / video.videoWidth)
    const w = Math.round(video.videoWidth * scale)
    const h = Math.round(video.videoHeight * scale)
    const canvas = canvasRef.current || document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, w, h)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86)
    stopCamera()
    analyze(dataUrl)
  }

  const onFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera()
        analyze(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  const newScan = () => {
    setResultOpen(false)
    setResult(null)
    setScanning(false)
    setScanImage(null)
    setScanStatus('')
    setScanPct(0)
    setScanWarning('')
  }

  const testarExemplo = async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}demo-car.jpg`)
      const blob = await res.blob()
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          stopCamera()
          analyze(reader.result)
        }
      }
      reader.readAsDataURL(blob)
    } catch {
      /* ignore */
    }
  }

  const updateResultPlate = (plate) => {
    setResult((prev) => (prev ? { ...prev, plate, plateSource: plate ? 'ocr' : null } : prev))
    if (result?.id) {
      setHistory((prev) => {
        const next = prev.map((h) => (h.id === result.id ? { ...h, plate, plateSource: plate ? 'ocr' : null } : h))
        saveHistory(next)
        return next
      })
    }
  }

  const openHistoryItem = (item) => {
    setResult(item)
    setResultOpen(true)
  }

  const clearHistory = () => {
    setHistory([])
    saveHistory([])
  }

  if (gateOpen) {
    return (
      <InstallGate
        onContinue={() => setGateOpen(false)}
        onInstalled={() => setGateOpen(false)}
      />
    )
  }

  return (
    <div className="app-shell">
      <div className="app-bg" aria-hidden="true" />
      <header className="topbar">
        <div className="brand">
          <img src="/winkx/icon-192.png" alt="" className="brand-icon" />
          <div>
            <div className="brand-name">WINKX<span>.</span></div>
            <div className="brand-sub">CAR SCANNER · BETA {VERSION}</div>
          </div>
        </div>
        <div className="topbar-actions">
          <span className="status-pill"><span className="dot-live" /> IA PRONTA</span>
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Definições">
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="main">
        {tab === 'scan' && (
          <section className="scan-view">
            <div className="scan-intro">
              <p className="eyebrow">WINKX · SCAN DE RUA</p>
              <h1>Aponte. <em>Descubra.</em></h1>
              <p className="lead">Enquadra um carro e toca em SCAN. O WinkX identifica o veículo e lê a matrícula.</p>
            </div>

            <div className="camera-frame">
              <div className="camera-stage">
                <video
                  ref={videoRef}
                  className={`camera-video${cameraState === 'ready' ? ' is-visible' : ''}`}
                  autoPlay
                  playsInline
                  muted
                />
                {cameraState !== 'ready' && (
                  <div className="camera-fallback">
                    {cameraState === 'requesting' ? (
                      <>
                        <span className="spinner" />
                        <p>A pedir permissão à câmara…</p>
                        <small>Permite o acesso na janela do navegador.</small>
                      </>
                    ) : (
                      <>
                        <span className="camera-fallback-ico">
                          {cameraState === 'denied' ? <Lock className="h-7 w-7" /> : <Camera className="h-7 w-7" />}
                        </span>
                        <p>{cameraState === 'denied' ? 'Câmara bloqueada' : 'Câmara indisponível'}</p>
                        <small>{cameraError || 'Toca em ativar para dar permissão à câmara.'}</small>
                        <div className="camera-fallback-actions">
                          <button type="button" className="btn btn-primary" onClick={startCamera}>
                            <Camera className="h-4 w-4" /> Ativar câmara
                          </button>
                          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
                            <Upload className="h-4 w-4" /> Escolher foto
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="hud" aria-hidden="true">
                  <span className="hud-corner tl" /><span className="hud-corner tr" />
                  <span className="hud-corner bl" /><span className="hud-corner br" />
                  <span className="hud-line" />
                  <span className="hud-tag top">WINKX VISION</span>
                  <span className="hud-tag bottom">ALVO: VEÍCULO · MATRÍCULA</span>
                </div>
              </div>

              <div className="scan-controls">
                <button type="button" className="ctrl-btn" onClick={() => fileRef.current?.click()} aria-label="Escolher foto da galeria">
                  <ImageIcon className="h-5 w-5" />
                  <span>Galeria</span>
                </button>
                <button
                  type="button"
                  className="scan-btn"
                  onClick={captureFrame}
                  disabled={cameraState !== 'ready'}
                  aria-label="Fazer scan ao carro"
                >
                  <ScanLine className="h-7 w-7" />
                  <span>SCAN</span>
                </button>
                <button type="button" className="ctrl-btn" onClick={startCamera} aria-label="Reiniciar câmara">
                  <RotateCcw className="h-5 w-5" />
                  <span>Rodar</span>
                </button>
              </div>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
            </div>
            <button type="button" className="demo-link" onClick={testarExemplo}>
              Sem carro por perto? Testar com foto de exemplo
            </button>

            <div className="scan-tips">
              <div className="tip"><span>01</span><p>Enquadra o carro inteiro, de preferência de frente ou de lado.</p></div>
              <div className="tip"><span>02</span><p>Mantém a matrícula visível e com boa luz para o OCR.</p></div>
              <div className="tip"><span>03</span><p>O processamento é feito no teu dispositivo com IA local.</p></div>
            </div>
          </section>
        )}

        {tab === 'history' && (
          <section className="history-view">
            <div className="section-head">
              <div>
                <p className="eyebrow">WINKX · REGISTO</p>
                <h1>Histórico</h1>
              </div>
              {history.length > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearHistory}>
                  <Trash2 className="h-4 w-4" /> Limpar
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <div className="empty-state">
                <HistoryIcon className="h-8 w-8" />
                <h2>Ainda sem scans</h2>
                <p>Faz o teu primeiro scan a um carro e a ficha fica guardada aqui neste dispositivo.</p>
                <button type="button" className="btn btn-primary" onClick={() => setTab('scan')}>
                  <Camera className="h-4 w-4" /> Abrir scanner
                </button>
              </div>
            ) : (
              <div className="history-list">
                {history.map((item) => (
                  <button key={item.id} type="button" className="history-item" onClick={() => openHistoryItem(item)}>
                    <span className="history-thumb"><img src={item.image} alt="" /></span>
                    <span className="history-info">
                      <strong>{item.title}</strong>
                      <small>{item.plate || 'sem matrícula'} · {formatDate(item.ts)}</small>
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'about' && (
          <section className="about-view">
            <div className="section-head">
              <div>
                <p className="eyebrow">WINKX · SOBRE</p>
                <h1>Sobre o WinkX</h1>
              </div>
            </div>
            <div className="about-card">
              <div className="about-brand">
                <img src="/winkx/icon-192.png" alt="" />
                <div>
                  <h2>WINKX <span>BETA {VERSION}</span></h2>
                  <p>SCAN. IDENTIFY. DRIVE.</p>
                </div>
              </div>
              <p className="about-lead">
                O WinkX é um scanner de carros mobile-first inspirado no estilo do universo GTA 6. Aponta a
                câmara a um veículo na rua e recebe uma ficha visual com classe, cor, matrícula e confiança da IA.
              </p>
              <ul className="about-list">
                <li><Sparkles className="h-4 w-4" /> <b>IA local</b> — MobileViT classifica o veículo no próprio telemóvel.</li>
                <li><Zap className="h-4 w-4" /> <b>OCR de matrícula</b> — Tesseract.js lê a matrícula da foto.</li>
                <li><ShieldCheck className="h-4 w-4" /> <b>Privacidade</b> — sem conta; as fotos ficam no histórico local.</li>
                <li><Smartphone className="h-4 w-4" /> <b>PWA</b> — instalável em Android e iPhone, funciona em ecrã inteiro.</li>
              </ul>
              <div className="about-meta">
                <span>Versão {VERSION} beta</span>
                <span>WinkX Vision Engine</span>
              </div>
            </div>
          </section>
        )}
      </main>

      <nav className="bottombar" aria-label="Navegação WinkX">
        <button type="button" className={tab === 'scan' ? 'is-active' : ''} onClick={() => setTab('scan')}>
          <ScanLine className="h-5 w-5" /><span>Scan</span>
        </button>
        <button type="button" className={tab === 'history' ? 'is-active' : ''} onClick={() => setTab('history')}>
          <HistoryIcon className="h-5 w-5" /><span>Histórico</span>
        </button>
        <button type="button" className={tab === 'about' ? 'is-active' : ''} onClick={() => setTab('about')}>
          <Info className="h-5 w-5" /><span>Sobre</span>
        </button>
      </nav>

      {scanning && (
        <div className="scanning-overlay" role="status" aria-live="polite">
          <div className="scanning-card">
            <div className="scanning-preview">
              {scanImage && <img src={scanImage} alt="" />}
              <span className="scanning-line" />
              <span className="hud-corner tl" /><span className="hud-corner tr" />
              <span className="hud-corner bl" /><span className="hud-corner br" />
            </div>
            <p className="eyebrow">WINKX VISION</p>
            <h2>A analisar o teu scan…</h2>
            <p className="scanning-status">{scanStatus}</p>
            <div className="progress"><span style={{ width: `${Math.max(4, Math.min(100, scanPct))}%` }} /></div>
            <div className="scanning-meta">
              <span><Cpu className="h-3.5 w-3.5" /> IA local no dispositivo</span>
              <span>{Math.round(scanPct)}%</span>
            </div>
            {scanWarning && <p className="scanning-warning">{scanWarning}</p>}
          </div>
        </div>
      )}

      {resultOpen && result && (
        <ResultSheet
          result={result}
          onClose={() => setResultOpen(false)}
          onNewScan={newScan}
          onPlateChange={updateResultPlate}
        />
      )}

      {settingsOpen && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Definições" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <p className="eyebrow">WINKX · DEFINIÇÕES</p>
                <h2>Motor de IA</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setSettingsOpen(false)} aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="engine-box">
              <div className="engine-line"><span className="dot-live" /> <b>IA local ativa</b> — MobileViT + Tesseract OCR</div>
              <p>Funciona sem chaves e sem internet depois de carregar o modelo. Indicada para classe, cor e matrícula.</p>
            </div>
            <label className="field-label" htmlFor="gemini-key">Chave API Gemini (opcional · IA avançada)</label>
            <div className="key-row">
              <input
                id="gemini-key"
                type={showKey ? 'text' : 'password'}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIza…"
                autoComplete="off"
                spellCheck="false"
              />
              <button type="button" className="icon-btn" onClick={() => setShowKey((v) => !v)} aria-label="Mostrar ou esconder chave">
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="field-hint">
              Se adicionares uma chave do Google AI Studio, o WinkX usa o Gemini 2.0 Flash para identificar
              marca, modelo, ano e matrícula. A chave fica guardada apenas neste dispositivo.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => { saveKey(''); setSettingsOpen(false) }}
              >
                Usar só IA local
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => { saveKey(geminiKey); setSettingsOpen(false) }}
              >
                <Check className="h-4 w-4" /> Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
