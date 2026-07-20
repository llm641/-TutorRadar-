<template>
  <div class="app">
    <header class="header">
      <h1>📡 教单雷达</h1>
      <p class="subtitle">粘贴群消息 · 3秒判断值不值得接</p>
    </header>

    <!-- 设置栏 -->
    <section class="settings">
      <div class="setting">
        <label>📍 我的位置</label>
        <input v-model="settings.address" placeholder="厦门大学翔安校区" @change="saveSettings" />
      </div>
      <div class="setting">
        <label>🚌 出行方式</label>
        <select v-model="settings.transport" @change="saveSettings">
          <option value="transit">公交/地铁</option>
          <option value="bicycling">骑行</option>
          <option value="walking">步行</option>
        </select>
      </div>
    </section>

    <!-- 输入区 -->
    <section class="input-area">
      <textarea
        v-model="rawText"
        rows="6"
        placeholder="把微信群家教消息粘贴进来，多条也行..."
      ></textarea>
      <div class="input-actions">
        <button class="scan-btn" @click="analyze" :disabled="loading || !rawText.trim()">
          {{ loading ? '🔍 扫描中...' : '🔍 开始扫描' }}
        </button>
        <button class="clear-btn" v-if="posts.length" @click="reset">清空</button>
      </div>
    </section>

    <!-- 骨架屏（LLM 解析中） -->
    <section v-if="loading && !posts.length" class="skeleton-section">
      <div class="skeleton-card" v-for="n in 3" :key="n">
        <div class="skeleton skeleton-title"></div>
        <div class="skeleton skeleton-tags"></div>
        <div class="skeleton skeleton-commute"></div>
      </div>
    </section>

    <!-- 错误提示 -->
    <p v-if="error" class="error">⚠️ {{ error }}</p>

    <!-- 结果列表 -->
    <section v-if="posts.length" class="results">
      <div class="results-header">
        <h2>扫到 {{ posts.length }} 条单子</h2>
        <span class="hint">点击卡片在地图定位</span>
      </div>
      <div
        v-for="(post, i) in posts"
        :key="post.code + '-' + i"
        class="card"
        :class="{ active: selectedIdx === i }"
        @click="selectPost(i)"
      >
        <div class="card-top">
          <span class="subject">{{ post.subject }} · {{ post.grade }}</span>
          <span class="price" v-if="formatPrice(post)">{{ formatPrice(post) }}</span>
        </div>
        <div class="card-tags">
          <span class="tag">📍 {{ post.district }}</span>
          <span class="tag">⏰ {{ post.schedule }}</span>
          <span class="tag" v-if="post.duration && post.duration !== '未知'">⏱️ {{ post.duration }}</span>
        </div>
        <div class="card-req" v-if="hasReqs(post)">
          <span class="req" v-if="post.gender_req && post.gender_req !== '不限'">{{ post.gender_req }}老师</span>
          <span class="req" v-if="post.education_req && post.education_req !== '不限'">{{ post.education_req }}</span>
          <span class="req" v-if="post.experience_req && post.experience_req !== '不限'">{{ post.experience_req }}</span>
        </div>
        <div class="card-commute" v-if="post.commute">
          <span v-if="post.commute.status === 'ok'" :class="commuteClass(post.commute.duration_min)">
            {{ commuteEmoji(post.commute.duration_min) }} {{ post.commute.mode }} {{ post.commute.duration_min }}分钟 · {{ post.commute.distance_km }}km
          </span>
          <span v-else class="commute-fail">⚠️ {{ post.commute.reason }}</span>
        </div>
        <div class="card-commute" v-else-if="post.commuteLoading">
          <span class="commute-loading">🚌 计算通勤中...</span>
        </div>
      </div>
    </section>

    <!-- 地图 -->
    <section v-if="showMap" class="map-section">
      <div id="map"></div>
    </section>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import L from 'leaflet'
import { parseTutorPosts } from './parser.js'
import { geocodeAddress, planRoute } from './geo.js'
import { commuteClass, commuteEmoji, hasReqs, formatPrice, dedupePosts } from './utils.js'

