<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  MASTER_PRESETS,
  analyzeMaster,
  fmtFn,
  fmtNum,
  type MasterPreset
} from '../lib/l01'

const a = ref(2)
const b = ref(2)
const k = ref(1)
const p = ref(0)
const activePreset = ref<string>('mergesort')

const bOptions = [
  { label: '3/2 (1.5)', value: 1.5 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 }
]

const kOptions = [
  { label: '0 (常数)', value: 0 },
  { label: '0.5 (√n)', value: 0.5 },
  { label: '1 (n)', value: 1 },
  { label: '1.5 (n^1.5)', value: 1.5 },
  { label: '2 (n²)', value: 2 },
  { label: '3 (n³)', value: 3 }
]

const pOptions = [-2, -1, 0, 1, 2]

function applyPreset(preset: MasterPreset) {
  activePreset.value = preset.id
  a.value = preset.a
  b.value = preset.b
  k.value = preset.k
  p.value = preset.p
}

function onManualChange() {
  activePreset.value = ''
}

const analysis = computed(() => analyzeMaster(a.value, b.value, k.value, p.value))

const formulaDisplay = computed(() => {
  const bLabel = Math.abs(b.value - 1.5) < 1e-6 ? '2n/3' : `n/${fmtNum(b.value, 2)}`
  const aLabel = a.value === 1 ? '' : `${a.value}`
  return `T(n) = ${aLabel}T(${bLabel}) + Θ(${fmtFn(k.value, p.value)})`
})

// 树状图分支可视化：实际画出 min(a, 3) 条显式分支，a > 3 时加省略标注
const branchCount = computed(() => Math.min(Math.max(1, Math.round(a.value)), 3))
const level1Xs = computed(() => {
  if (branchCount.value === 1) return [150]
  if (branchCount.value === 2) return [92, 208]
  return [64, 150, 236]
})
const level2Nodes = computed(() => {
  const nodes: Array<{ px: number; x: number }> = []
  if (branchCount.value === 1) {
    nodes.push({ px: 150, x: 150 })
  } else if (branchCount.value === 2) {
    nodes.push({ px: 92, x: 64 }, { px: 92, x: 120 }, { px: 208, x: 180 }, { px: 208, x: 236 })
  } else {
    // a >= 3：每枝画 2 个代表子节点以保持视觉清晰
    nodes.push(
      { px: 64, x: 42 },
      { px: 64, x: 86 },
      { px: 150, x: 128 },
      { px: 150, x: 172 },
      { px: 236, x: 214 },
      { px: 236, x: 258 }
    )
  }
  return nodes
})

const caseAccentStyle = computed(() => {
  const c = analysis.value.caseCode
  if (c === 'case1' || c === 'case2-leaf') return 'var(--def)'
  if (c === 'case3') return 'var(--ex)'
  if (c === 'case2-std') return 'var(--thm)'
  return 'var(--exam)'
})

const caseFillStyle = computed(() => {
  const c = analysis.value.caseCode
  if (c === 'case1' || c === 'case2-leaf') return 'var(--svg-accent-fill)'
  if (c === 'case3') return 'var(--svg-ok-fill)'
  if (c === 'case2-std') return 'var(--svg-thm-fill)'
  return 'var(--exam-bg)'
})
</script>

