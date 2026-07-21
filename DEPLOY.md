# 📘 Cloudflare Pages 部署指南（国内稳定版）

## 方案优势

| 平台 | 国内访问 | 备案 | 成本 |
|---|---|---|---|
| Cloudflare Pages (`*.pages.dev`) | ❌ 被墙 | 不需要 | 免费 |
| Cloudflare Pages + **自定义域名** | ✅ 可用 | **不需要** | 域名 ~9 元/年 |
| 腾讯云/阿里云（国内云） | ✅ 最稳 | 需要 ICP 备案 | 50-100 元/年 |

**Cloudflare Pages + 自定义域名**：免备案、免实名、边缘函数免费额度够、国内访问稳定，是学生项目最佳平衡点。

---

## 4 步部署（~30 分钟）

### Step 1：买域名（5 分钟，~9 元）

推荐：[阿里云万网](https://wanwang.aliyun.com)

- 搜 `.top` 域名（比如 `tutorradar.top`），首年 ~9 元
- 支付宝直接付款，淘宝/支付宝账号已实名的秒过
- 不需要 ICP 备案（服务器在 Cloudflare 海外）

### Step 2：注册 Cloudflare + 托管域名（15 分钟）

1. 注册 [Cloudflare](https://dash.cloudflare.com/sign-up)（邮箱即可，不用实名）
2. 登录后点 **Add a site** → 输入你买的域名
3. 选 **Free 计划**（够用了）
4. Cloudflare 会给你两个 NS 服务器，例如：
   ```
   dorthy.ns.cloudflare.com
   grant.ns.cloudflare.com
   ```
5. 回到阿里云域名控制台 → 管理 → DNS 修改 → 把 Nameservers 改成 Cloudflare 给的两个
6. 等 5-30 分钟，Cloudflare 邮箱通知 "域名已激活"

### Step 3：CLI 部署项目（10 分钟）

#### 3.1 安装 wrangler + 登录

```bash
npm install -g wrangler
wrangler login    # 浏览器弹窗点 Allow 即可
```

> 国内网络需挂代理：`set HTTP_PROXY=http://127.0.0.1:7890`

#### 3.2 创建 Pages 项目 + 部署

```bash
wrangler pages project create tutor-radar --production-branch=main
npm run build
wrangler pages deploy dist --project-name=tutor-radar --branch=main
```

#### 3.3 配置密钥（环境变量）

```bash
wrangler pages secret put AMAP_KEY --project-name=tutor-radar       # 粘贴高德 key 回车
wrangler pages secret put DEEPSEEK_KEY --project-name=tutor-radar   # 粘贴 DeepSeek key 回车
```

#### 3.4 重新部署（确保密钥生效）

```bash
wrangler pages deploy dist --project-name=tutor-radar --branch=main
```

> 也可用 Cloudflare Dashboard → Workers & Pages → Connect to Git 方式部署，但 CLI 更快。

### Step 4：绑定自定义域名（国内可访问）

1. Cloudflare Dashboard → 选你的域名 → 左侧 **DNS** → **Records**
2. 点 **Add record**：
   - Type: `CNAME`
   - Name: `@`（根域）
   - Target: `tutor-radar.pages.dev`
   - Proxy status: ✅ 橙色云朵开启（Proxied）
3. 保存，等 1-5 分钟 SSL 证书自动生效
4. 访问 `https://你的域名` 国内稳定可用

---

## 后续维护

- 改代码 → `git push origin main` → Cloudflare 自动重建部署（需绑了 Git）
- 或用 CLI：`npm run build && wrangler pages deploy dist --project-name=tutor-radar`
- 改密钥 → `wrangler pages secret put KEY_NAME --project-name=tutor-radar`
- 查看访问 → Cloudflare Dashboard → Analytics

## 费用总结

| 项 | 每年 |
|---|---|
| Cloudflare Pages（免费计划） | 0 |
| 边缘函数额度（10 万次/天） | 0 |
| 域名 `.top`（阿里云） | ~9 元 |
| SSL 证书（自动） | 0 |
| **合计** | **~9 元/年** |
