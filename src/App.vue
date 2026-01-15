<template>
  <div class="app-container">
    <div class="app-header">
      <div class="app-title">长图 OCR</div>
      <div class="app-actions">
        <button class="btn btn-sm btn-secondary" @click="openOcrApiEditor" :disabled="isStartingOCR">
          OCR 接口
        </button>
        <button class="btn btn-sm btn-secondary" @click="toggleOcrServiceManager">
          OCR 服务
        </button>
      </div>
    </div>
    <div v-if="showOcrApiEditor" class="ocr-api-editor">
      <select class="ocr-api-input" v-model="ocrVendor">
        <option value="umi">Umi-OCR 本地服务</option>
        <option value="baidu">百度 OCR</option>
        <option value="ocrspace">OCR.Space</option>
      </select>
      <input v-if="ocrVendor==='umi'"
        class="ocr-api-input"
        v-model="ocrApiInput"
        placeholder="http://127.0.0.1:1224/api/ocr"
      />
      <input v-if="ocrVendor==='baidu'"
        class="ocr-api-input"
        v-model="baiduApiKey"
        placeholder="百度 API Key"
      />
      <input v-if="ocrVendor==='baidu'"
        class="ocr-api-input"
        v-model="baiduSecretKey"
        placeholder="百度 Secret Key"
      />
      <input v-if="ocrVendor==='ocrspace'"
        class="ocr-api-input"
        v-model="ocrspaceEndpoint"
        placeholder="https://api.ocr.space/parse/image"
      />
      <input v-if="ocrVendor==='ocrspace'"
        class="ocr-api-input"
        v-model="ocrspaceApiKey"
        placeholder="OCR.Space apikey"
      />
      <div class="ocr-api-buttons">
        <button class="btn btn-sm btn-primary" @click="saveOcrSettings">保存</button>
        <button class="btn btn-sm btn-secondary" @click="closeOcrApiEditor">取消</button>
      </div>
      <div class="ocr-api-tip">选择供应商并填写所需参数</div>
    </div>
    <div v-if="showOcrServiceManager" class="ocr-service-manager">
      <div class="ocr-service-row">
        <div class="ocr-service-label">安装目录</div>
        <div class="ocr-service-value">{{ ocrInstallDir }}</div>
      </div>
      <div class="ocr-service-row">
        <div class="ocr-service-label">安装状态</div>
        <div class="ocr-service-value">{{ ocrExePath ? '已安装' : '未安装' }}</div>
      </div>
      <div class="ocr-service-row" v-if="ocrExePath">
        <div class="ocr-service-label">可执行文件</div>
        <div class="ocr-service-value">{{ ocrExePath }}</div>
      </div>

      <div class="ocr-service-form">
        <input class="ocr-service-input" v-model="ocrDownloadUrl" placeholder="OCR 服务下载地址（.7z.exe / .zip）" />
        <input class="ocr-service-input" v-model="ocrDownloadSha256" placeholder="SHA256（可选，用于校验下载文件）" />
        <input class="ocr-service-input exe" v-model="ocrExeName" placeholder="可执行文件名，例如 Umi-OCR.exe" />
        <input class="ocr-service-input port" v-model="ocrPort" placeholder="端口，例如 1224" />
        <div class="ocr-service-buttons">
          <button class="btn btn-sm btn-primary" @click="downloadAndInstallOcr" :disabled="ocrBusy">
            下载并安装
          </button>
          <button class="btn btn-sm btn-secondary" @click="startOcrService" :disabled="ocrBusy || !ocrExePath">
            启动
          </button>
          <button class="btn btn-sm btn-secondary" @click="stopOcrService" :disabled="ocrBusy || !ocrExePath">
            停止
          </button>
          <button class="btn btn-sm btn-danger" @click="uninstallOcrService" :disabled="ocrBusy || !ocrExePath">
            卸载
          </button>
        </div>
      </div>
      <div v-if="ocrStatusText" class="ocr-service-tip">{{ ocrStatusText }}</div>
    </div>
    <div class="main-content">
      <FileListPanel
        :files="files"
        :selected-id="selectedFileId"
        :progress-current="progressCurrent"
        :progress-total="progressTotal"
        :current-file="currentFileName"
        :ocr-online="ocrServiceReady"
        :is-starting-ocr="isStartingOCR"
        @select="handleSelectFile"
        @remove="handleRemoveFile"
        @copy-file="handleCopyFile"
        @export-file="handleExportFile"
        @export-all="handleExportAll"
        @files-added="handleFilesAdded"
        @retry-file="handleRetryFile"
        @retry-all="handleRetryAll"
        @start-ocr="handleStartOCR"
        :disabled="isProcessing"
      />
      <ImageViewer
        :file="selectedFile"
        :disabled="isProcessing"
      />
      <ResultPanel
        :file="selectedFile"
        :is-processing="selectedFile?.processing || false"
        @copy="handleCopyResult"
        @export="handleExportResult"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import FileListPanel from './components/FileListPanel.vue'
