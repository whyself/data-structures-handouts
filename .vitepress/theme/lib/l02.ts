// 第 02 讲：带缩减的 Array Doubling 摊销模拟引擎（纯 TypeScript，SSR 安全）

export type TablePolicy = 'quarter' | 'half-thrash' | 'grow-only-3x'

export interface StepRecord {
  step: number
  op: 'init' | 'push' | 'pop'
  event: 'none' | 'expand' | 'shrink'
  nBefore: number
  mBefore: number
  nAfter: number
  mAfter: number
  actualCost: number // c_i
  phiBefore: number
  phiAfter: number
  deltaPhi: number
  amortizedCost: number // \hat{c}_i = c_i + \Delta\Phi
  cumActual: number
  cumAmortized: number
  note: string
}

export interface SimState {
  policy: TablePolicy
  n: number
  m: number
  steps: StepRecord[]
}

export function calcPotential(policy: TablePolicy, n: number, m: number): number {
  if (m === 0 || n === 0) {
    if (policy === 'grow-only-3x') return 0
    return m === 0 ? 0 : m / 2
  }
  if (policy === 'grow-only-3x') {
    // HW5 任意倍率 N=3：Φ = max(0, (3n - m) / 2)
    return Math.max(0, (3 * n - m) / 2)
  }
  // 标准 CLRS 分段 V 形势能：Φ(n, m) = max(2n - m, m/2 - n)
  return n * 2 >= m ? 2 * n - m : m / 2 - n
}

export function createInitialState(policy: TablePolicy): SimState {
  // 初始状态：m = 1, n = 0，规定 Φ_0 = 0（首次写入进入 m=1,n=1）
  const initStep: StepRecord = {
    step: 0,
    op: 'init',
    event: 'none',
    nBefore: 0,
    mBefore: 0,
    nAfter: 0,
    mAfter: 0,
    actualCost: 0,
    phiBefore: 0,
    phiAfter: 0,
    deltaPhi: 0,
    amortizedCost: 0,
    cumActual: 0,
    cumAmortized: 0,
    note: '初始空表（n = 0, m = 0, Φ₀ = 0）'
  }
  return {
    policy,
    n: 0,
    m: 0,
    steps: [initStep]
  }
}

export function stepPush(state: SimState): SimState {
  const prev = state.steps[state.steps.length - 1]
  const nBefore = state.n
  const mBefore = state.m
  const phiBefore = prev.phiAfter

  let mAfter = mBefore
  let event: 'none' | 'expand' | 'shrink' = 'none'
  let actualCost = 1
  let note = ''

  if (mBefore === 0) {
    mAfter = 1
    actualCost = 1
    note = '首次分配容量 m = 1 并写入第 1 个元素'
  } else if (nBefore === mBefore) {
    const factor = state.policy === 'grow-only-3x' ? 3 : 2
    mAfter = mBefore * factor
    event = 'expand'
    actualCost = nBefore + 1 // 复制 nBefore 个老元素 + 写入新元素
    note = `满表扩容 ${mBefore} → ${mAfter}（复制 ${nBefore} 项 + 插入 1 项）`
  } else {
    note = `直接尾部插入（槽位 ${nBefore}）`
  }

  const nAfter = nBefore + 1
  const phiAfter = calcPotential(state.policy, nAfter, mAfter)
  const deltaPhi = phiAfter - phiBefore
  const amortizedCost = actualCost + deltaPhi

  const record: StepRecord = {
    step: prev.step + 1,
    op: 'push',
    event,
    nBefore,
    mBefore,
    nAfter,
    mAfter,
    actualCost,
    phiBefore,
    phiAfter,
    deltaPhi,
    amortizedCost,
    cumActual: prev.cumActual + actualCost,
    cumAmortized: prev.cumAmortized + amortizedCost,
    note
  }

  return {
    policy: state.policy,
    n: nAfter,
    m: mAfter,
    steps: [...state.steps, record]
  }
}

