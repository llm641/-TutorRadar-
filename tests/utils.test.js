import { describe, it, expect } from 'vitest'
import {
  commuteClass, commuteEmoji, hasReqs, formatPrice,
  parseHourlyRate, dedupePosts
} from '../src/utils.js'

describe('commuteClass', () => {
  it('<=20 为 ok', () => {
    expect(commuteClass(20)).toBe('commute-ok')
    expect(commuteClass(0)).toBe('commute-ok')
  })
  it('21-40 为 mid', () => {
    expect(commuteClass(21)).toBe('commute-mid')
    expect(commuteClass(40)).toBe('commute-mid')
  })
  it('41-60 为 warn', () => {
    expect(commuteClass(41)).toBe('commute-warn')
    expect(commuteClass(60)).toBe('commute-warn')
  })
  it('>60 为 bad', () => {
    expect(commuteClass(61)).toBe('commute-bad')
    expect(commuteClass(120)).toBe('commute-bad')
  })
  it('非法输入返回 unknown', () => {
    expect(commuteClass(null)).toBe('commute-unknown')
    expect(commuteClass(undefined)).toBe('commute-unknown')
    expect(commuteClass(NaN)).toBe('commute-unknown')
  })
})

describe('commuteEmoji', () => {
  it('按区间返回 emoji', () => {
    expect(commuteEmoji(15)).toBe('✅')
    expect(commuteEmoji(30)).toBe('🟡')
    expect(commuteEmoji(50)).toBe('🟠')
    expect(commuteEmoji(90)).toBe('❌')
    expect(commuteEmoji(null)).toBe('❓')
  })
})

describe('hasReqs', () => {
  it('全是不限或空返回 false', () => {
    expect(hasReqs({ gender_req: '不限', education_req: '不限' })).toBe(false)
    expect(hasReqs({})).toBe(false)
    expect(hasReqs(null)).toBe(false)
  })
  it('任一非"不限"返回 true', () => {
    expect(hasReqs({ gender_req: '女' })).toBe(true)
    expect(hasReqs({ education_req: '大学生' })).toBe(true)
  })
})

describe('formatPrice', () => {
  it('时薪相等时不重复', () => {
    expect(formatPrice({ price_per_hour_min: 80, price_per_hour_max: 80 })).toBe('80/h')
  })
  it('时薪不等时显示区间', () => {
    expect(formatPrice({ price_per_hour_min: 80, price_per_hour_max: 100 })).toBe('80-100/h')
  })
  it('无时薪用原文', () => {
    expect(formatPrice({ price_text: '面议' })).toBe('面议')
  })
  it('原文是"未知"返回空', () => {
    expect(formatPrice({ price_text: '未知' })).toBe('')
  })
  it('null 输入返回空', () => {
    expect(formatPrice(null)).toBe('')
  })
})

describe('parseHourlyRate', () => {
  it('80-100/h → [80, 100]', () => {
    expect(parseHourlyRate('80-100/h')).toEqual([80, 100])
  })
  it('60/h → [60, 60]', () => {
    expect(parseHourlyRate('60/h')).toEqual([60, 60])
  })
  it('160-200/2h → [80, 100]', () => {
    expect(parseHourlyRate('160-200/2h')).toEqual([80, 100])
  })
  it('220/2h-300/2h → [110, 150]', () => {
    expect(parseHourlyRate('220/2h-300/2h')).toEqual([110, 150])
  })
  it('120/2h → [60, 60]', () => {
    expect(parseHourlyRate('120/2h')).toEqual([60, 60])
  })
  it('非价格文本返回 [null, null]', () => {
    expect(parseHourlyRate('')).toEqual([null, null])
    expect(parseHourlyRate(null)).toEqual([null, null])
    expect(parseHourlyRate('协商')).toEqual([null, null])
    expect(parseHourlyRate('80左右')).toEqual([null, null])
  })
})

describe('dedupePosts', () => {
  it('相同科目+区+价格只保留一条', () => {
    const posts = [
      { subject: '数学', district: '湖里区', price_per_hour_min: 80, price_per_hour_max: 100, code: 'A' },
      { subject: '数学', district: '湖里区', price_per_hour_min: 80, price_per_hour_max: 100, code: 'B' }
    ]
    const deduped = dedupePosts(posts)
    expect(deduped.length).toBe(1)
    expect(deduped[0].code).toBe('A')
  })
  it('不同价格保留多条', () => {
    const posts = [
      { subject: '数学', district: '湖里区', price_per_hour_min: 80, price_per_hour_max: 80 },
      { subject: '数学', district: '湖里区', price_per_hour_min: 100, price_per_hour_max: 100 }
    ]
    expect(dedupePosts(posts).length).toBe(2)
  })
  it('非数组返回空数组', () => {
    expect(dedupePosts(null)).toEqual([])
  })
})
