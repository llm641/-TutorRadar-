# 📡 教单雷达 TutorRadar

> 把微信群家教消息变成一张以你为原点的决策地图。3 秒判断值不值得接。

## 解决什么问题

大学生找家教兼职，单子全散在微信群里，格式五花八门。每条都要手动搜地址、查路线、对比时间——筛选成本极高。

教单雷达不抢供给、不做撮合，只做**最后一公里筛选**：粘贴群消息 → 自动解析 → 地图标注 → 真实通勤时间 → 一眼看出哪条值得接。

## 核心能力

- 🔍 **散装消息解析**：DeepSeek LLM 从非结构化微信群文本提取科目/地址/时间/价格/要求
- 🗺️ **地图决策**：高德地理编码 + 公交/骑行/步行路线规划，以你的位置为原点
- ⚡ **3 秒判断**：通勤时间分级（✅≤20min / 🟡≤40 / 🟠≤60 / ❌>60），顺不顺路一眼看
- 📋 **价格归一**：`80-100/h`、`160-200/2h`、`220/2h-300/2h` 全部折算成时薪

## 本地运行

```bash
git clone https://github.com/llm641/-TutorRadar-.git
cd -TutorRadar-
npm install
```

配置 API key（复制 `.env.example` 为 `.env`）：

```
AMAP_KEY=你的高德Web服务key      # https://lbs.amap.com （必须选「Web服务」类型）
DEEPSEEK_KEY=你的deepseek_key   # https://platform.deepseek.com
```

```bash
npm run dev            # 开发服务器
npm run test           # 纯函数单测（离线可用）
npm run test:contract  # LLM 解析契约测试（需 dev server）
npm run build          # 生产构建
```

## 🚀 生产部署

### 方案 A：Cloudflare Pages + 自定义域名（国内稳定访问，推荐）

**免备案、免实名、一年 ~20 元域名费，国内可直接访问。**

完整 30 分钟部署指南见 **[DEPLOY.md](./DEPLOY.md)**。

核心步骤：
1. 在 NameSilo 买 `.top` 域名（~20 元/年）
2. 注册 Cloudflare，把域名 NS 切过去
3. Cloudflare Pages → 连 GitHub → 构建 → 绑定域名
4. 配环境变量 `AMAP_KEY` + `DEEPSEEK_KEY`

### 方案 B：Vercel（国际访问，备用）

5 分钟部署到 `xxx.vercel.app`，但**国内被墙**，需梯子访问。

详细步骤见下方 Vercel 部署指南。

## Vercel 部署指南（国际版）

### 1. 导入 GitHub 仓库
- 打开 [vercel.com/new](https://vercel.com/new)
- 点 `Import Git Repository`
- 选择 `llm641/-TutorRadar-`，点 `Import`

### 2. 配置 Framework
Vercel 自动检测 Vite，确认这些设置：
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

### 3. 配置环境变量（关键！）
点 `Environment Variables`，添加两个：

| Key | Value |
|---|---|
| `AMAP_KEY` | 你的高德 Web 服务 key |
| `DEEPSEEK_KEY` | 你的 DeepSeek API key |

> Environment 默认勾选 `Production` / `Preview` / `Development` 三项。

### 4. 部署
点 `Deploy`，等待 2-3 分钟构建完成。

### 工作原理
- `vercel.json` 把 `/ds-api/*` 和 `/amap-api/*` 重写到 serverless 函数
- `api/deepseek.js` 和 `api/amap.js` 在服务端注入 key 转发请求
- 前端代码**零改动**，本地继续走 Vite proxy
- key 永远不会暴露到浏览器

## 技术栈

- Vue 3 + Vite — 前端框架
- Leaflet — 地图渲染（高德瓦片底图）
- 高德地图 Web 服务 API — 地理编码 + 路线规划
- DeepSeek API — 非结构化家教消息解析
- Vitest — 单元测试
- Cloudflare Pages Functions / Vercel Serverless — 生产 API 代理

## 项目结构

```
src/
├── App.vue          # 主页面（high-end UI）
├── parser.js        # DeepSeek 解析服务
├── geo.js           # 高德地理编码 + 路线规划
├── utils.js         # 价格折算、通勤分级等纯函数
└── styles/app.css   # 设计令牌 + 双重边框架构
api/                          # Vercel Serverless Functions
├── deepseek.js
└── amap.js
functions/                    # Cloudflare Pages Functions
├── ds-api/chat/completions.js
├── amap-api/[[path]].js
└── _routes.json
tests/
├── fixtures.js      # 6 条真实群消息测试集
├── utils.test.js    # 22 个纯函数单测
└── parser.test.js   # 2 个 LLM 解析契约测试
```

## License

MIT
