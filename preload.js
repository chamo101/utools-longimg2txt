// uTools 预加载脚本
// 用于桥接 Node.js API 和前端

const path = require('path')
const fs = require('fs')
const os = require('os')
const { exec, spawn } = require('child_process')
const http = require('http')
const https = require('https')
const crypto = require('crypto')

/**
 * 检查 HTTP 服务是否可用
 */
function checkHttpServer(host, port, timeout = 2000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeout)

    const req = http.get(`http://${host}:${port}`, () => {
      clearTimeout(timer)
      resolve(true)
    })

    req.on('error', () => {
      clearTimeout(timer)
      resolve(false)
    })

    req.end()
  })
}

function checkHttpOk(host, port, pathname = '/', timeout = 2000) {
  const p = String(pathname || '/').startsWith('/') ? String(pathname || '/') : `/${pathname}`
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeout)
    const req = http.get(`http://${host}:${port}${p}`, (res) => {
      clearTimeout(timer)
      const code = Number(res.statusCode || 0)
      res.resume()
      resolve(code >= 200 && code < 300)
    })
    req.on('error', () => {
      clearTimeout(timer)
      resolve(false)
    })
    req.end()
  })
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    const stream = fs.createReadStream(filePath)
    stream.on('error', reject)
    stream.on('data', chunk => hash.update(chunk))
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

function getOcrInstallDir() {
  return path.join(os.homedir(), 'Downloads', '长图OCR', 'ocr-service')
}

function getOcrMetaPath() {
  return path.join(getOcrInstallDir(), 'ocr-meta.json')
}

function readOcrMeta() {
  try {
    return JSON.parse(fs.readFileSync(getOcrMetaPath(), 'utf-8'))
  } catch {
    return {}
  }
}

function writeOcrMeta(meta) {
  const dir = getOcrInstallDir()
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(getOcrMetaPath(), JSON.stringify(meta || {}, null, 2), 'utf-8')
}

function findFileByName(rootDir, fileName, maxDepth = 4) {
  try {
    const entries = fs.readdirSync(rootDir, { withFileTypes: true })
    for (const ent of entries) {
      if (ent.isFile() && ent.name.toLowerCase() === String(fileName).toLowerCase()) {
        return path.join(rootDir, ent.name)
      }
    }
    if (maxDepth <= 0) return ''
    for (const ent of entries) {
      if (!ent.isDirectory()) continue
      const found = findFileByName(path.join(rootDir, ent.name), fileName, maxDepth - 1)
      if (found) return found
    }
    return ''
  } catch {
    return ''
  }
}

function downloadFileTo(url, destPath, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(String(url))
    const client = u.protocol === 'https:' ? https : http
    const req = client.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port ? Number(u.port) : undefined,
        path: `${u.pathname || '/'}${u.search || ''}`,
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'Accept': '*/*'
        }
      },
      (res) => {
      const code = res.statusCode || 0
      const location = res.headers.location
      if (code >= 300 && code < 400 && location && redirectCount < 5) {
        res.resume()
        const nextUrl = new URL(location, u).toString()
        return resolve(downloadFileTo(nextUrl, destPath, redirectCount + 1))
      }
      if (code < 200 || code >= 300) {
        res.resume()
        return reject(new Error(`下载失败: HTTP ${code}`))
      }

      const contentType = String(res.headers['content-type'] || '').toLowerCase()
      if (contentType.includes('text/html')) {
        res.resume()
        return reject(new Error('下载返回了网页内容，请换成可直链下载的地址'))
      }

      fs.mkdirSync(path.dirname(destPath), { recursive: true })
      const out = fs.createWriteStream(destPath)
      res.pipe(out)
      out.on('finish', () => {
        out.close(() => resolve(true))
      })
      out.on('error', err => reject(err))
      }
    )
    req.on('error', err => reject(err))
    req.end()
  })
}

function waitForExit(child) {
  return new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('exit', (code) => resolve(code))
  })
}

