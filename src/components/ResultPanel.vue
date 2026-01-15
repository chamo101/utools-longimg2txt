<template>
  <div class="result-panel">
    <div class="panel-header">
      <h3>识别结果</h3>
      <div class="header-actions" v-if="file && file.result">
        <button class="btn btn-sm btn-primary" @click="$emit('copy')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          复制
        </button>
        <button class="btn btn-sm btn-success" @click="$emit('export')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          导出
        </button>
      </div>
    </div>

    <!-- 切片预览标签 -->
    <div class="slice-tabs" v-if="file && file.slices && file.slices.length > 0">
      <button
        class="slice-tab"
        :class="{ active: viewMode === 'merged' }"
        @click="viewMode = 'merged'"
      >
        合并结果
      </button>
      <button
        class="slice-tab"
        :class="{ active: viewMode === 'slices' }"
        @click="viewMode = 'slices'"
      >
        切片预览 ({{ file.slices.length }})
      </button>
    </div>

    <div class="result-content">
      <!-- 识别中状态 -->
      <div v-if="isProcessing" class="processing-state">
        <div class="spinner"></div>
        <p>正在识别...</p>
      </div>

      <!-- 切片预览模式 -->
      <div v-else-if="viewMode === 'slices' && file && file.slices && file.slices.length > 0" class="slices-view">
        <div
          v-for="slice in file.slices"
          :key="slice.index"
          class="slice-item"
          :class="{ 'has-error': slice.error }"
        >
          <div class="slice-header">
            <span class="slice-index">切片 {{ slice.index }}</span>
            <span class="slice-position">Y: {{ slice.y }}px</span>
            <span class="slice-status error" v-if="slice.error">识别失败</span>
            <span class="slice-status" v-else-if="slice.text">已识别</span>
            <span class="slice-status" v-else>空</span>
          </div>
          <div class="slice-preview">
            <img :src="slice.preview" :alt="'切片 ' + slice.index" />
          </div>
          <div class="slice-text" v-if="slice.text">
            <pre>{{ slice.text }}</pre>
          </div>
          <div class="slice-error" v-if="slice.error">
            {{ slice.error }}
          </div>
        </div>
      </div>

      <!-- 合并结果模式 -->
      <div v-else-if="file && file.result" class="result-text">
        <pre>{{ file.result }}</pre>
      </div>

      <!-- 有文件但无结果 -->
      <div v-else-if="file && file.status === 'error'" class="error-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p>识别失败</p>
        <p class="error-message">{{ file.error || '未知错误' }}</p>
      </div>

      <div v-else-if="file" class="waiting-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <p>等待识别...</p>
      </div>

      <!-- 无文件 -->
      <div v-else class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
        </svg>
        <p>选择图片后显示识别结果</p>
      </div>
    </div>

    <div class="panel-footer" v-if="file && file.result">
      <div class="result-stats">
        <span>{{ charCount }} 字符</span>
        <span>{{ lineCount }} 行</span>
        <span v-if="file.totalSlices">{{ file.totalSlices }} 切片</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  file: {
    type: Object,
    default: null
  },
  isProcessing: Boolean
})

const emit = defineEmits(['copy', 'export'])

const viewMode = ref('merged')

// 当切换文件时，重置为合并结果模式
watch(() => props.file?.id, () => {
  viewMode.value = 'merged'
})

const charCount = computed(() => {
  return props.file?.result?.length || 0
})

const lineCount = computed(() => {
  return props.file?.result?.split('\n').length || 0
})
</script>

<style scoped>
.result-panel {
  width: 320px;
  background: white;
  display: flex;
  flex-direction: column;
  border-left: 1px solid #ddd;
}

.panel-header {
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.panel-header h3 {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.header-actions {
  display: flex;
  gap: 8px;
}

/* 切片标签 */
.slice-tabs {
  display: flex;
  border-bottom: 1px solid #eee;
}

.slice-tab {
  flex: 1;
  padding: 10px 16px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
}

.slice-tab:hover {
  background: #f5f5f5;
}

.slice-tab.active {
  color: #2196F3;
  border-bottom-color: #2196F3;
  font-weight: 500;
}

.result-content {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}

.result-text {
  height: 100%;
}

.result-text pre {
  margin: 0;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.8;
  color: #333;
  white-space: pre-wrap;
  word-wrap: break-word;
}

/* 切片视图 */
.slices-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.slice-item {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
  background: #fafafa;
}

.slice-item.has-error {
  border-color: #ffcdd2;
  background: #ffebee;
}

.slice-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}

.slice-item.has-error .slice-header {
  background: #ffcdd2;
}

.slice-index {
  font-size: 12px;
  font-weight: 600;
  color: #333;
}

.slice-position {
  font-size: 11px;
  color: #999;
}

.slice-status {
  margin-left: auto;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #e8f5e9;
  color: #2e7d32;
}

.slice-status.error {
  background: #ffebee;
  color: #c62828;
}

.slice-preview {
  padding: 8px;
  display: flex;
  justify-content: center;
  background: #fff;
}

.slice-preview img {
  max-width: 100%;
  max-height: 120px;
  border-radius: 4px;
  border: 1px solid #e0e0e0;
}

.slice-text {
  padding: 8px 12px;
  border-top: 1px solid #e0e0e0;
  background: #fff;
}

.slice-text pre {
  margin: 0;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 11px;
  line-height: 1.6;
  color: #333;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.slice-error {
  padding: 8px 12px;
  border-top: 1px solid #e0e0e0;
  font-size: 11px;
  color: #c62828;
}

.processing-state,
.error-state,
.waiting-state,
.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
  text-align: center;
}

.processing-state svg,
.error-state svg,
.waiting-state svg,
.empty-state svg {
  margin-bottom: 16px;
  opacity: 0.5;
}

.processing-state p,
.error-state p,
.waiting-state p,
.empty-state p {
  margin: 0;
  font-size: 14px;
}

.error-message {
  font-size: 12px;
  color: #f44336;
  margin-top: 8px !important;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(33, 150, 243, 0.2);
  border-radius: 50%;
  border-top-color: #2196F3;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.panel-footer {
  padding: 8px 16px;
  border-top: 1px solid #eee;
}

.result-stats {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #999;
}
</style>
