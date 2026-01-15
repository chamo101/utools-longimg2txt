<template>
  <div class="image-viewer" @wheel.prevent="handleWheel" @mousedown="handleMouseDown">
    <div class="viewer-toolbar" v-if="file">
      <span class="image-info">{{ file.name }}</span>
      <span class="zoom-info">{{ Math.round(scale * 100) }}%</span>
      <div class="toolbar-actions">
        <button class="btn-icon" title="适应窗口" @click="fitToWindow">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
          </svg>
        </button>
        <button class="btn-icon" title="实际大小" @click="actualSize">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="5" y="5" width="14" height="14"/>
          </svg>
        </button>
        <button class="btn-icon" title="放大" @click="zoomIn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"/>
            <path d="m21 21-4.35-4.35M11 8v6M8 11h6"/>
          </svg>
        </button>
        <button class="btn-icon" title="缩小" @click="zoomOut">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"/>
            <path d="m21 21-4.35-4.35M8 11h6"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="viewer-content" ref="contentRef">
      <div
        v-if="file"
        class="image-container"
        :style="containerStyle"
      >
        <img
          :src="file.url"
          :alt="file.name"
          @load="handleImageLoad"
          draggable="false"
        />
      </div>
      <div v-else class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
        <p>选择或上传图片</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'

const props = defineProps({
  file: {
    type: Object,
    default: null
  },
  disabled: Boolean
})

const emit = defineEmits([])

const contentRef = ref(null)
const scale = ref(1)
const panX = ref(0)
const panY = ref(0)
const imageWidth = ref(0)
const imageHeight = ref(0)
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })

const containerStyle = computed(() => ({
  transform: `translate(${panX.value}px, ${panY.value}px) scale(${scale.value})`,
  transformOrigin: 'top left',
  transition: isDragging.value ? 'none' : 'transform 0.1s ease-out'
}))

// 图片加载完成
function handleImageLoad(e) {
  imageWidth.value = e.target.naturalWidth
  imageHeight.value = e.target.naturalHeight
  fitToWindow()
}

// 适应窗口
function fitToWindow() {
  if (!contentRef.value || !imageWidth.value) return

  const containerWidth = contentRef.value.clientWidth - 40
  const containerHeight = contentRef.value.clientHeight - 40

  const scaleX = containerWidth / imageWidth.value
  const scaleY = containerHeight / imageHeight.value
  const newScale = Math.min(scaleX, scaleY, 1)

  scale.value = newScale
  centerImage()
}

// 实际大小
function actualSize() {
  scale.value = 1
  centerImage()
}

// 放大
function zoomIn() {
  scale.value = Math.min(scale.value * 1.2, 5)
}

// 缩小
function zoomOut() {
  scale.value = Math.max(scale.value / 1.2, 0.1)
}

// 居中图片
function centerImage() {
  if (!contentRef.value || !imageWidth.value) return

  const containerWidth = contentRef.value.clientWidth
  const containerHeight = contentRef.value.clientHeight

  const scaledWidth = imageWidth.value * scale.value
  const scaledHeight = imageHeight.value * scale.value

  panX.value = (containerWidth - scaledWidth) / 2
  panY.value = (containerHeight - scaledHeight) / 2
}

// 滚轮缩放
function handleWheel(e) {
  if (!props.file || props.disabled) return

  // Ctrl+滚轮缩放
  if (e.ctrlKey) {
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    const newScale = Math.max(0.1, Math.min(5, scale.value * delta))
    scale.value = newScale
  } else {
    // 普通滚轮：上下移动
    panY.value -= e.deltaY
  }
}

// 鼠标按下开始拖拽
function handleMouseDown(e) {
  if (!props.file || props.disabled || e.button !== 0) return

  isDragging.value = true
  dragStart.value = { x: e.clientX - panX.value, y: e.clientY - panY.value }

  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', handleMouseUp)
}

// 鼠标移动
function handleMouseMove(e) {
  if (!isDragging.value) return

  panX.value = e.clientX - dragStart.value.x
  panY.value = e.clientY - dragStart.value.y
}

// 鼠标释放
function handleMouseUp() {
  isDragging.value = false
  document.removeEventListener('mousemove', handleMouseMove)
  document.removeEventListener('mouseup', handleMouseUp)
}

// 监听文件变化
watch(() => props.file, () => {
  nextTick(() => {
    if (props.file) {
      fitToWindow()
    }
  })
})

onMounted(() => {
  if (props.file) {
    fitToWindow()
  }
})
</script>

<style scoped>
.image-viewer {
  flex: 1;
  background: #e5e5e5;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.viewer-toolbar {
  height: 40px;
  background: white;
  border-bottom: 1px solid #ddd;
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 16px;
  flex-shrink: 0;
}

.image-info {
  flex: 1;
  font-size: 13px;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zoom-info {
  font-size: 12px;
  color: #666;
  min-width: 45px;
  text-align: right;
}

.toolbar-actions {
  display: flex;
  gap: 4px;
}

.toolbar-actions .btn-icon {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}

.toolbar-actions .btn-icon:hover {
  background: #e0e0e0;
  color: #333;
}

.toolbar-actions .btn-icon svg {
  width: 18px;
  height: 18px;
}

.viewer-content {
  flex: 1;
  overflow: hidden;
  position: relative;
  cursor: grab;
}

.viewer-content:active {
  cursor: grabbing;
}

.image-container {
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
}

.image-container img {
  display: block;
  max-width: none;
  pointer-events: none;
}

.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
}

.empty-state svg {
  width: 64px;
  height: 64px;
  margin-bottom: 16px;
  opacity: 0.5;
}

.empty-state p {
  font-size: 14px;
  margin: 0;
}
</style>
