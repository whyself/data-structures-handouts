<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  DEL_VIEW_H,
  DEL_VIEW_W,
  RB_DEL_GROUPS,
  RB_DEL_SCENARIOS,
  mirrorScenario,
  type DelB234NodeSpec,
  type DelGroupId,
  type DelRbNodeSpec,
  type DelScenario
} from '../lib/l06del'

const scenarioId = ref(RB_DEL_SCENARIOS[0].id)
const stepIdx = ref(0)
const mirrored = ref(false)

const baseScenario = computed<DelScenario>(
  () => RB_DEL_SCENARIOS.find((s) => s.id === scenarioId.value) ?? RB_DEL_SCENARIOS[0]
)

const scenario = computed<DelScenario>(() =>
  mirrored.value ? mirrorScenario(baseScenario.value, DEL_VIEW_W) : baseScenario.value
)

const activeGroup = computed(
  () => RB_DEL_GROUPS.find((g) => g.id === scenario.value.groupId) ?? RB_DEL_GROUPS[0]
)

const step = computed(() => scenario.value.steps[stepIdx.value] ?? scenario.value.steps[0])

function scenariosInGroup(gid: DelGroupId): DelScenario[] {
  return RB_DEL_SCENARIOS.filter((s) => s.groupId === gid)
}

function selectScenario(id: string) {
  scenarioId.value = id
  stepIdx.value = 0
}

function selectStep(idx: number) {
  if (idx >= 0 && idx < scenario.value.steps.length) {
    stepIdx.value = idx
  }
}

function prevStep() {
  if (stepIdx.value > 0) stepIdx.value--
}

function nextStep() {
  if (stepIdx.value < scenario.value.steps.length - 1) stepIdx.value++
}

function toggleMirror() {
  mirrored.value = !mirrored.value
}

function nodeById(id: string): DelRbNodeSpec | undefined {
  return step.value.rbNodes.find((n) => n.id === id)
}

function bNodeById(id: string): DelB234NodeSpec | undefined {
  return step.value.b234Nodes.find((n) => n.id === id)
}

const NODE_R = 15
const CELL_W = 34
const CELL_H = 28

function bNodeWidth(node: DelB234NodeSpec): number {
  return Math.max(1, node.keys.length) * CELL_W
}

