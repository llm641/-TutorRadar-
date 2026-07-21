const fs = require('fs')
const https = require('https')
const { HttpsProxyAgent } = require('https-proxy-agent')

const proxy = new HttpsProxyAgent('http://127.0.0.1:7890')
const cfg = fs.readFileSync('C:/Users/29556/AppData/Roaming/xdg.config/.wrangler/config/default.toml', 'utf8')
const token = cfg.match(/oauth_token\s*=\s*"([^"]+)"/)[1]
const accountId = 'fe68bb32769efafa2660bcda2f86a441'
const zoneId = '04edd3766c08edda780c547f7d73e597'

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

async function main() {
  console.log('--- 1. Pages 自定义域名详情 ---')
  const domains = await cfGet(`/accounts/${accountId}/pages/projects/tutor-radar/domains`)
  if (domains.result && domains.result.length > 0) {
    domains.result.forEach(d => {
      console.log(`\n域名: ${d.name}`)
      console.log(`  status: ${d.status}`)
      console.log(`  verification: ${JSON.stringify(d.verification || 'N/A')}`)
    })
  } else {
    console.log('  无绑定记录')
  }

  console.log('\n--- 2. Zone DNS 记录 ---')
  const records = await cfGet(`/zones/${zoneId}/dns_records`)
  if (records.result && records.result.length > 0) {
    records.result.forEach(r => console.log(`  ${r.type} ${r.name} → ${r.content} (proxied: ${r.proxied})`))
  } else {
    console.log('  无 DNS 记录')
  }
}

main().catch(e => console.error('Error:', e.message))