function escapePowerShellString(value) {
  return String(value || '').replace(/'/g, "''")
}

function execPromise(command, cwd) {
  return new Promise((resolve, reject) => {
    exec(command, { cwd }, (error, stdout, stderr) => {
      if (error) {
        const msg = stderr || stdout || error.message
        reject(new Error(String(msg).trim() || '执行失败'))
        return
      }
      resolve({ stdout, stderr })
    })
  })
}

function inferPackageType(urlStr) {
  const s = String(urlStr || '').trim()
  const lower = s.toLowerCase()
  const match = lower.match(/([^\/?#]+?\.(?:zip|7z\.exe|exe))(?:[\/?#]|$)/i)
  const inferredName = match ? match[1] : ''
  const name = inferredName || (() => {
    try {
      return path.basename(new URL(s).pathname)
    } catch {
      return ''
    }
  })()
  const ln = String(name || '').toLowerCase()
  if (ln.endsWith('.zip')) return { kind: 'zip', name }
  if (ln.endsWith('.7z.exe')) return { kind: '7zSfx', name }
  if (ln.endsWith('.exe')) return { kind: '7zSfx', name }
  return { kind: '', name }
}

function normalizeDownloadUrl(urlStr) {
  try {
    const u = new URL(String(urlStr || ''))
    const host = String(u.hostname || '').toLowerCase()
    if (host.includes('sourceforge.net')) {
      const p = String(u.pathname || '')
      const hasDownloadSuffix = /\/download$/i.test(p)
      const maybeFilePath = /\/files\/.+\.(zip|7z\.exe|exe)$/i.test(p)
      const maybeFilePathWithExtra = /\/files\/.+\.(zip|7z\.exe|exe)\//i.test(p)
      if (!hasDownloadSuffix && (maybeFilePath || maybeFilePathWithExtra)) {
        u.pathname = p.replace(/\/?$/i, '') + '/download'
        u.search = ''
      }
      return u.toString()
    }
    return String(urlStr || '')
  } catch {
    return String(urlStr || '')
  }
}

// 暴露给前端的方法
window.preload = {
  /**
   * 获取用户主目录
   */
  getHomeDir() {
    return os.homedir()
  },

  /**
   * 读取本地文件为 DataURL
   */
  readFileAsDataURL(filePath) {
    try {
      const buffer = fs.readFileSync(filePath)
      const ext = path.extname(filePath).toLowerCase()
      const mimeTypes = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.webp': 'image/webp'
      }
      const mimeType = mimeTypes[ext] || 'image/png'
      return `data:${mimeType};base64,${buffer.toString('base64')}`
    } catch (err) {
      throw new Error(`读取文件失败: ${err.message}`)
    }
  },

  /**
   * 获取文件名（不含扩展名）
   */
  getFileNameWithoutExt(filePath) {
    return path.basename(filePath, path.extname(filePath))
  },

  /**
   * 保存文本文件
   */
  saveTextFile(filePath, content) {
    try {
      fs.writeFileSync(filePath, content, 'utf-8')
      return true
    } catch (err) {
      throw new Error(`保存文件失败: ${err.message}`)
    }
  },

  /**
   * 检查文件是否存在
   */
  fileExists(filePath) {
    try {
      return fs.existsSync(filePath)
    } catch {
      return false
    }
  },

  getOcrInstallDir() {
    return getOcrInstallDir()
  },

  getOcrManagerState() {
    const meta = readOcrMeta()
    const exePath = meta.exePath && fs.existsSync(meta.exePath) ? meta.exePath : ''
    return {
      installDir: getOcrInstallDir(),
      exePath,
      pid: meta.pid || 0
    }
  },

  async downloadAndInstallOcrService({ url, exeName = 'Umi-OCR.exe', sha256 = '' }) {
    const installDir = getOcrInstallDir()
    const urlStr = normalizeDownloadUrl(String(url || '').trim())
    if (!url) {
      throw new Error('请先填写下载地址')
    }

    const pkg = inferPackageType(urlStr)
    const isZip = pkg.kind === 'zip'
    const is7zSfx = pkg.kind === '7zSfx'
    if (!isZip && !is7zSfx) {
      throw new Error('仅支持 .zip 或 .7z.exe（自解压）安装包（SourceForge 需使用文件下载页，如 .../Umi-OCR.exe/download）')
    }

    const pkgPath = path.join(installDir, `ocr-package${isZip ? '.zip' : '.exe'}`)
    try {
      await downloadFileTo(urlStr, pkgPath)
    } catch (err) {
      const msg = err?.message || String(err)
      throw new Error(`下载失败：${msg}`)
    }

    try {
      const expectedSha256 = String(sha256 || '').trim().toLowerCase()
      if (expectedSha256) {
        const actualSha256 = String(await sha256File(pkgPath)).trim().toLowerCase()
        if (actualSha256 !== expectedSha256) {
          throw new Error(`SHA256 校验失败: ${actualSha256}`)
        }
      }

      if (isZip) {
        await execPromise(
          `powershell -NoProfile -NonInteractive -Command "Expand-Archive -Force -LiteralPath '${escapePowerShellString(pkgPath)}' -DestinationPath '${escapePowerShellString(installDir)}'"`,
          installDir
        )
      } else {
        const child = spawn(pkgPath, [`-o${installDir}`, '-y'], {
          cwd: installDir,
          windowsHide: true,
          stdio: 'ignore',
          shell: false
        })
        const code = await waitForExit(child)
        if (code !== 0) {
          throw new Error(`自解压执行失败: ${code}`)
        }
      }
    } finally {
      try {
        fs.unlinkSync(pkgPath)
      } catch {}
    }

    const exePath = findFileByName(installDir, exeName, 6)
    if (!exePath) {
      throw new Error(`安装完成但未找到可执行文件: ${exeName}`)
    }

    const meta = readOcrMeta()
    meta.exePath = exePath
    meta.exeName = exeName
    meta.packageUrl = urlStr
    meta.packageSha256 = String(sha256 || '').trim()
    meta.installedAt = new Date().toISOString()
    meta.pid = 0
    writeOcrMeta(meta)
    return { success: true, exePath }
  },

  async startInstalledOcrService({ port = 1224 } = {}) {
    const meta = readOcrMeta()
    const exePath = meta.exePath
    if (!exePath || !fs.existsSync(exePath)) {
      throw new Error('未安装 OCR 服务')
    }

    const alive = await checkHttpOk('127.0.0.1', Number(port), '/api/ocr/get_options', 800)
    if (alive) {
      return { success: true, alreadyRunning: true }
    }

    const child = spawn(exePath, [], {
      detached: true,
      windowsHide: true,
      stdio: 'ignore',
      shell: false,
      cwd: path.dirname(exePath)
    })
    child.unref()

    meta.pid = child.pid || 0
    writeOcrMeta(meta)

    const maxWait = 15000
    const checkInterval = 500
    let elapsed = 0
    while (elapsed < maxWait) {
      await new Promise(r => setTimeout(r, checkInterval))
      elapsed += checkInterval
      const ok = await checkHttpOk('127.0.0.1', Number(port), '/api/ocr/get_options', 800)
      if (ok) {
        return { success: true, alreadyRunning: false }
      }
    }

    return { success: false, error: '启动超时，请检查服务是否支持 HTTP API' }
  },

  async stopInstalledOcrService() {
    const meta = readOcrMeta()
    const pid = Number(meta.pid || 0)
    if (pid > 0) {
      try {
        await execPromise(`taskkill /PID ${pid} /T /F`, process.cwd())
      } catch {}
      meta.pid = 0
      writeOcrMeta(meta)
      return { success: true }
    }
    const exeName = String(meta.exeName || (meta.exePath ? path.basename(meta.exePath) : '') || '').trim()
    if (exeName) {
      try {
        await execPromise(`taskkill /IM "${exeName}" /T /F`, process.cwd())
      } catch {}
    }
    return { success: true }
  },

  async uninstallOcrService() {
    await window.preload.stopInstalledOcrService()
    const dir = getOcrInstallDir()
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch (err) {
      throw new Error(err.message || String(err))
    }
    return { success: true }
  },
}
