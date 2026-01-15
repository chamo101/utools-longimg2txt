/**
 * OCR 处理器
 * 整合图片切片、OCR 识别、文本去重拼接的完整流程
 */

import { callOCR, canvasToBase64 } from './ocr.js'
import { splitImage, fileToImage } from './imageSplitter.js'
import { mergeSliceResults, cleanText } from './textDeduplicator.js'

/**
 * 处理单个文件的 OCR 识别
 * @param {Object} fileObj - 文件对象 { file, url, name }
 * @param {Function} onProgress - 进度回调 (current, total)
 * @param {Function} onSliceComplete - 切片完成回调 (sliceIndex, sliceData)
 * @returns {Promise<{result: string, slices: Array}>}
 */
export async function processFile(fileObj, onProgress = () => {}, onSliceComplete = null) {
  const { file, url, name } = fileObj

  // 1. 加载图片
  const img = await fileToImage(file)

  // 2. 切片
  const slices = splitImage(img, {
    maxHeight: 2000,
    sliceHeight: 1500,
    overlap: 150
  })

  // 保存切片信息（用于预览）
  const sliceInfos = []

  // 3. 依次识别每个切片
  const results = []
  for (let i = 0; i < slices.length; i++) {
    const slice = slices[i]
    const base64 = canvasToBase64(slice.canvas)

    // 切片信息
    const sliceInfo = {
      index: i + 1,
      y: slice.y,
      height: slice.height,
      preview: `data:image/png;base64,${base64}`,
      text: '',
      error: null
    }

    try {
      const result = await callOCR(base64)
      const text = result.data || ''
      results.push(text)
      sliceInfo.text = text

      // 更新进度
      onProgress(i + 1, slices.length)
    } catch (err) {
      console.error(`切片 ${i + 1} 识别失败:`, err)
      sliceInfo.error = err.message
      // 继续处理下一个切片，即使当前失败
      results.push('')
    }

    sliceInfos.push(sliceInfo)

    // 回调切片完成事件
    if (onSliceComplete) {
      onSliceComplete(sliceInfo, slices.length)
    }
  }

  // 4. 合并结果并去重
  const merged = mergeSliceResults(results, {
    checkLines: 5,
    threshold: 0.7
  })

  // 5. 清理文本
  return {
    result: cleanText(merged),
    slices: sliceInfos,
    totalSlices: slices.length
  }
}

/**
 * 批量处理多个文件
 * @param {Array<Object>} files - 文件对象数组
 * @param {Function} onProgress - 进度回调
 * @returns {Promise<Array<{file: Object, result: string, error: string|null}>>>}
 */
export async function processFiles(files, onProgress = () => {}) {
  const results = []

  for (const file of files) {
    try {
      const result = await processFile(file, (progress) => {
        onProgress(file, progress)
      })
      results.push({ file, result, error: null })
    } catch (err) {
      results.push({ file, result: '', error: err.message })
    }
  }

  return results
}

/**
 * 获取处理进度信息
 * @param {Object} fileObj - 文件对象
 * @param {number} current - 当前进度
 * @returns {{percent: number, message: string}}
 */
export function getProgressInfo(fileObj, current) {
  const total = fileObj.sliceCount || 1
  const percent = Math.round((current / total) * 100)

  return {
    percent,
    message: `${fileObj.name}: ${current}/${total} (${percent}%)`
  }
}
