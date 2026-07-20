/**
 * Cloudflare Pages Function: 高德 REST API 代理（catch-all）
 * 路由：/amap-api/v3/geocode/geo?... → https://restapi.amap.com/v3/geocode/geo?...&key=...
 * 环境变量：AMAP_KEY（在 Cloudflare Dashboard 配置）
 *
 * Cloudflare Pages Functions 的 catch-all 命名 [[path]].js 会自动匹配所有子路径
 */
export async function onRequest(context) {
  const { request, env, params } = context

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders() })
  }

  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    })
  }

  if (!env.AMAP_KEY) {
    return new Response(JSON.stringify({ error: 'AMAP_KEY not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    })
  }

  // Catch-all 路径参数: /amap-api/v3/geocode/geo → path = ['v3','geocode','geo']
  const pathParts = Array.isArray(params.path) ? params.path : (params.path ? [params.path] : [])
  const subPath = '/' + pathParts.join('/')

  // 复制 URL query params，注入 key
  const incomingUrl = new URL(request.url)
  const outgoingParams = new URLSearchParams(incomingUrl.searchParams)
  outgoingParams.set('key', env.AMAP_KEY)

  const target = `https://restapi.amap.com${subPath}?${outgoingParams.toString()}`

  try {
    const upstream = await fetch(target, {
      headers: { 'User-Agent': 'TutorRadar/1.0' }
    })
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: 'Upstream error: ' + e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    })
  }
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': '*'
  }
}
