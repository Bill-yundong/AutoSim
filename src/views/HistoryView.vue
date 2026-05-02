<template>
  <div class="history-container">
    <header class="history-header">
      <div class="header-left">
        <button class="back-button" @click="goBack">
          ← 返回
        </button>
        <h1>事故切片历史</h1>
      </div>
      
      <div class="header-right">
        <button class="secondary" @click="clearAllSnapshots" v-if="snapshots.length > 0">
          清空所有
        </button>
      </div>
    </header>
    
    <main class="history-main">
      <div class="snapshot-list" v-if="snapshots.length > 0">
        <div 
          class="snapshot-card" 
          v-for="snapshot in snapshots" 
          :key="snapshot.id"
          :class="{ selected: selectedSnapshot?.id === snapshot.id }"
          @click="selectSnapshot(snapshot)"
        >
          <div class="snapshot-info">
            <h3>{{ snapshot.fileName }}</h3>
            <p class="snapshot-time">保存时间: {{ formatDateTime(snapshot.timestamp) }}</p>
            <p class="snapshot-frame">帧索引: {{ snapshot.frameIndex }}</p>
            <p class="snapshot-duration">时间点: {{ formatTime(snapshot.time) }}</p>
          </div>
          
          <div class="snapshot-actions">
            <button class="view-button" @click.stop="viewSnapshot(snapshot)">查看</button>
            <button class="delete-button" @click.stop="deleteSnapshot(snapshot.id)">删除</button>
          </div>
        </div>
      </div>
      
      <div class="empty-state" v-else>
        <div class="empty-icon">📁</div>
        <h3>暂无事故切片</h3>
        <p>请在回放分析中保存关键事故切片</p>
        <button class="primary" @click="goToPlayback">开始分析</button>
      </div>
    </main>
    
    <!-- 查看切片详情的模态框 -->
    <div class="modal-overlay" v-if="showModal" @click="closeModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h2>切片详情</h2>
          <button class="close-button" @click="closeModal">×</button>
        </div>
        
        <div class="modal-body" v-if="selectedSnapshot">
          <div class="detail-section">
            <h3>基本信息</h3>
            <div class="detail-grid">
              <div class="detail-item">
                <span class="detail-label">文件名:</span>
                <span class="detail-value">{{ selectedSnapshot.fileName }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">保存时间:</span>
                <span class="detail-value">{{ formatDateTime(selectedSnapshot.timestamp) }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">帧索引:</span>
                <span class="detail-value">{{ selectedSnapshot.frameIndex }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">时间点:</span>
                <span class="detail-value">{{ formatTime(selectedSnapshot.time) }}</span>
              </div>
            </div>
          </div>
          
          <div class="detail-section" v-if="selectedSnapshot.frameData">
            <h3>帧数据</h3>
            <div class="frame-data">
              <div class="data-item" v-if="selectedSnapshot.frameData.pointCloud">
                <span class="data-label">点云数量:</span>
                <span class="data-value">{{ selectedSnapshot.frameData.pointCloud.length }} 个点</span>
              </div>
              <div class="data-item" v-if="selectedSnapshot.frameData.vehicleState">
                <span class="data-label">车辆状态:</span>
                <span class="data-value">{{ formatVehicleState(selectedSnapshot.frameData.vehicleState) }}</span>
              </div>
              <div class="data-item" v-if="selectedSnapshot.frameData.perception">
                <span class="data-label">感知目标:</span>
                <span class="data-value">{{ selectedSnapshot.frameData.perception.length }} 个目标</span>
              </div>
            </div>
          </div>
          
          <div class="detail-section" v-if="selectedSnapshot.frameData?.perception?.length > 0">
            <h3>感知目标列表</h3>
            <div class="perception-list">
              <div 
                class="perception-item" 
                v-for="(obj, index) in selectedSnapshot.frameData.perception" 
                :key="index"
              >
                <div class="perception-header">
                  <span class="perception-type">{{ obj.type || '未知类型' }}</span>
                  <span class="perception-id">ID: {{ obj.id || index }}</span>
                </div>
                <div class="perception-details">
                  <span>位置: ({{ obj.x?.toFixed(2) || 'N/A' }}, {{ obj.y?.toFixed(2) || 'N/A' }})</span>
                  <span v-if="obj.speed">速度: {{ obj.speed?.toFixed(2) }} m/s</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div class="modal-footer">
          <button class="secondary" @click="closeModal">关闭</button>
          <button class="primary" @click="jumpToPlayback">跳转到回放</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSnapshotStore } from '../stores/snapshotStore'

const router = useRouter()
const snapshotStore = useSnapshotStore()

// 状态变量
const snapshots = ref([])
const selectedSnapshot = ref(null)
const showModal = ref(false)

// 方法
const goBack = () => {
  router.push('/')
}

const goToPlayback = () => {
  router.push('/playback')
}

const loadSnapshots = () => {
  snapshots.value = snapshotStore.getSnapshots()
}

const formatDateTime = (isoString) => {
  const date = new Date(isoString)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 1000)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`
}

const formatVehicleState = (state) => {
  if (!state) return '无数据'
  const parts = []
  if (state.speed !== undefined) {
    parts.push(`速度: ${state.speed.toFixed(2)} m/s`)
  }
  if (state.steeringAngle !== undefined) {
    parts.push(`转向: ${state.steeringAngle.toFixed(2)}°`)
  }
  if (state.acceleration !== undefined) {
    parts.push(`加速度: ${state.acceleration.toFixed(2)} m/s²`)
  }
  return parts.length > 0 ? parts.join(' | ') : '无数据'
}

const selectSnapshot = (snapshot) => {
  selectedSnapshot.value = snapshot
}

const viewSnapshot = (snapshot) => {
  selectedSnapshot.value = snapshot
  showModal.value = true
}

const deleteSnapshot = (id) => {
  if (confirm('确定要删除这个切片吗？')) {
    snapshotStore.deleteSnapshot(id)
    loadSnapshots()
    if (selectedSnapshot.value?.id === id) {
      selectedSnapshot.value = null
    }
  }
}

const clearAllSnapshots = () => {
  if (confirm('确定要清空所有切片吗？此操作不可恢复。')) {
    snapshotStore.clearAllSnapshots()
    loadSnapshots()
    selectedSnapshot.value = null
  }
}

const closeModal = () => {
  showModal.value = false
}

const jumpToPlayback = () => {
  // 这里可以传递切片信息到回放页面
  closeModal()
  router.push('/playback')
}

// 生命周期
onMounted(() => {
  loadSnapshots()
})
</script>

<style scoped>
.history-container {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #1a1a2e;
}

.history-header {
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

.history-main {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

.snapshot-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 20px;
}

.snapshot-card {
  background: rgba(42, 42, 74, 0.6);
  border-radius: 8px;
  padding: 20px;
  border: 1px solid #4a4a8a;
  transition: all 0.3s ease;
  cursor: pointer;
}

.snapshot-card:hover {
  transform: translateY(-5px);
  background: rgba(42, 42, 74, 0.8);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3);
}

.snapshot-card.selected {
  border-color: #4a6fa5;
  box-shadow: 0 0 15px rgba(74, 111, 165, 0.5);
}

.snapshot-info h3 {
  font-size: 1.1rem;
  margin-bottom: 10px;
  color: #6a8fc5;
}

.snapshot-info p {
  font-size: 0.9rem;
  color: #aaaacc;
  margin-bottom: 5px;
}

.snapshot-actions {
  display: flex;
  gap: 10px;
  margin-top: 15px;
}

.view-button, .delete-button {
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 0.9rem;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.view-button {
  background-color: #4a6fa5;
  color: white;
}

.view-button:hover {
  background-color: #3a5f95;
}

.delete-button {
  background-color: #e74c3c;
  color: white;
}

.delete-button:hover {
  background-color: #c0392b;
}

.empty-state {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  height: 100%;
  color: #8a8aaa;
}

.empty-icon {
  font-size: 4rem;
  margin-bottom: 20px;
}

.empty-state h3 {
  font-size: 1.5rem;
  margin-bottom: 10px;
  color: #6a8fc5;
}

.empty-state p {
  margin-bottom: 20px;
}

/* 模态框样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.7);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background-color: #16213e;
  border-radius: 8px;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  overflow-y: auto;
  border: 1px solid #2a2a4a;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  border-bottom: 1px solid #2a2a4a;
}

.modal-header h2 {
  font-size: 1.2rem;
  color: #6a8fc5;
}

.close-button {
  background: none;
  border: none;
  color: #e0e0e0;
  font-size: 1.5rem;
  cursor: pointer;
  width: 30px;
  height: 30px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
  transition: background-color 0.2s ease;
}

.close-button:hover {
  background-color: #2a2a4a;
}

.modal-body {
  padding: 20px;
}

.detail-section {
  margin-bottom: 20px;
}

.detail-section h3 {
  font-size: 1rem;
  color: #6a8fc5;
  margin-bottom: 10px;
  padding-bottom: 5px;
  border-bottom: 1px solid #2a2a4a;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.detail-label {
  font-size: 0.85rem;
  color: #8a8aaa;
}

.detail-value {
  font-size: 0.95rem;
  color: #e0e0e0;
}

.frame-data {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.data-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  background-color: #2a2a4a;
  border-radius: 4px;
}

.data-label {
  font-size: 0.9rem;
  color: #8a8aaa;
}

.data-value {
  font-size: 0.9rem;
  color: #e0e0e0;
}

.perception-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.perception-item {
  background-color: #2a2a4a;
  border-radius: 4px;
  padding: 12px;
}

.perception-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.perception-type {
  font-size: 0.95rem;
  color: #6a8fc5;
  font-weight: 500;
}

.perception-id {
  font-size: 0.85rem;
  color: #8a8aaa;
}

.perception-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.85rem;
  color: #aaaacc;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 15px 20px;
  border-top: 1px solid #2a2a4a;
}

@media (max-width: 768px) {
  .snapshot-list {
    grid-template-columns: 1fr;
  }
  
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