<template>
  <Widget title="Master 定理与递归树交互诊断器">
    <p class="widget-note">
      选择课内经典递推或自由调节参数 <i>a</i>, <i>b</i>, <i>k</i>, <i>p</i>（对应 <i>T</i>(<i>n</i>) = <i>a</i>·<i>T</i>(<i>n</i>/<i>b</i>) + Θ(<i>n</i><sup><i>k</i></sup> log<sup><i>p</i></sup> <i>n</i>)），实时对比临界指数 <i>E</i> = log<sub><i>b</i></sub> <i>a</i>、递归树各层工作量分布与主定理判定结论。
    </p>

    <div class="l01-presets">
      <button
        v-for="item in MASTER_PRESETS"
        :key="item.id"
        type="button"
        class="btn l01-preset-btn"
        :class="{ primary: activePreset === item.id }"
        @click="applyPreset(item)"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="ctrl l01-params">
      <label>
        子问题数 a = <b>{{ a }}</b>
        <input
          v-model.number="a"
          type="range"
          min="1"
          max="16"
          step="1"
          @input="onManualChange"
        >
      </label>

      <label>
        规模缩减 b
        <select v-model.number="b" @change="onManualChange">
          <option v-for="opt in bOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </label>

      <label>
        多项式次幂 k
        <select v-model.number="k" @change="onManualChange">
          <option v-for="opt in kOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </label>

      <label>
        对数次幂 p
        <div class="seg">
          <button
            v-for="pv in pOptions"
            :key="pv"
            type="button"
            :class="{ on: p === pv }"
            @click="p = pv; onManualChange()"
          >
            {{ pv }}
          </button>
        </div>
      </label>
    </div>

    <div class="out l01-formula-bar">
      <span class="lbl">当前递推式</span>
      <span class="l01-formula-text">{{ formulaDisplay }}</span>
      <span class="l01-case-pill" :style="{ color: caseAccentStyle, borderColor: caseAccentStyle }">
        {{ analysis.caseBadge }} · {{ analysis.dominance }}
      </span>
    </div>

    <div class="stats">
      <div class="stat">
        <b :style="{ color: caseAccentStyle }">{{ analysis.resultComplexity }}</b>
        <span>渐进复杂度解</span>
      </div>
      <div class="stat">
        <b>{{ analysis.criticalExpText }}</b>
        <span>临界指数 E = log_b(a)</span>
      </div>
      <div class="stat">
        <b>{{ analysis.leafCountText }}</b>
        <span>叶子总数 L = n^E</span>
      </div>
      <div class="stat">
        <b>{{ analysis.depthText }}</b>
        <span>递归树高 D</span>
      </div>
    </div>

    <div class="l01-viz-wrap">
      <svg viewBox="0 0 680 250" role="img" aria-label="递归树结构与各层工作量分布实时图">
        <defs>
          <marker
            id="l01-w-arr"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,1 L9,5 L0,9 z" style="fill:var(--svg-edge)" />
          </marker>
        </defs>

        <!-- 左侧标题：递归树拓扑 -->
        <text x="150" y="18" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--ink)">
          递归树拓扑（每层分支 ×{{ a }}）
        </text>
        <!-- 右侧标题：各层行和分布 -->
        <text x="495" y="18" text-anchor="middle" font-size="12.5" font-weight="700" style="fill:var(--ink)">
          各层工作量行和分布（相对占比）
        </text>

        <!-- 分隔竖线 -->
        <line x1="312" y1="12" x2="312" y2="238" style="stroke:var(--svg-grid); stroke-width:1.2; stroke-dasharray:4 4" />

        <!-- 树高标尺 -->
        <line x1="20" y1="42" x2="20" y2="214" style="stroke:var(--svg-edge); stroke-width:1.4" marker-start="url(#l01-w-arr)" marker-end="url(#l01-w-arr)" />
        <text x="26" y="132" font-size="10.5" style="fill:var(--ink-3)">D={{ analysis.depthText }}</text>

        <!-- 第 0 层到第 1 层连线 -->
        <line
          v-for="(x1, idx) in level1Xs"
          :key="'e0-' + idx"
          x1="150"
          y1="56"
          :x2="x1"
          y2="92"
          style="stroke:var(--svg-edge); stroke-width:1.6"
        />

        <!-- 第 1 层到第 2 层连线 -->
        <line
          v-for="(node, idx) in level2Nodes"
          :key="'e1-' + idx"
          :x1="node.px"
          y1="116"
          :x2="node.x"
          y2="146"
          style="stroke:var(--svg-edge); stroke-width:1.3"
        />

        <!-- 第 0 层节点（根） -->
        <rect
          x="114"
          y="34"
          width="72"
          height="24"
          rx="6"
          :style="{
            fill: analysis.dominance === '根层主导' ? caseFillStyle : 'var(--svg-node-bg)',
            stroke: analysis.dominance === '根层主导' ? caseAccentStyle : 'var(--svg-node-stroke)',
            strokeWidth: analysis.dominance === '根层主导' ? 2 : 1.5
          }"
        />
        <text x="150" y="46" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="700" style="fill:var(--ink)">
          f(n)
        </text>

        <!-- 第 1 层节点 -->
        <g v-for="(x1, idx) in level1Xs" :key="'n1-' + idx">
          <rect
            :x="x1 - 26"
            y="92"
            width="52"
            height="24"
            rx="6"
            style="fill:var(--svg-node-bg); stroke:var(--svg-node-stroke); stroke-width:1.4"
          />
          <text :x="x1" y="104" text-anchor="middle" dominant-baseline="central" font-size="10.5" style="fill:var(--ink-2)">
            f(n/b)
          </text>
        </g>
        <text v-if="a > 3" x="284" y="104" text-anchor="middle" font-size="11" style="fill:var(--ink-3)">
          …×{{ a }}
        </text>

        <!-- 第 2 层节点 -->
        <g v-for="(node, idx) in level2Nodes" :key="'n2-' + idx">
          <rect
            :x="node.x - 19"
            y="146"
            width="38"
            height="20"
            rx="5"
            style="fill:var(--svg-muted-fill); stroke:var(--svg-node-stroke); stroke-width:1.1"
          />
          <text :x="node.x" y="156" text-anchor="middle" dominant-baseline="central" font-size="9.5" style="fill:var(--ink-2)">
            f(n/b²)
          </text>
        </g>

        <!-- 省略点 -->
        <text x="150" y="186" text-anchor="middle" font-size="13" style="fill:var(--ink-3)">⋮ ⋮ ⋮</text>

        <!-- 叶子层 -->
        <rect
          x="44"
          y="200"
          width="212"
          height="26"
          rx="7"
          :style="{
            fill: analysis.dominance === '叶子主导' ? caseFillStyle : 'var(--svg-muted-fill)',
            stroke: analysis.dominance === '叶子主导' ? caseAccentStyle : 'var(--svg-node-stroke)',
            strokeWidth: analysis.dominance === '叶子主导' ? 2 : 1.3,
            strokeDasharray: analysis.dominance === '叶子主导' ? 'none' : '4 3'
          }"
        />
        <text x="150" y="213" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="700" style="fill:var(--ink)">
          叶子层：{{ analysis.leafCountText }} 个 Θ(1)
        </text>

        <!-- 右侧：第 0..4 层工作量条形图 -->
        <g v-for="(lv, idx) in analysis.levels" :key="'bar-' + lv.level">
          <text x="330" :y="48 + idx * 41" font-size="11.5" font-weight="600" style="fill:var(--ink-2)">
            {{ idx === analysis.levels.length - 1 ? '深层 ' + idx : '第 ' + idx + ' 层' }}
          </text>
          <!-- 轨道 -->
          <rect
            x="382"
            :y="36 + idx * 41"
            width="190"
            height="18"
            rx="5"
            style="fill:var(--svg-muted-fill); stroke:var(--svg-grid); stroke-width:1"
          />
          <!-- 填充条 -->
          <rect
            x="382"
            :y="36 + idx * 41"
            :width="Math.max(8, Math.round(lv.rowWorkRatio * 190))"
            height="18"
            rx="5"
            :style="{
              fill: caseAccentStyle,
              opacity: 0.25 + 0.7 * lv.rowWorkRatio
            }"
          />
          <text x="580" :y="49 + idx * 41" font-size="11" style="fill:var(--ink-2)">
            {{ lv.rowWorkDisplay }}
          </text>
        </g>
      </svg>
    </div>

    <div class="out prose l01-diag">
      <span class="lbl">诊断与证明要点（{{ analysis.standardApplicable ? '标准主定理直接适用' : '需用扩展主定理 / 递归树求和' }}）</span>
      <p style="margin: 4px 0 6px;">{{ analysis.explanation }}</p>
      <p style="margin: 0; font-size: 13px; color: var(--ink-3);">
        工作量趋势：{{ analysis.regularityText }}
      </p>
    </div>
  </Widget>
</template>

<style scoped>
.l01-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.l01-preset-btn {
  padding: 4px 10px;
  font-size: 12.5px;
}
.l01-params {
  gap: 10px 18px;
  padding: 10px 12px;
  background: var(--bg2);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.l01-formula-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 10px;
}
.l01-formula-bar .lbl {
  width: 100%;
  margin-bottom: -4px;
}
.l01-formula-text {
  font-size: 15.5px;
  font-weight: 700;
  color: var(--ink);
}
.l01-case-pill {
  font: 700 12px var(--vp-font-family-base);
  padding: 2px 10px;
  border-radius: 99px;
  border: 1px solid var(--accent);
  background: var(--paper);
}
.l01-viz-wrap {
  margin: 12px 0;
  padding: 12px;
  background: var(--diagram-bg);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow-x: auto;
}
.l01-viz-wrap svg {
  display: block;
  width: 100%;
  min-width: 520px;
  height: auto;
}
.l01-diag {
  margin-top: 8px;
}
</style>
