/* ==========================================================================
   第 08 讲：基础二叉堆与左式堆（14 屏标杆精讲 + 双模式自由沙盒）
   严格顺序：
     一、基础二叉堆（屏 1–6）：完全二叉树数组映射 → Insert 上浮 → ExtractMin 下滤
         → Floyd 自底向上建堆 → 视觉证明 ① Floyd O(n) 高度和 → 二叉堆合并痛点
     二、左式堆（屏 7–13）：NPL 与左式性质（课件 p4 对照） → 视觉证明 ② n ≥ 2^r − 1
         → 递归 Merge 慢动作（课件 p11 双堆） → 不对换反例（课件 p12–p13）
         → 无栈逆向链表迭代合并（课件 p15–p16 & p24） → Insert/DeleteMin 化归
         → 5,000 规模真代码合并代价实测（二叉堆 Θ(n) vs 左式堆 O(log n)）
     三、收口衔接（屏 14）：二叉堆 vs 左式堆 vs 斐波那契堆（无缝引出第 09 讲）
   ========================================================================== */
(function (global) {
  'use strict';

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function parseStrictInt(rawStr, min = -999, max = 9999) {
    const s = String(rawStr ?? '').trim();
    if (!/^-?\d+$/.test(s)) return { ok: false, err: '请输入有效整数（不支持小数或科学计数法）。' };
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      return { ok: false, err: `请输入 ${min} 到 ${max} 之间的整数。` };
    }
    return { ok: true, val: n };
  }

  let _uid = 1;
  const nextId = () => _uid++;

  /* ========================================================================
     一、纯算法内核：最小二叉堆 + 最小左式堆（Node 可直接自动化对拍）
     ======================================================================== */
  class BinaryHeap {
    constructor(items = []) {
      this.data = [null]; // 1-indexed
      if (items.length) this.buildFloyd(items);
    }
    size() { return this.data.length - 1; }
    clear() { this.data = [null]; }
    clone() {
      const h = new BinaryHeap();
      h.data = this.data.map((it, i) => (i === 0 || !it ? null : { id: it.id, key: it.key }));
      return h;
    }
    toTreeRoot(showSub = true) {
      const n = this.size();
      if (!n) return null;
      const build = (i) => {
        if (i > n) return null;
        const it = this.data[i];
        return {
          id: it.id, key: it.key, heapIdx: i,
          sub: showSub ? `[${i}]` : '',
          left: build(2 * i), right: build(2 * i + 1)
        };
      };
      return build(1);
    }
    insert(key) {
      if (!Number.isFinite(key)) return { ok: false, swaps: 0, trace: [] };
      const node = { id: nextId(), key: Number(key) };
      this.data.push(node);
      let idx = this.size(), swaps = 0;
      const trace = [{
        snap: this.clone(), focusIds: [node.id], activeEdgeToIds: [], focusIdx: idx,
        note: `新键 ${node.key} 放入末尾 A[${idx}]，保持完全二叉树无空洞。`
      }];
      while (idx > 1) {
        const p = idx >> 1;
        if (this.data[p].key <= this.data[idx].key) {
          trace.push({
            snap: this.clone(), focusIds: [this.data[idx].id], activeEdgeToIds: [this.data[idx].id], focusIdx: idx,
            note: `父 A[${p}]=${this.data[p].key} ≤ A[${idx}]=${this.data[idx].key}，最小堆序已成立，上浮停止。`
          });
          break;
        }
        const pk = this.data[p].key, ck = this.data[idx].key;
        const tmp = this.data[p]; this.data[p] = this.data[idx]; this.data[idx] = tmp;
        swaps++;
        trace.push({
          snap: this.clone(), focusIds: [this.data[p].id, this.data[idx].id], activeEdgeToIds: [this.data[idx].id], focusIdx: p,
          note: `A[${p}]=${pk} > A[${idx}]=${ck}，交换上浮至 A[${p}]（第 ${swaps} 次交换）。`
        });
        idx = p;
      }
      if (idx === 1 && swaps > 0) {
        trace.push({
          snap: this.clone(), focusIds: [this.data[1].id], activeEdgeToIds: [], focusIdx: 1,
          note: `${node.key} 抵达堆顶 A[1]，共上浮交换 ${swaps} 次，完成！`
        });
      }
      return { ok: true, node, swaps, trace };
    }
    extractMin() {
      const n = this.size();
      if (!n) return { min: null, swaps: 0, trace: [] };
      const minNode = this.data[1];
      const trace = [{
        snap: this.clone(), focusIds: [minNode.id], activeEdgeToIds: [], focusIdx: 1,
        note: `取出堆顶最小元 A[1]=${minNode.key}。`
      }];
      if (n === 1) {
        this.data.pop();
        trace.push({ snap: this.clone(), focusIds: [], activeEdgeToIds: [], focusIdx: null, note: `堆中仅剩 1 个元素，取出后变空。` });
        return { min: minNode, swaps: 0, trace };
      }
      const last = this.data.pop();
      this.data[1] = last;
      trace.push({
        snap: this.clone(), focusIds: [last.id], activeEdgeToIds: [], focusIdx: 1,
        note: `用原末尾 A[${n}]=${last.key} 填补堆顶 A[1]（不留空洞），开始与较小孩子比较下滤。`
      });
      const res = this._siftDown(1, trace);
      return { min: minNode, swaps: res.swaps, trace };
    }
    _siftDown(startIdx, trace = null) {
      let idx = startIdx, swaps = 0;
      const n = this.size();
      while (2 * idx <= n) {
        const l = 2 * idx, r = l + 1;
        let sm = l;
        if (r <= n && this.data[r].key < this.data[l].key) sm = r;
        if (this.data[idx].key <= this.data[sm].key) {
          if (trace) {
            trace.push({
              snap: this.clone(), focusIds: [this.data[idx].id], activeEdgeToIds: [], focusIdx: idx,
              note: `A[${idx}]=${this.data[idx].key} ≤ 较小孩子 A[${sm}]=${this.data[sm].key}，下滤停止。`
            });
          }
          break;
        }
        const ck = this.data[idx].key, sk = this.data[sm].key;
        const tmp = this.data[idx]; this.data[idx] = this.data[sm]; this.data[sm] = tmp;
        swaps++;
        if (trace) {
          trace.push({
            snap: this.clone(), focusIds: [this.data[idx].id, this.data[sm].id], activeEdgeToIds: [this.data[sm].id], focusIdx: sm,
            note: `A[${idx}]=${ck} > 较小孩子 A[${sm}]=${sk}，与 A[${sm}] 交换（第 ${swaps} 次下滤）。`
          });
        }
        idx = sm;
      }
      if (trace && 2 * idx > n && swaps > 0) {
        trace.push({
          snap: this.clone(), focusIds: [this.data[idx].id], activeEdgeToIds: [], focusIdx: idx,
          note: `A[${idx}]=${this.data[idx].key} 已到叶层，下滤完成（共交换 ${swaps} 次）。`
        });
      }
      return { swaps, finalIdx: idx };
    }
    decreaseKey(index, newKey) {
      const n = this.size();
      if (!Number.isFinite(newKey) || index < 1 || index > n) return { ok: false, msg: '请选择有效结点并输入整数。' };
      const val = Number(newKey);
      if (val > this.data[index].key) return { ok: false, msg: `新值 ${val} 大于原值 ${this.data[index].key}，不构成降键。` };
      const oldKey = this.data[index].key;
      this.data[index].key = val;
      let idx = index, swaps = 0;
      while (idx > 1) {
        const p = idx >> 1;
        if (this.data[p].key <= this.data[idx].key) break;
        const tmp = this.data[p]; this.data[p] = this.data[idx]; this.data[idx] = tmp;
        swaps++; idx = p;
      }
      return { ok: true, oldKey, newKey: val, swaps, finalIdx: idx, nodeId: this.data[idx].id };
    }
    buildFloyd(keys) {
      this.data = [null];
      for (const k of keys) {
        if (Number.isFinite(k)) this.data.push({ id: nextId(), key: Number(k) });
      }
      const n = this.size();
      const steps = [{
        snap: this.clone(), cursorIdx: null, focusIds: [], swapsSoFar: 0,
        note: `乱序数组直接装入 A[1..${n}]。后半段 A[${(n >> 1) + 1}..${n}] 全是单结点叶堆，直接跳过！`
      }];
      let totalSwaps = 0;
      for (let i = n >> 1; i >= 1; i--) {
        const tid = this.data[i].id, tkey = this.data[i].key;
        const { swaps } = this._siftDown(i, null);
        totalSwaps += swaps;
        steps.push({
          snap: this.clone(), cursorIdx: i, focusIds: [tid], swapsThisNode: swaps, swapsSoFar: totalSwaps,
          note: swaps > 0
            ? `倒序下滤 A[${i}]（原键 ${tkey}）：向下交换 ${swaps} 次，子树成堆（累计 ${totalSwaps} 次）。`
            : `检查 A[${i}]=${tkey}：已小于等于两孩子，交换 0 次跳过（累计 ${totalSwaps} 次）。`
        });
      }
      return { totalSwaps, steps };
    }
  }

  function auditBinaryHeap(heap) {
    const n = heap.size();
    let contigOk = heap.data[0] === null;
    for (let i = 1; i <= n; i++) {
      if (!heap.data[i] || !Number.isFinite(heap.data[i].key)) { contigOk = false; break; }
    }
    let orderOk = true, badPair = '';
    for (let i = 2; i <= n; i++) {
      const p = i >> 1;
      if (heap.data[p].key > heap.data[i].key) {
        orderOk = false;
        badPair = `A[${p}]=${heap.data[p].key} > A[${i}]=${heap.data[i].key}`;
        break;
      }
    }
    const root = heap.toTreeRoot(false);
    let mapOk = true, cnt = 0;
    const chk = (nd, idx) => {
      if (!nd) return;
      cnt++;
      if (nd.heapIdx !== idx || heap.data[idx].id !== nd.id) mapOk = false;
      chk(nd.left, 2 * idx);
      chk(nd.right, 2 * idx + 1);
    };
    chk(root, 1);
    if (cnt !== n) mapOk = false;
    return [
      { name: '1. 完全二叉树连续无空洞', ok: contigOk, detail: contigOk ? `A[1..${n}] 连续存储，高度 ${n ? Math.floor(Math.log2(n)) + 1 : 0} 层` : '发现非法槽位' },
      { name: '2. 最小堆序 A[⌊i/2⌋] ≤ A[i]', ok: orderOk, detail: orderOk ? (n ? `全部父子满足父 ≤ 子，堆顶 min = ${heap.data[1].key}` : '空堆合法') : `违例：${badPair}` },
      { name: '3. 隐式数组下标映射一致', ok: mapOk, detail: mapOk ? `全部 ${n} 点严格满足 left=2i, right=2i+1` : '映射不一致' }
    ];
  }

  /* ---- 最小左式堆核心 ---- */
  function getNpl(nd) { return nd ? nd.npl : -1; }
  function makeLNode(key, left = null, right = null, id = null) {
    const nd = { id: id !== null ? id : nextId(), key: Number(key), left, right, npl: 0 };
    nd.npl = Math.min(getNpl(left), getNpl(right)) + 1;
    return nd;
  }
  function cloneLeftist(nd) {
    if (!nd) return null;
    return { id: nd.id, key: nd.key, npl: nd.npl, left: cloneLeftist(nd.left), right: cloneLeftist(nd.right) };
  }
  function countLeftist(nd) { return nd ? 1 + countLeftist(nd.left) + countLeftist(nd.right) : 0; }
  function getRightPath(nd) {
    const p = [];
    for (let c = nd; c; c = c.right) p.push(c);
    return p;
  }

  /** 递归合并（支持 allowSwap=false 构造课件 p12–p13 不对换反例，并统计合并操作步数） */
  function mergeLeftistRecursive(h1, h2, opts = {}) {
    const allowSwap = opts.allowSwap !== false;
    const events = opts.events || null;
    const counter = opts.counter || { steps: 0 };

    function rec(a, b, depth) {
      counter.steps++;
      if (!a) {
        if (events) events.push({ kind: 'base', focusIds: b ? [b.id] : [], res: cloneLeftist(b), note: `基准返回：H₁ 到达 null，直接接上 ${b ? `以 ${b.key} 为根的子堆` : 'null'}。` });
        return b;
      }
      if (!b) {
        if (events) events.push({ kind: 'base', focusIds: [a.id], res: cloneLeftist(a), note: `基准返回：H₂ 到达 null，直接接上以 ${a.key} 为根的子堆。` });
        return a;
      }
      let root, other, nextA, nextB;
      if (a.key <= b.key) { root = a; other = b; nextA = a.right; nextB = b; }
      else { root = b; other = a; nextA = a; nextB = b.right; }
      if (events) {
        events.push({
          kind: 'down', focusIds: [root.id, other.id],
          note: `第 ${depth} 层比较根 ${a.key} 与 ${b.key}：较小根 ${root.key} 留顶，左子树不动，递归合并右子（${root.right ? root.right.key : 'null'}）与 ${other.key}。`
        });
      }
      root.right = rec(nextA, nextB, depth + 1);
      const lN = getNpl(root.left), rN = getNpl(root.right);
      let swapped = false;
      if (allowSwap) {
        if (lN < rN) { const t = root.left; root.left = root.right; root.right = t; swapped = true; }
        root.npl = getNpl(root.right) + 1;
      } else {
        root.npl = Math.min(lN, rN) + 1;
      }
      if (events) {
        events.push({
          kind: 'up', swapped, focusIds: [root.id], res: cloneLeftist(root),
          note: allowSwap
            ? (swapped
              ? `回溯根 ${root.key}：NPL(左)=${lN} < NPL(右)=${rN}，对换左右子树！更新 ${root.key}.npl = ${root.npl}。`
              : `回溯根 ${root.key}：NPL(左)=${lN} ≥ NPL(右)=${rN}，无需对换，更新 ${root.key}.npl = ${root.npl}。`)
            : (lN < rN
              ? `回溯根 ${root.key}（不对换）：NPL(左)=${lN} < NPL(右)=${rN}，左式性质已被破坏！`
              : `回溯根 ${root.key}（不对换）：更新 npl = ${root.npl}。`)
        });
      }
      return root;
    }
    return rec(h1, h2, 1);
  }

  /** 无栈逆向链表迭代合并（严格对应课件 p15–p16 & p24 ReverseAndSwap） */
  function mergeLeftistIterative(h1, h2, opts = {}) {
    const trace = opts.trace || null;
    const counter = opts.counter || { steps: 0 };
    const snapStack = (top) => {
      const arr = [];
      for (let p = top; p; p = p.right) arr.push({ id: p.id, key: p.key, lNpl: getNpl(p.left) });
      return arr;
    };
    const snapChain = (nd) => {
      const arr = [];
      for (let p = nd; p; p = p.right) arr.push({ id: p.id, key: p.key, npl: p.npl });
      return arr;
    };

    let stackTop = null, a = h1, b = h2;
    if (trace) {
      trace.push({
        phase: 'init', h1Snap: cloneLeftist(a), h2Snap: cloneLeftist(b),
        h1Chain: snapChain(a), h2Chain: snapChain(b), stack: [], retTree: null, focusIds: [],
        note: '准备就绪：stackTop = null。阶段一像归并有序单链表一样沿 right 扫两条右路径，原地借 right 指针建逆向栈。'
      });
    }
    while (a !== null && b !== null) {
      counter.steps++;
      let tmp, fromW;
      if (a.key <= b.key) { tmp = a; a = a.right; fromW = 'H₁'; }
      else { tmp = b; b = b.right; fromW = 'H₂'; }
      const prevTop = stackTop ? stackTop.key : 'null';
      tmp.right = stackTop; // 复用 right 作逆向栈指针
      stackTop = tmp;
      if (trace) {
        trace.push({
          phase: 'push', h1Snap: cloneLeftist(a), h2Snap: cloneLeftist(b),
          h1Chain: snapChain(a), h2Chain: snapChain(b), stack: snapStack(stackTop), retTree: null, focusIds: [tmp.id],
          note: `取较小右路头 ${tmp.key}（来自 ${fromW}），推进该路，并借 ${tmp.key}.right 指向旧栈顶 ${prevTop} → 新 stackTop = ${tmp.key}。`
        });
      }
    }
    let ret = a === null ? b : a;
    if (trace) {
      trace.push({
        phase: 'base', h1Snap: null, h2Snap: null,
        h1Chain: [], h2Chain: [], stack: snapStack(stackTop), retTree: cloneLeftist(ret), focusIds: ret ? [ret.id] : [],
        note: `阶段一结束！令 ret = 剩余非空右路（${ret ? ret.key : 'null'}），进入阶段二 ReverseAndSwap 沿 stackTop 逆向弹回！`
      });
    }
    while (stackTop !== null) {
      counter.steps++;
      const h = stackTop;
      stackTop = stackTop.right;
      h.right = ret;
      const lN = getNpl(h.left), rN = getNpl(h.right);
      let swapped = false;
      if (lN < rN) { const t = h.left; h.left = h.right; h.right = t; swapped = true; }
      h.npl = getNpl(h.right) + 1;
      ret = h;
      if (trace) {
        trace.push({
          phase: 'pop', h1Snap: null, h2Snap: null,
          h1Chain: [], h2Chain: [], stack: snapStack(stackTop), retTree: cloneLeftist(ret), focusIds: [h.id], swapped,
          note: swapped
            ? `弹出 ${h.key}：恢复 ${h.key}.right = ret，NPL(左)=${lN} < NPL(右)=${rN} → 对换左右子并更新 npl=${h.npl}！`
            : `弹出 ${h.key}：恢复 ${h.key}.right = ret，NPL(左)=${lN} ≥ NPL(右)=${rN} 无需对换，更新 npl=${h.npl}。`
        });
      }
    }
    return ret;
  }

  function leftistInsert(root, key) {
    if (!Number.isFinite(key)) return root;
    return mergeLeftistIterative(root, makeLNode(key));
  }
  function leftistDeleteMin(root) {
    if (!root) return { min: null, root: null };
    return { min: root, root: mergeLeftistIterative(root.left, root.right) };
  }

  function auditLeftistHeap(root, label = 'H') {
    let orderOk = true, badOrder = '', nplOk = true, badNpl = '', propOk = true, badProp = '', cnt = 0;
    function dfs(nd) {
      if (!nd) return -1;
      cnt++;
      if (nd.left && nd.key > nd.left.key) { orderOk = false; badOrder = `${nd.key} > ${nd.left.key}`; }
      if (nd.right && nd.key > nd.right.key) { orderOk = false; badOrder = `${nd.key} > ${nd.right.key}`; }
      const ln = dfs(nd.left), rn = dfs(nd.right);
      const ex = Math.min(ln, rn) + 1;
      if (nd.npl !== ex) { nplOk = false; badNpl = `键 ${nd.key} npl=${nd.npl}≠${ex}`; }
      if (ln < rn) { propOk = false; badProp = `键 ${nd.key} NPL(L)=${ln}<NPL(R)=${rn}`; }
      return ex;
    }
    dfs(root);
    const r = getRightPath(root).length;
    const minNeed = Math.pow(2, r) - 1;
    const boundOk = cnt >= minNeed;
    const supMap = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    const rSup = String(r).replace(/\d/g, d => supMap[d] || d);
    return [
      { name: `${label} 1. 最小堆序（父 ≤ 子）`, ok: orderOk, detail: orderOk ? (cnt ? `${cnt} 点合法，min = ${root.key}` : '空堆合法') : `违例：${badOrder}` },
      { name: `${label} 2. NPL 精确一致`, ok: nplOk, detail: nplOk ? `全部 ${cnt} 点满足 npl = min(L,R)+1` : `违例：${badNpl}` },
      { name: `${label} 3. 左式性质 NPL(L) ≥ NPL(R)`, ok: propOk, detail: propOk ? '处处满足左子 NPL ≥ 右子 NPL' : `违例：${badProp}` },
      { name: `${label} 4. 右路径界 n ≥ 2ʳ − 1`, ok: boundOk, detail: `n = ${cnt}，右路长 r = ${r}，2${rSup} − 1 = ${minNeed}` }
    ];
  }

  /** 课件 p11 经典双堆（根 3 与根 6） */
  function buildSlideLeftistPair() {
    const h1 = makeLNode(3,
      makeLNode(10, makeLNode(21), makeLNode(14, makeLNode(23), null)),
      makeLNode(8, makeLNode(17, makeLNode(26), null), null)
    );
    const h2 = makeLNode(6,
      makeLNode(12, makeLNode(18), makeLNode(24, makeLNode(33), null)),
      makeLNode(7, makeLNode(37), makeLNode(18))
    );
    return { h1, h2 };
  }

  function buildSlideP4Trees() {
    const okTree = makeLNode(3, makeLNode(10, makeLNode(21), makeLNode(14, makeLNode(23), null)), makeLNode(8));
    const badLR = makeLNode(14, makeLNode(23), makeLNode(25));
    const badL = makeLNode(10, makeLNode(21), badLR);
    const badTree = makeLNode(3, badL, makeLNode(8));
    return { okTree, badTree, badId: badL.id };
  }

  function decorateLeftist(root) {
    if (!root) return { root: null, rightIds: [], rightEdgeIds: [], subs: {} };
    const rightIds = getRightPath(root).map(nd => nd.id);
    const subs = {};
    (function walk(nd) {
      if (!nd) return;
      subs[nd.id] = `npl=${nd.npl}`;
      walk(nd.left); walk(nd.right);
    })(root);
    return { root, rightIds, rightEdgeIds: rightIds.slice(1), subs };
  }

  /* Node 环境单测出口 */
  if (typeof document === 'undefined') {
    global._Ch08TestExports = {
      parseStrictInt, BinaryHeap, auditBinaryHeap,
      makeLNode, cloneLeftist, countLeftist, getRightPath,
      mergeLeftistRecursive, mergeLeftistIterative,
      leftistInsert, leftistDeleteMin, auditLeftistHeap, buildSlideLeftistPair
    };
    return;
  }

  /* ========================================================================
     二、14 屏引导推演配置与基准实测数据（惰性缓存）
     ======================================================================== */
  const { BinaryTreeCanvas, ZoomChart, renderAudit } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    { stage: '一、基础二叉堆', title: '完全二叉树与 1-indexed 数组映射' },
    { stage: '一、基础二叉堆', title: 'Insert：末尾落位与上浮慢动作' },
    { stage: '一、基础二叉堆', title: 'ExtractMin：末尾顶替与下滤慢动作' },
    { stage: '一、基础二叉堆', title: 'Floyd 自底向上建堆慢动作' },
    { stage: '一、基础二叉堆', title: '证明 ①：为何 Floyd 建堆是 O(n)' },
    { stage: '一、基础二叉堆', title: '合并痛点：两二叉堆合起来要 Θ(n)' },
    { stage: '二、左式堆', title: '零路径长 NPL 与左式性质（课件 p4）' },
    { stage: '二、左式堆', title: '证明 ②：最右路径为何 ≤ log₂(n+1)' },
    { stage: '二、左式堆', title: '左式堆递归 Merge（课件 p11 双堆）' },
    { stage: '二、左式堆', title: '反例：合并时不对换左右孩子会怎样' },
    { stage: '二、左式堆', title: '无栈迭代合并：原地逆向链表栈' },
    { stage: '二、左式堆', title: 'Insert 与 DeleteMin 全化归为 Merge' },
    { stage: '二、左式堆', title: '5,000 规模合并实测：二叉堆 vs 左式堆' },
    { stage: '三、收口衔接', title: '三类堆对照：为何引入斐波那契堆' }
  ];

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    return out + `<span>步骤 ${step + 1} / ${total}</span></div>`;
  }

  function renderHeapArray(el, heap, opts = {}) {
    if (!el) return;
    const n = heap.size();
    if (!n) { el.innerHTML = '<span style="font-size:13.5px;color:var(--sub);">数组 A[1..0] 为空</span>'; return; }
    const focusIdx = opts.focusIdx || null;
    const relMap = opts.relMap || {};
    const doneFrom = opts.doneFrom || Infinity;
    el.innerHTML = Array.from({ length: n }, (_, k) => {
      const i = k + 1;
      const cls = ['heapCell', focusIdx === i ? 'isFocus' : '', relMap[i] ? 'isRel' : '', i >= doneFrom ? 'isDone' : ''].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-hi="${i}"><span class="ci">A[${i}]</span><span class="cv">${heap.data[i].key}</span><span class="cr">${escapeHtml(relMap[i] || '')}</span></button>`;
    }).join('');
    if (opts.onPick) {
      el.querySelectorAll('[data-hi]').forEach(b => { b.onclick = () => opts.onPick(Number(b.dataset.hi)); });
    }
  }

  // 屏 13 真实 5,000 规模同序列合并实测（惰性缓存）
  let benchCache = null;
  function getBenchData() {
    if (benchCache) return benchCache;
    let seed = 20260808;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const sizes = [10, 20, 40, 80, 100, 200, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, 5000];
    const points = [];
    const milestones = [10, 100, 1000, 5000];
    const rows = [];
    for (const n of sizes) {
      const a = [], b = [];
      let l1 = null, l2 = null;
      for (let i = 0; i < n; i++) {
        const k1 = Math.floor(rand() * 100000);
        const k2 = Math.floor(rand() * 100000);
        a.push(k1); b.push(k2);
        l1 = leftistInsert(l1, k1);
        l2 = leftistInsert(l2, k2);
      }
      // 二叉堆合并：复制 2n 元素 + Floyd 重建下滤步数（至少 2n 次写/比）
      const bh = new BinaryHeap();
      const combined = a.concat(b);
      const floydRes = bh.buildFloyd(combined);
      const binOps = combined.length + floydRes.totalSwaps;

      // 左式堆合并：沿两条右路径真实比较与回溯步数
      const r1 = getRightPath(l1).length, r2 = getRightPath(l2).length;
      const counter = { steps: 0 };
      mergeLeftistIterative(l1, l2, { counter });
      const lefOps = counter.steps;

      points.push({ n, binOps, lefOps, rSum: r1 + r2 });
      if (milestones.includes(n)) {
        rows.push({ n, totalN: 2 * n, binOps, lefOps, r1, r2 });
      }
    }
    benchCache = { points, rows };
    return benchCache;
  }

  /* ========================================================================
     三、全局状态与统一复位
     ======================================================================== */
  const state = {};
  function resetStoryState() {
    state.screen = 0;
    state.s1Pick = 3;
    state.s2Step = 0;
    state.s3Step = 0;
    state.s4Step = 0;
    state.s5H = 4;
    state.s6N = 500;
    state.s7Pick = 10;
    state.s8R = 3;
    state.s9Step = 0;
    state.s10Mode = 'bad';
    state.s11Step = 0;
    state.s12Tab = 'del';
    state.s12Step = 0;
    state.s13Limit = 1000;
  }

  const sb = {
    mode: 'binary', // 'binary' | 'leftist'
    binHeap: new BinaryHeap([4, 9, 7, 15, 12, 18, 11, 23]),
    binPickIdx: 4,
    binFocusIds: [],
    lefTarget: 1,
    h1: null,
    h2: null,
    iterTrace: null,
    iterIdx: 0
  };
  {
    const pair = buildSlideLeftistPair();
    sb.h1 = pair.h1;
    sb.h2 = pair.h2;
  }

  state.mode = 'story';
  resetStoryState();

  // 预计算固定慢动作轨迹（保证可反复前后查看不串态）
  const s1Heap = new BinaryHeap([3, 8, 6, 12, 10, 14, 9, 21, 15]);
  const s2Trace = (() => { const h = new BinaryHeap([4, 9, 7, 15, 12, 18, 11, 23]); return h.insert(2).trace; })();
  const s3Trace = (() => { const h = new BinaryHeap([3, 8, 6, 12, 10, 14, 9, 26]); return h.extractMin().trace; })();
  const s4Floyd = (() => { const h = new BinaryHeap(); return h.buildFloyd([19, 15, 11, 24, 8, 5, 12, 17, 3, 21]); })();
  const s9Frames = (() => {
    const { h1, h2 } = buildSlideLeftistPair();
    const events = [];
    const merged = mergeLeftistRecursive(cloneLeftist(h1), cloneLeftist(h2), { allowSwap: true, events });
    return { h1, h2, merged, events };
  })();
  const s10Pair = (() => {
    const { h1, h2 } = buildSlideLeftistPair();
    const bad = mergeLeftistRecursive(cloneLeftist(h1), cloneLeftist(h2), { allowSwap: false });
    const good = mergeLeftistRecursive(cloneLeftist(h1), cloneLeftist(h2), { allowSwap: true });
    return { bad, good };
  })();
  const s11Trace = (() => {
    const { h1, h2 } = buildSlideLeftistPair();
    const trace = [];
    mergeLeftistIterative(cloneLeftist(h1), cloneLeftist(h2), { trace });
    return trace;
  })();

  const mount = $('#storyMount');
  let activeChart = null;

  function renderScreen() {
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    const fns = [
      renderS1, renderS2, renderS3, renderS4, renderS5, renderS6,
      renderS7, renderS8, renderS9, renderS10, renderS11, renderS12, renderS13, renderS14
    ];
    fns[idx]();
    shell.updateProgress('story', idx);
  }

  /* ========================================================================
     第一段：基础二叉堆（屏 1–6）
     ======================================================================== */
  // 屏 1：完全二叉树与 1-indexed 数组映射
  function renderS1() {
    const n = s1Heap.size();
    const i = Math.max(1, Math.min(n, state.s1Pick));
    const p = i > 1 ? (i >> 1) : null;
    const l = 2 * i <= n ? 2 * i : null;
    const r = 2 * i + 1 <= n ? 2 * i + 1 : null;
    const relMap = {};
    if (p) relMap[p] = '父 ⌊i/2⌋';
    if (l) relMap[l] = '左 2i';
    if (r) relMap[r] = '右 2i+1';
    const focusIds = [s1Heap.data[i].id];
    const badges = { [s1Heap.data[i].id]: `选中 A[${i}]` };
    if (p) badges[s1Heap.data[p].id] = `父 A[${p}]`;
    if (l) badges[s1Heap.data[l].id] = `左 A[${l}]`;
    if (r) badges[s1Heap.data[r].id] = `右 A[${r}]`;
    const activeEdges = [];
    if (p) activeEdges.push(s1Heap.data[i].id);
    if (l) activeEdges.push(s1Heap.data[l].id);
    if (r) activeEdges.push(s1Heap.data[r].id);

    $('#storyEyebrow').textContent = '随便点树上圆圈或下方数组槽位，验证零指针的 2i / 2i+1 隐式下标映射';
    if (!$('#s1Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 560 250" role="img" aria-label="完全二叉树"></svg><div class="heapArrRow" id="s1Arr"></div></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">只高频取最小，何必养带指针的 BST？</h2>` +
        `<p class="promptText">任务调度、Dijkstra 最短路、Top-K 只需高频“插入 + 取最小”，不需全局有序。放宽为<b>父 ≤ 子</b>就能把完全二叉树紧排进 <code>A[1..n]</code>，零指针、O(1) 拿最小！</p>` +
        `<div class="formulaReveal isOk" id="s1Rev"></div>` +
        `<div class="invStrip" id="s1Inv"></div>` +
        `</div></div>`;
    }
    const c = $('#s1Svg')._btc || ($('#s1Svg')._btc = new BinaryTreeCanvas($('#s1Svg')));
    c.draw(s1Heap.toTreeRoot(true), {
      pickAll: true, focusIds, activeEdgeToIds: activeEdges, badges,
      onNodeClick: (_id, nd) => { state.s1Pick = nd.heapIdx; renderS1(); }
    });
    renderHeapArray($('#s1Arr'), s1Heap, { focusIdx: i, relMap, onPick: idx => { state.s1Pick = idx; renderS1(); } });
    $('#s1Rev').innerHTML =
      `当前选中 <strong>A[${i}] = ${s1Heap.data[i].key}</strong>：` +
      `父 <code>⌊${i}/2⌋</code> = ${p ? `<b>A[${p}]=${s1Heap.data[p].key}</b>` : '无（已是堆顶）'}，` +
      `左 <code>2×${i}</code> = ${l ? `<b>A[${l}]=${s1Heap.data[l].key}</b>` : '无'}，` +
      `右 <code>2×${i}+1</code> = ${r ? `<b>A[${r}]=${s1Heap.data[r].key}</b>` : '无'}。`;
    $('#s1Inv').innerHTML = `<span>堆顶最小值：<b class="ok">A[1] = ${s1Heap.data[1].key} (O(1))</b></span><span>额外指针开销：<b class="ok">0</b></span>`;
  }

  // 屏 2：Insert 上浮慢动作
  function renderS2() {
    const st = Math.min(state.s2Step, s2Trace.length - 1);
    const fr = s2Trace[st];
    $('#storyEyebrow').textContent = '插入新键 2：先贴末尾保形状，再一路和父结点交换上浮，最多走 ⌊log₂n⌋ 步';
    if (!$('#s2Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 560 250" role="img" aria-label="二叉堆插入上浮"></svg><div class="heapArrRow" id="s2Arr"></div></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">Insert：末尾落位 + 逐级上浮</h2>` +
        `<p class="promptText">把新元素 <b>2</b> 追加到数组末尾 <code>A[9]</code>，若比父结点小就交换，直到遇到更小的父或到达堆顶。</p>` +
        `<div id="s2Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s2Back">← 上一步</button><button class="sketchBtn" id="s2Go"></button></div>` +
        `<div class="formulaReveal" id="s2Rev"></div>` +
        `<div class="invStrip"><span>最坏上浮步数：<b>≤ ⌊log₂n⌋</b></span><span>时间复杂度：<b class="ok">O(log n)</b></span></div>` +
        `</div></div>`;
      $('#s2Back').onclick = () => { if (state.s2Step > 0) { state.s2Step--; renderS2(); } };
      $('#s2Go').onclick = () => { state.s2Step = (state.s2Step + 1) % s2Trace.length; renderS2(); };
    }
    const c = $('#s2Svg')._btc || ($('#s2Svg')._btc = new BinaryTreeCanvas($('#s2Svg')));
    c.draw(fr.snap.toTreeRoot(true), { focusIds: fr.focusIds, activeEdgeToIds: fr.activeEdgeToIds });
    renderHeapArray($('#s2Arr'), fr.snap, { focusIdx: fr.focusIdx });
    $('#s2Dots').innerHTML = microDotsHtml(st, s2Trace.length);
    $('#s2Back').disabled = (st === 0);
    $('#s2Go').textContent = st < s2Trace.length - 1 ? `下一步上浮 (${st + 1}/${s2Trace.length - 1})` : '重播上浮';
    $('#s2Rev').className = 'formulaReveal' + (st === s2Trace.length - 1 ? ' isOk' : '');
    $('#s2Rev').innerHTML = escapeHtml(fr.note);
  }

  // 屏 3：ExtractMin 下滤慢动作
  function renderS3() {
    const st = Math.min(state.s3Step, s3Trace.length - 1);
    const fr = s3Trace[st];
    $('#storyEyebrow').textContent = '取堆顶必须用末尾元素补位，再反复与“两个孩子中较小的那个”交换下滤';
    if (!$('#s3Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s3Svg" viewBox="0 0 560 250" role="img" aria-label="二叉堆删除最小下滤"></svg><div class="heapArrRow" id="s3Arr"></div></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">ExtractMin：末尾顶替 + 与较小孩子下滤</h2>` +
        `<p class="promptText">直接摘掉 <code>A[1]=3</code> 会留下空洞；把末尾 <b>A[8]=26</b> 挪到堆顶，再一路与<b>较小孩子</b>交换沉底！</p>` +
        `<div id="s3Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s3Back">← 上一步</button><button class="sketchBtn" id="s3Go"></button></div>` +
        `<div class="formulaReveal" id="s3Rev"></div>` +
        `<div class="invStrip"><span>为何选较小孩子？<b>交换后父必须 ≤ 两个孩子</b></span><span>复杂度：<b class="ok">O(log n)</b></span></div>` +
        `</div></div>`;
      $('#s3Back').onclick = () => { if (state.s3Step > 0) { state.s3Step--; renderS3(); } };
      $('#s3Go').onclick = () => { state.s3Step = (state.s3Step + 1) % s3Trace.length; renderS3(); };
    }
    const c = $('#s3Svg')._btc || ($('#s3Svg')._btc = new BinaryTreeCanvas($('#s3Svg')));
    c.draw(fr.snap.toTreeRoot(true), { focusIds: fr.focusIds, activeEdgeToIds: fr.activeEdgeToIds });
    renderHeapArray($('#s3Arr'), fr.snap, { focusIdx: fr.focusIdx });
    $('#s3Dots').innerHTML = microDotsHtml(st, s3Trace.length);
    $('#s3Back').disabled = (st === 0);
    $('#s3Go').textContent = st < s3Trace.length - 1 ? `下一步下滤 (${st + 1}/${s3Trace.length - 1})` : '重播下滤';
    $('#s3Rev').className = 'formulaReveal' + (st === s3Trace.length - 1 ? ' isOk' : '');
    $('#s3Rev').innerHTML = escapeHtml(fr.note);
  }

  // 屏 4：Floyd 自底向上建堆慢动作
  function renderS4() {
    const steps = s4Floyd.steps;
    const st = Math.min(state.s4Step, steps.length - 1);
    const fr = steps[st];
    $('#storyEyebrow').textContent = '跳过占一半数量的叶结点，从 A[⌊n/2⌋] 倒序下滤到 A[1]';
    if (!$('#s4Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 560 250" role="img" aria-label="Floyd 建堆"></svg><div class="heapArrRow" id="s4Arr"></div></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">Floyd 建堆：从 A[⌊n/2⌋] 倒序下滤</h2>` +
        `<p class="promptText">不逐个插入，而是直接把乱序数组装进树中，从最后一个非叶 <code>A[5]</code> 倒序下滤到 <code>A[1]</code>。</p>` +
        `<div id="s4Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s4Back">← 上一步</button><button class="sketchBtn" id="s4Go"></button></div>` +
        `<div class="formulaReveal" id="s4Rev"></div>` +
        `<div class="invStrip" id="s4Inv"></div>` +
        `</div></div>`;
      $('#s4Back').onclick = () => { if (state.s4Step > 0) { state.s4Step--; renderS4(); } };
      $('#s4Go').onclick = () => { state.s4Step = (state.s4Step + 1) % steps.length; renderS4(); };
    }
    const c = $('#s4Svg')._btc || ($('#s4Svg')._btc = new BinaryTreeCanvas($('#s4Svg')));
    c.draw(fr.snap.toTreeRoot(true), { focusIds: fr.focusIds });
    renderHeapArray($('#s4Arr'), fr.snap, { focusIdx: fr.cursorIdx, doneFrom: fr.cursorIdx ? fr.cursorIdx + 1 : 6 });
    $('#s4Dots').innerHTML = microDotsHtml(st, steps.length);
    $('#s4Back').disabled = (st === 0);
    $('#s4Go').textContent = st < steps.length - 1 ? `处理下一个非叶 (${st + 1}/${steps.length - 1})` : '重播 Floyd 建堆';
    $('#s4Rev').className = 'formulaReveal' + (st === steps.length - 1 ? ' isOk' : '');
    $('#s4Rev').innerHTML = escapeHtml(fr.note);
    $('#s4Inv').innerHTML = `<span>累计交换：<b class="ok">${fr.swapsSoFar} 次</b>（10 个元素！）</span><span>下屏直接证明总交换严格 <b>&lt; n</b></span>`;
  }

  // 屏 5：视觉证明 ① —— 为什么 Floyd 建堆是 O(n) 而非 O(n log n)？
  function renderS5() {
    $('#storyEyebrow').textContent = '拖动满树层数 H：底部结点最多却沉得最浅，乘积之和被等比封顶在 n 以内';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 580 310" role="img" aria-label="Floyd 线性建堆证明"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ①：为何 Floyd 建堆严格是 O(n)？</h2>` +
      `<p class="promptText">把每层「结点数 × 最大下沉步数」排成横柱：<b>人最多的底层沉 0 步，沉得最深的根只有 1 个</b>！</p>` +
      `<label class="leanSlider">满树层数 H <input type="range" id="s5H" min="3" max="6" step="1" value="${state.s5H}"><b id="s5Val">${state.s5H}</b></label>` +
      `<div class="formulaReveal isOk" id="s5Rev"></div>` +
      `<details class="cornerNote"><summary>查看封闭级数推导 ∑ k / 2<sup>k+1</sup> = 1</summary><div class="noteBody">设树高 H、总点数 n = 2<sup>H</sup>−1。距底部高 k 层（k = 0..H−1）恰有 2<sup>H−1−k</sup> = (n+1) / 2<sup>k+1</sup> 个结点，每点至多下沉 k 步。错位相减得 ∑<sub>k=0..∞</sub> k / 2<sup>k</sup> = 2，故总下滤次数严格等于 n − H &lt; n = Θ(n)！</div></details>` +
      `</div></div>`;

    const svgEl = $('#s5Svg');
    function updateS5() {
      const H = state.s5H;
      const n = (1 << H) - 1;
      $('#s5Val').textContent = H;
      const rows = [];
      let totalWork = 0;
      for (let lv = 0; lv < H; lv++) {
        const cnt = 1 << lv;
        const maxSink = H - 1 - lv;
        const work = cnt * maxSink;
        totalWork += work;
        rows.push({ lv, cnt, maxSink, work });
      }
      const maxRowWork = Math.max(...rows.map(r => r.work), 1);
      const barX = 166, barMaxW = 248;
      const rowGap = Math.min(38, Math.floor(195 / H));
      let svg = `<text x="290" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">H = ${H} 层满堆（n = ${n} 点）：各层「结点数 × 最大下沉步数」</text>`;
      rows.forEach((r, idx) => {
        const y = 44 + idx * rowGap;
        const w = r.work === 0 ? 4 : Math.max(10, (r.work / maxRowWork) * barMaxW);
        const isZero = r.maxSink === 0;
        svg += `<text x="156" y="${y + 15}" text-anchor="end" font-size="12" fill="var(--sub)">第 ${r.lv + 1} 层：${r.cnt}点 × ${r.maxSink}步</text>`;
        svg += `<rect x="${barX}" y="${y + 1}" width="${barMaxW}" height="20" rx="3" fill="#f3f3ef"/>`;
        svg += `<rect x="${barX}" y="${y + 1}" width="${w.toFixed(1)}" height="20" rx="3" fill="${isZero ? '#c8c8c3' : 'var(--orange)'}"/>`;
        svg += `<text x="${barX + barMaxW + 10}" y="${y + 15}" font-size="12.5" font-weight="700" fill="${isZero ? 'var(--sub)' : 'var(--copper)'}">${isZero ? '0（叶层跳过！）' : `≤ ${r.work} 步`}</text>`;
      });
      const footY = 256;
      svg += `<rect x="28" y="${footY}" width="524" height="42" rx="5" fill="rgba(61,122,79,0.10)" stroke="#3d7a4f" stroke-width="1.8"/>`;
      svg += `<text x="290" y="${footY + 26}" text-anchor="middle" font-size="14" font-weight="700" fill="#2c623d">最坏下滤总和 = ${totalWork} 步 = n − H = ${n} − ${H} &lt; n（严格 O(n)！）</text>`;
      svgEl.innerHTML = svg;
      $('#s5Rev').innerHTML = `n = <b>${n}</b> 个结点时，最坏下滤总步数精确为 <strong>${totalWork}</strong>（连 <b>1 × n</b> 都不到），平均每结点不到 <strong>1 次</strong>交换！`;
    }
    updateS5();
    $('#s5H').addEventListener('input', e => { state.s5H = Number(e.target.value); updateS5(); });
  }

  // 屏 6：痛点引出左式堆——二叉堆合并两个堆要 Θ(n)
  function renderS6() {
    $('#storyEyebrow').textContent = '如果算法需要频繁合并两个优先队列（Merge），连续数组结构的二叉堆立刻卡壳';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s6Svg" viewBox="0 0 580 295" role="img" aria-label="二叉堆合并痛点"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">痛点：把两个二叉堆合并要花多少？</h2>` +
      `<p class="promptText">二叉堆被紧锁在连续数组里。要把两个各有 <b>n</b> 个元素的二叉堆合二为一，必须把数组拼一起重跑 Floyd 建堆！</p>` +
      `<label class="leanSlider">单个堆规模 n <input type="range" id="s6N" min="100" max="5000" step="100" value="${state.s6N}"><b id="s6Val">${state.s6N}</b></label>` +
      `<div class="formulaReveal" id="s6Rev"></div>` +
      `</div></div>`;

    const svgEl = $('#s6Svg');
    function updateS6() {
      const n = state.s6N;
      $('#s6Val').textContent = n;
      const binCost = 2 * n;
      const lefCost = Math.ceil(2 * Math.log2(n + 1));
      const barMax = 350;
      const binW = barMax;
      const lefW = Math.max(10, (lefCost / binCost) * barMax);
      svgEl.innerHTML =
        `<text x="290" y="24" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--ink)">合并两个各含 ${n.toLocaleString('zh-CN')} 个元素的最小堆</text>` +
        // 数组拼接示意
        `<rect x="34" y="42" width="210" height="36" rx="4" fill="#f7f7f4" stroke="var(--ink)" stroke-width="2"/>` +
        `<text x="139" y="65" text-anchor="middle" font-size="13" font-weight="700">堆 A[1..${n}]</text>` +
        `<text x="266" y="65" text-anchor="middle" font-size="18" font-weight="700" fill="var(--copper)">+</text>` +
        `<rect x="288" y="42" width="210" height="36" rx="4" fill="#f7f7f4" stroke="var(--ink)" stroke-width="2"/>` +
        `<text x="393" y="65" text-anchor="middle" font-size="13" font-weight="700">堆 B[1..${n}]</text>` +
        `<text x="290" y="102" text-anchor="middle" font-size="13" fill="var(--copper)">数组紧排无法 O(1) 挂接指针 ⇒ 必须整体复制并重建！</text>` +
        // 代价对比条
        `<text x="34" y="140" font-size="13.5" font-weight="700" fill="var(--ink)">二叉堆合并（拼接 + Floyd 重建）：Θ(n₁ + n₂)</text>` +
        `<rect x="34" y="150" width="${binW}" height="28" rx="4" fill="var(--ink)"/>` +
        `<text x="${34 + binW + 10}" y="169" font-size="13.5" font-weight="700" fill="var(--ink)">≈ ${binCost.toLocaleString('zh-CN')} 步</text>` +
        `<text x="34" y="210" font-size="13.5" font-weight="700" fill="var(--copper)">目标：左式堆合并（只走两条最右路径）：O(log n)</text>` +
        `<rect x="34" y="220" width="${barMax}" height="28" rx="4" fill="#f3f3ef"/>` +
        `<rect x="34" y="220" width="${lefW.toFixed(1)}" height="28" rx="4" fill="var(--orange)"/>` +
        `<text x="${34 + lefW + 12}" y="239" font-size="13.5" font-weight="700" fill="var(--copper)">≤ ${lefCost} 步（快 ${Math.round(binCost / lefCost)} 倍！）</text>` +
        `<text x="290" y="280" text-anchor="middle" font-size="13" fill="var(--sub)">破局思路：放弃完全二叉树数组，改用指针二叉树并故意把“最右路径”压到极短！</text>`;
      $('#s6Rev').innerHTML = `当单堆规模达到 <b>${n.toLocaleString('zh-CN')}</b> 时，二叉堆合并需约 <strong>${binCost.toLocaleString('zh-CN')}</strong> 步，而左式堆只需 <strong>≤ ${lefCost} 步</strong>！`;
    }
    updateS6();
    $('#s6N').addEventListener('input', e => { state.s6N = Number(e.target.value); updateS6(); });
  }

  /* ========================================================================
     第二段：左式堆（屏 7–13）
     ======================================================================== */
  // 屏 7：定义 NPL 与左式性质（课件 p4 双树对照）
  const s7Trees = buildSlideP4Trees();
  function renderS7() {
    const okDec = decorateLeftist(s7Trees.okTree);
    const badDec = decorateLeftist(s7Trees.badTree);
    const findByKey = (nd, k) => (!nd ? null : nd.key === k ? nd : findByKey(nd.left, k) || findByKey(nd.right, k));
    const picked = findByKey(s7Trees.okTree, state.s7Pick) || s7Trees.okTree;

    $('#storyEyebrow').textContent = '点左图任意结点验算 NPL = min(NPL(L), NPL(R)) + 1；看右图结点 10 为何违规';
    if (!$('#s7OkSvg')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">左式堆定义：零路径长 NPL 与左式性质（课件 p4）</h2>` +
        `<p class="promptText">规定 <code>NPL(null) = −1</code>，结点 <code>NPL(x) = min(NPL(L), NPL(R)) + 1</code>（到最近缺孩子结点的边数）。左式性质要求处处 <b>NPL(L) ≥ NPL(R)</b>！</p></div>` +
        `</div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap">✓ 合法左式堆（点击任意结点查 NPL）</div><svg id="s7OkSvg" viewBox="0 0 460 250" role="img" aria-label="合法左式堆"></svg></div>` +
        `<div class="leanViz"><div class="paneCap">✗ 非法示例：结点 10 违反 NPL(L) ≥ NPL(R)</div><svg id="s7BadSvg" viewBox="0 0 460 250" role="img" aria-label="违反左式性质示例"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal isOk" id="s7Rev"></div>` +
        `</div>`;
    }
    const cOk = $('#s7OkSvg')._btc || ($('#s7OkSvg')._btc = new BinaryTreeCanvas($('#s7OkSvg')));
    const cBad = $('#s7BadSvg')._btc || ($('#s7BadSvg')._btc = new BinaryTreeCanvas($('#s7BadSvg')));
    cOk.draw(okDec.root, {
      pickAll: true, focusIds: [picked.id], activeEdgeToIds: okDec.rightEdgeIds,
      subs: okDec.subs, badges: { [picked.id]: `选中 npl=${picked.npl}` },
      onNodeClick: (_id, nd) => { state.s7Pick = nd.key; renderS7(); }
    });
    cBad.draw(badDec.root, {
      focusIds: [s7Trees.badId], subs: badDec.subs,
      badges: { [s7Trees.badId]: 'L(0) < R(1) 违例!' }
    });
    const ln = getNpl(picked.left), rn = getNpl(picked.right);
    $('#s7Rev').innerHTML =
      `左图选中 <b>${picked.key}</b>：<code>NPL(左) = ${ln}</code> ≥ <code>NPL(右) = ${rn}</code> ✓，故 <strong>NPL(${picked.key}) = NPL(右) + 1 = ${picked.npl}</strong>。` +
      `右图结点 <b>10</b> 的左子 21（npl=0）小于右子 14（npl=1），违反左式性质！`;
  }

  // 屏 8：视觉证明 ② —— 为什么最右路径长 r ≤ ⌊log₂(n+1)⌋？（n ≥ 2^r − 1）
  function renderS8() {
    $('#storyEyebrow').textContent = '拖动最右路径长度 r：左子永远不比右子浅，前 r 层必然全满无缺口！';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s8Svg" viewBox="0 0 560 300" role="img" aria-label="最右路径上界证明"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ②：为何最右路径长 r ≤ ⌊log₂(n+1)⌋？</h2>` +
      `<p class="promptText">若最右路径有 <b>r</b> 个结点（根 <code>NPL = r−1</code>），因为每处 <code>NPL(L) ≥ NPL(R)</code>，树里前 <b>r</b> 层绝不能提前出现空指针——必然是一棵完整的 r 层满二叉树！</p>` +
      `<label class="leanSlider">最右路径结点数 r <input type="range" id="s8R" min="1" max="4" step="1" value="${state.s8R}"><b id="s8Val">${state.s8R}</b></label>` +
      `<div class="formulaReveal isOk" id="s8Rev"></div>` +
      `<div class="invStrip" id="s8Inv"></div>` +
      `</div></div>`;

    const svgEl = $('#s8Svg');
    function updateS8() {
      const r = state.s8R;
      const minNodes = (1 << r) - 1;
      $('#s8Val').textContent = r;
      // 绘出恰好有 r 层的满二叉树（高亮最右路径）
      const W = 560, topY = 44, levelGap = r <= 3 ? 68 : 54;
      const rad = r === 4 ? 14 : 18;
      let edges = '', nodes = '', rowTags = '';
      const coords = [];
      for (let lv = 0; lv < r; lv++) {
        const cnt = 1 << lv;
        const y = topY + lv * levelGap;
        const arr = [];
        for (let j = 0; j < cnt; j++) {
          const x = 68 + ((W - 136) * (j + 0.5)) / cnt;
          const isRight = j === cnt - 1;
          arr.push({ x, y, isRight, npl: r - 1 - lv });
        }
        coords.push(arr);
        rowTags += `<text x="12" y="${y + 4}" font-size="11.5" font-weight="600" fill="var(--sub)">第${lv + 1}层 (${cnt}点)</text>`;
      }
      for (let lv = 0; lv < r - 1; lv++) {
        coords[lv].forEach((p, j) => {
          const cL = coords[lv + 1][2 * j], cR = coords[lv + 1][2 * j + 1];
          edges += `<line x1="${p.x.toFixed(1)}" y1="${p.y}" x2="${cL.x.toFixed(1)}" y2="${cL.y}" stroke="var(--ink)" stroke-width="2"/>`;
          const hot = p.isRight && cR.isRight;
          edges += `<line x1="${p.x.toFixed(1)}" y1="${p.y}" x2="${cR.x.toFixed(1)}" y2="${cR.y}" stroke="${hot ? 'var(--orange)' : 'var(--ink)'}" stroke-width="${hot ? 3.5 : 2}"/>`;
        });
      }
      coords.forEach(arr => {
        arr.forEach(nd => {
          nodes += `<circle cx="${nd.x.toFixed(1)}" cy="${nd.y}" r="${rad}" fill="${nd.isRight ? 'var(--orange)' : '#fff'}" stroke="${nd.isRight ? 'var(--copper)' : 'var(--ink)'}" stroke-width="2.2"/>`;
          nodes += `<text x="${nd.x.toFixed(1)}" y="${nd.y + 4}" text-anchor="middle" font-size="${r === 4 ? 10 : 12}" font-weight="700" fill="${nd.isRight ? '#fff' : 'var(--ink)'}">${nd.npl}</text>`;
        });
      });
      const footY = 252;
      svgEl.innerHTML =
        `<text x="295" y="20" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--ink)">圆内数字 = 最小所需 NPL（橙色为最右路径，长 r = ${r}）</text>` +
        rowTags + edges + nodes +
        `<rect x="36" y="${footY}" width="496" height="38" rx="5" fill="rgba(217,119,87,0.12)" stroke="var(--orange)" stroke-width="1.8"/>` +
        `<text x="284" y="${footY + 24}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--copper)">前 ${r} 层全满 ⇒ n ≥ 1 + 2 + … + 2<tspan dy="-5" font-size="10">r−1</tspan><tspan dy="5"> = 2</tspan><tspan dy="-5" font-size="10">${r}</tspan><tspan dy="5"> − 1 = ${minNodes} ⇒ r ≤ ⌊log₂(n+1)⌋ ✓</tspan></text>`;

      $('#s8Rev').innerHTML = `最右路径长 <b>r = ${r}</b> 时，全堆至少要装下 <strong>2<sup>${r}</sup> − 1 = ${minNodes}</strong> 个结点！因此只沿最右路径合并，至多走 <strong>O(log n)</strong> 步！`;
      $('#s8Inv').innerHTML = `<span>合并总步数 ≤ r₁ + r₂ ≤ <b>⌊log₂(n₁+1)⌋ + ⌊log₂(n₂+1)⌋ = O(log n)</b></span>`;
    }
    updateS8();
    $('#s8R').addEventListener('input', e => { state.s8R = Number(e.target.value); updateS8(); });
  }

  // 屏 9：左式堆递归 Merge 慢动作（课件 p11 经典双堆 根3 + 根6）
  function renderS9() {
    const evs = s9Frames.events;
    const total = evs.length + 1; // 步 0 展示初始双堆
    const st = Math.min(state.s9Step, total - 1);
    $('#storyEyebrow').textContent = '课件 p11 原例：合并始终只在右路径上进行，回溯遇到 NPL(L) < NPL(R) 就对换左右子';

    if (!$('#s9LeftSvg')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">核心操作：左式堆递归 Merge（课件 p11 双堆）</h2>` +
        `<p class="promptText">两步循环：① 小根留顶、递归合并其右子与另一堆；② 回溯若 <code>NPL(L) &lt; NPL(R)</code> 就对换左右孩子。</p></div>` +
        `<div class="leanCtrl" style="width:auto;"><div id="s9Dots"></div><button type="button" class="back" id="s9Back">← 上一步</button><button class="sketchBtn" id="s9Go"></button></div>` +
        `</div>` +
        `<div class="dualCanvas" id="s9Dual">` +
        `<div class="leanViz"><div class="paneCap" id="s9CapL"></div><svg id="s9LeftSvg" viewBox="0 0 460 245" role="img" aria-label="合并左视图"></svg></div>` +
        `<div class="leanViz"><div class="paneCap" id="s9CapR"></div><svg id="s9RightSvg" viewBox="0 0 460 245" role="img" aria-label="合并右视图"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal" id="s9Rev"></div>` +
        `</div>`;
      $('#s9Back').onclick = () => { if (state.s9Step > 0) { state.s9Step--; renderS9(); } };
      $('#s9Go').onclick = () => { state.s9Step = (state.s9Step + 1) % total; renderS9(); };
    }

    const cL = $('#s9LeftSvg')._btc || ($('#s9LeftSvg')._btc = new BinaryTreeCanvas($('#s9LeftSvg')));
    const cR = $('#s9RightSvg')._btc || ($('#s9RightSvg')._btc = new BinaryTreeCanvas($('#s9RightSvg')));
    if (st === 0) {
      const d1 = decorateLeftist(s9Frames.h1), d2 = decorateLeftist(s9Frames.h2);
      $('#s9CapL').textContent = 'H₁（根 3，右路径：3 → 8）';
      $('#s9CapR').textContent = 'H₂（根 6，右路径：6 → 7 → 18）';
      cL.draw(d1.root, { activeEdgeToIds: d1.rightEdgeIds, subs: d1.subs });
      cR.draw(d2.root, { activeEdgeToIds: d2.rightEdgeIds, subs: d2.subs });
      $('#s9Rev').className = 'formulaReveal isMuted';
      $('#s9Rev').innerHTML = '观察两堆的橙色最右路径：<code>3→8</code> 与 <code>6→7→18</code>。左子树 10 和 12 在合并全程几乎不用碰！点「下一步」开始慢放。';
    } else {
      const ev = evs[st - 1];
      const d1 = decorateLeftist(s9Frames.h1), d2 = decorateLeftist(s9Frames.h2);
      if (ev.res) {
        const dr = decorateLeftist(ev.res);
        $('#s9CapL').textContent = '原始参考 H₁（根 3）';
        $('#s9CapR').innerHTML = `回溯合并进度（当前局部根 <b class="hi">${ev.res.key}</b>）`;
        cL.draw(d1.root, { activeEdgeToIds: d1.rightEdgeIds, subs: d1.subs });
        cR.draw(dr.root, { focusIds: ev.focusIds, activeEdgeToIds: dr.rightEdgeIds, subs: dr.subs });
      } else {
        $('#s9CapL').textContent = 'H₁（根 3）— 递归下降沿右路径比较';
        $('#s9CapR').textContent = 'H₂（根 6）— 递归下降沿右路径比较';
        cL.draw(d1.root, { focusIds: ev.focusIds, activeEdgeToIds: d1.rightEdgeIds, subs: d1.subs });
        cR.draw(d2.root, { focusIds: ev.focusIds, activeEdgeToIds: d2.rightEdgeIds, subs: d2.subs });
      }
      $('#s9Rev').className = 'formulaReveal' + (st === total - 1 ? ' isOk' : '');
      $('#s9Rev').innerHTML = escapeHtml(ev.note);
    }
    $('#s9Dots').innerHTML = microDotsHtml(st, total);
    $('#s9Back').disabled = (st === 0);
    $('#s9Go').textContent = st < total - 1 ? '下一步' : '重播合并';
  }

  // 屏 10：反例（课件 p12–p13）—— 如果合并时不对换左右孩子会怎样？
  function renderS10() {
    const isBad = state.s10Mode === 'bad';
    const dBad = decorateLeftist(s10Pair.bad);
    const dGood = decorateLeftist(s10Pair.good);
    const rBad = getRightPath(s10Pair.bad).length;
    const rGood = getRightPath(s10Pair.good).length;

    $('#storyEyebrow').textContent = '课件 p12–p13 经典反例：偷懒不对换，右路径会越合并越长，最终退化成 O(n)';
    if (!$('#s10BadSvg')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">反例验真：合并时不对换左右孩子会怎样？</h2>` +
        `<p class="promptText">同为课件 p11 双堆合并结果：对比“偷懒不对换”与“回溯及时对换”的最右路径长度！</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button class="pillBtn isOrange" data-m10="bad" aria-pressed="true">聚焦违例点（未对换）</button>` +
        `<button class="pillBtn" data-m10="good" aria-pressed="false">聚焦合法结果（已对换）</button>` +
        `</div></div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap">✗ 未对换：最右路径暴涨到 <b class="hi">${rBad}</b>（3→6→7→8→18）</div><svg id="s10BadSvg" viewBox="0 0 460 255" role="img" aria-label="未对换结果"></svg></div>` +
        `<div class="leanViz"><div class="paneCap">✓ 及时对换：最右路径压成 <b>${rGood}</b>（3→10→14）</div><svg id="s10GoodSvg" viewBox="0 0 460 255" role="img" aria-label="已对换合法左式堆"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal" id="s10Rev"></div>` +
        `</div>`;
      mount.querySelectorAll('[data-m10]').forEach(b => {
        b.onclick = () => { state.s10Mode = b.dataset.m10; renderS10(); };
      });
    }
    mount.querySelectorAll('[data-m10]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m10 === state.s10Mode)));
    const cB = $('#s10BadSvg')._btc || ($('#s10BadSvg')._btc = new BinaryTreeCanvas($('#s10BadSvg')));
    const cG = $('#s10GoodSvg')._btc || ($('#s10GoodSvg')._btc = new BinaryTreeCanvas($('#s10GoodSvg')));
    // 标出左图违例结点（NPL(L) < NPL(R)）
    const badIds = [], badKeys = [], badBadges = {};
    (function findBad(nd) {
      if (!nd) return;
      if (getNpl(nd.left) < getNpl(nd.right)) { badIds.push(nd.id); badKeys.push(nd.key); badBadges[nd.id] = '左<右 违例!'; }
      findBad(nd.left); findBad(nd.right);
    })(s10Pair.bad);
    badKeys.sort((a, b) => a - b);
    cB.draw(dBad.root, { focusIds: isBad ? badIds : [], activeEdgeToIds: dBad.rightEdgeIds, subs: dBad.subs, badges: isBad ? badBadges : {} });
    cG.draw(dGood.root, { focusIds: !isBad ? dGood.rightIds : [], activeEdgeToIds: dGood.rightEdgeIds, subs: dGood.subs });
    $('#s10Rev').className = 'formulaReveal' + (isBad ? '' : ' isOk');
    $('#s10Rev').innerHTML = isBad
      ? `未对换时，右路越插越长（长 <b>${rBad}</b>），且结点 <b>${badKeys.join('、')}</b> 出现 <code>NPL(左) &lt; NPL(右)</code>；再合并几次最右路径就会退化到 <strong>Θ(n)</strong>！`
      : `及时对换后，较重的子树（如以 6 为根的整棵子树）被翻到左侧，最右路径骤降至 <strong>${rGood}</strong>，永久守住 <code>n ≥ 2<sup>r</sup> − 1</code>！`;
  }

  // 屏 11：无栈迭代合并（课件 p15–p16 & p24 ReverseAndSwap）
  function renderS11() {
    const st = Math.min(state.s11Step, s11Trace.length - 1);
    const fr = s11Trace[st];
    $('#storyEyebrow').textContent = '课件重点：原地复用 right 字段把经过的右路结点倒串成链表栈，额外空间严格 O(1)！';
    if (!$('#s11Svg')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">无栈迭代 Merge：原地复用 right 指针建逆向栈</h2>` +
        `<p class="promptText">不用递归栈！阶段一借用 <code>right</code> 倒接为链表栈（左子树原地不动）；阶段二沿栈顶逆回 <code>ReverseAndSwap</code>。</p></div>` +
        `<div class="leanCtrl" style="width:auto;"><div id="s11Dots"></div><button type="button" class="back" id="s11Back">← 上一步</button><button class="sketchBtn" id="s11Go"></button></div>` +
        `</div>` +
        `<div class="stackStrip" id="s11Stack"></div>` +
        `<div class="dualCanvas" id="s11DualBox">` +
        `<div class="leanViz"><div class="paneCap" id="s11H1Cap">剩余 H₁</div><svg id="s11H1Svg" viewBox="0 0 460 186" style="max-height:186px;" role="img" aria-label="阶段一剩余 H1"></svg></div>` +
        `<div class="leanViz"><div class="paneCap" id="s11H2Cap">剩余 H₂</div><svg id="s11H2Svg" viewBox="0 0 460 186" style="max-height:186px;" role="img" aria-label="阶段一剩余 H2"></svg></div>` +
        `</div>` +
        `<div class="leanViz" id="s11RetBox" hidden><div class="paneCap" id="s11Cap"></div><svg id="s11Svg" viewBox="0 0 720 186" style="max-height:186px;" role="img" aria-label="无栈合并树视图"></svg></div>` +
        `<div class="formulaReveal" id="s11Rev"></div>` +
        `</div>`;
      $('#s11Back').onclick = () => { if (state.s11Step > 0) { state.s11Step--; renderS11(); } };
      $('#s11Go').onclick = () => { state.s11Step = (state.s11Step + 1) % s11Trace.length; renderS11(); };
    }
    const stackEl = $('#s11Stack');
    const chainStr = (arr) => arr.length ? arr.map(x => x.key).join('→') : 'null';
    const stackHtml = fr.stack.length
      ? fr.stack.map((nd, i) => `<span class="stackNode ${i === 0 ? 'isTop' : ''}">${nd.key}</span>`).join('<span class="stackArrow">→</span>') + '<span class="stackArrow">→ null</span>'
      : '<span style="color:var(--sub);">null（空栈）</span>';
    stackEl.innerHTML =
      `<span><b>阶段：</b>${fr.phase === 'pop' ? '② ReverseAndSwap 弹栈回走' : fr.phase === 'base' ? '交界：取剩余右路作 ret' : '① 沿右路压入逆向链表栈'}</span>` +
      `<span style="color:var(--line)">|</span>` +
      `<span><b>stackTop：</b></span>${stackHtml}` +
      (fr.phase === 'init' || fr.phase === 'push' ? `<span style="color:var(--line)">|</span><span style="color:var(--sub);">待扫 H₁:[${chainStr(fr.h1Chain)}] · H₂:[${chainStr(fr.h2Chain)}]</span>` : '');

    if (fr.retTree) {
      $('#s11DualBox').hidden = true;
      $('#s11RetBox').hidden = false;
      const c = $('#s11Svg')._btc || ($('#s11Svg')._btc = new BinaryTreeCanvas($('#s11Svg')));
      const dec = decorateLeftist(fr.retTree);
      $('#s11Cap').textContent = `自底向上拼装成品堆 ret（根 ${fr.retTree.key}，n = ${countLeftist(fr.retTree)}）`;
      c.draw(dec.root, { focusIds: fr.focusIds, activeEdgeToIds: dec.rightEdgeIds, subs: dec.subs });
    } else {
      $('#s11DualBox').hidden = false;
      $('#s11RetBox').hidden = true;
      const c1 = $('#s11H1Svg')._btc || ($('#s11H1Svg')._btc = new BinaryTreeCanvas($('#s11H1Svg')));
      const c2 = $('#s11H2Svg')._btc || ($('#s11H2Svg')._btc = new BinaryTreeCanvas($('#s11H2Svg')));
      const d1 = decorateLeftist(fr.h1Snap), d2 = decorateLeftist(fr.h2Snap);
      $('#s11H1Cap').textContent = fr.h1Snap ? `剩余 H₁（右路：[${chainStr(fr.h1Chain)}]）` : 'H₁ 已扫完（null）';
      $('#s11H2Cap').textContent = fr.h2Snap ? `剩余 H₂（右路：[${chainStr(fr.h2Chain)}]）` : 'H₂ 已扫完（null）';
      c1.draw(d1.root, { focusIds: fr.focusIds, activeEdgeToIds: d1.rightEdgeIds, subs: d1.subs, emptyText: 'H₁ 已扫完' });
      c2.draw(d2.root, { focusIds: fr.focusIds, activeEdgeToIds: d2.rightEdgeIds, subs: d2.subs, emptyText: 'H₂ 已扫完' });
    }
    $('#s11Dots').innerHTML = microDotsHtml(st, s11Trace.length);
    $('#s11Back').disabled = (st === 0);
    $('#s11Go').textContent = st < s11Trace.length - 1 ? '下一步' : '重播无栈 Merge';
    $('#s11Rev').className = 'formulaReveal' + (st === s11Trace.length - 1 ? ' isOk' : '');
    $('#s11Rev').innerHTML = escapeHtml(fr.note);
  }

  // 屏 12：Insert & DeleteMin 全部化归为 1 次 Merge
  function renderS12() {
    const isDel = state.s12Tab === 'del';
    const st = state.s12Step;
    const base = makeLNode(3,
      makeLNode(10, makeLNode(21), makeLNode(14, makeLNode(23), null)),
      makeLNode(8, makeLNode(17), null)
    );
    const delMerged = mergeLeftistIterative(cloneLeftist(base.left), cloneLeftist(base.right));
    const insMerged = mergeLeftistIterative(cloneLeftist(base), makeLNode(5));

    $('#storyEyebrow').textContent = '写完 Merge，左式堆的 Insert 与 DeleteMin 各只需 1 行代码，全都是 O(log n)';
    if (!$('#s12Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s12Svg" viewBox="0 0 560 280" role="img" aria-label="Insert 与 DeleteMin 化归为 Merge"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">一招通吃：Insert 与 DeleteMin 全靠 Merge</h2>` +
        `<p class="promptText">在左式堆里，插入新键就是合并单结点堆，删堆顶就是把左右两棵子堆合并！</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn isOrange" data-t12="del" aria-pressed="true">DeleteMin = Merge(L, R)</button>` +
        `<button class="pillBtn" data-t12="ins" aria-pressed="false">Insert(5) = Merge(H, {5})</button>` +
        `</div>` +
        `<div id="s12Dots"></div>` +
        `<div class="leanCtrl"><button class="sketchBtn" id="s12Go"></button></div>` +
        `<div class="formulaReveal" id="s12Rev"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-t12]').forEach(b => {
        b.onclick = () => { state.s12Tab = b.dataset.t12; state.s12Step = 0; renderS12(); };
      });
      $('#s12Go').onclick = () => { state.s12Step = (state.s12Step + 1) % 2; renderS12(); };
    }
    mount.querySelectorAll('[data-t12]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t12 === state.s12Tab)));
    const c = $('#s12Svg')._btc || ($('#s12Svg')._btc = new BinaryTreeCanvas($('#s12Svg')));
    const showRoot = st === 0 ? base : (isDel ? delMerged : insMerged);
    const dec = decorateLeftist(showRoot);
    c.draw(dec.root, {
      focusIds: st === 0 ? [base.id] : [showRoot.id],
      activeEdgeToIds: dec.rightEdgeIds,
      subs: dec.subs,
      badges: st === 0 ? { [base.id]: isDel ? '摘除堆顶 3' : '与单点 {5} 合并' } : { [showRoot.id]: isDel ? '新最小根 8 ✓' : '5 已合并入堆 ✓' }
    });
    $('#s12Dots').innerHTML = microDotsHtml(st, 2);
    $('#s12Go').textContent = st === 0 ? (isDel ? '执行 DeleteMin（合并 L 与 R）' : '执行 Insert(5)（合并 H 与 {5}）') : '还原';
    $('#s12Rev').className = 'formulaReveal' + (st === 1 ? ' isOk' : '');
    $('#s12Rev').innerHTML = isDel
      ? (st === 0 ? '摘掉堆顶 <b>3</b>，剩下左子堆（根 10）与右子堆（根 8）。' : '调用 <code>Merge(10, 8)</code>：<b>8</b> 成为新堆顶，整棵树自动维持左式性质，严格 <strong>O(log n)</strong>！')
      : (st === 0 ? '把新元素 <b>5</b> 看作 1 个结点的合法左式堆 <code>{5}</code>。' : '调用 <code>Merge(H, {5})</code>：<b>5</b> 沿右路径切入并自动完成对换，严格 <strong>O(log n)</strong>！');
  }

  // 屏 13：5,000 规模合并实测（二叉堆 Θ(n) vs 左式堆 O(log n)）
  function renderS13() {
    const data = getBenchData();
    const lim = state.s13Limit;
    const pts = data.points.filter(p => p.n <= lim);
    const maxY = Math.max(10, ...pts.map(p => Math.max(p.binOps, p.lefOps)));
    const shownRows = data.rows.filter(r => r.n <= lim);

    $('#storyEyebrow').textContent = '真代码同序列合并实测：切换规模至 5,000，看二叉堆线性飙升与左式堆紧贴底线';
    if (!$('#s13GraphWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">5,000 规模真代码合并实测：二叉堆 vs 左式堆</h2>` +
        `<p class="promptText">把两个各含 n 个随机键的堆合并：对比二叉堆重建步数（黑线）与左式堆右路径合并步数（橙线）。</p></div>` +
        `<div class="trials" id="s13Tiers">` +
        `<button data-t="100" aria-pressed="false">n=100</button>` +
        `<button data-t="1000" aria-pressed="true">n=1,000</button>` +
        `<button data-t="5000" aria-pressed="false">n=5,000</button>` +
        `</div></div>` +
        `<div class="expKey"><span class="keyLine">二叉堆合并（拼接 + Floyd 重建）</span><span class="keyLine orange">左式堆合并（沿最右路径）</span></div>` +
        `<div class="graph" id="s13GraphWrap" style="height:174px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable"><thead><tr><th>单堆规模 n</th><th>合并后总点数</th><th>二叉堆合并步数</th><th>左式堆合并步数</th><th>两堆右路长 r₁ / r₂</th><th>加速比</th></tr></thead><tbody id="s13Tbody"></tbody></table></div>` +
        `</div>`;
      activeChart = new ZoomChart($('#s13GraphWrap'));
      mount.querySelectorAll('[data-t]').forEach(b => {
        b.onclick = () => { state.s13Limit = Number(b.dataset.t); renderS13(); };
      });
    }
    mount.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.t) === lim)));
    activeChart.render({
      mode: 'scale',
      xMin: 0, xMax: lim, yMax: maxY * 1.12,
      xLabel: '单堆规模 n（每组随机合并两堆）',
      series: pts.map(p => ({
        x: p.n, actual: p.binOps, amort: p.lefOps,
        tipHtml: `单堆 n=${p.n} · 二叉堆 <b>${p.binOps}</b> 步 · 左式堆 <b>${p.lefOps}</b> 步`
      }))
    });
    $('#s13Tbody').innerHTML = shownRows.map(r =>
      `<tr><td>${r.n.toLocaleString('zh-CN')}</td><td>${r.totalN.toLocaleString('zh-CN')}</td><td>${r.binOps.toLocaleString('zh-CN')}</td><td class="hi">${r.lefOps}</td><td>${r.r1} / ${r.r2}</td><td><b>${Math.round(r.binOps / Math.max(1, r.lefOps))}×</b></td></tr>`
    ).join('');
  }

  // 屏 14：收口对比——为什么还需要第 09 讲斐波那契堆？
  function renderS14() {
    $('#storyEyebrow').textContent = '这一屏直接打通第 08 讲与第 09 讲：DecreaseKey 是驱动斐波那契堆诞生的核心动机';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">三类堆总对照：为什么还需要第 09 讲斐波那契堆？</h2>` +
      `<p class="promptText">左式堆把 Merge 降到了 O(log n)，但 Dijkstra / Prim 会在大量松弛中反复调用 <b>DecreaseKey</b>！</p></div>` +
      `</div>` +
      `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
      `<div class="cleanTableWrap"><table class="cleanTable">` +
      `<thead><tr><th>操作</th><th>基础二叉堆（数组）</th><th>左式堆（指针）</th><th>下一讲：斐波那契堆（摊销）</th></tr></thead>` +
      `<tbody>` +
      `<tr><td>FindMin（查最小）</td><td>O(1)</td><td>O(1)</td><td>O(1)</td></tr>` +
      `<tr><td>Build（批量建堆）</td><td class="hi">O(n)（Floyd）</td><td>O(n)（队列两两合并）</td><td>O(n)</td></tr>` +
      `<tr><td>Insert（插入）</td><td>O(log n)</td><td>O(log n)</td><td class="hi">O(1) 摊销</td></tr>` +
      `<tr><td>ExtractMin（取最小）</td><td>O(log n)</td><td>O(log n)</td><td>O(log n) 摊销</td></tr>` +
      `<tr><td>Merge（合并两堆）</td><td>Θ(n₁ + n₂)</td><td class="hi">O(log n)</td><td class="hi">O(1) 摊销</td></tr>` +
      `<tr><td><b>DecreaseKey（降键）</b></td><td>O(log n)</td><td>O(log n)</td><td class="hi"><b>O(1) 摊销（级联剪枝！）</b></td></tr>` +
      `</tbody></table></div>` +
      `<div class="formulaReveal isOk">图算法总代价对照：Dijkstra 需 V 次 ExtractMin + E 次 DecreaseKey——二叉堆与左式堆均为 <strong>O((V+E) log V)</strong>，而下一讲斐波那契堆凭借 <strong>O(1) 摊销降键</strong>，将其推进到 <strong>O(E + V log V)</strong>！先在沙盒动手练一遍，再直通第 09 讲！</div>` +
      `</div>`;
  }

  /* ========================================================================
     四、自由沙盒（双模式：基础二叉堆 / 左式堆双堆合并 + 实时审计）
     ======================================================================== */
  const sbBinCanvas = new BinaryTreeCanvas($('#sbBinSvg'));
  const sbH1Canvas = new BinaryTreeCanvas($('#sbH1Svg'));
  const sbH2Canvas = new BinaryTreeCanvas($('#sbH2Svg'));

  function renderSandbox(msg, isErr = false) {
    const isBin = sb.mode === 'binary';
    $('#sbBinaryPane').hidden = !isBin;
    $('#sbLeftistPane').hidden = isBin;
    document.querySelectorAll('[data-sbmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sbmode === sb.mode)));
    document.querySelectorAll('[data-ltarget]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.ltarget) === sb.lefTarget)));

    if (isBin) {
      const n = sb.binHeap.size();
      if (sb.binPickIdx > n) sb.binPickIdx = n > 0 ? 1 : 0;
      const pick = sb.binPickIdx >= 1 && sb.binPickIdx <= n ? sb.binHeap.data[sb.binPickIdx] : null;
      $('#sbRightMeta').innerHTML = `<span style="font-size:13.5px;color:var(--sub);">当前 n = <b>${n}</b> · 堆顶 min = <b style="color:var(--copper);">${n ? sb.binHeap.data[1].key : '—'}</b></span>`;
      $('#sbBinCap').textContent = pick
        ? `选中 A[${sb.binPickIdx}] = ${pick.key}（点击其他结点或下方槽位可切换降键目标）`
        : '空二叉堆 · 请输入整数插入或点击「Floyd 重建乱序例」';
      sbBinCanvas.draw(sb.binHeap.toTreeRoot(n <= 18), {
        pickAll: true,
        focusIds: sb.binFocusIds.length ? sb.binFocusIds : (pick ? [pick.id] : []),
        emptyText: '空二叉堆',
        onNodeClick: (_id, nd) => {
          sb.binPickIdx = nd.heapIdx;
          sb.binFocusIds = [nd.id];
          $('#sbBinDecVal').value = String(Math.max(-999, nd.key - 5));
          renderSandbox(`已选中 A[${nd.heapIdx}] = ${nd.key}，可在右侧输入更小值执行降键。`);
        }
      });
      renderHeapArray($('#sbBinArr'), sb.binHeap, {
        focusIdx: sb.binPickIdx,
        onPick: idx => {
          sb.binPickIdx = idx;
          sb.binFocusIds = [sb.binHeap.data[idx].id];
          $('#sbBinDecVal').value = String(Math.max(-999, sb.binHeap.data[idx].key - 5));
          renderSandbox(`已选中 A[${idx}] = ${sb.binHeap.data[idx].key}。`);
        }
      });
      renderAudit($('#auditBook'), auditBinaryHeap(sb.binHeap));
    } else {
      const n1 = countLeftist(sb.h1), n2 = countLeftist(sb.h2);
      const r1 = getRightPath(sb.h1).length, r2 = getRightPath(sb.h2).length;
      $('#sbRightMeta').innerHTML = `<span style="font-size:13.5px;color:var(--sub);">H₁: n=<b>${n1}</b>(r=${r1}) · H₂: n=<b>${n2}</b>(r=${r2})</span>`;
      const strip = $('#sbIterStrip');
      if (sb.iterTrace && sb.iterIdx < sb.iterTrace.length) {
        const fr = sb.iterTrace[sb.iterIdx];
        strip.hidden = false;
        const stHtml = fr.stack.length
          ? fr.stack.map((x, idx) => `<span class="stackNode ${idx === 0 ? 'isTop' : ''}">${x.key}</span>`).join('<span class="stackArrow">→</span>')
          : '<span style="color:var(--sub);">null</span>';
        strip.innerHTML = `<span><b>无栈慢放（${sb.iterIdx + 1}/${sb.iterTrace.length}）：</b></span><span>stackTop:</span>${stHtml}<span style="color:var(--sub);margin-left:auto;">${escapeHtml(fr.note)}</span>`;
        if (fr.retTree) {
          const dec = decorateLeftist(fr.retTree);
          $('#sbH1Cap').textContent = `正在回溯拼装的合并结果 ret（根 ${fr.retTree.key}）`;
          $('#sbH2Cap').textContent = '阶段二 ReverseAndSwap 弹栈中';
          sbH1Canvas.draw(dec.root, { focusIds: fr.focusIds, activeEdgeToIds: dec.rightEdgeIds, subs: dec.subs });
          sbH2Canvas.draw(null, { emptyText: '弹栈合并中…' });
        } else {
          const d1 = decorateLeftist(fr.h1Snap), d2 = decorateLeftist(fr.h2Snap);
          $('#sbH1Cap').textContent = 'H₁ 待扫剩余右路';
          $('#sbH2Cap').textContent = 'H₂ 待扫剩余右路';
          sbH1Canvas.draw(d1.root, { focusIds: fr.focusIds, activeEdgeToIds: d1.rightEdgeIds, subs: d1.subs, emptyText: 'H₁ 已扫完' });
          sbH2Canvas.draw(d2.root, { focusIds: fr.focusIds, activeEdgeToIds: d2.rightEdgeIds, subs: d2.subs, emptyText: 'H₂ 已扫完' });
        }
      } else {
        strip.hidden = true;
        const d1 = decorateLeftist(sb.h1), d2 = decorateLeftist(sb.h2);
        $('#sbH1Cap').textContent = `左式堆 H₁（n = ${n1}，最右路长 r = ${r1}）`;
        $('#sbH2Cap').textContent = `左式堆 H₂（n = ${n2}，最右路长 r = ${r2}）`;
        sbH1Canvas.draw(d1.root, { activeEdgeToIds: d1.rightEdgeIds, subs: n1 <= 18 ? d1.subs : {}, emptyText: 'H₁ 为空' });
        sbH2Canvas.draw(d2.root, { activeEdgeToIds: d2.rightEdgeIds, subs: n2 <= 18 ? d2.subs : {}, emptyText: 'H₂ 为空' });
      }
      const checks = [...auditLeftistHeap(sb.h1, 'H₁'), ...auditLeftistHeap(sb.h2, 'H₂')];
      renderAudit($('#auditBook'), checks);
    }

    if (msg !== undefined) {
      const mEl = $('#sbMsg');
      mEl.textContent = msg;
      mEl.classList.toggle('err', isErr);
    }
  }

  function setMode(m) {
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') { mount.innerHTML = ''; renderScreen(); }
    else { renderSandbox(); shell.updateProgress('sandbox', state.screen); }
  }

  const shell = global.SiteShell.mountChapter({
    id: '08', shortTitle: '二叉堆与左式堆', screens: SCREENS, onModeChange: setMode,
    onGoto: i => { state.screen = Math.max(0, Math.min(SCREENS.length - 1, i)); setMode('story'); },
    onRestart: () => { resetStoryState(); setMode('story'); },
    onStepDelta: d => {
      if (state.mode !== 'story') return;
      const nxt = state.screen + d;
      if (nxt >= 0 && nxt < SCREENS.length) { state.screen = nxt; mount.innerHTML = ''; renderScreen(); }
    }
  });

  $('#btnPrev').onclick = () => { if (state.screen > 0) { state.screen--; mount.innerHTML = ''; renderScreen(); } };
  $('#btnNext').onclick = () => {
    if (state.screen < SCREENS.length - 1) { state.screen++; mount.innerHTML = ''; renderScreen(); }
    else setMode('sandbox');
  };

  // 沙盒事件绑定
  document.querySelectorAll('[data-sbmode]').forEach(b => {
    b.onclick = () => { sb.mode = b.dataset.sbmode; sb.iterTrace = null; renderSandbox(); };
  });
  document.querySelectorAll('[data-ltarget]').forEach(b => {
    b.onclick = () => { sb.lefTarget = Number(b.dataset.ltarget); renderSandbox(`当前插入/删最小目标已切换为 H${sb.lefTarget}。`); };
  });

  $('#sbBinIns').onclick = () => {
    const p = parseStrictInt($('#sbBinKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    if (sb.binHeap.size() >= 31) return renderSandbox('为保持清晰排布，演示堆上限为 31 个元素，请先取出或清空。', true);
    const r = sb.binHeap.insert(p.val);
    sb.binFocusIds = r.node ? [r.node.id] : [];
    sb.binPickIdx = sb.binHeap.data.findIndex((it, i) => i > 0 && it.id === r.node.id);
    renderSandbox(`已插入 ${p.val}，上浮交换 ${r.swaps} 次，3 项堆不变式全部成立。`);
  };
  $('#sbBinExt').onclick = () => {
    const r = sb.binHeap.extractMin();
    if (!r.min) return renderSandbox('堆已为空，无法取出最小元。', true);
    sb.binFocusIds = sb.binHeap.size() ? [sb.binHeap.data[1].id] : [];
    sb.binPickIdx = sb.binHeap.size() ? 1 : 0;
    renderSandbox(`已取出堆顶最小元 ${r.min.key}，下滤交换 ${r.swaps} 次。`);
  };
  $('#sbBinDec').onclick = () => {
    const p = parseStrictInt($('#sbBinDecVal').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const r = sb.binHeap.decreaseKey(sb.binPickIdx, p.val);
    if (!r.ok) return renderSandbox(r.msg, true);
    sb.binPickIdx = r.finalIdx;
    sb.binFocusIds = [r.nodeId];
    renderSandbox(`已将 ${r.oldKey} 降键为 ${r.newKey}，上浮 ${r.swaps} 次落于 A[${r.finalIdx}]。`);
  };
  $('#sbBinFloyd').onclick = () => {
    const res = sb.binHeap.buildFloyd([19, 15, 11, 24, 8, 5, 12, 17, 3, 21]);
    sb.binPickIdx = 1; sb.binFocusIds = [sb.binHeap.data[1].id];
    renderSandbox(`已用 Floyd 算法对 10 元乱序数组 O(n) 建堆，仅交换 ${res.totalSwaps} 次。`);
  };
  $('#sbBinRand').onclick = () => {
    let added = 0;
    while (added < 5 && sb.binHeap.size() < 31) {
      sb.binHeap.insert(1 + Math.floor(Math.random() * 99));
      added++;
    }
    sb.binFocusIds = [];
    renderSandbox(added ? `已随机插入 ${added} 个元素。` : '已达 31 元素上限。', !added);
  };
  $('#sbBinClear').onclick = () => { sb.binHeap.clear(); sb.binPickIdx = 0; sb.binFocusIds = []; renderSandbox('已清空二叉堆。'); };

  $('#sbLefIns').onclick = () => {
    sb.iterTrace = null;
    const p = parseStrictInt($('#sbLefKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const curCnt = sb.lefTarget === 1 ? countLeftist(sb.h1) : countLeftist(sb.h2);
    if (curCnt >= 24) return renderSandbox(`H${sb.lefTarget} 已达 24 点演示上限。`, true);
    if (sb.lefTarget === 1) sb.h1 = leftistInsert(sb.h1, p.val);
    else sb.h2 = leftistInsert(sb.h2, p.val);
    renderSandbox(`已向 H${sb.lefTarget} 插入 ${p.val}（Merge 单结点堆）。`);
  };
  $('#sbLefDel').onclick = () => {
    sb.iterTrace = null;
    const res = sb.lefTarget === 1 ? leftistDeleteMin(sb.h1) : leftistDeleteMin(sb.h2);
    if (!res.min) return renderSandbox(`H${sb.lefTarget} 已为空。`, true);
    if (sb.lefTarget === 1) sb.h1 = res.root; else sb.h2 = res.root;
    renderSandbox(`已从 H${sb.lefTarget} 删除最小元 ${res.min.key}，左右子堆已合并。`);
  };
  $('#sbLefMerge').onclick = () => {
    sb.iterTrace = null;
    if (!sb.h1 && !sb.h2) return renderSandbox('H₁ 与 H₂ 均为空。', true);
    const counter = { steps: 0 };
    sb.h1 = mergeLeftistIterative(sb.h1, sb.h2, { counter });
    sb.h2 = null;
    renderSandbox(`已合并 H₁ 与 H₂ 为新 H₁（仅沿右路径执行 ${counter.steps} 步，全部 4 项左式性质满足）！`);
  };
  $('#sbLefStepMerge').onclick = () => {
    if (!sb.iterTrace) {
      if (!sb.h1 || !sb.h2) return renderSandbox('请先确保 H₁ 与 H₂ 均非空，再执行单步无栈 Merge（可点「课件 p11 双堆」）。', true);
      const trace = [];
      mergeLeftistIterative(cloneLeftist(sb.h1), cloneLeftist(sb.h2), { trace });
      sb.iterTrace = trace;
      sb.iterIdx = 0;
      renderSandbox('已启动无栈迭代 Merge 慢放：继续点「单步无栈 Merge」逐步推进。');
      return;
    }
    if (sb.iterIdx < sb.iterTrace.length - 1) {
      sb.iterIdx++;
      const fr = sb.iterTrace[sb.iterIdx];
      renderSandbox(`无栈慢放（${sb.iterIdx + 1}/${sb.iterTrace.length}）：${fr.note}`);
    } else {
      sb.h1 = mergeLeftistIterative(sb.h1, sb.h2);
      sb.h2 = null;
      sb.iterTrace = null;
      renderSandbox('无栈迭代 Merge 慢放完成，结果已落入 H₁！');
    }
  };
  $('#sbLefSlide').onclick = () => {
    sb.iterTrace = null;
    const pair = buildSlideLeftistPair();
    sb.h1 = pair.h1; sb.h2 = pair.h2;
    renderSandbox('已载入课件 p11 经典双堆（H₁ 根 3，H₂ 根 6）。');
  };
  $('#sbLefRand').onclick = () => {
    sb.iterTrace = null;
    sb.h1 = null; sb.h2 = null;
    for (let i = 0; i < 6; i++) sb.h1 = leftistInsert(sb.h1, 1 + Math.floor(Math.random() * 80));
    for (let i = 0; i < 5; i++) sb.h2 = leftistInsert(sb.h2, 1 + Math.floor(Math.random() * 80));
    renderSandbox('已随机生成两棵合法左式堆 H₁(6点) 与 H₂(5点)。');
  };
  $('#sbLefClear').onclick = () => { sb.iterTrace = null; sb.h1 = null; sb.h2 = null; renderSandbox('已清空 H₁ 与 H₂。'); };

  renderScreen();
})(window);
