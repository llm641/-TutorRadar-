# 📘 Cloudflare Pages 部署指南（国内稳定版）

## 为什么用 Cloudflare Pages

| 平台 | 国内访问 | 备案 | 成本 |
|---|---|---|---|
| Vercel (`*.vercel.app`) | ❌ 被墙 | 不需要 | 免费 |
| Cloudflare Pages (`*.pages.dev`) | ❌ 被墙 | 不需要 | 免费 |
| Cloudflare Pages + **自定义域名** | ✅ 可用 | **不需要** | 域名 ~20 元/年 |
| 腾讯云/阿里云（国内云） | ✅ 最稳 | 需要 ICP 备案 | 50-100 元/年 |

**Cloudflare Pages + 自定义域名**：免备案、免实名、Worker 免费额度够、国内访问稳定，是学生项目最佳平衡点。

---

## 3 步部署（~30 分钟）

### Step 1：买域名（5 分钟，~20 元）

推荐：[NameSilo](https://www.namesilo.com)

- 注册账号，搜你想要的域名（比如 `tutorradar.top`、`tutormap.top`）
- `.top` 首年 ~$3（约 20 元）
- 支付宝付款，域名立刻到你账号

> 💡 国内阿里云万网也行，`.cn` 需要实名（身份证+支付宝人脸）才能激活。

### Step 2：注册 Cloudflare + 托管域名（15 分钟）

1. 注册 [Cloudflare](https://dash.cloudflare.com/sign-up)（邮箱即可，不用实名）
2. 登录后点 **Add a site** → 输入你买的域名
3. 选 **Free 计划**（够用了）
4. Cloudflare 会给你两个 NS 服务器，例如：
   ```
   ns1.cloudflare.com
   ns2.cloudflare.com
   ```
5. 回到 NameSilo，把域名的 **Nameservers** 改成 Cloudflare 给的两个
6. 等 5-30 分钟，Cloudflare 邮箱通知 "域名已激活"

### Step 3：部署项目（10 分钟）

#### 3.1 导入 GitHub 仓库

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 授权 GitHub，选择 `llm641/-TutorRadar-`
3. 配置构建：

| 项 | 值 |
|---|---|
| Project name | `tutor-radar` |
| Framework preset | `Vite` |
| Build command | `npm run build` |
| Build output directory | `dist` |

#### 3.2 配环境变量（必须！）

在同一个创建页面的 **Environment variables** 区域添加：

| Variable name | Value | Environment |
|---|---|---|
| `AMAP_KEY` | `你的高德Web服务key` | Production / Preview |
| `DEEPSEEK_KEY` | `你的deepseek_key` | Production / Preview |

#### 3.3 点 Save and Deploy

等 2-3 分钟，部署完成，会得到一个 `*.pages.dev` 的域名（**国内打不开**，别管它）。

#### 3.4 绑定自定义域名

1. 项目页 → **Custom domains** tab → **Set up a custom domain**
2. 输入你买的域名，比如 `tutorradar.top` 或 `app.tutorradar.top`（推荐用子域）
3. Cloudflare 会自动加 DNS 记录
4. 等几分钟，SSL 证书自动生效

完成！访问 `https://你的域名` 国内稳定可用。

---

## 后续维护

- push 到 GitHub `main` → Cloudflare 自动重建部署（CI/CD 零配置）
- 改环境变量 → Cloudflare Dashboard → Settings → Variables
- 查看访问日志 → Analytics

## 费用总结

| 项 | 一次性 | 每年 |
|---|---|---|
| Cloudflare Pages（免费计划） | 0 | 0 |
| Worker 免费额度（10 万次/天） | 0 | 0 |
| 域名（`.top`） | 0 | ~20 元 |
| SSL 证书（Cloudflare 自动） | 0 | 0 |

**第一年仅 ~20 元**，之后每年续费域名即可。
