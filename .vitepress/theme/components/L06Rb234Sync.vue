<script setup lang="ts">
import { computed, ref } from 'vue'
import { RB234_SCENARIOS, type B234NodeSpec, type RbNodeSpec } from '../lib/l06'

const scenarioId = ref(RB234_SCENARIOS[0].id)
const stepIdx = ref(0)

const scenario = computed(
  () => RB234_SCENARIOS.find((s) => s.id === scenarioId.value) ?? RB234_SCENARIOS[0]
)

const step = computed(() => scenario.value.steps[stepIdx.value] ?? scenario.value.steps[0])

function selectScenario(id: string) {
  scenarioId.value = id
  stepIdx.value = 0
}

function prevStep() {
  if (stepIdx.value > 0) stepIdx.value--
}

function nextStep() {
  if (stepIdx.value < scenario.value.steps.length - 1) stepIdx.value++
}

function nodeById(id: string): RbNodeSpec | undefined {
  return step.value.rbNodes.find((n) => n.id === id)
}

function bNodeById(id: string): B234NodeSpec | undefined {
  return step.value.b234Nodes.find((n) => n.id === id)
}

const CELL_W = 34
const CELL_H = 30

function bNodeWidth(node: B234NodeSpec): number {
  return Math.max(1, node.keys.length) * CELL_W
}

function bSlotX(node: B234NodeSpec, slot: number): number {
  const w = bNodeWidth(node)
  const left = node.x - w / 2
  return left + slot * CELL_W
}

function edgeColor(highlight?: 'accent' | 'ok' | 'warn'): string {
  if (highlight === 'warn') return 'var(--warn)'
  if (highlight === 'ok') return 'var(--ex)'
  if (highlight === 'accent') return 'var(--accent)'
  return 'var(--svg-edge)'
}

function keyFill(highlight?: 'accent' | 'ok' | 'warn'): string {
  if (highlight === 'warn') return 'var(--svg-warn-fill)'
  if (highlight === 'ok') return 'var(--svg-ok-fill)'
  if (highlight === 'accent') return 'var(--svg-accent-fill)'
  return 'var(--svg-node-bg)'
}
</script>

