// 第 01 讲：Master 定理与递归树诊断核心计算逻辑（纯 TypeScript，SSR 安全）

export interface MasterPreset {
  id: string
  label: string
  formula: string
  a: number
  b: number
  k: number
  p: number
  note: string
}

export interface LevelSummary {
  level: number
  nodesText: string
  subSizeText: string
  nodeCostText: string
  rowWorkRatio: number // 相对于根层工作量的数值比（以 n = b^4 采样）
  rowWorkDisplay: string
}

export interface MasterAnalysis {
  a: number
  b: number
  k: number
  p: number
  criticalExp: number // E = log_b(a)
  criticalExpText: string
  ratio: number // r = a / b^k（每层工作量公比的主项）
  caseCode: 'case1' | 'case2-std' | 'case2-ext' | 'case2-loglog' | 'case2-leaf' | 'case3'
  caseBadge: string
  caseTitle: string
  dominance: '叶子主导' | '各层均衡' | '根层主导'
  regularityOk: boolean
  regularityText: string
  resultComplexity: string
  explanation: string
  standardApplicable: boolean
  levels: LevelSummary[]
  leafCountText: string
  depthText: string
}

export const MASTER_PRESETS: MasterPreset[] = [
  {
    id: 'mergesort',
    label: '归并排序',
    formula: 'T(n) = 2T(n/2) + n',
    a: 2,
    b: 2,
    k: 1,
    p: 0,
    note: '标准 Case 2：E = log₂2 = 1 = k，各层工作量均为 n'
  },
  {
    id: 'bsearch',
    label: '二分查找',
    formula: 'T(n) = T(n/2) + 1',
    a: 1,
    b: 2,
    k: 0,
    p: 0,
    note: '标准 Case 2：E = log₂1 = 0 = k，每层仅 O(1) 工作量'
  },
  {
    id: 'ppt-p38',
    label: '课件 P38 递归树',
    formula: 'T(n) = 3T(n/4) + n²',
    a: 3,
    b: 4,
    k: 2,
    p: 0,
    note: '标准 Case 3：E ≈ 0.792 < 2，公比 3/16 < 1，根层主导'
  },
  {
    id: 'ppt-p44-1',
    label: '课件 P44 例 1',
    formula: 'T(n) = 9T(n/3) + n',
    a: 9,
    b: 3,
    k: 1,
    p: 0,
    note: '标准 Case 1：E = log₃9 = 2 > 1，叶子层 Θ(n²) 主导'
  },
  {
    id: 'ppt-p44-2',
    label: '课件 P44 例 2',
    formula: 'T(n) = T(2n/3) + 1',
    a: 1,
    b: 1.5,
    k: 0,
    p: 0,
    note: '标准 Case 2：b = 3/2，E = 0 = k，复杂度 Θ(log n)'
  },
  {
    id: 'ppt-p44-3',
    label: '课件 P44 例 3',
    formula: 'T(n) = 3T(n/4) + n log n',
    a: 3,
    b: 4,
    k: 1,
    p: 1,
    note: '标准 Case 3：E ≈ 0.792 < 1，3f(n/4) ≤ (3/4)f(n) 满足正则条件'
  },
  {
    id: 'ext-case2',
    label: '扩展 Case 2（反例 1）',
    formula: 'T(n) = 2T(n/2) + n log n',
    a: 2,
    b: 2,
    k: 1,
    p: 1,
    note: '标准主定理不适用（缺多项式间隙 ε），由扩展 Case 2 得 Θ(n log² n)'
  },
  {
    id: 'gap-loglog',
    label: 'Case 2 临界（反例 2）',
    formula: 'T(n) = 2T(n/2) + n / log n',
    a: 2,
    b: 2,
    k: 1,
    p: -1,
    note: 'p = -1 落入调和级数临界点：每层之和化为 n·H(log n) = Θ(n log log n)'
  },
  {
    id: 'strassen',
    label: 'Strassen 矩阵乘',
    formula: 'T(n) = 7T(n/2) + n²',
    a: 7,
    b: 2,
    k: 2,
    p: 0,
    note: '标准 Case 1：E = log₂7 ≈ 2.807 > 2，复杂度 Θ(n^2.807)'
  }
]

export function fmtNum(val: number, digits = 3): string {
  if (Math.abs(val - Math.round(val)) < 1e-6) return String(Math.round(val))
  return Number(val.toFixed(digits)).toString()
}

export function fmtPowerN(exp: number, expLabel?: string): string {
  if (Math.abs(exp) < 1e-6) return '1'
  if (Math.abs(exp - 1) < 1e-6) return 'n'
  if (expLabel) return `n^(${expLabel})`
  return `n^${fmtNum(exp, 2)}`
}

export function fmtFn(k: number, p: number): string {
  const nPart = Math.abs(k) < 1e-6 ? '' : Math.abs(k - 1) < 1e-6 ? 'n' : `n^${fmtNum(k, 2)}`
  if (p === 0) return nPart || '1'
  if (p > 0) {
    const logPart = p === 1 ? 'log n' : `log^${p} n`
    return nPart ? `${nPart} ${logPart}` : logPart
  }
  const absP = Math.abs(p)
  const logPart = absP === 1 ? 'log n' : `log^${absP} n`
  return `${nPart || '1'} / ${logPart}`
}

