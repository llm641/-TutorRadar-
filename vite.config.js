import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const AMAP_KEY = env.AMAP_KEY || process.env.AMAP_KEY || ''
  const DEEPSEEK_KEY = env.DEEPSEEK_KEY || process.env.DEEPSEEK_KEY || ''

  // 启动诊断（只打印前8位）
  console.log('[TutorRadar] AMAP_KEY:', AMAP_KEY ? AMAP_KEY.slice(0, 8) + '...' : 'NOT FOUND')
  console.log('[TutorRadar] DEEPSEEK_KEY:', DEEPSEEK_KEY ? DEEPSEEK_KEY.slice(0, 8) + '...' : 'NOT FOUND')

  return {
    plugins: [vue()],
    server: {
      port: 5173,
      open: true,
      proxy: {
        // DeepSeek API — key 通过 headers 静态注入
        '/ds-api': {
          target: 'https://api.deepseek.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ds-api/, ''),
          headers: {
            Authorization: `Bearer ${DEEPSEEK_KEY}`
          }
        },
        // 高德 Web 服务 API — key 拼在 URL query 里
        '/amap-api': {
          target: 'https://restapi.amap.com',
          changeOrigin: true,
          rewrite: (path) => {
            const cleaned = path.replace(/^\/amap-api/, '')
            const sep = cleaned.includes('?') ? '&' : '?'
            return `${cleaned}${sep}key=${AMAP_KEY}`
          }
        }
      }
    }
  }
})
