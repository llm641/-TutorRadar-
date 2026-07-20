/**
 * 纯函数工具库
 * 不含副作用，便于单元测试
 */

/**
 * 通勤时间分级
 * @param {number} min - 分钟数
 * @returns {string} CSS class
 */
export function commuteClass(min) {
  if (min == null || isNaN(min)) return 'commute-unknown'
  if (min <= 20) return 'commute-ok'
  if (min <= 40) return 'commute-mid'
  if (min <= 60) return 'commute-warn'
  return 'commute-bad'
}

/**
 * 通勤 emoji
 */
export function commuteEmoji(min) {
  if (min == null || isNaN(min)) return '❓'
  if (min <= 20) return '✅'
  if (min <= 40) return '🟡'
  if (min <= 60) return '🟠'
  return '❌'
}

/**
 * 判断单子是否有值得展示的要求
 */
export function hasReqs(post) {
  if (!post) return false
  const nonUnlimited = (v) => Boolean(v && v !== '不限')
  return nonUnlimited(post.gender_req) ||
         nonUnlimited(post.education_req) ||
         nonUnlimited(post.experience_req)
}

/**
 * 格式化价格显示
 * 优先用时薪区间，其次用原文
 */
export function formatPrice(post) {
  if (!post) return ''
  if (post.price_per_hour_min != null && post.price_per_hour_max != null) {
    const min = post.price_per_hour_min
    const max = post.price_per_hour_max
    return min === max ? `${min}/h` : `${min}-${max}/h`
  }
  if (post.price_text && post.price_text !== '未知') return post.price_text
  return ''
}

/**
 * 价格文本折算时薪（正则兜底，LLM 不可用时备用）
 * 支持：80-100/h → [80,100]；60/h → [60,60]；160-200/2h → [80,100]；220/2h-300/2h → [110,150]
 * @returns {[number|null, number|null]}
 */
export function parseHourlyRate(priceText) {
  if (!priceText) return [null, null]
  const s = priceText.trim()

  // "A-B/h" 或 "A/h"
  const hourly = s.match(/^(\d+)(?:-(\d+))?\/h/)
  if (hourly) {
    const min = Number(hourly[1])
    const max = hourly[2] ? Number(hourly[2]) : min
    return [min, max]
  }

  // "A/2h-B/2h" 两端各自折算
  const per2h = s.match(/^(\d+)\/2h\s*-\s*(\d+)\/2h/)
  if (per2h) return [Math.round(Number(per2h[1]) / 2), Math.round(Number(per2h[2]) / 2)]

  // "A-B/2h" 总价区间折算
  const range2h = s.match(/^(\d+)-(\d+)\/2h/)
  if (range2h) return [Math.round(Number(range2h[1]) / 2), Math.round(Number(range2h[2]) / 2)]

  // "A/2h" 单次总价折算
  const single = s.match(/^(\d+)\/2h/)
  if (single) {
    const v = Math.round(Number(single[1]) / 2)
    return [v, v]
  }

  return [null, null]
}

/**
 * 简单去重（同科目+同区+同价格区间只保留第一条）
 */
export function dedupePosts(posts) {
  if (!Array.isArray(posts)) return []
  const seen = new Set()
  return posts.filter(p => {
    const key = `${p.subject}|${p.district}|${p.price_per_hour_min}|${p.price_per_hour_max}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
