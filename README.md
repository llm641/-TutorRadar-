# 📡 教单雷达 TutorRadar

> 把微信群家教消息变成一张以你为原点的决策地图。3 秒判断值不值得接。

**🟢 线上体验：https://tutorradar.top**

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

**Cloudflare Pages + 自定义域名** —— 免备案、免实名、一年 ~9 元域名费，国内可直接访问。

完整部署指南见 **[DEPLOY.md](./DEPLOY.md)**。

## 技术栈

- Vue 3 + Vite — 前端框架
- Leaflet — 地图渲染（高德瓦片底图）
- 高德地图 Web 服务 API — 地理编码 + 路线规划
- DeepSeek API — 非结构化家教消息解析
- Vitest — 单元测试
- Cloudflare Pages Functions — 生产 API 代理（key 服务端注入）

## 项目结构

```
src/
├── App.vue          # 主页面（high-end UI）
├── parser.js        # DeepSeek 解析服务
├── geo.js           # 高德地理编码 + 路线规划
├── utils.js         # 价格折算、通勤分级等纯函数
└── styles/app.css   # 设计令牌 + 双重边框架构
functions/                    # Cloudflare Pages 边缘函数
├── ds-api/chat/completions.js   # DeepSeek 代理
├── amap-api/[[path]].js         # 高德 REST 代理
└── _routes.json                 # 路由限制（省额度）
tests/
├── fixtures.js      # 6 条真实群消息测试集
├── utils.test.js    # 22 个纯函数单测
└── parser.test.js   # 2 个 LLM 解析契约测试
```

## License

MIT