export function fmtThetaTerm(exp: number, logPow: number, logLog = false, expLabel?: string): string {
  const base = fmtPowerN(exp, expLabel)
  const parts: string[] = []
  if (base !== '1' || (logPow === 0 && !logLog)) parts.push(base)
  if (logPow === 1) parts.push('log n')
  else if (logPow > 1) parts.push(`log^${logPow} n`)
  if (logLog) parts.push('log log n')
  return `Θ(${parts.join(' · ')})`
}

function getExactCriticalLabel(a: number, b: number): string | undefined {
  const e = Math.log(a) / Math.log(b)
  if (Math.abs(e - Math.round(e)) < 1e-6) return undefined
  const bStr = Math.abs(b - 1.5) < 1e-6 ? '3/2' : fmtNum(b, 2)
  return `log_${bStr} ${fmtNum(a, 2)}`
}

export function analyzeMaster(a: number, b: number, k: number, p: number): MasterAnalysis {
  const E = Math.log(a) / Math.log(b)
  const eps = 1e-6
  const exactLabel = getExactCriticalLabel(a, b)
  const criticalExpText = exactLabel ? `${exactLabel} ≈ ${fmtNum(E, 3)}` : fmtNum(E, 3)
  const ratio = a / Math.pow(b, k)
  const bStr = Math.abs(b - 1.5) < 1e-6 ? '3/2' : fmtNum(b, 2)
  const depthText = `log_${bStr} n`
  const leafCountText = fmtPowerN(E, exactLabel)

  // 用采样规模 n = b^5 (至少 64) 估算前 5 层（0..4）以及叶子层的工作量占比
  const depthSample = 4
  const nSample = Math.max(64, Math.pow(b, depthSample + 1))
  const evalFn = (x: number): number => {
    const safeX = Math.max(2, x)
    const lx = Math.log2(safeX)
    return Math.pow(safeX, k) * Math.pow(Math.max(0.5, lx), p)
  }

  const rawWorks: number[] = []
  for (let i = 0; i <= depthSample; i++) {
    const subSize = nSample / Math.pow(b, i)
    const work = Math.pow(a, i) * evalFn(subSize)
    rawWorks.push(work)
  }
  const maxWork = Math.max(...rawWorks, 1e-9)

  const levels: LevelSummary[] = rawWorks.map((w, i) => {
    const nodesText = i === 0 ? '1' : i === 1 ? `${fmtNum(a, 2)}` : `${fmtNum(a, 2)}^${i}`
    const subSizeText = i === 0 ? 'n' : i === 1 ? `n / ${bStr}` : `n / ${bStr}^${i}`
    const nodeCostText = i === 0 ? `f(n)` : i === 1 ? `f(n/${bStr})` : `f(n/${bStr}^${i})`
    const rel = w / rawWorks[0]
    const relStr =
      rel >= 100
        ? `×${rel.toFixed(0)}`
        : rel >= 10
          ? `×${rel.toFixed(1)}`
          : rel >= 0.01
            ? `×${rel.toFixed(2)}`
            : `×${rel.toExponential(1)}`
    return {
      level: i,
      nodesText,
      subSizeText,
      nodeCostText,
      rowWorkRatio: Math.max(0.04, w / maxWork),
      rowWorkDisplay: i === 0 ? '1.00 × f(n)' : `${relStr} f(n)`
    }
  })

  if (E > k + eps) {
    const gap = E - k
    return {
      a,
      b,
      k,
      p,
      criticalExp: E,
      criticalExpText,
      ratio,
      caseCode: 'case1',
      caseBadge: 'Case 1',
      caseTitle: '叶子主导（Leaf-Heavy）',
      dominance: '叶子主导',
      regularityOk: false,
      regularityText: `每层工作量公比 r = a / b^k = ${fmtNum(ratio, 3)} > 1，自顶向下呈几何增长`,
      resultComplexity: fmtThetaTerm(E, 0, false, exactLabel),
      explanation: `临界指数 E = ${fmtNum(E, 3)} 严格大于 k = ${fmtNum(k, 2)}（多项式间隙 ε ≈ ${fmtNum(gap, 3)} > 0），满足 f(n) = O(n^(E - ε))。递归树底层的 ${leafCountText} 个叶子吞没全部上层代价，故总复杂度由叶子层主导。`,
      standardApplicable: true,
      levels,
      leafCountText,
      depthText
    }
  }

  if (k > E + eps) {
    const gap = k - E
    return {
      a,
      b,
      k,
      p,
      criticalExp: E,
      criticalExpText,
      ratio,
      caseCode: 'case3',
      caseBadge: 'Case 3',
      caseTitle: '根层主导（Root-Heavy）',
      dominance: '根层主导',
      regularityOk: true,
      regularityText: `正则条件成立：a·f(n/b) / f(n) → a / b^k = ${fmtNum(ratio, 3)} < 1（存在常数 c < 1）`,
      resultComplexity: `Θ(${fmtFn(k, p)})`,
      explanation: `f(n) = ${fmtFn(k, p)} 的多项式指数 k = ${fmtNum(k, 2)} 严格大于临界指数 E = ${fmtNum(E, 3)}（多项式间隙 ε ≈ ${fmtNum(gap, 3)} > 0），且满足正则条件 a·f(n/b) ≤ c·f(n)。递归树各层工作量以公比 ${fmtNum(ratio, 3)} 衰减，根层工作量 f(n) 占主导。`,
      standardApplicable: true,
      levels,
      leafCountText,
      depthText
    }
  }

  // E == k：细分标准 Case 2 与扩展 Case 2（p = 0, p > 0, p = -1, p < -1）
  if (p === 0) {
    return {
      a,
      b,
      k,
      p,
      criticalExp: E,
      criticalExpText,
      ratio,
      caseCode: 'case2-std',
      caseBadge: 'Case 2（标准）',
      caseTitle: '各层均衡（Balanced）',
      dominance: '各层均衡',
      regularityOk: false,
      regularityText: `每层工作量公比 r = a / b^k = 1，全部 ${depthText} 层贡献完全同阶`,
      resultComplexity: fmtThetaTerm(E, 1, false, exactLabel),
      explanation: `k = E = ${fmtNum(E, 3)} 且 p = 0，满足 f(n) = Θ(n^E)。递归树共有 Θ(log n) 层，每一层的行和均为 Θ(${fmtPowerN(E, exactLabel)})，累加即得 ${fmtThetaTerm(E, 1, false, exactLabel)}。`,
      standardApplicable: true,
      levels,
      leafCountText,
      depthText
    }
  }

  if (p > 0) {
    return {
      a,
      b,
      k,
      p,
      criticalExp: E,
      criticalExpText,
      ratio,
      caseCode: 'case2-ext',
      caseBadge: 'Case 2（扩展 p > 0）',
      caseTitle: '各层近似均衡（对数因子累加）',
      dominance: '各层均衡',
      regularityOk: false,
      regularityText: `f(n) 仅比 n^E 多出 log^${p} n 因子（非多项式级差距），标准 Case 3 不适用！`,
      resultComplexity: fmtThetaTerm(E, p + 1, false, exactLabel),
      explanation: `k = E = ${fmtNum(E, 3)} 但 p = ${p} > 0：f(n) 比 n^E 大，却无法大出任意多项式因子 n^ε，因此标准主定理失效！必须改用扩展主定理（Case 2 推广）：累加 ∑(log n - i)^${p} = Θ(log^${p + 1} n)，得 ${fmtThetaTerm(E, p + 1, false, exactLabel)}。`,
      standardApplicable: false,
      levels,
      leafCountText,
      depthText
    }
  }

  if (p === -1) {
    return {
      a,
      b,
      k,
      p,
      criticalExp: E,
      criticalExpText,
      ratio,
      caseCode: 'case2-loglog',
      caseBadge: 'Case 2 临界（p = -1）',
      caseTitle: '调和级数临界（log log n）',
      dominance: '各层均衡',
      regularityOk: false,
      regularityText: `f(n) 比 n^E 仅小一个 log n 因子（非多项式级差距），标准 Case 1 不适用！`,
      resultComplexity: fmtThetaTerm(E, 0, true, exactLabel),
      explanation: `k = E = ${fmtNum(E, 3)} 且 p = -1：虽然 f(n) = o(n^E)，但不存在 ε > 0 使 f(n) = O(n^(E-ε))，落入标准主定理的 Case 1/2 缝隙。对递归树各层求和得 n^E · ∑(1/j) = n^E · H(log n) = ${fmtThetaTerm(E, 0, true, exactLabel)}。`,
      standardApplicable: false,
      levels,
      leafCountText,
      depthText
    }
  }

  // p <= -2：∑ 1/j^|p| 收敛为常数，叶子层重新主导
  return {
    a,
    b,
    k,
    p,
    criticalExp: E,
    criticalExpText,
    ratio,
    caseCode: 'case2-leaf',
    caseBadge: `扩展 Case 2（p = ${p} < -1）`,
    caseTitle: '对数倒数级数收敛，叶子主导',
    dominance: '叶子主导',
    regularityOk: false,
    regularityText: `p = ${p} < -1，非叶各层和 n^E · ∑(1/j^${Math.abs(p)}) 收敛为 O(n^E)`,
    resultComplexity: fmtThetaTerm(E, 0, false, exactLabel),
    explanation: `虽然 f(n) 仍与 n^E 之间缺少多项式间隙（标准 Case 1 不适用），但由 p-级数收敛性 ∑(1/j^${Math.abs(p)}) < ∞ 可知全部内部层总和不超过 O(n^E)，最终仍由叶子层 ${fmtThetaTerm(E, 0, false, exactLabel)} 主导。`,
    standardApplicable: false,
    levels,
    leafCountText,
    depthText
  }
}
