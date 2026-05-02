<template>
  <div class="home-container">
    <header class="app-header">
      <h1>AutoSim - 自动驾驶离线审计系统</h1>
      <p>基于传感器原始数据回放实现自动驾驶决策过程的离线审计</p>
    </header>
    
    <main class="main-content">
      <div class="feature-grid">
        <div class="feature-card">
          <h2>3D 点云渲染</h2>
          <p>基于 Three.js 实现高性能 3D 点云渲染，支持实时交互操作</p>
        </div>
        
        <div class="feature-card">
          <h2>ROS Bag 解析</h2>
          <p>利用 Web Worker 异步解析海量 ROS Bag 轨迹文件，不阻塞主线程</p>
        </div>
        
        <div class="feature-card">
          <h2>事故切片存储</h2>
          <p>配合 IndexedDB 存储关键事故切片，实现毫秒级时序溯源</p>
        </div>
        
        <div class="feature-card">
          <h2>动态交互反馈</h2>
          <p>车辆感知边界动态反馈交互，直观展示自动驾驶决策过程</p>
        </div>
      </div>
      
      <div class="action-buttons">
        <button class="primary" @click="goToPlayback">开始数据分析</button>
        <button class="secondary" @click="goToHistory">查看历史记录</button>
      </div>
    </main>
    
    <footer class="app-footer">
      <p>© 2024 AutoSim - 自动驾驶离线审计系统</p>
    </footer>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

const goToPlayback = () => {
  router.push('/playback')
}

const goToHistory = () => {
  router.push('/history')
}
</script>

<style scoped>
.home-container {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
}

.app-header {
  padding: 40px 20px;
  text-align: center;
  background: linear-gradient(90deg, #16213e 0%, #1a1a2e 100%);
  border-bottom: 1px solid #2a2a4a;
}

.app-header h1 {
  font-size: 2.5rem;
  margin-bottom: 10px;
  color: #6a8fc5;
}

.app-header p {
  font-size: 1.1rem;
  color: #8a8aaa;
}

.main-content {
  flex: 1;
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
  max-width: 800px;
  margin-bottom: 40px;
}

.feature-card {
  background: rgba(42, 42, 74, 0.6);
  border-radius: 8px;
  padding: 20px;
  border: 1px solid #4a4a8a;
  transition: all 0.3s ease;
}

.feature-card:hover {
  transform: translateY(-5px);
  background: rgba(42, 42, 74, 0.8);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3);
}

.feature-card h2 {
  font-size: 1.3rem;
  margin-bottom: 10px;
  color: #6a8fc5;
}

.feature-card p {
  font-size: 0.95rem;
  line-height: 1.6;
  color: #aaaacc;
}

.action-buttons {
  display: flex;
  gap: 20px;
}

.action-buttons button {
  padding: 12px 30px;
  font-size: 1.1rem;
}

.app-footer {
  padding: 20px;
  text-align: center;
  background: linear-gradient(90deg, #1a1a2e 0%, #16213e 100%);
  border-top: 1px solid #2a2a4a;
  color: #8a8aaa;
}

@media (max-width: 768px) {
  .feature-grid {
    grid-template-columns: 1fr;
  }
  
  .app-header h1 {
    font-size: 2rem;
  }
  
  .action-buttons {
    flex-direction: column;
  }
}
</style>
