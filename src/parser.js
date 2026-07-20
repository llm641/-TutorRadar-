/**
 * 家教单子解析服务
 * 调用 DeepSeek API，把散装微信群文本解析成结构化数据
 * 开发环境走 vite proxy；测试环境通过 VITE_API_BASE 直连 dev server
 */

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE) || ''

const SYSTEM_PROMPT = `你是一个家教信息解析助手。用户会给你一段从微信群复制的家教招聘文本，可能包含多条单子，格式各异（带前缀符号✌︎、带括号【】、纯文本、emoji分隔等）。

你的任务：提取每条单子的结构化信息，返回 JSON 对象 {"posts": [...]}。

每条单子提取以下字段：
- code: 编号（如 "XM2607203306""072004""C-0719-10"，没有填"无"）
- subject: 科目（如 "数学""物理""全科"）
- grade: 年级（统一格式：准二年级→新二年级，新初二→新初二，新高三→新高三）
- student_info: 学员情况（如 "男孩""女孩""物理四十多分""无"）
- gender_req: 性别要求（"男""女""不限"，没写就"不限"）
- education_req: 学历要求（如 "大学生""985优先""不限"，没写就"不限"）
- experience_req: 经验要求（如 "有经验""有方法""不限"，没写就"不限"）
- other_req: 其他要求（性格、耐心等，没有填"不限"）
- address: 地址（尽量提取完整，含区名+街道/地标/小区）
- district: 所在区（如 "湖里区""翔安区""集美区"，提取不到填"未知"）
- schedule: 时间安排（如 "暑假一周五次""一周2-3次""协商"，没写填"协商"）
- duration: 每次时长（如 "2h""2小时"，没写填"未知"）
- price_text: 薪酬原文（保留原始写法，如 "80-100/h""160-200/2h"）
- price_per_hour_min: 折算最低时薪（数字，无法折算填 null）
- price_per_hour_max: 折算最高时薪（数字，无法折算填 null）

关键规则：
1. 多条单子可能用 emoji 行（💚💙💜🧡💛）、编号行、空行分隔，都要识别
2. "四十多""八九十" 是成绩不是价格，放 student_info
3. 价格折算示例：160-200/2h → min:80 max:100；220/2h-300/2h → min:110 max:150；80-100/h → min:80 max:100；60/h → min:60 max:60
4. 只返回 {"posts": [...]}，不要任何解释文本`

export async function parseTutorPosts(rawText) {
  const url = API_BASE
    ? `${API_BASE}/ds-api/chat/completions`
    : '/ds-api/chat/completions'

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: rawText }
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' }
    })
  })

  if (!resp.ok) {
    const errText = await resp.text()
    throw new Error(`解析请求失败 (${resp.status}): ${errText}`)
  }

  const data = await resp.json()
  const content = data.choices[0].message.content

  let parsed
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error('解析结果不是合法 JSON: ' + content.slice(0, 200))
  }

  const posts = parsed.posts || parsed.data || (Array.isArray(parsed) ? parsed : [])
  return posts
}
