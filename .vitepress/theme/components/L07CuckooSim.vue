<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

interface HashSpec {
  id: number
  label: string
  h1: (k: number) => number
  h2: (k: number) => number
}

const M = 7

// 第 0 组哈希采用极易心算的七进制拆分：h1 = k mod 7, h2 = floor(k/7) mod 7
// 后续 Rehash 轮次采用互素线性独立映射，便于演示更换哈希函数脱环
const HASH_SPECS: HashSpec[] = [
  {
    id: 0,
    label: 'h₁(k) = k mod 7，h₂(k) = ⌊k/7⌋ mod 7',
    h1: (k) => ((k % M) + M) % M,
    h2: (k) => ((Math.floor(k / M) % M) + M) % M
  },
  {
    id: 1,
    label: 'h₁(k) = (3k + 1) mod 7，h₂(k) = (5k + ⌊k/5⌋ + 2) mod 7',
    h1: (k) => (((3 * k + 1) % M) + M) % M,
    h2: (k) => (((5 * k + Math.floor(k / 5) + 2) % M) + M) % M
  },
  {
    id: 2,
    label: 'h₁(k) = (2k + 4) mod 7，h₂(k) = (3⌊k/3⌋ + k + 5) mod 7',
    h1: (k) => (((2 * k + 4) % M) + M) % M,
    h2: (k) => (((3 * Math.floor(k / 3) + k + 5) % M) + M) % M
  },
  {
    id: 3,
    label: 'h₁(k) = (5k + 3) mod 7，h₂(k) = (4k + 2⌊k/4⌋ + 1) mod 7',
    h1: (k) => (((5 * k + 3) % M) + M) % M,
    h2: (k) => (((4 * k + 2 * Math.floor(k / 4) + 1) % M) + M) % M
  }
]

interface StepFrame {
  t1: (number | null)[]
  t2: (number | null)[]
  floatingKey: number | null
  floatingTarget: { table: 1 | 2; slot: number } | null
  activeTable: 1 | 2 | null
  activeSlot: number | null
  kickedKey: number | null
  highlightEdgeKey: number | null
  kicks: number
  status: 'running' | 'ok' | 'cycle' | 'found' | 'notfound' | 'deleted'
  desc: string
  visitedStates: string[]
}

const hashIdx = ref(0)
const rehashCount = ref(0)
const t1 = ref<(number | null)[]>(Array(M).fill(null))
const t2 = ref<(number | null)[]>(Array(M).fill(null))

const keyInput = ref('22')
const frames = ref<StepFrame[]>([])
const frameIdx = ref(-1)
const floatingAfterCycle = ref<number | null>(null)
const statusMsg = ref('点击下方预设场景，或输入整数键值体验布谷鸟哈希的“鸠占鹊巢”踢出链与右侧 Cuckoo Graph 边翻转。')
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

const currentSpec = computed(() => HASH_SPECS[hashIdx.value % HASH_SPECS.length])
const h1 = (k: number) => currentSpec.value.h1(k)
const h2 = (k: number) => currentSpec.value.h2(k)

const displayT1 = computed(() => (frameIdx.value >= 0 && frames.value[frameIdx.value] ? frames.value[frameIdx.value].t1 : t1.value))
const displayT2 = computed(() => (frameIdx.value >= 0 && frames.value[frameIdx.value] ? frames.value[frameIdx.value].t2 : t2.value))
const curFrame = computed(() => (frameIdx.value >= 0 ? frames.value[frameIdx.value] : null))

const totalKeys = computed(() => {
  let c = 0
  for (const v of displayT1.value) if (v !== null) c++
  for (const v of displayT2.value) if (v !== null) c++
  if (curFrame.value && curFrame.value.floatingKey !== null) c++
  return c
})

const loadFactor = computed(() => (totalKeys.value / (2 * M)).toFixed(2))

function stopPlay() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  playing.value = false
}

onUnmounted(() => stopPlay())

function clearAnim() {
  stopPlay()
  frames.value = []
  frameIdx.value = -1
}

function resetAll() {
  clearAnim()
  hashIdx.value = 0
  rehashCount.value = 0
  t1.value = Array(M).fill(null)
  t2.value = Array(M).fill(null)
  floatingAfterCycle.value = null
  statusMsg.value = '已清空双表并重置为默认哈希函数。'
}

