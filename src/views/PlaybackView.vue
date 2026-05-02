<template>
  <div class="playback-container">
    <header class="playback-header">
      <div class="header-left">
        <button class="back-button" @click="goBack">
          ← 返回
        </button>
        <h1>数据回放分析</h1>
      </div>
      
      <div class="header-right">
        <div class="file-info" v-if="currentFile">
          <span class="file-name">{{ currentFile.name }}</span>
          <span class="file-size">{{ formatFileSize(currentFile.size) }}</span>
        </div>
        
        <label class="file-label">
          上传 ROS Bag 文件
          <input type="file" accept=".bag" @change="handleFileUpload" />
        </label>
      </div>
    </header>
    
    <main class="playback-main">
      <div class="main-content">
        <div class="viewer-container" ref="viewerContainer">
          <div class="loading-overlay" v-if="isLoading">
            <div class="loading-spinner"></div>
            <p>{{ loadingMessage }}</p>
            <div class="progress-bar" v-if="loadingProgress > 0">
              <div class="progress" :style="{ width: loadingProgress + '%' }"></div>
            </div>
          </div>
          
          <canvas ref="viewerCanvas" class="viewer-canvas"></canvas>
        </div>
        
        <div class="control-panel">
          <div class="panel-section">
            <h3>回放控制</h3>
            <div class="playback-controls">
              <button class="control-button" @click="skipBackward">⏪</button>
              <button class="control-button primary" @click="togglePlayback">
                {{ isPlaying ? '⏸️' : '▶️' }}
              </button>
              <button class="control-button" @click="skipForward">⏩</button>
            </div>
            
            <div class="timeline-container">
              <div class="timeline">
                <input 
                  type="range" 
                  min="0" 
                  :max="totalFrames - 1" 
                  v-model="currentFrame" 
                  @input="handleTimelineInput"
                  class="timeline-slider"
                />
                <div class="time-markers" v-if="totalFrames > 0">
                  <span class="time-marker" v-for="marker in timeMarkers" :key="marker">
                    {{ formatTime(marker * frameDuration) }}
                  </span>
                </div>
              </div>
              <div class="time-display">
                <span>{{ formatTime(currentTime) }}</span>
                <span>/</span>
                <span>{{ formatTime(totalTime) }}</span>
              </div>
            </div>
          </div>
          
          <div class="panel-section">
            <h3>播放速度</h3>
            <div class="speed-controls">
              <button 
                class="speed-button" 
                :class="{ active: playbackSpeed === 0.5 }"
                @click="setPlaybackSpeed(0.5)"
              >0.5x</button>
              <button 
                class="speed-button" 
                :class="{ active: playbackSpeed === 1.0 }"
                @click="setPlaybackSpeed(1.0)"
              >1x</button>
              <button 
                class="speed-button" 
                :class="{ active: playbackSpeed === 2.0 }"
                @click="setPlaybackSpeed(2.0)"
              >2x</button>
              <button 
                class="speed-button" 
                :class="{ active: playbackSpeed === 5.0 }"
                @click="setPlaybackSpeed(5.0)"
              >5x</button>
            </div>
          </div>
          
          <div class="panel-section">
            <h3>视角控制</h3>
            <div class="view-controls">
              <button class="view-button" @click="resetCamera">重置视角</button>
              <button class="view-button" @click="toggleAutoRotate">
                {{ autoRotate ? '关闭自动旋转' : '开启自动旋转' }}
              </button>
            </div>
          </div>
          
          <div class="panel-section">
            <h3>显示设置</h3>
            <div class="display-controls">
              <label class="control-checkbox">
                <input type="checkbox" v-model="showPointCloud" @change="togglePointCloud" />
                显示点云
              </label>
              <label class="control-checkbox">
                <input type="checkbox" v-model="showVehicleBoundary" @change="toggleVehicleBoundary" />
                显示车辆边界
              </label>
              <label class="control-checkbox">
                <input type="checkbox" v-model="showPerceptionInfo" @change="togglePerceptionInfo" />
                显示感知信息
              </label>
            </div>
          </div>
          
          <div class="panel-section">
            <h3>事故切片</h3>
            <div class="snapshot-controls">
              <button class="primary" @click="saveCurrentSnapshot">保存当前切片</button>
              <div class="snapshot-info" v-if="savedSnapshots.length > 0">
                <p>已保存 {{ savedSnapshots.length }} 个切片</p>
                <button class="secondary" @click="goToHistory">查看历史</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { usePlaybackStore } from '../stores/playbackStore'
