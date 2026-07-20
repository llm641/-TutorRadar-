import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    env: {
      // 契约测试需要连到正在运行的 vite dev server（proxy 注入 key）
      VITE_API_BASE: 'http://localhost:5176'
    }
  }
})
