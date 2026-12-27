// 第 09 讲：有向图 DFS 时间戳、四类边分类与 Tarjan/Kosaraju SCC 交互步进引擎（纯 TS，SSR 安全）

export type VertexColor = 'white' | 'gray' | 'black'
export type EdgeKind = 'unvisited' | 'tree' | 'back' | 'forward' | 'cross'

export interface GraphVertex {
  id: string
  x: number
  y: number
}

export interface GraphEdge {
  id: string
  from: string
  to: string
  /** 二次贝塞尔曲线垂直偏移量，用于错开双向边或避让节点 */
  curve?: number
}

export interface GraphPreset {
  key: string
  name: string
  subtitle: string
  vertices: GraphVertex[]
  edges: GraphEdge[]
  /** 外层 dfsSweep 的遍历顺序 */
  sweepOrder: string[]
}

export interface DfsSccStep {
  index: number
  title: string
  detail: string
  /** 步骤高亮语义 */
  tone: 'info' | 'tree' | 'back' | 'forward' | 'cross' | 'scc' | 'warn'
  activeVertex: string | null
  activeEdgeId: string | null
  clock: number
  color: Record<string, VertexColor>
  d: Record<string, number | null>
  f: Record<string, number | null>
  dfn: Record<string, number | null>
  low: Record<string, number | null>
  edgeKind: Record<string, EdgeKind>
  /** Tarjan 当前栈（底 -> 顶） */
  tarjanStack: string[]
  /** 已弹出的 SCC 列表（按 Tarjan 输出顺序，即缩点 DAG 逆拓扑序） */
  sccs: string[][]
  /** 顶点 -> 所属已确认 SCC 索引（0-based） */
  sccOf: Record<string, number>
  /** DFS 完成顺序（即 Kosaraju Phase 1 压栈顺序） */
  finishOrder: string[]
}

export interface CondensationNode {
  sccIndex: number
  label: string
  members: string[]
  leader: string
  maxFinish: number
  x: number
  y: number
}

export interface CondensationEdge {
  fromScc: number
  toScc: number
}

export interface CondensationGraph {
  nodes: CondensationNode[]
  edges: CondensationEdge[]
  /** 按最大完成时间 f 降序排列的 SCC 索引（即缩点 DAG 拓扑序 / Kosaraju Phase 2 处理序） */
  kosarajuOrder: number[]
}

export const GRAPH_PRESETS: GraphPreset[] = [
  {
    key: 'course-p47',
    name: '课件经典 7 点图（全 4 类边）',
    subtitle: '复现课件 SCC 实例：同时包含树边、后向边、前向边与横叉边，共 3 个 SCC',
    vertices: [
      { id: 'A', x: 145, y: 92 },
      { id: 'D', x: 295, y: 72 },
      { id: 'B', x: 245, y: 196 },
      { id: 'F', x: 92, y: 230 },
      { id: 'G', x: 455, y: 102 },
      { id: 'E', x: 556, y: 214 },
      { id: 'C', x: 392, y: 268 }
    ],
    // 严格按先根序 A D B G E F, C 排布邻接出边顺序
    edges: [
      { id: 'A->D', from: 'A', to: 'D', curve: -10 },
      { id: 'A->B', from: 'A', to: 'B', curve: -18 },
      { id: 'A->F', from: 'A', to: 'F', curve: -18 },
      { id: 'D->B', from: 'D', to: 'B', curve: -18 },
      { id: 'D->G', from: 'D', to: 'G', curve: -12 },
      { id: 'B->A', from: 'B', to: 'A', curve: -18 },
      { id: 'B->D', from: 'B', to: 'D', curve: -18 },
      { id: 'G->E', from: 'G', to: 'E', curve: -20 },
      { id: 'E->G', from: 'E', to: 'G', curve: -20 },
      { id: 'F->A', from: 'F', to: 'A', curve: -18 },
      { id: 'C->B', from: 'C', to: 'B', curve: -8 },
      { id: 'C->A', from: 'C', to: 'A', curve: -22 },
      { id: 'C->F', from: 'C', to: 'F', curve: 32 },
      { id: 'C->E', from: 'C', to: 'E', curve: 12 }
    ],
    sweepOrder: ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  },
  {
    key: 'tarjan-onstack-trap',
    name: '4-SCC onStack 陷阱图',
    subtitle: '单棵 DFS 树内含 4 个 SCC：重点观察横叉边 F→C 指向已出栈顶点时为何不能更新 low[F]',
    vertices: [
      { id: 'A', x: 105, y: 106 },
      { id: 'B', x: 105, y: 236 },
      { id: 'C', x: 315, y: 74 },
      { id: 'D', x: 505, y: 74 },
      { id: 'E', x: 300, y: 248 },
      { id: 'F', x: 446, y: 192 },
      { id: 'G', x: 558, y: 264 }
    ],
    edges: [
      { id: 'A->C', from: 'A', to: 'C', curve: -12 },
      { id: 'A->B', from: 'A', to: 'B', curve: -20 },
      { id: 'A->F', from: 'A', to: 'F', curve: 14 },
      { id: 'C->D', from: 'C', to: 'D', curve: -18 },
      { id: 'D->C', from: 'D', to: 'C', curve: -18 },
      { id: 'B->A', from: 'B', to: 'A', curve: -20 },
      { id: 'B->E', from: 'B', to: 'E', curve: 12 },
      { id: 'E->F', from: 'E', to: 'F', curve: -18 },
      { id: 'E->G', from: 'E', to: 'G', curve: 12 },
      { id: 'F->E', from: 'F', to: 'E', curve: -18 },
      { id: 'F->C', from: 'F', to: 'C', curve: 18 }
    ],
    sweepOrder: ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  }
]

