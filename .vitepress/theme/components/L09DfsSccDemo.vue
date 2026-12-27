<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  GRAPH_PRESETS,
  buildCondensationGraph,
  buildDfsSccTrace,
  computeEdgeGeometry,
  type EdgeKind,
  type VertexColor
} from '../lib/l09'

const presetKey = ref(GRAPH_PRESETS[0].key)
const viewMode = ref<'dfs' | 'condensation'>('dfs')
const stepIdx = ref(0)
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

const preset = computed(
  () => GRAPH_PRESETS.find(p => p.key === presetKey.value) ?? GRAPH_PRESETS[0]
)

const steps = computed(() => buildDfsSccTrace(preset.value))
const current = computed(() => steps.value[Math.min(stepIdx.value, steps.value.length - 1)])
const finalStep = computed(() => steps.value[steps.value.length - 1])
const condensation = computed(() => buildCondensationGraph(preset.value, finalStep.value))

const vertexMap = computed(() => {
  const map: Record<string, { x: number; y: number }> = {}
  for (const v of preset.value.vertices) map[v.id] = { x: v.x, y: v.y }
  return map
})

const condNodeMap = computed(() => {
  const map: Record<number, (typeof condensation.value.nodes)[number]> = {}
  for (const n of condensation.value.nodes) map[n.sccIndex] = n
  return map
})

