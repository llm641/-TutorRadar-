/**
 * Vercel Serverless Function: 高德 REST API 代理（扁平化）
 * 接收 GET /api/amap?_amap_path=v3/geocode/geo&address=...&city=...
 * 由 vercel.json rewrite 把 /amap-api/:path* → /api/amap?_amap_path=:path*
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

  // Path injected by Vercel rewrite: /amap-api/v3/geocode/geo → _amap_path=v3/geocode/geo
  const query = req.query || {}
  let amapPath = query._amap_path ? '/' + query._amap_path : ''

  // Fallback: try to extract from req.url if rewrite didn't inject _amap_path
  if (!amapPath) {
    const parsedUrl = new URL(req.url, 'http://localhost')
    amapPath = parsedUrl.pathname.replace(/^\/(amap-api|api\/amap)/, '') || '/'
  }

  // Build params: exclude internal _amap_path, add key
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (k === '_amap_path') continue
    if (Array.isArray(v)) {
      v.forEach(vv => params.append(k, vv))
    } else {
      params.set(k, v)
    }
  }
  params.set('key', key)

  const target = `https://restapi.amap.com${amapPath}?${params.toString()}`

  try {
    const upstream = await fetch(target)
    const text = await upstream.text()
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text)
  } catch (e) {
    res.status(500).json({ error: 'Upstream error: ' + e.message })
  }
}

export const config = { runtime: 'nodejs' }