/** 计算预设图的完整 DFS 时间戳 + 四类边 + Tarjan SCC 步进轨迹 */
export function buildDfsSccTrace(preset: GraphPreset): DfsSccStep[] {
  const adj: Record<string, GraphEdge[]> = {}
  for (const v of preset.vertices) adj[v.id] = []
  for (const e of preset.edges) adj[e.from].push(e)

  const color: Record<string, VertexColor> = {}
  const d: Record<string, number | null> = {}
  const f: Record<string, number | null> = {}
  const dfn: Record<string, number | null> = {}
  const low: Record<string, number | null> = {}
  const edgeKind: Record<string, EdgeKind> = {}
  const onStack: Record<string, boolean> = {}
  const sccOf: Record<string, number> = {}
  const tarjanStack: string[] = []
  const sccs: string[][] = []
  const finishOrder: string[] = []

  for (const v of preset.vertices) {
    color[v.id] = 'white'
    d[v.id] = null
    f[v.id] = null
    dfn[v.id] = null
    low[v.id] = null
    onStack[v.id] = false
  }
  for (const e of preset.edges) {
    edgeKind[e.id] = 'unvisited'
  }

  let clock = 0
  let tarjanIdx = 0
  const steps: DfsSccStep[] = []

  const snapshot = (
    title: string,
    detail: string,
    tone: DfsSccStep['tone'],
    activeVertex: string | null,
    activeEdgeId: string | null
  ) => {
    steps.push({
      index: steps.length,
      title,
      detail,
      tone,
      activeVertex,
      activeEdgeId,
      clock,
      color: { ...color },
      d: { ...d },
      f: { ...f },
      dfn: { ...dfn },
      low: { ...low },
      edgeKind: { ...edgeKind },
      tarjanStack: [...tarjanStack],
      sccs: sccs.map(c => [...c]),
      sccOf: { ...sccOf },
      finishOrder: [...finishOrder]
    })
  }

  snapshot(
    '初始状态：全部顶点为白色',
    `按顺序 ${preset.sweepOrder.join(', ')} 扫描图。点击「下一步」逐步追踪 DFS 三色变换、d/f 活跃区间、四类边分类与 Tarjan 栈演化。`,
    'info',
    null,
    null
  )

  const dfs = (u: string) => {
    clock += 1
    tarjanIdx += 1
    color[u] = 'gray'
    d[u] = clock
    dfn[u] = tarjanIdx
    low[u] = tarjanIdx
    tarjanStack.push(u)
    onStack[u] = true

    snapshot(
      `发现顶点 ${u}（白 → 灰），压入 Tarjan 栈`,
      `d[${u}] = ${d[u]}，dfn[${u}] = low[${u}] = ${dfn[u]}；${u} 进入活跃区间并置 onStack[${u}] = true。`,
      'info',
      u,
      null
    )

    for (const e of adj[u]) {
      const w = e.to
      if (color[w] === 'white') {
        edgeKind[e.id] = 'tree'
        snapshot(
          `探索树边 ${u} → ${w}（目标为白色）`,
          `目标 ${w} 尚未发现，判定 ${u} → ${w} 为树边（Tree Edge），递归进入 ${w}。`,
          'tree',
          u,
          e.id
        )
        dfs(w)
        const prevLow = low[u]!
        low[u] = Math.min(prevLow, low[w]!)
        snapshot(
          `从 ${w} 回溯至 ${u}，更新 low[${u}]`,
          `由子树结果 low[${w}] = ${low[w]} 更新 low[${u}] = min(${prevLow}, ${low[w]}) = ${low[u]}。`,
          'info',
          u,
          e.id
        )
      } else if (color[w] === 'gray') {
        edgeKind[e.id] = 'back'
        const prevLow = low[u]!
        low[u] = Math.min(prevLow, dfn[w]!)
        snapshot(
          `发现后向边 ${u} → ${w}（目标为灰色祖先）`,
          `${w} 仍在活跃区间（灰色且 onStack = true），构成有向环！更新 low[${u}] = min(${prevLow}, dfn[${w}]=${dfn[w]}) = ${low[u]}。`,
          'back',
          u,
          e.id
        )
      } else {
        // 目标为黑色：区分前向边 (d[u] < d[w]) 与横叉边 (d[w] < d[u])
        const isForward = d[u]! < d[w]!
        const kind: EdgeKind = isForward ? 'forward' : 'cross'
        edgeKind[e.id] = kind
        if (onStack[w]) {
          const prevLow = low[u]!
          low[u] = Math.min(prevLow, dfn[w]!)
          snapshot(
            `发现${isForward ? '前向边' : '同分量横叉边'} ${u} → ${w}（黑，仍在栈中）`,
            `目标 ${w} 已完成（黑色）且 d[${u}]=${d[u]} ${isForward ? '<' : '>'} d[${w}]=${d[w]}；因 onStack[${w}] = true，用 dfn[${w}]=${dfn[w]} 更新 low[${u}] = ${low[u]}。`,
            kind,
            u,
            e.id
          )
        } else {
          snapshot(
            `发现${isForward ? '前向边' : '横叉边'} ${u} → ${w}（黑，已出栈 —— 跳过更新！）`,
            `目标 ${w} 为黑色且 onStack[${w}] = false（已归属独立 SCC #${sccOf[w] + 1}）。绝不能用 dfn[${w}]=${dfn[w]} 更新 low[${u}]，否则会错误合并不同 SCC！`,
            'warn',
            u,
            e.id
          )
        }
      }
    }

    clock += 1
    color[u] = 'black'
    f[u] = clock
    finishOrder.push(u)

    if (low[u] === dfn[u]) {
      const comp: string[] = []
      const sccIdx = sccs.length
      while (tarjanStack.length > 0) {
        const top = tarjanStack.pop()!
        onStack[top] = false
        sccOf[top] = sccIdx
        comp.push(top)
        if (top === u) break
      }
      sccs.push(comp)
      snapshot(
        `完成 ${u}（灰 → 黑），命中 Leader：弹出 SCC #${sccIdx + 1}`,
        `f[${u}] = ${f[u]}，且 low[${u}] == dfn[${u}] == ${dfn[u]}！${u} 是该强连通分量的 Leader，从 Tarjan 栈顶依次弹出 {${comp.join(', ')}}。`,
        'scc',
        u,
        null
      )
    } else {
      snapshot(
        `完成 ${u}（灰 → 黑），暂留栈中`,
        `f[${u}] = ${f[u]}，但 low[${u}] = ${low[u]} < dfn[${u}] = ${dfn[u]}，说明 ${u} 可达更早的同分量祖先，不是 Leader，留在栈中等待 Leader 统一弹出。`,
        'info',
        u,
        null
      )
    }
  }

  for (const v of preset.sweepOrder) {
    if (color[v] === 'white') {
      dfs(v)
    }
  }

  snapshot(
    `遍历全部结束：共识别 ${sccs.length} 个强连通分量`,
    `完成顺序（Kosaraju 压栈顺序）：${finishOrder.join(' → ')}；其逆序 ${[...finishOrder].reverse().join(' → ')} 即缩点 DAG 拓扑序。可点击上方「SCC 缩点 DAG 视图」查看缩点结果。`,
    'scc',
    null,
    null
  )

  return steps
}