function bSlotX(node: DelB234NodeSpec, slot: number): number {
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

function groupStroke(g: { warn?: boolean; ok?: boolean }): string {
  if (g.warn) return 'var(--warn)'
  if (g.ok) return 'var(--ex)'
  return 'var(--prin)'
}

function groupFill(g: { warn?: boolean; ok?: boolean }): string {
  if (g.warn) return 'var(--svg-warn-fill)'
  if (g.ok) return 'var(--svg-ok-fill)'
  return 'var(--svg-prin-fill)'
}
</script>

<template>
  <Widget title="红黑树 ↔ 2-3-4 树删除全情形对照实验室（8 场景 · 支持左右镜像）">
    <p class="widget-note">
      按 <b>2-3-4 树 5 大逻辑分组</b>覆盖红黑树删除全部 8 种情形（从无需下溢 D1–D2、假兄弟换代表 D3、真兄富裕借键 D4–D5、真兄穷合并 D6–D7，到最坏 3 旋封顶串联 D8）。支持一键切换<b>双黑在左 ⇄ 双黑在右（左右镜像）</b>，BST 键值与旋转方向同步翻转！
    </p>

    <!-- 5 组 8 场景选择器 -->
    <div class="l06del-groups" role="tablist" aria-label="按 2-3-4 树逻辑分组选择红黑树删除情形">
      <div
        v-for="grp in RB_DEL_GROUPS"
        :key="grp.id"
        class="l06del-grp"
        :class="{ active: grp.id === scenario.groupId }"
      >
        <div class="l06del-grp-label">{{ grp.shortTitle }}</div>
        <div class="l06del-grp-btns">
          <button
            v-for="sc in scenariosInGroup(grp.id)"
            :key="sc.id"
            type="button"
            role="tab"
            :aria-selected="sc.id === scenario.id"
            class="l06del-tab"
            :class="{ on: sc.id === scenario.id }"
            @click="selectScenario(sc.id)"
          >
            {{ sc.shortName }}
          </button>
        </div>
      </div>
    </div>

    <!-- 当前分组提示条 -->
    <div class="l06del-grp-bar">
      <span class="l06del-grp-pill">{{ activeGroup.title }}</span>
      <span class="l06del-grp-rule">{{ activeGroup.rule }}</span>
    </div>

    <!-- 控制栏：步进 + 步骤直达 + 左右镜像一键切换 -->
    <div class="l06del-toolbar">
      <div class="l06del-nav">
        <button type="button" class="btn" :disabled="stepIdx === 0" @click="prevStep">← 上一步</button>
        <button
          type="button"
          class="btn primary"
          :disabled="stepIdx >= scenario.steps.length - 1"
          @click="nextStep"
        >
          下一步 →
        </button>
        <button type="button" class="btn" :disabled="stepIdx === 0" @click="stepIdx = 0">重置</button>

        <div class="l06del-dots" aria-label="切换演示步骤">
          <button
            v-for="(st, si) in scenario.steps"
            :key="si"
            type="button"
            class="l06del-dot"
            :class="{ on: si === stepIdx }"
            :title="st.title"
            @click="selectStep(si)"
          >
            {{ si + 1 }}
          </button>
        </div>
      </div>

      <button
        type="button"
        class="l06del-mirror-btn"
        :class="{ on: mirrored }"
        :aria-pressed="mirrored"
        @click="toggleMirror"
      >
        <span class="l06del-mirror-icon" aria-hidden="true">⇄</span>
        <span>{{ mirrored ? '镜像态：双黑在右（点击切回左）' : '双黑在左 ⇄ 切为双黑在右' }}</span>
      </button>
    </div>

    <!-- 当前步骤标题与徽章 -->
    <div class="l06del-step-head">
      <div class="l06del-step-title">{{ step.title }}</div>
      <span class="l06del-step-badge">{{ step.stepBadge }}</span>
    </div>

    <!-- 双视口同步展示 -->
    <div class="l06del-dual">
      <!-- 左视口：红黑树 -->
      <div class="l06del-pane">
        <div class="l06del-pane-h">
          <span>红黑树视图 <span class="muted">（虚线圈 = 2-3-4 组）</span></span>
          <span class="l06del-pane-tag" :class="{ mirror: mirrored }">
            {{ mirrored ? '镜像 · 双黑在右' : '常规 · 双黑在左' }}
          </span>
        </div>
        <svg
          :viewBox="`0 0 ${DEL_VIEW_W} ${DEL_VIEW_H}`"
          role="img"
          :aria-label="`${step.title} 红黑树视图`"
        >
          <defs>
            <marker
              id="l06del-rb-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M0,1 L9,5 L0,9 z" style="fill:var(--accent)" />
            </marker>
          </defs>

          <!-- 逻辑 2-3-4 分组虚线圈 -->
          <g v-for="(g, gi) in step.rbGroups" :key="`l06del-rg-${gi}`">
            <ellipse
              :cx="g.cx"
              :cy="g.cy"
              :rx="g.rx"
              :ry="g.ry"
              :transform="g.rotate ? `rotate(${g.rotate} ${g.cx} ${g.cy})` : undefined"
              :style="`fill:${groupFill(g)}; fill-opacity:0.44; stroke:${groupStroke(g)}; stroke-width:1.4; stroke-dasharray:5 3`"
            />
            <text
              v-if="g.label"
              :x="g.labelX ?? g.cx"
              :y="g.labelY ?? (g.cy - g.ry - 7)"
              text-anchor="middle"
              font-size="10.2"
              font-weight="700"
              :style="`fill:${groupStroke(g)}; paint-order:stroke; stroke:var(--diagram-bg); stroke-width:3.5px; stroke-linejoin:round`"
            >
              {{ g.label }}
            </text>
          </g>

          <!-- 子树连接边与三角形 / NIL 外部叶 -->
          <g v-for="st in step.rbSubtrees" :key="`l06del-rst-${st.id}`">
            <line
              v-if="nodeById(st.parentId)"
              :x1="nodeById(st.parentId)!.x"
              :y1="nodeById(st.parentId)!.y"
              :x2="st.x"
              :y2="st.isNil ? st.y - 8 : st.doubleBlack ? st.y - 14 : st.y - 13"
              :style="`stroke:${st.doubleBlack ? 'var(--warn)' : edgeColor(st.highlight)}; stroke-width:${st.doubleBlack ? 2.2 : 1.6}`"
            />
            <template v-if="st.isNil">
              <rect
                :x="st.x - 14"
                :y="st.y - 8"
                width="28"
                height="16"
                rx="4"
                style="fill:var(--svg-rb-black); stroke:var(--svg-node-stroke); stroke-width:1.2"
              />
              <text
                :x="st.x"
                :y="st.y"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="9"
                font-weight="700"
                style="fill:#ffffff"
              >
                NIL
              </text>
            </template>
            <template v-else>
              <polygon
                :points="st.doubleBlack
                  ? `${st.x},${st.y - 14} ${st.x - 22},${st.y + 14} ${st.x + 22},${st.y + 14}`
                  : `${st.x},${st.y - 13} ${st.x - 17},${st.y + 13} ${st.x + 17},${st.y + 13}`"
                :style="`fill:${st.doubleBlack ? 'var(--svg-warn-fill)' : st.highlight === 'ok' ? 'var(--svg-ok-fill)' : 'var(--svg-prin-fill)'}; stroke:${st.doubleBlack ? 'var(--warn)' : st.highlight === 'ok' ? 'var(--ex)' : 'var(--prin)'}; stroke-width:${st.doubleBlack ? 2 : 1.4}`"
              />
              <text
                :x="st.x"
                :y="st.doubleBlack ? st.y + 6 : st.y + 4"
                text-anchor="middle"
                dominant-baseline="central"
                :font-size="st.doubleBlack ? 9.3 : 9.8"
                font-weight="700"
                :style="`fill:${st.doubleBlack ? 'var(--warn)' : st.highlight === 'ok' ? 'var(--ex)' : 'var(--ink-2)'}`"
              >
                {{ st.label }}
              </text>
            </template>
          </g>

          <!-- 节点间树边 -->
          <line
            v-for="(e, ei) in step.rbEdges"
            :key="`l06del-re-${ei}`"
            :x1="nodeById(e.from)?.x ?? 0"
            :y1="nodeById(e.from)?.y ?? 0"
            :x2="nodeById(e.to)?.x ?? 0"
            :y2="nodeById(e.to)?.y ?? 0"
            :style="`stroke:${edgeColor(e.highlight)}; stroke-width:${e.highlight ? 2.5 : 1.9}; ${e.dashed ? 'stroke-dasharray:4 3;' : ''}`"
          />

          <!-- 红黑树节点 -->
          <g v-for="n in step.rbNodes" :key="`l06del-rn-${n.id}`">
            <circle
              v-if="n.doubleBlack"
              :cx="n.x"
              :cy="n.y"
              :r="NODE_R + 6"
              style="fill:none; stroke:var(--warn); stroke-width:2.2; stroke-dasharray:4 2.5"
            />
            <circle
              v-else-if="n.highlight"
              :cx="n.x"
              :cy="n.y"
              :r="NODE_R + 5"
              :style="`fill:none; stroke:${edgeColor(n.highlight)}; stroke-width:2`"
            />
            <circle
              :cx="n.x"
              :cy="n.y"
              :r="NODE_R"
              :style="`fill:${n.color === 'R' ? 'var(--svg-rb-red)' : 'var(--svg-rb-black)'}; stroke:var(--svg-node-stroke); stroke-width:1.4`"
            />
            <text
              :x="n.x"
              :y="n.y"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="12"
              font-weight="700"
              style="fill:#ffffff"
            >
              {{ n.label }}
            </text>
            <text
              v-if="n.tag"
              :x="n.x + (n.tagDx ?? 0)"
              :y="n.y + (n.tagDy ?? -23)"
              text-anchor="middle"
              font-size="10.2"
              font-weight="700"
              :style="`fill:${n.doubleBlack ? 'var(--warn)' : n.highlight ? edgeColor(n.highlight) : 'var(--ink-2)'}; paint-order:stroke; stroke:var(--diagram-bg); stroke-width:3.5px; stroke-linejoin:round`"
            >
              {{ n.tag }}
            </text>
          </g>
        </svg>
      </div>

      <!-- 右视口：2-3-4 树 -->
      <div class="l06del-pane">
        <div class="l06del-pane-h">
          <span>对应 2-3-4 树（4 阶 B 树）视图</span>
          <span class="l06del-pane-tag b234">{{ step.b234Status }}</span>
        </div>
        <svg
          :viewBox="`0 0 ${DEL_VIEW_W} ${DEL_VIEW_H}`"
          role="img"
          :aria-label="`${step.title} 2-3-4 树视图`"
        >
          <defs>
            <marker
              id="l06del-b234-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M0,1 L9,5 L0,9 z" style="fill:var(--prin)" />
            </marker>
          </defs>

          <!-- 节点到子树三角形 / NIL -->
          <g v-for="st in step.b234Subtrees" :key="`l06del-bst-${st.id}`">
            <line
              v-if="bNodeById(st.fromId)"
              :x1="bSlotX(bNodeById(st.fromId)!, st.slot)"
              :y1="bNodeById(st.fromId)!.y + CELL_H / 2"
              :x2="st.x"
              :y2="st.isNil ? st.y - 8 : st.y - 13"
              :style="`stroke:${st.underflow ? 'var(--warn)' : 'var(--svg-edge)'}; stroke-width:${st.underflow ? 2.1 : 1.5}`"
            />
            <template v-if="st.isNil">
              <rect
                :x="st.x - 14"
                :y="st.y - 8"
                width="28"
                height="16"
                rx="4"
                style="fill:var(--svg-rb-black); stroke:var(--svg-node-stroke); stroke-width:1.2"
              />
              <text
                :x="st.x"
                :y="st.y"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="9"
                font-weight="700"
                style="fill:#ffffff"
              >
                NIL
              </text>
            </template>
            <template v-else>
              <polygon
                :points="st.underflow
                  ? `${st.x},${st.y - 13} ${st.x - 21},${st.y + 13} ${st.x + 21},${st.y + 13}`
                  : `${st.x},${st.y - 13} ${st.x - 17},${st.y + 13} ${st.x + 17},${st.y + 13}`"
                :style="`fill:${st.underflow ? 'var(--svg-warn-fill)' : 'var(--svg-prin-fill)'}; stroke:${st.underflow ? 'var(--warn)' : 'var(--prin)'}; stroke-width:${st.underflow ? 2 : 1.4}`"
              />
              <text
                :x="st.x"
                :y="st.underflow ? st.y + 5 : st.y + 4"
                text-anchor="middle"
                dominant-baseline="central"
                :font-size="st.underflow ? 9.5 : 9.8"
                font-weight="700"
                :style="`fill:${st.underflow ? 'var(--warn)' : 'var(--ink-2)'}`"
              >
                {{ st.label }}
              </text>
            </template>
          </g>

          <!-- 节点到节点连线 -->
          <g v-for="(e, ei) in step.b234Edges" :key="`l06del-be-${ei}`">
            <line
              v-if="bNodeById(e.fromId) && bNodeById(e.toId)"
              :x1="bSlotX(bNodeById(e.fromId)!, e.slot)"
              :y1="bNodeById(e.fromId)!.y + CELL_H / 2"
              :x2="bNodeById(e.toId)!.x"
              :y2="bNodeById(e.toId)!.y - CELL_H / 2"
              :style="`stroke:${edgeColor(e.highlight)}; stroke-width:${e.highlight ? 2.3 : 1.7}`"
            />
          </g>

          <!-- 2-3-4 树节点矩形框 -->
          <g v-for="bn in step.b234Nodes" :key="`l06del-bn-${bn.id}`">
            <g v-for="(k, ki) in bn.keys" :key="`l06del-bk-${bn.id}-${ki}`">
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
                font-size="12"
                font-weight="700"
                :style="`fill:${k.highlight === 'warn' ? 'var(--warn)' : 'var(--ink)'}`"
              >
                {{ k.text }}
              </text>
            </g>
            <text
              v-if="bn.tag"
              :x="bn.x + (bn.tagDx ?? 0)"
              :y="bn.y - CELL_H / 2 - (bn.tagDy ?? 8)"
              text-anchor="middle"
              font-size="10.2"
              font-weight="700"
              :style="`fill:${bn.overflow || bn.underflow ? 'var(--warn)' : 'var(--accent)'}; paint-order:stroke; stroke:var(--diagram-bg); stroke-width:3.5px; stroke-linejoin:round`"
            >
              {{ bn.tag }}
            </text>
          </g>
        </svg>
      </div>
    </div>

    <!-- 下方四栏对照卡片 -->
    <div class="l06del-cards">
      <div class="l06del-card l06del-card-mem">
        <div class="l06del-card-h">① 记忆一句话（2-3-4 树心法）</div>
        <p class="l06del-card-lead">{{ scenario.memoryOneLiner }}</p>
        <p class="l06del-card-sub">{{ step.memoryTip }}</p>
      </div>

      <div class="l06del-card l06del-card-rb">
        <div class="l06del-card-h">② 红黑树具体操作</div>
        <p>{{ step.rbAction }}</p>
      </div>

      <div class="l06del-card l06del-card-b234">
        <div class="l06del-card-h">③ 2-3-4 树对应变化</div>
        <p>{{ step.b234Action }}</p>
      </div>

      <div class="l06del-card l06del-card-meta">
        <div class="l06del-card-h">④ 对应编号（PPT / CLRS / 旋转次数）</div>
        <div class="l06del-meta-grid">
          <div class="l06del-meta-row">
            <span class="l06del-meta-k">本课 PPT</span>
            <span class="l06del-meta-v">{{ scenario.pptRef }}</span>
          </div>
          <div class="l06del-meta-row">
            <span class="l06del-meta-k">CLRS 编号</span>
            <span class="l06del-meta-v">{{ scenario.clrsRef }}</span>
          </div>
          <div class="l06del-meta-row">
            <span class="l06del-meta-k">旋转次数</span>
            <span class="l06del-meta-v l06del-meta-em">{{ scenario.rotations }}</span>
          </div>
          <div class="l06del-meta-row">
            <span class="l06del-meta-k">传播特性</span>
            <span class="l06del-meta-v">{{ scenario.propagates }}</span>
          </div>
        </div>
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.l06del-groups {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 8px;
}

.l06del-grp {
  display: inline-flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--vp-c-bg);
  transition: border-color 0.18s ease, background 0.18s ease;
}