// 静默放入一组已知合法初始状态（确保演示预设立刻就绪）
function seedState(initT1: Record<number, number>, initT2: Record<number, number>, nextKey: string, tip: string) {
  clearAnim()
  hashIdx.value = 0
  rehashCount.value = 0
  floatingAfterCycle.value = null
  const a1: (number | null)[] = Array(M).fill(null)
  const a2: (number | null)[] = Array(M).fill(null)
  for (const [idx, val] of Object.entries(initT1)) a1[Number(idx)] = val
  for (const [idx, val] of Object.entries(initT2)) a2[Number(idx)] = val
  t1.value = a1
  t2.value = a2
  keyInput.value = nextKey
  statusMsg.value = tip
}

function loadPresetChain() {
  seedState(
    { 1: 8, 2: 2, 3: 17, 5: 5 },
    { 1: 10, 2: 16, 3: 26 },
    '22',
    '已载入「树分量多步踢出链」场景（n = 7）。键 22 对应 (T₁[1], T₂[3]) 均满，点击「插入（步进）」观察 5 步多米诺踢出链！'
  )
}

function loadPresetBacktrack() {
  seedState(
    { 0: 7, 2: 16, 3: 24 },
    { 1: 9, 2: 17, 3: 23, 4: 33 },
    '28',
    '已载入「HW10 单环折返成功」场景（n = 7，n+1 = 8）。4-环加引桥 7-9，点「插入（步进）」看键 28 踢出 10 步（> n+1！）后原路折返落槽！'
  )
}

function loadPresetCycle() {
  seedState(
    { 1: 8, 2: 16, 3: 24 },
    { 1: 9, 2: 17, 3: 22 },
    '15',
    '已载入「典型成环冲突序列」场景：6 个槽已构成 6-环。键 15 对应 (T₁[1], T₂[2]) 加入弦边形成双环（6 点 7 边），点击「插入（步进）」触发成环报警与 Rehash！'
  )
}

function parseKey(): number | null {
  const n = Number.parseInt(keyInput.value.trim(), 10)
  if (Number.isNaN(n) || n < 0 || n > 999) {
    statusMsg.value = '请输入 0–999 之间的非负整数键值。'
    return null
  }
  return n
}

function doFind() {
  clearAnim()
  const k = parseKey()
  if (k === null) return
  const p1 = h1(k)
  const p2 = h2(k)
  const hit1 = t1.value[p1] === k
  const hit2 = t2.value[p2] === k
  const frame: StepFrame = {
    t1: [...t1.value],
    t2: [...t2.value],
    floatingKey: null,
    floatingTarget: null,
    activeTable: hit1 ? 1 : hit2 ? 2 : 1,
    activeSlot: hit1 ? p1 : hit2 ? p2 : p1,
    kickedKey: null,
    highlightEdgeKey: hit1 || hit2 ? k : null,
    kicks: 0,
    status: hit1 || hit2 ? 'found' : 'notfound',
    desc: hit1
      ? `Find(${k})：仅查 T₁[${p1}] 与 T₂[${p2}]，在 T₁[${p1}] 命中！最坏 O(1)（至多 2 次访存）。`
      : hit2
        ? `Find(${k})：仅查 T₁[${p1}] 与 T₂[${p2}]，在 T₂[${p2}] 命中！最坏 O(1)（至多 2 次访存）。`
        : `Find(${k})：仅查 T₁[${p1}] 与 T₂[${p2}]，两槽均不等于 ${k}，立即判定不存在！最坏 O(1)。`,
    visitedStates: []
  }
  frames.value = [frame]
  frameIdx.value = 0
  statusMsg.value = frame.desc
}

function doDelete() {
  clearAnim()
  const k = parseKey()
  if (k === null) return
  const p1 = h1(k)
  const p2 = h2(k)
  if (t1.value[p1] === k) {
    t1.value[p1] = null
    statusMsg.value = `Delete(${k})：直接清空 T₁[${p1}]（无需墓碑标记！），最坏 O(1)。`
  } else if (t2.value[p2] === k) {
    t2.value[p2] = null
    statusMsg.value = `Delete(${k})：直接清空 T₂[${p2}]（无需墓碑标记！），最坏 O(1)。`
  } else {
    statusMsg.value = `Delete(${k})：检查 T₁[${p1}] 与 T₂[${p2}] 均未找到 ${k}，无需修改。`
  }
  floatingAfterCycle.value = null
}