import { useSnapshotStore } from '../stores/snapshotStore'
import PointCloudViewer from '../utils/PointCloudViewer'

const router = useRouter()
const playbackStore = usePlaybackStore()
const snapshotStore = useSnapshotStore()

// DOM 引用
const viewerContainer = ref(null)
const viewerCanvas = ref(null)

// 状态变量
const isLoading = ref(false)
const loadingMessage = ref('准备就绪')
const loadingProgress = ref(0)
const isPlaying = ref(false)
const currentFrame = ref(0)
const playbackSpeed = ref(1.0)
const autoRotate = ref(false)

// 显示设置
const showPointCloud = ref(true)
const showVehicleBoundary = ref(true)
const showPerceptionInfo = ref(true)

// 数据相关
const currentFile = ref(null)
const savedSnapshots = ref([])

// 3D 查看器实例
let viewer = null
let playbackAnimationId = null
let lastUpdateTime = 0
let accumulatedTime = 0

// 计算属性
const totalFrames = computed(() => playbackStore.totalFrames)
const frameDuration = computed(() => playbackStore.frameDuration)
const totalTime = computed(() => totalFrames.value * frameDuration.value)
const currentTime = computed(() => currentFrame.value * frameDuration.value)

const timeMarkers = computed(() => {
  if (totalFrames.value <= 0) return []
  const markers = []
  const step = Math.floor(totalFrames.value / 5)
  for (let i = 0; i <= totalFrames.value; i += step) {
    markers.push(i)
  }
  return markers
})

// 方法
const goBack = () => {
  router.push('/')
}

const goToHistory = () => {
  router.push('/history')
}