function stopAuto() {
  playing.value = false
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

function togglePlay() {
  if (playing.value) {
    stopAuto()
    return
  }
  if (viewMode.value !== 'dfs') viewMode.value = 'dfs'
  if (stepIdx.value >= steps.value.length - 1) stepIdx.value = 0
  playing.value = true
  timer = setInterval(() => {
    if (stepIdx.value < steps.value.length - 1) {
      stepIdx.value += 1
    } else {
      stopAuto()
    }
  }, 950)
}

function prevStep() {
  stopAuto()
  if (stepIdx.value > 0) stepIdx.value -= 1
}

function nextStep() {
  stopAuto()
  if (stepIdx.value < steps.value.length - 1) stepIdx.value += 1
}

function resetDemo() {
  stopAuto()
  stepIdx.value = 0
  viewMode.value = 'dfs'
}

function jumpToEnd() {
  stopAuto()
  stepIdx.value = steps.value.length - 1
}

watch(presetKey, () => {
  stopAuto()
  stepIdx.value = 0
})

onBeforeUnmount(() => {
  stopAuto()
})

// 节点填充与描边样式（全部采用 CSS 变量，兼容亮/暗双模式）
function vertexFill(id: string): string {
  const c: VertexColor = current.value.color[id]
  if (c === 'white') return 'var(--svg-node-bg)'
  if (c === 'gray') return 'var(--svg-accent-fill)'
  // 黑色（已完成）：若已弹出 SCC，用清爽完成底色；仍在栈中则用柔和灰蓝底色
  return current.value.sccOf[id] !== undefined ? 'var(--svg-ok-fill)' : 'var(--svg-prin-fill)'
}

function vertexStroke(id: string): string {
  const c: VertexColor = current.value.color[id]
  if (current.value.activeVertex === id) return 'var(--accent)'
  if (c === 'white') return 'var(--svg-node-stroke)'
  if (c === 'gray') return 'var(--accent)'
  return current.value.sccOf[id] !== undefined ? 'var(--ex)' : 'var(--prin)'
}

function edgeColor(kind: EdgeKind, isActive: boolean): string {
  if (isActive && kind === 'unvisited') return 'var(--accent)'
  switch (kind) {
    case 'tree':
      return 'var(--thm)'
    case 'back':
      return 'var(--warn)'
    case 'forward':
      return 'var(--ex)'
    case 'cross':
      return 'var(--exam)'
    default:
      return 'var(--svg-edge)'
  }
}

function edgeMarker(kind: EdgeKind): string {
  switch (kind) {
    case 'tree':
      return 'url(#l09-demo-arr-tree)'
    case 'back':
      return 'url(#l09-demo-arr-back)'
    case 'forward':
      return 'url(#l09-demo-arr-forward)'
    case 'cross':
      return 'url(#l09-demo-arr-cross)'
    default:
      return 'url(#l09-demo-arr-unvisited)'
  }
}

function edgeDash(kind: EdgeKind): string | undefined {
  if (kind === 'back') return '6 4'
  if (kind === 'forward') return '9 3 2 3'
  if (kind === 'cross') return '3 4'
  return undefined
}

const edgeKindCounts = computed(() => {
  const counts = { tree: 0, back: 0, forward: 0, cross: 0 }
  for (const k of Object.values(current.value.edgeKind)) {
    if (k !== 'unvisited') counts[k] += 1
  }
  return counts
})

const renderedEdges = computed(() =>
  preset.value.edges.map(e => {
    const p1 = vertexMap.value[e.from]
    const p2 = vertexMap.value[e.to]
    const geom = computeEdgeGeometry(p1.x, p1.y, p2.x, p2.y, e.curve ?? 0, 22)
    const kind = current.value.edgeKind[e.id]
    const isActive = current.value.activeEdgeId === e.id
    return { ...e, ...geom, kind, isActive }
  })
)

const renderedCondEdges = computed(() =>
  condensation.value.edges.map(e => {
    const n1 = condNodeMap.value[e.fromScc]
    const n2 = condNodeMap.value[e.toScc]
    const dx = n2.x - n1.x
    const dy = n2.y - n1.y
    const spanLayers = Math.abs(dx) > 250
    // 若跨越多层，向上拱起二次贝塞尔曲线避开中间层节点
    const cx = (n1.x + n2.x) / 2
    const cy = spanLayers ? Math.min(n1.y, n2.y) - 68 : (n1.y + n2.y) / 2
    const rectEdgePoint = (nx: number, ny: number, tx: number, ty: number, pad = 0) => {
      const vx = tx - nx
      const vy = ty - ny
      const hw = 58 + pad
      const hh = 28 + pad
      const t = Math.min(
        Math.abs(vx) > 1e-4 ? hw / Math.abs(vx) : Infinity,
        Math.abs(vy) > 1e-4 ? hh / Math.abs(vy) : Infinity
      )
      return { x: nx + vx * t, y: ny + vy * t }
    }
    const start = rectEdgePoint(n1.x, n1.y, cx, cy, 1)
    const end = rectEdgePoint(n2.x, n2.y, cx, cy, 5)
    return {
      key: `${e.fromScc}->${e.toScc}`,
      path: spanLayers
        ? `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
        : `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
    }
  })
)

function edgeShortLabel(kind: EdgeKind): string {
  if (kind === 'tree') return 'T'
  if (kind === 'back') return 'B'
  if (kind === 'forward') return 'F'
  if (kind === 'cross') return 'C'
  return ''
}
</script>

<template>
  <Widget title="有向图 DFS 四类边与 Tarjan / Kosaraju SCC 步进演示">
    <p class="widget-note">
      {{ preset.subtitle }}。点击「下一步」可同步追踪顶点三色（白 / 灰 / 黑）、活跃区间 <code>d/f</code>、四类边分类、Tarjan <code>dfn/low</code> 与栈变化，或一键切换查看最终 SCC 缩点 DAG。
    </p>

    <div class="ctrl">
      <div class="seg" role="tablist" aria-label="选择示例图">
        <button
          v-for="p in GRAPH_PRESETS"
          :key="p.key"
          type="button"
          :class="{ on: presetKey === p.key }"
          @click="presetKey = p.key"
        >
          {{ p.name }}
        </button>
      </div>

      <div class="seg" role="tablist" aria-label="切换视图">
        <button
          type="button"
          :class="{ on: viewMode === 'dfs' }"
          @click="viewMode = 'dfs'"
        >
          DFS 与 Tarjan 步进
        </button>
        <button
          type="button"
          :class="{ on: viewMode === 'condensation' }"
          @click="stopAuto(); viewMode = 'condensation'"
        >
          SCC 缩点 DAG 视图
        </button>
      </div>
    </div>

    <div v-if="viewMode === 'dfs'" class="ctrl">
      <button type="button" class="btn" :disabled="stepIdx === 0" @click="prevStep">上一步</button>
      <button type="button" class="btn primary" :disabled="stepIdx >= steps.length - 1" @click="nextStep">
        下一步
      </button>
      <button type="button" class="btn" @click="togglePlay">
        {{ playing ? '暂停自动' : '自动播放' }}
      </button>
      <button type="button" class="btn" @click="jumpToEnd">跳至完成</button>
      <button type="button" class="btn" @click="resetDemo">重置</button>
      <label class="step-slider">
        <span>步骤 {{ stepIdx }} / {{ steps.length - 1 }}</span>
        <input
          v-model.number="stepIdx"
          type="range"
          :min="0"
          :max="steps.length - 1"
          @input="stopAuto"
        />
      </label>
    </div>

    <!-- 主 SVG 视图：DFS 步进 -->
    <div v-if="viewMode === 'dfs'" class="demo-canvas">
      <svg viewBox="0 0 640 326" role="img" aria-label="有向图 DFS 与 Tarjan SCC 动态步进画布">
        <defs>
          <marker id="l09-demo-arr-unvisited" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,1.5 L9,5 L0,8.5 z" style="fill:var(--svg-edge)" />
          </marker>
          <marker id="l09-demo-arr-tree" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M0,1.5 L9,5 L0,8.5 z" style="fill:var(--thm)" />
          </marker>
          <marker id="l09-demo-arr-back" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M0,1.5 L9,5 L0,8.5 z" style="fill:var(--warn)" />
          </marker>
          <marker id="l09-demo-arr-forward" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M0,1.5 L9,5 L0,8.5 z" style="fill:var(--ex)" />
          </marker>
          <marker id="l09-demo-arr-cross" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M0,1.5 L9,5 L0,8.5 z" style="fill:var(--exam)" />
          </marker>
        </defs>

        <!-- 边渲染 -->
        <g v-for="e in renderedEdges" :key="e.id">
          <path
            :d="e.path"
            fill="none"
            :style="{
              stroke: edgeColor(e.kind, e.isActive),
              strokeWidth: e.isActive ? 3.2 : e.kind === 'unvisited' ? 1.5 : 2.2,
              opacity: e.kind === 'unvisited' && !e.isActive ? 0.52 : 1
            }"
            :stroke-dasharray="edgeDash(e.kind)"
            :marker-end="edgeMarker(e.kind)"
          />
          <g v-if="e.kind !== 'unvisited'">
            <circle
              :cx="e.midX"
              :cy="e.midY"
              r="8.5"
              style="fill:var(--diagram-bg); stroke:var(--line); stroke-width:1"
            />
            <text
              :x="e.midX"
              :y="e.midY"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="10"
              font-weight="700"
              :style="{ fill: edgeColor(e.kind, e.isActive) }"
            >
              {{ edgeShortLabel(e.kind) }}
            </text>
          </g>
        </g>

        <!-- 顶点渲染 -->
        <g v-for="v in preset.vertices" :key="v.id">
          <!-- 当前焦点外圈 -->
          <circle
            v-if="current.activeVertex === v.id"
            :cx="v.x"
            :cy="v.y"
            r="27"
            fill="none"
            style="stroke:var(--accent); stroke-width:2; stroke-dasharray:4 3; opacity:0.85"
          />
          <circle
            :cx="v.x"
            :cy="v.y"
            r="21"
            :style="{
              fill: vertexFill(v.id),
              stroke: vertexStroke(v.id),
              strokeWidth: current.activeVertex === v.id ? 2.8 : 2
            }"
          />
          <!-- 顶点名称 -->
          <text
            :x="v.x"
            :y="v.y - 3"
            text-anchor="middle"
            dominant-baseline="central"
            font-size="14"
            font-weight="700"
            style="fill:var(--ink)"
          >
            {{ v.id }}
          </text>
          <!-- 节点内小字：d/f 时间戳 -->
          <text
            :x="v.x"
            :y="v.y + 11"
            text-anchor="middle"
            dominant-baseline="central"
            font-size="9.5"
            font-weight="600"
            style="fill:var(--ink-2)"
          >
            {{ current.d[v.id] ?? '·' }}/{{ current.f[v.id] ?? '·' }}
          </text>
          <!-- 节点上方标注：dfn / low -->
          <text
            v-if="current.dfn[v.id] !== null"
            :x="v.x"
            :y="v.y - 29"
            text-anchor="middle"
            font-size="10.5"
            font-weight="650"
            :style="{
              fill:
                current.low[v.id] === current.dfn[v.id] && current.color[v.id] === 'black'
                  ? 'var(--ex)'
                  : 'var(--ink-2)'
            }"
          >
            dfn={{ current.dfn[v.id] }} low={{ current.low[v.id] }}
          </text>
          <!-- 已归属 SCC 小徽标 -->
          <text
            v-if="current.sccOf[v.id] !== undefined"
            :x="v.x"
            :y="v.y + 33"
            text-anchor="middle"
            font-size="10"
            font-weight="700"
            style="fill:var(--ex)"
          >
            SCC#{{ current.sccOf[v.id] + 1 }}
          </text>
        </g>

        <!-- 底部图例（宽松居中，两侧留足安全边距） -->
        <g transform="translate(14, 310)">
          <circle cx="6" cy="0" r="5" style="fill:var(--svg-node-bg); stroke:var(--svg-node-stroke); stroke-width:1.5" />
          <text x="15" y="4" font-size="10.5" style="fill:var(--ink-2)">白(未访)</text>
          <circle cx="72" cy="0" r="5" style="fill:var(--svg-accent-fill); stroke:var(--accent); stroke-width:1.5" />
          <text x="81" y="4" font-size="10.5" style="fill:var(--ink-2)">灰(活跃)</text>
          <circle cx="138" cy="0" r="5" style="fill:var(--svg-ok-fill); stroke:var(--ex); stroke-width:1.5" />
          <text x="147" y="4" font-size="10.5" style="fill:var(--ink-2)">黑(完成)</text>

          <line x1="214" y1="0" x2="234" y2="0" style="stroke:var(--thm); stroke-width:2.2" />
          <text x="239" y="4" font-size="10.5" style="fill:var(--thm)">T 树边({{ edgeKindCounts.tree }})</text>

          <line x1="312" y1="0" x2="332" y2="0" style="stroke:var(--warn); stroke-width:2.2" stroke-dasharray="5 3" />
          <text x="337" y="4" font-size="10.5" style="fill:var(--warn)">B 后向({{ edgeKindCounts.back }})</text>

          <line x1="412" y1="0" x2="432" y2="0" style="stroke:var(--ex); stroke-width:2.2" stroke-dasharray="7 2 2 2" />
          <text x="437" y="4" font-size="10.5" style="fill:var(--ex)">F 前向({{ edgeKindCounts.forward }})</text>

          <line x1="512" y1="0" x2="532" y2="0" style="stroke:var(--exam); stroke-width:2.2" stroke-dasharray="3 3" />
          <text x="537" y="4" font-size="10.5" style="fill:var(--exam)">C 横叉({{ edgeKindCounts.cross }})</text>
        </g>
      </svg>
    </div>

    <!-- 切换视图：SCC 缩点 DAG -->
    <div v-else class="demo-canvas">
      <svg viewBox="0 0 640 278" role="img" aria-label="强连通分量缩点 DAG 示意图">
        <defs>
          <marker id="l09-demo-cond-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1.5 L9,5 L0,8.5 z" style="fill:var(--accent)" />
          </marker>
        </defs>
        <text x="320" y="24" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--ink-2)">
          缩点图 G↓ 必为 DAG（左侧最大完成时间 f 更大 → 沿原图边严格递减，反图 Gᵀ 中恰为出度 0 的汇点）
        </text>
        <path
          v-for="ce in renderedCondEdges"
          :key="ce.key"
          :d="ce.path"
          fill="none"
          style="stroke:var(--accent); stroke-width:2.4"
          marker-end="url(#l09-demo-cond-arr)"
        />
        <g v-for="node in condensation.nodes" :key="node.sccIndex">
          <rect
            :x="node.x - 58"
            :y="node.y - 28"
            width="116"
            height="56"
            rx="16"
            style="fill:var(--svg-ok-fill); stroke:var(--ex); stroke-width:2"
          />
          <text
            :x="node.x"
            :y="node.y - 8"
            text-anchor="middle"
            font-size="12.5"
            font-weight="700"
            style="fill:var(--ink)"
          >
            {{ node.label }}: {{ '{' + node.members.join(', ') + '}' }}
          </text>
          <text
            :x="node.x"
            :y="node.y + 12"
            text-anchor="middle"
            font-size="11"
            style="fill:var(--ink-2)"
          >
            Leader {{ node.leader }} · max f = {{ node.maxFinish }}
          </text>
        </g>
        <text x="320" y="262" text-anchor="middle" font-size="11.5" style="fill:var(--ink-3)">
          Kosaraju Phase 2（反图 Gᵀ 按原图 f 降序）剥离顺序：
          {{ condensation.kosarajuOrder.map(i => `SCC#${i + 1}`).join(' → ') }}
          （恰为 Tarjan 弹栈顺序的逆序）
        </text>
      </svg>
    </div>

    <!-- 步骤讲解区 -->
    <div v-if="viewMode === 'dfs'" class="out prose step-log" :class="'tone-' + current.tone">
      <span class="lbl">当前动作（时钟 time = {{ current.clock }}）</span>
      <strong>{{ current.title }}</strong>：{{ current.detail }}
    </div>

    <!-- 栈状态与已弹出 SCC 状态栏 -->
    <div v-if="viewMode === 'dfs'" class="state-grid">
      <div class="state-box">
        <div class="state-h">Tarjan 栈 S（底 → 顶，onStack = true）</div>
        <div class="stack-row">
          <span v-if="current.tarjanStack.length === 0" class="muted" style="font-size:13px">（空栈）</span>
          <span
            v-for="v in current.tarjanStack"
            :key="v"
            class="cell"
            :class="{ on: v === current.activeVertex, mark: current.color[v] === 'black' }"
          >
            {{ v }}
            <small>{{ current.dfn[v] }}/{{ current.low[v] }}</small>
          </span>
        </div>
      </div>

      <div class="state-box">
        <div class="state-h">已提取强连通分量（SCC）</div>
        <div class="scc-list">
          <span v-if="current.sccs.length === 0" class="muted" style="font-size:13px">尚未遇到 Leader 出栈</span>
          <span v-for="(comp, idx) in current.sccs" :key="idx" class="scc-pill">
            SCC #{{ idx + 1 }} = {{ '{' + comp.join(', ') + '}' }}
          </span>
        </div>
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.demo-canvas {
  background: var(--diagram-bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
  margin: 10px 0 12px;
  overflow-x: auto;
}
.demo-canvas svg {
  display: block;
  width: 100%;
  max-width: 640px;
  height: auto;
  margin: 0 auto;
}
.step-slider {
  margin-left: auto;
  font-size: 13px;
}
.step-log {
  margin-bottom: 12px;
  border-left: 4px solid var(--accent);
}
.step-log.tone-tree { border-left-color: var(--thm); }
.step-log.tone-back { border-left-color: var(--warn); }
.step-log.tone-forward { border-left-color: var(--ex); }
.step-log.tone-cross { border-left-color: var(--exam); }
.step-log.tone-scc { border-left-color: var(--ex); background: var(--ex-bg); }
.step-log.tone-warn { border-left-color: var(--warn); background: var(--warn-bg); }

.state-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.state-box {
  background: var(--vp-c-bg);
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 9px 12px;
}
.state-h {
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-3);
  margin-bottom: 8px;
}
.stack-row,
.scc-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  min-height: 36px;
}
.scc-pill {
  font: 600 12.5px var(--vp-font-family-mono);
  color: var(--ex);
  background: var(--ex-bg);
  border: 1px solid color-mix(in srgb, var(--ex) 30%, transparent);
  padding: 3px 9px;
  border-radius: 99px;
}
@media (max-width: 640px) {
  .state-grid {
    grid-template-columns: 1fr;
  }
  .step-slider {
    margin-left: 0;
  }
}
</style>