function buildInsertFrames(k: number): { steps: StepFrame[]; finalT1: (number | null)[]; finalT2: (number | null)[]; failedKey: number | null } {
  const a1 = [...t1.value]
  const a2 = [...t2.value]
  const steps: StepFrame[] = []
  const p1 = h1(k)
  const p2 = h2(k)

  if (a1[p1] === k || a2[p2] === k) {
    steps.push({
      t1: [...a1], t2: [...a2],
      floatingKey: null, floatingTarget: null,
      activeTable: a1[p1] === k ? 1 : 2, activeSlot: a1[p1] === k ? p1 : p2,
      kickedKey: null, highlightEdgeKey: k, kicks: 0, status: 'ok',
      desc: `键 ${k} 已存在于表中（${a1[p1] === k ? `T₁[${p1}]` : `T₂[${p2}]`}），跳过重复插入。`,
      visitedStates: []
    })
    return { steps, finalT1: a1, finalT2: a2, failedKey: null }
  }

  if (a1[p1] === null) {
    a1[p1] = k
    steps.push({
      t1: [...a1], t2: [...a2],
      floatingKey: null, floatingTarget: null,
      activeTable: 1, activeSlot: p1,
      kickedKey: null, highlightEdgeKey: k, kicks: 0, status: 'ok',
      desc: `Insert(${k})：首选槽 T₁[${p1}] 为空，直接落槽！踢出 0 次。`,
      visitedStates: []
    })
    return { steps, finalT1: a1, finalT2: a2, failedKey: null }
  }

  if (a2[p2] === null) {
    a2[p2] = k
    steps.push({
      t1: [...a1], t2: [...a2],
      floatingKey: null, floatingTarget: null,
      activeTable: 2, activeSlot: p2,
      kickedKey: null, highlightEdgeKey: k, kicks: 0, status: 'ok',
      desc: `Insert(${k})：T₁[${p1}] 已被 ${a1[p1]} 占用，但备选槽 T₂[${p2}] 为空，直接落槽！踢出 0 次。`,
      visitedStates: []
    })
    return { steps, finalT1: a1, finalT2: a2, failedKey: null }
  }

  // 两槽皆满：开始布谷鸟踢出链，并用有向状态 (key, targetTable) 精确检测无限循环
  let cur = k
  let targetTable: 1 | 2 = 1
  let kicks = 0
  const visited = new Set<string>()
  const existingN = a1.filter((v) => v !== null).length + a2.filter((v) => v !== null).length
  const maxHard = 2 * (existingN + 1)

  steps.push({
    t1: [...a1], t2: [...a2],
    floatingKey: cur, floatingTarget: { table: 1, slot: p1 },
    activeTable: 1, activeSlot: p1,
    kickedKey: null, highlightEdgeKey: cur, kicks: 0, status: 'running',
    desc: `Insert(${k})：T₁[${p1}]=${a1[p1]} 与 T₂[${p2}]=${a2[p2]} 均满，从 T₁[${p1}] 启动“鸠占鹊巢”踢出链！`,
    visitedStates: []
  })

  while (true) {
    const stateKey = `${cur}@T${targetTable}`
    if (visited.has(stateKey) || kicks >= maxHard) {
      const slot = targetTable === 1 ? h1(cur) : h2(cur)
      steps.push({
        t1: [...a1], t2: [...a2],
        floatingKey: cur, floatingTarget: { table: targetTable, slot },
        activeTable: targetTable, activeSlot: slot,
        kickedKey: cur, highlightEdgeKey: cur, kicks, status: 'cycle',
        desc: `成环检测触发！有向状态 (键 ${cur} → T${targetTable === 1 ? '₁' : '₂'}[${slot}]) 重复出现（踢出 ${kicks} 步），连通分量含 ≥ 2 个环（复杂分量），必须执行 Rehash（别忘带上手中悬空的键 ${cur}）！`,
        visitedStates: Array.from(visited)
      })
      return { steps, finalT1: a1, finalT2: a2, failedKey: cur }
    }
    visited.add(stateKey)

    if (targetTable === 1) {
      const slot = h1(cur)
      const victim = a1[slot]!
      a1[slot] = cur
      kicks++
      const nextSlot = h2(victim)
      if (a2[nextSlot] === null) {
        steps.push({
          t1: [...a1], t2: [...a2],
          floatingKey: victim, floatingTarget: { table: 2, slot: nextSlot },
          activeTable: 1, activeSlot: slot,
          kickedKey: victim, highlightEdgeKey: cur, kicks, status: 'running',
          desc: `第 ${kicks} 踢：键 ${cur} 占领 T₁[${slot}]，踢出原住户 ${victim}，送往其备选槽 T₂[${nextSlot}]（空槽！）。`,
          visitedStates: Array.from(visited)
        })
        a2[nextSlot] = victim
        steps.push({
          t1: [...a1], t2: [...a2],
          floatingKey: null, floatingTarget: null,
          activeTable: 2, activeSlot: nextSlot,
          kickedKey: null, highlightEdgeKey: victim, kicks, status: 'ok',
          desc: `落槽成功！被踢键 ${victim} 安置入空槽 T₂[${nextSlot}]，本轮共踢出 ${kicks} 步（表原键数 n = ${existingN}${kicks > existingN + 1 ? `，注意 kicks > n+1 但依然成功！` : ''}）。`,
          visitedStates: Array.from(visited)
        })
        return { steps, finalT1: a1, finalT2: a2, failedKey: null }
      }
      steps.push({
        t1: [...a1], t2: [...a2],
        floatingKey: victim, floatingTarget: { table: 2, slot: nextSlot },
        activeTable: 1, activeSlot: slot,
        kickedKey: victim, highlightEdgeKey: cur, kicks, status: 'running',
        desc: `第 ${kicks} 踢：键 ${cur} 占领 T₁[${slot}]，踢出 ${victim}${victim === k ? '（原路撞出新键自身，即将折返另一分支！）' : ''}，转向 T₂[${nextSlot}]（当前住户 ${a2[nextSlot]}）。`,
        visitedStates: Array.from(visited)
      })
      cur = victim
      targetTable = 2
    } else {
      const slot = h2(cur)
      const victim = a2[slot]!
      a2[slot] = cur
      kicks++
      const nextSlot = h1(victim)
      if (a1[nextSlot] === null) {
        steps.push({
          t1: [...a1], t2: [...a2],
          floatingKey: victim, floatingTarget: { table: 1, slot: nextSlot },
          activeTable: 2, activeSlot: slot,
          kickedKey: victim, highlightEdgeKey: cur, kicks, status: 'running',
          desc: `第 ${kicks} 踢：键 ${cur} 占领 T₂[${slot}]，踢出原住户 ${victim}，送往其备选槽 T₁[${nextSlot}]（空槽！）。`,
          visitedStates: Array.from(visited)
        })
        a1[nextSlot] = victim
        steps.push({
          t1: [...a1], t2: [...a2],
          floatingKey: null, floatingTarget: null,
          activeTable: 1, activeSlot: nextSlot,
          kickedKey: null, highlightEdgeKey: victim, kicks, status: 'ok',
          desc: `落槽成功！被踢键 ${victim} 安置入空槽 T₁[${nextSlot}]，本轮共踢出 ${kicks} 步（表原键数 n = ${existingN}${kicks > existingN + 1 ? `，注意 kicks > n+1 但依然成功！` : ''}）。`,
          visitedStates: Array.from(visited)
        })
        return { steps, finalT1: a1, finalT2: a2, failedKey: null }
      }
      steps.push({
        t1: [...a1], t2: [...a2],
        floatingKey: victim, floatingTarget: { table: 1, slot: nextSlot },
        activeTable: 2, activeSlot: slot,
        kickedKey: victim, highlightEdgeKey: cur, kicks, status: 'running',
        desc: `第 ${kicks} 踢：键 ${cur} 占领 T₂[${slot}]，踢出 ${victim}，转向 T₁[${nextSlot}]（当前住户 ${a1[nextSlot]}）。`,
        visitedStates: Array.from(visited)
      })
      cur = victim
      targetTable = 1
    }
  }
}

