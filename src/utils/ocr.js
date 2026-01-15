const DEFAULT_OCR_API_URL = 'http://127.0.0.1:1224/api/ocr'
const OCR_API_URL_STORAGE_KEY = 'ocrApiUrl'
const OCR_VENDOR_KEY = 'ocrVendor'
const BAIDU_API_KEY_KEY = 'baiduApiKey'
const BAIDU_SECRET_KEY_KEY = 'baiduSecretKey'
const BAIDU_TOKEN_KEY = 'baiduAccessToken'
const BAIDU_TOKEN_EXPIRES_KEY = 'baiduAccessTokenExpires'
const OCRSPACE_API_KEY_KEY = 'ocrspaceApiKey'
const OCRSPACE_ENDPOINT_KEY = 'ocrspaceEndpoint'

export function getOcrApiUrl() {
  try {
    const value = localStorage.getItem(OCR_API_URL_STORAGE_KEY)
    return value ? String(value) : DEFAULT_OCR_API_URL
  } catch {
    return DEFAULT_OCR_API_URL
  }
}

export function setOcrApiUrl(apiUrl) {
  try {
    localStorage.setItem(OCR_API_URL_STORAGE_KEY, String(apiUrl || ''))
  } catch {}
}

function resolveOcrApiUrl(apiUrl) {
  const v = String(apiUrl || '').trim()
  return v || getOcrApiUrl()
}

export async function callUmiOCR(imageBase64, options = {}, apiUrl = '') {
  const defaultOptions = {
    'data.format': 'text',
  }

  const requestBody = {
    base64: imageBase64,
    options: {
      ...defaultOptions,
      ...options
    }
  }

  try {
    const response = await fetch(resolveOcrApiUrl(apiUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const result = await response.json()

    if (result.code !== 100) {
      throw new Error(`OCR 识别失败: ${result.message || '未知错误'}`)
    }

    return {
      code: result.code,
      data: result.data || ''
    }
  } catch (err) {
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      throw new Error('无法连接到 OCR 接口，请检查接口地址与服务状态')
    }
    throw err
  }
}

export async function checkOcrAvailable(apiUrl = '') {
  let timer = null
  try {
    const resolved = resolveOcrApiUrl(apiUrl)
    const checkUrl = (() => {
      try {
        const u = new URL(resolved)
        if (/\/api\/ocr\/?$/i.test(u.pathname)) {
          u.pathname = u.pathname.replace(/\/api\/ocr\/?$/i, '/api/ocr/get_options')
        } else {
          u.pathname = '/api/ocr/get_options'
        }
        u.search = ''
        u.hash = ''
        return u.toString()
      } catch {
        return resolved.replace(/\/api\/ocr\/?$/i, '/api/ocr/get_options')
      }
    })()

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    timer = controller ? setTimeout(() => controller.abort(), 3000) : null
    const response = await fetch(checkUrl, {
      method: 'GET',
      signal: controller ? controller.signal : undefined
    })
    return response.ok
  } catch {
    return false
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export async function checkUmiOCRAvailable(apiUrl = '') {
  return await checkOcrAvailable(apiUrl)
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const base64 = reader.result.split(',')[1]
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function imageToBase64(img) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || img.width
    canvas.height = img.naturalHeight || img.height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      reject(new Error('无法获取 canvas 上下文'))
      return
    }
    ctx.drawImage(img, 0, 0)
    const dataURL = canvas.toDataURL('image/png')
    const base64 = dataURL.split(',')[1]
    resolve(base64)
  })
}

export function canvasToBase64(canvas) {
  const dataURL = canvas.toDataURL('image/png')
  return dataURL.split(',')[1]
}

export function getOcrVendor() {
  try {
    return localStorage.getItem(OCR_VENDOR_KEY) || 'umi'
  } catch {
    return 'umi'
  }
}

export function setOcrVendor(vendor) {
  try {
    localStorage.setItem(OCR_VENDOR_KEY, String(vendor || 'umi'))
  } catch {}
}

export function getBaiduApiKey() {
  try {
    return localStorage.getItem(BAIDU_API_KEY_KEY) || ''
  } catch {
    return ''
  }
}

export function setBaiduApiKey(v) {
  try {
    localStorage.setItem(BAIDU_API_KEY_KEY, String(v || ''))
  } catch {}
}

