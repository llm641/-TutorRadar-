# 贡献指南

感谢你对教单雷达的关注！这是一个面向大学生家教兼职的决策辅助工具。

## 本地开发

```bash
git clone https://github.com/YOUR_USERNAME/tutor-radar.git
cd tutor-radar
npm install
```

复制 `.env.example` 为 `.env`，填入你的 API key：

```
AMAP_KEY=你的高德Web服务key      # https://lbs.amap.com  （必须选「Web服务」类型）
DEEPSEEK_KEY=你的deepseek_key   # https://platform.deepseek.com
```

```bash
npm run dev            # 开发服务器
npm run test           # 运行纯函数单测（离线可用）
npm run test:contract  # LLM 解析契约测试（需要 dev server 运行中）
npm run build          # 生产构建
```

## 测试

```
tests/
├── fixtures.js       # 6 条真实微信群消息测试集
├── utils.test.js     # 22 个纯函数单测（不依赖外部 API）
└── parser.test.js    # 2 个 LLM 解析契约测试（需要 dev server）
```

- 纯函数单测不依赖外部 API，离线可运行
- 契约测试调用 DeepSeek，需要 `npm run dev` 启动后执行
- 改 prompt 后必须回归契约测试

## API key 安全

- `.env` 文件**永远不会**被提交（已加入 .gitignore）
- 所有 key 通过 Vite proxy 服务端注入，前端代码不接触 key
- 提交 PR 前请确认没有误把 key 写入源码

## 提交规范

- 使用 [Conventional Commits](https://www.conventionalcommits.org/)
- 提交信息用中文
- 示例：`feat: 支持步行路线规划`  `fix: 修复价格二次折算除零`

## 分支规范

- `main` 是可部署分支，保持可用
- 新功能从 `main` 切出 `feature/xxx` 分支
- 修复提交到 `fix/xxx` 分支

## 技术栈

Vue 3 · Vite · Leaflet · 高德地图 Web 服务 API · DeepSeek · Vitest