function doInsert(autoPlay: boolean) {
  stopPlay()
  const k = parseKey()
  if (k === null) return
  if (floatingAfterCycle.value !== null) {
    statusMsg.value = `表正处于成环冲突状态（悬空键 ${floatingAfterCycle.value}），请先点击「执行 Rehash」或「重置」。`
    return
  }
  const res = buildInsertFrames(k)
  frames.value = res.steps
  t1.value = res.finalT1
  t2.value = res.finalT2
  floatingAfterCycle.value = res.failedKey
  frameIdx.value = 0
  statusMsg.value = res.steps[0].desc
  if (autoPlay && res.steps.length > 1) {
    startPlay()
  }
}

function stepPrev() {
  stopPlay()
  if (frameIdx.value > 0) {
    frameIdx.value--
    statusMsg.value = frames.value[frameIdx.value].desc
  }
}

function stepNext() {
  stopPlay()
  if (frameIdx.value < frames.value.length - 1) {
    frameIdx.value++
    statusMsg.value = frames.value[frameIdx.value].desc
  }
}

function startPlay() {
  if (frames.value.length === 0) return
  if (frameIdx.value >= frames.value.length - 1) frameIdx.value = 0
  stopPlay()
  playing.value = true
  timer = setInterval(() => {
    if (frameIdx.value < frames.value.length - 1) {
      frameIdx.value++
      statusMsg.value = frames.value[frameIdx.value].desc
    } else {
      stopPlay()
    }
  }, 850)
}