export function getBaiduSecretKey() {
  try {
    return localStorage.getItem(BAIDU_SECRET_KEY_KEY) || ''
  } catch {
    return ''
  }
}

export function setBaiduSecretKey(v) {
  try {
    localStorage.setItem(BAIDU_SECRET_KEY_KEY, String(v || ''))
  } catch {}
}

export async function getBaiduAccessToken() {
  try {
    const cached = localStorage.getItem(BAIDU_TOKEN_KEY) || ''
    const expiresAt = Number(localStorage.getItem(BAIDU_TOKEN_EXPIRES_KEY) || 0)
    const now = Date.now()
    if (cached && expiresAt && now < expiresAt - 60 * 1000) {
      return cached
    }
    const ak = getBaiduApiKey()
    const sk = getBaiduSecretKey()
    if (!ak || !sk) return ''
    const url = `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${encodeURIComponent(ak)}&client_secret=${encodeURIComponent(sk)}`
    const res = await fetch(url, { method: 'POST' })
    if (!res.ok) return ''
    const data = await res.json()
    const token = String(data.access_token || '')
    const ttl = Number(data.expires_in || 0)
    if (token && ttl > 0) {
      localStorage.setItem(BAIDU_TOKEN_KEY, token)
      localStorage.setItem(BAIDU_TOKEN_EXPIRES_KEY, String(Date.now() + ttl * 1000))
      return token
    }
    return ''
  } catch {
    return ''
  }
}

async function callBaiduOCR(imageBase64) {
  const token = await getBaiduAccessToken()
  if (!token) {
    throw new Error('百度 OCR 未配置或令牌获取失败')
  }
  const url = `https://aip.baidubce.com/rest/2.0/ocr/v1/general_basic?access_token=${encodeURIComponent(token)}`
  const body = new URLSearchParams()
  body.set('image', imageBase64)
  body.set('language_type', 'CHN_ENG')
  body.set('detect_direction', 'true')
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`)
  }
  const data = await res.json()
  const arr = Array.isArray(data.words_result) ? data.words_result : []
  const text = arr.map(x => x.words || '').join('\n')
  return { code: 100, data: text }
}

export function getOcrSpaceApiKey() {
  try {
    return localStorage.getItem(OCRSPACE_API_KEY_KEY) || ''
  } catch {
    return ''
  }
}

export function setOcrSpaceApiKey(v) {
  try {
    localStorage.setItem(OCRSPACE_API_KEY_KEY, String(v || ''))
  } catch {}
}

export function getOcrSpaceEndpoint() {
  try {
    return localStorage.getItem(OCRSPACE_ENDPOINT_KEY) || 'https://api.ocr.space/parse/image'
  } catch {
    return 'https://api.ocr.space/parse/image'
  }
}

export function setOcrSpaceEndpoint(v) {
  try {
    localStorage.setItem(OCRSPACE_ENDPOINT_KEY, String(v || ''))
  } catch {}
}

async function callOcrSpace(imageBase64) {
  const key = getOcrSpaceApiKey()
  const endpoint = getOcrSpaceEndpoint()
  if (!key) {
    throw new Error('OCR.Space 未配置 apikey')
  }
  const form = new URLSearchParams()
  form.set('base64Image', `data:image/png;base64,${imageBase64}`)
  form.set('language', 'chs')
  form.set('isOverlayRequired', 'false')
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'apikey': key, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`)
  }
  const data = await res.json()
  const parsed = Array.isArray(data.ParsedResults) ? data.ParsedResults : []
  const text = parsed.map(x => x.ParsedText || '').join('\n')
  return { code: 100, data: text }
}

export async function callOCR(imageBase64, options = {}) {
  const vendor = getOcrVendor()
  if (vendor === 'baidu') return await callBaiduOCR(imageBase64)
  if (vendor === 'ocrspace') return await callOcrSpace(imageBase64)
  return await callUmiOCR(imageBase64, options)
}

export async function checkVendorAvailable(apiUrl = '') {
  const vendor = getOcrVendor()
  if (vendor === 'baidu') {
    const token = await getBaiduAccessToken()
    return !!token
  }
  if (vendor === 'ocrspace') {
    const key = getOcrSpaceApiKey()
    return !!key
  }
  return await checkUmiOCRAvailable(apiUrl)
}