/** 由最终步构造缩点 DAG 布局与 Kosaraju 顺序 */
export function buildCondensationGraph(
  preset: GraphPreset,
  finalStep: DfsSccStep
): CondensationGraph {
  const sccs = finalStep.sccs
  const sccOf = finalStep.sccOf
  const edgeSet = new Set<string>()
  const edges: CondensationEdge[] = []
  const indeg = new Array(sccs.length).fill(0)
  const outAdj: number[][] = sccs.map(() => [])

  for (const e of preset.edges) {
    const a = sccOf[e.from]
    const b = sccOf[e.to]
    if (a !== undefined && b !== undefined && a !== b) {
      const key = `${a}->${b}`
      if (!edgeSet.has(key)) {
        edgeSet.add(key)
        edges.push({ fromScc: a, toScc: b })
        outAdj[a].push(b)
        indeg[b] += 1
      }
    }
  }

  const meta = sccs.map((members, sccIndex) => {
    const leader = members[members.length - 1]
    const maxFinish = Math.max(...members.map(m => finalStep.f[m] ?? 0))
    return { sccIndex, members, leader, maxFinish }
  })

  // 按最大完成时间 f 降序排列 -> 缩点 DAG 合法拓扑序（Kosaraju Phase 2 处理顺序）
  const kosarajuOrder = [...meta]
    .sort((a, b) => b.maxFinish - a.maxFinish)
    .map(m => m.sccIndex)

  // 计算分层拓扑深度（Longest Path Layering）以便从左到右美观排布
  const layer = new Array(sccs.length).fill(0)
  for (const u of kosarajuOrder) {
    for (const v of outAdj[u]) {
      layer[v] = Math.max(layer[v], layer[u] + 1)
    }
  }
  const maxLayer = Math.max(0, ...layer)
  const byLayer: number[][] = Array.from({ length: maxLayer + 1 }, () => [])
  for (const u of kosarajuOrder) byLayer[layer[u]].push(u)

  const nodes: CondensationNode[] = []
  for (let l = 0; l <= maxLayer; l++) {
    const bucket = byLayer[l]
    const x = maxLayer === 0 ? 320 : 110 + (l * 420) / maxLayer
    bucket.forEach((sccIndex, idx) => {
      const y =
        bucket.length === 1
          ? 155
          : 82 + (idx * 146) / (bucket.length - 1)
      const info = meta[sccIndex]
      nodes.push({
        sccIndex,
        label: `SCC #${sccIndex + 1}`,
        members: [...info.members].sort(),
        leader: info.leader,
        maxFinish: info.maxFinish,
        x,
        y
      })
    })
  }

  return { nodes, edges, kosarajuOrder }
}

/** 计算节点间（含弯度）二次贝塞尔曲线路径，端点自动收缩至圆周外缘 */
export function computeEdgeGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curve = 0,
  radius = 22
): { path: string; midX: number; midY: number } {
  const dx = x2 - x1
  const dy = y2 - y1
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  const nx = -uy
  const ny = ux

  const cx = (x1 + x2) / 2 + nx * curve
  const cy = (y1 + y2) / 2 + ny * curve

  const sdx = cx - x1
  const sdy = cy - y1
  const sdist = Math.hypot(sdx, sdy) || 1
  const sx = x1 + (sdx / sdist) * radius
  const sy = y1 + (sdy / sdist) * radius

  const edx = x2 - cx
  const edy = y2 - cy
  const edist = Math.hypot(edx, edy) || 1
  const ex = x2 - (edx / edist) * (radius + 5)
  const ey = y2 - (edy / edist) * (radius + 5)

  // 二次贝塞尔曲线 t=0.5 的中点
  const midX = 0.25 * sx + 0.5 * cx + 0.25 * ex
  const midY = 0.25 * sy + 0.5 * cy + 0.25 * ey

  return {
    path: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    midX,
    midY
  }
}
