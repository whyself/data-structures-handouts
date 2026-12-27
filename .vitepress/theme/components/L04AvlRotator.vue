<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  PRESET_SEQS,
  SCENARIO_METAS,
  buildInsertTimeline,
  buildRotationSteps,
  parseKeyInput,
  type EdgeStyle,
  type NodeTone,
  type RotationScenarioKey,
  type SubBf
} from '../lib/l04'

type Mode = 'cases' | 'insert'

const mode = ref<Mode>('cases')

// ---------- 模式 1：五大经典旋转分步拆解 ----------
const scenario = ref<RotationScenarioKey>('RR')
const subBf = ref<SubBf>(0)
const stepIdx = ref(0)

const currentMeta = computed(
  () => SCENARIO_METAS.find((m) => m.key === scenario.value) ?? SCENARIO_METAS[0]
)
const steps = computed(() => buildRotationSteps(scenario.value, subBf.value))
const currentStep = computed(() => steps.value[Math.min(stepIdx.value, steps.value.length - 1)])

function selectScenario(k: RotationScenarioKey) {
  scenario.value = k
  stepIdx.value = 0
}

function selectSubBf(v: SubBf) {
  subBf.value = v
  // 若已处于最后一步，保持在最后一步方便即时对比刷新结果
  if (stepIdx.value >= steps.value.length) {
    stepIdx.value = steps.value.length - 1
  }
}

function prevStep() {
  if (stepIdx.value > 0) stepIdx.value -= 1
}

function nextStep() {
  if (stepIdx.value < steps.value.length - 1) stepIdx.value += 1
}

function resetStep() {
  stepIdx.value = 0
}

// ---------- 模式 2：键序列逐步插入与自动旋转 ----------
const activePresetId = ref<string>(PRESET_SEQS[0].id)
const customInput = ref<string>(PRESET_SEQS[0].keys.join(', '))
const seqKeys = ref<number[]>([...PRESET_SEQS[0].keys])
const frameIdx = ref(0)

const timeline = computed(() => buildInsertTimeline(seqKeys.value))
const currentFrame = computed(
  () => timeline.value[Math.min(frameIdx.value, timeline.value.length - 1)]
)

const activePresetHint = computed(() => {
  const found = PRESET_SEQS.find((p) => p.id === activePresetId.value)
  return found ? found.hint : '自定义序列（最多 12 个互异整数），支持逐帧观察落叶失衡与自动旋转。'
})

const avlUpperBound = computed(() => {
  const n = currentFrame.value.nodeCount
  if (n === 0) return '0.00'
  return (1.4404 * Math.log2(n + 2) - 0.328).toFixed(2)
})

function loadPreset(id: string) {
  const found = PRESET_SEQS.find((p) => p.id === id)
  if (!found) return
  activePresetId.value = id
  customInput.value = found.keys.join(', ')
  seqKeys.value = [...found.keys]
  frameIdx.value = 0
}

function applyCustomSeq() {
  const parsed = parseKeyInput(customInput.value)
  if (parsed.length === 0) return
  activePresetId.value = 'custom'
  seqKeys.value = parsed
  customInput.value = parsed.join(', ')
  frameIdx.value = 0
}

function prevFrame() {
  if (frameIdx.value > 0) frameIdx.value -= 1
}

function nextFrame() {
  if (frameIdx.value < timeline.value.length - 1) frameIdx.value += 1
}

function jumpEndFrame() {
  frameIdx.value = timeline.value.length - 1
}

function resetFrame() {
  frameIdx.value = 0
}

// ---------- SVG 语义样式映射（全 CSS 变量，亮暗模式自动适配） ----------
function nodeFill(tone: NodeTone): string {
  if (tone === 'warn') return 'var(--svg-warn-fill)'
  if (tone === 'accent') return 'var(--svg-accent-fill)'
  if (tone === 'ok') return 'var(--svg-ok-fill)'
  return 'var(--svg-node-bg)'
}

function nodeStroke(tone: NodeTone): string {
  if (tone === 'warn') return 'var(--warn)'
  if (tone === 'accent') return 'var(--accent)'
  if (tone === 'ok') return 'var(--ex)'
  return 'var(--svg-node-stroke)'
}