import ImageViewer from './components/ImageViewer.vue'
import ResultPanel from './components/ResultPanel.vue'
import { processFile } from './utils/ocrProcessor'
import { copyToClipboard } from './utils/fileHandler'
import { getOcrApiUrl, setOcrApiUrl, getOcrVendor, setOcrVendor, getBaiduApiKey, setBaiduApiKey, getBaiduSecretKey, setBaiduSecretKey, getOcrSpaceApiKey, setOcrSpaceApiKey, getOcrSpaceEndpoint, setOcrSpaceEndpoint, checkVendorAvailable } from './utils/ocr.js'

const ocrApiUrl = ref(getOcrApiUrl())
const ocrVendor = ref(getOcrVendor())
const showOcrApiEditor = ref(false)
const ocrApiInput = ref(ocrApiUrl.value)
const baiduApiKey = ref(getBaiduApiKey())
const baiduSecretKey = ref(getBaiduSecretKey())
const ocrspaceApiKey = ref(getOcrSpaceApiKey())
const ocrspaceEndpoint = ref(getOcrSpaceEndpoint())
const showOcrServiceManager = ref(false)
const ocrInstallDir = ref('')
const ocrExePath = ref('')
const ocrDownloadUrl = ref('https://sourceforge.net/projects/umi-ocr/files/v2.1.5/Umi-OCR_Rapid_v2.1.5.7z.exe/download')
const ocrDownloadSha256 = ref('659c55896c32a5e019dc7bde1713d0e5c73186a2c653bed84c4480fa1795b722')
const ocrExeName = ref('Umi-OCR.exe')
const ocrPort = ref('1224')
const ocrBusy = ref(false)
const ocrStatusText = ref('')
const files = ref([])
const selectedFileId = ref(null)
const isProcessing = ref(false)
const progressCurrent = ref(0)
const progressTotal = ref(0)
const currentFileName = ref('')
const ocrServiceReady = ref(false)
const isStartingOCR = ref(false)

function notify(message, title = '提示') {
  if (!window.utools) return
  if (typeof window.utools.showToast === 'function') {
    window.utools.showToast(message)
    return
  }
  if (typeof window.utools.showNotification === 'function') {
    window.utools.showNotification(title, message)
  }
}

