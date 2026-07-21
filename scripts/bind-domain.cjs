/**
 * Cloudflare API: 自动添加域名 zone + 绑 Pages 自定义域名
 * 走 Clash 代理，token 运行时读文件
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const { HttpsProxyAgent } = require('https-proxy-agent');

const PROXY_URL = 'http://127.0.0.1:7890';
const ACCOUNT_ID = 'fe68bb32769efafa2660bcda2f86a441';
const PROJECT_NAME = 'tutor-radar';
const DOMAIN = 'tutorradar.top';

const configPath = path.join(
  process.env.APPDATA || (require('os').homedir() + '/AppData/Roaming'),
  'xdg.config/.wrangler/config/default.toml'
);

let token = null;
try {
  const raw = fs.readFileSync(configPath, 'utf-8');
  const match = raw.match(/oauth_token\s*=\s*"?([^"\n\r]+)"?/);
  if (match) token = match[1].trim();
} catch (e) {
  console.log('CONFIG_READ_ERROR:', e.message);
  process.exit(1);
}

if (!token) { console.log('TOKEN_NOT_FOUND'); process.exit(1); }
console.log('TOKEN_LEN:', token.length);

const agent = new HttpsProxyAgent(PROXY_URL);

function cfRequest(apiPath, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const urlStr = 'https://api.cloudflare.com/client/v4' + apiPath;
    const options = {
      method, agent,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    };
    const req = https.request(urlStr, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data: { raw: data.slice(0, 500) } });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  // 1. 查现有 zones
  console.log('\n--- 1. 查询现有 zones ---');
  const allZones = await cfRequest('/zones?per_page=50');
  if (!allZones.data.success) {
    console.log('API Error:', JSON.stringify(allZones.data.errors));
    return;
  }
  const zones = allZones.data.result || [];
  console.log('Total zones:', zones.length);
  let targetZone = zones.find(z => z.name === DOMAIN);

  // 2. 如果没找到，尝试用 API 创建 zone
  if (!targetZone) {
    console.log(`\n域名 ${DOMAIN} 不在 Cloudflare 中，尝试 API 自动添加...`);
    const createRes = await cfRequest('/zones', 'POST', {
      name: DOMAIN,
      account: { id: ACCOUNT_ID },
      type: 'full',
      plan: { id: '0feeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }  // Free plan
    });

    if (createRes.data.success) {
      targetZone = createRes.data.result;
      console.log('\n✅ Zone 创建成功！');
      console.log('  Zone ID:', targetZone.id);
      console.log('  Status:', targetZone.status);
      console.log('  Name Servers:', (targetZone.name_servers || []).join(', '));
    } else {
      console.log('\n❌ API 自动添加失败');
      console.log('  Errors:', JSON.stringify(createRes.data.errors));
      console.log('\n=== 需要手动操作（浏览器）===');
      console.log('1. 打开 https://dash.cloudflare.com');
      console.log('2. 点 + Add a site，输入 tutorradar.top');
      console.log('3. 选 Free 计划 → Continue');
      console.log('4. 复制 Cloudflare 给你的两个 Nameserver');
      console.log('5. 去阿里云域名控制台 → 管理 → DNS 修改 → 改成 Cloudflare 的两个 NS');
      console.log('6. 等 5-30 分钟生效后告诉我，我继续绑 Pages');
      return;
    }
  } else {
    console.log(`\n✅ 找到 Zone: ${targetZone.name}`);
    console.log('  Zone ID:', targetZone.id);
    console.log('  Status:', targetZone.status);
    if (targetZone.name_servers) {
      console.log('  Name Servers:', targetZone.name_servers.join(', '));
    }
  }

  // 3. 绑 Pages 自定义域名
  console.log('\n--- 2. 绑定 Pages 自定义域名 ---');
  const addRes = await cfRequest(
    `/accounts/${ACCOUNT_ID}/pages/projects/${PROJECT_NAME}/domains`,
    'POST',
    { name: DOMAIN }
  );
  console.log('Status:', addRes.status, 'Success:', addRes.data.success);
  if (addRes.data.success) {
    console.log('✅ 域名绑定成功！');
    console.log('  Domain:', addRes.data.result.name);
    console.log('  Status:', addRes.data.result.status);
  } else {
    console.log('  Errors:', JSON.stringify(addRes.data.errors));
  }

  // 4. 确认
  console.log('\n--- 3. 确认绑定结果 ---');
  const checkRes = await cfRequest(`/accounts/${ACCOUNT_ID}/pages/projects/${PROJECT_NAME}`);
  if (checkRes.data.success) {
    console.log('最终域名列表:', JSON.stringify(checkRes.data.result.domains));
  }

  // 5. 如果 zone 不是 active，提示改 NS
  if (targetZone.status !== 'active') {
    console.log('\n=== 下一步（你操作）===');
    console.log('Zone 状态还不是 active，需要去阿里云改 NS：');
    console.log('1. 打开 https://dc.console.aliyun.com/next/index#/domain/list');
    console.log('2. 找到 tutorradar.top → 管理 → DNS 修改 → 修改 DNS 服务器');
    console.log('3. 把原来的 NS 删掉，填入 Cloudflare 给的两个 NS');
    console.log('4. 等 5-30 分钟，Cloudflare 邮箱通知激活');
    console.log('5. 激活后告诉我，我验证域名是否生效');
  } else {
    console.log('\n✅ Zone 已 active！访问 https://' + DOMAIN + ' 验证');
  }
}

main().catch(e => console.log('MAIN_ERROR:', e.message, e.stack));