function subFill(tone: 'prin' | 'accent' | 'ok' | 'warn'): string {
  if (tone === 'warn') return 'var(--svg-warn-fill)'
  if (tone === 'accent') return 'var(--svg-accent-fill)'
  if (tone === 'ok') return 'var(--svg-ok-fill)'
  return 'var(--svg-prin-fill)'
}

function subStroke(tone: 'prin' | 'accent' | 'ok' | 'warn'): string {
  if (tone === 'warn') return 'var(--warn)'
  if (tone === 'accent') return 'var(--accent)'
  if (tone === 'ok') return 'var(--ex)'
  return 'var(--prin)'
}

function edgeStyleStr(style: EdgeStyle): string {
  if (style === 'cut') return 'stroke:var(--warn); stroke-width:2.2; stroke-dasharray:5 4'
  if (style === 'new') return 'stroke:var(--ex); stroke-width:2.5'
  if (style === 'accent') return 'stroke:var(--accent); stroke-width:2.4'
  return 'stroke:var(--svg-edge); stroke-width:1.9'
}

function bfBadgeFill(bf: string | number): string {
  const s = String(bf)
  if (s === '+2' || s === '2' || s === '-2') return 'var(--warn)'
  if (s === '0') return 'var(--ex)'
  if (s === '...' || s === '?') return 'var(--algo)'
  return 'var(--prin)'
}

function formatBfNum(v: number): string {
  return v > 0 ? `+${v}` : `${v}`
}

function keyFontSize(k: number): number {
  const len = String(k).length
  if (len >= 5) return 10.5
  if (len >= 4) return 11.5
  return 13
}
</script>

