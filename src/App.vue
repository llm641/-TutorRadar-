<template>
  <div class="app">
    <!-- Header with eyebrow label -->
    <header class="header">
      <span class="eyebrow">📡 TUTOR RADAR</span>
      <h1>教单<span class="title-grad">雷达</span></h1>
      <p class="subtitle">粘贴群消息 · 3秒判断值不值得接</p>
    </header>

    <!-- Settings — glass pills -->
    <section class="settings">
      <div class="setting-pill">
        <label>位置</label>
        <input v-model="settings.address" placeholder="厦门大学翔安校区" @change="saveSettings" />
      </div>
      <div class="setting-pill">
        <label>出行</label>
        <select v-model="settings.transport" @change="saveSettings">
          <option value="transit">公交/地铁</option>
          <option value="bicycling">骑行</option>
          <option value="walking">步行</option>
        </select>
      </div>
    </section>

    <!-- Input area — double border shell -->
    <section class="input-shell">
      <div class="input-inner">
        <textarea
          v-model="rawText"
          placeholder="把微信群家教消息粘贴进来，多条也行..."
        ></textarea>
        <div class="input-actions">
          <button class="btn-primary" @click="analyze" :disabled="loading || !rawText.trim()">
            <span class="btn-label">{{ loading ? '扫描中' : '开始扫描' }}</span>
            <span class="btn-icon-wrap">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6"/>
              </svg>
            </span>
          </button>
          <button class="btn-ghost" v-if="posts.length" @click="reset">清空</button>
        </div>
      </div>
    </section>

    <!-- Skeleton (LLM parsing) -->
    <section v-if="loading && !posts.length" class="skeleton-section">
      <div class="skeleton-card" v-for="n in 3" :key="n">
        <div class="skeleton skeleton-title"></div>
        <div class="skeleton skeleton-tags"></div>
        <div class="skeleton skeleton-commute"></div>
      </div>
    </section>

    <!-- Error -->
    <p v-if="error" class="error">⚠️ {{ error }}</p>

    <!-- Results — staggered entrance -->
    <section v-if="posts.length" class="results">
      <div class="results-header">
        <span class="eyebrow">SCAN RESULTS</span>
        <span class="hint">点击卡片在地图定位</span>
      </div>
      <div
        v-for="(post, i) in posts"
        :key="post.code + '-' + i"
        class="card-shell"
        :class="{ active: selectedIdx === i }"
        :style="{ '--i': i }"
        @click="selectPost(i)"
      >
        <div class="card-inner">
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
          <div class="card-commute" v-if="post.commute?.status === 'ok'">
            <span class="commute-pill" :class="commuteClass(post.commute.duration_min)">
              <span class="commute-dot"></span>
              {{ commuteEmoji(post.commute.duration_min) }} {{ post.commute.mode }} {{ post.commute.duration_min }}min · {{ post.commute.distance_km }}km
            </span>
          </div>
          <div class="card-commute" v-else-if="post.commute?.status === 'fail'">
            <span class="commute-fail">⚠️ {{ post.commute.reason }}</span>
          </div>
          <div class="card-commute" v-else-if="post.commuteLoading">
            <span class="commute-loading">🚌 计算通勤中...</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Map — double border frame -->
    <section v-if="showMap" class="map-shell">
      <div class="map-inner">
        <div id="map"></div>
      </div>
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
    const parsed = await parseTutorPosts(rawText.value)
    if (!parsed.length) {
      error.value = '没识别到家教单子，试试粘贴更完整的消息'
      return
    }

    posts.value = dedupePosts(parsed).map(p => ({
      ...p, commute: null, commuteLoading: false, coords: null
    }))
    showMap.value = true

    const me = await geocodeAddress(settings.address)
    if (!me) {
      error.value = '无法定位你的位置，请检查地址'
      return
    }
    myLocation.value = { lng: me.lng, lat: me.lat }

    await nextTick()
    initMap()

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
/* ── Entrance animations ── */
@keyframes fade-in-up {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes fade-in-down {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* ── Header ── */
.header {
  text-align: center;
  margin-bottom: 28px;
  animation: fade-in-down 0.8s var(--ease-out) both;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  background: var(--accent-soft);
  padding: 4px 14px;
  border-radius: var(--radius-pill);
  margin-bottom: 14px;
  font-weight: 500;
}
.header h1 {
  font-size: 30px;
  font-weight: 700;
  margin: 0 0 6px;
  letter-spacing: -0.02em;
}
.title-grad {
  background: linear-gradient(135deg, var(--accent) 0%, #2dd4bf 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.subtitle {
  color: var(--text-dim);
  font-size: 14px;
}

/* ── Settings ── */
.settings {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  animation: fade-in-up 0.8s 0.1s var(--ease-out) both;
}
.setting-pill { flex: 1; }
.setting-pill label {
  display: block;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-dim);
  margin-bottom: 6px;
}
.setting-pill input,
.setting-pill select {
  width: 100%;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 12px 14px;
  color: var(--text);
  font-size: 14px;
  outline: none;
  transition: border-color 0.3s var(--ease-out), background 0.3s var(--ease-out);
}
.setting-pill input:focus,
.setting-pill select:focus {
  border-color: var(--accent);
  background: var(--accent-soft);
}

/* ── Input area — double border shell ── */
.input-shell {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2px;
  margin-bottom: 20px;
  animation: fade-in-up 0.8s 0.2s var(--ease-out) both;
  transition: border-color 0.4s var(--ease-out);
}
.input-shell:focus-within {
  border-color: var(--border-hover);
}
.input-inner {
  background: var(--surface);
  border-radius: var(--radius-inner);
  padding: 14px;
}
.input-inner textarea {
  width: 100%;
  background: transparent;
  border: none;
  color: var(--text);
  font-size: 14px;
  resize: vertical;
  outline: none;
  line-height: 1.7;
  min-height: 120px;
}

/* ── Button — button-in-button pattern ── */
.input-actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: linear-gradient(135deg, var(--accent) 0%, #2dd4bf 100%);
  color: var(--bg);
  font-weight: 600;
  padding: 12px 24px 12px 28px;
  font-size: 15px;
  border-radius: var(--radius-pill);
  box-shadow: 0 8px 24px rgba(52,211,153,0.18);
  transition: transform 0.3s var(--ease-spring), box-shadow 0.3s var(--ease-out), opacity 0.2s var(--ease-out);
}
.btn-primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(52,211,153,0.24);
}
.btn-icon-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(6,7,9,0.15);
  transition: transform 0.3s var(--ease-spring);
}
.btn-primary:hover:not(:disabled) .btn-icon-wrap {
  transform: translateX(2px) translateY(-1px);
}
.btn-ghost {
  background: var(--surface-2);
  color: var(--text-dim);
  padding: 12px 20px;
  font-size: 14px;
  border-radius: var(--radius-pill);
  transition: all 0.3s var(--ease-out);
}
.btn-ghost:hover:not(:disabled) {
  background: var(--surface-3);
  color: var(--text);
}

