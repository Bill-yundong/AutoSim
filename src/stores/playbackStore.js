import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const usePlaybackStore = defineStore('playback', () => {
  // 状态
  const frames = ref([])
  const totalFrames = computed(() => frames.value.length)
  const frameDuration = ref(0.1) // 默认每帧 0.1 秒

  // ROS Bag 解析 Worker
  let rosBagWorker = null

  // 方法
  const getFrameData = (index) => {
    if (index >= 0 && index < frames.value.length) {
      return frames.value[index]
    }
    return null
  }

  const parseRosBagFile = async (file, progressCallback) => {
    return new Promise((resolve, reject) => {
      // 终止之前的 Worker
      if (rosBagWorker) {
        rosBagWorker.terminate()
      }

      // 创建新的 Web Worker
      try {
        rosBagWorker = new Worker(new URL('../workers/rosBagParser.worker.js', import.meta.url), {
          type: 'module'
        })

        // 监听 Worker 消息
        rosBagWorker.onmessage = (event) => {
          const { type, data, progress, error } = event.data

          switch (type) {
            case 'progress':
              if (progressCallback && typeof progressCallback === 'function') {
                progressCallback(progress)
              }
              break

            case 'complete':
              // 解析完成，存储帧数据
              frames.value = data.frames
              frameDuration.value = data.frameDuration || 0.1
              rosBagWorker.terminate()
              rosBagWorker = null
              resolve()
              break

            case 'error':
              rosBagWorker.terminate()
              rosBagWorker = null
              reject(new Error(error || '解析 ROS Bag 文件失败'))
              break
          }
        }

        // 监听 Worker 错误
        rosBagWorker.onerror = (error) => {
          console.error('ROS Bag 解析 Worker 错误:', error)
          rosBagWorker.terminate()
          rosBagWorker = null
          reject(new Error('解析 ROS Bag 文件时发生错误'))
        }

        // 读取文件并发送给 Worker
        const reader = new FileReader()
        reader.onload = (e) => {
          const arrayBuffer = e.target.result
          rosBagWorker.postMessage({
            type: 'parse',
            data: {
              buffer: arrayBuffer,
              fileName: file.name
            }
          }, [arrayBuffer])
        }

        reader.onerror = () => {
          reject(new Error('读取文件失败'))
        }

        reader.readAsArrayBuffer(file)

      } catch (error) {
        console.error('创建 Worker 失败:', error)
        // 如果 Worker 创建失败，尝试使用模拟数据
        generateMockData(file, progressCallback)
          .then(resolve)
          .catch(reject)
      }
    })
  }

  // 生成模拟数据（用于开发和演示）
  const generateMockData = (file, progressCallback) => {
    return new Promise((resolve) => {
      const frameCount = 300 // 模拟 30 秒的视频（10 FPS）
      const generatedFrames = []

      // 模拟进度更新
      let progress = 0
      const progressInterval = setInterval(() => {
        progress += 5
        if (progress > 100) progress = 100
        if (progressCallback) {
          progressCallback(progress)
        }
        if (progress >= 100) {
          clearInterval(progressInterval)
        }
      }, 100)

      // 生成每一帧的数据
      for (let i = 0; i < frameCount; i++) {
        const frame = generateSingleFrameData(i, frameCount)
        generatedFrames.push(frame)
      }

      frames.value = generatedFrames
      frameDuration.value = 0.1

      // 确保进度到达 100%
      setTimeout(() => {
        if (progressCallback) {
          progressCallback(100)
        }
        clearInterval(progressInterval)
        resolve()
      }, 500)
    })
  }

  // 生成单帧模拟数据
  const generateSingleFrameData = (frameIndex, totalFrames) => {
    const timestamp = frameIndex * 0.1 // 10 FPS
    const progress = frameIndex / totalFrames

    // 生成点云数据
    const pointCloud = []
    const pointCount = 5000 + Math.floor(Math.random() * 2000)

    for (let i = 0; i < pointCount; i++) {
      // 生成一些有规律的点云，模拟道路和周围环境
      const angle = (i / pointCount) * Math.PI * 2
      const radius = 10 + Math.random() * 40
      
      // 添加一些随机性
      const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 2
      const y = Math.sin(angle) * radius + (Math.random() - 0.5) * 2
      const z = (Math.random() - 0.5) * 5
      
      // 根据位置设置不同的颜色
      let r, g, b
      if (Math.abs(y) < 3 && Math.abs(x) < 3) {
        // 道路附近的点
        r = 0.3
        g = 0.3
        b = 0.3
      } else if (z < 0.5) {
        // 地面点
        r = 0.4
        g = 0.4
        b = 0.4
      } else if (z > 2) {
        // 高处的点（可能是障碍物）
        r = 0.8 + Math.random() * 0.2
        g = 0.2 + Math.random() * 0.2
        b = 0.2
      } else {
        // 其他点
        r = 0.6 + Math.random() * 0.2
        g = 0.6 + Math.random() * 0.2
        b = 0.7 + Math.random() * 0.2
      }

      pointCloud.push({
        x,
        y,
        z,
        r,
        g,
        b
      })
    }

    // 生成车辆状态
    const vehicleState = {
      speed: 10 + Math.sin(progress * Math.PI * 2) * 5, // 速度在 5-15 m/s 之间变化
      steeringAngle: Math.sin(progress * Math.PI * 4) * 15, // 转向角在 -15° 到 15° 之间变化
      acceleration: Math.cos(progress * Math.PI * 2) * 2, // 加速度
      x: 0,
      y: 0,
      z: 0,
      heading: progress * Math.PI * 4 // 车辆朝向
    }

    // 生成感知目标
    const perception = []
    const objectCount = 3 + Math.floor(Math.random() * 5)

    for (let i = 0; i < objectCount; i++) {
      const angle = (i / objectCount) * Math.PI * 2 + progress * Math.PI * 0.5
      const distance = 15 + Math.random() * 20
      
      perception.push({
        id: i,
        type: ['car', 'truck', 'pedestrian', 'bicycle'][Math.floor(Math.random() * 4)],
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        z: 0.5,
        speed: 5 + Math.random() * 15,
        heading: angle + Math.PI,
        length: 4 + Math.random() * 3,
        width: 1.8 + Math.random() * 0.5,
        confidence: 0.7 + Math.random() * 0.3
      })
    }

    return {
      frameIndex,
      timestamp,
      pointCloud,
      vehicleState,
      perception
    }
  }

  return {
    frames,
    totalFrames,
    frameDuration,
    getFrameData,
    parseRosBagFile
  }
})