const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 1000)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`
}

const handleFileUpload = async (event) => {
  const file = event.target.files[0]
  if (!file) return
  
  currentFile.value = file
  isLoading.value = true
  loadingMessage.value = '正在解析 ROS Bag 文件...'
  loadingProgress.value = 0
  
  try {
    // 重置播放状态
    stopPlayback()
    currentFrame.value = 0
    
    // 解析 ROS Bag 文件
    await playbackStore.parseRosBagFile(file, (progress) => {
      loadingProgress.value = progress
      loadingMessage.value = `正在解析... ${Math.round(progress)}%`
    })
    
    // 初始化 3D 查看器
    if (viewer) {
      viewer.dispose()
    }
    initViewer()
    
    loadingMessage.value = '解析完成'
    setTimeout(() => {
      isLoading.value = false
    }, 500)
    
  } catch (error) {
    console.error('解析文件失败:', error)
    loadingMessage.value = '解析失败: ' + error.message
  }
}

const initViewer = () => {
  if (!viewerCanvas.value || !viewerContainer.value) return
  
  viewer = new PointCloudViewer(
    viewerCanvas.value,
    viewerContainer.value.clientWidth,
    viewerContainer.value.clientHeight
  )
  
  // 设置初始点云数据
  const frameData = playbackStore.getFrameData(currentFrame.value)
  if (frameData && frameData.pointCloud) {
    viewer.updatePointCloud(frameData.pointCloud)
  }
  
  // 渲染第一帧
  renderCurrentFrame()
}

const renderCurrentFrame = () => {
  if (!viewer) return
  
  const frameData = playbackStore.getFrameData(currentFrame.value)
  if (!frameData) return
  
  // 更新点云
  if (showPointCloud.value && frameData.pointCloud) {
    viewer.updatePointCloud(frameData.pointCloud)
  }
  
  // 更新车辆边界
  if (showVehicleBoundary.value) {
    viewer.updateVehicleBoundary(frameData.vehicleState)
  }
  
  // 更新感知信息
  if (showPerceptionInfo.value && frameData.perception) {
    viewer.updatePerceptionObjects(frameData.perception)
  }
  
  viewer.render()
}

const togglePlayback = () => {
  if (totalFrames.value <= 0) return
  
  if (isPlaying.value) {
    stopPlayback()
  } else {
    startPlayback()
  }
}

const startPlayback = () => {
  if (totalFrames.value <= 0) return
  
  isPlaying.value = true
  lastUpdateTime = performance.now()
  accumulatedTime = 0
  
  const animate = (currentTime) => {
    if (!isPlaying.value) return
    
    const deltaTime = (currentTime - lastUpdateTime) / 1000
    lastUpdateTime = currentTime
    
    // 累加时间
    accumulatedTime += deltaTime * playbackSpeed.value
    
    // 计算应该前进的帧数（使用累加时间，避免小时间增量被截断）
    const framesToAdvance = Math.floor(accumulatedTime / frameDuration.value)
    
    if (framesToAdvance > 0) {
      // 减去已使用的时间
      accumulatedTime -= framesToAdvance * frameDuration.value
      
      currentFrame.value += framesToAdvance
      
      // 检查是否到达末尾
      if (currentFrame.value >= totalFrames.value) {
        currentFrame.value = totalFrames.value - 1
        stopPlayback()
        return
      }
      
      renderCurrentFrame()
    }
    
    playbackAnimationId = requestAnimationFrame(animate)
  }
  
  playbackAnimationId = requestAnimationFrame(animate)
}

const stopPlayback = () => {
  isPlaying.value = false
  if (playbackAnimationId) {
    cancelAnimationFrame(playbackAnimationId)
    playbackAnimationId = null
  }
}

const skipBackward = () => {
  if (totalFrames.value <= 0) return
  currentFrame.value = Math.max(0, currentFrame.value - 10)
  renderCurrentFrame()
}

const skipForward = () => {
  if (totalFrames.value <= 0) return
  currentFrame.value = Math.min(totalFrames.value - 1, currentFrame.value + 10)
  renderCurrentFrame()
}

const handleTimelineInput = () => {
  // 暂停播放以允许精确控制
  stopPlayback()
  renderCurrentFrame()
}

const setPlaybackSpeed = (speed) => {
  playbackSpeed.value = speed
}

const resetCamera = () => {
  if (viewer) {
    viewer.resetCamera()
  }
}

const toggleAutoRotate = () => {
  autoRotate.value = !autoRotate.value
  if (viewer) {
    viewer.setAutoRotate(autoRotate.value)
  }
}

const togglePointCloud = () => {
  if (viewer) {
    viewer.setPointCloudVisible(showPointCloud.value)
  }
}

const toggleVehicleBoundary = () => {
  if (viewer) {
    viewer.setVehicleBoundaryVisible(showVehicleBoundary.value)
  }
}

const togglePerceptionInfo = () => {
  if (viewer) {
    viewer.setPerceptionObjectsVisible(showPerceptionInfo.value)
  }
}

const saveCurrentSnapshot = () => {
  if (totalFrames.value <= 0) return
  
  const snapshotData = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    frameIndex: currentFrame.value,
    fileName: currentFile.value ? currentFile.value.name : '未知文件',
    time: currentTime.value,
    frameData: playbackStore.getFrameData(currentFrame.value)
  }
  
  snapshotStore.saveSnapshot(snapshotData)
  savedSnapshots.value = snapshotStore.getSnapshots()
  
  // 显示成功提示
  alert('切片保存成功！')
}

// 生命周期
onMounted(() => {
  // 初始化查看器
  if (viewerContainer.value && viewerCanvas.value) {
    viewer = new PointCloudViewer(
      viewerCanvas.value,
      viewerContainer.value.clientWidth,
      viewerContainer.value.clientHeight
    )
  }
  
  // 加载已保存的切片
  savedSnapshots.value = snapshotStore.getSnapshots()
  
  // 监听窗口大小变化
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  stopPlayback()
  if (viewer) {
    viewer.dispose()
  }
  window.removeEventListener('resize', handleResize)
})

// 方法
const handleResize = () => {
  if (viewer && viewerContainer.value) {
    viewer.resize(
      viewerContainer.value.clientWidth,
      viewerContainer.value.clientHeight
    )
  }
}

// 监听当前帧变化
watch(currentFrame, () => {
  renderCurrentFrame()
})
</script>

<style scoped>
.playback-container {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #1a1a2e;
}

.playback-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  background: linear-gradient(90deg, #16213e 0%, #1a1a2e 100%);
  border-bottom: 1px solid #2a2a4a;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.back-button {
  background-color: transparent;
  border: 1px solid #4a4a8a;
  color: #e0e0e0;
  padding: 8px 16px;
}

.back-button:hover {
  background-color: #2a2a4a;
}

.header-left h1 {
  font-size: 1.3rem;
  color: #6a8fc5;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

.file-info {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 0.9rem;
}

.file-name {
  color: #e0e0e0;
}

.file-size {
  color: #8a8aaa;
  font-size: 0.8rem;
}

.playback-main {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.main-content {
  flex: 1;
  display: flex;
  position: relative;
}

.viewer-container {
  flex: 1;
  position: relative;
  background-color: #0a0a1a;
}

.viewer-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background-color: rgba(10, 10, 26, 0.9);
  z-index: 10;
}

.loading-spinner {
  width: 50px;
  height: 50px;
  border: 3px solid #2a2a4a;
  border-top-color: #4a6fa5;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 20px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-overlay p {
  color: #e0e0e0;
  margin-bottom: 20px;
}

.loading-overlay .progress-bar {
  width: 300px;
}

.control-panel {
  width: 320px;
  background-color: #16213e;
  border-left: 1px solid #2a2a4a;
  overflow-y: auto;
  padding: 20px;
}

.panel-section {
  margin-bottom: 25px;
}

.panel-section h3 {
  font-size: 1rem;
  color: #6a8fc5;
  margin-bottom: 15px;
  padding-bottom: 8px;
  border-bottom: 1px solid #2a2a4a;
}

.playback-controls {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-bottom: 20px;
}

.control-button {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 1.2rem;
  background-color: #2a2a4a;
  border: 1px solid #4a4a8a;
}

.control-button.primary {
  background-color: #4a6fa5;
  border-color: #4a6fa5;
}

.timeline-container {
  width: 100%;
}

.timeline {
  margin-bottom: 10px;
}

.timeline-slider {
  width: 100%;
  height: 8px;
  -webkit-appearance: none;
  background: #2a2a4a;
  border-radius: 4px;
  outline: none;
}

.timeline-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #4a6fa5;
  cursor: pointer;
  border: 2px solid #6a8fc5;
}

.timeline-slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #4a6fa5;
  cursor: pointer;
  border: 2px solid #6a8fc5;
}

.time-markers {
  display: flex;
  justify-content: space-between;
  margin-top: 5px;
}

.time-marker {
  font-size: 0.75rem;
  color: #8a8aaa;
}

.time-display {
  display: flex;
  justify-content: center;
  gap: 5px;
  font-size: 0.9rem;
  color: #e0e0e0;
}

.speed-controls {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.speed-button {
  padding: 8px 0;
  background-color: #2a2a4a;
  border: 1px solid #4a4a8a;
  color: #e0e0e0;
  font-size: 0.85rem;
}

.speed-button.active {
  background-color: #4a6fa5;
  border-color: #4a6fa5;
}

.view-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.view-button {
  padding: 10px;
  background-color: #2a2a4a;
  border: 1px solid #4a4a8a;
  color: #e0e0e0;
}

.view-button:hover {
  background-color: #3a3a5a;
}

.display-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.control-checkbox {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  font-size: 0.95rem;
}

.control-checkbox input[type="checkbox"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
  accent-color: #4a6fa5;
}

.snapshot-controls {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.snapshot-info {
  padding: 10px;
  background-color: #2a2a4a;
  border-radius: 4px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.snapshot-info p {
  font-size: 0.9rem;
  color: #e0e0e0;
}

.snapshot-info button {
  padding: 6px 12px;
  font-size: 0.85rem;
}

@media (max-width: 1200px) {
  .playback-main {
    flex-direction: column;
  }
  
  .control-panel {
    width: 100%;
    height: 300px;
    border-left: none;
    border-top: 1px solid #2a2a4a;
  }
}
</style>