function doRehash() {
  clearAnim()
  const allKeys: number[] = []
  for (const v of t1.value) if (v !== null) allKeys.push(v)
  for (const v of t2.value) if (v !== null) allKeys.push(v)
  if (floatingAfterCycle.value !== null && !allKeys.includes(floatingAfterCycle.value)) {
    allKeys.push(floatingAfterCycle.value)
  }

  let succeeded = false
  for (let attempt = 1; attempt <= HASH_SPECS.length; attempt++) {
    const nextIdx = (hashIdx.value + attempt) % HASH_SPECS.length
    const spec = HASH_SPECS[nextIdx]
    const n1: (number | null)[] = Array(M).fill(null)
    const n2: (number | null)[] = Array(M).fill(null)
    let ok = true

    for (const k of allKeys) {
      let cur = k
      let tab: 1 | 2 = 1
      let placed = false
      const p1 = spec.h1(k)
      const p2 = spec.h2(k)
      if (n1[p1] === null) { n1[p1] = k; placed = true }
      else if (n2[p2] === null) { n2[p2] = k; placed = true }
      else {
        for (let step = 0; step < 2 * (allKeys.length + 2); step++) {
          if (tab === 1) {
            const s = spec.h1(cur)
            const vic = n1[s]!
            n1[s] = cur
            cur = vic
            tab = 2
            if (n2[spec.h2(cur)] === null) { n2[spec.h2(cur)] = cur; placed = true; break }
          } else {
            const s = spec.h2(cur)
            const vic = n2[s]!
            n2[s] = cur
            cur = vic
            tab = 1
            if (n1[spec.h1(cur)] === null) { n1[spec.h1(cur)] = cur; placed = true; break }
          }
        }
      }
      if (!placed) { ok = false; break }
    }

    if (ok) {
      hashIdx.value = nextIdx
      rehashCount.value += attempt
      t1.value = n1
      t2.value = n2
      floatingAfterCycle.value = null
      statusMsg.value = `Rehash 成功！切换至哈希族 #${nextIdx + 1}（${spec.label}），已将全部 ${allKeys.length} 个键（含悬空键）无环重排入表！`
      succeeded = true
      break
    }
  }

  if (!succeeded) {
    statusMsg.value = '当前预设哈希族均发生冲突（装填因子过高），请删除部分键或重置表后重试。'
  }
}

// 计算当前图中的每条边，并检测是否有复杂连通分量（边数 > 点数）
interface GraphEdge {
  key: number
  u: number // T1 slot
  v: number // T2 slot
  placedAt: 1 | 2 | 0 // 0 表示悬空
  isHighlight: boolean
  inComplex: boolean
  curveOffset: number
}

