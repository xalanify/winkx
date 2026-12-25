export const isIOS = () => {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export const isAndroid = () => {
  if (typeof navigator === 'undefined') return false
  return /Android/i.test(navigator.userAgent || '')
}

export const isMobileDevice = () => {
  if (typeof window === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (isIOS() || isAndroid() || /Mobile|Mobi/i.test(ua)) return true
  try {
    if (window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1024) return true
  } catch {
    /* ignore */
  }
  return false
}

export const isStandalonePWA = () => {
  if (typeof window === 'undefined') return false
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true
    if (window.navigator.standalone === true) return true
  } catch {
    /* ignore */
  }
  return false
}

export const isSecureCameraContext = () => {
  if (typeof window === 'undefined') return false
  return window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
}