export function stepPop(state: SimState): SimState {
  if (state.n <= 0) return state
  const prev = state.steps[state.steps.length - 1]
  const nBefore = state.n
  const mBefore = state.m
  const phiBefore = prev.phiAfter

  const nAfter = nBefore - 1
  let mAfter = mBefore
  let event: 'none' | 'expand' | 'shrink' = 'none'
  let actualCost = 1
  let note = ''

  if (nAfter === 0) {
    if (state.policy !== 'grow-only-3x') {
      mAfter = 0
      note = '删除最后 1 个元素，表清空回初始态（m → 0）'
    } else {
      note = '删除最后 1 个元素（仅扩容模式不缩容）'
    }
  } else if (state.policy === 'quarter') {
    // CLRS / HW5 标准：删除后装载因子跌至 <= 1/4 且 m >= 2 时，容量减半至 m/2
    if (mBefore >= 2 && nAfter * 4 <= mBefore) {
      mAfter = Math.max(1, Math.floor(mBefore / 2))
      event = 'shrink'
      actualCost = 1 + nAfter // 删除 1 + 复制剩余 nAfter 个元素
      note = `α 降至 ${nAfter}/${mBefore} ≤ 1/4，缩容 ${mBefore} → ${mAfter}（复制 ${nAfter} 项）`
    } else {
      note = `直接尾部弹出（剩余 ${nAfter}/${mBefore}）`
    }
  } else if (state.policy === 'half-thrash') {
    // 反例策略：删除后装载因子跌破 1/2（n' < m/2）立即缩容至 m/2
    if (mBefore >= 2 && nAfter * 2 < mBefore) {
      mAfter = Math.max(1, Math.floor(mBefore / 2))
      event = 'shrink'
      actualCost = 1 + nAfter
      note = `⚠ α 跌破 1/2，立即缩容 ${mBefore} → ${mAfter}（触发搬迁 ${nAfter} 项！）`
    } else {
      note = `直接尾部弹出（剩余 ${nAfter}/${mBefore}）`
    }
  } else {
    note = `直接尾部弹出（仅扩容模式不缩容，剩余 ${nAfter}/${mBefore}）`
  }

  const phiAfter = calcPotential(state.policy, nAfter, mAfter)
  const deltaPhi = phiAfter - phiBefore
  const amortizedCost = actualCost + deltaPhi

  const record: StepRecord = {
    step: prev.step + 1,
    op: 'pop',
    event,
    nBefore,
    mBefore,
    nAfter,
    mAfter,
    actualCost,
    phiBefore,
    phiAfter,
    deltaPhi,
    amortizedCost,
    cumActual: prev.cumActual + actualCost,
    cumAmortized: prev.cumAmortized + amortizedCost,
    note
  }

  return {
    policy: state.policy,
    n: nAfter,
    m: mAfter,
    steps: [...state.steps, record]
  }
}

export function runThrashDemo(policy: TablePolicy): SimState {
  // 先连续 Push 8 次达到满载 (n=8, m=8)，然后反复在临界边界执行：
  // Push (9/16) -> Pop (8/16) -> Pop (7/16 -> 1/2模式下立刻缩到7/8！) -> Push (8/8) -> Push (9/16 立刻扩到16！) ...
  let s = createInitialState(policy)
  for (let i = 0; i < 8; i++) s = stepPush(s)
  for (let round = 0; round < 4; round++) {
    s = stepPush(s) // 8 -> 9 (扩到 16)
    s = stepPop(s)  // 9 -> 8
    s = stepPop(s)  // 8 -> 7 (1/2 策略立刻缩容到 8，搬迁 7 项！1/4 策略稳如泰山)
    s = stepPush(s) // 7 -> 8
  }
  return s
}

export function formatNum(x: number): string {
  if (Math.abs(x - Math.round(x)) < 1e-6) return String(Math.round(x))
  return x.toFixed(1)
}
