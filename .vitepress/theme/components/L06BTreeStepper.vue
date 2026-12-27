<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  buildLeftBorrowAndShrinkPreset,
  buildOrder4Preset,
  buildPptDeletePreset,
  buildPptInsertPreset,
  cloneTree,
  countKeys,
  countNodes,
  deleteWithSteps,
  insertWithSteps,
  treeHeight,
  type BNode,
  type BTreeStep,
  type HighlightKind
} from '../lib/l06'

type PresetKey = 'ppt-ins' | 'ppt-del' | 'shrink' | 'order4'

const preset = ref<PresetKey>('ppt-ins')
const order = ref<number>(3)
const steps = ref<BTreeStep[]>([])
const stepIdx = ref<number>(0)
const inputVal = ref<string>('')
const feedback = ref<string>('')

function loadPreset(p: PresetKey) {
  preset.value = p
  feedback.value = ''
  const data =
    p === 'ppt-ins'
      ? buildPptInsertPreset()
      : p === 'ppt-del'
        ? buildPptDeletePreset()
        : p === 'shrink'
          ? buildLeftBorrowAndShrinkPreset()
          : buildOrder4Preset()
  order.value = data.order
  steps.value = data.steps
  stepIdx.value = 0
}

// 初始加载课件 P13 经典 3 阶插入序列
loadPreset('ppt-ins')

const curStep = computed<BTreeStep>(() => steps.value[stepIdx.value] ?? steps.value[0])
const curRoot = computed<BNode | null>(() => curStep.value?.root ?? null)

const minKeys = computed(() => Math.ceil(order.value / 2) - 1)
const maxKeys = computed(() => order.value - 1)
const totalKeys = computed(() => countKeys(curRoot.value))
const totalNodes = computed(() => countNodes(curRoot.value))
const height = computed(() => treeHeight(curRoot.value))

function prevStep() {
  if (stepIdx.value > 0) stepIdx.value--
}

function nextStep() {
  if (stepIdx.value < steps.value.length - 1) stepIdx.value++
}

function jumpEnd() {
  stepIdx.value = Math.max(0, steps.value.length - 1)
}

function runCustom(op: 'insert' | 'delete') {
  const raw = inputVal.value.trim()
  const val = Number.parseInt(raw, 10)
  if (!Number.isFinite(val) || !/^-?\d+$/.test(raw) || val < -999 || val > 9999) {
    feedback.value = '请输入 -999 到 9999 之间的整数关键码。'
    return
  }
  feedback.value = ''
  const baseRoot = cloneTree(curRoot.value)
  const baseSnap: BTreeStep = {
    title: `操作前状态（准备${op === 'insert' ? '插入' : '删除'} ${val}）`,
    tag: `${order.value} 阶自由演练`,
    desc: `从当前树状态出发，单步执行 ${op === 'insert' ? 'Insert' : 'Delete'}(${val})。`,
    root: cloneTree(baseRoot),
    highlightNodes: {},
    highlightKeys: {},
    ioNote: `非根节点键数约束 [${minKeys.value}, ${maxKeys.value}]`
  }
  const res =
    op === 'insert'
      ? insertWithSteps(baseRoot, order.value, val)
      : deleteWithSteps(baseRoot, order.value, val)
  steps.value = [baseSnap, ...res.steps]
  stepIdx.value = 1
  inputVal.value = ''
}

function switchCustomOrder(m: 3 | 4) {
  order.value = m
  feedback.value = ''
  steps.value = [
    {
      title: `已清空为 ${m} 阶空 B 树（每非根节点 ${Math.ceil(m / 2) - 1}~${m - 1} 键）`,
      tag: `${m} 阶自由演练`,
      desc: '请在上方输入整数并点击「插入」或「删除」，即可观看每一步分裂、借键、合并与升降高过程。',
      root: null,
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '等待输入关键码'
    }
  ]
  stepIdx.value = 0
}

// ============ B 树 SVG 自动层级布局 ============
interface PositionedNode {
  node: BNode
  x: number
  y: number
  w: number
}
interface PositionedEdge {
  x1: number
  y1: number
  x2: number
  y2: number
}

const KEY_W = 34
const NODE_H = 32
const LEVEL_GAP = 68
const H_GAP = 16

function nodeBoxWidth(node: BNode): number {
  return Math.max(1, node.keys.length) * KEY_W + 6
}

function subtreeWidth(node: BNode): number {
  const selfW = nodeBoxWidth(node)
  if (node.children.length === 0) return selfW
  const childrenW =
    node.children.reduce((acc, c) => acc + subtreeWidth(c), 0) +
    H_GAP * (node.children.length - 1)
  return Math.max(selfW, childrenW)
}

