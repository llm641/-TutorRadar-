const fs = require('fs')
const https = require('https')
const { HttpsProxyAgent } = require('https-proxy-agent')

const proxy = new HttpsProxyAgent('http://127.0.0.1:7890')
const cfg = fs.readFileSync('C:/Users/29556/AppData/Roaming/xdg.config/.wrangler/config/default.toml', 'utf8')
const token = cfg.match(/oauth_token\s*=\s*"([^"]+)"/)[1]
const accountId = 'fe68bb32769efafa2660bcda2f86a441'
const zoneId = '04edd3766c08edda780c547f7d73e597'
const domain = 'tutorradar.top'

function cfReq(path, method, body) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: 'api.cloudflare.com',
      path: `/client/v4${path}`,
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      agent: proxy
    }
    const req = https.request(opts, (res) => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(data) }))
    })
    req.on('error', reject)
    if (body) req.write(JSON.stringify(body))
    req.end()
  })
}

async function main() {
  // 1. 删除现有域名绑定
  console.log('--- 1. 删除 Pages 域名绑定 ---')
  const del = await cfReq(`/accounts/${accountId}/pages/projects/tutor-radar/domains/${domain}`, 'DELETE')
  console.log(`  status: ${del.status} success: ${del.json.success}`)
  if (!del.json.success) {
    console.log(`  errors: ${JSON.stringify(del.json.errors)}`)
  }

  await new Promise(r => setTimeout(r, 3000))

  // 2. 重新绑定域名（zone 已 active，这次应该自动创建 DNS）
  console.log('\n--- 2. 重新绑定 Pages 域名 ---')
  const add = await cfReq(`/accounts/${accountId}/pages/projects/tutor-radar/domains`, 'POST', { name: domain })
  console.log(`  status: ${add.status} success: ${add.json.success}`)
  if (add.json.success) {
    console.log(`  ✅ 域名重新绑定成功！`)
    if (add.json.result) console.log(`  status: ${add.json.result.status}`)
  } else {
    console.log(`  ❌ 失败: ${JSON.stringify(add.json.errors)}`)
  }

  await new Promise(r => setTimeout(r, 5000))

  // 3. 检查 DNS 记录是否自动创建
  console.log('\n--- 3. 检查 DNS 记录 ---')
  const dns = await cfReq(`/zones/${zoneId}/dns_records`, 'GET')
  if (dns.json.result && dns.json.result.length > 0) {
    dns.json.result.forEach(r => console.log(`  ${r.type} ${r.name} → ${r.content} (proxied: ${r.proxied})`))
  } else {
    console.log('  仍无 DNS 记录')
  }

  // 4. 检查 Pages 域名状态
  console.log('\n--- 4. Pages 域名状态 ---')
  const domains = await cfReq(`/accounts/${accountId}/pages/projects/tutor-radar/domains`, 'GET')
  if (domains.json.result && domains.json.result.length > 0) {
    domains.json.result.forEach(d => console.log(`  ${d.name} - status: ${d.status}`))
  }

  // 5. 尝试激活/验证域名
  console.log('\n--- 5. 尝试激活域名 ---')
  const activate = await cfReq(`/accounts/${accountId}/pages/projects/tutor-radar/domains/${domain}/activation`, 'POST', {})
  console.log(`  status: ${activate.status} success: ${activate.json.success}`)
  if (!activate.json.success && activate.json.errors) {
    console.log(`  errors: ${JSON.stringify(activate.json.errors)}`)
  }
}

main().catch(e => console.error('Error:', e.message))
