<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  createInitialState,
  formatNum,
  runThrashDemo,
  stepPop,
  stepPush,
  type SimState,
  type TablePolicy
} from '../lib/l02'

const policy = ref<TablePolicy>('quarter')
const state = ref<SimState>(createInitialState('quarter'))

function switchPolicy(next: TablePolicy) {
  policy.value = next
  state.value = createInitialState(next)
}

function doPush(times = 1) {
  let s = state.value
  for (let i = 0; i < times; i++) {
    if (s.m >= 64 && s.n >= 64) break
    s = stepPush(s)
  }
  state.value = s
}

function doPop(times = 1) {
  let s = state.value
  for (let i = 0; i < times; i++) {
    if (s.n <= 0) break
    s = stepPop(s)
  }
  state.value = s
}

function doThrash() {
  state.value = runThrashDemo(policy.value)
}

function doReset() {
  state.value = createInitialState(policy.value)
}

const latest = computed(() => state.value.steps[state.value.steps.length - 1])
const opCount = computed(() => Math.max(0, state.value.steps.length - 1))
const avgActual = computed(() =>
  opCount.value === 0 ? '0.00' : (latest.value.cumActual / opCount.value).toFixed(2)
)
const loadFactorText = computed(() =>
  state.value.m === 0 ? '0.00' : (state.value.n / state.value.m).toFixed(2)
)

// 展示最近最多 24 步的历史轨迹以保持图表紧凑清晰
const recentSteps = computed(() => {
  const all = state.value.steps.slice(1)
  return all.length > 24 ? all.slice(all.length - 24) : all
})

const maxChartY = computed(() => {
  let peak = 6
  for (const r of recentSteps.value) {
    peak = Math.max(peak, r.actualCost, r.phiAfter, r.amortizedCost)
  }
  return Math.ceil(peak / 2) * 2
})

const chartGeom = computed(() => {
  const list = recentSteps.value
  const padL = 42
  const padR = 18
  const padT = 18
  const padB = 30
  const plotW = 620 - padL - padR
  const plotH = 190 - padT - padB
  const maxY = maxChartY.value

  const toY = (v: number) => padT + plotH - (Math.max(0, v) / maxY) * plotH
  const count = Math.max(list.length, 1)
  const slotW = plotW / Math.max(count, 8)

  const items = list.map((rec, idx) => {
    const cx = padL + slotW * (idx + 0.5)
    return {
      rec,
      cx,
      barW: Math.min(18, Math.max(7, slotW * 0.45)),
      actualY: toY(rec.actualCost),
      phiY: toY(rec.phiAfter),
      amortY: toY(rec.amortizedCost),
      baseY: padT + plotH
    }
  })

  const phiPoints = items.map((it) => `${it.cx.toFixed(1)},${it.phiY.toFixed(1)}`).join(' ')
  const amortPoints = items.map((it) => `${it.cx.toFixed(1)},${it.amortY.toFixed(1)}`).join(' ')

  const ticks = [0, Math.round(maxY / 2), maxY].map((val) => ({
    val,
    y: toY(val)
  }))

  return { padL, padT, padB, plotW, plotH, baseY: padT + plotH, items, phiPoints, amortPoints, ticks }
})

const slotCount = computed(() => Math.min(state.value.m, 32))
const policyMeta = computed(() => {
  if (policy.value === 'quarter') {
    return {
      name: '1/4 缩容策略（稳定 O(1)）',
      phiFormula: 'Φ(n, m) = max(2n − m, m/2 − n)',
      boundHint: '无论 Push 还是 Pop，每步摊销代价严格满足 ĉᵢ ≤ 3！'
    }
  }
  if (policy.value === 'half-thrash') {
    return {
      name: '1/2 缩容反例（震荡 Θ(n)）',
      phiFormula: 'Φ(n, m) = max(2n − m, m/2 − n)，在 α = 1/2 缩容失效！',
      boundHint: '点击「演示边界抖动序列」，观察满载边界附近反复扩容/缩容导致 ĉᵢ 与均价暴涨！'
    }
  }
  return {
    name: '3 倍扩容（仅扩不缩，HW5 问 1）',
    phiFormula: 'Φ(n, m) = (3n − m) / 2',
    boundHint: '满载扩至 3m，每次 Push 摊销代价恒为 (2×3−1)/(3−1) = 2.5，但扩后空槽占比达 2/3。'
  }
})
</script>