const layout = computed(() => {
  const root = curRoot.value
  if (!root) {
    return { viewW: 620, viewH: 140, nodes: [] as PositionedNode[], edges: [] as PositionedEdge[] }
  }
  const nodes: PositionedNode[] = []
  const edges: PositionedEdge[] = []
  const totalW = subtreeWidth(root)
  const padX = 28
  const padTop = 34
  const viewW = Math.max(620, totalW + padX * 2)
  const startX = (viewW - totalW) / 2

  function place(node: BNode, left: number, depth: number): PositionedNode {
    const sw = subtreeWidth(node)
    const w = nodeBoxWidth(node)
    const x = left + sw / 2
    const y = padTop + depth * LEVEL_GAP
    const placed: PositionedNode = { node, x, y, w }
    nodes.push(placed)

    if (node.children.length > 0) {
      const childTotalW =
        node.children.reduce((acc, c) => acc + subtreeWidth(c), 0) +
        H_GAP * (node.children.length - 1)
      let cursor = x - childTotalW / 2
      const slotCount = Math.max(1, node.children.length - 1)
      const innerLeft = x - w / 2 + 3
      const innerW = w - 6
      node.children.forEach((child, idx) => {
        const cw = subtreeWidth(child)
        const cPlaced = place(child, cursor, depth + 1)
        const px =
          node.children.length === 1
            ? x
            : innerLeft + (innerW * idx) / slotCount
        edges.push({
          x1: px,
          y1: y + NODE_H / 2,
          x2: cPlaced.x,
          y2: cPlaced.y - NODE_H / 2
        })
        cursor += cw + H_GAP
      })
    }
    return placed
  }

  place(root, startX, 0)
  const h = treeHeight(root)
  const viewH = Math.max(175, padTop + (h - 1) * LEVEL_GAP + NODE_H + 34)
  return { viewW, viewH, nodes, edges }
})

function strokeFor(kind?: HighlightKind): string {
  if (kind === 'warn') return 'var(--warn)'
  if (kind === 'ok') return 'var(--ex)'
  if (kind === 'borrow') return 'var(--prin)'
  if (kind === 'accent') return 'var(--accent)'
  return 'var(--svg-node-stroke)'
}

function fillFor(kind?: HighlightKind): string {
  if (kind === 'warn') return 'var(--svg-warn-fill)'
  if (kind === 'ok') return 'var(--svg-ok-fill)'
  if (kind === 'borrow') return 'var(--svg-prin-fill)'
  if (kind === 'accent') return 'var(--svg-accent-fill)'
  return 'var(--svg-node-bg)'
}
</script>

