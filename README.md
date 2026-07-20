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
git clone https://github.com/YOUR_USERNAME/tutor-radar.git
cd tutor-radar
npm install
```

配置 API key（复制 `.env.example` 为 `.env`）：

```
AMAP_KEY=你的高德Web服务key      # https://lbs.amap.com
DEEPSEEK_KEY=你的deepseek_key   # https://platform.deepseek.com
```

> ⚠️ 高德 key 必须选 **「Web服务」** 类型，不是「Web端(JS API)」，否则报 `USERKEY_PLAT_NOMATCH`。

```bash
npm run dev
```

打开浏览器访问显示的本地地址。

## 技术栈

- Vue 3 + Vite — 前端框架
- Leaflet — 地图渲染（高德瓦片底图）
- 高德地图 Web 服务 API — 地理编码 + 路线规划
- DeepSeek API — 非结构化家教消息解析
- Vitest — 单元测试

## 项目结构

```
src/
├── App.vue          # 主页面
├── parser.js        # DeepSeek 解析服务
├── geo.js           # 高德地理编码 + 路线规划
├── utils.js         # 价格折算、通勤分级等纯函数
└── styles/app.css   # 全局样式 + 设计令牌
tests/
├── fixtures.js      # 6 条真实群消息测试集
└── parser.test.js   # 解析契约测试
```

## License

MIT