<template>
  <Widget title="带缩减的 Array Doubling 摊销模拟器">
    <p class="widget-note">
      对比 <b>1/4 缩容（稳定 <i>O</i>(1)）</b>、<b>1/2 缩容反例（边界抖动退化）</b> 与 <b>3 倍扩容（HW5 任意倍率）</b>。实时观察数组槽位、单步实际代价 <i>c</i><sub><i>i</i></sub>、势能 Φ<sub><i>i</i></sub> 与均摊代价 ĉ<sub><i>i</i></sub> = <i>c</i><sub><i>i</i></sub> + ΔΦ<sub><i>i</i></sub> 的动态变化。
    </p>

    <div class="ctrl">
      <div class="seg">
        <button type="button" :class="{ on: policy === 'quarter' }" @click="switchPolicy('quarter')">
          1/4 缩容（稳定 O(1)）
        </button>
        <button type="button" :class="{ on: policy === 'half-thrash' }" @click="switchPolicy('half-thrash')">
          1/2 缩容（震荡反例）
        </button>
        <button type="button" :class="{ on: policy === 'grow-only-3x' }" @click="switchPolicy('grow-only-3x')">
          3 倍扩容（HW5）
        </button>
      </div>
    </div>

    <div class="ctrl">
      <button type="button" class="btn primary" :disabled="state.n >= 64" @click="doPush(1)">
        Push (+1)
      </button>
      <button type="button" class="btn" :disabled="state.n <= 0" @click="doPop(1)">
        Pop (−1)
      </button>
      <button type="button" class="btn" :disabled="state.n >= 64" @click="doPush(8)">
        连续 Push ×8
      </button>
      <button type="button" class="btn" :disabled="state.n <= 0" @click="doPop(8)">
        连续 Pop ×8
      </button>
      <button type="button" class="btn l02-demo-btn" @click="doThrash">
        演示边界抖动序列
      </button>
      <button type="button" class="btn" @click="doReset">
        重置
      </button>
    </div>

    <div class="stats">
      <div class="stat">
        <b>{{ state.n }} / {{ state.m }}</b>
        <span>元素数 n / 容量 m（α = {{ loadFactorText }}）</span>
      </div>
      <div class="stat">
        <b :class="{ 'bad-c': latest.actualCost > 3, 'ok-c': latest.actualCost <= 1 }">
          {{ latest.actualCost }}
        </b>
        <span>本步实际代价 cᵢ</span>
      </div>
      <div class="stat">
        <b>{{ formatNum(latest.phiAfter) }}</b>
        <span>当前势能 Φᵢ（ΔΦ = {{ latest.deltaPhi >= 0 ? '+' : '' }}{{ formatNum(latest.deltaPhi) }}）</span>
      </div>
      <div class="stat">
        <b :class="{ 'bad-c': latest.amortizedCost > 3.5, 'ok-c': latest.amortizedCost <= 3.5 }">
          {{ formatNum(latest.amortizedCost) }}
        </b>
        <span>本步均摊代价 ĉᵢ</span>
      </div>
      <div class="stat">
        <b>{{ avgActual }}</b>
        <span>历史平均实际代价（共 {{ opCount }} 步）</span>
      </div>
    </div>

    <!-- 数组槽位可视化 -->
    <div class="l02-slots-box">
      <div class="l02-slots-head">
        <span>数组容量槽位（{{ policyMeta.phiFormula }}）</span>
        <span class="l02-event-tag" :class="'ev-' + latest.event">
          {{ latest.note }}
        </span>
      </div>

      <div v-if="state.m === 0" class="l02-empty-slots">
        当前数组尚未分配空间（点击 Push 或「演示边界抖动序列」开始）
      </div>
      <div v-else class="l02-slot-grid">
        <span
          v-for="idx in slotCount"
          :key="idx"
          class="cell l02-slot"
          :class="{
            on: idx <= state.n,
            'l02-mark-half': state.m >= 2 && idx === Math.floor(state.m / 2),
            'l02-mark-quarter': policy === 'quarter' && state.m >= 4 && idx === Math.floor(state.m / 4)
          }"
        >
          {{ idx <= state.n ? idx : '·' }}
          <small>{{ idx - 1 }}</small>
        </span>
        <span v-if="state.m > 32" class="l02-more-slots">
          …共 {{ state.m }} 槽（已占 {{ state.n }} 槽）
        </span>
      </div>
      <div v-if="state.m >= 4" class="l02-legend-row">
        <span><i class="dot dot-occ" />已占用</span>
        <span><i class="dot dot-emp" />空槽</span>
        <span><i class="dot dot-half" />m/2 零势能线（α = 0.5）</span>
        <span v-if="policy === 'quarter'"><i class="dot dot-q" />m/4 缩容触发线（α = 0.25）</span>
      </div>
    </div>

    <!-- 实时 SVG 代价与势能轨迹图 -->
    <div class="l02-chart-wrap">
      <div class="l02-chart-legend">
        <span><i class="lg-bar" />实际代价 cᵢ（脉冲柱）</span>
        <span><i class="lg-phi" />势能 Φᵢ（折线）</span>
        <span><i class="lg-amort" />均摊代价 ĉᵢ（点线）</span>
      </div>

      <svg viewBox="0 0 620 198" role="img" aria-label="每步实际代价、势能与均摊代价变化曲线">
        <!-- 网格横线与 Y 轴刻度 -->
        <g v-for="tk in chartGeom.ticks" :key="'tk-' + tk.val">
          <line
            :x1="chartGeom.padL"
            :y1="tk.y"
            :x2="602"
            :y2="tk.y"
            style="stroke:var(--svg-grid); stroke-width:1"
          />
          <text
            :x="chartGeom.padL - 8"
            :y="tk.y + 4"
            text-anchor="end"
            font-size="10.5"
            style="fill:var(--ink-3)"
          >
            {{ tk.val }}
          </text>
        </g>

        <!-- 坐标轴 -->
        <line
          :x1="chartGeom.padL"
          :y1="chartGeom.padT"
          :x2="chartGeom.padL"
          :y2="chartGeom.baseY"
          style="stroke:var(--svg-edge); stroke-width:1.4"
        />
        <line
          :x1="chartGeom.padL"
          :y1="chartGeom.baseY"
          x2="602"
          :y2="chartGeom.baseY"
          style="stroke:var(--svg-edge); stroke-width:1.4"
        />

        <!-- 暂无数据提示 -->
        <text
          v-if="chartGeom.items.length === 0"
          x="320"
          y="105"
          text-anchor="middle"
          font-size="12.5"
          style="fill:var(--ink-3)"
        >
          执行操作后，此处实时绘制实际代价 cᵢ、势能 Φᵢ 与均摊代价 ĉᵢ 曲线
        </text>

        <!-- 实际代价柱状图 -->
        <g v-for="it in chartGeom.items" :key="'b-' + it.rec.step">
          <rect
            :x="it.cx - it.barW / 2"
            :y="it.actualY"
            :width="it.barW"
            :height="Math.max(2, it.baseY - it.actualY)"
            rx="3"
            :style="{
              fill:
                it.rec.event === 'expand'
                  ? 'var(--warn)'
                  : it.rec.event === 'shrink'
                    ? 'var(--exam)'
                    : 'var(--svg-prin-fill)',
              stroke:
                it.rec.event === 'expand'
                  ? 'var(--warn)'
                  : it.rec.event === 'shrink'
                    ? 'var(--exam)'
                    : 'var(--prin)',
              strokeWidth: 1,
              opacity: it.rec.event === 'none' ? 0.85 : 0.72
            }"
          />
          <text
            :x="it.cx"
            :y="chartGeom.baseY + 14"
            text-anchor="middle"
            font-size="9.5"
            style="fill:var(--ink-3)"
          >
            {{ it.rec.step }}
          </text>
          <text
            :x="it.cx"
            :y="chartGeom.baseY + 25"
            text-anchor="middle"
            font-size="9"
            :style="{ fill: it.rec.op === 'push' ? 'var(--ex)' : 'var(--warn)' }"
          >
            {{ it.rec.op === 'push' ? '+' : '−' }}
          </text>
        </g>

        <!-- 势能折线 -->
        <polyline
          v-if="chartGeom.items.length >= 2"
          :points="chartGeom.phiPoints"
          fill="none"
          style="stroke:var(--algo); stroke-width:2.2; stroke-linejoin:round"
        />
        <circle
          v-for="it in chartGeom.items"
          :key="'p-' + it.rec.step"
          :cx="it.cx"
          :cy="it.phiY"
          r="3.2"
          style="fill:var(--algo); stroke:var(--paper); stroke-width:1"
        />

        <!-- 均摊代价折线 -->
        <polyline
          v-if="chartGeom.items.length >= 2"
          :points="chartGeom.amortPoints"
          fill="none"
          style="stroke:var(--ex); stroke-width:2.2; stroke-dasharray:5 3"
        />
        <circle
          v-for="it in chartGeom.items"
          :key="'a-' + it.rec.step"
          :cx="it.cx"
          :cy="it.amortY"
          r="3.5"
          :style="{
            fill: it.rec.amortizedCost > 3.5 ? 'var(--warn)' : 'var(--ex)',
            stroke: 'var(--paper)',
            strokeWidth: 1
          }"
        />
      </svg>
    </div>

    <div class="out prose" style="margin-top: 10px;">
      <span class="lbl">总代价守恒检验（∑cᵢ + Φₙ − Φ₀ = ∑ĉᵢ）</span>
      <div>
        累计实际代价 ∑cᵢ = <b>{{ latest.cumActual }}</b>，
        当前势能 Φₙ = <b>{{ formatNum(latest.phiAfter) }}</b>，
        累计均摊代价 ∑ĉᵢ = <b>{{ formatNum(latest.cumAmortized) }}</b>
        （差值 ∑ĉᵢ − ∑cᵢ = {{ formatNum(latest.cumAmortized - latest.cumActual) }} = Φₙ ≥ 0）。
      </div>
      <div style="font-size: 13px; color: var(--ink-3); margin-top: 4px;">
        {{ policyMeta.boundHint }}
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.l02-demo-btn {
  border-color: var(--exam);
  color: var(--exam);
}
.l02-demo-btn:hover {
  background: var(--exam-bg);
  border-color: var(--exam);
  color: var(--exam);
}
.l02-slots-box {
  margin: 10px 0;
  padding: 10px 12px;
  background: var(--bg2);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.l02-slots-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ink-2);
  margin-bottom: 8px;
}
.l02-event-tag {
  font-weight: 600;
  padding: 1px 8px;
  border-radius: 99px;
  background: var(--paper);
  border: 1px solid var(--line);
}
.l02-event-tag.ev-expand {
  color: var(--warn);
  background: var(--warn-bg);
  border-color: color-mix(in srgb, var(--warn) 40%, transparent);
}
.l02-event-tag.ev-shrink {
  color: var(--exam);
  background: var(--exam-bg);
  border-color: color-mix(in srgb, var(--exam) 40%, transparent);
}
.l02-empty-slots {
  font-size: 13px;
  color: var(--ink-3);
  padding: 6px 0;
}
.l02-slot-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.l02-slot {
  width: 28px;
  height: 32px;
  font-size: 13px;
}
.l02-mark-half {
  box-shadow: inset 0 -3px 0 var(--algo);
}
.l02-mark-quarter {
  box-shadow: inset 0 -3px 0 var(--exam);
}
.l02-more-slots {
  font-size: 12.5px;
  color: var(--ink-3);
  margin-left: 6px;
}
.l02-legend-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--ink-3);
}
.dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 3px;
  margin-right: 4px;
  vertical-align: -1px;
}
.dot-occ { background: var(--accent); }
.dot-emp { background: var(--vp-c-bg); border: 1px solid var(--line); }
.dot-half { background: var(--algo); }
.dot-q { background: var(--exam); }

.l02-chart-wrap {
  margin-top: 10px;
  padding: 10px 12px 6px;
  background: var(--diagram-bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow-x: auto;
}
.l02-chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 12px;
  color: var(--ink-2);
  margin-bottom: 4px;
}
.lg-bar, .lg-phi, .lg-amort {
  display: inline-block;
  width: 12px;
  height: 8px;
  margin-right: 5px;
  vertical-align: middle;
  border-radius: 2px;
}
.lg-bar { background: var(--warn); opacity: 0.75; }
.lg-phi { background: var(--algo); height: 3px; }
.lg-amort { border-top: 2.5px dashed var(--ex); height: 0; }
.l02-chart-wrap svg {
  display: block;
  width: 100%;
  min-width: 480px;
  height: auto;
}
</style>