function withTimeout(promise, ms, timeoutMessage) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(timeoutMessage)), ms)
    Promise.resolve(promise).then(
      val => {
        clearTimeout(timer)
        resolve(val)
      },
      err => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

// 计算属性
const selectedFile = computed(() => {
  return files.value.find(f => f.id === selectedFileId.value) || null
})

// 初始化
onMounted(async () => {
  refreshOcrManagerState()
  await ensureOCRService()
})

function refreshOcrManagerState() {
  if (!window.preload || typeof window.preload.getOcrManagerState !== 'function') {
    ocrInstallDir.value = ''
    ocrExePath.value = ''
    return
  }
  try {
    const state = window.preload.getOcrManagerState()
    ocrInstallDir.value = state.installDir || ''
    ocrExePath.value = state.exePath || ''
  } catch {
    ocrInstallDir.value = ''
    ocrExePath.value = ''
  }
}

/**
 * 确保 OCR 接口可用
 */
async function ensureOCRService() {
  isStartingOCR.value = true
  try {
    const available = await checkOCRService()
    ocrServiceReady.value = available
    return available
  } finally {
    isStartingOCR.value = false
  }
}

/**
 * 检查 OCR 接口是否可用
 */
async function checkOCRService() {
  try {
    const { checkVendorAvailable } = await import('./utils/ocr.js')
    return await checkVendorAvailable(ocrApiUrl.value)
  } catch (err) {
    console.error('检查 OCR 接口失败:', err)
    return false
  }
}

function openOcrApiEditor() {
  ocrApiInput.value = ocrApiUrl.value || ''
  showOcrApiEditor.value = true
}

function closeOcrApiEditor() {
  showOcrApiEditor.value = false
}

function saveOcrSettings() {
  setOcrVendor(String(ocrVendor.value || 'umi'))
  if (ocrVendor.value === 'umi') {
    const value = String(ocrApiInput.value || '').trim()
    if (value) {
      setOcrApiUrl(value)
      ocrApiUrl.value = value
    }
  } else if (ocrVendor.value === 'baidu') {
    setBaiduApiKey(String(baiduApiKey.value || ''))
    setBaiduSecretKey(String(baiduSecretKey.value || ''))
  } else if (ocrVendor.value === 'ocrspace') {
    setOcrSpaceEndpoint(String(ocrspaceEndpoint.value || ''))
    setOcrSpaceApiKey(String(ocrspaceApiKey.value || ''))
  }
  showOcrApiEditor.value = false
  ensureOCRService()
}

function toggleOcrServiceManager() {
  showOcrServiceManager.value = !showOcrServiceManager.value
  if (showOcrServiceManager.value) {
    refreshOcrManagerState()
  }
}

async function downloadAndInstallOcr() {
  if (!window.preload || typeof window.preload.downloadAndInstallOcrService !== 'function') {
    notify('当前环境不支持安装 OCR 服务')
    return
  }
  ocrBusy.value = true
  ocrStatusText.value = '下载并安装中...'
  try {
    const url = String(ocrDownloadUrl.value || '').trim()
    const sha256 = String(ocrDownloadSha256.value || '').trim()
    const exeName = String(ocrExeName.value || '').trim() || 'Umi-OCR.exe'
    const result = await window.preload.downloadAndInstallOcrService({ url, exeName, sha256 })
    refreshOcrManagerState()
    ocrStatusText.value = result && result.success ? '安装完成' : '安装失败'
  } catch (err) {
    const msg = err?.message || String(err)
    ocrStatusText.value = msg
    notify(msg, '安装失败')
  } finally {
    ocrBusy.value = false
  }
}

async function startOcrService() {
  if (!window.preload || typeof window.preload.startInstalledOcrService !== 'function') {
    notify('当前环境不支持启动 OCR 服务')
    return
  }
  ocrBusy.value = true
  ocrStatusText.value = '启动中...'
  try {
    const portNum = Number(String(ocrPort.value || '1224').trim()) || 1224
    const result = await window.preload.startInstalledOcrService({ port: portNum })
    if (result && result.success) {
      const url = `http://127.0.0.1:${portNum}/api/ocr`
      setOcrApiUrl(url)
      ocrApiUrl.value = url
      ocrApiInput.value = url
      await ensureOCRService()
      ocrStatusText.value = result.alreadyRunning ? '已在运行' : '启动成功'
    } else {
      const msg = (result && result.error) || '启动失败'
      ocrStatusText.value = msg
      notify(msg, '启动失败')
    }
  } catch (err) {
    const msg = err?.message || String(err)
    ocrStatusText.value = msg
    notify(msg, '启动失败')
  } finally {
    ocrBusy.value = false
  }
}

async function stopOcrService() {
  if (!window.preload || typeof window.preload.stopInstalledOcrService !== 'function') {
    notify('当前环境不支持停止 OCR 服务')
    return
  }
  ocrBusy.value = true
  ocrStatusText.value = '停止中...'
  try {
    await window.preload.stopInstalledOcrService()
    ocrStatusText.value = '已停止'
    await ensureOCRService()
  } catch (err) {
    const msg = err?.message || String(err)
    ocrStatusText.value = msg
    notify(msg, '停止失败')
  } finally {
    ocrBusy.value = false
  }
}

async function uninstallOcrService() {
  if (!window.preload || typeof window.preload.uninstallOcrService !== 'function') {
    notify('当前环境不支持卸载 OCR 服务')
    return
  }
  ocrBusy.value = true
  ocrStatusText.value = '卸载中...'
  try {
    await window.preload.uninstallOcrService()
    refreshOcrManagerState()
    ocrStatusText.value = '已卸载'
    await ensureOCRService()
  } catch (err) {
    const msg = err?.message || String(err)
    ocrStatusText.value = msg
    notify(msg, '卸载失败')
  } finally {
    ocrBusy.value = false
  }
}

// 设置 OCR 接口
async function handleStartOCR() {
  openOcrApiEditor()
}

// 处理添加的文件
async function handleFilesAdded(newFiles) {
  // 先确保 OCR 服务可用
  const ready = await ensureOCRService()
  if (!ready) {
    notify('OCR 接口不可用，无法识别图片')
  }

  // 添加文件到列表
  for (const file of newFiles) {
    const fileObj = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file: file,
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file),
      status: 'pending', // pending, processing, completed, error
      result: '',
      error: null,
      processing: false,
      sliceCount: 0
    }
    files.value.push(fileObj)

    // 自动选中第一个文件
    if (files.value.length === 1) {
      selectedFileId.value = fileObj.id
    }
  }

  // 开始处理
  processAllFiles()
}

