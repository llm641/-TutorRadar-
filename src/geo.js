/**
 * 高德地图服务
 * 通过 vite proxy 调用，key 在 proxy 层注入
 */

const AMAP_PROXY = '/amap-api'

/**
 * 地理编码：中文地址 → 经纬度
 */
export async function geocodeAddress(address, city = '厦门') {
  if (!address) return null
  const url = `${AMAP_PROXY}/v3/geocode/geo?address=${encodeURIComponent(address)}&city=${encodeURIComponent(city)}`
  const res = await fetch(url)
  const data = await res.json()

  if (data.status !== '1' || !data.geocodes?.length) return null

  const gc = data.geocodes[0]
  const [lng, lat] = gc.location.split(',').map(Number)
  return { lng, lat, formatted: gc.formatted_address, district: gc.district }
}

/**
 * 公交/地铁路线规划
 */
export async function planTransitRoute(from, to) {
  const url = `${AMAP_PROXY}/v3/direction/transit/integrated?origin=${from.lng},${from.lat}&destination=${to.lng},${to.lat}&city=厦门`
  const res = await fetch(url)
  const data = await res.json()

  if (data.status !== '1' || !data.route?.transits?.length) return null

  const best = data.route.transits[0]
  return {
    duration_min: Math.round(Number(best.duration) / 60),
    distance_km: (Number(best.distance) / 1000).toFixed(1),
    mode: '公交/地铁'
  }
}

/**
 * 骑行路线规划（v4 接口）
 */
export async function planBikeRoute(from, to) {
  const url = `${AMAP_PROXY}/v4/direction/bicycling?origin=${from.lng},${from.lat}&destination=${to.lng},${to.lat}`
  const res = await fetch(url)
  const data = await res.json()

  if (data.status !== '1' || !data.data?.paths?.length) return null

  const best = data.data.paths[0]
  return {
    duration_min: Math.round(Number(best.duration) / 60),
    distance_km: (Number(best.distance) / 1000).toFixed(1),
    mode: '骑行'
  }
}

/**
 * 步行路线规划
 */
export async function planWalkingRoute(from, to) {
  const url = `${AMAP_PROXY}/v3/direction/walking?origin=${from.lng},${from.lat}&destination=${to.lng},${to.lat}`
  const res = await fetch(url)
  const data = await res.json()

  if (data.status !== '1' || !data.route?.paths?.length) return null

  const best = data.route.paths[0]
  return {
    duration_min: Math.round(Number(best.duration) / 60),
    distance_km: (Number(best.distance) / 1000).toFixed(1),
    mode: '步行'
  }
}

/**
 * 根据出行方式选择路线规划
 */
export async function planRoute(from, to, mode) {
  if (mode === 'bicycling') return planBikeRoute(from, to)
  if (mode === 'walking') return planWalkingRoute(from, to)
  return planTransitRoute(from, to)
}
