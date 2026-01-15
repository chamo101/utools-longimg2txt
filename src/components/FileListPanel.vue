<template>
  <div class="file-list-panel">
    <!-- 上传区域 -->
    <div
      class="upload-zone"
      :class="{ 'drag-over': isDragOver, 'disabled': disabled }"
      @dragover.prevent="handleDragOver"
      @dragleave.prevent="handleDragLeave"
      @drop.prevent="handleDrop"
      @paste="handlePaste"
      tabindex="0"
    >
      <input
        ref="fileInput"
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/gif,image/bmp,image/webp"
        multiple
        @change="handleFileSelect"
        style="display: none"
      />
      <div class="upload-buttons">
        <button class="btn btn-primary btn-sm" @click="clickSelect" :disabled="disabled">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          选择图片
        </button>
      </div>
      <p class="upload-hint">拖拽图片或 Ctrl+V 粘贴</p>
    </div>

    <!-- OCR 服务状态 -->
    <div class="ocr-status" :class="{ 'offline': !ocrOnline }">
      <div class="status-indicator"></div>
      <span class="status-text">{{ ocrOnline ? 'OCR 接口在线' : 'OCR 接口离线' }}</span>
      <button
        v-if="!ocrOnline"
        class="btn-start-ocr"
        @click="$emit('start-ocr')"
        :disabled="isStartingOcr"
      >
        <svg v-if="!isStartingOcr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12">
          <path d="M23 4v6h-6"/>
          <path d="M1 20v-6h6"/>
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12" class="spin">
          <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
        </svg>
        {{ isStartingOcr ? '检查中...' : '设置 OCR' }}
      </button>
    </div>

    <!-- 进度条 -->
    <div v-if="showProgress" class="progress-bar">
      <div class="progress-info">
        <span class="progress-text">{{ progressPercent }}%</span>
        <span class="progress-detail">{{ progressCurrent }}/{{ progressTotal }}</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>
      <p v-if="currentFile" class="progress-file">{{ currentFile }}</p>
    </div>

    <!-- 文件列表头部 -->
    <div class="panel-header">
      <h3>文件列表</h3>
      <span class="file-count">{{ files.length }} 个</span>
    </div>

    <!-- 文件列表 -->
    <div class="file-list">
      <div
        v-for="file in files"
        :key="file.id"
        class="file-item"
        :class="{
          'selected': file.id === selectedId,
          'processing': file.processing,
          'completed': file.status === 'completed',
          'error': file.status === 'error'
        }"
        @click="selectFile(file.id)"
      >
        <div class="file-info">
          <div class="file-status-icon">
            <svg v-if="file.status === 'completed'" class="icon success" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
              <path d="m9 12 2 2 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <svg v-else-if="file.status === 'error'" class="icon error" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
              <line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <svg v-else-if="file.processing" class="icon processing" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="32" stroke-dashoffset="32">
                <animate attributeName="stroke-dashoffset" from="32" to="0" dur="1s" repeatCount="indefinite"/>
              </circle>
            </svg>
            <svg v-else class="icon pending" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
            </svg>
          </div>
          <div class="file-details">
            <div class="file-name" :title="file.name">{{ file.name }}</div>
            <div class="file-meta">{{ formatFileSize(file.size) }}{{ file.sliceCount ? ` · ${file.sliceCount}片` : '' }}</div>
          </div>
        </div>
        <div class="file-actions" @click.stop>
          <button
            v-if="file.status === 'completed'"
            class="btn-icon"
            title="复制"
            @click="$emit('copy-file', file.id)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          </button>
          <button
            v-if="file.status === 'completed'"
            class="btn-icon"
            title="导出"
            @click="$emit('export-file', file.id)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </button>
          <button
            v-if="file.status === 'error'"
            class="btn-icon btn-retry"
            title="重新识别"
            @click="$emit('retry-file', file.id)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"/>
              <path d="M1 20v-6h6"/>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
            </svg>
          </button>
          <button
            class="btn-icon"
            title="移除"
            @click="$emit('remove', file.id)"
            :disabled="file.processing"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </div>

      <div v-if="files.length === 0" class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="32" height="32">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        <p>暂无文件</p>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="panel-footer">
      <div class="footer-buttons">
        <button
          v-if="hasErrorFiles"
          class="btn btn-retry-all"
          :disabled="disabled"
          @click="$emit('retry-all')"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <path d="M23 4v6h-6"/>
            <path d="M1 20v-6h6"/>
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
          </svg>
          重试失败
        </button>
        <button
          class="btn btn-secondary"
          :disabled="!hasCompletedFiles"
          @click="$emit('export-all')"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          导出全部
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { formatFileSize, isValidImageFile } from '../utils/fileHandler'

