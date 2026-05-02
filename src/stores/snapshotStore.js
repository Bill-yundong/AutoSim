import { defineStore } from 'pinia'
import { ref } from 'vue'
import { openDB } from 'idb'

// IndexedDB 配置
const DB_NAME = 'autosim_db'
const DB_VERSION = 1
const STORE_NAME = 'snapshots'

// 初始化 IndexedDB
const initDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id'
        })
        // 创建索引
        store.createIndex('timestamp', 'timestamp', { unique: false })
        store.createIndex('fileName', 'fileName', { unique: false })
      }
    }
  })
}

export const useSnapshotStore = defineStore('snapshot', () => {
  // 状态
  const snapshots = ref([])
  const dbInstance = ref(null)

  // 初始化数据库
  const initDatabase = async () => {
    try {
      dbInstance.value = await initDB()
      await loadSnapshots()
      return true
    } catch (error) {
      console.error('初始化 IndexedDB 失败:', error)
      // 降级到 localStorage
      return false
    }
  }

  // 从数据库加载切片
  const loadSnapshots = async () => {
    try {
      if (dbInstance.value) {
        // 使用 IndexedDB
        const allSnapshots = await dbInstance.value.getAll(STORE_NAME)
        // 按时间戳倒序排列
        snapshots.value = allSnapshots.sort((a, b) => 
          new Date(b.timestamp) - new Date(a.timestamp)
        )
      } else {
        // 降级到 localStorage
        const stored = localStorage.getItem('autosim_snapshots')
        snapshots.value = stored ? JSON.parse(stored) : []
      }
    } catch (error) {
      console.error('加载切片失败:', error)
      // 降级到 localStorage
      const stored = localStorage.getItem('autosim_snapshots')
      snapshots.value = stored ? JSON.parse(stored) : []
    }
  }

  // 获取所有切片
  const getSnapshots = () => {
    return snapshots.value
  }

  // 保存切片
  const saveSnapshot = async (snapshot) => {
    try {
      if (dbInstance.value) {
        // 使用 IndexedDB
        await dbInstance.value.put(STORE_NAME, snapshot)
      } else {
        // 降级到 localStorage
        snapshots.value.unshift(snapshot)
        localStorage.setItem('autosim_snapshots', JSON.stringify(snapshots.value))
      }
      
      // 重新加载以确保数据同步
      await loadSnapshots()
      return true
    } catch (error) {
      console.error('保存切片失败:', error)
      // 降级到 localStorage
      try {
        snapshots.value.unshift(snapshot)
        localStorage.setItem('autosim_snapshots', JSON.stringify(snapshots.value))
        return true
      } catch (localStorageError) {
        console.error('保存到 localStorage 也失败:', localStorageError)
        return false
      }
    }
  }

  // 删除切片
  const deleteSnapshot = async (id) => {
    try {
      if (dbInstance.value) {
        // 使用 IndexedDB
        await dbInstance.value.delete(STORE_NAME, id)
      } else {
        // 降级到 localStorage
        snapshots.value = snapshots.value.filter(s => s.id !== id)
        localStorage.setItem('autosim_snapshots', JSON.stringify(snapshots.value))
      }
      
      // 重新加载以确保数据同步
      await loadSnapshots()
      return true
    } catch (error) {
      console.error('删除切片失败:', error)
      // 降级到 localStorage
      try {
        snapshots.value = snapshots.value.filter(s => s.id !== id)
        localStorage.setItem('autosim_snapshots', JSON.stringify(snapshots.value))
        return true
      } catch (localStorageError) {
        console.error('从 localStorage 删除也失败:', localStorageError)
        return false
      }
    }
  }

  // 清空所有切片
  const clearAllSnapshots = async () => {
    try {
      if (dbInstance.value) {
        // 使用 IndexedDB
        await dbInstance.value.clear(STORE_NAME)
      } else {
        // 降级到 localStorage
        snapshots.value = []
        localStorage.removeItem('autosim_snapshots')
      }
      
      // 重新加载以确保数据同步
      await loadSnapshots()
      return true
    } catch (error) {
      console.error('清空切片失败:', error)
      // 降级到 localStorage
      try {
        snapshots.value = []
        localStorage.removeItem('autosim_snapshots')
        return true
      } catch (localStorageError) {
        console.error('清空 localStorage 也失败:', localStorageError)
        return false
      }
    }
  }

  // 根据 ID 获取切片
  const getSnapshotById = (id) => {
    return snapshots.value.find(s => s.id === id)
  }

  // 根据文件名获取切片
  const getSnapshotsByFileName = (fileName) => {
    return snapshots.value.filter(s => s.fileName === fileName)
  }

  // 初始化
  initDatabase()

  return {
    snapshots,
    getSnapshots,
    saveSnapshot,
    deleteSnapshot,
    clearAllSnapshots,
    getSnapshotById,
    getSnapshotsByFileName,
    loadSnapshots
  }
})
