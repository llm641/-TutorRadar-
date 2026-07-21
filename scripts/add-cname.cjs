const fs = require('fs')
const https = require('https')
const { HttpsProxyAgent } = require('https-proxy-agent')

const proxy = new HttpsProxyAgent('http://127.0.0.1:7890')
const cfg = fs.readFileSync('C:/Users/29556/AppData/Roaming/xdg.config/.wrangler/config/default.toml', 'utf8')
const token = cfg.match(/oauth_token\s*=\s*"([^"]+)"/)[1]
const zoneId = '04edd3766c08edda780c547f7d73e597'
const domain = 'tutorradar.top'
const pagesDomain = 'tutor-radar.pages.dev'
const accountId = 'fe68bb32769efafa2660bcda2f86a441'

function cfGet(path) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.cloudflare.com',
      path: `/client/v4${path}`,
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      agent: proxy
    }, (res) => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve(JSON.parse(data)))
    })
    req.on('error', reject)
    req.end()
  })
}

function cfPost(path, body) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body)
    const req = https.request({
      hostname: 'api.cloudflare.com',
      path: `/client/v4${path}`,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      agent: proxy
    }, (res) => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve(JSON.parse(data)))
    })
    req.on('error', reject)
    req.write(postData)
    req.end()
  })
}

async function main() {
  // 1. 查现有 DNS 记录
  console.log('--- 1. 现有 DNS 记录 ---')
  const records = await cfGet(`/zones/${zoneId}/dns_records`)
  if (records.result && records.result.length > 0) {
    records.result.forEach(r => console.log(`  ${r.type} ${r.name} → ${r.content} (proxied: ${r.proxied})`))
  } else {
    console.log('  无 DNS 记录')
  }

  // 2. 查 Pages 自定义域名绑定状态
  console.log('\n--- 2. Pages 自定义域名 ---')
  const pages = await cfGet(`/accounts/${accountId}/pages/projects/tutor-radar/domains`)
  if (pages.result && pages.result.length > 0) {
    pages.result.forEach(d => console.log(`  ${d.name} - status: ${d.status}`))
  } else {
    console.log('  无绑定记录')
  }

  // 3. 检查是否已有指向 Pages 的 CNAME
  const existingCNAME = records.result?.find(r => r.type === 'CNAME' && r.name === domain)
  if (existingCNAME) {
    console.log(`\n  CNAME 已存在: ${existingCNAME.name} → ${existingCNAME.content}`)
  } else {
    console.log(`\n--- 3. 创建 CNAME: ${domain} → ${pagesDomain} ---`)
    const result = await cfPost(`/zones/${zoneId}/dns_records`, {
      type: 'CNAME',
      name: domain,
      content: pagesDomain,
      proxied: true,
      ttl: 1
    })
    if (result.success) {
      console.log(`  ✅ CNAME 创建成功`)
    } else {
      console.log(`  ❌ 创建失败: ${JSON.stringify(result.errors)}`)
    }
  }

  // 4. 确认最终 DNS 记录
  console.log('\n--- 4. 最终 DNS 记录 ---')
  const finalRecords = await cfGet(`/zones/${zoneId}/dns_records`)
  if (finalRecords.result) {
    finalRecords.result.forEach(r => console.log(`  ${r.type} ${r.name} → ${r.content} (proxied: ${r.proxied})`))
  }
}

main().catch(e => console.error('Error:', e.message))