const props = defineProps({
  files: {
    type: Array,
    default: () => []
  },
  selectedId: {
    type: String,
    default: null
  },
  disabled: Boolean,
  // 进度相关
  progressCurrent: {
    type: Number,
    default: 0
  },
  progressTotal: {
    type: Number,
    default: 0
  },
  currentFile: {
    type: String,
    default: ''
  },
  // OCR 服务状态
  ocrOnline: {
    type: Boolean,
    default: false
  },
  isStartingOcr: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['select', 'remove', 'copy-file', 'export-file', 'export-all', 'files-added', 'retry-file', 'retry-all', 'start-ocr'])

const isDragOver = ref(false)
const fileInput = ref(null)

const hasCompletedFiles = computed(() => {
  return props.files.some(f => f.status === 'completed')
})

const hasErrorFiles = computed(() => {
  return props.files.some(f => f.status === 'error')
})

const showProgress = computed(() => {
  return props.progressTotal > 0
})

const progressPercent = computed(() => {
  if (props.progressTotal === 0) return 0
  return Math.min(100, Math.round((props.progressCurrent / props.progressTotal) * 100))
})

function selectFile(id) {
  if (!props.disabled) {
    emit('select', id)
  }
}

// 点击选择
function clickSelect() {
  if (!props.disabled) {
    fileInput.value?.click()
  }
}

// 拖拽相关
function handleDragOver(e) {
  if (!props.disabled) {
    isDragOver.value = true
  }
}

function handleDragLeave(e) {
  isDragOver.value = false
}

function handleDrop(e) {
  isDragOver.value = false
  if (props.disabled) return

  const files = []
  const items = e.dataTransfer.items

  if (items) {
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile()
        if (file && isValidImageFile(file)) {
          files.push(file)
        }
      }
    }
  } else {
    for (const file of e.dataTransfer.files) {
      if (isValidImageFile(file)) {
        files.push(file)
      }
    }
  }

  if (files.length > 0) {
    emit('files-added', files)
  }
}

// 文件选择
function handleFileSelect(e) {
  const files = Array.from(e.target.files).filter(isValidImageFile)
  if (files.length > 0) {
    emit('files-added', files)
  }
  e.target.value = ''
}

// 粘贴处理
function handlePaste(e) {
  if (props.disabled) return

  const items = e.clipboardData.items
  const files = []

  for (const item of items) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) {
        files.push(file)
      }
    }
  }

  if (files.length > 0) {
    emit('files-added', files)
  }
}
</script>

<style scoped>
.file-list-panel {
  width: 280px;
  background: white;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #ddd;
}

/* 上传区域 */
.upload-zone {
  padding: 12px;
  border-bottom: 1px solid #eee;
  text-align: center;
  transition: background 0.2s;
}

/* OCR 服务状态 */
.ocr-status {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-bottom: 1px solid #eee;
  background: #f1f8f4;
}

.ocr-status.offline {
  background: #fff3e0;
}

.status-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4CAF50;
  flex-shrink: 0;
}

.ocr-status.offline .status-indicator {
  background: #ff9800;
}

.status-text {
  font-size: 11px;
  color: #666;
  flex: 1;
}

.btn-start-ocr {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: none;
  background: #ff9800;
  color: white;
  font-size: 11px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-start-ocr:hover:not(:disabled) {
  background: #f57c00;
}

.btn-start-ocr:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn-start-ocr .spin {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.upload-zone.drag-over {
  background: #e3f2fd;
}

.upload-zone.disabled {
  opacity: 0.6;
  pointer-events: none;
}

.upload-buttons {
  margin-bottom: 8px;
}

.upload-buttons .btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.upload-hint {
  font-size: 11px;
  color: #999;
  margin: 0;
}

/* 进度条 */
.progress-bar {
  padding: 10px 12px;
  border-bottom: 1px solid #eee;
  background: #fafafa;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.progress-text {
  font-size: 12px;
  font-weight: 500;
  color: #2196F3;
}

.progress-detail {
  font-size: 11px;
  color: #666;
}

.progress-track {
  height: 4px;
  background: #e0e0e0;
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #2196F3, #4CAF50);
  border-radius: 2px;
  transition: width 0.3s ease;
}

.progress-file {
  font-size: 10px;
  color: #666;
  margin: 6px 0 0 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 面板头部 */
.panel-header {
  padding: 10px 16px;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.panel-header h3 {
  font-size: 13px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.file-count {
  font-size: 11px;
  color: #999;
}

/* 文件列表 */
.file-list {
  flex: 1;
  overflow-y: auto;
}

.file-item {
  padding: 8px 12px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background 0.15s;
}

.file-item:hover {
  background: #f9f9f9;
}

.file-item.selected {
  background: #e3f2fd;
}

.file-item.processing {
  background: #fff8e1;
}

.file-item.error {
  background: #ffebee;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.file-status-icon {
  flex-shrink: 0;
}

.file-status-icon .icon {
  width: 18px;
  height: 18px;
}

.file-status-icon .icon.success {
  color: #4CAF50;
}

.file-status-icon .icon.error {
  color: #f44336;
}

.file-status-icon .icon.processing {
  color: #2196F3;
}

.file-status-icon .icon.pending {
  color: #9e9e9e;
}

.file-details {
  flex: 1;
  min-width: 0;
}

.file-name {
  font-size: 12px;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.file-meta {
  font-size: 10px;
  color: #999;
}

.file-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}

.file-item:hover .file-actions {
  opacity: 1;
}

.btn-icon {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  transition: all 0.15s;
}

.btn-icon:hover {
  background: #e0e0e0;
  color: #333;
}

.btn-icon:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.btn-icon.btn-retry {
  color: #e65100;
}

.btn-icon.btn-retry:hover {
  background: #ffe0b2;
  color: #e65100;
}

.btn-icon svg {
  width: 14px;
  height: 14px;
}

.empty-state {
  padding: 30px 20px;
  text-align: center;
  color: #ccc;
}

.empty-state svg {
  margin-bottom: 8px;
  opacity: 0.5;
}

.empty-state p {
  margin: 0;
  font-size: 12px;
}

/* 底部操作栏 */
.panel-footer {
  padding: 10px 12px;
  border-top: 1px solid #eee;
}

.footer-buttons {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.panel-footer .btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  padding: 8px 12px;
}

.btn-retry-all {
  background: #fff3e0;
  color: #e65100;
  border: 1px solid #ffcc80;
}

.btn-retry-all:hover:not(:disabled) {
  background: #ffe0b2;
}

.btn-retry-all:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