<template>
  <Widget title="红黑树 ↔ 2-3-4 树同构对照与修复步进器">
    <p class="widget-note">
      结合刚学完的第 05 讲 4 阶 B 树（2-3-4 树），切换经典插入 / 删除修复情形，左右双视口同步观察：<b>红黑树的旋转变色</b>在 <b>2-3-4 树</b>中究竟对应吸收、分裂、借键、合并还是纯粹的重编码。
    </p>

    <div class="ctrl">
      <div class="seg" role="tablist" aria-label="选择红黑树修复情形">
        <button
          v-for="sc in RB234_SCENARIOS"
          :key="sc.id"
          type="button"
          :class="{ on: sc.id === scenario.id }"
          @click="selectScenario(sc.id)"
        >
          {{ sc.shortName }}
        </button>
      </div>
    </div>

    <div class="ctrl" style="justify-content: space-between;">
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button type="button" class="btn" :disabled="stepIdx === 0" @click="prevStep">← 上一步</button>
        <button
          type="button"
          class="btn primary"
          :disabled="stepIdx >= scenario.steps.length - 1"
          @click="nextStep"
        >
          下一步 →
        </button>
        <button type="button" class="btn" @click="stepIdx = 0">重置</button>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <span class="l06-pill">{{ step.pptBadge }}</span>
        <span class="l06-pill l06-pill-alt">{{ step.clrsBadge }}</span>
      </div>
    </div>

    <div class="l06-step-title">{{ step.title }}</div>

    <div class="l06-dual">
      <!-- 左侧视口：红黑树 -->
      <div class="l06-pane">
        <div class="l06-pane-h">红黑树视图 <span class="muted">（虚线圈 = 同一 2-3-4 组）</span></div>
        <svg viewBox="0 0 320 228" role="img" :aria-label="`${step.title} 红黑树视图`">
          <!-- 逻辑 2-3-4 分组虚线圈 -->
          <g v-for="(g, gi) in step.rbGroups" :key="`g-${gi}`">
            <ellipse
              :cx="g.cx"
              :cy="g.cy"
              :rx="g.rx"
              :ry="g.ry"
              :transform="g.rotate ? `rotate(${g.rotate} ${g.cx} ${g.cy})` : undefined"
              :style="`fill:${g.warn ? 'var(--svg-warn-fill)' : 'var(--svg-prin-fill)'}; fill-opacity:0.45; stroke:${g.warn ? 'var(--warn)' : 'var(--prin)'}; stroke-width:1.4; stroke-dasharray:5 3`"
            />
            <text
              v-if="g.label"
              :x="g.labelX ?? g.cx"
              :y="g.labelY ?? (g.cy - g.ry - 6)"
              text-anchor="middle"
              font-size="10.5"
              font-weight="600"
              :style="`fill:${g.warn ? 'var(--warn)' : 'var(--prin)'}`"
            >
              {{ g.label }}
            </text>
          </g>

          <!-- 子树连接边与三角形 -->
          <g v-for="st in step.rbSubtrees" :key="st.id">
            <line
              v-if="nodeById(st.parentId)"
              :x1="nodeById(st.parentId)!.x"
              :y1="nodeById(st.parentId)!.y"
              :x2="st.x"
              :y2="st.y - 14"
              :style="`stroke:${st.doubleBlack ? 'var(--warn)' : 'var(--svg-edge)'}; stroke-width:${st.doubleBlack ? 2.2 : 1.7}`"
            />
            <polygon
              :points="`${st.x},${st.y - 14} ${st.x - 19},${st.y + 15} ${st.x + 19},${st.y + 15}`"
              :style="`fill:${st.doubleBlack ? 'var(--svg-warn-fill)' : 'var(--svg-prin-fill)'}; stroke:${st.doubleBlack ? 'var(--warn)' : 'var(--prin)'}; stroke-width:${st.doubleBlack ? 2 : 1.4}`"
            />
            <text
              :x="st.x"
              :y="st.y + 6"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="10.5"
              font-weight="700"
              :style="`fill:${st.doubleBlack ? 'var(--warn)' : 'var(--ink-2)'}`"
            >
              {{ st.label }}
            </text>
          </g>

          <!-- 节点间树边 -->
          <line
            v-for="(e, ei) in step.rbEdges"
            :key="`e-${ei}`"
            :x1="nodeById(e.from)?.x ?? 0"
            :y1="nodeById(e.from)?.y ?? 0"
            :x2="nodeById(e.to)?.x ?? 0"
            :y2="nodeById(e.to)?.y ?? 0"
            :style="`stroke:${edgeColor(e.highlight)}; stroke-width:${e.highlight ? 2.6 : 2}; ${e.dashed ? 'stroke-dasharray:4 3;' : ''}`"
          />

          <!-- 红黑树节点 -->
          <g v-for="n in step.rbNodes" :key="n.id">
            <circle
              v-if="n.doubleBlack"
              :cx="n.x"
              :cy="n.y"
              r="22"
              style="fill:none; stroke:var(--warn); stroke-width:2.2; stroke-dasharray:4 2.5"
            />
            <circle
              v-else-if="n.highlight"
              :cx="n.x"
              :cy="n.y"
              r="21"
              :style="`fill:none; stroke:${edgeColor(n.highlight)}; stroke-width:2`"
            />
            <circle
              :cx="n.x"
              :cy="n.y"
              r="16"
              :style="`fill:${n.color === 'R' ? 'var(--svg-rb-red)' : 'var(--svg-rb-black)'}; stroke:var(--svg-node-stroke); stroke-width:1.4`"
            />
            <text
              :x="n.x"
              :y="n.y"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="12.5"
              font-weight="700"
              style="fill:#ffffff"
            >
              {{ n.label }}
            </text>
            <text
              v-if="n.tag"
              :x="n.x + (n.tagDx ?? 0)"
              :y="n.y + (n.tagDy ?? -24)"
              text-anchor="middle"
              font-size="10.5"
              font-weight="700"
              :style="`fill:${n.highlight ? edgeColor(n.highlight) : 'var(--ink-2)'}`"
            >
              {{ n.tag }}
            </text>
          </g>
        </svg>
        <p class="l06-pane-desc"><b>红黑树动作：</b>{{ step.rbAction }}</p>
      </div>

      <!-- 右侧视口：2-3-4 树 -->
      <div class="l06-pane">
        <div class="l06-pane-h">对应 2-3-4 树（4 阶 B 树）视图</div>
        <svg viewBox="0 0 320 220" role="img" :aria-label="`${step.title} 2-3-4 树视图`">
          <!-- 节点到子树三角形 -->
          <g v-for="st in step.b234Subtrees" :key="st.id">
            <line
              v-if="bNodeById(st.fromId)"
              :x1="bSlotX(bNodeById(st.fromId)!, st.slot)"
              :y1="bNodeById(st.fromId)!.y + CELL_H / 2"
              :x2="st.x"
              :y2="st.y - 14"
              :style="`stroke:${st.underflow ? 'var(--warn)' : 'var(--svg-edge)'}; stroke-width:${st.underflow ? 2.2 : 1.6}`"
            />
            <polygon
              :points="`${st.x},${st.y - 14} ${st.x - 19},${st.y + 14} ${st.x + 19},${st.y + 14}`"
              :style="`fill:${st.underflow ? 'var(--svg-warn-fill)' : 'var(--svg-prin-fill)'}; stroke:${st.underflow ? 'var(--warn)' : 'var(--prin)'}; stroke-width:${st.underflow ? 2 : 1.4}`"
            />
            <text
              :x="st.x"
              :y="st.y + 5"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="10"
              font-weight="700"
              :style="`fill:${st.underflow ? 'var(--warn)' : 'var(--ink-2)'}`"
            >
              {{ st.label }}
            </text>
          </g>

          <!-- 节点到节点连线 -->
          <g v-for="(e, ei) in step.b234Edges" :key="`be-${ei}`">
            <line
              v-if="bNodeById(e.fromId) && bNodeById(e.toId)"
              :x1="bSlotX(bNodeById(e.fromId)!, e.slot)"
              :y1="bNodeById(e.fromId)!.y + CELL_H / 2"
              :x2="bNodeById(e.toId)!.x"
              :y2="bNodeById(e.toId)!.y - CELL_H / 2"
              :style="`stroke:${edgeColor(e.highlight)}; stroke-width:${e.highlight ? 2.4 : 1.8}`"
            />
          </g>

          <!-- 2-3-4 树节点矩形框 -->
          <g v-for="bn in step.b234Nodes" :key="bn.id">
            <g v-for="(k, ki) in bn.keys" :key="`${bn.id}-k-${ki}`">
              <rect
                :x="bn.x - bNodeWidth(bn) / 2 + ki * CELL_W"
                :y="bn.y - CELL_H / 2"
                :width="CELL_W"
                :height="CELL_H"
                :rx="ki === 0 || ki === bn.keys.length - 1 ? 4 : 0"
                :style="`fill:${keyFill(k.highlight)}; stroke:${bn.overflow || bn.underflow ? 'var(--warn)' : 'var(--svg-node-stroke)'}; stroke-width:${bn.overflow || bn.underflow ? 2 : 1.5}; ${bn.underflow ? 'stroke-dasharray:4 2.5;' : ''}`"
              />
              <text
                :x="bn.x - bNodeWidth(bn) / 2 + ki * CELL_W + CELL_W / 2"
                :y="bn.y"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="12.5"
                font-weight="700"
                :style="`fill:${k.highlight === 'warn' ? 'var(--warn)' : 'var(--ink)'}`"
              >
                {{ k.text }}
              </text>
            </g>
            <text
              v-if="bn.tag"
              :x="bn.x"
              :y="bn.y - CELL_H / 2 - 8"
              text-anchor="middle"
              font-size="10.5"
              font-weight="700"
              :style="`fill:${bn.overflow || bn.underflow ? 'var(--warn)' : 'var(--accent)'}`"
            >
              {{ bn.tag }}
            </text>
          </g>
        </svg>
        <p class="l06-pane-desc"><b>2-3-4 树本质：</b>{{ step.b234Action }}</p>
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.l06-step-title {
  margin: 8px 0 10px;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ink);
}
.l06-pill {
  font-size: 11.5px;
  font-weight: 650;
  padding: 2px 9px;
  border-radius: 99px;
  background: var(--prin-bg);
  color: var(--prin);
  border: 1px solid color-mix(in srgb, var(--prin) 30%, transparent);
}
.l06-pill-alt {
  background: var(--algo-bg);
  color: var(--algo);
  border-color: color-mix(in srgb, var(--algo) 30%, transparent);
}
.l06-dual {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.l06-pane {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--diagram-bg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.l06-pane-h {
  padding: 7px 12px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
  background: var(--bg2);
  border-bottom: 1px solid var(--line);
}
.l06-pane svg {
  width: 100%;
  height: auto;
  display: block;
}
.l06-pane-desc {
  margin: 0;
  padding: 9px 12px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--ink-2);
  border-top: 1px solid var(--line-2);
  background: color-mix(in srgb, var(--bg2) 45%, var(--paper));
}
.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
@media (max-width: 720px) {
  .l06-dual {
    grid-template-columns: 1fr;
  }
}
</style>