.l06del-grp.active {
  border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
  background: color-mix(in srgb, var(--accent-soft) 45%, var(--vp-c-bg));
}

.l06del-grp-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  letter-spacing: 0.02em;
  line-height: 1.2;
}

.l06del-grp.active .l06del-grp-label {
  color: var(--accent);
}

.l06del-grp-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.l06del-tab {
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink-2);
  cursor: pointer;
  font: 600 12.2px var(--vp-font-family-base);
  padding: 4px 9px;
  border-radius: 7px;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.l06del-tab:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.l06del-tab.on {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}

.l06del-grp-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--prin-bg);
  border: 1px solid color-mix(in srgb, var(--prin) 24%, transparent);
  margin-bottom: 10px;
  font-size: 12.5px;
}

.l06del-grp-pill {
  font-weight: 700;
  color: var(--prin);
  white-space: nowrap;
}

.l06del-grp-rule {
  color: var(--ink-2);
}

.l06del-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px 12px;
  margin: 8px 0 10px;
}

.l06del-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.l06del-dots {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 2px;
}

.l06del-dot {
  width: 24px;
  height: 24px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink-2);
  font: 700 11.5px var(--vp-font-family-mono);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.l06del-dot:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.l06del-dot.on {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}

.l06del-mirror-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 99px;
  border: 1px solid color-mix(in srgb, var(--prin) 40%, var(--line));
  background: var(--prin-bg);
  color: var(--prin);
  font: 650 12.5px var(--vp-font-family-base);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.l06del-mirror-btn:hover {
  border-color: var(--prin);
  filter: brightness(0.98);
}