// 处理所有文件
async function processAllFiles() {
  const pendingFiles = files.value.filter(f => f.status === 'pending')
  if (pendingFiles.length === 0) return

  // 再次确认 OCR 服务可用
  const ready = await ensureOCRService()
  if (!ready) {
    // 标记所有文件为失败
    for (const file of pendingFiles) {
      file.status = 'error'
      file.error = 'OCR 接口不可用'
    }
    return
  }

  isProcessing.value = true

  // 计算总切片数（用于进度显示）
  let totalSlices = 0
  for (const file of pendingFiles) {
    const { calculateSliceCount } = await import('./utils/imageSplitter.js')
    const img = await loadImage(file.url)
    file.sliceCount = calculateSliceCount(img.height)
    totalSlices += file.sliceCount
  }

  progressTotal.value = totalSlices
  progressCurrent.value = 0

  // 依次处理每个文件
  let processedSlices = 0
  for (const file of pendingFiles) {
    currentFileName.value = file.name

    try {
      file.status = 'processing'
      file.processing = true

      const processResult = await processFile(
        file,
        (current, total) => {
          // 更新进度
          progressCurrent.value = processedSlices + current
        },
        (sliceInfo, totalSlices) => {
          // 切片完成回调，保存切片信息
          if (!file.slices) {
            file.slices = []
          }
          // 更新或添加切片信息
          const existingIndex = file.slices.findIndex(s => s.index === sliceInfo.index)
          if (existingIndex >= 0) {
            file.slices[existingIndex] = sliceInfo
          } else {
            file.slices.push(sliceInfo)
          }
        }
      )

      file.result = processResult.result
      file.slices = processResult.slices
      file.totalSlices = processResult.totalSlices
      file.status = 'completed'
      file.error = null
    } catch (err) {
      file.status = 'error'
      file.error = err.message
      console.error(`处理文件 ${file.name} 失败:`, err)
    } finally {
      file.processing = false
    }

    processedSlices += file.sliceCount || 0
  }

  isProcessing.value = false
  currentFileName.value = ''
  progressTotal.value = 0
  progressCurrent.value = 0
}

// 加载图片获取尺寸
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

// 选择文件
function handleSelectFile(fileId) {
  selectedFileId.value = fileId
}

// 移除文件
function handleRemoveFile(fileId) {
  const index = files.value.findIndex(f => f.id === fileId)
  if (index > -1) {
    const file = files.value[index]
    if (file.url) {
      URL.revokeObjectURL(file.url)
    }
    files.value.splice(index, 1)

    // 如果移除的是当前选中的文件，选中另一个
    if (selectedFileId.value === fileId) {
      selectedFileId.value = files.value.length > 0 ? files.value[0].id : null
    }
  }
}

// 复制单个文件结果
async function handleCopyFile(fileId) {
  const file = files.value.find(f => f.id === fileId)
  if (file && file.result) {
    const success = await copyToClipboard(file.result)
    if (success) {
      notify('已复制到剪贴板')
    }
  }
}

// 导出单个文件
async function handleExportFile(fileId) {
  const file = files.value.find(f => f.id === fileId)
  if (file && file.result) {
    const { generateExportFileName, exportTextFile } = await import('./utils/fileHandler.js')
    const baseName = file.name.replace(/\.[^/.]+$/, '')
    const fileName = generateExportFileName(baseName)
    await exportTextFile(file.result, fileName)
    notify('已导出')
  }
}