<template>
  <Widget title="AVL 树旋转与平衡因子互动步进器（本课口径：BF = rh − lh）">
    <!-- 模式切换 -->
    <div class="ctrl l04-top">
      <div class="seg" role="tablist" aria-label="演示模式">
        <button type="button" :class="{ on: mode === 'cases' }" @click="mode = 'cases'">
          五大旋转场景拆解
        </button>
        <button type="button" :class="{ on: mode === 'insert' }" @click="mode = 'insert'">
          键序列逐步插入实验室
        </button>
      </div>
      <span class="l04-caliber">口径锁定：height(NULL)=0 · BF = rh − lh</span>
    </div>

    <!-- ==================== 模式 1：五大经典场景 ==================== -->
    <div v-if="mode === 'cases'">
      <p class="widget-note">
        切换 LL / RR / LR / RL 与「删除特有 F→BF=0」，逐步观察指针断开重挂、子树高度变化与 BF 刷新。双旋情形可切换原内侧孙子 D 的初始 BF。
      </p>

      <div class="ctrl">
        <div class="seg" role="group" aria-label="选择失衡情形">
          <button
            v-for="m in SCENARIO_METAS"
            :key="m.key"
            type="button"
            :class="{ on: scenario === m.key }"
            @click="selectScenario(m.key)"
          >
            {{ m.short }}
          </button>
        </div>

        <div v-if="currentMeta.hasSubBf" class="l04-subbf">
          <span class="l04-subbf-lbl">原 D→BF：</span>
          <div class="seg" role="group" aria-label="选择原内孙平衡因子">
            <button type="button" :class="{ on: subBf === -1 }" @click="selectSubBf(-1)">-1</button>
            <button type="button" :class="{ on: subBf === 0 }" @click="selectSubBf(0)">0</button>
            <button type="button" :class="{ on: subBf === 1 }" @click="selectSubBf(1)">+1</button>
          </div>
        </div>
      </div>

      <!-- SVG 舞台 -->
      <div class="l04-stage">
        <svg viewBox="0 0 640 278" role="img" :aria-label="currentStep.title">
          <defs>
            <marker
              id="l04-w-arc-arr"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0,1 L9,5 L0,9 z" style="fill:var(--accent)" />
            </marker>
          </defs>

          <!-- 边 -->
          <line
            v-for="(e, i) in currentStep.edges"
            :key="'e' + i"
            :x1="e.fromX"
            :y1="e.fromY"
            :x2="e.toX"
            :y2="e.toY"
            :style="edgeStyleStr(e.style)"
          />

          <!-- 子树矩形块（还原课件竖条高度直观对比） -->
          <g v-for="st in currentStep.subtrees" :key="st.id">
            <rect
              :x="st.x - 24"
              :y="st.y"
              width="48"
              :height="st.hPx"
              rx="6"
              :style="`fill:${subFill(st.tone)}; stroke:${subStroke(st.tone)}; stroke-width:1.6`"
            />
            <text
              :x="st.x"
              :y="st.y + 20"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="13"
              font-weight="700"
              style="fill:var(--ink)"
            >
              {{ st.label }}
            </text>
            <text
              :x="st.x"
              :y="st.y + st.hPx - 14"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="11.5"
              font-weight="600"
              style="fill:var(--ink-2)"
            >
              {{ st.heightLabel }}
            </text>
          </g>

          <!-- 旋转动作弧线箭头 -->
          <g v-for="(a, i) in currentStep.arrows || []" :key="'a' + i">
            <path
              :d="a.d"
              fill="none"
              style="stroke:var(--accent); stroke-width:2; stroke-dasharray:4 3"
              marker-end="url(#l04-w-arc-arr)"
            />
            <text
              v-if="a.label && a.lx && a.ly"
              :x="a.lx"
              :y="a.ly"
              text-anchor="middle"
              font-size="11.5"
              font-weight="700"
              style="fill:var(--accent)"
            >
              {{ a.label }}
            </text>
          </g>

          <!-- 树结点与 BF 徽标 -->
          <g v-for="nd in currentStep.nodes" :key="nd.id">
            <circle
              :cx="nd.x"
              :cy="nd.y"
              r="20"
              :style="`fill:${nodeFill(nd.tone)}; stroke:${nodeStroke(nd.tone)}; stroke-width:2.2`"
            />
            <text
              :x="nd.x"
              :y="nd.y"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="14"
              font-weight="700"
              style="fill:var(--ink)"
            >
              {{ nd.label }}
            </text>
            <!-- BF 胶囊角标 -->
            <rect
              :x="nd.x + 11"
              :y="nd.y - 26"
              width="28"
              height="17"
              rx="8.5"
              :style="`fill:${bfBadgeFill(nd.bf)}`"
            />
            <text
              :x="nd.x + 25"
              :y="nd.y - 17.5"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="10.5"
              font-weight="700"
              style="fill:#ffffff"
            >
              {{ nd.bf }}
            </text>
            <!-- 角色副标 -->
            <text
              v-if="nd.role"
              :x="nd.x - 12"
              :y="nd.y - 23"
              text-anchor="end"
              font-size="11"
              font-weight="600"
              style="fill:var(--ink-3)"
            >
              {{ nd.role }}
            </text>
          </g>
        </svg>
      </div>

      <!-- 步进控制 -->
      <div class="ctrl l04-nav">
        <button type="button" class="btn" :disabled="stepIdx === 0" @click="prevStep">← 上一步</button>
        <button
          type="button"
          class="btn primary"
          :disabled="stepIdx === steps.length - 1"
          @click="nextStep"
        >
          下一步 →
        </button>
        <button type="button" class="btn" @click="resetStep">重置</button>
        <span class="l04-step-pill">步骤 {{ stepIdx + 1 }} / {{ steps.length }}</span>
        <span class="l04-legend">
          <i class="dot cut" />虚线=断开重挂
          <i class="dot new" />绿线=新接边
        </span>
      </div>

      <!-- 关键状态卡 -->
      <div class="stats">
        <div class="stat">
          <span>旋转动作</span>
          <b>{{ currentStep.rotateType }}</b>
        </div>
        <div class="stat">
          <span>局部根</span>
          <b>{{ currentStep.newRoot }}</b>
        </div>
        <div class="stat">
          <span>高度变化</span>
          <b :class="scenario === 'DEL_F0' ? 'ok-c' : ''">{{ currentStep.heightChange }}</b>
        </div>
        <div class="stat">
          <span>回溯传播</span>
          <b>{{ currentStep.propagate }}</b>
        </div>
      </div>

      <!-- 步进讲解 -->
      <div class="out prose">
        <span class="lbl">{{ currentStep.title }}</span>
        {{ currentStep.desc }}
      </div>

      <!-- BF 变更明细表 -->
      <div class="l04-table-box">
        <table class="mini-table">
          <thead>
            <tr>
              <th>关键结点</th>
              <th>旋转前 BF</th>
              <th>旋转后 BF</th>
              <th>依据（BF = rh − lh）</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in currentStep.bfTable" :key="r.node">
              <td><strong>{{ r.node }}</strong></td>
              <td><code>{{ r.before }}</code></td>
              <td><code class="ok-c">{{ r.after }}</code></td>
              <td>{{ r.note }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 勘误提示（仅删除 F->BF==0 场景显示） -->
      <div v-if="currentStep.errata" class="l04-errata">
        {{ currentStep.errata }}
      </div>
    </div>

    <!-- ==================== 模式 2：键序列逐步插入实验室 ==================== -->
    <div v-else>
      <p class="widget-note">
        {{ activePresetHint }}
      </p>

      <div class="ctrl">
        <div class="seg" role="group" aria-label="预设序列">
          <button
            v-for="p in PRESET_SEQS"
            :key="p.id"
            type="button"
            :class="{ on: activePresetId === p.id }"
            @click="loadPreset(p.id)"
          >
            {{ p.name }}
          </button>
        </div>
      </div>

      <div class="ctrl">
        <label style="flex: 1; min-width: 220px;">
          <span>键序列</span>
          <input
            v-model="customInput"
            type="text"
            style="flex: 1; width: 100%;"
            placeholder="例如：16, 3, 7, 11, 9, 26, 18, 14, 15"
            @keyup.enter="applyCustomSeq"
          />
        </label>
        <button type="button" class="btn" @click="applyCustomSeq">载入序列</button>
      </div>

      <!-- 序列进度条 -->
      <div class="l04-seq-strip" aria-label="待插入键序列">
        <span
          v-for="(k, idx) in seqKeys"
          :key="k"
          class="l04-chip"
          :class="{
            done: idx < currentFrame.insertedCount - 1,
            cur: idx === currentFrame.insertedCount - 1
          }"
        >
          {{ k }}
        </span>
      </div>

      <!-- 树 SVG 舞台 -->
      <div class="l04-stage">
        <svg viewBox="0 0 640 296" role="img" aria-label="AVL 树逐步插入演化图">
          <text
            v-if="currentFrame.nodes.length === 0"
            x="320"
            y="148"
            text-anchor="middle"
            font-size="14"
            style="fill:var(--ink-3)"
          >
            （空树 · height = 0 · 点击「下一步」开始插入）
          </text>

          <line
            v-for="(e, i) in currentFrame.edges"
            :key="'le' + i"
            :x1="e.x1"
            :y1="e.y1"
            :x2="e.x2"
            :y2="e.y2"
            :style="
              e.highlight
                ? 'stroke:var(--accent); stroke-width:2.6'
                : 'stroke:var(--svg-edge); stroke-width:1.8'
            "
          />

          <g v-for="nd in currentFrame.nodes" :key="nd.key">
            <circle
              :cx="nd.x"
              :cy="nd.y"
              r="19"
              :style="`fill:${nodeFill(nd.tone)}; stroke:${nodeStroke(nd.tone)}; stroke-width:2.1`"
            />
            <text
              :x="nd.x"
              :y="nd.y"
              text-anchor="middle"
              dominant-baseline="central"
              :font-size="keyFontSize(nd.key)"
              font-weight="700"
              style="fill:var(--ink)"
            >
              {{ nd.key }}
            </text>
            <!-- 右上角 BF 胶囊 -->
            <rect
              :x="nd.x + 11"
              :y="nd.y - 25"
              width="25"
              height="16"
              rx="8"
              :style="`fill:${bfBadgeFill(formatBfNum(nd.bf))}`"
            />
            <text
              :x="nd.x + 23.5"
              :y="nd.y - 17"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="10"
              font-weight="700"
              style="fill:#ffffff"
            >
              {{ formatBfNum(nd.bf) }}
            </text>
            <!-- 左下角高度小标 -->
            <text
              :x="nd.x - 19"
              :y="nd.y + 18"
              text-anchor="end"
              font-size="10"
              style="fill:var(--ink-3)"
            >
              h={{ nd.height }}
            </text>
          </g>
        </svg>
      </div>

      <!-- 步进控制 -->
      <div class="ctrl l04-nav">
        <button type="button" class="btn" :disabled="frameIdx === 0" @click="prevFrame">← 上一步</button>
        <button
          type="button"
          class="btn primary"
          :disabled="frameIdx === timeline.length - 1"
          @click="nextFrame"
        >
          下一步 →
        </button>
        <button
          type="button"
          class="btn"
          :disabled="frameIdx === timeline.length - 1"
          @click="jumpEndFrame"
        >
          跳至终态
        </button>
        <button type="button" class="btn" @click="resetFrame">重置</button>
        <span class="l04-step-pill">帧 {{ frameIdx }} / {{ timeline.length - 1 }}</span>
      </div>

      <div class="stats">
        <div class="stat">
          <span>结点数 n</span>
          <b>{{ currentFrame.nodeCount }}</b>
        </div>
        <div class="stat">
          <span>当前树高 h</span>
          <b>{{ currentFrame.height }}</b>
        </div>
        <div class="stat">
          <span>AVL 上界 1.44 log₂(n+2)−0.33</span>
          <b class="ok-c">{{ avlUpperBound }}</b>
        </div>
        <div class="stat">
          <span>累计旋转次数</span>
          <b>{{ currentFrame.totalRotations }}</b>
        </div>
      </div>

      <div class="out prose">
        <span class="lbl">
          {{
            currentFrame.phase === 'rotate'
              ? `自动平衡完成 · ${currentFrame.rotationKind}`
              : currentFrame.phase === 'insert'
                ? `插入键 ${currentFrame.insertedKey}`
                : '准备就绪'
          }}
        </span>
        {{ currentFrame.message }}
      </div>

      <div v-if="currentFrame.parenForm" class="out" style="margin-top: 10px; font-size: 13px;">
        <span class="lbl">编程作业括号序列格式 (左子树 data,BF 右子树)</span>
        {{ currentFrame.parenForm }}
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.l04-top {
  justify-content: space-between;
  margin-top: 0;
}
.l04-caliber {
  font: 600 12px/1.4 var(--vp-font-family-mono);
  color: var(--def);
  background: var(--def-bg);
  border: 1px solid color-mix(in srgb, var(--def) 32%, transparent);
  padding: 3px 10px;
  border-radius: 99px;
}
.l04-subbf {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.l04-subbf-lbl {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-2);
}
.l04-stage {
  background: var(--diagram-bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 8px;
  margin: 10px 0;
  overflow-x: auto;
}
.l04-stage svg {
  display: block;
  width: 100%;
  max-width: 640px;
  height: auto;
  margin: 0 auto;
}
.l04-nav {
  align-items: center;
}
.l04-nav .btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.l04-step-pill {
  font: 600 12.5px var(--vp-font-family-mono);
  color: var(--ink-2);
  background: var(--bg2);
  border: 1px solid var(--line);
  border-radius: 99px;
  padding: 3px 10px;
}
.l04-legend {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink-3);
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.l04-legend .dot {
  display: inline-block;
  width: 12px;
  height: 3px;
  border-radius: 2px;
  vertical-align: middle;
}
.l04-legend .dot.cut {
  border-top: 2px dashed var(--warn);
  height: 0;
}
.l04-legend .dot.new {
  background: var(--ex);
}
.l04-table-box {
  margin-top: 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow-x: auto;
}
.l04-errata {
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--warn-bg);
  border: 1px solid color-mix(in srgb, var(--warn) 32%, transparent);
  color: var(--ink-2);
  font-size: 13px;
  line-height: 1.65;
}
.l04-seq-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 6px 0 8px;
}
.l04-chip {
  font: 600 12.5px var(--vp-font-family-mono);
  padding: 2px 9px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--vp-c-bg);
  color: var(--ink-3);
}
.l04-chip.done {
  background: var(--ex-bg);
  border-color: color-mix(in srgb, var(--ex) 38%, transparent);
  color: var(--ex);
}
.l04-chip.cur {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}
</style>
