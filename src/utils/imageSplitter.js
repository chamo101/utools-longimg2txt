/**
 * 图片切片工具
 * 用于将长图切割成多个小块，便于 OCR 识别
 */

/**
 * 切片配置
 */
const DEFAULT_CONFIG = {
  maxHeight: 2000,        // 超过此高度才切片
  sliceHeight: 1500,      // 每片高度
  overlap: 150,           // 重叠区域高度 (10%)
}

/**
 * 将图片切割成多个片段
 * @param {HTMLImageElement|HTMLCanvasElement} image - 图片或画布元素
 * @param {Object} config - 切片配置
 * @returns {Array<{canvas: HTMLCanvasElement, index: number, y: number, height: number}>}
 */
export function splitImage(image, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config }

  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height

  // 如果图片高度不超过阈值，直接返回原图
  if (height <= cfg.maxHeight) {
    return [{
      canvas: imageToCanvas(image, 0, 0, width, height),
      index: 0,
      y: 0,
      height: height
    }]
  }

  const slices = []
  let y = 0
  let index = 0

  while (y < height) {
    // 计算当前切片的高度（最后一片可能不足 sliceHeight）
    const sliceHeight = Math.min(cfg.sliceHeight, height - y)

    // 创建切片 canvas
    const canvas = imageToCanvas(image, 0, y, width, sliceHeight)

    slices.push({
      canvas,
      index,
      y,
      height: sliceHeight
    })

    // 移动到下一个切片位置（减去重叠部分）
    y += (cfg.sliceHeight - cfg.overlap)
    index++
  }

  return slices
}

/**
 * 将图片或画布的指定区域转换为 canvas
 * @param {HTMLImageElement|HTMLCanvasElement} source - 源图片或画布
 * @param {number} sx - 源 x 坐标
 * @param {number} sy - 源 y 坐标
 * @param {number} sw - 源宽度
 * @param {number} sh - 源高度
 * @returns {HTMLCanvasElement}
 */
function imageToCanvas(source, sx, sy, sw, sh) {
  const canvas = document.createElement('canvas')
  canvas.width = sw
  canvas.height = sh

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('无法获取 canvas 上下文')
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh)

  return canvas
}

/**
 * 获取图片信息
 * @param {File|Blob} file - 图片文件
 * @returns {Promise<{width: number, height: number, url: string}>}
 */
export function getImageInfo(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        url
      })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('无法加载图片'))
    }

    img.src = url
  })
}

/**
 * 计算切片数量（不实际切片）
 * @param {number} imageHeight - 图片高度
 * @param {Object} config - 切片配置
 * @returns {number}
 */
export function calculateSliceCount(imageHeight, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config }

  if (imageHeight <= cfg.maxHeight) {
    return 1
  }

  // 计算需要多少片
  const effectiveSliceHeight = cfg.sliceHeight - cfg.overlap
  return Math.ceil((imageHeight - cfg.overlap) / effectiveSliceHeight)
}

/**
 * 从 File 创建图片元素
 * @param {File} file - 图片文件
 * @returns {Promise<HTMLImageElement>}
 */
export function fileToImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      resolve(img)
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('无法加载图片'))
    }

    img.src = url
  })
}