.l06del-mirror-btn.on {
  background: var(--prin);
  border-color: var(--prin);
  color: #ffffff;
}

.l06del-mirror-icon {
  font-size: 14px;
  line-height: 1;
}

.l06del-step-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 10px;
  margin: 6px 0 10px;
}

.l06del-step-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
}

.l06del-step-badge {
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 99px;
  background: var(--algo-bg);
  color: var(--algo);
  border: 1px solid color-mix(in srgb, var(--algo) 32%, transparent);
  white-space: nowrap;
}

.l06del-dual {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.l06del-pane {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--diagram-bg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.l06del-pane-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 11px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink);
  background: var(--bg2);
  border-bottom: 1px solid var(--line);
  flex-wrap: wrap;
}

.l06del-pane-tag {
  font-size: 11px;
  font-weight: 650;
  padding: 1px 8px;
  border-radius: 99px;
  background: var(--paper);
  color: var(--ink-2);
  border: 1px solid var(--line);
  white-space: nowrap;
}

.l06del-pane-tag.mirror {
  background: var(--prin-bg);
  color: var(--prin);
  border-color: color-mix(in srgb, var(--prin) 35%, transparent);
}

.l06del-pane-tag.b234 {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 28%, transparent);
}

.l06del-pane svg {
  width: 100%;
  height: auto;
  display: block;
}