const graphAnalysis = computed(() => {
  const rawEdges: { key: number; u: number; v: number; placedAt: 1 | 2 | 0 }[] = []
  displayT1.value.forEach((k, idx) => {
    if (k !== null) rawEdges.push({ key: k, u: idx, v: h2(k), placedAt: 1 })
  })
  displayT2.value.forEach((k, idx) => {
    if (k !== null) rawEdges.push({ key: k, u: h1(k), v: idx, placedAt: 2 })
  })
  const fk = curFrame.value ? curFrame.value.floatingKey : floatingAfterCycle.value
  if (fk !== null) {
    rawEdges.push({ key: fk, u: h1(fk), v: h2(fk), placedAt: 0 })
  }

  // 并查集统计每个连通分量的顶点与边数（顶点编号：T1 为 0..M-1，T2 为 M..2M-1）
  const parent = Array.from({ length: 2 * M }, (_, i) => i)
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])))
  const unite = (a: number, b: number) => {
    const ra = find(a), rb = find(b)
    if (ra !== rb) parent[ra] = rb
  }
  for (const e of rawEdges) unite(e.u, M + e.v)

  const compNodes = new Map<number, Set<number>>()
  const compEdges = new Map<number, number>()
  for (const e of rawEdges) {
    const r = find(e.u)
    if (!compNodes.has(r)) compNodes.set(r, new Set())
    compNodes.get(r)!.add(e.u)
    compNodes.get(r)!.add(M + e.v)
    compEdges.set(r, (compEdges.get(r) || 0) + 1)
  }

  let maxCycles = 0 // 0=全树, 1=含单环, 2=含复杂分量(双环+)
  const complexRoots = new Set<number>()
  for (const [r, nodes] of compNodes.entries()) {
    const ec = compEdges.get(r) || 0
    const vc = nodes.size
    if (ec > vc) {
      maxCycles = 2
      complexRoots.add(r)
    } else if (ec === vc && maxCycles < 1) {
      maxCycles = 1
    }
  }

  // 处理多重边弯曲偏移
  const pairCount = new Map<string, number>()
  const pairSeen = new Map<string, number>()
  for (const e of rawEdges) {
    const id = `${e.u}-${e.v}`
    pairCount.set(id, (pairCount.get(id) || 0) + 1)
  }

  const edges: GraphEdge[] = rawEdges.map((e) => {
    const id = `${e.u}-${e.v}`
    const total = pairCount.get(id) || 1
    const idx = pairSeen.get(id) || 0
    pairSeen.set(id, idx + 1)
    const offset = total === 1 ? 0 : (idx - (total - 1) / 2) * 26
    const hl = curFrame.value?.highlightEdgeKey === e.key || e.placedAt === 0
    return {
      ...e,
      isHighlight: hl,
      inComplex: complexRoots.has(find(e.u)),
      curveOffset: offset
    }
  })

  const graphLabel =
    rawEdges.length === 0
      ? '空图'
      : maxCycles === 2
        ? '复杂分量（双环溢出！）'
        : maxCycles === 1
          ? '含单环分量（合法可解）'
          : '全树分量（合法可解）'

  return { edges, maxCycles, graphLabel }
})

function slotY(idx: number) {
  return 44 + idx * 34
}

