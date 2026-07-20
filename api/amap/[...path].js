/**
 * Vercel Serverless Function: 高德 REST API 代理（catch-all）
 * 接收 GET /api/amap/v3/geocode/geo?...，转发到 https://restapi.amap.com/v3/geocode/geo?...&key=...
 * key 从环境变量注入，前端代码不接触 key
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', '*')

  if (req.method === 'OPTIONS') return res.status(200).end()

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const key = process.env.AMAP_KEY
  if (!key) {
    return res.status(500).json({ error: 'AMAP_KEY not configured' })
  }

  // 从 URL 提取子路径：/api/amap/v3/geocode/geo → /v3/geocode/geo
  const url = new URL(req.url, 'http://localhost')
  const subPath = url.pathname.replace(/^\/api\/amap/, '') || '/'
  const params = new URLSearchParams(url.searchParams)
  params.set('key', key)
  const target = `https://restapi.amap.com${subPath}?${params.toString()}`

  try {
    const upstream = await fetch(target)
    const text = await upstream.text()
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text)
  } catch (e) {
    res.status(500).json({ error: 'Upstream error: ' + e.message })
  }
}

export const config = { runtime: 'nodejs' }
