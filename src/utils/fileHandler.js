/**
 * 文件处理工具
 */

/**
 * 从文件路径获取文件名（不含扩展名）
 * @param {string} filePath - 文件路径
 * @returns {string}
 */
export function getFileNameWithoutExt(filePath) {
  const parts = filePath.split(/[\\/]/)
  const fileName = parts[parts.length - 1]
  const lastDotIndex = fileName.lastIndexOf('.')
  return lastDotIndex > 0 ? fileName.slice(0, lastDotIndex) : fileName
}

/**
 * 从文件路径获取文件扩展名
 * @param {string} filePath - 文件路径
 * @returns {string}
 */
export function getFileExt(filePath) {
  const parts = filePath.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
}

/**
 * 生成导出文件名
 * @param {string} baseName - 基础名称
 * @returns {string}
 */
export function generateExportFileName(baseName) {
  // 添加时间戳避免重名
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
  return `${baseName}_${timestamp}.txt`
}

/**
 * 导出文本为文件
 * @param {string} text - 文本内容
 * @param {string} fileName - 文件名
 * @returns {Promise<boolean>}
 */
export async function exportTextFile(text, fileName) {
  try {
    // 使用 uTools 的文件系统 API（如果可用）
    if (window.preload && window.preload.saveTextFile) {
      const homeDir = window.preload.getHomeDir()
      const exportDir = `${homeDir}/Downloads/长图OCR导出`
      const filePath = `${exportDir}/${fileName}`

      // 创建目录（如果使用 Node.js）
      // 这里简化处理，假设目录已存在

      window.preload.saveTextFile(filePath, text)
      return true
    }

    // 浏览器环境：使用 Blob 下载
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()

    URL.revokeObjectURL(url)
    return true
  } catch (err) {
    console.error('导出文件失败:', err)
    throw err
  }
}

/**
 * 批量导出文本文件
 * @param {Array<{name: string, content: string}>} files - 文件列表
 * @returns {Promise<number>} 成功导出的文件数
 */
export async function batchExportTextFiles(files) {
  let successCount = 0

  for (const file of files) {
    try {
      await exportTextFile(file.content, file.name)
      successCount++
      // 添加延迟避免浏览器阻止多次下载
      await new Promise(resolve => setTimeout(resolve, 100))
    } catch (err) {
      console.error(`导出文件 ${file.name} 失败:`, err)
    }
  }

  return successCount
}

/**
 * 复制文本到剪贴板
 * @param {string} text - 要复制的文本
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text) {
  try {
    // 优先使用 uTools API
    if (window.utools && window.utools.copyText) {
      window.utools.copyText(text)
      return true
    }

    // 使用 Clipboard API
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }

    // 降级方案
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const success = document.execCommand('copy')
    document.body.removeChild(textarea)
    return success
  } catch (err) {
    console.error('复制失败:', err)
    return false
  }
}

/**
 * 验证图片文件类型
 * @param {File} file - 文件对象
 * @returns {boolean}
 */
export function isValidImageFile(file) {
  const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/bmp', 'image/webp']
  return validTypes.includes(file.type)
}

/**
 * 格式化文件大小
 * @param {number} bytes - 字节数
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i]
}

/**
 * 从 DataURL 获取文件信息
 * @param {string} dataURL - Data URL
 * @returns {{mime: string, base64: string}}
 */
export function parseDataURL(dataURL) {
  const match = dataURL.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) {
    throw new Error('无效的 Data URL')
  }
  return {
    mime: match[1],
    base64: match[2]
  }
}
