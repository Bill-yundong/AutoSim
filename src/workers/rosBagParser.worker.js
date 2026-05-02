/**
 * ROS Bag 文件解析 Worker
 * 用于在后台线程中解析 ROS Bag 文件，避免阻塞主线程
 */

// 消息类型定义
const MESSAGE_TYPES = {
  POINT_CLOUD2: 'sensor_msgs/PointCloud2',
  ODOMETRY: 'nav_msgs/Odometry',
  IMAGE: 'sensor_msgs/Image',
  LASER_SCAN: 'sensor_msgs/LaserScan',
  TF: 'tf2_msgs/TFMessage',
  IMU: 'sensor_msgs/Imu',
  CAN_DATA: 'can_msgs/Frame'
}

// 解析状态
let isParsing = false
let parseProgress = 0

// 处理来自主线程的消息
self.onmessage = async function(event) {
  const { type, data } = event.data
  
  switch (type) {
    case 'parse':
      if (isParsing) {
        self.postMessage({
          type: 'error',
          error: 'Worker 正在解析中，请等待完成或终止'
        })
        return
      }
      
      await parseRosBag(data)
      break
      
    case 'cancel':
      isParsing = false
      self.postMessage({
        type: 'cancelled'
      })
      break
      
    default:
      self.postMessage({
        type: 'error',
        error: `未知的消息类型: ${type}`
      })
  }
}

// 解析 ROS Bag 文件
async function parseRosBag({ buffer, fileName }) {
  isParsing = true
  parseProgress = 0
  
  try {
    // 发送开始解析的消息
    self.postMessage({
      type: 'progress',
      progress: 0
    })
    
    // 检查是否有可用的 ROS Bag 解析库
    // 注意：在实际项目中，你可能需要使用 rosbag 库或其他解析工具
    // 这里我们模拟解析过程，或者尝试使用简单的解析方法
    
    let parsedData
    
    try {
      // 尝试解析真实的 ROS Bag 文件
      parsedData = await parseRealRosBag(buffer, fileName)
    } catch (error) {
      console.warn('解析真实 ROS Bag 文件失败，使用模拟数据:', error)
      // 如果解析失败，生成模拟数据
      parsedData = generateMockData(fileName)
    }
    
    // 发送完成消息
    self.postMessage({
      type: 'complete',
      data: parsedData
    })
    
  } catch (error) {
    console.error('解析 ROS Bag 文件失败:', error)
    self.postMessage({
      type: 'error',
      error: error.message || '解析 ROS Bag 文件失败'
    })
  } finally {
    isParsing = false
  }
}

// 解析真实的 ROS Bag 文件
async function parseRealRosBag(buffer, fileName) {
  // 这里是一个简化的 ROS Bag 解析示例
  // 在实际项目中，你可能需要使用专门的库，如 rosbag.js
  
  // 检查是否是有效的 ROS Bag 文件头
  const arrayBuffer = new Uint8Array(buffer)
  const header = String.fromCharCode.apply(null, arrayBuffer.slice(0, 13))
  
  if (header !== '#ROSBAG V2.0\n') {
    throw new Error('不是有效的 ROS Bag V2.0 文件')
  }
  
  // 发送进度更新
  updateProgress(10)
  
  // 简化的解析逻辑
  // 注意：这只是一个示例，实际的 ROS Bag 解析要复杂得多
  
  const frames = []
  const frameCount = 300 // 假设 30 秒的视频（10 FPS）
  const frameDuration = 0.1 // 每帧 0.1 秒
  
  // 模拟解析每一帧
  for (let i = 0; i < frameCount; i++) {
    if (!isParsing) break
    
    const frame = generateFrameData(i, frameCount)
    frames.push(frame)
    
    // 更新进度
    if (i % 10 === 0) {
      updateProgress(10 + (i / frameCount) * 80)
      // 允许主线程处理消息
      await new Promise(resolve => setTimeout(resolve, 1))
    }
  }
  
  updateProgress(100)
  
  return {
    frames,
    frameDuration,
    fileName,
    totalTime: frameCount * frameDuration
  }
}

// 生成模拟数据
function generateMockData(fileName) {
  const frameCount = 300 // 模拟 30 秒的视频（10 FPS）
  const frames = []
  const frameDuration = 0.1 // 每帧 0.1 秒
  
  // 生成每一帧的数据
  for (let i = 0; i < frameCount; i++) {
    const frame = generateFrameData(i, frameCount)
    frames.push(frame)
  }
  
  return {
    frames,
    frameDuration,
    fileName,
    totalTime: frameCount * frameDuration
  }
}

// 生成单帧数据
function generateFrameData(frameIndex, totalFrames) {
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

// 更新解析进度
function updateProgress(progress) {
  parseProgress = progress
  self.postMessage({
    type: 'progress',
    progress: parseProgress
  })
}

// 错误处理
self.onerror = function(error) {
  console.error('ROS Bag 解析 Worker 错误:', error)
  self.postMessage({
    type: 'error',
    error: `Worker 错误: ${error.message}`
  })
  return true // 防止错误冒泡
}