function edgePath(e: GraphEdge) {
  const x1 = 58
  const y1 = slotY(e.u)
  const x2 = 242
  const y2 = slotY(e.v)
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 + e.curveOffset
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`
}

function edgeLabelPos(e: GraphEdge) {
  const x1 = 58
  const y1 = slotY(e.u)
  const x2 = 242
  const y2 = slotY(e.v)
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 + e.curveOffset * 0.55
  return { x: mx, y: my - 6 }
}

function dotPos(e: GraphEdge) {
  if (e.placedAt === 1) return { x: 74, y: slotY(e.u) + (slotY(e.v) - slotY(e.u)) * 0.08 }
  if (e.placedAt === 2) return { x: 226, y: slotY(e.v) + (slotY(e.u) - slotY(e.v)) * 0.08 }
  return null
}

const quickKeys = [8, 15, 16, 22, 24, 28]
</script>

<template>
  <Widget title="布谷鸟哈希“鸠占鹊巢”与实时 Cuckoo Graph 交互演示器">
    <p class="widget-note">
      当前哈希函数（单表槽数 <i>m</i> = 7，双表总槽数 2<i>m</i> = 14）：<code>{{ currentSpec.label }}</code>。
      左侧展示双表 <i>T</i><sub>1</sub>, <i>T</i><sub>2</sub> 槽位状态，右侧实时绘制二分 <b>Cuckoo Graph</b>（每条边代表一个键，实心圆点标出其当前居住的桶）。
    </p>

    <div class="ctrl">
      <button class="btn" @click="loadPresetChain">预设 1：多步踢出链（树）</button>
      <button class="btn" @click="loadPresetBacktrack">预设 2：单环折返成功（HW10）</button>
      <button class="btn" @click="loadPresetCycle">预设 3：成环冲突触发 Rehash</button>
      <button class="btn" @click="resetAll">清空重置</button>
    </div>

    <div class="ctrl">
      <label>
        键值 k：
        <input v-model="keyInput" type="text" style="width:76px" @keyup.enter="doInsert(false)" />
      </label>
      <button class="btn primary" @click="doInsert(false)">插入（步进）</button>
      <button class="btn" @click="doInsert(true)">插入（自动播）</button>
      <button class="btn" @click="doFind">查找 O(1)</button>
      <button class="btn" @click="doDelete">删除 O(1)</button>
      <button
        class="btn"
        :class="{ primary: floatingAfterCycle !== null || curFrame?.status === 'cycle' }"
        @click="doRehash"
      >
        执行 Rehash
      </button>
    </div>

    <div class="ctrl" style="gap:6px">
      <span class="muted" style="font-size:12.5px">快速填键：</span>
      <button v-for="qk in quickKeys" :key="qk" class="btn quick-btn" @click="keyInput = String(qk)">
        {{ qk }}
      </button>
      <template v-if="frames.length > 1">
        <span style="flex:1" />
        <button class="btn" :disabled="frameIdx <= 0" @click="stepPrev">◀ 上一步</button>
        <button class="btn" :disabled="frameIdx >= frames.length - 1" @click="stepNext">下一步 ▶</button>
        <button class="btn" @click="playing ? stopPlay() : startPlay()">{{ playing ? '暂停' : '自动播放' }}</button>
        <span class="muted" style="font-size:12.5px">{{ frameIdx + 1 }} / {{ frames.length }}</span>
      </template>
    </div>

    <div class="stats">
      <div class="stat"><b>{{ totalKeys }} / {{ 2 * M }}</b><span>当前元素数 n（α = {{ loadFactor }}）</span></div>
      <div class="stat"><b>{{ curFrame ? curFrame.kicks : 0 }}</b><span>本轮踢出步数 kicks</span></div>
      <div class="stat"><b>{{ rehashCount }}</b><span>累计 Rehash 次数</span></div>
      <div class="stat">
        <b :class="graphAnalysis.maxCycles === 2 ? 'bad-c' : 'ok-c'" style="font-size:15px">
          {{ graphAnalysis.graphLabel }}
        </b>
        <span>Cuckoo Graph 拓扑判定</span>
      </div>
    </div>

    <div class="cuckoo-grid">
      <!-- 左侧：双表 T1, T2 -->
      <div class="tables-pane">
        <div class="table-col">
          <div class="table-title">表 T₁（由 h₁ 寻址）</div>
          <div
            v-for="(val, i) in displayT1"
            :key="'t1-' + i"
            class="slot-row"
            :class="{
              active: curFrame?.activeTable === 1 && curFrame?.activeSlot === i,
              cycle: curFrame?.status === 'cycle' && curFrame?.activeTable === 1 && curFrame?.activeSlot === i
            }"
          >
            <span class="slot-idx">[{{ i }}]</span>
            <span class="slot-val" :class="{ empty: val === null }">{{ val === null ? 'EMPTY' : val }}</span>
            <span v-if="val !== null" class="slot-alt">备→T₂[{{ h2(val) }}]</span>
          </div>
        </div>

        <div class="table-col">
          <div class="table-title">表 T₂（由 h₂ 寻址）</div>
          <div
            v-for="(val, i) in displayT2"
            :key="'t2-' + i"
            class="slot-row"
            :class="{
              active: curFrame?.activeTable === 2 && curFrame?.activeSlot === i,
              cycle: curFrame?.status === 'cycle' && curFrame?.activeTable === 2 && curFrame?.activeSlot === i
            }"
          >
            <span class="slot-idx">[{{ i }}]</span>
            <span class="slot-val" :class="{ empty: val === null }">{{ val === null ? 'EMPTY' : val }}</span>
            <span v-if="val !== null" class="slot-alt">备→T₁[{{ h1(val) }}]</span>
          </div>
        </div>
      </div>

      <!-- 右侧：实时 Cuckoo Graph -->
      <div class="graph-pane">
        <div class="table-title">实时 Cuckoo Graph（边 = 键，圆点 = 所在表槽）</div>
        <svg viewBox="0 0 300 282" role="img" aria-label="实时布谷鸟二分图">
          <text x="58" y="20" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--ink-2)">T₁ 槽顶点</text>
          <text x="242" y="20" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--ink-2)">T₂ 槽顶点</text>

          <!-- 连边 -->
          <g v-for="e in graphAnalysis.edges" :key="'e-' + e.key">
            <path
              :d="edgePath(e)"
              fill="none"
              :stroke-dasharray="e.placedAt === 0 ? '5 3' : undefined"
              :style="{
                stroke: e.inComplex ? 'var(--warn)' : e.isHighlight ? 'var(--accent)' : 'var(--prin)',
                strokeWidth: e.isHighlight || e.inComplex ? 2.6 : 1.7,
                opacity: e.isHighlight || e.inComplex ? 1 : 0.78
              }"
            />
            <circle
              v-if="dotPos(e)"
              :cx="dotPos(e)!.x"
              :cy="dotPos(e)!.y"
              r="4.2"
              :style="{
                fill: e.inComplex ? 'var(--warn)' : e.isHighlight ? 'var(--accent)' : 'var(--prin)'
              }"
            />
            <text
              :x="edgeLabelPos(e).x"
              :y="edgeLabelPos(e).y"
              text-anchor="middle"
              font-size="10.5"
              font-weight="700"
              :style="{ fill: e.inComplex ? 'var(--warn)' : e.isHighlight ? 'var(--accent)' : 'var(--ink-2)' }"
            >
              {{ e.key }}{{ e.placedAt === 0 ? '(悬空)' : '' }}
            </text>
          </g>

          <!-- 顶点 -->
          <g v-for="i in M" :key="'v-' + i">
            <circle
              cx="58"
              :cy="slotY(i - 1)"
              r="12"
              :style="{
                fill: curFrame?.activeTable === 1 && curFrame?.activeSlot === i - 1
                  ? 'var(--svg-accent-fill)'
                  : displayT1[i - 1] !== null
                    ? 'var(--svg-ok-fill)'
                    : 'var(--svg-muted-fill)',
                stroke: curFrame?.activeTable === 1 && curFrame?.activeSlot === i - 1
                  ? 'var(--accent)'
                  : displayT1[i - 1] !== null
                    ? 'var(--ex)'
                    : 'var(--svg-node-stroke)',
                strokeWidth: 1.8
              }"
            />
            <text x="58" :y="slotY(i - 1)" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" style="fill:var(--ink)">
              {{ i - 1 }}
            </text>

            <circle
              cx="242"
              :cy="slotY(i - 1)"
              r="12"
              :style="{
                fill: curFrame?.activeTable === 2 && curFrame?.activeSlot === i - 1
                  ? 'var(--svg-accent-fill)'
                  : displayT2[i - 1] !== null
                    ? 'var(--svg-ok-fill)'
                    : 'var(--svg-muted-fill)',
                stroke: curFrame?.activeTable === 2 && curFrame?.activeSlot === i - 1
                  ? 'var(--accent)'
                  : displayT2[i - 1] !== null
                    ? 'var(--ex)'
                    : 'var(--svg-node-stroke)',
                strokeWidth: 1.8
              }"
            />
            <text x="242" :y="slotY(i - 1)" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" style="fill:var(--ink)">
              {{ i - 1 }}
            </text>
          </g>
        </svg>
      </div>
    </div>

    <div class="out prose" style="margin-top:10px">
      <span class="lbl">步骤追踪</span>
      <span :class="{ 'bad-c': curFrame?.status === 'cycle' }">{{ statusMsg }}</span>
    </div>
  </Widget>
</template>

<style scoped>
.quick-btn {
  padding: 3px 9px;
  font-size: 12px;
  font-family: var(--vp-font-family-mono);
}
.cuckoo-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
  gap: 14px;
  margin-top: 12px;
  align-items: start;
}
.tables-pane {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.table-col, .graph-pane {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px;
  background: var(--vp-c-bg);
}
.table-title {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
  margin-bottom: 8px;
  text-align: center;
}
.slot-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  margin-bottom: 4px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--paper);
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  transition: border-color .2s, background .2s;
}
.slot-row:last-child { margin-bottom: 0; }
.slot-row.active {
  background: var(--svg-accent-fill);
  border-color: var(--accent);
}
.slot-row.cycle {
  background: var(--svg-warn-fill);
  border-color: var(--warn);
}
.slot-idx {
  color: var(--ink-3);
  font-size: 11.5px;
  min-width: 24px;
}
.slot-val {
  font-weight: 700;
  color: var(--ink);
  flex: 1;
}
.slot-val.empty {
  font-weight: 400;
  color: var(--ink-3);
  font-size: 11px;
}
.slot-alt {
  font-size: 10.5px;
  color: var(--ink-3);
}
.graph-pane svg {
  width: 100%;
  height: auto;
  display: block;
}
@media (max-width: 720px) {
  .cuckoo-grid { grid-template-columns: 1fr; }
}
</style>
