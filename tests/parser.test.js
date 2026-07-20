import { describe, it, expect } from 'vitest'
import { parseTutorPosts } from '../src/parser.js'
import { SAMPLE_TEXT, EXPECTED_ASSERTIONS } from './fixtures.js'

/**
 * 解析契约测试 — 需要网络请求 DeepSeek API（通过 vite proxy）
 * 运行：npm run test:contract
 *
 * 此测试验证 LLM 解析能正确处理 6 条真实群消息
 * prompt 改动后回归必须绿
 */
describe('parser contract (需要 DeepSeek API)', () => {
  it('能解析 6 条真实群消息并符合预期字段', async () => {
    const posts = await parseTutorPosts(SAMPLE_TEXT)

    expect(posts.length, `期望至少识别 6 条单子，实际识别到 ${posts.length} 条`).toBeGreaterThanOrEqual(6)

    // 对每条预期断言，检查是否存在匹配的单子（不强求顺序）
    for (const expected of EXPECTED_ASSERTIONS) {
      const matched = posts.find(p =>
        p.subject === expected.subject &&
        p.district === expected.district &&
        p.price_per_hour_min === expected.priceMin &&
        p.price_per_hour_max === expected.priceMax
      )
      expect(matched, `未找到匹配的单子: ${JSON.stringify(expected)}`).toBeDefined()
    }
  }, 30000)

  it('关键字段不为空', async () => {
    const posts = await parseTutorPosts(SAMPLE_TEXT)
    for (const p of posts.slice(0, 6)) {
      expect(p.subject, 'subject 不应为空').toBeTruthy()
      expect(p.grade, 'grade 不应为空').toBeTruthy()
      expect(p.address, 'address 不应为空').toBeTruthy()
      expect(p.district, 'district 不应为空').toBeTruthy()
      expect(p.district, 'district 应含"区"字').toContain('区')
    }
  }, 30000)
})