const STORAGE_KEY = 'tutor-radar-settings'

const settings = reactive({
  address: '厦门大学翔安校区',
  transport: 'transit'
})

const rawText = ref('')
const loading = ref(false)
const error = ref('')
const posts = ref([])
const selectedIdx = ref(-1)
const showMap = ref(false)
const myLocation = ref(null)
let map = null
let jobMarkers = []
let meMarker = null

function saveSettings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

function loadSettings() {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) {
    try { Object.assign(settings, JSON.parse(saved)) } catch {}
  }
}

async function analyze() {
  loading.value = true
  error.value = ''
  posts.value = []
  selectedIdx.value = -1
  showMap.value = false

  try {
    // 1. LLM 解析文本
    const parsed = await parseTutorPosts(rawText.value)
    if (!parsed.length) {
      error.value = '没识别到家教单子，试试粘贴更完整的消息'
      return
    }

    // 2. 去重 + 初始化 posts
    posts.value = dedupePosts(parsed).map(p => ({
      ...p, commute: null, commuteLoading: false, coords: null
    }))
    showMap.value = true

    // 3. 获取我的位置
    const me = await geocodeAddress(settings.address)
    if (!me) {
      error.value = '无法定位你的位置，请检查地址'
      return
    }
    myLocation.value = { lng: me.lng, lat: me.lat }

    // 4. 初始化地图
    await nextTick()
    initMap()

    // 5. 逐条：地理编码 + 路线规划
    for (let i = 0; i < posts.value.length; i++) {
      posts.value[i].commuteLoading = true

      const coords = await geocodeAddress(posts.value[i].address)
      if (!coords) {
        posts.value[i].commute = { status: 'fail', reason: '地址解析失败' }
        posts.value[i].commuteLoading = false
        continue
      }
      posts.value[i].coords = coords

      const route = await planRoute(myLocation.value, coords, settings.transport)
      if (!route) {
        posts.value[i].commute = { status: 'fail', reason: '路线规划失败' }
      } else {
        posts.value[i].commute = { status: 'ok', ...route }
      }
      posts.value[i].commuteLoading = false
      updateMarkers()
    }

    // 6. 地图视野自适应
    fitMap()
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

function initMap() {
  if (map) { map.remove(); map = null }
  jobMarkers = []

  map = L.map('map').setView([myLocation.value.lat, myLocation.value.lng], 12)
  L.tileLayer(
    'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
    { subdomains: '1234', attribution: '高德地图', maxZoom: 18 }
  ).addTo(map)

  const meIcon = L.divIcon({ className: 'marker-me', html: '📍' })
  meMarker = L.marker([myLocation.value.lat, myLocation.value.lng], { icon: meIcon })
    .addTo(map)
    .bindPopup('我的位置')
}

function updateMarkers() {
  jobMarkers.forEach(m => map.removeLayer(m))
  jobMarkers = []

  posts.value.forEach((post, i) => {
    if (!post.coords) return
    const isSel = selectedIdx.value === i
    const icon = L.divIcon({
      className: `marker-job ${isSel ? 'marker-active' : ''}`,
      html: String(i + 1)
    })
    const marker = L.marker([post.coords.lat, post.coords.lng], { icon })
      .addTo(map)
      .bindPopup(`<b>${post.subject} · ${post.grade}</b><br>${post.district}`)
    jobMarkers.push(marker)
  })
}

function fitMap() {
  const points = [[myLocation.value.lat, myLocation.value.lng]]
  posts.value.forEach(p => {
    if (p.coords) points.push([p.coords.lat, p.coords.lng])
  })
  if (points.length >= 2) {
    map.fitBounds(L.latLngBounds(points), { padding: [50, 50] })
  }
}

function selectPost(i) {
  selectedIdx.value = i
  if (map && posts.value[i]?.coords) {
    map.panTo([posts.value[i].coords.lat, posts.value[i].coords.lng])
  }
  updateMarkers()
}

function reset() {
  rawText.value = ''
  posts.value = []
  error.value = ''
  selectedIdx.value = -1
  showMap.value = false
  if (map) { map.remove(); map = null }
}

onMounted(() => { loadSettings() })
</script>

<style scoped>
.header { text-align: center; margin-bottom: 20px; }
.header h1 { font-size: 26px; margin: 0 0 4px; }
.subtitle { color: var(--text-dim); font-size: 14px; }

/* 设置栏 */
.settings { display: flex; gap: 12px; margin-bottom: 16px; }
.setting { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.setting label { font-size: 13px; color: var(--text-dim); }
.setting input, .setting select {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 8px; padding: 10px; color: var(--text); font-size: 14px;
  outline: none; width: 100%;
}
.setting input:focus, .setting select:focus { border-color: var(--accent); }

/* 输入区 */
.input-area { margin-bottom: 16px; }
.input-area textarea {
  width: 100%; background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 14px; color: var(--text);
  font-size: 14px; resize: vertical; outline: none; line-height: 1.7;
}
.input-area textarea:focus { border-color: var(--accent); }
.input-actions { display: flex; gap: 10px; margin-top: 10px; }
.scan-btn {
  background: var(--accent); color: var(--bg); font-weight: 600;
  padding: 10px 24px; font-size: 15px;
}
.clear-btn {
  background: var(--surface-2); color: var(--text-dim);
  padding: 10px 16px; font-size: 14px;
}

.error {
  background: rgba(248,113,113,0.1); border: 1px solid var(--danger);
  border-radius: 8px; padding: 10px 14px; color: var(--danger); font-size: 14px;
}

/* 骨架屏 */
.skeleton-section { margin-bottom: 16px; }
.skeleton-card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 14px; margin-bottom: 10px;
}
.skeleton-title { width: 60%; height: 20px; margin-bottom: 10px; }
.skeleton-tags { width: 80%; height: 14px; margin-bottom: 8px; }
.skeleton-commute { width: 40%; height: 14px; }

/* 结果列表 */
.results { margin-bottom: 16px; }
.results-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 10px;
}
.results-header h2 { font-size: 16px; }
.hint { font-size: 12px; color: var(--text-dim); }

.card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 14px; margin-bottom: 10px;
  cursor: pointer; transition: border-color 0.15s;
}
.card:hover { border-color: var(--text-dim); }
.card.active { border-color: var(--warn); box-shadow: 0 0 0 1px var(--warn); }

