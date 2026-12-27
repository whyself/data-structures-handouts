/* ==========================================================================
   第 10 讲：摊销分析（10-amortized-analysis.js）
   标杆重写版：13 屏极简引导推演 + 三模型自由沙盒 + 4 项严格总账审计
   覆盖：
     - 动机引入（单步最坏粗估 O(n²) vs 真实总代价 < 3n）
     - 聚合 / 记账 / 势能三法统一与望远镜划消证明
     - 动态数组（N 倍扩容权衡、1/2 半满缩容抖动反例、1/4 缩容分段势能）
     - MultiPop 栈（Φ = s）与 8 位二进制计数器（Φ = b + 聚合级数证明）
     - 10 → 10,000 步真实代码实测曲线（ZoomChart）
     - 全课程 6 大摊销场景总地图 + 考场 3 步构造势能演练
   ========================================================================== */
(function (global) {
  'use strict';

  const EPS = 1e-9;

  function roundNum(v) {
    return Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : Number(v.toFixed(3));
  }

  function fmtVal(v) {
    const r = roundNum(v);
    return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, '');
  }

  function fmtSigned(v) {
    const r = roundNum(v);
    if (Math.abs(r) < EPS) return '0';
    return (r > 0 ? '+' : '−') + fmtVal(Math.abs(r));
  }

  function fmtAddSigned(v) {
    const r = roundNum(v);
    if (Math.abs(r) < EPS) return '+ 0';
    return (r > 0 ? '+ ' : '− ') + fmtVal(Math.abs(r));
  }

  function toSub(n) {
    const map = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
    return String(n).replace(/\d/g, d => map[d] || d);
  }

  function parseStrictInt(raw, min = 1, max = 20) {
    const s = String(raw ?? '').trim();
    if (!/^-?\d+$/.test(s)) return { ok: false, err: `请输入 [${min}, ${max}] 之间的整数。` };
    const v = Number(s);
    if (!Number.isSafeInteger(v) || v < min || v > max) {
      return { ok: false, err: `请输入 [${min}, ${max}] 范围内的整数。` };
    }
    return { ok: true, val: v };
  }

  /* ========================================================================
     一、三大核心数学模型（纯逻辑，支持浏览器与 Node 自测共用）
     ======================================================================== */

  class DynamicArrayModel {
    constructor(opts = {}) {
      this.mode = opts.mode || 'shrink_quarter'; // 'grow' | 'shrink_quarter' | 'shrink_half'
      this.factor = this.mode === 'grow' ? (opts.factor || 2) : 2;
      this.reset();
    }

    reset() {
      this.cap = 0;
      this.items = [];
      this.nextVal = 1;
      this.stepCount = 0;
      this.phi0 = 0;
      this.phi = 0;
      this.sumActual = 0;
      this.sumAmort = 0;
      this.history = [];
      this.lastCopyCount = 0;
      this.lastFocusIndices = [];
    }

    get n() { return this.items.length; }

    get bound() {
      if (this.mode === 'grow') return (2 * this.factor - 1) / (this.factor - 1);
      return 3;
    }

    get phiFormulaText() {
      if (this.mode === 'grow') {
        if (this.factor === 2) return 'Φ = max(0, 2n − C)';
        if (this.factor === 3) return 'Φ = max(0, (3n − C) / 2)';
        return 'Φ = max(0, 3n − 2C)';
      }
      return 'Φ = 2n − C（n ≥ C/2）；C/2 − n（n < C/2）';
    }

    computePhiParts(n, C) {
      if (C === 0) return { total: 0, growPart: 0, shrinkPart: 0 };
      if (this.mode === 'grow') {
        const g = Math.max(0, (this.factor * n - C) / (this.factor - 1));
        return { total: g, growPart: g, shrinkPart: 0 };
      }
      if (n >= C / 2) {
        const g = 2 * n - C;
        return { total: g, growPart: g, shrinkPart: 0 };
      }
      const s = C / 2 - n;
      return { total: s, growPart: 0, shrinkPart: s };
    }

    _record(opName, actual, copyCount, note, focusIndices) {
      const prevPhi = this.phi;
      const parts = this.computePhiParts(this.n, this.cap);
      const nextPhi = parts.total;
      const deltaPhi = nextPhi - prevPhi;
      const amort = actual + deltaPhi;

      this.stepCount += 1;
      this.phi = nextPhi;
      this.sumActual += actual;
      this.sumAmort += amort;
      this.lastCopyCount = copyCount;
      this.lastFocusIndices = focusIndices || [];

      const rec = {
        step: this.stepCount, op: opName, n: this.n, cap: this.cap,
        actual, copyCount, prevPhi, phi: nextPhi,
        growPart: parts.growPart, shrinkPart: parts.shrinkPart,
        deltaPhi, amort, sumActual: this.sumActual, sumAmort: this.sumAmort, note
      };
      this.history.push(rec);
      return rec;
    }

    insert(val) {
      const v = val !== undefined ? val : this.nextVal++;
      if (this.cap === 0) {
        this.cap = 1;
        this.items.push(v);
        return this._record('Insert(首配)', 1, 0, `空表首配 C=1，写入 ${v}（实际 1）`, [0]);
      }
      if (this.n === this.cap) {
        const oldC = this.cap;
        const newC = Math.max(oldC + 1, Math.ceil(oldC * this.factor));
        const copyCount = oldC;
        this.cap = newC;
        this.items.push(v);
        const actual = copyCount + 1;
        const focus = Array.from({ length: this.n }, (_, i) => i);
        return this._record(
          `Insert(扩容 ${oldC}→${newC})`,
          actual, copyCount,
          `表满触发 ${this.factor}× 扩容：C 从 ${oldC}→${newC}，复制 ${copyCount} 项 + 写入 ${v}（实际 ${actual}）`,
          focus
        );
      }
      this.items.push(v);
      return this._record('Insert', 1, 0, `直接写入槽 [${this.n - 1}] = ${v}，未扩容（实际 1）`, [this.n - 1]);
    }

    remove() {
      if (this.n === 0) return null;
      const removed = this.items.pop();
      const nAfter = this.n;

      if (this.mode === 'grow') {
        return this._record('Delete', 1, 0, `删去末尾 ${removed}（纯扩容模式不缩容，C=${this.cap}，实际 1）`, []);
      }
      if (nAfter === 0) {
        const oldC = this.cap;
        this.cap = 0;
        return this._record(`Delete(释空 ${oldC}→0)`, 1, 0, `删去末项 ${removed}，表空释放容量（实际 1）`, []);
      }

      const needShrink =
        (this.mode === 'shrink_half' && nAfter < this.cap / 2) ||
        (this.mode === 'shrink_quarter' && nAfter <= this.cap / 4);

      if (needShrink && this.cap >= 2) {
        const oldC = this.cap;
        const newC = Math.max(1, Math.floor(oldC / 2));
        const copyCount = nAfter;
        this.cap = newC;
        const actual = 1 + copyCount;
        const trig = this.mode === 'shrink_half' ? 'n < C/2' : 'n ≤ C/4';
        const focus = Array.from({ length: nAfter }, (_, i) => i);
        return this._record(
          `Delete(缩容 ${oldC}→${newC})`,
          actual, copyCount,
          `删 ${removed} 后满足 ${trig}，缩半 C: ${oldC}→${newC}，搬移 ${copyCount} 项（实际 ${actual}）`,
          focus
        );
      }
      return this._record('Delete', 1, 0, `删去 ${removed}，当前 ${nAfter}/${this.cap} 未缩容（实际 1）`, []);
    }

    seedFromEmpty(targetN) {
      this.reset();
      for (let i = 0; i < targetN; i++) this.insert();
      return this;
    }
  }

  class MultiPopStackModel {
    constructor() { this.reset(); }

    reset() {
      this.stack = [];
      this.nextVal = 1;
      this.stepCount = 0;
      this.phi0 = 0;
      this.phi = 0;
      this.sumActual = 0;
      this.sumAmort = 0;
      this.history = [];
      this.lastPopped = [];
    }

    get s() { return this.stack.length; }
    get bound() { return 2; }
    get phiFormulaText() { return 'Φ(S) = s（当前栈内元素个数）'; }

    _record(opName, actual, note) {
      const prevPhi = this.phi;
      const nextPhi = this.s;
      const deltaPhi = nextPhi - prevPhi;
      const amort = actual + deltaPhi;
      this.stepCount += 1;
      this.phi = nextPhi;
      this.sumActual += actual;
      this.sumAmort += amort;
      const rec = {
        step: this.stepCount, op: opName, s: this.s, actual,
        prevPhi, phi: nextPhi, deltaPhi, amort,
        sumActual: this.sumActual, sumAmort: this.sumAmort, note
      };
      this.history.push(rec);
      return rec;
    }

    push(val) {
      const v = val !== undefined ? val : this.nextVal++;
      this.stack.push(v);
      this.lastPopped = [];
      return this._record(`Push(${v})`, 1, `压入 ${v}：实际 1，ΔΦ = +1，均摊 ĉ = 1 + 1 = 2`);
    }

    pop() {
      if (this.s === 0) return null;
      const v = this.stack.pop();
      this.lastPopped = [v];
      return this._record(`Pop()→${v}`, 1, `弹出 ${v}：实际 1，ΔΦ = −1，均摊 ĉ = 1 − 1 = 0`);
    }

    multiPop(k) {
      const want = Math.max(1, Math.floor(k || 1));
      const actual = Math.min(this.s, want);
      const popped = [];
      for (let i = 0; i < actual; i++) popped.push(this.stack.pop());
      this.lastPopped = popped;
      return this._record(
        `MultiPop(${want})`,
        actual,
        actual === 0
          ? `空栈执行 MultiPop(${want})：弹出 0 项，ΔΦ = 0，均摊 0`
          : `连弹 min(s,${want}) = ${actual} 项 [${popped.join(', ')}]：实际 ${actual}，ΔΦ = −${actual}，均摊 ĉ = 0`
      );
    }
  }

  class BinaryCounterModel {
    constructor(width = 8) { this.width = width; this.reset(); }

    reset() {
      this.bits = new Array(this.width).fill(0);
      this.value = 0;
      this.stepCount = 0;
      this.phi0 = 0;
      this.phi = 0;
      this.sumActual = 0;
      this.sumAmort = 0;
      this.history = [];
      this.lastCleared = [];
      this.lastSet = -1;
    }

    get onesCount() {
      let c = 0;
      for (let i = 0; i < this.width; i++) c += this.bits[i];
      return c;
    }
    get bound() { return 2; }
    get phiFormulaText() { return 'Φ(A) = b（计数器中 1 的个数）'; }
    get bitString() {
      let s = '';
      for (let i = this.width - 1; i >= 0; i--) s += this.bits[i];
      return s;
    }

    increment() {
      const prevPhi = this.phi;
      let i = 0;
      const cleared = [];
      while (i < this.width && this.bits[i] === 1) {
        this.bits[i] = 0;
        cleared.push(i);
        i += 1;
      }
      let setIdx = -1;
      if (i < this.width) { this.bits[i] = 1; setIdx = i; }
      this.value = (this.value + 1) % (1 << this.width);
      this.lastCleared = cleared;
      this.lastSet = setIdx;

      const t = cleared.length;
      const actual = t + (setIdx >= 0 ? 1 : 0);
      const nextPhi = this.onesCount;
      const deltaPhi = nextPhi - prevPhi;
      const amort = actual + deltaPhi;

      this.stepCount += 1;
      this.phi = nextPhi;
      this.sumActual += actual;
      this.sumAmort += amort;

      const note = setIdx >= 0
        ? `低位 ${t} 个 1→0 清零，b${toSub(setIdx)} 由 0→1：实际翻 ${actual} 位，ΔΦ = 1 − ${t} = ${fmtSigned(deltaPhi)}，均摊 ĉ = ${amort}`
        : `满值回绕：全部 ${t} 位 1→0 清零：实际翻 ${actual} 位，ΔΦ = −${t}，均摊 ĉ = 0`;

      const rec = {
        step: this.stepCount, value: this.value, bitStr: this.bitString,
        t, setIdx, actual, prevPhi, phi: nextPhi, deltaPhi, amort,
        sumActual: this.sumActual, sumAmort: this.sumAmort, note
      };
      this.history.push(rec);
      return rec;
    }

    jumpToValue(target) {
      this.reset();
      const lim = Math.max(0, Math.min((1 << this.width) - 1, Math.floor(target)));
      for (let i = 0; i < lim; i++) this.increment();
      return this;
    }
  }

  /**
   * 统一 4 项总账严格审计（全部使用 Unicode 上下标，绝无裸 _ 或 ^）
   */
  function auditLedger(model) {
    const hist = model.history;
    const phi0 = model.phi0;
    const curPhi = model.phi;
    const bound = model.bound;

    let minPhi = phi0;
    let maxStepErr = 0;
    let worstAmort = -Infinity;
    let worstStep = null;

    for (const h of hist) {
      if (h.phi < minPhi) minPhi = h.phi;
      const err = Math.abs(h.amort - (h.actual + h.phi - h.prevPhi));
      if (err > maxStepErr) maxStepErr = err;
      if (h.amort > worstAmort) { worstAmort = h.amort; worstStep = h; }
    }

    const diffSum = model.sumAmort - model.sumActual;
    const expectedDiff = curPhi - phi0;
    const conserveErr = Math.abs(diffSum - expectedDiff);

    const ok1 = minPhi >= phi0 - EPS;
    const ok2 = maxStepErr < 1e-7;
    const ok3 = conserveErr < 1e-7 && diffSum >= -EPS;
    const ok4 = hist.length === 0 || worstAmort <= bound + 1e-7;
    const stepSub = toSub(model.stepCount);

    return [
      {
        name: '1. 势能非负条件 Φₖ ≥ Φ₀ = 0',
        ok: ok1,
        detail: `全程最小势能 min Φ = ${fmtVal(minPhi)}，当前 Φ${stepSub} = ${fmtVal(curPhi)} ≥ ${fmtVal(phi0)}`
      },
      {
        name: '2. 逐步恒等式 ĉₖ = cₖ + Φₖ − Φₖ₋₁',
        ok: ok2,
        detail: hist.length
          ? `已验算 ${hist.length} 步，误差 ${maxStepErr.toExponential(1)}（最新：${fmtVal(hist[hist.length - 1].actual)} ${fmtAddSigned(hist[hist.length - 1].deltaPhi)} = ${fmtVal(hist[hist.length - 1].amort)}）`
          : '初始状态恒成立'
      },
      {
        name: '3. 总账守恒 ∑ĉᵢ − ∑cᵢ = Φₖ − Φ₀ ≥ 0',
        ok: ok3,
        detail: `∑ĉ = ${fmtVal(model.sumAmort)}，∑c = ${fmtVal(model.sumActual)}，结余 ${fmtVal(diffSum)} = Φ${stepSub} − Φ₀`
      },
      {
        name: `4. 单步均摊常数上界 ĉₖ ≤ ${fmtVal(bound)}`,
        ok: ok4,
        detail: hist.length === 0
          ? `理论常数界 B = ${fmtVal(bound)}`
          : ok4
            ? `已执行 ${hist.length} 步，最大单步均摊 max ĉ = ${fmtVal(worstAmort)} ≤ ${fmtVal(bound)}，严守 O(1)`
            : `违背常数界！第 ${worstStep.step} 步（${worstStep.op}）均摊 ĉ = ${fmtVal(worstAmort)} > ${fmtVal(bound)}（半满缩容退化！）`
      }
    ];
  }

  /**
   * 大规模对抗实验：半满缩容边界抖动 vs 1/4 缩容稳定界
   */
  function runThresholdExperiment(totalSteps) {
    const halfArr = new DynamicArrayModel({ mode: 'shrink_half' });
    const qtrArr = new DynamicArrayModel({ mode: 'shrink_quarter' });

    const ops = [];
    const baseInit = Math.min(totalSteps, Math.max(4, Math.min(16, Math.floor(totalSteps / 3))));
    for (let i = 0; i < baseInit; i++) ops.push('ins');

    let curN = baseInit, curCap = 1;
    while (curCap < curN) curCap *= 2;
    let phaseSteps = 0;

    while (ops.length < totalSteps) {
      if (phaseSteps === 0) {
        const targetCap = Math.min(256, Math.max(8, curCap));
        while (curN <= targetCap && ops.length < totalSteps) { ops.push('ins'); curN += 1; }
        curCap = targetCap * 2;
        phaseSteps = Math.max(12, Math.min(48, Math.floor(totalSteps / 12)));
      } else {
        for (const p of ['del', 'del', 'ins', 'ins']) {
          if (ops.length >= totalSteps) break;
          if (p === 'del' && curN <= 2) { ops.push('ins'); curN += 1; }
          else { ops.push(p); curN += (p === 'ins' ? 1 : -1); }
        }
        phaseSteps = Math.max(0, phaseSteps - 4);
      }
    }

    const seriesAvg = [], seriesStep = [];
    const stride = totalSteps <= 100 ? 1 : Math.ceil(totalSteps / 90);
    let maxHalfStep = 0, maxQtrStep = 0, maxQtrAmort = 0;
    // 窗口最大值聚合：绝不因固定步长周期共振漏掉半满缩容尖峰
    let winH = 0, winHOp = '', winHStep = 1, winQ = 0, winQOp = '', winQStep = 1, winStart = 1;

    for (let i = 0; i < ops.length; i++) {
      const rH = ops[i] === 'ins' ? halfArr.insert() : halfArr.remove();
      const rQ = ops[i] === 'ins' ? qtrArr.insert() : qtrArr.remove();
      const aH = rH ? rH.actual : 0, aQ = rQ ? rQ.actual : 0;
      if (aH > maxHalfStep) maxHalfStep = aH;
      if (aQ > maxQtrStep) maxQtrStep = aQ;
      if (rQ && rQ.amort > maxQtrAmort) maxQtrAmort = rQ.amort;

      const k = i + 1;
      if (aH >= winH) { winH = aH; winHOp = rH ? rH.op : ''; winHStep = k; }
      if (aQ >= winQ) { winQ = aQ; winQOp = rQ ? rQ.op : ''; winQStep = k; }

      if (k === 1 || k === ops.length || k % stride === 0) {
        const avgH = halfArr.sumActual / k;
        const avgQ = qtrArr.sumActual / k;
        seriesAvg.push({
          x: k, actual: avgH, amort: avgQ,
          tipHtml: `第 ${k} 步（n=${qtrArr.n}）<br>1/2 缩容均值 <b>${avgH.toFixed(2)}</b><br>1/4 缩容均值 <b>${avgQ.toFixed(2)}</b>`
        });
        const winLbl = winStart === k ? `第 ${k} 步` : `第 ${winStart}..${k} 步窗口峰值`;
        seriesStep.push({
          x: k, actual: winH, amort: winQ,
          tipHtml: `${winLbl}<br>1/2 缩容峰值 <b>${winH}</b>（#${winHStep} ${winHOp}）<br>1/4 缩容峰值 <b>${winQ}</b>（#${winQStep} ${winQOp}）`
        });
        winH = 0; winQ = 0; winStart = k + 1;
      }
    }

    return {
      totalSteps: ops.length,
      halfSum: halfArr.sumActual, halfAvg: halfArr.sumActual / ops.length, halfMaxStep: maxHalfStep,
      qtrSum: qtrArr.sumActual, qtrAvg: qtrArr.sumActual / ops.length, qtrAmortAvg: qtrArr.sumAmort / ops.length,
      qtrMaxStep: maxQtrStep, qtrMaxAmort: maxQtrAmort, seriesAvg, seriesStep
    };
  }

  const exportedEngine = { DynamicArrayModel, MultiPopStackModel, BinaryCounterModel, auditLedger, runThresholdExperiment, parseStrictInt };
  global.Amortized10Engine = exportedEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = exportedEngine;
  if (typeof document === 'undefined') return;

  /* ========================================================================
     二、13 屏极简引导推演 + 三模型自由沙盒
     ======================================================================== */
  const { escapeHtml, renderAudit, ZoomChart } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    // 一、动机与三大方法（1–3）
    { stage: '一、动机与三大方法', title: '单步最坏太悲观：为何需要摊销分析？' },
    { stage: '一、动机与三大方法', title: '同题三法：聚合、记账与势能完全等价' },
    { stage: '一、动机与三大方法', title: '证明 ①：望远镜划消与 Φ ≥ Φ₀ 铁律' },
    // 二、动态数组扩缩容（4–7）
    { stage: '二、动态数组扩缩容', title: '倍增动态数组：势能水位如何抵扣扩容搬家' },
    { stage: '二、动态数组扩缩容', title: '任意 N 倍扩容（1.5× / 2× / 3×）：时间与空间权衡' },
    { stage: '二、动态数组扩缩容', title: '踩坑反例：半满就缩容引发的边界抖动' },
    { stage: '二、动态数组扩缩容', title: '1/4 缩容救场：V 形分段势能守住双向 O(1)' },
    // 三、经典栈与计数器（8–9）
    { stage: '三、栈与二进制计数器', title: 'MultiPop 栈：以栈深 Φ = s 抵消批量弹出' },
    { stage: '三、栈与二进制计数器', title: '二进制计数器：8 位连环进位的均摊 ĉ = 2' },
    // 四、实测、证明与全课程总图（10–13）
    { stage: '四、实测与全课程总图', title: '真实代码实测：1/2 抖动 vs 1/4 缩容（万步曲线）' },
    { stage: '四、实测与全课程总图', title: '证明 ②：二进制计数器 1 + 1/2 + 1/4 + … < 2' },
    { stage: '四、实测与全课程总图', title: '全课程摊销分析地图：6 大结构势能速查' },
    { stage: '四、实测与全课程总图', title: '考场实战：3 步自己设计出合法势能 Φ' }
  ];

  const COURSE_SUMMARY = [
    {
      id: 'array', name: '动态数组扩缩容',
      spike: '表满扩容搬 C 项 O(n)；缩容搬 n′ 项 O(n)',
      phi: '2× 扩 + 1/4 缩：Φ = 2n − C (n ≥ C/2)，C/2 − n (n < C/2)',
      deduct: '扩容时 Φ 从 C 骤降至 2，ΔΦ = 2 − C 抵消 C 次搬移（ĉ = 3）；1/4 缩容时 Φ 从 C/4 归 0，精准抵消搬移（ĉ = 2）。',
      bound: 'Insert / Delete 均摊 O(1)', source: 'Hashing.pptx p19–p25 · DS5',
      gotoScreen: 3, link: null, linkText: '回看本讲屏 4 →'
    },
    {
      id: 'stack_counter', name: 'MultiPop 栈 & 二进制计数器',
      spike: 'MultiPop 连弹 s 项 O(n)；Increment 连翻 w 位 O(w)',
      phi: '栈：Φ = s（元素数）；计数器：Φ = b（比特 1 的个数）',
      deduct: 'MultiPop 弹 r 项时 ΔΦ = −r ⇒ ĉ = 0（Push 均摊 2）；计数器清零 t 个 1 并置位 1 个 0，实际 t+1、ΔΦ = 1−t ⇒ ĉ = 2。',
      bound: '各操作均摊 O(1)', source: 'Hashing.pptx p24, p26',
      gotoScreen: 7, link: null, linkText: '回看本讲屏 8 →'
    },
    {
      id: 'splay', name: '伸展树（Splay Tree）',
      spike: '单次沿单链旋转至根可达 O(n) 步',
      phi: 'Φ(T) = ∑ r(v)，其中秩 r(v) = log₂ size(v)',
      deduct: '每步 Zig-Zig / Zig-Zag 满足 ĉ ≤ 3(r′(x) − r(x))，望远镜求和全过程总均摊 ≤ 3(r(root) − r(x)) + 1 = O(log n)。',
      bound: 'Find / Insert / Delete 均摊 O(log n)', source: '伸展树.pptx p16–p24 · DS6',
      link: '05-splay-tree.html', linkText: '前往 05 伸展树 →'
    },
    {
      id: 'scapegoat', name: '替罪羊树（Scapegoat Tree）',
      spike: '失衡拍平重建整棵子树 O(|v|)',
      phi: 'Φ(T) = D（墓碑数）+ ∑ 偏斜量 φ′(v)',
      deduct: '结点 v 触发重建前必积累 Ω(|v|) 次插入，重建为完美平衡树后偏斜势能归零，恰好支付重建开销。',
      bound: 'Insert / Delete 均摊 O(log n)', source: 'ScapegoatTree.pdf · DS4',
      link: '06-scapegoat-dsw.html', linkText: '前往 06 替罪羊树 →'
    },
    {
      id: 'fib', name: '斐波那契堆（Fibonacci Heap）',
      spike: 'ExtractMin 合并 O(n) 棵树；DecreaseKey 级联剪切 c 次',
      phi: 'Φ(H) = t(H) + 2m(H)（根表树数 + 2×标黑结点数）',
      deduct: '每次树合并令 t 减 1 抵消合并费；每次级联剪切消 1 标记（−2）增 1 根（+1），ΔΦ = −1 抵消剪切费。',
      bound: 'Insert/Merge/DecKey O(1)，ExtractMin O(log n)', source: '斐波那契堆.pptx p1–p30',
      link: '09-fibonacci-heap.html', linkText: '前往 09 斐波那契堆 →'
    },
    {
      id: 'uf', name: '并查集（wUnion + cFind）',
      spike: '单次路径压缩 cFind 沿长 k 路径改指针 O(log n)',
      phi: '按秩分组记账法：group(v) = log*(1 + rank(v))',
      deduct: 'cFind 对同组边每条记账 −2 抵消指针重写，跨组边至多 log*(n+1) 条；每次抵扣父秩必增，每结点抵扣上限可被 makeSet 预存覆盖。',
      bound: 'n 次建集 + m 次操作共 O((n+m) log* n)', source: '8、并查集.pptx p26–p43',
      link: null, linkText: '源自课件 8、并查集.pptx'
    }
  ];

  const QUIZ_ITEMS = [
    {
      title: '题 ①：两个栈（In 栈 + Out 栈）实现队列 Queue',
      q: 'Enqueue 压入 In 栈（O(1)）；Dequeue 若 Out 栈空，就把 In 栈全部倒进 Out 栈（最坏 O(n)）。势能 Φ 应选哪个？',
      opts: [
        { text: 'Φ = 2 × |In|（In 栈元素数的 2 倍）', ok: true, exp: '答对！Enqueue 令 |In|+1 ⇒ ĉ = 1 + 2 = 3；倒栈搬运 k 项时实际 k+1、ΔΦ = −2k ⇒ ĉ ≤ 1 − k ≤ 1（严格 O(1)）！' },
        { text: 'Φ = |Out|（Out 栈元素数）', ok: false, exp: '不对！倒栈时 |Out| 从 0 暴增到 k，ΔΦ = +k 反而雪上加霜，没法抵消搬运开销。' },
        { text: 'Φ = |In| + |Out|', ok: false, exp: '不对！倒栈前后总元素数 |In|+|Out| 没减少（ΔΦ = 0），根本扣不掉 k 次搬运代价。' }
      ]
    },
    {
      title: '题 ②：支持 Reset() 一键清零的 8 位二进制计数器',
      q: '若允许随时调用 Reset()（从最高位一路把所有 1 清零，最坏 O(k)），还要让 Increment 和 Reset 均摊 O(1)，记账/势能要怎么改？',
      opts: [
        { text: '维护最高位指针 maxOne，取 Φ = 2b（或 b + maxOne）', ok: true, exp: '答对！只要把 Reset 扫描过的非 1 位置也由 Increment 步进 maxOne 时预先存好势能，Reset 归零时 ΔΦ 恰好全部抵消！' },
        { text: '保持 Φ = b（1 的个数）不变就行', ok: false, exp: '不够！若只清零到最高位 1，实际扫描步数是 maxOne+1 而非 b，全 0 间隙的扫描费会无法被 b 抵消。' }
      ]
    },
    {
      title: '题 ③：2× 扩容、改为 n ≤ C/3 时缩半为 C/2，是否仍是 O(1)？',
      q: '如果把 1/4 缩容放宽为 1/3 缩容（即 n ≤ C/3 时缩容到 C/2），还能保住双向 O(1) 均摊吗？',
      opts: [
        { text: '能！因为 1/3 与 1/2 之间仍有固定间距 C/6 = Ω(C)', ok: true, exp: '答对！只要缩容阈值 αₘᵢₙ 严格小于扩/缩后的落点 1/2，每次扩缩之间至少隔 (1/2 − αₘᵢₙ)·C = Ω(C) 次操作；取 Φ = 3(C/2 − n)，在 n = C/3 缩容瞬间 Φ 从 C/2 归 0，刚好抵消 C/3 次搬移（均摊 ≤ 1）！' },
        { text: '不能，必须严格等于 1/4 才行', ok: false, exp: '其实 1/4 只是系数最漂亮的整数选择；只要 αₘᵢₙ < 1/2（如 1/3），一样有固定缓冲带保住 O(1)！' }
      ]
    }
  ];

  const activeTimers = new Set();
  function clearAllTimers() { activeTimers.forEach(id => clearTimeout(id)); activeTimers.clear(); }

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    return out + `<span>步骤 ${step + 1} / ${total}</span></div>`;
  }

  /* 全局页面状态 */
  const state = {
    mode: 'story',
    screen: 0,
    // 屏 1
    s1N: 16,
    // 屏 2
    s2Method: 'pot',
    // 屏 3
    s3Step: 0, s3BadPhi: false,
    // 屏 4
    s4Arr: new DynamicArrayModel({ mode: 'grow', factor: 2 }),
    // 屏 5
    s5Factor: 2, s5N: 24,
    // 屏 6
    s6Arr: new DynamicArrayModel({ mode: 'shrink_half' }), s6JitCount: 0,
    // 屏 7
    s7Arr: new DynamicArrayModel({ mode: 'shrink_quarter' }),
    // 屏 8
    s8Stack: new MultiPopStackModel(),
    // 屏 9
    s9Counter: new BinaryCounterModel(8),
    // 屏 10
    s10Steps: 1000, s10Metric: 'avg', s10Cache: {},
    // 屏 11
    s11N: 16,
    // 屏 12
    s12Pick: 'array',
    // 屏 13
    s13QuizIdx: 0, s13Picked: null,
    // 自由沙盒
    sbType: 'array',
    sbArrMode: 'shrink_quarter',
    sbArrFactor: 2,
    sbModel: new DynamicArrayModel({ mode: 'shrink_quarter', factor: 2 }),
    sbMsg: '提示：每执行一步操作，下方势能账本与 4 项总账不等式会实时重算验真。',
    sbErr: false
  };

  function seedStoryModels() {
    state.s4Arr = new DynamicArrayModel({ mode: 'grow', factor: 2 });
    state.s4Arr.seedFromEmpty(4);
    state.s6Arr = new DynamicArrayModel({ mode: 'shrink_half' });
    state.s6Arr.seedFromEmpty(5); // 刚扩到 C=8, n=5
    state.s6JitCount = 0;
    state.s7Arr = new DynamicArrayModel({ mode: 'shrink_quarter' });
    state.s7Arr.seedFromEmpty(4); // C=4, n=4 -> 再删或先扩到 8
    state.s7Arr.insert(); // 扩到 C=8, n=5
    state.s8Stack = new MultiPopStackModel();
    [10, 20, 30, 40].forEach(v => state.s8Stack.push(v));
    state.s9Counter = new BinaryCounterModel(8);
    state.s9Counter.jumpToValue(15); // 00001111，点一次立刻看 5 位连环翻转！
  }
  seedStoryModels();

  /* 公共辅助渲染：数组槽位条 + 蓄水势能条 */
  function renderArraySlotsHtml(arr, opts = {}) {
    if (arr.cap === 0) return '<div style="font-size:13.5px;color:var(--sub);padding:8px 0;">空动态数组（C = 0，点击插入触发首次分配）</div>';
    const focusSet = new Set(arr.lastFocusIndices || []);
    const showCap = Math.min(arr.cap, opts.maxShow || 32);
    let html = '<div class="slotBar">';
    for (let i = 0; i < showCap; i++) {
      const filled = i < arr.n;
      const isHot = focusSet.has(i);
      const isLatest = filled && i === arr.n - 1 && arr.lastCopyCount === 0 && isHot;
      const cls = ['slotBox', !filled ? 'isEmpty' : '', isLatest ? 'isNew' : isHot ? 'isHot' : ''].filter(Boolean).join(' ');
      html += `<div class="${cls}"><span class="si">${i}</span><span class="sv">${filled ? arr.items[i] : '·'}</span></div>`;
    }
    if (arr.cap > showCap) html += `<span style="align-self:center;font-size:12.5px;color:var(--sub);">…共 ${arr.cap} 槽</span>`;
    return html + '</div>';
  }

  function renderPhiMeterHtml(phi, maxPhi, label, isWarn = false) {
    const pct = maxPhi > 0 ? Math.min(100, Math.max(0, (phi / maxPhi) * 100)) : 0;
    const cls = isWarn ? 'isWarn' : phi <= EPS ? 'isZero' : '';
    return `<div class="phiMeter">` +
      `<div class="phiHead"><span>${label}</span><span>当前势能 <b>Φ = ${fmtVal(phi)}</b></span></div>` +
      `<div class="phiTrack"><div class="phiFill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>` +
      `</div>`;
  }

  /* ========================================================================
     三、13 屏渲染器
     ======================================================================== */
  const mount = $('#storyMount');
  let s10Chart = null;

  function renderScreen() {
    clearAllTimers();
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    const fns = [
      renderS1, renderS2, renderS3,
      renderS4, renderS5, renderS6, renderS7,
      renderS8, renderS9,
      renderS10, renderS11, renderS12, renderS13
    ];
    fns[idx]();
    shell.updateProgress('story', idx);
  }

  /* --- 屏 1：单步最坏太悲观：为何需要摊销分析？ --- */
  function renderS1() {
    $('#storyEyebrow').textContent = '摊销分析不是平均情况随机概率，而是对任意操作序列的严格最坏总代价上界';
    if (!$('#s1Range')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 560 278" role="img" aria-label="最坏粗估与真实扩容尖峰对比"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">单步最坏太悲观：为何需要摊销分析？</h2>` +
        `<p class="promptText">动态数组 <code>push_back</code> 偶发扩容要搬移全部旧元素（单步 <b>O(n)</b>）。如果粗暴按“单步最坏 × n”估算，会误判总耗时为 <b>O(n<sup>2</sup>)</b>——可绝大多数插入其实只需 1 步！</p>` +
        `<label class="leanSlider">插入次数 n <input type="range" id="s1Range" min="4" max="32" step="1" value="${state.s1N}"><b id="s1NVal">${state.s1N}</b></label>` +
        `<div class="invStrip" id="s1Inv"></div>` +
        `<div class="formulaReveal isOk" id="s1Rev"></div>` +
        `</div></div>`;
      $('#s1Range').addEventListener('input', e => { state.s1N = Number(e.target.value); drawS1(); });
    }

    function drawS1() {
      const n = state.s1N;
      $('#s1NVal').textContent = n;
      const arr = new DynamicArrayModel({ mode: 'grow', factor: 2 });
      arr.seedFromEmpty(n);
      const naiveWorst = n * n;
      const realSum = arr.sumActual;
      const maxBar = Math.max(8, ...arr.history.map(h => h.actual));

      const mL = 44, mR = 20, topY = 34, chartH = 112, baseY = topY + chartH;
      const barSpan = (560 - mL - mR) / n;
      const bw = Math.max(4, Math.min(18, barSpan * 0.72));

      let svg = `<text x="280" y="18" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">连续 ${n} 次倍增插入的每步真实代价（仅 2 的幂处出现尖峰）</text>`;
      svg += `<line x1="${mL}" y1="${baseY}" x2="${560 - mR}" y2="${baseY}" stroke="var(--ink)" stroke-width="1.8"/>`;
      arr.history.forEach((h, idx) => {
        const cx = mL + (idx + 0.5) * barSpan;
        const bh = Math.max(5, (h.actual / maxBar) * (chartH - 14));
        const isSpike = h.copyCount > 0;
        svg += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(baseY - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${isSpike ? 'var(--orange)' : 'var(--ink)'}" opacity="${isSpike ? 1 : 0.75}"/>`;
        if (isSpike) {
          svg += `<text x="${cx.toFixed(1)}" y="${(baseY - bh - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--copper)">${h.actual}</text>`;
        }
        if (n <= 16 || idx === 0 || idx === n - 1 || isSpike) {
          svg += `<text x="${cx.toFixed(1)}" y="${baseY + 14}" text-anchor="middle" font-size="10.5" fill="var(--sub)">${idx + 1}</text>`;
        }
      });

      // 下方总代价柱条对比（粗估 n^2 vs 真实总代价）
      const bX = 140, bW = 310;
      const wNaive = bW;
      const wReal = Math.max(12, (realSum / naiveWorst) * bW);
      svg += `<line x1="36" y1="172" x2="536" y2="172" stroke="var(--line)" stroke-dasharray="4 4"/>`;
      svg += `<text x="130" y="205" text-anchor="end" font-size="12.5" fill="var(--sub)">传统粗估 n×O(n)</text>`;
      svg += `<rect x="${bX}" y="190" width="${wNaive}" height="22" rx="3" fill="#b4b4ae"/>`;
      svg += `<text x="${bX + wNaive + 8}" y="206" font-size="12.5" font-weight="700" fill="var(--sub)">${naiveWorst}</text>`;
      svg += `<text x="130" y="242" text-anchor="end" font-size="12.5" font-weight="700" fill="var(--ink)">真实总代价 ∑cᵢ</text>`;
      svg += `<rect x="${bX}" y="227" width="${wReal.toFixed(1)}" height="22" rx="3" fill="var(--orange)"/>`;
      svg += `<text x="${(bX + wReal + 8).toFixed(1)}" y="243" font-size="13" font-weight="700" fill="var(--copper)">${realSum}（均值 ${(realSum / n).toFixed(2)}）</text>`;
      $('#s1Svg').innerHTML = svg;

      $('#s1Inv').innerHTML =
        `<span>粗估 n<sup>2</sup> = <b>${naiveWorst}</b></span>` +
        `<span>真实总计 = <b class="ok">${realSum}</b></span>` +
        `<span>单步均值 = <b class="ok">${(realSum / n).toFixed(2)} &lt; 3</b></span>`;
      $('#s1Rev').innerHTML = `高代价扩容被成倍拉开的平庸步稀释掉了：<b>${n}</b> 次插入总耗时仅 <strong>${realSum} &lt; 3n</strong>，摊销分析就是把这笔真实总账算清！`;
    }
    drawS1();
  }

  /* --- 屏 2：同题三法：聚合、记账与势能完全等价 --- */
  function renderS2() {
    const m = state.s2Method;
    const arr = new DynamicArrayModel({ mode: 'grow', factor: 2 });
    arr.seedFromEmpty(8);
    const rows = arr.history;

    let svg = `<text x="290" y="20" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">同一条 8 次倍增插入序列：${m === 'agg' ? '聚合分析（直接求和除以 n）' : m === 'acc' ? '记账法（每次固定付 3，余款存表）' : '势能法（用结构函数 Φ = 2n − C 自动记账）'}</text>`;
    const startX = 36, stepW = 65;
    rows.forEach((h, i) => {
      const x = startX + i * stepW;
      const isExp = h.copyCount > 0;
      svg += `<rect x="${x}" y="38" width="56" height="190" rx="5" fill="${isExp ? 'rgba(217,119,87,0.12)' : '#fafaf8'}" stroke="${isExp ? 'var(--copper)' : '#dcdcd6'}" stroke-width="${isExp ? 2 : 1.4}"/>`;
      svg += `<text x="${x + 28}" y="56" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--sub)">第 ${h.step} 步</text>`;
      svg += `<text x="${x + 28}" y="76" text-anchor="middle" font-size="11" fill="var(--sub)">${h.n}/${h.cap}</text>`;
      svg += `<text x="${x + 28}" y="102" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">c=${h.actual}</text>`;

      if (m === 'agg') {
        svg += `<text x="${x + 28}" y="132" text-anchor="middle" font-size="11" fill="var(--sub)">${isExp ? `1+${h.copyCount}` : '1'}</text>`;
        svg += `<text x="${x + 28}" y="168" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)">累计</text>`;
        svg += `<text x="${x + 28}" y="188" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">${h.sumActual}</text>`;
        svg += `<text x="${x + 28}" y="214" text-anchor="middle" font-size="10.5" fill="#2c623d">均 ${(h.sumActual / h.step).toFixed(1)}</text>`;
      } else if (m === 'acc') {
        const diff = 3 - h.actual;
        const credit = 3 * h.step - h.sumActual;
        svg += `<text x="${x + 28}" y="132" text-anchor="middle" font-size="12" font-weight="700" fill="#2c623d">收 3</text>`;
        svg += `<text x="${x + 28}" y="162" text-anchor="middle" font-size="11.5" font-weight="700" fill="${diff < 0 ? 'var(--copper)' : 'var(--ink)'}">${diff >= 0 ? `存+${diff}` : `取${diff}`}</text>`;
        svg += `<text x="${x + 28}" y="192" text-anchor="middle" font-size="10.5" fill="var(--sub)">结余</text>`;
        svg += `<text x="${x + 28}" y="212" text-anchor="middle" font-size="13.5" font-weight="700" fill="#2c623d">${credit}</text>`;
      } else {
        svg += `<text x="${x + 28}" y="132" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)">Φ=${h.phi}</text>`;
        svg += `<text x="${x + 28}" y="160" text-anchor="middle" font-size="11.5" fill="${h.deltaPhi < 0 ? '#2c623d' : 'var(--sub)'}">ΔΦ=${fmtSigned(h.deltaPhi)}</text>`;
        svg += `<text x="${x + 28}" y="190" text-anchor="middle" font-size="10.5" fill="var(--sub)">均摊 ĉ</text>`;
        svg += `<text x="${x + 28}" y="212" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">${h.amort}</text>`;
      }
    });
    svg += `<text x="290" y="252" text-anchor="middle" font-size="12.5" font-weight="700" fill="#2c623d">${
      m === 'agg' ? '总实际 ∑cᵢ = 8 + (1+2+4) = 15 < 3×8 = 24 ⇒ 单步均摊 O(1)'
      : m === 'acc' ? '每步记账 3 元，账面结余始终 ≥ 0 ⇒ ∑cᵢ ≤ 3n'
      : 'ĉᵢ = cᵢ + Φᵢ − Φᵢ₋₁ ≤ 3，且 Φ₈ = 8 ≥ Φ₀ = 0 ⇒ ∑cᵢ ≤ ∑ĉᵢ ≤ 3n'
    }</text>`;

    $('#storyEyebrow').textContent = '三法不是三套结论，而是计算同一笔总账的三种数学写法';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg viewBox="0 0 580 268" role="img" aria-label="摊销分析三法对照">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">同题三法：聚合、记账与势能法</h2>` +
      `<p class="promptText">点击切换三种视角看同一条 8 步序列：<b>势能 Φ 就是把记账法里的结余写成数据结构状态的函数</b>。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-m2="agg" aria-pressed="${m === 'agg'}">① 聚合分析</button>` +
      `<button class="pillBtn" data-m2="acc" aria-pressed="${m === 'acc'}">② 记账法</button>` +
      `<button class="pillBtn isOrange" data-m2="pot" aria-pressed="${m === 'pot'}">③ 势能法</button>` +
      `</div>` +
      `<div class="formulaReveal isOk">${
        m === 'agg' ? '<strong>聚合分析</strong>：直接把 n 步实际代价全加起来除以 n。简单直观，但不同操作混在一起时不好分摊。'
        : m === 'acc' ? '<strong>记账法</strong>：给便宜操作多收一点，多出的存在元素/槽位里，用来支付未来昂贵操作——只要账面永不透支即可。'
        : '<strong>势能法</strong>：把“账面结余”定义为整个数据结构的状态函数 <b>Φ(D)</b>，用 <b>ĉᵢ = cᵢ + Φᵢ − Φᵢ₋₁</b> 统一计算，最适合伸展树、斐波那契堆等复杂结构！'
      }</div></div></div>`;

    mount.querySelectorAll('[data-m2]').forEach(b => { b.onclick = () => { state.s2Method = b.dataset.m2; renderS2(); }; });
  }

  /* --- 屏 3：证明 ①：望远镜划消与 Φ ≥ Φ₀ 铁律 --- */
  function renderS3() {
    const st = state.s3Step, bad = state.s3BadPhi;
    const cancel = st >= 1;
    const terms = [
      { txt: 'c₁', kind: 'base' }, { txt: '+ Φ₁', kind: 'pair', pair: 1 }, { txt: '− Φ₀', kind: 'keep' },
      { txt: '+ c₂', kind: 'base' }, { txt: '+ Φ₂', kind: 'pair', pair: 2 }, { txt: '− Φ₁', kind: 'pair', pair: 1 },
      { txt: '+ c₃', kind: 'base' }, { txt: '+ Φ₃', kind: 'pair', pair: 3 }, { txt: '− Φ₂', kind: 'pair', pair: 2 },
      { txt: '+ … + cₙ', kind: 'base' }, { txt: '+ Φₙ', kind: 'keep' }, { txt: '− Φₙ₋₁', kind: 'pair', pair: 3 }
    ];

    const phi0 = 0, phiN = bad ? -6 : 8, sumC = 15;
    const sumAmort = sumC + (phiN - phi0);

    let svg = `<text x="280" y="22" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">${bad ? '反例演示：若允许 Φₙ < Φ₀（透支势能），上界立刻失效！' : '守恒律：只要 Φₙ ≥ Φ₀，总均摊 ∑ĉᵢ 必然压住总实际 ∑cᵢ'}</text>`;
    // 左右双柱对照 ∑cᵢ 与 ∑ĉᵢ
    const baseY = 200, maxV = 26;
    const hC = (sumC / maxV) * 140;
    const hA = (Math.max(2, sumAmort) / maxV) * 140;
    svg += `<line x1="70" y1="${baseY}" x2="490" y2="${baseY}" stroke="var(--ink)" stroke-width="2"/>`;
    // 柱 1：实际总代价
    svg += `<rect x="132" y="${(baseY - hC).toFixed(1)}" width="86" height="${hC.toFixed(1)}" rx="4" fill="var(--ink)"/>`;
    svg += `<text x="175" y="${(baseY - hC - 8).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">∑cᵢ = ${sumC}</text>`;
    svg += `<text x="175" y="${baseY + 20}" text-anchor="middle" font-size="12.5" fill="var(--sub)">真实总代价</text>`;
    // 柱 2：均摊总代价 = ∑cᵢ + (Φₙ − Φ₀)
    svg += `<rect x="330" y="${(baseY - hA).toFixed(1)}" width="86" height="${hA.toFixed(1)}" rx="4" fill="${bad ? 'var(--copper)' : 'var(--orange)'}"/>`;
    svg += `<text x="373" y="${(baseY - hA - 8).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="${bad ? 'var(--copper)' : '#2c623d'}">∑ĉᵢ = ${sumAmort}</text>`;
    svg += `<text x="373" y="${baseY + 20}" text-anchor="middle" font-size="12.5" fill="var(--sub)">总均摊 (Φₙ=${phiN})</text>`;
    // 中间比较符号
    svg += `<text x="274" y="136" text-anchor="middle" font-size="24" font-weight="700" fill="${bad ? 'var(--copper)' : '#2c623d'}">${bad ? '>' : '≤'}</text>`;
    svg += `<text x="274" y="158" text-anchor="middle" font-size="11.5" font-weight="700" fill="${bad ? 'var(--copper)' : '#2c623d'}">${bad ? '上界失效 ✗' : '合法上界 ✓'}</text>`;

    $('#storyEyebrow').textContent = '中间所有 +Φₖ 与 −Φₖ 成对抵消，最终只剩首尾差 Φₙ − Φ₀';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="teleChain"><b>∑ ĉᵢ = </b>` +
      terms.map(t => `<span class="teleTerm ${t.kind === 'keep' ? 'isKeep' : t.kind === 'pair' ? (cancel ? 'isPair isCancelled' : 'isPair') : ''}">${t.txt}</span>`).join('') +
      `</div>` +
      `<svg viewBox="0 0 560 232" role="img" aria-label="望远镜划消与非负势能对比">${svg}</svg>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ①：望远镜划消与 Φ ≥ Φ₀ 铁律</h2>` +
      `<p class="promptText">把每一步 <code>ĉᵢ = cᵢ + Φᵢ − Φᵢ₋₁</code> 累加，中间的 <b>+Φₖ</b> 与 <b>−Φₖ</b> 全部首尾抵消！</p>` +
      microDotsHtml(st, 2) +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s3Toggle">${cancel ? '恢复展开式' : '执行望远镜划消'}</button>` +
      `<button class="pillBtn isOrange" id="s3Bad" aria-pressed="${bad}">${bad ? '切回合法 Φₙ ≥ Φ₀' : '试反例：Φₙ < Φ₀'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${bad ? '' : 'isOk'}">${
        bad
          ? `<strong>透支反例！</strong>若允许 Φₙ = −6 &lt; Φ₀ = 0，算出的总均摊 ∑ĉᵢ = ${sumAmort} 反而<strong>小于</strong>真实总耗时 ${sumC}，证明彻底失效！`
          : cancel
            ? `<strong>划消完毕！</strong>∑ĉᵢ = ∑cᵢ + (Φₙ − Φ₀)。只要全程保证 <b>Φₙ ≥ Φ₀ = 0</b>，就有 <b>∑cᵢ ≤ ∑ĉᵢ</b>，稳稳封住真实总代价！`
            : `点击「执行望远镜划消」，观察中间成对的 <b>+Φ₁/−Φ₁、+Φ₂/−Φ₂</b> 如何自动抵消。`
      }</div></div></div>`;

    $('#s3Toggle').onclick = () => { state.s3Step = (state.s3Step + 1) % 2; renderS3(); };
    $('#s3Bad').onclick = () => { state.s3BadPhi = !state.s3BadPhi; renderS3(); };
  }

  /* --- 屏 4：倍增动态数组：势能水位如何抵扣搬家 --- */
  function renderS4() {
    const arr = state.s4Arr;
    const last = arr.history[arr.history.length - 1];
    const isExp = last && last.copyCount > 0;

    $('#storyEyebrow').textContent = '非扩容步每次多存 +2 进 Φ = 2n − C；满槽扩容时 Φ 从 C 骤降到 2，刚好付清 C 次复制';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">动态数组槽位（n = ${arr.n} / 容量 C = ${arr.cap}）</div>` +
      renderArraySlotsHtml(arr, { maxShow: 16 }) +
      renderPhiMeterHtml(arr.phi, Math.max(8, arr.cap), '势能蓄水条 Φ = max(0, 2n − C)') +
      `<div class="invStrip" style="margin-top:8px;">` +
      `<span>最近实际 c = <b class="${isExp ? 'bad' : ''}">${last ? last.actual : 0}</b></span>` +
      `<span>势能变化 ΔΦ = <b>${last ? fmtSigned(last.deltaPhi) : '0'}</b></span>` +
      `<span>本步均摊 ĉ = <b class="ok">${last ? fmtVal(last.amort) : '0'} ≤ 3</b></span>` +
      `<span>累计 ∑c / ∑ĉ = <b>${arr.sumActual} / ${arr.sumAmort}</b></span>` +
      `</div></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">倍增动态数组：扩容费怎么抵消？</h2>` +
      `<p class="promptText">现在 <code>n = ${arr.n}, C = ${arr.cap}</code>。连续点 <b>Insert</b>，紧盯表满瞬间蓄水条 <b>Φ</b> 如何泄洪抵消搬家！</p>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s4Ins" ${arr.n >= 16 ? 'disabled' : ''}>Insert(+1)</button>` +
      `<button class="pillBtn isOrange" id="s4Jump" aria-pressed="false" ${arr.n >= 16 ? 'disabled' : ''}>直推到下次扩容</button>` +
      `<button class="back" id="s4Reset">重置到 n=4</button>` +
      `</div>` +
      `<div class="formulaReveal ${isExp ? '' : 'isOk'}">${
        last
          ? (isExp
              ? `<strong>触发 2× 扩容！</strong>实际耗时 <b>${last.actual}</b>（复制 ${last.copyCount} + 写入 1），同时 Φ 从 <b>${last.prevPhi}</b> 跌至 <b>${last.phi}</b>（ΔΦ = <b>${fmtSigned(last.deltaPhi)}</b>）⇒ 均摊 ĉ = ${last.actual} ${fmtAddSigned(last.deltaPhi)} = <strong>${last.amort}</strong>！`
              : `${escapeHtml(last.note)}；Φ 涨 <b>${fmtSigned(last.deltaPhi)}</b> 存好备付金 ⇒ 均摊 ĉ = <strong>${last.amort}</strong>。`)
          : '点 Insert 观察势能积累。'
      }</div></div></div>`;

    $('#s4Ins').onclick = () => { if (arr.n < 16) { arr.insert(); renderS4(); } };
    $('#s4Jump').onclick = () => {
      if (arr.n >= 16) return;
      while (arr.n < 16) {
        const r = arr.insert();
        if (r.copyCount > 0) break;
      }
      renderS4();
    };
    $('#s4Reset').onclick = () => { state.s4Arr = new DynamicArrayModel({ mode: 'grow', factor: 2 }); state.s4Arr.seedFromEmpty(4); renderS4(); };
  }

  /* --- 屏 5：任意 N 倍扩容（1.5× / 2× / 3×）：时间与空间权衡 --- */
  function renderS5() {
    $('#storyEyebrow').textContent = '对应 DS5 作业：只要扩容倍数 N > 1，均摊恒为常数 (2N−1)/(N−1)；N 越小越省内存、搬家越勤';
    if (!$('#s5NRange')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 560 272" role="img" aria-label="N 倍扩容时间与空间权衡"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">N 倍扩容：时间与空间的精确权衡</h2>` +
        `<p class="promptText">切不同扩容倍数 <b>N</b>（如 C++ vector 的 1.5× 或 2×，或激进的 3×），对比均摊上界与最坏空槽占比。</p>` +
        `<div class="leanCtrl">` +
        [1.5, 2, 3].map(f => `<button class="pillBtn ${f === 2 ? 'isOrange' : ''}" data-f5="${f}" aria-pressed="${state.s5Factor === f}">N = ${f}×</button>`).join('') +
        `</div>` +
        `<label class="leanSlider">连续插入 n <input type="range" id="s5NRange" min="10" max="100" step="2" value="${state.s5N}"><b id="s5NVal">${state.s5N}</b></label>` +
        `<div class="invStrip" id="s5Inv"></div>` +
        `<div class="formulaReveal isOk" id="s5Rev"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-f5]').forEach(b => {
        b.onclick = () => {
          state.s5Factor = Number(b.dataset.f5);
          mount.querySelectorAll('[data-f5]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.f5) === state.s5Factor)));
          drawS5();
        };
      });
      $('#s5NRange').addEventListener('input', e => { state.s5N = Number(e.target.value); drawS5(); });
    }

    function drawS5() {
      const f = state.s5Factor, n = state.s5N;
      $('#s5NVal').textContent = n;
      const factors = [1.5, 2, 3];
      const stats = factors.map(fac => {
        const m = new DynamicArrayModel({ mode: 'grow', factor: fac });
        m.seedFromEmpty(n);
        const bound = (2 * fac - 1) / (fac - 1);
        const wastePct = ((fac - 1) / fac) * 100;
        const expCnt = m.history.filter(h => h.copyCount > 0).length;
        return { fac, bound, wastePct, expCnt, sumActual: m.sumActual, cap: m.cap, avg: m.sumActual / n };
      });
      const cur = stats.find(s => s.fac === f);

      let svg = `<text x="280" y="22" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">连续插入 ${n} 项：均摊常数上界 vs 最坏空间浪费率</text>`;
      stats.forEach((s, idx) => {
        const y = 52 + idx * 72;
        const hot = s.fac === f;
        svg += `<rect x="24" y="${y - 12}" width="512" height="58" rx="6" fill="${hot ? 'rgba(217,119,87,0.12)' : '#fafaf8'}" stroke="${hot ? 'var(--orange)' : '#e2e2dc'}" stroke-width="${hot ? 2.2 : 1.3}"/>`;
        svg += `<text x="42" y="${y + 22}" font-size="16" font-weight="700" fill="${hot ? 'var(--copper)' : 'var(--ink)'}">N = ${s.fac}×</text>`;
        // 均摊上界条（满 4.5）
        const bw1 = (s.bound / 4.5) * 140;
        svg += `<text x="128" y="${y + 8}" font-size="11.5" fill="var(--sub)">均摊上界 ĉ ≤ ${s.bound.toFixed(1)}（实测均 ${s.avg.toFixed(2)}）</text>`;
        svg += `<rect x="128" y="${y + 15}" width="${bw1.toFixed(1)}" height="14" rx="3" fill="${hot ? 'var(--ink)' : '#8d8d87'}"/>`;
        // 最坏空间浪费条（满 100%）
        const bw2 = (s.wastePct / 100) * 140;
        svg += `<text x="348" y="${y + 8}" font-size="11.5" fill="var(--sub)">扩后最坏空槽 ${s.wastePct.toFixed(0)}%（扩容 ${s.expCnt} 次）</text>`;
        svg += `<rect x="348" y="${y + 15}" width="${bw2.toFixed(1)}" height="14" rx="3" fill="${hot ? 'var(--orange)' : '#c7c7c2'}"/>`;
      });
      $('#s5Svg').innerHTML = svg;

      $('#s5Inv').innerHTML =
        `<span>均摊上界 = <b>${cur.bound.toFixed(2)}</b></span>` +
        `<span>实测总代价 = <b>${cur.sumActual}</b></span>` +
        `<span>当前容量 C = <b>${cur.cap}</b></span>`;
      $('#s5Rev').innerHTML = `<strong>N = ${f}×</strong>：公式 ĉ ≤ (2N−1)/(N−1) = <strong>${cur.bound.toFixed(2)}</strong>，最坏空置 <strong>${cur.wastePct.toFixed(0)}%</strong>。只要 N &gt; 1 均摊都是 O(1)，2× 与 1.5× 是工程最常见甜点！`;
    }
    drawS5();
  }

  /* --- 屏 6：踩坑反例：半满就缩容引发边界抖动 --- */
  function renderS6() {
    const arr = state.s6Arr;
    const last = arr.history[arr.history.length - 1];
    const worst = arr.history.reduce((best, h) => (!best || h.amort > best.amort ? h : best), null);
    const broken = !!(worst && worst.amort > 3 + EPS);

    $('#storyEyebrow').textContent = '为什么不能在 n < C/2 时立刻缩半？因为扩后和缩后都落在 C/2，交替删插会疯狂来回搬家！';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">半满缩容反例（n = ${arr.n} / C = ${arr.cap}，已抖动 ${state.s6JitCount} 轮）</div>` +
      renderArraySlotsHtml(arr, { maxShow: 16 }) +
      renderPhiMeterHtml(arr.phi, Math.max(8, arr.cap), '半满区势能（仅 0~2，兜不住搬移！）', broken) +
      `<div class="invStrip" style="margin-top:8px;">` +
      `<span>最近：<b>${last ? escapeHtml(last.op) : '初始'}</b></span>` +
      `<span>本步实际 c = <b class="${last && last.copyCount > 0 ? 'bad' : ''}">${last ? last.actual : 0}</b></span>` +
      `<span>峰值均摊 ĉ = <b class="${broken ? 'bad' : ''}">${worst ? fmtVal(worst.amort) : 0}${broken ? ' > 3 爆表!' : ''}</b></span>` +
      `<span>历史均值 = <b class="${arr.sumActual / Math.max(1, arr.stepCount) > 3 ? 'bad' : ''}">${(arr.sumActual / Math.max(1, arr.stepCount)).toFixed(2)}</b></span>` +
      `</div></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">踩坑反例：半满缩容（α &lt; 1/2）边界抖动</h2>` +
      `<p class="promptText">此时刚扩完容（<code>n=5, C=8</code>）。连点下方「跑 1 轮『删2-插2』抖动」，看它如何在 <b>C=4 ↔ C=8</b> 之间反复搬家！</p>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s6Del">Delete(-1)</button>` +
      `<button class="sketchBtn" id="s6Ins">Insert(+1)</button>` +
      `<button class="pillBtn isOrange" id="s6Jit" aria-pressed="true">跑 1 轮「删2-插2」抖动</button>` +
      `<button class="back" id="s6Reset">复位到 n=5,C=8</button>` +
      `</div>` +
      `<div class="formulaReveal">${
        broken
          ? `<strong>均摊 O(1) 彻底崩盘！</strong>刚刚在 <b>${escapeHtml(worst.op)}</b> 处触发峰值 <b>ĉ = ${fmtVal(worst.amort)} &gt; 3</b>（实际搬移 ${worst.copyCount} 项），刚缩完就立刻满、刚扩完又跌回半满，每 4 步搬移整个数组，退化为 <strong>Θ(n)</strong>！`
          : last
            ? `${escapeHtml(last.note)}。继续删到 n &lt; C/2 再插回，立刻触发抖动！`
            : '点按钮观察半满边界。'
      }</div></div></div>`;

    $('#s6Del').onclick = () => { if (arr.n > 1) { arr.remove(); renderS6(); } };
    $('#s6Ins').onclick = () => { if (arr.n < 16) { arr.insert(); renderS6(); } };
    $('#s6Jit').onclick = () => {
      if (arr.n >= 3) { arr.remove(); arr.remove(); }
      if (arr.n <= 14) { arr.insert(); arr.insert(); }
      state.s6JitCount++;
      renderS6();
    };
    $('#s6Reset').onclick = () => { state.s6Arr = new DynamicArrayModel({ mode: 'shrink_half' }); state.s6Arr.seedFromEmpty(5); state.s6JitCount = 0; renderS6(); };
  }

  /* --- 屏 7：1/4 缩容救场：V 形分段势能守住双向 O(1) --- */
  function renderS7() {
    const arr = state.s7Arr;
    const last = arr.history[arr.history.length - 1];
    const alpha = arr.cap > 0 ? arr.n / arr.cap : 0;

    // 绘制 V 形分段势能图（α ∈ [0.25, 1.0]）
    const sx = a => 64 + ((a - 0.20) / 0.85) * 440;
    const sy = pNorm => 168 - pNorm * 116; // pNorm = Φ / C ∈ [0, 1]
    const curPNorm = arr.cap > 0 ? arr.phi / arr.cap : 0;

    let svg = `<text x="280" y="20" text-anchor="middle" font-size="13" font-weight="600" fill="var(--sub)">V 形分段势能 Φ(α) / C：谷底在 α = 1/2，向满和向空双向攒备付金</text>`;
    svg += `<path d="M56 44 V168 H516" fill="none" stroke="var(--ink)" stroke-width="1.8"/>`;
    svg += `<text x="48" y="48" text-anchor="end" font-size="11" fill="var(--sub)">1.0</text>`;
    svg += `<text x="48" y="172" text-anchor="end" font-size="11" fill="var(--sub)">0</text>`;
    svg += `<text x="32" y="110" text-anchor="middle" font-size="11" font-weight="600" fill="var(--sub)">Φ/C</text>`;
    // 缓冲带底色 [0.25, 0.5] 与 [0.5, 1.0]
    svg += `<rect x="${sx(0.25).toFixed(1)}" y="44" width="${(sx(0.5) - sx(0.25)).toFixed(1)}" height="124" fill="rgba(61,122,79,0.08)"/>`;
    svg += `<rect x="${sx(0.5).toFixed(1)}" y="44" width="${(sx(1.0) - sx(0.5)).toFixed(1)}" height="124" fill="rgba(217,119,87,0.08)"/>`;
    // 两条斜线：左段 (0.25, 0.25) -> (0.5, 0)，右段 (0.5, 0) -> (1.0, 1.0)
    svg += `<path d="M${sx(0.25).toFixed(1)} ${sy(0.25).toFixed(1)} L${sx(0.5).toFixed(1)} ${sy(0).toFixed(1)} L${sx(1.0).toFixed(1)} ${sy(1.0).toFixed(1)}" fill="none" stroke="var(--copper)" stroke-width="3.2"/>`;
    // 关键刻度
    [[0.25, '1/4 (缩容触发)'], [0.5, '1/2 (扩/缩落点, Φ=0)'], [1.0, '1.0 (扩容触发)']].forEach(([av, lbl]) => {
      svg += `<line x1="${sx(av).toFixed(1)}" y1="168" x2="${sx(av).toFixed(1)}" y2="174" stroke="var(--ink)" stroke-width="1.6"/>`;
      svg += `<text x="${sx(av).toFixed(1)}" y="190" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--sub)">${lbl}</text>`;
    });
    svg += `<text x="${sx(0.36).toFixed(1)}" y="122" text-anchor="middle" font-size="11.5" font-weight="700" fill="#2c623d">Φ = C/2 − n</text>`;
    svg += `<text x="${sx(0.76).toFixed(1)}" y="88" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--copper)">Φ = 2n − C</text>`;
    // 当前点
    if (arr.cap > 0) {
      const px = sx(Math.max(0.20, Math.min(1.0, alpha))), py = sy(Math.min(1, curPNorm));
      svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7" fill="var(--orange)" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<text x="${px.toFixed(1)}" y="${(py - 12).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)" stroke="#fff" stroke-width="4" paint-order="stroke">n=${arr.n}, Φ=${arr.phi}</text>`;
    }

    $('#storyEyebrow').textContent = '扩/缩后都落在 α = 1/2，离 1/4 与 1 都隔开至少 C/4 步安全缓冲带！';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<svg viewBox="0 0 550 202" role="img" aria-label="1/4 缩容 V 形势能函数">${svg}</svg>` +
      renderArraySlotsHtml(arr, { maxShow: 16 }) +
      `<div class="invStrip"><span>n/C = <b>${arr.n}/${arr.cap} (${(alpha * 100).toFixed(0)}%)</b></span><span>Φ = <b>${arr.phi}</b></span><span>本步均摊 ĉ = <b class="ok">${last ? fmtVal(last.amort) : 0} ≤ 3</b></span></div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">1/4 缩容救场：双向留出缓冲带</h2>` +
      `<p class="promptText">把缩容推迟到 <b>n ≤ C/4</b>！现在在半满附近反复删插完全零搬移；连删到 <code>n = 2</code> 缩半时，左侧斜坡攒的势能刚好付清搬家费。</p>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s7Del" ${arr.n <= 1 ? 'disabled' : ''}>Delete(-1)</button>` +
      `<button class="sketchBtn" id="s7Ins" ${arr.n >= 16 ? 'disabled' : ''}>Insert(+1)</button>` +
      `<button class="pillBtn isOrange" id="s7Jit" aria-pressed="false">同套「删2-插2」测试</button>` +
      `<button class="back" id="s7Reset">复位 n=5,C=8</button>` +
      `</div>` +
      `<div class="formulaReveal isOk">${
        last
          ? `${escapeHtml(last.note)}；ΔΦ = <b>${fmtSigned(last.deltaPhi)}</b> ⇒ 均摊 ĉ = <strong>${fmtVal(last.amort)} ≤ 3</strong>！`
          : '动手点删除，看红点沿着 V 字左坡上升并在 1/4 处回落到 0。'
      }</div></div></div>`;

    $('#s7Del').onclick = () => { if (arr.n > 1) { arr.remove(); renderS7(); } };
    $('#s7Ins').onclick = () => { if (arr.n < 16) { arr.insert(); renderS7(); } };
    $('#s7Jit').onclick = () => {
      if (arr.n >= 3) { arr.remove(); arr.remove(); }
      if (arr.n <= 14) { arr.insert(); arr.insert(); }
      renderS7();
    };
    $('#s7Reset').onclick = () => { state.s7Arr = new DynamicArrayModel({ mode: 'shrink_quarter' }); state.s7Arr.seedFromEmpty(5); renderS7(); };
  }

  /* --- 屏 8：MultiPop 栈（Φ = s） --- */
  function renderS8() {
    const st = state.s8Stack;
    const last = st.history[st.history.length - 1];

    // 栈槽位可视化（栈底在左，栈顶在右，清晰紧凑）
    const slotHtml = st.s === 0
      ? '<div style="font-size:13.5px;color:var(--sub);padding:10px 0;">空栈（s = 0，Φ = 0）</div>'
      : '<div class="slotBar">' + st.stack.map((v, idx) =>
          `<div class="slotBox ${idx === st.s - 1 ? 'isHot' : ''}"><span class="si">${idx === st.s - 1 ? 'TOP' : idx}</span><span class="sv">${v}</span></div>`
        ).join('') + '</div>';

    $('#storyEyebrow').textContent = '对应课件 p24：每个元素最多被弹出 1 次，Push 时多记 1 存入 Φ = s，MultiPop 均摊直接归 0';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">栈内容（左底 → 右顶，当前深度 s = ${st.s}）</div>` +
      slotHtml +
      renderPhiMeterHtml(st.phi, 10, '势能 Φ(S) = s（栈内每个元素自带 1 单位出栈预备费）') +
      `<div class="invStrip" style="margin-top:8px;">` +
      `<span>最近：<b>${last ? escapeHtml(last.op) : '初始'}</b></span>` +
      `<span>实际 c = <b>${last ? last.actual : 0}</b></span>` +
      `<span>ΔΦ = <b>${last ? fmtSigned(last.deltaPhi) : '0'}</b></span>` +
      `<span>均摊 ĉ = <b class="ok">${last ? last.amort : 0} ≤ 2</b></span>` +
      `<span>总实际 / 总均摊 = <b>${st.sumActual} / ${st.sumAmort}</b></span>` +
      `</div></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">MultiPop 栈：批量弹出为何均摊为 0？</h2>` +
      `<p class="promptText">单次 <code>MultiPop(k)</code> 最多连弹 <b>s</b> 项（O(n)），但每弹出 1 项势能 <code>Φ = s</code> 就降 1，实际开销被精确抵消！</p>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s8Push" ${st.s >= 10 ? 'disabled' : ''}>Push(+1)</button>` +
      `<button class="sketchBtn" id="s8Pop" ${st.s === 0 ? 'disabled' : ''}>Pop()</button>` +
      `<button class="pillBtn isOrange" id="s8MP" aria-pressed="true" ${st.s === 0 ? 'disabled' : ''}>MultiPop(4)</button>` +
      `<button class="back" id="s8Reset">重置 4 项</button>` +
      `</div>` +
      `<div class="formulaReveal isOk">${
        last
          ? `${escapeHtml(last.note)}。任意 n 步操作序列总代价严格 ≤ <strong>2n</strong>！`
          : '点击 MultiPop(4) 看批量弹出如何零均摊完成。'
      }</div></div></div>`;

    $('#s8Push').onclick = () => { if (st.s < 10) { st.push(); renderS8(); } };
    $('#s8Pop').onclick = () => { if (st.s > 0) { st.pop(); renderS8(); } };
    $('#s8MP').onclick = () => { if (st.s > 0) { st.multiPop(4); renderS8(); } };
    $('#s8Reset').onclick = () => { state.s8Stack = new MultiPopStackModel(); [10, 20, 30, 40].forEach(v => state.s8Stack.push(v)); renderS8(); };
  }

  /* --- 屏 9：8 位二进制计数器（Φ = b） --- */
  function renderS9() {
    const cnt = state.s9Counter;
    const last = cnt.history[cnt.history.length - 1];
    const clearedSet = new Set(cnt.lastCleared);

    let bitsHtml = '<div class="bitRow">';
    for (let i = 7; i >= 0; i--) {
      const bit = cnt.bits[i];
      const isSet = i === cnt.lastSet;
      const isClr = clearedSet.has(i);
      const cls = ['bitCell', bit === 1 ? 'isOne' : '', isSet ? 'isSet' : isClr ? 'isCleared' : ''].filter(Boolean).join(' ');
      const tag = isSet ? '0→1' : isClr ? '1→0' : '';
      bitsHtml += `<div class="${cls}"><span class="bi">b${toSub(i)}</span><span class="bv">${bit}</span><span class="bt">${tag}</span></div>`;
    }
    bitsHtml += '</div>';

    $('#storyEyebrow').textContent = '对应课件 p26：不管连环清零 t 个 1 多壮观，ΔΦ = 1 − t 永远把实际翻转 t + 1 抵消成常数 2';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">8 位二进制计数器（十进制 = ${cnt.value}，二进制 = ${cnt.bitString}）</div>` +
      bitsHtml +
      renderPhiMeterHtml(cnt.phi, 8, '势能 Φ(A) = b（计数器中 1 的位数）') +
      `<div class="invStrip" style="margin-top:8px;">` +
      `<span>最近翻转 c = <b>${last ? last.actual : 0} 位</b></span>` +
      `<span>ΔΦ = <b>${last ? fmtSigned(last.deltaPhi) : '0'}</b></span>` +
      `<span>均摊 ĉ = <b class="ok">${last ? last.amort : 0} ≤ 2</b></span>` +
      `<span>累计翻转 / 上界 2n = <b>${cnt.sumActual} / ${cnt.sumAmort}</b></span>` +
      `</div></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">二进制计数器：进位链越长，势能降越狠</h2>` +
      `<p class="promptText">当前已预设为 <code>${cnt.bitString}</code>（十进制 ${cnt.value}）。点 <b>Increment(+1)</b> 体验连环清零瞬间！</p>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s9Inc">Increment (+1)</button>` +
      `<button class="pillBtn" id="s9Jump15" aria-pressed="${cnt.value === 15}">跳到 15 (00001111)</button>` +
      `<button class="pillBtn isOrange" id="s9Jump127" aria-pressed="${cnt.value === 127}">跳到 127 (01111111)</button>` +
      `</div>` +
      `<div class="formulaReveal isOk">${
        last
          ? `${escapeHtml(last.note)}。每次 0→1 存进 1 单位势能，正是为了将来 1→0 清零时免费支出！`
          : '点击 Increment(+1) 观察连续 1→0 清零。'
      }</div></div></div>`;

    $('#s9Inc').onclick = () => { cnt.increment(); renderS9(); };
    $('#s9Jump15').onclick = () => { cnt.jumpToValue(15); renderS9(); };
    $('#s9Jump127').onclick = () => { cnt.jumpToValue(127); renderS9(); };
  }

  /* --- 屏 10：真实代码实测（1/2 抖动 vs 1/4 缩容，ZoomChart） --- */
  function getExpData(steps) {
    if (!state.s10Cache[steps]) state.s10Cache[steps] = runThresholdExperiment(steps);
    return state.s10Cache[steps];
  }

  function renderS10() {
    const steps = state.s10Steps, metric = state.s10Metric;
    const data = getExpData(steps);
    const tiers = [100, 1000, 5000, 10000];

    $('#storyEyebrow').textContent = '同一条边界删插序列（演示封顶 Cₘₐₓ=512，无界场景 1/2 缩容均值按 Θ(n) 持续发散；1/4 缩容严锁在 3 以内）';
    if (!$('#s10ChartWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">真实代码实测：半满抖动 vs 1/4 缩容</h2>` +
        `<p class="promptText">在满容边界附近周期性交替删插（封顶 Cₘₐₓ=512 防止浏览器内存溢出），实跑至 10,000 步看两条曲线如何分道扬镳。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        tiers.map(t => `<button class="pillBtn" data-t10="${t}" aria-pressed="${steps === t}">${t.toLocaleString('zh-CN')} 步</button>`).join('') +
        `<button class="pillBtn isOrange" id="s10Met" aria-pressed="${metric === 'step'}">${metric === 'avg' ? '切单步尖峰' : '切累计均值'}</button>` +
        `</div></div>` +
        `<div class="expKey"><span class="keyLine">1/2 半满缩容（抖动退化）</span><span class="keyLine orange">1/4 缩容（稳定 O(1) 界）</span></div>` +
        `<div class="graph" id="s10ChartWrap" style="height:178px;"><svg role="img" aria-label="半满缩容与四分之一缩容实测曲线"></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整数据 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable"><thead><tr><th>总步数</th><th>1/2 缩容总代价</th><th>1/2 单步均值</th><th>1/4 缩容总代价</th><th>1/4 单步均值</th><th>1/4 最大 ĉ</th></tr></thead><tbody id="s10Tbody"></tbody></table></div>` +
        `</div>`;
      s10Chart = new ZoomChart($('#s10ChartWrap'));
      mount.querySelectorAll('[data-t10]').forEach(b => {
        b.onclick = () => {
          state.s10Steps = Number(b.dataset.t10);
          mount.querySelectorAll('[data-t10]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.t10) === state.s10Steps)));
          renderS10();
        };
      });
      $('#s10Met').onclick = () => {
        state.s10Metric = state.s10Metric === 'avg' ? 'step' : 'avg';
        $('#s10Met').textContent = state.s10Metric === 'avg' ? '切单步尖峰' : '切累计均值';
        $('#s10Met').setAttribute('aria-pressed', String(state.s10Metric === 'step'));
        renderS10();
      };
    }

    const series = metric === 'avg' ? data.seriesAvg : data.seriesStep;
    const yMax = Math.max(6, ...series.map(p => Math.max(p.actual, p.amort))) * 1.12;
    requestAnimationFrame(() => {
      if (!$('#s10ChartWrap')) return;
      s10Chart.render({
        mode: 'scale', xMin: 1, xMax: steps, yMax,
        xLabel: `操作步数（${metric === 'avg' ? '累计平均代价' : '单步真实代价'}）`,
        refLine: metric === 'avg' ? { y: 3, label: '理论均摊上界 3' } : null,
        series
      });
    });

    const summaryRows = [100, 1000, 5000, 10000].map(t => getExpData(t));
    $('#s10Tbody').innerHTML = summaryRows.map(r =>
      `<tr class="${r.totalSteps === steps ? 'mapRow isPick' : ''}"><td>${r.totalSteps.toLocaleString('zh-CN')}</td><td>${r.halfSum.toLocaleString('zh-CN')}</td><td class="hi">${r.halfAvg.toFixed(2)}</td><td>${r.qtrSum.toLocaleString('zh-CN')}</td><td><b>${r.qtrAvg.toFixed(2)}</b></td><td>${fmtVal(r.qtrMaxAmort)} ≤ 3</td></tr>`
    ).join('');
  }

  /* --- 屏 11：证明 ②：二进制计数器 1 + 1/2 + 1/4 + … < 2 --- */
  function renderS11() {
    $('#storyEyebrow').textContent = '聚合视角直接印证势能法：第 i 位每 2ⁱ 步才翻一次，所有位加起来严格小于 2n';
    if (!$('#s11Range')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s11Svg" viewBox="0 0 560 278" role="img" aria-label="二进制计数器逐位翻转频率几何级数证明"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">证明 ②：为何总翻转严格 &lt; 2n？</h2>` +
        `<p class="promptText">把每个比特位单独数翻转次数：<code>b₀</code> 每步都翻，<code>b₁</code> 每 2 步翻一次，<code>b₂</code> 每 4 步翻一次……排成面积条直接看懂几何级数！</p>` +
        `<label class="leanSlider">递增次数 n <input type="range" id="s11Range" min="8" max="64" step="1" value="${state.s11N}"><b id="s11NVal">${state.s11N}</b></label>` +
        `<div class="invStrip" id="s11Inv"></div>` +
        `<div class="formulaReveal isOk" id="s11Rev"></div>` +
        `</div></div>`;
      $('#s11Range').addEventListener('input', e => { state.s11N = Number(e.target.value); drawS11(); });
    }

    function drawS11() {
      const n = state.s11N;
      $('#s11NVal').textContent = n;
      const bits = [0, 1, 2, 3, 4, 5];
      let totalFlips = 0;
      const rows = bits.map(i => {
        const freq = 1 << i;
        const flips = Math.floor(n / freq);
        totalFlips += flips;
        return { i, freq, flips };
      });
      const maxFlips = Math.max(1, n);
      const x0 = 132, barMaxW = 310;
      let svg = `<text x="280" y="20" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">前 ${n} 次递增中，各比特位的精确翻转次数 ⌊n / 2ⁱ⌋</text>`;
      rows.forEach((r, idx) => {
        const y = 38 + idx * 32;
        const w = r.flips > 0 ? Math.max(6, (r.flips / maxFlips) * barMaxW) : 2;
        svg += `<text x="${x0 - 10}" y="${y + 16}" text-anchor="end" font-size="12.5" font-weight="600" fill="var(--ink)">b${toSub(r.i)}（每 ${r.freq} 步）</text>`;
        svg += `<rect x="${x0}" y="${y + 2}" width="${w.toFixed(1)}" height="20" rx="3" fill="${idx === 0 ? 'var(--ink)' : 'var(--orange)'}" opacity="${Math.max(0.38, 1 - idx * 0.11)}"/>`;
        svg += `<text x="${(x0 + w + 8).toFixed(1)}" y="${y + 16}" font-size="12.5" font-weight="700" fill="${idx === 0 ? 'var(--ink)' : 'var(--copper)'}">${r.flips} 次</text>`;
      });
      svg += `<rect x="40" y="236" width="480" height="32" rx="4" fill="rgba(61,122,79,0.12)" stroke="#3d7a4f"/>`;
      svg += `<text x="280" y="257" text-anchor="middle" font-size="13" font-weight="700" fill="#2c623d">总翻转 = ${totalFlips} &lt; n·(1 + ½ + ¼ + ⅛ + …) = 2n = ${2 * n} ✓</text>`;
      $('#s11Svg').innerHTML = svg;

      $('#s11Inv').innerHTML = `<span>实算总翻转 = <b class="ok">${totalFlips}</b></span><span>上界 2n = <b>${2 * n}</b></span><span>均摊 = <b class="ok">${(totalFlips / n).toFixed(2)} &lt; 2</b></span>`;
      $('#s11Rev').innerHTML = `聚合级数求和得 <b>∑ ⌊n/2<sup>i</sup>⌋ &lt; 2n</b>，与屏 9 势能法 <b>Φ = b ⇒ ĉ = 2</b> 得出完全一致的紧界 <strong>O(1)</strong>！`;
    }
    drawS11();
  }

  /* --- 屏 12：全课程摊销分析总地图（6 大结构跨章串讲） --- */
  function renderS12() {
    const pick = COURSE_SUMMARY.find(x => x.id === state.s12Pick) || COURSE_SUMMARY[0];
    $('#storyEyebrow').textContent = '点表格任意一行查看该结构的精确势能与抵扣细节，把整门课的摊销分析连成一张地图';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">全课程摊销分析地图：6 大结构势能速查</h2>` +
      `<p class="promptText">点击任意行切换下方详细推导与跨章直达链接，考前 1 分钟串联全课程所有势能函数！</p></div>` +
      `</div>` +
      `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
      `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable mapTable">` +
      `<colgroup><col style="width:18%"><col style="width:24%"><col style="width:36%"><col style="width:22%"></colgroup>` +
      `<thead><tr><th>数据结构 / 算法</th><th>偶发高代价尖峰</th><th>核心势能 Φ / 记账量</th><th>最终均摊界</th></tr></thead>` +
      `<tbody>` + COURSE_SUMMARY.map(c =>
        `<tr class="mapRow ${c.id === pick.id ? 'isPick' : ''}" data-cid="${c.id}"><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.spike)}</td><td>${escapeHtml(c.phi)}</td><td class="hi">${escapeHtml(c.bound)}</td></tr>`
      ).join('') + `</tbody></table></div>` +
      `<div class="formulaReveal isOk">` +
      `<strong>${escapeHtml(pick.name)}</strong>（${escapeHtml(pick.source)}）：${escapeHtml(pick.deduct)} ` +
      (pick.link
        ? `<a class="mapLink" href="${pick.link}">${escapeHtml(pick.linkText)}</a>`
        : pick.gotoScreen !== undefined
          ? `<button class="mapLink" id="s12Goto" style="border:0;background:none;padding:0;cursor:pointer;">${escapeHtml(pick.linkText)}</button>`
          : `<span style="color:var(--sub);font-size:13.5px;">（${escapeHtml(pick.linkText)}）</span>`) +
      `</div></div>`;

    mount.querySelectorAll('[data-cid]').forEach(tr => {
      tr.onclick = () => { state.s12Pick = tr.dataset.cid; renderS12(); };
    });
    const gt = $('#s12Goto');
    if (gt) gt.onclick = () => { state.screen = pick.gotoScreen; mount.innerHTML = ''; renderScreen(); };
  }

  /* --- 屏 13：考场实战：3 步自己设计出合法势能 Φ --- */
  function renderS13() {
    const q = QUIZ_ITEMS[state.s13QuizIdx];
    const picked = state.s13Picked;

    $('#storyEyebrow').textContent = '设计势能三步口诀：① 找哪项操作偶尔很贵 → ② 数它消耗掉的“结构余量”作 Φ → ③ 验算 Φ ≥ 0 与 ΔΦ 能否抵扣';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="formulaReveal isMuted" style="margin-bottom:10px;"><strong>三步构造势能 Φ 模板（考场防卡壳）：</strong><br>① 找出偶发最贵的操作（搬家 / 倒栈 / 进位 / 重建 / 剪切）；<br>② 找出该操作执行后<strong>瞬间清零或暴跌</strong>的数量（多占槽数 / 栈深 / 1 的位数 / 偏斜度 / 标记数），设它乘适当常数作 <b>Φ</b>；<br>③ 检查两件事：<code>Φ ≥ Φ₀ = 0</code> 恒成立，且昂贵操作时 <code>c + ΔΦ</code> 抵消为常数！</div>` +
      `<div class="leanCtrl" style="margin-bottom:8px;">` +
      QUIZ_ITEMS.map((it, idx) => `<button class="pillBtn ${idx === state.s13QuizIdx ? 'isOrange' : ''}" data-q13="${idx}" aria-pressed="${idx === state.s13QuizIdx}">实战题 ${idx + 1}</button>`).join('') +
      `</div>` +
      `<div class="leanCtrl" style="flex-direction:column;align-items:stretch;">` +
      q.opts.map((op, i) => `<button class="pillBtn" style="text-align:left;white-space:normal;padding:7px 12px;" data-opt13="${i}" aria-pressed="${picked === i}">${escapeHtml(op.text)}</button>`).join('') +
      `</div></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">${escapeHtml(q.title)}</h2>` +
      `<p class="promptText">${escapeHtml(q.q)}</p>` +
      `<div class="formulaReveal ${picked === null ? 'isMuted' : q.opts[picked].ok ? 'isOk' : ''}">${
        picked === null ? '在左侧选一个势能方案，立刻检验能否抵扣高代价操作！' : escapeHtml(q.opts[picked].exp)
      }</div>` +
      `<div class="invStrip"><span>练完这 3 题，点右下角进入<strong>三模型自由沙盒</strong>亲手记账！</span></div>` +
      `</div></div>`;

    mount.querySelectorAll('[data-q13]').forEach(b => {
      b.onclick = () => { state.s13QuizIdx = Number(b.dataset.q13); state.s13Picked = null; renderS13(); };
    });
    mount.querySelectorAll('[data-opt13]').forEach(b => {
      b.onclick = () => { state.s13Picked = Number(b.dataset.opt13); renderS13(); };
    });
  }

  /* ========================================================================
     四、三模型自由沙盒 + 4 项严格总账审计
     ======================================================================== */
  function buildSandboxModel() {
    if (state.sbType === 'array') {
      state.sbModel = new DynamicArrayModel({ mode: state.sbArrMode, factor: state.sbArrFactor });
      state.sbModel.seedFromEmpty(5);
    } else if (state.sbType === 'stack') {
      state.sbModel = new MultiPopStackModel();
      [10, 20, 30, 40].forEach(v => state.sbModel.push(v));
    } else {
      state.sbModel = new BinaryCounterModel(8);
      state.sbModel.jumpToValue(15);
    }
  }
  buildSandboxModel();

  function setSbMsg(msg, isErr = false) {
    state.sbMsg = msg; state.sbErr = isErr;
    const el = $('#sbMsg'); el.textContent = msg; el.classList.toggle('err', isErr);
  }

  function renderSandbox() {
    document.querySelectorAll('[data-sbmodel]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.sbmodel === state.sbType));
    });

    const subCtrl = $('#sbSubCtrl'), stage = $('#sbStage'), tools = $('#sbTools');
    const m = state.sbModel;
    const last = m.history[m.history.length - 1];

    if (state.sbType === 'array') {
      subCtrl.innerHTML =
        `<button class="pillBtn" data-sbm="shrink_quarter" aria-pressed="${state.sbArrMode === 'shrink_quarter'}">1/4 缩容(稳)</button>` +
        `<button class="pillBtn isOrange" data-sbm="shrink_half" aria-pressed="${state.sbArrMode === 'shrink_half'}">1/2 缩容(抖动反例)</button>` +
        `<button class="pillBtn" data-sbm="grow" aria-pressed="${state.sbArrMode === 'grow'}">纯扩容(${state.sbArrFactor}×)</button>` +
        (state.sbArrMode === 'grow' ? [1.5, 2, 3].map(f => `<button class="back" data-sbf="${f}" style="font-weight:${state.sbArrFactor === f ? 700 : 400}">${f}×</button>`).join('') : '');

      const broken = last && last.amort > m.bound + EPS;
      stage.innerHTML =
        `<div class="leanViz">` +
        `<div class="paneCap">动态数组（n = ${m.n} / C = ${m.cap} · ${escapeHtml(m.phiFormulaText)}）</div>` +
        renderArraySlotsHtml(m, { maxShow: 32 }) +
        renderPhiMeterHtml(m.phi, Math.max(8, m.cap), '当前势能水位 Φ', broken) +
        `<div class="invStrip" style="margin-top:8px;">` +
        `<span>步数 = <b>${m.stepCount}</b></span>` +
        `<span>最近实际 c = <b>${last ? last.actual : 0}</b></span>` +
        `<span>ΔΦ = <b>${last ? fmtSigned(last.deltaPhi) : '0'}</b></span>` +
        `<span>均摊 ĉ = <b class="${broken ? 'bad' : 'ok'}">${last ? fmtVal(last.amort) : 0}（上界 ${fmtVal(m.bound)}）</b></span>` +
        `<span>累计 ∑c / ∑ĉ = <b>${fmtVal(m.sumActual)} / ${fmtVal(m.sumAmort)}</b></span>` +
        `</div></div>`;

      tools.innerHTML =
        `<button class="sketchBtn" id="sbArrIns">Insert (+1)</button>` +
        `<button class="sketchBtn" id="sbArrDel">Delete (−1)</button>` +
        `<button class="sketchBtn" id="sbArrIns5">连插 5 项</button>` +
        `<span class="sbSep" style="color:var(--line)">|</span>` +
        `<button class="pillBtn isOrange" id="sbArrJit" aria-pressed="false">执行 删2-插2 抖动</button>` +
        `<button class="back" id="sbArrBound">重置半满边界 (n=5,C=8)</button>` +
        `<button class="back" id="sbArrClear">清空</button>`;

      subCtrl.querySelectorAll('[data-sbm]').forEach(b => {
        b.onclick = () => { state.sbArrMode = b.dataset.sbm; buildSandboxModel(); setSbMsg(`已切换为「${b.textContent}」，账本已重新建账。`); renderSandbox(); };
      });
      subCtrl.querySelectorAll('[data-sbf]').forEach(b => {
        b.onclick = () => { state.sbArrFactor = Number(b.dataset.sbf); buildSandboxModel(); setSbMsg(`已切换纯扩容倍数为 ${state.sbArrFactor}×。`); renderSandbox(); };
      });
      $('#sbArrIns').onclick = () => {
        if (m.n >= 64) return setSbMsg('演示数组上限为 64 项，请先删除或清空。', true);
        const r = m.insert(); setSbMsg(r.note, r.amort > m.bound + EPS); renderSandbox();
      };
      $('#sbArrDel').onclick = () => {
        const r = m.remove();
        if (!r) return setSbMsg('数组已空，无法删除。', true);
        setSbMsg(r.note, r.amort > m.bound + EPS); renderSandbox();
      };
      $('#sbArrIns5').onclick = () => {
        let cnt = 0;
        while (cnt < 5 && m.n < 64) { m.insert(); cnt++; }
        setSbMsg(cnt ? `连续插入 ${cnt} 项完成，当前 n=${m.n}, C=${m.cap}。` : '已达 64 项上限。', !cnt);
        renderSandbox();
      };
      $('#sbArrJit').onclick = () => {
        if (m.n >= 3) { m.remove(); m.remove(); }
        if (m.n <= 62) { m.insert(); m.insert(); }
        const h = m.history[m.history.length - 1];
        setSbMsg(state.sbArrMode === 'shrink_half' ? '半满缩容模式下触发边界抖动，请看第 4 项审计红灯！' : '1/4 缩容模式下处于缓冲带内，零多余搬移！', h && h.amort > m.bound + EPS);
        renderSandbox();
      };
      $('#sbArrBound').onclick = () => { m.seedFromEmpty(5); setSbMsg('已重建到刚扩容后的半满边界（n=5, C=8）。'); renderSandbox(); };
      $('#sbArrClear').onclick = () => { m.reset(); setSbMsg('已清空数组与总账。'); renderSandbox(); };
    } else if (state.sbType === 'stack') {
      subCtrl.innerHTML = `<span style="font-size:13.5px;color:var(--sub);">势能 <b>Φ(S) = s</b>（每项自带 1 单位出栈费）</span>`;
      const slotHtml = m.s === 0
        ? '<div style="font-size:13.5px;color:var(--sub);padding:10px 0;">空栈（s = 0）</div>'
        : '<div class="slotBar">' + m.stack.map((v, idx) =>
            `<div class="slotBox ${idx === m.s - 1 ? 'isHot' : ''}"><span class="si">${idx === m.s - 1 ? 'TOP' : idx}</span><span class="sv">${v}</span></div>`
          ).join('') + '</div>';
      stage.innerHTML =
        `<div class="leanViz">` +
        `<div class="paneCap">MultiPop 栈（深度 s = ${m.s}）</div>` +
        slotHtml +
        renderPhiMeterHtml(m.phi, 20, '势能 Φ(S) = s') +
        `<div class="invStrip" style="margin-top:8px;">` +
        `<span>步数 = <b>${m.stepCount}</b></span>` +
        `<span>最近实际 c = <b>${last ? last.actual : 0}</b></span>` +
        `<span>ΔΦ = <b>${last ? fmtSigned(last.deltaPhi) : '0'}</b></span>` +
        `<span>均摊 ĉ = <b class="ok">${last ? last.amort : 0} ≤ 2</b></span>` +
        `<span>∑c / ∑ĉ = <b>${m.sumActual} / ${m.sumAmort}</b></span>` +
        `</div></div>`;
      tools.innerHTML =
        `<button class="sketchBtn" id="sbStPush">Push (+1)</button>` +
        `<button class="sketchBtn" id="sbStPop">Pop()</button>` +
        `<label style="font-size:14.5px;color:var(--sub);">k = <input type="text" id="sbStK" value="4" aria-label="MultiPop 参数 k"></label>` +
        `<button class="pillBtn isOrange" id="sbStMP" aria-pressed="true">MultiPop(k)</button>` +
        `<span class="sbSep" style="color:var(--line)">|</span>` +
        `<button class="back" id="sbStPush5">+5 压栈</button>` +
        `<button class="back" id="sbStClear">清空</button>`;

      $('#sbStPush').onclick = () => {
        if (m.s >= 24) return setSbMsg('演示栈上限为 24 项，请先弹出。', true);
        const r = m.push(); setSbMsg(r.note); renderSandbox();
      };
      $('#sbStPop').onclick = () => {
        const r = m.pop(); if (!r) return setSbMsg('栈已空。', true);
        setSbMsg(r.note); renderSandbox();
      };
      $('#sbStMP').onclick = () => {
        const p = parseStrictInt($('#sbStK').value, 1, 24);
        if (!p.ok) return setSbMsg(p.err, true);
        const r = m.multiPop(p.val); setSbMsg(r.note); renderSandbox();
      };
      $('#sbStPush5').onclick = () => {
        let c = 0; while (c < 5 && m.s < 24) { m.push(); c++; }
        setSbMsg(c ? `连压 ${c} 项，当前栈深 s = ${m.s}。` : '已达 24 项上限。', !c); renderSandbox();
      };
      $('#sbStClear').onclick = () => { m.reset(); setSbMsg('已清空栈与总账。'); renderSandbox(); };
    } else {
      subCtrl.innerHTML = `<span style="font-size:13.5px;color:var(--sub);">势能 <b>Φ(A) = b</b>（比特 1 的个数）</span>`;
      const clr = new Set(m.lastCleared);
      let bitsHtml = '<div class="bitRow">';
      for (let i = 7; i >= 0; i--) {
        const b = m.bits[i], isSet = i === m.lastSet, isClr = clr.has(i);
        const cls = ['bitCell', b === 1 ? 'isOne' : '', isSet ? 'isSet' : isClr ? 'isCleared' : ''].filter(Boolean).join(' ');
        bitsHtml += `<div class="${cls}"><span class="bi">b${toSub(i)}</span><span class="bv">${b}</span><span class="bt">${isSet ? '0→1' : isClr ? '1→0' : ''}</span></div>`;
      }
      bitsHtml += '</div>';
      stage.innerHTML =
        `<div class="leanViz">` +
        `<div class="paneCap">8 位二进制计数器（值 = ${m.value} · ${m.bitString}）</div>` +
        bitsHtml +
        renderPhiMeterHtml(m.phi, 8, '势能 Φ(A) = b') +
        `<div class="invStrip" style="margin-top:8px;">` +
        `<span>步数 = <b>${m.stepCount}</b></span>` +
        `<span>翻转 c = <b>${last ? last.actual : 0} 位</b></span>` +
        `<span>ΔΦ = <b>${last ? fmtSigned(last.deltaPhi) : '0'}</b></span>` +
        `<span>均摊 ĉ = <b class="ok">${last ? last.amort : 0} ≤ 2</b></span>` +
        `<span>∑c / ∑ĉ = <b>${m.sumActual} / ${m.sumAmort}</b></span>` +
        `</div></div>`;
      tools.innerHTML =
        `<button class="sketchBtn" id="sbCntInc">Increment (+1)</button>` +
        `<button class="sketchBtn" id="sbCnt8">连加 8 次</button>` +
        `<span class="sbSep" style="color:var(--line)">|</span>` +
        `<button class="pillBtn isOrange" id="sbCnt127" aria-pressed="false">置到 127 (01111111)</button>` +
        `<button class="back" id="sbCnt255">置到 255 (全 1 回绕)</button>` +
        `<button class="back" id="sbCntClear">清零</button>`;

      $('#sbCntInc').onclick = () => { const r = m.increment(); setSbMsg(r.note); renderSandbox(); };
      $('#sbCnt8').onclick = () => { for (let i = 0; i < 8; i++) m.increment(); setSbMsg(`连加 8 次至 ${m.value}（${m.bitString}），累计翻转 ${m.sumActual} ≤ 2×${m.stepCount}。`); renderSandbox(); };
      $('#sbCnt127').onclick = () => { m.jumpToValue(127); setSbMsg('已步进至 127 (01111111)，再点 +1 立刻体验 8 位连翻！'); renderSandbox(); };
      $('#sbCnt255').onclick = () => { m.jumpToValue(255); setSbMsg('已步进至 255 (11111111)，再点 +1 体验全 1 清零回绕！'); renderSandbox(); };
      $('#sbCntClear').onclick = () => { m.reset(); setSbMsg('已清零计数器与总账。'); renderSandbox(); };
    }

    setSbMsg(state.sbMsg, state.sbErr);
    renderAudit($('#auditBook'), auditLedger(m));
  }

  document.querySelectorAll('[data-sbmodel]').forEach(b => {
    b.onclick = () => {
      state.sbType = b.dataset.sbmodel;
      buildSandboxModel();
      setSbMsg(`已切换沙盒模型为「${b.textContent}」。`);
      renderSandbox();
    };
  });

  function setMode(m) {
    clearAllTimers();
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') { mount.innerHTML = ''; renderScreen(); }
    else { renderSandbox(); shell.updateProgress('sandbox', state.screen); }
  }

  const shell = global.SiteShell.mountChapter({
    id: '10', shortTitle: '摊销分析', screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => { state.screen = Math.max(0, Math.min(SCREENS.length - 1, i)); setMode('story'); },
    onRestart: () => {
      clearAllTimers();
      s10Chart = null;
      state.screen = 0;
      state.s1N = 16; state.s2Method = 'pot'; state.s3Step = 0; state.s3BadPhi = false;
      state.s5Factor = 2; state.s5N = 24;
      state.s10Steps = 1000; state.s10Metric = 'avg';
      state.s11N = 16; state.s12Pick = 'array'; state.s13QuizIdx = 0; state.s13Picked = null;
      seedStoryModels();
      setMode('story');
    },
    onStepDelta: d => {
      if (state.mode !== 'story') return;
      const nxt = state.screen + d;
      if (nxt >= 0 && nxt < SCREENS.length) { state.screen = nxt; mount.innerHTML = ''; renderScreen(); }
    }
  });

  $('#btnPrev').onclick = () => { if (state.screen > 0) { state.screen--; mount.innerHTML = ''; renderScreen(); } };
  $('#btnNext').onclick = () => { if (state.screen < SCREENS.length - 1) { state.screen++; mount.innerHTML = ''; renderScreen(); } else setMode('sandbox'); };

  renderScreen();
})(typeof window !== 'undefined' ? window : globalThis);