.l06del-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.l06del-card {
  border: 1px solid var(--line);
  border-left-width: 3.5px;
  border-radius: 9px;
  padding: 9px 12px;
  background: var(--vp-c-bg);
  font-size: 13px;
  line-height: 1.65;
  color: var(--ink-2);
}

.l06del-card p {
  margin: 4px 0 0;
  line-height: 1.65;
}

.l06del-card-h {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.l06del-card-mem {
  border-left-color: var(--prin);
  background: color-mix(in srgb, var(--prin-bg) 55%, var(--vp-c-bg));
}
.l06del-card-mem .l06del-card-h {
  color: var(--prin);
}
.l06del-card-lead {
  font-weight: 650;
  color: var(--ink);
}
.l06del-card-sub {
  font-size: 12.4px;
  color: var(--ink-2);
}

.l06del-card-rb {
  border-left-color: var(--accent);
}
.l06del-card-rb .l06del-card-h {
  color: var(--accent);
}

.l06del-card-b234 {
  border-left-color: var(--ex);
}
.l06del-card-b234 .l06del-card-h {
  color: var(--ex);
}

.l06del-card-meta {
  border-left-color: var(--exam);
}
.l06del-card-meta .l06del-card-h {
  color: var(--exam);
}

.l06del-meta-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 3px;
  margin-top: 5px;
}

.l06del-meta-row {
  display: flex;
  gap: 8px;
  font-size: 12.4px;
  line-height: 1.5;
  align-items: baseline;
}

.l06del-meta-k {
  flex: none;
  flex-shrink: 0;
  min-width: 74px;
  white-space: nowrap;
  font-weight: 700;
  color: var(--ink-3);
}

.l06del-meta-v {
  color: var(--ink);
  min-width: 0;
}

.l06del-meta-em {
  color: var(--accent);
  font-weight: 700;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .l06del-dual,
  .l06del-cards {
    grid-template-columns: 1fr;
  }
}
</style>