/* ── Error ── */
.error {
  background: var(--danger-soft);
  border: 1px solid rgba(251,113,133,0.15);
  border-radius: var(--radius-sm);
  padding: 12px 16px;
  color: var(--danger);
  font-size: 14px;
  animation: fade-in-up 0.4s var(--ease-out) both;
}

/* ── Skeleton ── */
.skeleton-section { margin-bottom: 20px; }
.skeleton-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2px;
  margin-bottom: 12px;
}
.skeleton-card > .skeleton { margin: 12px 14px; }
.skeleton-title { width: 55%; height: 20px; }
.skeleton-tags { width: 75%; height: 14px; }
.skeleton-commute { width: 40%; height: 14px; }

/* ── Results ── */
.results { margin-bottom: 20px; }
.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}
.results-header .eyebrow { margin-bottom: 0; }
.hint { font-size: 12px; color: var(--text-dim); }

/* ── Cards — double border nested architecture ── */
.card-shell {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.5px;
  margin-bottom: 10px;
  cursor: pointer;
  transition: border-color 0.4s var(--ease-out), box-shadow 0.4s var(--ease-out), transform 0.3s var(--ease-spring);
  animation: fade-in-up 0.6s var(--ease-out) both;
  animation-delay: calc(var(--i, 0) * 60ms);
}
.card-shell:hover {
  border-color: var(--border-hover);
  transform: translateY(-2px);
}
.card-shell.active {
  border-color: rgba(251,191,36,0.25);
  box-shadow: 0 0 24px rgba(251,191,36,0.06);
}
.card-inner {
  background: var(--surface);
  border-radius: var(--radius-inner);
  padding: 16px;
}

/* ── Card content ── */
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.subject {
  font-size: 16px;
  font-weight: 600;
}
.price {
  font-family: 'JetBrains Mono', 'Space Grotesk', monospace;
  font-size: 15px;
  color: var(--accent);
  font-weight: 600;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}
.tag {
  background: var(--surface-2);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  color: var(--text-dim);
}

.card-req {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}
.req {
  background: var(--accent-soft);
  color: var(--accent);
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 500;
}

/* ── Commute pill with dot indicator ── */
.card-commute { margin-top: 8px; }
.commute-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  font-weight: 500;
}
.commute-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 6px currentColor;
}
.commute-ok { background: var(--accent-soft); color: var(--accent); }
.commute-mid { background: var(--warn-soft); color: var(--warn); }
.commute-warn { background: var(--orange-soft); color: var(--orange); }
.commute-bad { background: var(--danger-soft); color: var(--danger); }
.commute-unknown { color: var(--text-dim); }
.commute-fail { color: var(--danger); font-size: 13px; }
.commute-loading { color: var(--text-dim); font-size: 13px; }

/* ── Map — double border frame ── */
.map-shell {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2px;
  margin-bottom: 20px;
  animation: fade-in-up 0.8s 0.3s var(--ease-out) both;
}
.map-inner {
  border-radius: var(--radius-inner);
  overflow: hidden;
}
#map {
  width: 100%;
  height: 400px;
  border-radius: var(--radius-inner);
}

/* ── Responsive ── */
@media (max-width: 480px) {
  .settings { flex-direction: column; gap: 10px; }
  .header h1 { font-size: 24px; }
  .btn-primary {
    flex: 1;
    justify-content: center;
    padding: 14px 20px;
  }
  .btn-ghost { padding: 14px 20px; }
  #map { height: 320px; }
}
</style>