<template>
  <Widget title="B 树插入分裂与删除借键 / 合并交互步进演示器">
    <p class="widget-note">
      严格对齐本课 <b>m 阶 B 树</b>口径（非根节点键数 ∈ [⌈m/2⌉ − 1, m − 1]）。可单步回放课件经典序列，或随时在当前树上输入任意整数键体验分裂、借键、合并与根升降高！
    </p>

    <!-- 预设场景选择 -->
    <div class="ctrl">
      <div class="seg" role="tablist" aria-label="B 树预设场景">
        <button type="button" :class="{ on: preset === 'ppt-ins' }" @click="loadPreset('ppt-ins')">
          3 阶·课件插入分裂
        </button>
        <button type="button" :class="{ on: preset === 'ppt-del' }" @click="loadPreset('ppt-del')">
          3 阶·删键与右借键
        </button>
        <button type="button" :class="{ on: preset === 'shrink' }" @click="loadPreset('shrink')">
          3 阶·左借键与根降高
        </button>
        <button type="button" :class="{ on: preset === 'order4' }" @click="loadPreset('order4')">
          4 阶（2-3-4 树）
        </button>
      </div>
    </div>

    <!-- 步进控制 + 自定义插删 -->
    <div class="ctrl" style="justify-content: space-between;">
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button type="button" class="btn" :disabled="stepIdx === 0" @click="prevStep">← 上一步</button>
        <button
          type="button"
          class="btn primary"
          :disabled="stepIdx >= steps.length - 1"
          @click="nextStep"
        >
          下一步 →
        </button>
        <button type="button" class="btn" @click="stepIdx = 0">回开头</button>
        <button type="button" class="btn" @click="jumpEnd">至终态</button>
        <span class="muted" style="font-size:12.5px">
          步骤 {{ stepIdx + 1 }} / {{ steps.length }}
        </span>
      </div>

      <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
        <input
          v-model="inputVal"
          type="text"
          placeholder="输入整数键"
          style="width:105px"
          aria-label="输入关键码"
          @keyup.enter="runCustom('insert')"
        />
        <button type="button" class="btn" @click="runCustom('insert')">插入</button>
        <button type="button" class="btn" @click="runCustom('delete')">删除</button>
        <button type="button" class="btn" @click="switchCustomOrder(order === 3 ? 4 : 3)">
          空{{ order === 3 ? 4 : 3 }}阶树
        </button>
      </div>
    </div>

    <p v-if="feedback" class="bad-c" style="font-size:13px; margin:4px 0 8px">{{ feedback }}</p>

    <!-- 当前步骤讲解条 -->
    <div class="l06-banner">
      <span class="l06-tag">{{ curStep.tag }}</span>
      <span class="l06-title">{{ curStep.title }}</span>
    </div>
    <p class="l06-desc">{{ curStep.desc }}</p>

    <!-- SVG 画布 -->
    <div class="l06-canvas">
      <svg
        :viewBox="`0 0 ${layout.viewW} ${layout.viewH}`"
        role="img"
        :aria-label="`${order} 阶 B 树当前状态：${curStep.title}`"
      >
        <defs>
          <marker
            id="l06-stepper-arr"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto"
          >
            <path d="M0,1 L9,5 L0,9 z" style="fill:var(--svg-edge)" />
          </marker>
        </defs>

        <text
          v-if="!curRoot"
          :x="layout.viewW / 2"
          :y="layout.viewH / 2"
          text-anchor="middle"
          dominant-baseline="central"
          font-size="14"
          style="fill:var(--ink-3)"
        >
          （空 B 树 — 点击「下一步」或输入整数插入）
        </text>

        <!-- 父子连线 -->
        <line
          v-for="(e, ei) in layout.edges"
          :key="`edge-${ei}`"
          :x1="e.x1"
          :y1="e.y1"
          :x2="e.x2"
          :y2="e.y2 - 2"
          style="stroke:var(--svg-edge); stroke-width:1.7"
          marker-end="url(#l06-stepper-arr)"
        />

        <!-- B 树多键节点 -->
        <g v-for="pn in layout.nodes" :key="`node-${pn.node.id}`">
          <!-- 外框 -->
          <rect
            :x="pn.x - pn.w / 2"
            :y="pn.y - NODE_H / 2"
            :width="pn.w"
            :height="NODE_H"
            rx="6"
            :style="`fill:${fillFor(curStep.highlightNodes[pn.node.id])}; stroke:${strokeFor(curStep.highlightNodes[pn.node.id])}; stroke-width:${curStep.highlightNodes[pn.node.id] ? 2.2 : 1.5}; ${pn.node.keys.length === 0 ? 'stroke-dasharray:4 3;' : ''}`"
          />

          <!-- 空节点下溢标注 -->
          <text
            v-if="pn.node.keys.length === 0"
            :x="pn.x"
            :y="pn.y"
            text-anchor="middle"
            dominant-baseline="central"
            font-size="11.5"
            font-weight="700"
            style="fill:var(--warn)"
          >
            空
          </text>

          <!-- 各键槽位 -->
          <g v-for="(k, ki) in pn.node.keys" :key="`k-${pn.node.id}-${ki}`">
            <rect
              v-if="curStep.highlightKeys[`${pn.node.id}:${k}`]"
              :x="pn.x - pn.w / 2 + 3 + ki * KEY_W"
              :y="pn.y - NODE_H / 2 + 2"
              :width="KEY_W"
              :height="NODE_H - 4"
              rx="4"
              :style="`fill:${fillFor(curStep.highlightKeys[`${pn.node.id}:${k}`])}; stroke:${strokeFor(curStep.highlightKeys[`${pn.node.id}:${k}`])}; stroke-width:1.4`"
            />
            <line
              v-if="ki > 0"
              :x1="pn.x - pn.w / 2 + 3 + ki * KEY_W"
              :y1="pn.y - NODE_H / 2 + 4"
              :x2="pn.x - pn.w / 2 + 3 + ki * KEY_W"
              :y2="pn.y + NODE_H / 2 - 4"
              style="stroke:var(--svg-grid); stroke-width:1.2"
            />
            <text
              :x="pn.x - pn.w / 2 + 3 + ki * KEY_W + KEY_W / 2"
              :y="pn.y"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="13"
              font-weight="700"
              :style="`fill:${curStep.highlightKeys[`${pn.node.id}:${k}`] === 'warn' ? 'var(--warn)' : 'var(--ink)'}`"
            >
              {{ k }}
            </text>
          </g>
        </g>
      </svg>
    </div>

    <!-- 实时参数与 I/O 面板 -->
    <div class="stats">
      <div class="stat">
        <b>{{ order }} 阶</b>
        <span>非根键数 [{{ minKeys }}, {{ maxKeys }}]</span>
      </div>
      <div class="stat">
        <b>{{ height }} 层</b>
        <span>当前树高（内部层数）</span>
      </div>
      <div class="stat">
        <b>{{ totalNodes }} 块 / {{ totalKeys }} 键</b>
        <span>节点块数 / 关键码总数</span>
      </div>
      <div class="stat" style="flex: 1; min-width: 180px;">
        <b style="font-size:13.5px; line-height:1.5; color: var(--accent)">{{ curStep.ioNote }}</b>
        <span>磁盘 I/O 与回溯提示</span>
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.l06-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}
.l06-tag {
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 99px;
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 32%, transparent);
}
.l06-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ink);
}
.l06-desc {
  margin: 6px 0 10px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--ink-2);
}
.l06-canvas {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--diagram-bg);
  padding: 8px 6px;
  overflow-x: auto;
}
.l06-canvas svg {
  display: block;
  width: 100%;
  height: auto;
  margin: 0 auto;
}
.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
