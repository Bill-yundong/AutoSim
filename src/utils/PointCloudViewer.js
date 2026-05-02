import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

class PointCloudViewer {
  constructor(canvas, width, height) {
    this.canvas = canvas
    this.width = width
    this.height = height
    
    // 场景对象
    this.scene = null
    this.camera = null
    this.renderer = null
    this.controls = null
    
    // 点云相关
    this.pointCloud = null
    this.pointCloudMaterial = null
    this.pointCloudGeometry = null
    
    // 车辆边界
    this.vehicleBoundary = null
    this.vehicleMesh = null
    
    // 感知目标
    this.perceptionObjects = []
    
    // 显示状态
    this.showPointCloud = true
    this.showVehicleBoundary = true
    this.showPerceptionObjects = true
    this.autoRotate = false
    
    // 动画
    this.animationId = null
    
    // 初始化
    this.init()
  }

  init() {
    // 创建场景
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0a0a1a)
    
    // 创建相机
    this.camera = new THREE.PerspectiveCamera(
      60,
      this.width / this.height,
      0.1,
      1000
    )
    this.camera.position.set(30, 30, 30)
    this.camera.lookAt(0, 0, 0)
    
    // 创建渲染器
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true
    })
    this.renderer.setSize(this.width, this.height)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    
    // 创建控制器
    this.controls = new OrbitControls(this.camera, this.canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.05
    this.controls.screenSpacePanning = false
    this.controls.minDistance = 5
    this.controls.maxDistance = 200
    this.controls.autoRotate = false
    this.controls.autoRotateSpeed = 0.5
    
    // 添加光源
    this.addLights()
    
    // 添加参考网格
    this.addReferenceGrid()
    
    // 开始动画循环
    this.animate()
  }

  addLights() {
    // 环境光
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5)
    this.scene.add(ambientLight)
    
    // 主方向光
    const mainLight = new THREE.DirectionalLight(0xffffff, 0.8)
    mainLight.position.set(50, 50, 50)
    mainLight.castShadow = true
    this.scene.add(mainLight)
    
    // 辅助方向光
    const fillLight = new THREE.DirectionalLight(0x8888ff, 0.4)
    fillLight.position.set(-50, 20, -50)
    this.scene.add(fillLight)
  }

  addReferenceGrid() {
    // 地面网格
    const gridHelper = new THREE.GridHelper(200, 100, 0x333366, 0x222244)
    gridHelper.position.y = -1
    this.scene.add(gridHelper)
    
    // 坐标轴指示器
    const axesHelper = new THREE.AxesHelper(10)
    this.scene.add(axesHelper)
  }

  updatePointCloud(pointCloudData) {
    if (!pointCloudData || pointCloudData.length === 0) return
    
    // 清理旧的点云
    if (this.pointCloud) {
      this.scene.remove(this.pointCloud)
      if (this.pointCloudGeometry) {
        this.pointCloudGeometry.dispose()
      }
      if (this.pointCloudMaterial) {
        this.pointCloudMaterial.dispose()
      }
    }
    
    // 创建新的点云几何体
    this.pointCloudGeometry = new THREE.BufferGeometry()
    
    const positions = new Float32Array(pointCloudData.length * 3)
    const colors = new Float32Array(pointCloudData.length * 3)
    
    for (let i = 0; i < pointCloudData.length; i++) {
      const point = pointCloudData[i]
      
      // 位置
      positions[i * 3] = point.x
      positions[i * 3 + 1] = point.z || point.y // 注意：ROS 中通常 y 是高度，z 是深度
      positions[i * 3 + 2] = point.y
      
      // 颜色
      colors[i * 3] = point.r || 0.7
      colors[i * 3 + 1] = point.g || 0.7
      colors[i * 3 + 2] = point.b || 0.8
    }
    
    this.pointCloudGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3)
    )
    this.pointCloudGeometry.setAttribute(
      'color',
      new THREE.BufferAttribute(colors, 3)
    )
    
    // 创建点云材质
    this.pointCloudMaterial = new THREE.PointsMaterial({
      size: 0.3,
      vertexColors: true,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9
    })
    
    // 创建点云对象
    this.pointCloud = new THREE.Points(
      this.pointCloudGeometry,
      this.pointCloudMaterial
    )
    this.pointCloud.visible = this.showPointCloud
    
    this.scene.add(this.pointCloud)
  }

  updateVehicleBoundary(vehicleState) {
    if (!vehicleState) return
    
    // 清理旧的车辆模型
    if (this.vehicleMesh) {
      this.scene.remove(this.vehicleMesh)
      if (this.vehicleMesh.geometry) {
        this.vehicleMesh.geometry.dispose()
      }
      if (this.vehicleMesh.material) {
        this.vehicleMesh.material.dispose()
      }
    }
    
    // 创建车辆主体（长方体）
    const vehicleGeometry = new THREE.BoxGeometry(4.5, 1.5, 2.0)
    const vehicleMaterial = new THREE.MeshPhongMaterial({
      color: 0x4a6fa5,
      transparent: true,
      opacity: 0.8,
      shininess: 100
    })
    
    this.vehicleMesh = new THREE.Mesh(vehicleGeometry, vehicleMaterial)
    
    // 设置车辆位置和旋转
    this.vehicleMesh.position.set(
      vehicleState.x || 0,
      0.75, // 半高
      vehicleState.y || 0 // 注意坐标系转换
    )
    
    // 设置朝向
    if (vehicleState.heading !== undefined) {
      this.vehicleMesh.rotation.y = vehicleState.heading
    }
    
    // 添加车辆边界框（线框）
    const wireframeGeometry = new THREE.BoxGeometry(4.5, 1.5, 2.0)
    const wireframeMaterial = new THREE.MeshBasicMaterial({
      color: 0x6a8fc5,
      wireframe: true,
      transparent: true,
      opacity: 0.9
    })
    const wireframe = new THREE.Mesh(wireframeGeometry, wireframeMaterial)
    this.vehicleMesh.add(wireframe)
    
    // 添加方向指示器
    const directionGeometry = new THREE.ConeGeometry(0.3, 1, 8)
    const directionMaterial = new THREE.MeshPhongMaterial({
      color: 0xff6b6b,
      transparent: true,
      opacity: 0.9
    })
    const direction = new THREE.Mesh(directionGeometry, directionMaterial)
    direction.position.z = -1.2
    direction.rotation.x = Math.PI / 2
    this.vehicleMesh.add(direction)
    
    this.vehicleMesh.visible = this.showVehicleBoundary
    this.scene.add(this.vehicleMesh)
    
    // 保存车辆状态引用
    this.vehicleBoundary = vehicleState
  }

  updatePerceptionObjects(perceptionData) {
    if (!perceptionData || perceptionData.length === 0) return
    
    // 清理旧的感知目标
    this.perceptionObjects.forEach(obj => {
      this.scene.remove(obj)
      if (obj.geometry) {
        obj.geometry.dispose()
      }
      if (obj.material) {
        obj.material.dispose()
      }
    })
    this.perceptionObjects = []
    
    // 为不同类型的目标设置不同的颜色
    const typeColors = {
      car: 0x4ecdc4,
      truck: 0xffe66d,
      pedestrian: 0xff6b6b,
      bicycle: 0x95e1d3,
      default: 0xf8b500
    }
    
    // 创建新的感知目标
    perceptionData.forEach((obj, index) => {
      // 确定颜色
      const color = typeColors[obj.type] || typeColors.default
      
      // 根据目标类型创建不同的几何体
      let geometry
      
      if (obj.type === 'pedestrian') {
        // 行人：胶囊体
        geometry = new THREE.CapsuleGeometry(0.3, 1.2, 4, 8)
      } else if (obj.type === 'bicycle') {
        // 自行车：细长盒子
        geometry = new THREE.BoxGeometry(1.8, 1.0, 0.5)
      } else {
        // 车辆：盒子
        const length = obj.length || 4.0
        const width = obj.width || 1.8
        const height = obj.type === 'truck' ? 2.5 : 1.5
        geometry = new THREE.BoxGeometry(length, height, width)
      }
      
      // 创建材质
      const material = new THREE.MeshPhongMaterial({
        color: color,
        transparent: true,
        opacity: 0.7,
        shininess: 80
      })
      
      // 创建网格
      const mesh = new THREE.Mesh(geometry, material)
      
      // 设置位置
      mesh.position.set(
        obj.x || 0,
        obj.type === 'pedestrian' ? 0.9 : (obj.type === 'truck' ? 1.25 : 0.75),
        obj.y || 0 // 注意坐标系转换
      )
      
      // 设置朝向
      if (obj.heading !== undefined) {
        mesh.rotation.y = obj.heading
      }
      
      // 添加线框边界
      const wireframeGeometry = geometry.clone()
      const wireframeMaterial = new THREE.MeshBasicMaterial({
        color: color,
        wireframe: true,
        transparent: true,
        opacity: 0.9
      })
      const wireframe = new THREE.Mesh(wireframeGeometry, wireframeMaterial)
      mesh.add(wireframe)
      
      // 添加置信度标签（通过颜色透明度表示）
      if (obj.confidence !== undefined) {
        material.opacity = 0.3 + obj.confidence * 0.7
        wireframeMaterial.opacity = 0.5 + obj.confidence * 0.5
      }
      
      mesh.visible = this.showPerceptionObjects
      this.scene.add(mesh)
      this.perceptionObjects.push(mesh)
    })
  }

  setPointCloudVisible(visible) {
    this.showPointCloud = visible
    if (this.pointCloud) {
      this.pointCloud.visible = visible
    }
  }

  setVehicleBoundaryVisible(visible) {
    this.showVehicleBoundary = visible
    if (this.vehicleMesh) {
      this.vehicleMesh.visible = visible
    }
  }

  setPerceptionObjectsVisible(visible) {
    this.showPerceptionObjects = visible
    this.perceptionObjects.forEach(obj => {
      obj.visible = visible
    })
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled
    this.controls.autoRotate = enabled
  }

  resetCamera() {
    this.camera.position.set(30, 30, 30)
    this.camera.lookAt(0, 0, 0)
    this.controls.reset()
  }

  resize(width, height) {
    this.width = width
    this.height = height
    
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    
    this.renderer.setSize(width, height)
  }

  render() {
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate())
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    // 停止动画
    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
    }
    
    // 清理点云
    if (this.pointCloud) {
      this.scene.remove(this.pointCloud)
      if (this.pointCloudGeometry) {
        this.pointCloudGeometry.dispose()
      }
      if (this.pointCloudMaterial) {
        this.pointCloudMaterial.dispose()
      }
    }
    
    // 清理车辆模型
    if (this.vehicleMesh) {
      this.scene.remove(this.vehicleMesh)
      if (this.vehicleMesh.geometry) {
        this.vehicleMesh.geometry.dispose()
      }
      if (this.vehicleMesh.material) {
        this.vehicleMesh.material.dispose()
      }
    }
    
    // 清理感知目标
    this.perceptionObjects.forEach(obj => {
      this.scene.remove(obj)
      if (obj.geometry) {
        obj.geometry.dispose()
      }
      if (obj.material) {
        obj.material.dispose()
      }
    })
    
    // 清理控制器
    if (this.controls) {
      this.controls.dispose()
    }
    
    // 清理渲染器
    if (this.renderer) {
      this.renderer.dispose()
    }
  }
}

export default PointCloudViewer
