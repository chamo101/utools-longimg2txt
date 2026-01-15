/**
 * 文本去重拼接工具
 * 用于合并多个切片的 OCR 识别结果，去除重叠部分的重复文本
 */

/**
 * 计算两个字符串的相似度 (使用编辑距离)
 * @param {string} str1 - 字符串1
 * @param {string} str2 - 字符串2
 * @returns {number} 相似度 (0-1)
 */
function calculateSimilarity(str1, str2) {
  const len1 = str1.length
  const len2 = str2.length

  if (len1 === 0) return len2 === 0 ? 1 : 0
  if (len2 === 0) return 0

  // 动态规划计算编辑距离
  const dp = Array(len1 + 1).fill(null).map(() => Array(len2 + 1).fill(0))

  for (let i = 0; i <= len1; i++) dp[i][0] = i
  for (let j = 0; j <= len2; j++) dp[0][j] = j

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1]
      } else {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,    // 删除
          dp[i][j - 1] + 1,    // 插入
          dp[i - 1][j - 1] + 1 // 替换
        )
      }
    }
  }

  const maxLen = Math.max(len1, len2)
  return 1 - dp[len1][len2] / maxLen
}

/**
 * 从文本末尾提取指定行数
 * @param {string} text - 文本
 * @param {number} lineCount - 行数
 * @returns {string}
 */
function getLastLines(text, lineCount) {
  const lines = text.split('\n')
  return lines.slice(-lineCount).join('\n')
}

/**
 * 从文本开头提取指定行数
 * @param {string} text - 文本
 * @param {number} lineCount - 行数
 * @returns {string}
 */
function getFirstLines(text, lineCount) {
  const lines = text.split('\n')
  return lines.slice(0, lineCount).join('\n')
}

/**
 * 查找两个文本之间的重叠部分
 * @param {string} text1 - 前一个文本
 * @param {string} text2 - 后一个文本
 * @param {number} checkLines - 检查的行数
 * @param {number} threshold - 相似度阈值 (0-1)
 * @returns {number} 重叠的行数
 */
function findOverlapLineCount(text1, text2, checkLines = 5, threshold = 0.7) {
  const lines1 = text1.split('\n')
  const lines2 = text2.split('\n')

  // 检查后一个文本的前几行是否与前一个文本的后几行有重叠
  const endLines1 = lines1.slice(-checkLines)
  const startLines2 = lines2.slice(0, checkLines)

  for (let i = Math.min(endLines1.length, startLines2.length); i > 0; i--) {
    const compareText1 = endLines1.slice(-i).join('\n').trim()
    const compareText2 = startLines2.slice(0, i).join('\n').trim()

    if (compareText1 && compareText2) {
      const similarity = calculateSimilarity(compareText1, compareText2)
      if (similarity >= threshold) {
        return i
      }
    }
  }

  return 0
}

/**
 * 合并多个切片的识别结果
 * @param {Array<string>} sliceResults - 各切片的识别结果
 * @param {Object} options - 合并选项
 * @returns {string}
 */
export function mergeSliceResults(sliceResults, options = {}) {
  const {
    checkLines = 5,      // 检查重叠的行数
    threshold = 0.7      // 相似度阈值
  } = options

  if (sliceResults.length === 0) {
    return ''
  }

  if (sliceResults.length === 1) {
    return sliceResults[0]
  }

  let mergedText = sliceResults[0]

  for (let i = 1; i < sliceResults.length; i++) {
    const currentText = sliceResults[i]

    // 查找重叠行数
    const overlapLines = findOverlapLineCount(mergedText, currentText, checkLines, threshold)

    // 获取当前文本的行
    const currentLines = currentText.split('\n')

    // 跳过重叠部分，添加新内容
    const newLines = currentLines.slice(overlapLines)

    if (newLines.length > 0) {
      // 检查是否需要添加换行
      const mergedEndsWithNewline = mergedText.endsWith('\n')
      mergedText += (mergedEndsWithNewline ? '' : '\n') + newLines.join('\n')
    }
  }

  return mergedText
}

/**
 * 清理识别结果中的多余空白
 * @param {string} text - 原始文本
 * @returns {string}
 */
export function cleanText(text) {
  return text
    // 移除每行首尾空白
    .split('\n')
    .map(line => line.trim())
    // 移除空行
    .filter(line => line.length > 0)
    .join('\n')
}

/**
 * 检测文本是否主要为中文
 * @param {string} text - 文本
 * @returns {boolean}
 */
export function isMainlyChinese(text) {
  const chineseChars = text.match(/[\u4e00-\u9fa5]/g)
  if (!chineseChars) return false
  return chineseChars.length / text.length > 0.3
}
