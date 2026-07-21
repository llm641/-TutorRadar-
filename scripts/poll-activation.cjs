const fs = require('fs')
const https = require('https')
const dns = require('dns')
const { HttpsProxyAgent } = require('https-proxy-agent')

const proxy = new HttpsProxyAgent('http://127.0.0.1:7890')
const cfg = fs.readFileSync('C:/Users/29556/AppData/Roaming/xdg.config/.wrangler/config/default.toml', 'utf8')
const token = cfg.match(/oauth_token\s*=\s*"([^"]+)"/)[1]
const zoneId = '04edd3766c08edda780c547f7d73e597'
const domain = 'tutorradar.top'

function cfApi(path) {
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
      res.on('end', () => {
        const j = JSON.parse(data)
        resolve(j.result)
      })
    })
    req.on('error', reject)
    req.end()
  })
}

function dnsCheck() {
  return new Promise((resolve) => {
    dns.lookup(domain, (err, address) => resolve(!err && address))
  })
}

async function poll() {
  console.log(`[${new Date().toLocaleTimeString('zh-CN')}] 开始轮询 ${domain}...`)
  
  for (let i = 0; i < 40; i++) {
    try {
      const zone = await cfApi(`/zones/${zoneId}`)
      const hasIP = await dnsCheck()
      
      console.log(`[${new Date().toLocaleTimeString('zh-CN')}] Zone: ${zone.status} | DNS: ${hasIP ? '✅ ' + hasIP : '⏳'}`)
      
      if (zone.status === 'active' && hasIP) {
        console.log('\n🎉 Zone 已激活 + DNS 已解析！')
        console.log(`\n验证 https://${domain}...`)
        
        const pageReq = https.request(`https://${domain}`, { agent: proxy }, (res) => {
          let body = ''
          res.on('data', c => body += c)
          res.on('end', () => {
            const title = body.match(/<title>([^<]+)</)?.[1]
            console.log(`页面标题: ${title || 'N/A'}`)
            console.log(`\n✅ 部署完成！国内可访问: https://${domain}`)
            process.exit(0)
          })
        })
        pageReq.on('error', e => {
          console.log(`页面访问失败: ${e.message}`)
          console.log(`\n⚠️ Zone 已激活但页面可能还在部署，等 1-2 分钟再访问 https://${domain}`)
          process.exit(0)
        })
        pageReq.end()
        return
      }
    } catch (e) {
      console.log(`[${new Date().toLocaleTimeString('zh-CN')}] 查询失败: ${e.message}`)
    }
    
    await new Promise(r => setTimeout(r, 30000))
  }
  
  console.log('\n⚠️ 20 分钟未激活，请检查阿里云 NS 配置')
  process.exit(1)
}

poll()
