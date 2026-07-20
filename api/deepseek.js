/**
 * Vercel Serverless Function: DeepSeek API 代理
 * 接收 POST /api/deepseek，转发到 https://api.deepseek.com/chat/completions
 * key 从环境变量注入，前端代码不接触 key
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') return res.status(200).end()

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const key = process.env.DEEPSEEK_KEY
  if (!key) {
    return res.status(500).json({ error: 'DEEPSEEK_KEY not configured' })
  }

  try {
    const upstream = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify(req.body)
    })

    const text = await upstream.text()
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text)
  } catch (e) {
    res.status(500).json({ error: 'Upstream error: ' + e.message })
  }
}

export const config = { runtime: 'nodejs' }
