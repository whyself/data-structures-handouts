/* ==========================================================================
   FibData — 19 屏完整目录元数据、教学演示数据 & 100,000 步真实堆增量实验引擎
   ========================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. 19 屏完整目录（严格对应定稿大纲）
     ------------------------------------------------------------------------ */
  const SCREENS = [
    // 第一段：引入与引导（1 – 11）
    { id: 1,  chapter: 0, chName: '一、引入与引导', short: '二叉堆降键为什么慢？' },
    { id: 2,  chapter: 0, chName: '一、引入与引导', short: 'Dijkstra 放大降键痛点' },
    { id: 3,  chapter: 0, chName: '一、引入与引导', short: '松绑成森林：为什么多棵树？' },
    { id: 4,  chapter: 0, chName: '一、引入与引导', short: '度数桶合并 CONSOLIDATE' },
    { id: 5,  chapter: 0, chName: '一、引入与引导', short: '降键直接“剪一刀”' },
    { id: 6,  chapter: 0, chName: '一、引入与引导', short: '放任乱剪：把树剪秃' },
    { id: 7,  chapter: 0, chName: '一、引入与引导', short: '打补丁：Mark 与级联剪切' },
    { id: 8,  chapter: 0, chName: '一、引入与引导', short: '度数保底与两大时间悬念' },
    { id: 9,  chapter: 0, chName: '一、引入与引导', short: '树上定清：实际、水位与均摊' },
    { id: 10, chapter: 0, chName: '一、引入与引导', short: '级联剪切 × 水位纹丝不动' },
    { id: 11, chapter: 0, chName: '一、引入与引导', short: '大合并势能释放 → 衔接实验' },

    // 第二段：一镜到底逐步增量实验（12 – 15）
    { id: 12, chapter: 1, chName: '二、逐步增量实验', short: '有树单步：0 → 10 次落点' },
    { id: 13, chapter: 1, chName: '二、逐步增量实验', short: '有树加速：10 → 100 次压缩' },
    { id: 14, chapter: 1, chName: '二、逐步增量实验', short: '拉远镜头：冲到 10 万与汇总表' },
    { id: 15, chapter: 1, chName: '二、逐步增量实验', short: '同图变形：按规模 n 渐进图' },

    // 第三段：可视化简洁证明与闭环（16 – 19）
    { id: 16, chapter: 2, chName: '三、简洁证明与闭环', short: '望远镜求和：根的出现与消除' },
    { id: 17, chapter: 2, chName: '三、简洁证明与闭环', short: '单步均摊：上下代数项成对划消' },
    { id: 18, chapter: 2, chName: '三、简洁证明与闭环', short: '最大度数：一维 DP 填表证明' },
    { id: 19, chapter: 2, chName: '三、简洁证明与闭环', short: '回到 Dijkstra → 进入自由沙盒' }
  ];

  /* ------------------------------------------------------------------------
     2. 屏 1 二叉堆数据 & 屏 2 Dijkstra 5 点极简图数据
     ------------------------------------------------------------------------ */
  const BINARY_HEAP_INIT = [3, 8, 6, 13, 10, 9, 12, 19];

  const DIJKSTRA_GRAPH = {
    nodes: [
      { id: 'S', x: 75,  y: 175, initDist: 0 },
      { id: 'A', x: 255, y: 95,  initDist: Infinity },
      { id: 'B', x: 255, y: 175, initDist: Infinity },
      { id: 'C', x: 255, y: 255, initDist: Infinity },
      { id: 'T', x: 465, y: 175, initDist: Infinity }
    ],
    edges: [
      { from: 'S', to: 'A', w: 1  },
      { from: 'S', to: 'B', w: 3  },
      { from: 'S', to: 'C', w: 6  },
      { from: 'S', to: 'T', w: 20, curve: -290 },
      { from: 'A', to: 'T', w: 13 },
      { from: 'B', to: 'T', w: 7  },
      { from: 'C', to: 'T', w: 1  }
    ],
    // 慢动作微步原子剧本（共 16 帧：0 为初始态，1..15 每次只做一个清晰原子动作：弹堆顶 / 改1个键 / 上浮1步 / 下沉1步）
    frames: [
      {
        kind: 'init',
        popped: [],
        dist: { S: 0, A: Infinity, B: Infinity, C: Infinity, T: Infinity },
        heap: [{ id: 'S', d: 0 }, { id: 'T', d: Infinity }, { id: 'C', d: Infinity }, { id: 'A', d: Infinity }, { id: 'B', d: Infinity }],
        extCnt: 0, decCnt: 0, tHist: ['∞'],
        headline: '初始：5 个顶点全部进入最小二叉堆',
        note: '上方是有向图，下方是 Dijkstra 背后的<b>最小二叉堆</b>。点击「慢速自动演示」或「下一步」，逐个动作看清堆顶取出、改键与上浮交换！'
      },
      {
        kind: 'extract',
        popNow: 'S',
        popped: ['S'],
        dist: { S: 0, A: Infinity, B: Infinity, C: Infinity, T: Infinity },
        heap: [{ id: 'B', d: Infinity }, { id: 'T', d: Infinity }, { id: 'C', d: Infinity }, { id: 'A', d: Infinity }],
        focusHeap: ['B'],
        extCnt: 1, decCnt: 0, tHist: ['∞'],
        headline: 'Extract-Min #1：弹出堆顶 S(0)，尾结点 B 移到堆顶',
        note: '第 1 次 <b>Extract-Min</b>：从堆顶取出最小顶点 S(0)，尾结点 B(∞) 补到堆顶。接下来逐条松弛 S 的出边。'
      },
      {
        kind: 'decrease',
        edge: { from: 'S', to: 'A' },
        popped: ['S'],
        dist: { S: 0, A: 1, B: Infinity, C: Infinity, T: Infinity },
        heap: [{ id: 'B', d: Infinity }, { id: 'T', d: Infinity }, { id: 'C', d: Infinity }, { id: 'A', d: 1 }],
        focusHeap: ['A'],
        heapBadge: { A: '改值 ∞→1' },
        extCnt: 1, decCnt: 1, tHist: ['∞'],
        headline: 'Decrease-Key #1：松弛 S→A，堆底 A 改小为 1',
        note: '沿边 S→A 松弛成功！在下方最小堆底找到 A，把距离从 ∞ 改为 <b>1</b>——它比父结点 T(∞) 小，准备上浮！'
      },
      {
        kind: 'siftup',
        edge: { from: 'S', to: 'A' },
        popped: ['S'],
        dist: { S: 0, A: 1, B: Infinity, C: Infinity, T: Infinity },
        heap: [{ id: 'B', d: Infinity }, { id: 'A', d: 1 }, { id: 'C', d: Infinity }, { id: 'T', d: Infinity }],
        focusHeap: ['A'],
        activeEdgeTo: 'A',
        heapBadge: { A: '上浮 1 步' },
        extCnt: 1, decCnt: 1, tHist: ['∞'],
        headline: '堆内上浮：A(1) 与父结点 T(∞) 交换',
        note: '就像第 1 屏那样：A(1) < T(∞)，与父结点 T 交换上浮一层！但它仍小于堆顶 B(∞)，还得继续爬。'
      },
      {
        kind: 'siftup',
        edge: { from: 'S', to: 'A' },
        popped: ['S'],
        dist: { S: 0, A: 1, B: Infinity, C: Infinity, T: Infinity },
        heap: [{ id: 'A', d: 1 }, { id: 'B', d: Infinity }, { id: 'C', d: Infinity }, { id: 'T', d: Infinity }],
        focusHeap: ['A'],
        heapBadge: { A: '爬到堆顶！' },
        extCnt: 1, decCnt: 1, tHist: ['∞'],
        headline: '堆内上浮：A(1) 再与 B(∞) 交换，冲上堆顶',
        note: 'A(1) 一路交换两次才爬到堆顶（O(log V)）——这就是普通二叉堆每次 Decrease-Key 必须付出的上浮代价。'
      },
      {
        kind: 'decrease',
        edge: { from: 'S', to: 'B' },
        popped: ['S'],
        dist: { S: 0, A: 1, B: 3, C: Infinity, T: Infinity },
        heap: [{ id: 'A', d: 1 }, { id: 'B', d: 3 }, { id: 'C', d: Infinity }, { id: 'T', d: Infinity }],
        focusHeap: ['B'],
        activeEdgeTo: 'B',
        heapBadge: { B: '改值 ∞→3' },
        extCnt: 1, decCnt: 2, tHist: ['∞'],
        headline: 'Decrease-Key #2：松弛 S→B，堆中 B 改为 3',
        note: '松弛边 S→B，堆中 B 改为 <b>3</b>；与父结点 A(1) 比较满足 1 ≤ 3，停在原位。'
      },
      {
        kind: 'decrease',
        edge: { from: 'S', to: 'C' },
        popped: ['S'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: Infinity },
        heap: [{ id: 'A', d: 1 }, { id: 'B', d: 3 }, { id: 'C', d: 6 }, { id: 'T', d: Infinity }],
        focusHeap: ['C'],
        activeEdgeTo: 'C',
        heapBadge: { C: '改值 ∞→6' },
        extCnt: 1, decCnt: 3, tHist: ['∞'],
        headline: 'Decrease-Key #3：松弛 S→C，堆中 C 改为 6',
        note: '松弛边 S→C，堆中 C 改为 <b>6</b>；与父结点 A(1) 比较满足 1 ≤ 6，停在原位。'
      },
      {
        kind: 'decrease',
        edge: { from: 'S', to: 'T' },
        popped: ['S'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 20 },
        heap: [{ id: 'A', d: 1 }, { id: 'B', d: 3 }, { id: 'C', d: 6 }, { id: 'T', d: 20 }],
        focusHeap: ['T'],
        activeEdgeTo: 'T',
        heapBadge: { T: '改值 ∞→20' },
        extCnt: 1, decCnt: 4, tHist: ['∞', '20'],
        headline: 'Decrease-Key #4：松弛 S→T，终点 T 第 1 次降键',
        note: '松弛边 S→T，堆底终点 <b>T</b> 第 1 次被降键（∞ → 20）。S 的 4 条出边处理完毕！'
      },
      {
        kind: 'extract',
        popNow: 'A',
        popped: ['S', 'A'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 20 },
        heap: [{ id: 'T', d: 20 }, { id: 'B', d: 3 }, { id: 'C', d: 6 }],
        focusHeap: ['T'],
        heapBadge: { T: '尾结点补顶' },
        extCnt: 2, decCnt: 4, tHist: ['∞', '20'],
        headline: 'Extract-Min #2：弹出堆顶 A(1)，尾结点 T(20) 补位',
        note: '第 2 次 <b>Extract-Min</b> 弹出 A(1)。尾结点 T(20) 补到堆顶后大于孩子 B(3)，需要下沉恢复堆序。'
      },
      {
        kind: 'siftdown',
        popped: ['S', 'A'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 20 },
        heap: [{ id: 'B', d: 3 }, { id: 'T', d: 20 }, { id: 'C', d: 6 }],
        focusHeap: ['T'],
        activeEdgeTo: 'T',
        heapBadge: { T: '下沉交换' },
        extCnt: 2, decCnt: 4, tHist: ['∞', '20'],
        headline: '堆内下沉：T(20) 与较小孩子 B(3) 交换',
        note: 'T(20) 下沉，B(3) 升为新堆顶。现在沿着刚出堆的 A 松弛出边 A→T。'
      },
      {
        kind: 'decrease',
        edge: { from: 'A', to: 'T' },
        popped: ['S', 'A'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 14 },
        heap: [{ id: 'B', d: 3 }, { id: 'T', d: 14 }, { id: 'C', d: 6 }],
        focusHeap: ['T'],
        activeEdgeTo: 'T',
        heapBadge: { T: '改值 20→14' },
        extCnt: 2, decCnt: 5, tHist: ['∞', '20', '14'],
        headline: 'Decrease-Key #5：松弛 A→T，终点 T 第 2 次降键',
        note: '发现经 A 到 T 更近（1+13 = 14 < 20），堆中终点 <b>T</b> 第 2 次被降键：20 → 14！'
      },
      {
        kind: 'extract',
        popNow: 'B',
        popped: ['S', 'A', 'B'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 14 },
        heap: [{ id: 'C', d: 6 }, { id: 'T', d: 14 }],
        focusHeap: ['C'],
        extCnt: 3, decCnt: 5, tHist: ['∞', '20', '14'],
        headline: 'Extract-Min #3：弹出堆顶 B(3)，C(6) 补到堆顶',
        note: '第 3 次 <b>Extract-Min</b> 弹出 B(3)，C(6) 补顶且 6 ≤ 14 已满足堆序。接着松弛边 B→T。'
      },
      {
        kind: 'decrease',
        edge: { from: 'B', to: 'T' },
        popped: ['S', 'A', 'B'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 10 },
        heap: [{ id: 'C', d: 6 }, { id: 'T', d: 10 }],
        focusHeap: ['T'],
        activeEdgeTo: 'T',
        heapBadge: { T: '改值 14→10' },
        extCnt: 3, decCnt: 6, tHist: ['∞', '20', '14', '10'],
        headline: 'Decrease-Key #6：松弛 B→T，终点 T 第 3 次降键',
        note: '经 B 到 T 更近（3+7 = 10 < 14），堆中终点 <b>T</b> 第 3 次被降键：14 → 10！'
      },
      {
        kind: 'extract',
        popNow: 'C',
        popped: ['S', 'A', 'B', 'C'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 10 },
        heap: [{ id: 'T', d: 10 }],
        focusHeap: ['T'],
        extCnt: 4, decCnt: 6, tHist: ['∞', '20', '14', '10'],
        headline: 'Extract-Min #4：弹出堆顶 C(6)，只剩终点 T',
        note: '第 4 次 <b>Extract-Min</b> 弹出 C(6)，现在最小堆里只剩终点 T(10)。接着松弛边 C→T。'
      },
      {
        kind: 'decrease',
        edge: { from: 'C', to: 'T' },
        popped: ['S', 'A', 'B', 'C'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 7 },
        heap: [{ id: 'T', d: 7 }],
        focusHeap: ['T'],
        heapBadge: { T: '改值 10→7' },
        extCnt: 4, decCnt: 7, tHist: ['∞', '20', '14', '10', '7'],
        headline: 'Decrease-Key #7：松弛 C→T，终点 T 第 4 次降键！',
        note: '经 C 到 T 只需 6+1 = 7，终点 <b>T</b> 竟然在堆里被第 4 次降键（10 → 7）！'
      },
      {
        kind: 'done',
        popNow: 'T',
        popped: ['S', 'A', 'B', 'C', 'T'],
        dist: { S: 0, A: 1, B: 3, C: 6, T: 7 },
        heap: [],
        focusHeap: [],
        extCnt: 5, decCnt: 7, tHist: ['∞', '20', '14', '10', '7'],
        headline: 'Extract-Min #5：弹出 T(7)，堆清空！',
        note: '<b>全程对比一目了然：</b>T 只出堆 1 次，却被降键 4 次！一般图里 Extract-Min 至多 <b>V</b> 次，Decrease-Key 至多 <b>E</b> 次——普通二叉堆两者都要 O(log V)，稠密图被 <b>E·log V</b> 拖死！'
      }
    ]
  };

  /* ------------------------------------------------------------------------
     3. 100,000 步确定性增量实验引擎（直接驱动真实 FibCore.FibonacciHeap！）
     - 从空堆 Φ₀ = 0 起步，0 → 10 → 100 → 1,000 → 10,000 → 100,000 不断开
     - 前 10 步精心编排：插入、大合并、降键标橙点、级联剪切全都能在真树上亲眼看到
     - 10 → 100 步控制活跃结点约 24–34 个，适合真树实时展示
     - 101 → 100,000 步平稳拉开堆规模 n（最高 ~22,000），供渐进复杂度对数图使用
     ------------------------------------------------------------------------ */
  function createExperimentEngine() {
    const heap = global.FibCore.FibonacciHeap.makeHeap();
    const active = []; // 维护活跃结点 O(1) 随机抽样数组
    const activeIdx = new Map();
    let seed = 20261227;
    let serial = 1;
    let cumActual = 0;
    let cumAmort = 0;
    let maxActual = 0;
    let maxDegreeSeen = 0;
    const logs = [];
    const treeSnapshots = new Map(); // 仅缓存前 100 步的森林快照以便随时回放或快速渲染

    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function addActive(node) {
      activeIdx.set(node.id, active.length);
      active.push(node);
    }

    function removeActive(node) {
      if (!node || !activeIdx.has(node.id)) return;
      const idx = activeIdx.get(node.id);
      const last = active.pop();
      activeIdx.delete(node.id);
      if (last && last !== node) {
        active[idx] = last;
        activeIdx.set(last.id, idx);
      }
    }

    // 精心编排的前 10 步（保证第 6 步大合并、第 8 步标橙点、第 10 步再次合并，树形超级清晰）
    // 插入 1, 8, 15, 22, 29, 36 → 步 6 取出 1 → 合并出度 2 树 + 度 0 树，随后对深层孩子降键
    function runScriptedStep(stepNo) {
      if (stepNo === 1) return doInsert(32);
      if (stepNo === 2) return doInsert(18);
      if (stepNo === 3) return doInsert(26);
      if (stepNo === 4) return doInsert(9);
      if (stepNo === 5) return doInsert(41);
      if (stepNo === 6) return doExtract(); // 移除 9，剩下 4 个根精准合并出 1 棵度 2 的 4 结点树！
      if (stepNo === 7) return doInsert(14);
      if (stepNo === 8) {
        // 找一个有父结点的深层孩子降键触发剪枝并给父结点打橙点
        const deep = active.find(nd => nd.parent && nd.parent.parent) || active.find(nd => nd.parent);
        if (deep) return doDecreaseNode(deep, Math.max(2, deep.parent.key - 5));
        return doInsert(11);
      }
      if (stepNo === 9) return doInsert(4);
      if (stepNo === 10) return doExtract(); // 移除 4 并再次同度合并！
      return null;
    }

    function doInsert(forcedKey = null) {
      const key = forcedKey !== null
        ? forcedKey
        : (logs.length < 100
          ? 5 + Math.floor(rand() * 90)
          : Math.floor(rand() * 1e6) + (serial++ % 100) / 100);
      const res = heap.insert(key);
      addActive(res.node);
      return {
        op: 'ins',
        opName: '插入',
        actual: res.actual,
        beforePhi: res.beforePhi,
        afterPhi: res.afterPhi,
        amort: res.amortized,
        detail: `插入 ${Math.round(key)}`
      };
    }

    function doDecreaseNode(target, newKey) {
      const res = heap.decreaseKey(target, newKey);
      return {
        op: 'dec',
        opName: '降键',
        actual: res.actual,
        beforePhi: res.beforePhi,
        afterPhi: res.afterPhi,
        amort: res.amortized,
        cuts: res.cuts,
        detail: res.cuts > 1
          ? `降键触发级联剪切 ${res.cuts} 刀`
          : res.cuts === 1
            ? `降键剪下 1 棵子树`
            : `降键未破堆序（0 刀）`
      };
    }

    function doRandomDecrease() {
      if (!active.length) return doInsert();
      // 72% 倾向挑选有父结点的结点以制造有意义的剪枝与级联剪切
      let x = active[Math.floor(rand() * active.length)];
      if (!x.parent && active.length > 2) {
        for (let tries = 0; tries < 4; tries++) {
          const cand = active[Math.floor(rand() * active.length)];
          if (cand.parent) { x = cand; break; }
        }
      }
      const u = rand();
      let newKey;
      if (x.parent && u < 0.78) {
        newKey = logs.length < 100
          ? Math.max(1, Math.floor(x.parent.key - 1 - rand() * 4))
          : x.parent.key - 1 - rand() * 5;
      } else {
        newKey = logs.length < 100
          ? Math.max(1, Math.floor(x.key - 1 - rand() * 6))
          : x.key - 1 - rand() * 2000;
      }
      if (newKey > x.key) newKey = x.key;
      return doDecreaseNode(x, newKey);
    }

    function doExtract() {
      if (heap.n === 0) return doInsert();
      const res = heap.extractMin();
      if (res.removed) removeActive(res.removed);
      return {
        op: 'pop',
        opName: '取最小',
        actual: res.actual,
        beforePhi: res.beforePhi,
        afterPhi: res.afterPhi,
        amort: res.amortized,
        links: res.links,
        detail: `取最小 ${Math.round(res.removed.key)}，合并 ${res.links} 次`
      };
    }

    function stepOnce() {
      const stepNo = logs.length + 1;
      const sizeBefore = heap.n;
      let info = stepNo <= 10 ? runScriptedStep(stepNo) : null;
      if (!info) {
        if (stepNo <= 100) {
          // 11..100 步：保持活跃结点在 ~24–34 之间，画面疏密恰到好处
          const u = rand();
          if (heap.n < 12) info = doInsert();
          else if (heap.n > 34) info = u < 0.52 ? doExtract() : doRandomDecrease();
          else info = u < 0.42 ? doInsert() : u < 0.80 ? doRandomDecrease() : doExtract();
        } else {
          // 101..100,000 步：周期性集中插入 + 大量降键 + 取最小，覆盖 n 从 30 到 ~22,000
          const cycle = stepNo % 240;
          const u = rand();
          if (heap.n === 0 || cycle < 36) info = doInsert();
          else if (cycle === 36) info = doExtract();
          else if (u < 0.27) info = doInsert();
          else if (u < 0.82) info = doRandomDecrease();
          else info = doExtract();
        }
      }

      cumActual += info.actual;
      cumAmort += info.amort;
      if (info.actual > maxActual) maxActual = info.actual;

      // 实时维护最大度数观测（仅在前 100 步逐次或里程碑精确检查，平时近似由根表/堆查）
      if (stepNo <= 120 || stepNo % 250 === 0 || stepNo === 1000 || stepNo === 10000 || stepNo === 100000) {
        const curMaxD = heap.currentMaxDegree();
        if (curMaxD > maxDegreeSeen) maxDegreeSeen = curMaxD;
      }

      const row = {
        step: stepNo,
        op: info.op,
        opName: info.opName,
        sizeBefore,
        sizeAfter: heap.n,
        actual: info.actual,
        amort: info.amort,
        beforePhi: info.beforePhi,
        afterPhi: info.afterPhi,
        cumActual,
        cumAmort,
        meanActual: cumActual / stepNo,
        meanAmort: cumAmort / stepNo,
        maxActual,
        maxDeg: maxDegreeSeen,
        detail: info.detail
      };
      logs.push(row);

      if (stepNo <= 100) {
        treeSnapshots.set(stepNo, {
          forest: heap.toForest(),
          stats: heap.stats(),
          audit: global.FibCore.auditHeap(heap)
        });
      }
      return row;
    }

    function advanceTo(targetCount) {
      while (logs.length < targetCount) stepOnce();
      // 到达目标点再精准核验一次当前最大度数与完整 5 项内部审计
      const curMaxD = heap.currentMaxDegree();
      if (curMaxD > maxDegreeSeen) {
        maxDegreeSeen = curMaxD;
        if (logs.length) logs[logs.length - 1].maxDeg = maxDegreeSeen;
      }
      return logs;
    }

    /** 生成用于“累计平均”或“单步采样”的折线系列，支持 1..100,000 流畅渲染 */
    function getTimeSeries(count, mode = 'step') {
      advanceTo(count);
      const slice = logs.slice(0, count);
      if (mode === 'step') {
        if (count <= 120) {
          return slice.map(r => ({
            x: r.step,
            actual: r.actual,
            amort: r.amort,
            tipHtml: `<b>第 ${r.step} 步 · ${r.opName}</b><br>实际 ${r.actual}，均摊 ${r.amort}（水位 ${r.beforePhi}→${r.afterPhi}）<br>${r.detail}`
          }));
        }
        // 大样本单步峰值分桶（约 120 桶，保留每桶真实最高尖峰）
        const binCount = 110;
        const binSize = Math.ceil(count / binCount);
        const out = [];
        for (let i = 0; i < count; i += binSize) {
          const end = Math.min(count, i + binSize);
          let maxA = 0, maxB = 0;
          for (let j = i; j < end; j++) {
            if (slice[j].actual > maxA) maxA = slice[j].actual;
            if (slice[j].amort > maxB) maxB = slice[j].amort;
          }
          const mid = (i + 1 + end) / 2;
          out.push({
            x: mid,
            actual: maxA,
            amort: maxB,
            tipHtml: `<b>第 ${i + 1}–${end} 步区间峰值</b><br>实际峰值 ${maxA}，均摊峰值 ${maxB}`
          });
        }
        return out;
      }

      // 'mean'：累计平均收敛双曲线
      const stepStride = Math.max(1, Math.floor(count / 160));
      const out = [];
      for (let i = 0; i < count; i++) {
        if (i === 0 || i === count - 1 || (i + 1) % stepStride === 0) {
          const r = slice[i];
          out.push({
            x: r.step,
            actual: r.meanActual,
            amort: r.meanAmort,
            tipHtml: `<b>前 ${r.step.toLocaleString('zh-CN')} 步累计平均</b><br>实际均值 ${r.meanActual.toFixed(2)}，均摊均值 ${r.meanAmort.toFixed(2)}<br>当前水位 Φ = ${r.afterPhi}`
          });
        }
      }
      return out;
    }

    /** 按操作前堆规模 n（对数刻度 log2 n，每翻倍分 4 桶）拆解指定操作 */
    function getScaleSeries(opType, count = 100000) {
      advanceTo(count);
      const bins = new Map();
      let opCount = 0;
      let peakA = 0;
      let peakB = 0;
      let sumA = 0;
      let sumB = 0;

      for (let i = 0; i < count; i++) {
        const r = logs[i];
        if (r.op !== opType) continue;
        opCount++;
        sumA += r.actual;
        sumB += r.amort;
        if (r.actual > peakA) peakA = r.actual;
        if (r.amort > peakB) peakB = r.amort;

        const key = r.sizeBefore <= 1 ? 0 : Math.floor(Math.log2(r.sizeBefore) * 4);
        if (!bins.has(key)) {
          bins.set(key, { key, maxA: 0, maxB: 0, count: 0 });
        }
        const b = bins.get(key);
        b.count++;
        if (r.actual > b.maxA) b.maxA = r.actual;
        if (r.amort > b.maxB) b.maxB = r.amort;
      }

      const sorted = [...bins.values()].sort((a, b) => a.key - b.key);
      const series = sorted.map(b => {
        const lo = b.key === 0 ? 0 : Math.ceil(Math.pow(2, b.key / 4));
        const hi = b.key === 0 ? 1 : Math.max(lo, Math.ceil(Math.pow(2, (b.key + 1) / 4)) - 1);
        const rangeStr = lo === hi ? `${lo}` : `${lo.toLocaleString('zh-CN')}–${hi.toLocaleString('zh-CN')}`;
        return {
          x: b.key / 4,
          actual: b.maxA,
          amort: b.maxB,
          tipHtml: `<b>堆规模 n ∈ [${rangeStr}]</b>（${b.count.toLocaleString('zh-CN')} 次）<br>实际峰值 ${b.maxA}，均摊峰值 ${b.maxB}`
        };
      });

      return {
        series,
        opCount,
        peakA,
        peakB,
        meanA: opCount ? sumA / opCount : 0,
        meanB: opCount ? sumB / opCount : 0
      };
    }

    function getMilestoneRow(count) {
      advanceTo(count);
      return logs[count - 1];
    }

    function getTreeSnapshot(stepNo) {
      if (stepNo <= 0) {
        return {
          forest: [],
          stats: { n: 0, t: 0, m: 0, phi: 0, minKey: null },
          audit: global.FibCore.auditHeap(global.FibCore.FibonacciHeap.makeHeap())
        };
      }
      advanceTo(stepNo);
      return treeSnapshots.get(stepNo) || {
        forest: heap.toForest(),
        stats: heap.stats(),
        audit: global.FibCore.auditHeap(heap)
      };
    }

    return {
      heap,
      logs,
      advanceTo,
      getTimeSeries,
      getScaleSeries,
      getMilestoneRow,
      getTreeSnapshot,
      auditCurrent: () => global.FibCore.auditHeap(heap)
    };
  }

  /* ------------------------------------------------------------------------
     4. 复杂度终局对照表（对应课程 PPT 第 4 页）
     ------------------------------------------------------------------------ */
  const COMPLEXITY_TABLE = [
    { op: 'Make-Heap（建空堆）',      bin: 'Θ(1)',     fib: 'Θ(1)',     highlight: false },
    { op: 'Insert（插入）',           bin: 'Θ(log n)', fib: 'Θ(1)',     highlight: true  },
    { op: 'Minimum（查最小值）',      bin: 'Θ(1)',     fib: 'Θ(1)',     highlight: false },
    { op: 'Extract-Min（取出最小）',  bin: 'Θ(log n)', fib: 'O(log n)', highlight: false },
    { op: 'Union（合并两堆）',        bin: 'Θ(n)',     fib: 'Θ(1)',     highlight: true  },
    { op: 'Decrease-Key（降键）',     bin: 'Θ(log n)', fib: 'Θ(1)',     highlight: true  },
    { op: 'Delete（删除指定结点）',   bin: 'Θ(log n)', fib: 'O(log n)', highlight: false }
  ];

  global.FibData = {
    SCREENS,
    BINARY_HEAP_INIT,
    DIJKSTRA_GRAPH,
    COMPLEXITY_TABLE,
    createExperimentEngine
  };
})(window);