// 导出全部文件
async function handleExportAll() {
  const completedFiles = files.value.filter(f => f.status === 'completed' && f.result)
  if (completedFiles.length === 0) {
    notify('没有可导出的文件')
    return
  }

  const { batchExportTextFiles, getFileNameWithoutExt } = await import('./utils/fileHandler.js')
  const exportList = completedFiles.map(f => ({
    name: `${getFileNameWithoutExt(f.name)}.txt`,
    content: f.result
  }))

  const count = await batchExportTextFiles(exportList)
  notify(`已导出 ${count} 个文件`, '导出完成')
}

// 复制当前选中文件结果
async function handleCopyResult() {
  if (selectedFile.value && selectedFile.value.result) {
    await handleCopyFile(selectedFile.value.id)
  }
}

// 导出当前选中文件结果
async function handleExportResult() {
  if (selectedFile.value && selectedFile.value.result) {
    await handleExportFile(selectedFile.value.id)
  }
}

// 重试单个文件
async function handleRetryFile(fileId) {
  const file = files.value.find(f => f.id === fileId)
  if (!file) return

  // 重置文件状态
  file.status = 'pending'
  file.error = null
  file.result = ''

  // 重新处理
  await processSingleFile(file)
}

// 重试所有失败的文件
async function handleRetryAll() {
  const errorFiles = files.value.filter(f => f.status === 'error')
  if (errorFiles.length === 0) return

  // 重置所有失败文件状态
  for (const file of errorFiles) {
    file.status = 'pending'
    file.error = null
    file.result = ''
  }

  // 重新处理
  await processAllFiles()
}

// 处理单个文件（重试时使用）
async function processSingleFile(file) {
  // 计算切片数
  const { calculateSliceCount } = await import('./utils/imageSplitter.js')
  const img = await loadImage(file.url)
  file.sliceCount = calculateSliceCount(img.height)

  progressTotal.value = file.sliceCount
  progressCurrent.value = 0
  currentFileName.value = file.name
  isProcessing.value = true

  try {
    file.status = 'processing'
    file.processing = true

    const processResult = await processFile(
      file,
      (current, total) => {
        progressCurrent.value = current
      },
      (sliceInfo) => {
        // 保存切片信息
        if (!file.slices) {
          file.slices = []
        }
        const existingIndex = file.slices.findIndex(s => s.index === sliceInfo.index)
        if (existingIndex >= 0) {
          file.slices[existingIndex] = sliceInfo
        } else {
          file.slices.push(sliceInfo)
        }
      }
    )

    file.result = processResult.result
    file.slices = processResult.slices
    file.totalSlices = processResult.totalSlices
    file.status = 'completed'
    file.error = null
    notify('识别完成')
  } catch (err) {
    file.status = 'error'
    file.error = err.message
    console.error(`重试文件 ${file.name} 失败:`, err)
    notify(err.message, '识别失败')
  } finally {
    file.processing = false
    isProcessing.value = false
    currentFileName.value = ''
    progressTotal.value = 0
    progressCurrent.value = 0
  }
}
</script>

<style scoped>
.app-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f5f5f5;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  gap: 8px;
  background: #ffffff;
  border-bottom: 1px solid #ddd;
}

.app-title {
  font-size: 13px;
  font-weight: 600;
  color: #333;
}

.app-actions {
  display: flex;
  gap: 8px;
}

.ocr-api-editor {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  border-bottom: 1px solid #ddd;
  background: #fff;
}

.ocr-api-input {
  flex: 1;
  height: 28px;
  padding: 0 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 12px;
}

.ocr-api-buttons {
  display: flex;
  gap: 6px;
}

.ocr-api-tip {
  margin-left: 8px;
  font-size: 12px;
  color: #888;
}

.ocr-service-manager {
  padding: 10px 8px;
  border-bottom: 1px solid #ddd;
  background: #fff;
}

.ocr-service-row {
  display: flex;
  gap: 8px;
  font-size: 12px;
  color: #555;
  margin-bottom: 6px;
}

.ocr-service-label {
  width: 64px;
  color: #888;
}

.ocr-service-value {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ocr-service-form {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 8px;
}

.ocr-service-input {
  height: 28px;
  padding: 0 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 12px;
}

.ocr-service-input.exe {
  width: 160px;
}

.ocr-service-input.port {
  width: 88px;
}

.ocr-service-buttons {
  display: flex;
  gap: 6px;
}

.ocr-service-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #888;
}

.main-content {
  flex: 1;
  display: flex;
  overflow: hidden;
  gap: 1px;
  background: #ddd;
}
</style>