.card-top {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 8px;
}
.subject { font-size: 16px; font-weight: 600; }
.price { font-size: 15px; color: var(--accent); font-weight: 600; }

.card-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 6px; }
.tag {
  background: var(--surface-2); padding: 3px 8px; border-radius: 6px;
  font-size: 12px; color: var(--text-dim);
}

.card-req { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.req {
  background: rgba(74,222,128,0.1); color: var(--accent);
  padding: 2px 8px; border-radius: 6px; font-size: 12px;
}

.card-commute { margin-top: 6px; font-size: 14px; }
.commute-ok { color: var(--accent); }
.commute-mid { color: var(--warn); }
.commute-warn { color: var(--orange); }
.commute-bad { color: var(--danger); }
.commute-unknown { color: var(--text-dim); }
.commute-fail { color: var(--danger); font-size: 13px; }
.commute-loading { color: var(--text-dim); font-size: 13px; }

/* 地图 */
.map-section { margin-bottom: 16px; }
#map {
  width: 100%; height: 380px; border-radius: var(--radius);
  border: 1px solid var(--border); overflow: hidden;
}

/* 移动端 */
@media (max-width: 480px) {
  .settings { flex-direction: column; gap: 10px; }
  .setting { flex: none; }
  .header h1 { font-size: 22px; }
  .scan-btn { flex: 1; padding: 12px; }
  .clear-btn { padding: 12px 20px; }
  #map { height: 300px; }
}
</style>
