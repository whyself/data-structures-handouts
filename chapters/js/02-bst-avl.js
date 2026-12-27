/* ==========================================================================
   第 02 讲：普通二叉搜索树与 AVL 树（14 屏慢动作精讲 + 万步实测 + 双引擎沙盒）
   一、为什么需要 AVL（屏 1–4）：中序有序与查找 → 升序退化成链 → BST 三类删除 → 高度与 BF=h(R)-h(L)
   二、四种旋转全慢动作（屏 5–9）：LL 右旋 → RR 左旋 → LR 双旋 → RL 双旋 → 经典插入连环演练
   三、删除、变形与万步实测（屏 10–12）：删除连环旋转 → 作业拓展（单旋互变） → 10~10,000 步 BST vs AVL 实测
   四、生动视觉证明（屏 13–14）：拼积木证 Fibonacci 最小树 → 黄金比例推出 h < 1.44 log₂(n+2) 与三树高度条
   五、自由沙盒：BST / AVL 双引擎切换 + 实时 h / BF 标注 + 6 项结构审计
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     一、核心算法引擎：严格输入校验的 BST / AVL 双引擎 + 6 项结构审计
     ======================================================================== */
  let _uid = 1;
  function nextId() { return _uid++; }

  function mkNode(key, left = null, right = null, id = null, extra = {}) {
    const nd = {
      id: id !== null ? id : nextId(),
      key,
      left,
      right,
      height: 1,
      bf: 0,
      ...extra
    };
    recalcNode(nd);
    return nd;
  }

  function hOf(nd) { return nd ? nd.height : 0; }

  function recalcNode(nd) {
    if (!nd) return 0;
    const lh = hOf(nd.left);
    const rh = hOf(nd.right);
    nd.height = Math.max(lh, rh) + 1;
    nd.bf = rh - lh; // 课件统一约定：BF = h(R) - h(L)
    return nd.height;
  }

  function recalcAll(nd) {
    if (!nd) return 0;
    recalcAll(nd.left);
    recalcAll(nd.right);
    return recalcNode(nd);
  }

  function cloneTree(nd) {
    if (!nd) return null;
    return {
      id: nd.id,
      key: nd.key,
      height: nd.height,
      bf: nd.bf,
      left: cloneTree(nd.left),
      right: cloneTree(nd.right)
    };
  }

  function inorderNodes(nd, out = []) {
    if (!nd) return out;
    inorderNodes(nd.left, out);
    out.push(nd);
    inorderNodes(nd.right, out);
    return out;
  }

  function findPath(root, key) {
    if (!Number.isFinite(key)) return { found: false, node: null, path: [] };
    const path = [];
    let cur = root;
    while (cur) {
      path.push(cur);
      if (key === cur.key) return { found: true, node: cur, path };
      cur = key < cur.key ? cur.left : cur.right;
    }
    return { found: false, node: null, path };
  }

  function findById(root, id) {
    if (!root) return null;
    if (root.id === id) return root;
    return findById(root.left, id) || findById(root.right, id);
  }

  function rotateLeft(x) {
    if (!x || !x.right) return x;
    const y = x.right;
    x.right = y.left;
    y.left = x;
    recalcNode(x);
    recalcNode(y);
    return y;
  }

  function rotateRight(x) {
    if (!x || !x.left) return x;
    const y = x.left;
    x.left = y.right;
    y.right = x;
    recalcNode(x);
    recalcNode(y);
    return y;
  }

  function bstInsert(root, key) {
    if (!Number.isFinite(key)) return { root, inserted: null, duplicate: false, pathIds: [], rotations: [] };
    const pathIds = [];
    let inserted = null;
    function rec(nd) {
      if (!nd) {
        inserted = mkNode(key);
        pathIds.push(inserted.id);
        return inserted;
      }
      pathIds.push(nd.id);
      if (key < nd.key) nd.left = rec(nd.left);
      else if (key > nd.key) nd.right = rec(nd.right);
      recalcNode(nd);
      return nd;
    }
    const newRoot = rec(root);
    return { root: newRoot, inserted, duplicate: !inserted, pathIds, rotations: [] };
  }

  function bstDelete(root, key, policy = 'succ') {
    if (!Number.isFinite(key)) return { root, deleted: false, caseDesc: '', replacedKey: null, rotations: [] };
    let deleted = false;
    let caseDesc = '';
    let replacedKey = null;
    function rec(nd, target) {
      if (!nd) return null;
      if (target < nd.key) nd.left = rec(nd.left, target);
      else if (target > nd.key) nd.right = rec(nd.right, target);
      else {
        deleted = true;
        if (!nd.left && !nd.right) {
          if (!caseDesc) caseDesc = '叶结点：直接摘除';
          return null;
        }
        if (!nd.left) {
          if (!caseDesc) caseDesc = '单孩子：右子直接顶替';
          return nd.right;
        }
        if (!nd.right) {
          if (!caseDesc) caseDesc = '单孩子：左子直接顶替';
          return nd.left;
        }
        if (policy === 'pred') {
          let p = nd.left;
          while (p.right) p = p.right;
          replacedKey = p.key;
          caseDesc = `双孩子：用左前驱 ${p.key} 覆写并删原叶`;
          nd.key = p.key;
          nd.left = rec(nd.left, p.key);
        } else {
          let s = nd.right;
          while (s.left) s = s.left;
          replacedKey = s.key;
          caseDesc = `双孩子：用右后继 ${s.key} 覆写并删原叶`;
          nd.key = s.key;
          nd.right = rec(nd.right, s.key);
        }
      }
      recalcNode(nd);
      return nd;
    }
    const newRoot = rec(root, key);
    return { root: newRoot, deleted, caseDesc, replacedKey, rotations: [] };
  }

  function avlRebalance(nd, rotations) {
    recalcNode(nd);
    if (nd.bf < -1) {
      const pivot = nd.key;
      if (nd.left && nd.left.bf > 0) {
        nd.left = rotateLeft(nd.left);
        nd = rotateRight(nd);
        rotations.push({ type: 'LR', pivot, newRoot: nd.key });
      } else {
        nd = rotateRight(nd);
        rotations.push({ type: 'LL', pivot, newRoot: nd.key });
      }
    } else if (nd.bf > 1) {
      const pivot = nd.key;
      if (nd.right && nd.right.bf < 0) {
        nd.right = rotateRight(nd.right);
        nd = rotateLeft(nd);
        rotations.push({ type: 'RL', pivot, newRoot: nd.key });
      } else {
        nd = rotateLeft(nd);
        rotations.push({ type: 'RR', pivot, newRoot: nd.key });
      }
    }
    return nd;
  }

  function avlInsert(root, key) {
    if (!Number.isFinite(key)) return { root, inserted: null, duplicate: false, pathIds: [], rotations: [] };
    const pathIds = [];
    const rotations = [];
    let inserted = null;
    function rec(nd) {
      if (!nd) {
        inserted = mkNode(key);
        pathIds.push(inserted.id);
        return inserted;
      }
      pathIds.push(nd.id);
      if (key < nd.key) nd.left = rec(nd.left);
      else if (key > nd.key) nd.right = rec(nd.right);
      else return nd;
      return avlRebalance(nd, rotations);
    }
    const newRoot = rec(root);
    return { root: newRoot, inserted, duplicate: !inserted, pathIds, rotations };
  }

  function avlDelete(root, key, policy = 'succ') {
    if (!Number.isFinite(key)) return { root, deleted: false, caseDesc: '', rotations: [] };
    let deleted = false;
    let caseDesc = '';
    const rotations = [];
    function rec(nd, target) {
      if (!nd) return null;
      if (target < nd.key) nd.left = rec(nd.left, target);
      else if (target > nd.key) nd.right = rec(nd.right, target);
      else {
        deleted = true;
        if (!nd.left && !nd.right) {
          if (!caseDesc) caseDesc = '叶结点：直接摘除';
          return null;
        }
        if (!nd.left) {
          if (!caseDesc) caseDesc = '单孩子：右子顶替';
          return nd.right;
        }
        if (!nd.right) {
          if (!caseDesc) caseDesc = '单孩子：左子顶替';
          return nd.left;
        }
        if (policy === 'pred') {
          let p = nd.left;
          while (p.right) p = p.right;
          caseDesc = `双孩子：左前驱 ${p.key} 覆写`;
          nd.key = p.key;
          nd.left = rec(nd.left, p.key);
        } else {
          let s = nd.right;
          while (s.left) s = s.left;
          caseDesc = `双孩子：右后继 ${s.key} 覆写`;
          nd.key = s.key;
          nd.right = rec(nd.right, s.key);
        }
      }
      return avlRebalance(nd, rotations);
    }
    const newRoot = rec(root, key);
    return { root: newRoot, deleted, caseDesc, rotations };
  }

  function fib(k) {
    if (k <= 0) return 0;
    let a = 1, b = 1;
    for (let i = 3; i <= k; i++) { const c = a + b; a = b; b = c; }
    return b;
  }

  // 约定空树高 0，单结点高 1：N(h) = F_{h+2} - 1（1, 2, 4, 7, 12, 20...）
  function minAvlNodes(h) {
    return h <= 0 ? 0 : fib(h + 2) - 1;
  }

  function buildFibAvl(h, startKey = 1) {
    if (h <= 0) return { node: null, nextKey: startKey };
    if (h === 1) return { node: mkNode(startKey), nextKey: startKey + 1 };
    const L = buildFibAvl(h - 1, startKey);
    const rootKey = L.nextKey;
    const R = buildFibAvl(h - 2, rootKey + 1);
    return { node: mkNode(rootKey, L.node, R.node), nextKey: R.nextKey };
  }

  function buildBstFromSeq(seq) {
    let r = null;
    for (const k of seq) r = bstInsert(r, k).root;
    return r;
  }

  function buildAvlFromSeq(seq) {
    let r = null;
    for (const k of seq) r = avlInsert(r, k).root;
    return r;
  }

  // 12 结点最小高度-5 Fibonacci AVL 树（删 15 引发 17 左旋 + 根 13 右旋连环 2 旋）
  function buildDoubleDelTree() {
    const n2 = mkNode(2, null, null, 1002);
    const n4 = mkNode(4, n2, null, 1004);
    const n7 = mkNode(7, null, null, 1007);
    const n5 = mkNode(5, n4, n7, 1005);
    const n12 = mkNode(12, null, null, 1012);
    const n10 = mkNode(10, null, n12, 1010);
    const n8 = mkNode(8, n5, n10, 1008);
    const n15 = mkNode(15, null, null, 1015);
    const n20 = mkNode(20, null, null, 1020);
    const n19 = mkNode(19, null, n20, 1019);
    const n17 = mkNode(17, n15, n19, 1017);
    return mkNode(13, n8, n17, 1013);
  }

  // 6 项结构审计（用于自由沙盒与算法校验）
  function auditTree(root, isAvlMode = true) {
    const seen = new Set();
    let hasCycle = false;
    function dfs(nd) {
      if (!nd) return;
      if (seen.has(nd.id)) { hasCycle = true; return; }
      seen.add(nd.id);
      dfs(nd.left);
      dfs(nd.right);
    }
    dfs(root);
    const count = seen.size;

    const keys = hasCycle ? [] : inorderNodes(root).map(n => n.key);
    let bstOk = !hasCycle;
    let badPair = '';
    for (let i = 1; i < keys.length; i++) {
      if (keys[i] <= keys[i - 1]) { bstOk = false; badPair = `${keys[i - 1]} ≥ ${keys[i]}`; break; }
    }

    let hOk = !hasCycle, bfCalcOk = !hasCycle, balOk = !hasCycle;
    let maxAbsBf = 0, badBal = null, rootH = 0;
    function walk(nd) {
      if (!nd) return 0;
      const lh = walk(nd.left);
      const rh = walk(nd.right);
      const realH = Math.max(lh, rh) + 1;
      const realBf = rh - lh;
      if (nd.height !== realH) hOk = false;
      if (nd.bf !== realBf) bfCalcOk = false;
      if (Math.abs(realBf) > maxAbsBf) maxAbsBf = Math.abs(realBf);
      if (Math.abs(realBf) > 1 && !badBal) { balOk = false; badBal = { key: nd.key, bf: realBf }; }
      return realH;
    }
    if (!hasCycle) rootH = walk(root);

    const fibMin = minAvlNodes(rootH);
    const fibOk = !hasCycle && count >= fibMin;

    return {
      count, rootH, keys,
      checks: [
        { name: '1. BST 中序严格递增', ok: bstOk, detail: bstOk ? (count ? `共 ${count} 键有序（${keys[0]} … ${keys[keys.length - 1]}）` : '空树合法') : `失序：${badPair}` },
        { name: '2. 存储高度与真实一致', ok: hOk, detail: hOk ? `全部 ${count} 点高度准确，当前树高 h = ${rootH}` : '存在过期高度字段' },
        { name: '3. BF = h(R) − h(L) 精确', ok: bfCalcOk, detail: bfCalcOk ? `全树最大 |BF| = ${maxAbsBf}` : '存在过期 BF 字段' },
        { name: '4. AVL 平衡约束 |BF| ≤ 1', ok: isAvlMode ? balOk : true, detail: balOk ? '所有结点均满足 |BF| ≤ 1' : isAvlMode ? `结点 ${badBal.key} 失衡（BF=${badBal.bf}）` : `普通 BST 对照：结点 ${badBal.key} 已退化至 BF=${badBal.bf}` },
        { name: '5. 无环连通且计数准确', ok: !hasCycle, detail: !hasCycle ? `根可达 ${count} 个互异结点，无环无悬空` : '检测到指针成环' },
        { name: '6. 斐波那契下界 n ≥ F(h+2)−1', ok: isAvlMode ? fibOk : true, detail: fibOk ? `当前 n = ${count} ≥ N(${rootH}) = ${fibMin}` : isAvlMode ? `n = ${count} < N(${rootH}) = ${fibMin}` : `普通 BST 对照：n = ${count} < AVL 下界 ${fibMin}（已突破平衡界）` }
      ]
    };
  }

  /* ========================================================================
     二、确定性 10,000 步真代码实测（近有序/混合序列：迭代 BST vs 真实 AVL）
     ======================================================================== */
  let benchCache = null;
  function getBenchData() {
    if (benchCache) return benchCache;
    let seed = 20260202;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    // 迭代普通 BST（防 10,000 深度递归爆栈）
    let bstRoot = null;
    let bstMaxH = 0;
    let bstDepthSum = 0;
    function bstInsertIter(key) {
      if (!bstRoot) { bstRoot = { key, left: null, right: null }; bstMaxH = 1; bstDepthSum = 1; return true; }
      let cur = bstRoot, depth = 1;
      while (true) {
        if (key === cur.key) return false;
        depth++;
        if (key < cur.key) {
          if (!cur.left) { cur.left = { key, left: null, right: null }; break; }
          cur = cur.left;
        } else {
          if (!cur.right) { cur.right = { key, left: null, right: null }; break; }
          cur = cur.right;
        }
      }
      if (depth > bstMaxH) bstMaxH = depth;
      bstDepthSum += depth;
      return true;
    }

    // 轻量真实 AVL（无 id/对象负担）
    let avlRoot = null;
    let avlRots = 0;
    function ah(n) { return n ? n.h : 0; }
    function aUpd(n) { n.h = 1 + Math.max(ah(n.left), ah(n.right)); return n; }
    function aRotL(x) { const y = x.right; x.right = y.left; y.left = aUpd(x); return aUpd(y); }
    function aRotR(x) { const y = x.left; x.left = y.right; y.right = aUpd(x); return aUpd(y); }
    function aIns(nd, key) {
      if (!nd) return { key, h: 1, left: null, right: null };
      if (key < nd.key) nd.left = aIns(nd.left, key);
      else if (key > nd.key) nd.right = aIns(nd.right, key);
      else return nd;
      aUpd(nd);
      const bf = ah(nd.right) - ah(nd.left);
      if (bf > 1) {
        if (ah(nd.right.right) < ah(nd.right.left)) { nd.right = aRotR(nd.right); avlRots++; }
        avlRots++; return aRotL(nd);
      }
      if (bf < -1) {
        if (ah(nd.left.left) < ah(nd.left.right)) { nd.left = aRotL(nd.left); avlRots++; }
        avlRots++; return aRotR(nd);
      }
      return nd;
    }
    function calcAvgDepth(root) {
      if (!root) return 0;
      let sum = 0, cnt = 0;
      const stNode = [root], stDep = [1];
      while (stNode.length) {
        const nd = stNode.pop(), d = stDep.pop();
        sum += d; cnt++;
        if (nd.left) { stNode.push(nd.left); stDep.push(d + 1); }
        if (nd.right) { stNode.push(nd.right); stDep.push(d + 1); }
      }
      return cnt ? sum / cnt : 0;
    }

    const milestones = [10, 100, 1000, 10000];
    const rows = [];
    const points = [];
    let count = 0;
    let trend = 0;

    while (count < 10000) {
      let key;
      if (rand() < 0.78) {
        // 近有序递增段（贴合时间戳/自增主键 + 局部小乱序）
        trend += 1 + Math.floor(rand() * 3);
        key = trend + Math.floor((rand() - 0.5) * 30);
      } else {
        // 在已出现值域内随机回插，避免跨越未来极大值提前形成屏障
        key = Math.floor(rand() * Math.max(40, trend));
      }
      if (!bstInsertIter(key)) continue;
      avlRoot = aIns(avlRoot, key);
      count++;

      const shouldSample = count <= 10 || (count <= 100 && count % 10 === 0) || (count <= 1000 && count % 50 === 0) || count % 250 === 0;
      if (shouldSample) {
        const avlAvg = calcAvgDepth(avlRoot);
        const bstAvg = bstDepthSum / count;
        const aH = ah(avlRoot);
        points.push({ x: count, bstH: bstMaxH, avlH: aH, bstAvg, avlAvg, rots: avlRots });
        if (milestones.includes(count)) {
          rows.push({ n: count, bstH: bstMaxH, avlH: aH, bstAvg, avlAvg, rots: avlRots });
        }
      }
    }
    benchCache = { rows, points };
    return benchCache;
  }

  /* Node.js 纯逻辑测试导出 */
  const CoreAPI = {
    mkNode, recalcAll, cloneTree, inorderNodes, findPath,
    rotateLeft, rotateRight, bstInsert, bstDelete, avlInsert, avlDelete,
    auditTree, fib, minAvlNodes, buildFibAvl, getBenchData
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CoreAPI;
  }
  if (typeof document === 'undefined' || !global.InkKit || !global.SiteShell) {
    return;
  }

  /* ========================================================================
     三、DOM 工具、严格整数校验、统一动画清理器、rAF 实时连线图引擎
     ======================================================================== */
  const { BinaryTreeCanvas, ZoomChart, renderAudit, escapeHtml } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  function fmtBf(bf) { return bf > 0 ? `+${bf}` : `${bf}`; }

  function parseStrictInt(rawStr, min = -999, max = 9999) {
    const s = String(rawStr ?? '').trim();
    if (!/^-?\d+$/.test(s)) return { ok: false, err: '请输入有效整数（不支持小数或科学计数法）。' };
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      return { ok: false, err: `请输入 ${min} 到 ${max} 之间的整数。` };
    }
    return { ok: true, val: n };
  }

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) {
      out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    }
    out += `<span>步骤 ${step + 1} / ${total}</span></div>`;
    return out;
  }

  function inorderHtml(root, hitKeys = []) {
    const hits = new Set(hitKeys);
    const arr = inorderNodes(root);
    if (!arr.length) return '<span>中序：</span><span class="ioSeq">（空树）</span>';
    return '<span>中序：</span><span class="ioSeq">' + arr.map((n, i) =>
      `<span class="ioNode ${hits.has(n.key) ? 'isHit' : ''}">${escapeHtml(n.key)}</span>` +
      (i < arr.length - 1 ? '<span class="ioSep">&lt;</span>' : '')
    ).join('') + '</span>';
  }

  // 全局 timer 与 rAF 统一登记与清理（切屏、切模式、重置绝不泄漏）
  const activeTimers = new Set();
  const activeDiagSvgs = new Set();
  function scheduleTimer(fn, ms) {
    const tid = setTimeout(() => { activeTimers.delete(tid); fn(); }, ms);
    activeTimers.add(tid);
    return tid;
  }
  function clearEffects() {
    for (const tid of activeTimers) clearTimeout(tid);
    activeTimers.clear();
    for (const svg of activeDiagSvgs) {
      if (svg && svg._diagRaf) { cancelAnimationFrame(svg._diagRaf); svg._diagRaf = 0; }
    }
    activeDiagSvgs.clear();
  }

  /**
   * 慢动作结构图渲染器（复用 data-did 平滑飞移 + rAF 读取 DOMMatrix 实时追踪边线端点 < 0.1px 误差）
   * node: { id, label, col: 'N'|'H'|'OK'|'T', x, y, note?, notePos?, noteBad?, ring? }
   * edge: [fromId, toId, style?: 'normal'|'hot'|'cut']
   */
  function renderDiagramSvg(svgEl, frame) {
    if (!svgEl) return;
    if (svgEl._diagRaf) { cancelAnimationFrame(svgEl._diagRaf); svgEl._diagRaf = 0; }
    activeDiagSvgs.add(svgEl);

    const byId = Object.fromEntries(frame.nodes.map(n => [String(n.id), n]));
    let edgeG = svgEl.querySelector('.dEdges');
    let nodeG = svgEl.querySelector('.dNodes');
    let noteG = svgEl.querySelector('.dNotes');
    if (!edgeG) {
      svgEl.innerHTML = '<g class="dEdges"></g><g class="dNodes"></g><g class="dNotes"></g>';
      edgeG = svgEl.querySelector('.dEdges');
      nodeG = svgEl.querySelector('.dNodes');
      noteG = svgEl.querySelector('.dNotes');
    }

    const liveIds = new Set(frame.nodes.map(n => String(n.id)));
    [...nodeG.querySelectorAll('.animNode')].forEach(g => {
      if (!liveIds.has(g.dataset.did)) g.remove();
    });

    const domMap = new Map();
    frame.nodes.forEach(n => {
      const sid = String(n.id);
      let g = nodeG.querySelector(`.animNode[data-did="${sid}"]`);
      if (!g) {
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'animNode');
        g.dataset.did = sid;
        g.style.transform = `translate(${n.x}px, ${n.y}px)`;
        nodeG.appendChild(g);
      }
      domMap.set(sid, g);
      g.style.transform = `translate(${n.x}px, ${n.y}px)`;

      if (n.col === 'T') {
        const isHot = n.ring === 'hot';
        const isOk = n.ring === 'ok';
        const stroke = isHot ? 'var(--orange)' : isOk ? '#3d7a4f' : 'var(--ink)';
        const fill = isHot ? 'rgba(217,119,87,0.16)' : isOk ? 'rgba(61,122,79,0.08)' : '#f7f7f4';
        const noteColor = n.noteBad ? 'var(--copper)' : isOk ? '#2c623d' : 'var(--sub)';
        g.innerHTML =
          `<path d="M0 -18 L24 22 L-24 22 Z" fill="${fill}" stroke="${stroke}" stroke-width="${isHot ? 2.6 : 2}"/>` +
          `<text x="0" y="13" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--ink)">${escapeHtml(n.label)}</text>` +
          (n.note ? `<text x="0" y="38" text-anchor="middle" font-size="11.5" font-weight="600" fill="${noteColor}" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">${escapeHtml(n.note)}</text>` : '');
      } else {
        const isHot = n.col === 'H';
        const isOk = n.col === 'OK';
        const fill = isHot ? 'var(--orange)' : isOk ? 'var(--ink)' : 'var(--page)';
        const stroke = isHot ? 'var(--copper)' : 'var(--ink)';
        const txtFill = (isHot || isOk) ? '#fff' : 'var(--ink)';
        const ringSvg = n.ring
          ? `<circle cx="0" cy="0" r="28" fill="none" stroke="${n.ring === 'ok' ? '#3d7a4f' : 'var(--orange)'}" stroke-width="3" stroke-dasharray="6 4"/>`
          : '';
        let noteSvg = '';
        if (n.note) {
          const pos = n.notePos || 'top';
          const nx = pos === 'right' ? 31 : pos === 'left' ? -31 : (n.noteDx || 0);
          const ny = pos === 'bottom' ? 39 : (pos === 'left' || pos === 'right') ? 4 : (n.noteDy ?? -31);
          const anch = pos === 'right' ? 'start' : pos === 'left' ? 'end' : 'middle';
          const nFill = n.noteBad ? 'var(--copper)' : n.ring === 'ok' ? '#2c623d' : 'var(--ink)';
          noteSvg = `<text x="${nx}" y="${ny}" text-anchor="${anch}" font-size="12" font-weight="700" fill="${nFill}" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${escapeHtml(n.note)}</text>`;
        }
        g.innerHTML =
          ringSvg +
          `<circle cx="0" cy="0" r="22" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>` +
          `<text x="0" y="6" text-anchor="middle" font-size="15.5" font-weight="700" font-family="Arial,sans-serif" fill="${txtFill}">${escapeHtml(n.label)}</text>` +
          noteSvg;
      }
    });

    edgeG.replaceChildren();
    const edgeObjs = [];
    (frame.edges || []).forEach(([u, v, st]) => {
      const a = byId[String(u)], b = byId[String(v)];
      if (!a || !b) return;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('stroke', st === 'hot' ? 'var(--orange)' : st === 'cut' ? 'var(--copper)' : 'var(--ink)');
      line.setAttribute('stroke-width', st === 'hot' ? '3.5' : '2.4');
      if (st === 'cut') line.setAttribute('stroke-dasharray', '7 5');
      edgeG.appendChild(line);
      edgeObjs.push({ line, u: String(u), v: String(v), bIsT: b.col === 'T', a, b });
    });

    function syncEdges(useLiveDom) {
      edgeObjs.forEach(eo => {
        let x1 = eo.a.x, y1 = eo.a.y, x2 = eo.b.x, y2 = eo.b.y;
        if (useLiveDom) {
          const gA = domMap.get(eo.u), gB = domMap.get(eo.v);
          if (gA && gB) {
            const mA = new DOMMatrix(getComputedStyle(gA).transform);
            const mB = new DOMMatrix(getComputedStyle(gB).transform);
            x1 = mA.e; y1 = mA.f; x2 = mB.e; y2 = mB.f;
          }
        }
        eo.line.setAttribute('x1', x1.toFixed(1));
        eo.line.setAttribute('y1', y1.toFixed(1));
        eo.line.setAttribute('x2', x2.toFixed(1));
        eo.line.setAttribute('y2', (eo.bIsT ? y2 - 18 : y2).toFixed(1));
      });
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !edgeObjs.length) {
      syncEdges(false);
    } else {
      syncEdges(true);
      const until = performance.now() + 680;
      const track = () => {
        if (!svgEl.isConnected) { svgEl._diagRaf = 0; return; }
        syncEdges(true);
        if (performance.now() < until) svgEl._diagRaf = requestAnimationFrame(track);
        else { syncEdges(false); svgEl._diagRaf = 0; }
      };
      svgEl._diagRaf = requestAnimationFrame(track);
    }

    noteG.innerHTML = (frame.labels || []).map(l =>
      `<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor || 'middle'}" font-size="${l.size || 13}" font-weight="${l.bold ? 700 : 500}" fill="${l.color || 'var(--copper)'}" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">${escapeHtml(l.text)}</text>`
    ).join('');
  }

  /* ========================================================================
     四、14 屏引导推演配置与状态机
     ======================================================================== */
  const SCREENS = [
    // 一、为什么需要 AVL（1–4）
    { stage: '一、为什么需要 AVL', title: 'BST 中序有序与比较查找路径' },
    { stage: '一、为什么需要 AVL', title: '痛点：有序插入把 BST 压成单链' },
    { stage: '一、为什么需要 AVL', title: '普通 BST 删除的三种情形' },
    { stage: '一、为什么需要 AVL', title: '破局：定义高度与平衡因子 BF' },
    // 二、四种旋转全慢动作（5–9）
    { stage: '二、四种旋转全慢动作', title: 'LL 失衡：单右旋与 T₂ 交接' },
    { stage: '二、四种旋转全慢动作', title: 'RR 失衡：单左旋与 T₂ 交接' },
    { stage: '二、四种旋转全慢动作', title: 'LR 失衡：先左旋拉直再右旋' },
    { stage: '二、四种旋转全慢动作', title: 'RL 失衡：先右旋拉直再左旋' },
    { stage: '二、四种旋转全慢动作', title: '经典插入连环演练：锁死树高' },
    // 三、删除、变形与万步实测（10–12）
    { stage: '三、删除、变形与万步实测', title: '删除为何会一路连环旋转？' },
    { stage: '三、删除、变形与万步实测', title: '作业拓展：单旋让同键 BST 互变' },
    { stage: '三、删除、变形与万步实测', title: '万步真代码实测：BST vs AVL' },
    // 四、生动视觉证明（13–14）
    { stage: '四、生动视觉证明', title: '证明 ①：最瘦 AVL 树至少几结点' },
    { stage: '四、生动视觉证明', title: '证明 ②：推出 h < 1.44 log₂(n+2)' }
  ];

  function createInitialState() {
    return {
      mode: 'story',
      screen: 0,
      // 屏 1：BST 查找慢步
      s1Target: 81,
      s1Step: 0,
      // 屏 2：有序插入退化
      s2Idx: 0,
      // 屏 3：BST 三类删除
      s3Case: 'two', // 'leaf' | 'one' | 'two'
      s3Step: 0,
      // 屏 4：高度与 BF
      s4Mode: 'valid', // 'valid' | 'unbal'
      s4Pick: 40,
      // 屏 5–8：四种旋转
      s5Step: 0,
      s6Step: 0,
      s7Step: 0,
      s8Step: 0,
      // 屏 9：经典连环插入
      s9Preset: 'short', // 'short' | 'slide'
      s9Step: 0,
      // 屏 10：删除连环回溯
      s10Step: 0,
      // 屏 11：作业拓展单旋变形
      s11Step: 0,
      // 屏 12：万步实测
      s12Limit: 100,
      s12Metric: 'height', // 'height' | 'avg'
      // 屏 13：证明 ①
      s13H: 4,
      // 屏 14：证明 ②
      s14Step: 0,
      s14N: 1000000,
      // 自由沙盒
      sbEng: 'avl',
      sbPolicy: 'succ',
      sbRoot: buildAvlFromSeq([16, 3, 7, 11, 9, 26, 18, 14, 15]),
      sbHist: [],
      sbSelId: null,
      sbFocus: [],
      sbPath: []
    };
  }

  const state = createInitialState();
  const mount = $('#storyMount');
  let benchChart = null;

  function renderScreen() {
    clearEffects();
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    const fns = [
      renderS1, renderS2, renderS3, renderS4,
      renderS5, renderS6, renderS7, renderS8, renderS9,
      renderS10, renderS11, renderS12, renderS13, renderS14
    ];
    fns[idx]();
    shell.updateProgress('story', idx);
  }

  /* ------------------------------------------------------------------------
     一、为什么需要 AVL（屏 1–4）
     ------------------------------------------------------------------------ */
  // 屏 1：BST 中序有序与比较查找路径
  function renderS1() {
    // 固定稳定 ID 建课件例树 {53, 17, 78, 9, 65, 87, 15, 81}
    const n15 = mkNode(15, null, null, 115);
    const n9 = mkNode(9, null, n15, 109);
    const n17 = mkNode(17, n9, null, 117);
    const n65 = mkNode(65, null, null, 165);
    const n81 = mkNode(81, null, null, 181);
    const n87 = mkNode(87, n81, null, 187);
    const n78 = mkNode(78, n65, n87, 178);
    const tree = mkNode(53, n17, n78, 153);

    const target = state.s1Target;
    const res = findPath(tree, target);
    const totalSteps = res.path.length + (res.found ? 0 : 1); // 失败时多 1 步落空
    const step = Math.min(state.s1Step, totalSteps);
    const visited = res.path.slice(0, Math.min(step, res.path.length));
    const curNode = visited.length ? visited[visited.length - 1] : null;
    const isEnd = step >= totalSteps;

    let revText = '点选目标键或直接点树上任意结点，逐跳观察比较路径。';
    let revOk = false;
    if (step > 0) {
      if (res.found && isEnd) {
        revText = `第 ${step} 次比较：<b>${target} == ${curNode.key}</b>，命中目标！共比较 <strong>${step}</strong> 次。`;
        revOk = true;
      } else if (!res.found && isEnd) {
        const dir = target < curNode.key ? '左' : '右';
        revText = `在 ${curNode.key} 处 <b>${target} ${target < curNode.key ? '&lt;' : '&gt;'} ${curNode.key}</b>，${dir}子树为空 → <strong>查找失败</strong>（共比较 ${res.path.length} 次）。`;
      } else {
        const dir = target < curNode.key ? '往左子树走' : '往右子树走';
        revText = `第 ${step} 次比较：<b>${target} ${target < curNode.key ? '&lt;' : '&gt;'} ${curNode.key}</b> → ${dir}。`;
      }
    }

    const badges = {};
    if (curNode) {
      badges[curNode.id] = (res.found && isEnd) ? `命中 (${step}次)` : (!res.found && isEnd) ? '无此孩子' : `比较 #${step}`;
    }

    $('#storyEyebrow').textContent = '中序遍历严格递增是 BST 查找正确性的根基，查找次数等于路径结点数';
    if (!$('#s1Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 560 315" role="img" aria-label="BST 查找路径演示"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">兼得数组快查与链表快插：二叉搜索树</h2>` +
        `<p class="promptText">有序数组查得快但插入要挪 O(n)，链表插得快但查找要扫 O(n)。按<b>左 &lt; 根 &lt; 右</b>存成二叉树，就能动态插删并沿路径二分比较！</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-s1k="81" aria-pressed="${target === 81}">查找 81（命中）</button>` +
        `<button class="pillBtn" data-s1k="15" aria-pressed="${target === 15}">查找 15（命中）</button>` +
        `<button class="pillBtn isOrange" data-s1k="60" aria-pressed="${target === 60}">查找 60（失败）</button>` +
        `</div>` +
        `<div class="leanCtrl">` +
        `<button type="button" class="back" id="s1Back">← 上一步</button>` +
        `<button class="sketchBtn" id="s1Step"></button>` +
        `<button class="sketchBtn" id="s1Auto">慢步自动走</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s1Rev"></div>` +
        `<div class="invStrip" id="s1Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-s1k]').forEach(b => {
        b.onclick = () => {
          clearEffects();
          state.s1Target = Number(b.dataset.s1k);
          state.s1Step = 1;
          renderS1();
        };
      });
      $('#s1Back').onclick = () => {
        clearEffects();
        if (state.s1Step > 0) { state.s1Step--; renderS1(); }
      };
      $('#s1Step').onclick = () => {
        clearEffects();
        const r = findPath(tree, state.s1Target);
        const tot = r.path.length + (r.found ? 0 : 1);
        state.s1Step = state.s1Step >= tot ? 1 : state.s1Step + 1;
        renderS1();
      };
      $('#s1Auto').onclick = () => {
        clearEffects();
        const r = findPath(tree, state.s1Target);
        const tot = r.path.length + (r.found ? 0 : 1);
        state.s1Step = 1;
        renderS1();
        const tick = () => {
          if (state.screen !== 0 || state.mode !== 'story') return;
          if (state.s1Step < tot) {
            state.s1Step++;
            renderS1();
            if (state.s1Step < tot) scheduleTimer(tick, 620);
          }
        };
        if (tot > 1) scheduleTimer(tick, 620);
      };
    }

    mount.querySelectorAll('[data-s1k]').forEach(b =>
      b.setAttribute('aria-pressed', String(Number(b.dataset.s1k) === target))
    );
    const canvas = $('#s1Svg')._btc || ($('#s1Svg')._btc = new BinaryTreeCanvas($('#s1Svg')));
    canvas.draw(tree, {
      pickAll: true,
      focusIds: curNode ? [curNode.id] : [],
      activeEdgeToIds: visited.slice(1).map(n => n.id),
      badges,
      onNodeClick: (_id, nd) => {
        clearEffects();
        state.s1Target = nd.key;
        state.s1Step = 1;
        renderS1();
      }
    });
    $('#s1Back').disabled = step <= 0;
    $('#s1Step').textContent = step === 0 ? '开始第 1 次比较' : isEnd ? '重新慢步' : `下一步比较 (${step}/${totalSteps})`;
    $('#s1Rev').className = 'formulaReveal' + (step === 0 ? ' isMuted' : revOk ? ' isOk' : '');
    $('#s1Rev').innerHTML = revText;
    const hitKeys = visited.map(n => n.key);
    $('#s1Inv').innerHTML = `${inorderHtml(tree, hitKeys)}<span>已比较 <b>${Math.min(step, res.path.length)}</b> 次</span>`;
  }

  // 屏 2：痛点——有序插入把 BST 压成单链
  function renderS2() {
    const seq = [10, 20, 30, 40, 50, 60];
    let tree = null;
    for (let i = 0; i < state.s2Idx; i++) {
      // 固定 ID 保持旧节点丝滑不闪烁
      const k = seq[i];
      const nd = mkNode(k, null, null, 200 + i);
      if (!tree) tree = nd;
      else {
        let cur = tree;
        while (cur.right) cur = cur.right;
        cur.right = nd;
        recalcAll(tree);
      }
    }
    const n = state.s2Idx;
    const h = hOf(tree);
    const idealH = n ? Math.floor(Math.log2(n)) + 1 : 0;
    const all = inorderNodes(tree);
    const subs = {};
    all.forEach(nd => { subs[nd.id] = `h=${nd.height}`; });

    $('#storyEyebrow').textContent = '普通 BST 的树高由输入顺序决定，最坏情况下退化成一条链表';
    if (!$('#s2Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 560 325" role="img" aria-label="有序插入退化演示"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">痛点：有序插入把 BST 压成单链</h2>` +
        `<p class="promptText">普通 BST 插入绝不旋转。连续插入 10→60，每个新键都挂在最右端，树高直奔 n。</p>` +
        `<div class="seqTrack" id="s2Seq"></div>` +
        `<div class="leanCtrl">` +
        `<button type="button" class="back" id="s2Back">← 上一步</button>` +
        `<button class="sketchBtn" id="s2Next"></button>` +
        `<button class="sketchBtn" id="s2All">一键插完</button>` +
        `<button class="back" id="s2Reset">重置</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s2Rev"></div>` +
        `<div class="invStrip" id="s2Inv"></div>` +
        `</div></div>`;
      $('#s2Back').onclick = () => {
        if (state.s2Idx > 0) { state.s2Idx--; renderS2(); }
      };
      $('#s2Next').onclick = () => {
        if (state.s2Idx < seq.length) state.s2Idx++;
        else state.s2Idx = 0;
        renderS2();
      };
      $('#s2All').onclick = () => { state.s2Idx = seq.length; renderS2(); };
      $('#s2Reset').onclick = () => { state.s2Idx = 0; renderS2(); };
    }

    const canvas = $('#s2Svg')._btc || ($('#s2Svg')._btc = new BinaryTreeCanvas($('#s2Svg')));
    canvas.draw(tree, {
      focusIds: all.length ? [all[all.length - 1].id] : [],
      activeEdgeToIds: all.slice(1).map(nd => nd.id),
      subs,
      emptyText: '点右侧按钮，按升序依次插入 10 → 60'
    });
    $('#s2Seq').innerHTML = '<span>序列：</span>' + seq.map((v, i) =>
      `<span class="seqChip ${i < n ? 'isDone' : ''} ${i === n ? 'isNow' : ''}">${v}</span>`
    ).join('');
    $('#s2Back').disabled = n <= 0;
    $('#s2Next').textContent = n < seq.length ? `插入下一个 (${seq[n]})` : '重头演示';
    $('#s2All').disabled = n >= seq.length;
    $('#s2Rev').className = 'formulaReveal' + (n === 0 ? ' isMuted' : '');
    $('#s2Rev').innerHTML = n === 0
      ? '先插入 10，看看每加一个更大的键会发生什么。'
      : n < 4
        ? `已插 ${n} 个升序键：每个都挂在右指针下，当前树高 <strong>h = ${h}</strong>。继续插！`
        : `树已压成右单链！<b>n = ${n}</b> 时树高飙到 <strong>h = ${h}</strong>（理想平衡树仅需 ${idealH} 层），查找退化为 <strong>O(n)</strong>！`;
    $('#s2Inv').innerHTML =
      `<span>结点 n = <b>${n}</b></span>` +
      `<span>当前树高 h = <b class="${h > idealH ? 'bad' : ''}">${h}</b></span>` +
      `<span>平衡树高 <b>${idealH}</b></span>` +
      `<span>最坏比较 <b class="${h > idealH ? 'bad' : ''}">${h}</b> 次</span>`;
  }

  // 屏 3：普通 BST 删除的三种情形（双孩子转中序后继 2 步慢放）
  function renderS3() {
    const cs = state.s3Case;
    function mkBase() {
      const n15 = mkNode(15, null, null, 315);
      const n9 = mkNode(9, null, n15, 309);
      const n17 = mkNode(17, n9, null, 317);
      const n65 = mkNode(65, null, null, 365);
      const n81 = mkNode(81, null, null, 381);
      const n87 = mkNode(87, n81, null, 387);
      const n78 = mkNode(78, n65, n87, 378);
      return mkNode(53, n17, n78, 353);
    }

    const scenarios = {
      leaf: [
        {
          tree: mkBase(), focus: [315], edges: [], badges: { 315: '待删叶结点' }, hits: [15],
          txt: '<strong>删叶结点 15（步 1）</strong>：15 左右孩子均为空，不影响任何子树。'
        },
        {
          tree: (() => { const r = mkBase(); r.left.left.right = null; recalcAll(r); return r; })(),
          focus: [309], edges: [], badges: { 309: '右指针置空 ✓' }, hits: [],
          txt: '<strong>步 2（完成）</strong>：直接摘除 15 并把 9 的右指针置空，中序有序性完好无损。'
        }
      ],
      one: [
        {
          tree: mkBase(), focus: [309, 315], edges: [315], badges: { 309: '仅 1 个右孩子', 315: '准备顶替' }, hits: [9, 15],
          txt: '<strong>删单孩子 9（步 1）</strong>：9 只有右孩子 15，直接把 15 接给 9 的父结点 17 即可。'
        },
        {
          tree: (() => { const r = mkBase(); r.left.left = r.left.left.right; recalcAll(r); return r; })(),
          focus: [315], edges: [315], badges: { 315: '15 直接顶替 ✓' }, hits: [15],
          txt: '<strong>步 2（完成）</strong>：15 丝滑飞移到 9 的位置，整棵子树顺序完全保持！'
        }
      ],
      two: [
        {
          tree: mkBase(), focus: [378, 381], edges: [387, 381], badges: { 378: '待删 (双孩子)', 381: '中序后继 (右最小)' }, hits: [78, 81],
          txt: '<strong>删双孩子 78（步 1：找后继）</strong>：78 左右皆满，不能直接摘。去右子树一路向左找到紧邻它的最小键 <strong>81</strong>。'
        },
        {
          tree: (() => { const r = mkBase(); r.right.key = 81; return r; })(),
          focus: [378, 381], edges: [387, 381], badges: { 378: '已覆写为 81!', 381: '转删此原叶' }, hits: [81],
          txt: '<strong>步 2（覆写键值）</strong>：把后继 <strong>81</strong> 的值覆写进 78 所在结点——问题瞬间降维成「删除最多 1 个孩子的原后继结点 81」！'
        },
        {
          tree: (() => { const r = mkBase(); r.right.key = 81; r.right.right.left = null; recalcAll(r); return r; })(),
          focus: [378], edges: [], badges: { 378: '覆写+摘叶完成 ✓' }, hits: [81],
          txt: '<strong>步 3（摘除原后继叶）</strong>：摘掉底下原 81 叶结点，整树依然严格满足 BST 中序递增！'
        }
      ]
    };

    const fs = scenarios[cs];
    const st = Math.min(state.s3Step, fs.length - 1);
    const f = fs[st];

    $('#storyEyebrow').textContent = '所有双孩子删除最终都化归为叶结点或单孩子删除——AVL 删除也复用这前半段';
    if (!$('#s3Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s3Svg" viewBox="0 0 560 315" role="img" aria-label="BST 三类删除演示"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">普通 BST 删除的三种情形</h2>` +
        `<p class="promptText">叶结点直接摘，单孩子直接顶；双孩子拆成两步：先用右子树最小后继覆写值，再删原后继。</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-s3c="leaf" aria-pressed="${cs === 'leaf'}">① 删叶 (15)</button>` +
        `<button class="pillBtn" data-s3c="one" aria-pressed="${cs === 'one'}">② 删单子 (9)</button>` +
        `<button class="pillBtn isOrange" data-s3c="two" aria-pressed="${cs === 'two'}">③ 删双子 (78 · 2步慢放)</button>` +
        `</div>` +
        `<div id="s3Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s3Back">← 上一步</button><button class="sketchBtn" id="s3Go"></button></div>` +
        `<div class="formulaReveal" id="s3Txt"></div>` +
        `<div class="invStrip" id="s3Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-s3c]').forEach(b => {
        b.onclick = () => { state.s3Case = b.dataset.s3c; state.s3Step = 0; renderS3(); };
      });
      $('#s3Back').onclick = () => {
        if (state.s3Step > 0) { state.s3Step--; renderS3(); }
      };
      $('#s3Go').onclick = () => {
        const len = scenarios[state.s3Case].length;
        state.s3Step = (state.s3Step + 1) % len;
        renderS3();
      };
    }

    mount.querySelectorAll('[data-s3c]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.s3c === cs))
    );
    const canvas = $('#s3Svg')._btc || ($('#s3Svg')._btc = new BinaryTreeCanvas($('#s3Svg')));
    canvas.draw(f.tree, { focusIds: f.focus, activeEdgeToIds: f.edges, badges: f.badges });
    $('#s3Dots').innerHTML = microDotsHtml(st, fs.length);
    $('#s3Back').disabled = st === 0;
    $('#s3Go').textContent = st < fs.length - 1
      ? (cs === 'two' ? (st === 0 ? '① 用后继 81 覆写 78' : '② 摘除原后继叶 81') : '执行删除')
      : '重播';
    $('#s3Txt').className = 'formulaReveal' + (st === fs.length - 1 ? ' isOk' : '');
    $('#s3Txt').innerHTML = f.txt;
    $('#s3Inv').innerHTML = inorderHtml(f.tree, f.hits);
  }

  // 屏 4：破局——高度与平衡因子 BF = h(R) - h(L)
  function renderS4() {
    const isUnbal = state.s4Mode === 'unbal';
    // 8 结点合法 AVL 树（同时涵盖 BF = -1, 0, +1），插 2 后在 10 与根 40 处精确触发 BF = -2！
    const n2 = isUnbal ? mkNode(2, null, null, 402) : null;
    const n5 = mkNode(5, n2, null, 405);
    const n10 = mkNode(10, n5, null, 410);
    const n35 = mkNode(35, null, null, 435);
    const n30 = mkNode(30, null, n35, 430);
    const n20 = mkNode(20, n10, n30, 420);
    const n70 = mkNode(70, null, null, 470);
    const n60 = mkNode(60, null, n70, 460);
    const tree = mkNode(40, n20, n60, 440);

    const picked = findPath(tree, state.s4Pick).node || tree;
    const lh = hOf(picked.left);
    const rh = hOf(picked.right);
    const bf = picked.bf;
    const subs = {};
    const badges = {};
    inorderNodes(tree).forEach(nd => {
      subs[nd.id] = `h=${nd.height} BF=${fmtBf(nd.bf)}`;
      if (Math.abs(nd.bf) > 1) badges[nd.id] = `失衡 BF=${fmtBf(nd.bf)}!`;
    });
    if (!badges[picked.id]) badges[picked.id] = `BF = ${rh}−${lh} = ${fmtBf(bf)}`;

    $('#storyEyebrow').textContent = '空树高 0，任意结点必须满足 |BF| ≤ 1；一旦某点触及 ±2 就立刻旋转修复';
    if (!$('#s4Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 560 325" role="img" aria-label="平衡因子检查器"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">破局：高度与平衡因子 BF</h2>` +
        `<p class="promptText">约定空树高度为 0，<b>BF = h(R) − h(L) ∈ {−1, 0, 1}</b>。点树上任意结点核对左右子高。</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-s4m="valid" aria-pressed="${!isUnbal}">合法 AVL（全 |BF|≤1）</button>` +
        `<button class="pillBtn isOrange" data-s4m="unbal" aria-pressed="${isUnbal}">插 2 → 触及 BF=−2 失衡</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s4Rev"></div>` +
        `<div class="invStrip" id="s4Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-s4m]').forEach(b => {
        b.onclick = () => {
          state.s4Mode = b.dataset.s4m;
          state.s4Pick = state.s4Mode === 'unbal' ? 10 : 40;
          renderS4();
        };
      });
    }

    mount.querySelectorAll('[data-s4m]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.s4m === state.s4Mode))
    );
    const canvas = $('#s4Svg')._btc || ($('#s4Svg')._btc = new BinaryTreeCanvas($('#s4Svg')));
    const focusIds = [picked.id];
    if (isUnbal && !focusIds.includes(402)) focusIds.push(402);
    canvas.draw(tree, {
      pickAll: true,
      focusIds,
      activeEdgeToIds: isUnbal ? [420, 410, 405, 402] : [],
      subs,
      badges,
      onNodeClick: (_id, nd) => { state.s4Pick = nd.key; renderS4(); }
    });
    const isBad = Math.abs(bf) > 1;
    $('#s4Rev').className = 'formulaReveal' + (isBad ? '' : ' isOk');
    $('#s4Rev').innerHTML =
      `选中结点 <b>${escapeHtml(picked.key)}</b>：左子高 h(L) = <b>${lh}</b>，右子高 h(R) = <b>${rh}</b> ⇒ ` +
      `<strong>BF = ${rh} − ${lh} = ${fmtBf(bf)}</strong>` +
      (isBad ? '（超出 ±1 临界线，必须旋转修复！）' : '（在 {−1, 0, 1} 内，合法 ✓）');
    $('#s4Inv').innerHTML = isUnbal
      ? '<span>临界失衡：<b class="bad">结点 10 (BF=0−2=−2) 最先破界，根 40 亦跌至 BF=−2！</b></span>'
      : '<span>全树 8 个结点涵盖 BF = −1, 0, +1，最大 |BF| = <b class="ok">1 ≤ 1</b>，全部合法。</span>';
  }

  /* ------------------------------------------------------------------------
     二、四种旋转全慢动作（屏 5–9，全部使用 rAF 实时追踪连线 + T₁..T₄ 守恒核验）
     ------------------------------------------------------------------------ */
  // 屏 5：LL 失衡单右旋（3 步慢放）
  function renderS5() {
    const frames = [
      {
        nodes: [
          { id: 'x', label: '40', col: 'H', x: 350, y: 56, note: 'BF=−2 失衡!', noteBad: true, ring: 'hot' },
          { id: 'y', label: '20', col: 'N', x: 232, y: 132, note: 'BF=−1', notePos: 'left', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 452, y: 146, note: '高 h' },
          { id: 'T1', label: 'T₁', col: 'T', x: 132, y: 234, note: '高 h+1 (新插)', noteBad: true },
          { id: 'T2', label: 'T₂', col: 'T', x: 312, y: 234, note: '夹缝子树 (高 h)', ring: 'hot' }
        ],
        edges: [['x', 'y', 'hot'], ['x', 'T3'], ['y', 'T1'], ['y', 'T2', 'cut']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃　｜　当前整树高：h + 3（比插入前高 1）',
        txt: '<strong>步 1（定位 LL）</strong>：左子树的左侧增高，根 40 跌到 <strong>BF=−2</strong>。盯住夹缝子树 <strong>T₂</strong>（满足 20 &lt; T₂ &lt; 40），看它下一步交接给谁！'
      },
      {
        nodes: [
          { id: 'y', label: '20', col: 'H', x: 270, y: 56, note: '20 提为新根' },
          { id: 'T1', label: 'T₁', col: 'T', x: 148, y: 150, note: '高 h+1' },
          { id: 'x', label: '40', col: 'N', x: 386, y: 136, note: '40 降为右子', notePos: 'right' },
          { id: 'T2', label: 'T₂', col: 'T', x: 312, y: 238, note: '交接给 40 左手!', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 460, y: 238, note: '高 h' }
        ],
        edges: [['y', 'T1'], ['y', 'x', 'hot'], ['x', 'T2', 'hot'], ['x', 'T3']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃（完全不变 ✓）　｜　指针已重接，下一步更新高度与 BF',
        txt: '<strong>步 2（对 40 右旋）</strong>：20 升顶、40 降右，原挂在 20 右手的 <strong>T₂ 平滑交接给 40 左手</strong>（20 &lt; T₂ &lt; 40），有序性丝毫未乱！'
      },
      {
        nodes: [
          { id: 'y', label: '20', col: 'OK', x: 270, y: 56, note: '高 h+2 · BF=0', ring: 'ok' },
          { id: 'T1', label: 'T₁', col: 'T', x: 148, y: 150, note: '高 h+1', ring: 'ok' },
          { id: 'x', label: '40', col: 'N', x: 386, y: 136, note: '高 h+1 · BF=0', notePos: 'right', ring: 'ok' },
          { id: 'T2', label: 'T₂', col: 'T', x: 312, y: 238, note: '高 h', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 460, y: 238, note: '高 h', ring: 'ok' }
        ],
        edges: [['y', 'T1'], ['y', 'x'], ['x', 'T2'], ['x', 'T3']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ ✓　｜　整树高复原 h+3 → h+2 ✓（无需再往上回溯！）',
        txt: '<strong>步 3（重算高度与 BF）</strong>：40 高度 h+1（BF=0），20 高度 h+2（BF=0）——整棵子树高度<strong>精确复原回插入前</strong>，直接收工！'
      }
    ];
    const st = state.s5Step, f = frames[st];
    $('#storyEyebrow').textContent = '记住一条铁律：右旋把左子提上来，左子的右子树 T₂ 顺势交接给旧根左手';
    if (!$('#s5Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 540 315" role="img" aria-label="LL 单右旋慢动作"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">LL 失衡：单右旋与 T₂ 交接</h2>` +
        `<p class="promptText">左侧过重排成左直线（BF=−2, −1），只需对失衡根做一次右旋。</p>` +
        `<div id="s5Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s5Back">← 上一步</button><button class="sketchBtn" id="s5Go"></button></div>` +
        `<div class="formulaReveal" id="s5Txt"></div>` +
        `<div class="invStrip" id="s5Inv"></div>` +
        `</div></div>`;
      $('#s5Back').onclick = () => { if (state.s5Step > 0) { state.s5Step--; renderS5(); } };
      $('#s5Go').onclick = () => { state.s5Step = (state.s5Step + 1) % 3; renderS5(); };
    }
    renderDiagramSvg($('#s5Svg'), f);
    $('#s5Dots').innerHTML = microDotsHtml(st, 3);
    $('#s5Back').disabled = st === 0;
    $('#s5Go').textContent = st === 0 ? '① 右旋提 20 并交接 T₂' : st === 1 ? '② 更新高度与 BF' : '重播';
    $('#s5Txt').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s5Txt').innerHTML = f.txt;
    $('#s5Inv').textContent = f.inv;
  }

  // 屏 6：RR 失衡单左旋（3 步慢放）
  function renderS6() {
    const frames = [
      {
        nodes: [
          { id: 'x', label: '20', col: 'H', x: 190, y: 56, note: 'BF=+2 失衡!', noteBad: true, ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 88, y: 146, note: '高 h' },
          { id: 'y', label: '40', col: 'N', x: 308, y: 132, note: 'BF=+1', notePos: 'right', ring: 'hot' },
          { id: 'T2', label: 'T₂', col: 'T', x: 228, y: 234, note: '夹缝子树 (高 h)', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 408, y: 234, note: '高 h+1 (新插)', noteBad: true }
        ],
        edges: [['x', 'T1'], ['x', 'y', 'hot'], ['y', 'T2', 'cut'], ['y', 'T3']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃　｜　当前整树高：h + 3',
        txt: '<strong>步 1（定位 RR）</strong>：右子树的右侧增高，根 20 升到 <strong>BF=+2</strong>。盯住夹缝子树 <strong>T₂</strong>（20 &lt; T₂ &lt; 40），它是左旋时唯一要换爹的子树。'
      },
      {
        nodes: [
          { id: 'y', label: '40', col: 'H', x: 270, y: 56, note: '40 提为新根' },
          { id: 'x', label: '20', col: 'N', x: 154, y: 136, note: '20 降为左子', notePos: 'left' },
          { id: 'T3', label: 'T₃', col: 'T', x: 392, y: 150, note: '高 h+1' },
          { id: 'T1', label: 'T₁', col: 'T', x: 80, y: 238, note: '高 h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 228, y: 238, note: '交接给 20 右手!', ring: 'hot' }
        ],
        edges: [['y', 'x', 'hot'], ['y', 'T3'], ['x', 'T1'], ['x', 'T2', 'hot']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃（完全不变 ✓）　｜　下一步更新全部高度与 BF',
        txt: '<strong>步 2（对 20 左旋）</strong>：40 提上来当根，20 落到左边，原 40 左手的 <strong>T₂ 顺势交接给旧根 20 右手</strong>，BST 序 100% 守恒！'
      },
      {
        nodes: [
          { id: 'y', label: '40', col: 'OK', x: 270, y: 56, note: '高 h+2 · BF=0', ring: 'ok' },
          { id: 'x', label: '20', col: 'N', x: 154, y: 136, note: '高 h+1 · BF=0', notePos: 'left', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 392, y: 150, note: '高 h+1', ring: 'ok' },
          { id: 'T1', label: 'T₁', col: 'T', x: 80, y: 238, note: '高 h', ring: 'ok' },
          { id: 'T2', label: 'T₂', col: 'T', x: 228, y: 238, note: '高 h', ring: 'ok' }
        ],
        edges: [['y', 'x'], ['y', 'T3'], ['x', 'T1'], ['x', 'T2']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ ✓　｜　整树高复原 h+3 → h+2 ✓（停止回溯！）',
        txt: '<strong>步 3（重算高度与 BF）</strong>：20 与 40 双双归零（BF=0），整棵子树高度从 h+3 精准降回 h+2，升序单链克星！'
      }
    ];
    const st = state.s6Step, f = frames[st];
    $('#storyEyebrow').textContent = 'RR 与 LL 严格镜像：升序插 10→20→30 时正是靠左旋瞬间压扁高度';
    if (!$('#s6Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s6Svg" viewBox="0 0 540 315" role="img" aria-label="RR 单左旋慢动作"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">RR 失衡：单左旋与 T₂ 交接</h2>` +
        `<p class="promptText">右侧过重排成右直线（BF=+2, +1），对称执行一次单左旋即可复原。</p>` +
        `<div id="s6Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s6Back">← 上一步</button><button class="sketchBtn" id="s6Go"></button></div>` +
        `<div class="formulaReveal" id="s6Txt"></div>` +
        `<div class="invStrip" id="s6Inv"></div>` +
        `</div></div>`;
      $('#s6Back').onclick = () => { if (state.s6Step > 0) { state.s6Step--; renderS6(); } };
      $('#s6Go').onclick = () => { state.s6Step = (state.s6Step + 1) % 3; renderS6(); };
    }
    renderDiagramSvg($('#s6Svg'), f);
    $('#s6Dots').innerHTML = microDotsHtml(st, 3);
    $('#s6Back').disabled = st === 0;
    $('#s6Go').textContent = st === 0 ? '① 左旋提 40 并交接 T₂' : st === 1 ? '② 更新高度与 BF' : '重播';
    $('#s6Txt').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s6Txt').innerHTML = f.txt;
    $('#s6Inv').textContent = f.inv;
  }

  // 屏 7：LR 失衡双旋（6 步慢放：初始 → 直接右旋反例 → 撤销右旋恢复原 LR 折线 → 左旋 20 拉直 → 右旋 60 → 高度 BF 复原）
  function renderS7() {
    const frames = [
      {
        nodes: [
          { id: 'z', label: '60', col: 'H', x: 370, y: 48, note: 'BF=−2 (左折)', noteBad: true, ring: 'hot' },
          { id: 'x', label: '20', col: 'N', x: 190, y: 122, note: 'BF=+1 (右拐)', notePos: 'left', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 472, y: 136, note: '高 h' },
          { id: 'T1', label: 'T₁', col: 'T', x: 108, y: 214, note: '高 h' },
          { id: 'y', label: '40', col: 'H', x: 282, y: 198, note: '高 h+1', notePos: 'right', ring: 'hot' },
          { id: 'T2', label: 'T₂', col: 'T', x: 224, y: 276, note: '高 h (新插)', noteBad: true },
          { id: 'T3', label: 'T₃', col: 'T', x: 340, y: 276, note: '高 h−1' }
        ],
        edges: [['z', 'x', 'hot'], ['z', 'T4'], ['x', 'T1'], ['x', 'y', 'hot'], ['y', 'T2'], ['y', 'T3']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄　｜　60→20→40 呈“之”字折线',
        txt: '<strong>初始 LR 折线</strong>：根 60 的 BF=−2，左子 20 的 BF=+1（异号）。先试着直接对 60 右旋，看看为什么行不通！'
      },
      {
        nodes: [
          { id: 'x', label: '20', col: 'H', x: 186, y: 48, note: 'BF=+2 依然失衡!', noteBad: true, ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 96, y: 142, note: '高 h' },
          { id: 'z', label: '60', col: 'N', x: 362, y: 122, note: '高 h+2 · BF=−1', notePos: 'right' },
          { id: 'y', label: '40', col: 'H', x: 270, y: 198, note: '40 仍卡在中间!', notePos: 'left', noteBad: true, ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 214, note: '高 h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 212, y: 276, note: '高 h' },
          { id: 'T3', label: 'T₃', col: 'T', x: 328, y: 276, note: '高 h−1' }
        ],
        edges: [['x', 'T1'], ['x', 'z', 'hot'], ['z', 'y', 'hot'], ['z', 'T4'], ['y', 'T2'], ['y', 'T3']],
        inv: '反例结论：直接右旋只是把 LR 翻成镜像 RL，根 20 仍 BF = (h+2) − h = +2！',
        txt: '<strong>为何直接右旋不合法？</strong>高 h+1 的中间子树 40 被交给了 60 左手，右侧高 h+2、左侧仅高 h——<strong>20 立刻变成 BF=+2 依旧失衡</strong>！先把这步失败的右旋撤销、恢复原状！'
      },
      {
        nodes: [
          { id: 'z', label: '60', col: 'N', x: 370, y: 48, note: '已恢复原状 · BF=−2', noteBad: true },
          { id: 'x', label: '20', col: 'H', x: 190, y: 122, note: '改对 20 先左旋!', notePos: 'left', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 472, y: 136, note: '高 h' },
          { id: 'T1', label: 'T₁', col: 'T', x: 108, y: 214, note: '高 h' },
          { id: 'y', label: '40', col: 'H', x: 282, y: 198, note: '准备提上来', notePos: 'right', ring: 'hot' },
          { id: 'T2', label: 'T₂', col: 'T', x: 224, y: 276, note: '将交接给 20 右手', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 340, y: 276, note: '高 h−1' }
        ],
        edges: [['z', 'x'], ['z', 'T4'], ['x', 'T1'], ['x', 'y', 'hot'], ['y', 'T2', 'cut'], ['y', 'T3']],
        inv: '已撤销反例右旋，恢复原始 LR 折线　｜　接下来盯住 20→40 与虚线边 T₂，先对 20 左旋！',
        txt: '<strong>撤销右旋，恢复原始 LR 折线</strong>：反例验证完毕，树已完整退回初始折线。现在改用正解——从左子 <strong>20</strong> 下手，先对 <strong>20 左旋</strong>把折线拉直！'
      },
      {
        nodes: [
          { id: 'z', label: '60', col: 'H', x: 370, y: 48, note: 'BF=−2 (已成 LL!)', noteBad: true },
          { id: 'y', label: '40', col: 'H', x: 250, y: 122, note: '40 拉直', notePos: 'top', noteDy: -34, ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 472, y: 136, note: '高 h' },
          { id: 'x', label: '20', col: 'N', x: 148, y: 198, note: '20 退左下', notePos: 'left' },
          { id: 'T3', label: 'T₃', col: 'T', x: 332, y: 214, note: '高 h−1', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 90, y: 276, note: '高 h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 206, y: 276, note: '交接给 20 右手!', ring: 'hot' }
        ],
        edges: [['z', 'y', 'hot'], ['z', 'T4'], ['y', 'x', 'hot'], ['y', 'T3', 'cut'], ['x', 'T1'], ['x', 'T2', 'hot']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄ ✓　｜　60→40→20 已变成标准 LL 直线！',
        txt: '<strong>正解步 1（对左子 20 左旋拉直）</strong>：40 升到 20 的位置，<strong>T₂ 交接给 20 右手</strong>，折线被拉直成 LL！现在盯住 T₃，下一步对 60 右旋！'
      },
      {
        nodes: [
          { id: 'y', label: '40', col: 'H', x: 280, y: 52, note: '中键 40 登顶!' },
          { id: 'x', label: '20', col: 'N', x: 160, y: 138, note: '20 在左', notePos: 'left' },
          { id: 'z', label: '60', col: 'N', x: 400, y: 138, note: '60 降右', notePos: 'right' },
          { id: 'T1', label: 'T₁', col: 'T', x: 96, y: 242, note: '高 h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 220, y: 242, note: '高 h' },
          { id: 'T3', label: 'T₃', col: 'T', x: 340, y: 242, note: '交接给 60 左手!', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 464, y: 242, note: '高 h' }
        ],
        edges: [['y', 'x', 'hot'], ['y', 'z', 'hot'], ['x', 'T1'], ['x', 'T2'], ['z', 'T3', 'hot'], ['z', 'T4']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄（丝毫不乱 ✓）',
        txt: '<strong>正解步 2（对根 60 右旋）</strong>：中键 40 升顶、60 降右，<strong>T₃ 交接给 60 左手</strong>。接下来重算全部高度与 BF！'
      },
      {
        nodes: [
          { id: 'y', label: '40', col: 'OK', x: 280, y: 52, note: '高 h+2 · BF=0', ring: 'ok' },
          { id: 'x', label: '20', col: 'N', x: 160, y: 138, note: '高 h+1 · BF=0', notePos: 'left', ring: 'ok' },
          { id: 'z', label: '60', col: 'N', x: 400, y: 138, note: '高 h+1 · BF=+1', notePos: 'right', ring: 'ok' },
          { id: 'T1', label: 'T₁', col: 'T', x: 96, y: 242, note: '高 h', ring: 'ok' },
          { id: 'T2', label: 'T₂', col: 'T', x: 220, y: 242, note: '高 h', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 340, y: 242, note: '高 h−1', ring: 'ok' },
          { id: 'T4', label: 'T₄', col: 'T', x: 464, y: 242, note: '高 h', ring: 'ok' }
        ],
        edges: [['y', 'x'], ['y', 'z'], ['x', 'T1'], ['x', 'T2'], ['z', 'T3'], ['z', 'T4']],
        inv: '全树 |BF| ≤ 1 ✓　｜　整树高复原 h+3 → h+2 ✓（若 40 本身是新叶则三者 BF 全归 0）',
        txt: '<strong>正解步 3（高度与 BF 复原）</strong>：新根 40 归零（BF=0），左右两翼均降为 h+1，整棵子树恢复高度 h+2，无需继续上溯！'
      }
    ];
    const st = state.s7Step, f = frames[st];
    $('#storyEyebrow').textContent = 'LR 双旋绝不是背口诀：先左旋把内侧折线拉直成 LL，再右旋把中键送上根';
    if (!$('#s7Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s7Svg" viewBox="0 0 560 330" role="img" aria-label="LR 双旋慢动作"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">LR 失衡：先左旋拉直再右旋</h2>` +
        `<p class="promptText">先看为什么直接对 60 右旋行不通，再撤销恢复原折线，分两步单旋盯紧 T₂ 与 T₃ 交接。</p>` +
        `<div id="s7Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s7Back">← 上一步</button><button class="sketchBtn" id="s7Go"></button></div>` +
        `<div class="formulaReveal" id="s7Txt"></div>` +
        `<div class="invStrip" id="s7Inv"></div>` +
        `</div></div>`;
      $('#s7Back').onclick = () => { if (state.s7Step > 0) { state.s7Step--; renderS7(); } };
      $('#s7Go').onclick = () => { state.s7Step = (state.s7Step + 1) % 6; renderS7(); };
    }
    renderDiagramSvg($('#s7Svg'), f);
    $('#s7Dots').innerHTML = microDotsHtml(st, 6);
    $('#s7Back').disabled = st === 0;
    $('#s7Go').textContent = [
      '① 试试直接对 60 右旋（反例）',
      '② 撤销右旋，恢复原始 LR 折线',
      '③ 正解步 1：对 20 左旋拉直',
      '④ 正解步 2：再对 60 右旋',
      '⑤ 重算全部高度与 BF',
      '重播'
    ][st];
    $('#s7Txt').className = 'formulaReveal' + (st === 5 ? ' isOk' : '');
    $('#s7Txt').innerHTML = f.txt;
    $('#s7Inv').textContent = f.inv;
  }

  // 屏 8：RL 失衡双旋（4 步慢放）
  function renderS8() {
    const frames = [
      {
        nodes: [
          { id: 'z', label: '20', col: 'H', x: 190, y: 48, note: 'BF=+2 (右折)', noteBad: true, ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 88, y: 136, note: '高 h' },
          { id: 'x', label: '60', col: 'N', x: 370, y: 122, note: 'BF=−1 (左拐)', notePos: 'right', ring: 'hot' },
          { id: 'y', label: '40', col: 'H', x: 278, y: 198, note: '高 h+1', notePos: 'left', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 452, y: 214, note: '高 h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 220, y: 276, note: '高 h−1' },
          { id: 'T3', label: 'T₃', col: 'T', x: 336, y: 276, note: '高 h (新插)', noteBad: true, ring: 'hot' }
        ],
        edges: [['z', 'T1'], ['z', 'x', 'hot'], ['x', 'y', 'hot'], ['x', 'T4'], ['y', 'T2'], ['y', 'T3', 'cut']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄　｜　20→60→40 呈右左折线',
        txt: '<strong>步 1（定位 RL）</strong>：根 20 的 BF=+2，右子 60 的 BF=−1（异号）。直接左旋 20 会翻成对称的 LR 失衡；先对右子 <strong>60 右旋</strong>拉直，盯住 <strong>T₃</strong>！'
      },
      {
        nodes: [
          { id: 'z', label: '20', col: 'H', x: 190, y: 48, note: 'BF=+2 (已成 RR!)', noteBad: true },
          { id: 'T1', label: 'T₁', col: 'T', x: 88, y: 136, note: '高 h' },
          { id: 'y', label: '40', col: 'H', x: 310, y: 122, note: '40 拉直', notePos: 'top', noteDy: -34, ring: 'hot' },
          { id: 'T2', label: 'T₂', col: 'T', x: 228, y: 214, note: '高 h−1', ring: 'hot' },
          { id: 'x', label: '60', col: 'N', x: 412, y: 198, note: '60 退右下', notePos: 'right' },
          { id: 'T3', label: 'T₃', col: 'T', x: 354, y: 276, note: '交接给 60 左手!', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 470, y: 276, note: '高 h' }
        ],
        edges: [['z', 'T1'], ['z', 'y', 'hot'], ['y', 'T2', 'cut'], ['y', 'x', 'hot'], ['x', 'T3', 'hot'], ['x', 'T4']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄ ✓　｜　20→40→60 已拉直成 RR！',
        txt: '<strong>步 2（对右子 60 右旋拉直）</strong>：40 取代 60 的位置，<strong>T₃ 交接给 60 左手</strong>。接下来对根 20 左旋，盯住 <strong>T₂</strong>！'
      },
      {
        nodes: [
          { id: 'y', label: '40', col: 'H', x: 280, y: 52, note: '中键 40 登顶!' },
          { id: 'z', label: '20', col: 'N', x: 160, y: 138, note: '20 降左', notePos: 'left' },
          { id: 'x', label: '60', col: 'N', x: 400, y: 138, note: '60 在右', notePos: 'right' },
          { id: 'T1', label: 'T₁', col: 'T', x: 96, y: 242, note: '高 h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 220, y: 242, note: '交接给 20 右手!', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 340, y: 242, note: '高 h' },
          { id: 'T4', label: 'T₄', col: 'T', x: 464, y: 242, note: '高 h' }
        ],
        edges: [['y', 'z', 'hot'], ['y', 'x', 'hot'], ['z', 'T1'], ['z', 'T2', 'hot'], ['x', 'T3'], ['x', 'T4']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄（完全守恒 ✓）',
        txt: '<strong>步 3（对根 20 左旋）</strong>：中键 40 登顶，20 退到左下，<strong>T₂ 顺势交接给 20 右手</strong>。'
      },
      {
        nodes: [
          { id: 'y', label: '40', col: 'OK', x: 280, y: 52, note: '高 h+2 · BF=0', ring: 'ok' },
          { id: 'z', label: '20', col: 'N', x: 160, y: 138, note: '高 h+1 · BF=−1', notePos: 'left', ring: 'ok' },
          { id: 'x', label: '60', col: 'N', x: 400, y: 138, note: '高 h+1 · BF=0', notePos: 'right', ring: 'ok' },
          { id: 'T1', label: 'T₁', col: 'T', x: 96, y: 242, note: '高 h', ring: 'ok' },
          { id: 'T2', label: 'T₂', col: 'T', x: 220, y: 242, note: '高 h−1', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 340, y: 242, note: '高 h', ring: 'ok' },
          { id: 'T4', label: 'T₄', col: 'T', x: 464, y: 242, note: '高 h', ring: 'ok' }
        ],
        edges: [['y', 'z'], ['y', 'x'], ['z', 'T1'], ['z', 'T2'], ['x', 'T3'], ['x', 'T4']],
        inv: '全树 |BF| ≤ 1 ✓　｜　整树高复原 h+3 → h+2 ✓（插入一次至多 1 次单旋或双旋！）',
        txt: '<strong>步 4（重算高度与 BF）</strong>：40 的 BF=0，20 的 BF=−1，60 的 BF=0，高度精确降回 h+2。四种旋转全部打通！'
      }
    ];
    const st = state.s8Step, f = frames[st];
    $('#storyEyebrow').textContent = 'RL 与 LR 完全镜像：右旋右子交接 T₃ 拉直，左旋根交接 T₂ 完工';
    if (!$('#s8Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s8Svg" viewBox="0 0 560 330" role="img" aria-label="RL 双旋慢动作"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">RL 失衡：先右旋拉直再左旋</h2>` +
        `<p class="promptText">与 LR 严格镜像：先把右折线拉直为 RR，再对根做一次左旋送中键上顶。</p>` +
        `<div id="s8Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s8Back">← 上一步</button><button class="sketchBtn" id="s8Go"></button></div>` +
        `<div class="formulaReveal" id="s8Txt"></div>` +
        `<div class="invStrip" id="s8Inv"></div>` +
        `</div></div>`;
      $('#s8Back').onclick = () => { if (state.s8Step > 0) { state.s8Step--; renderS8(); } };
      $('#s8Go').onclick = () => { state.s8Step = (state.s8Step + 1) % 4; renderS8(); };
    }
    renderDiagramSvg($('#s8Svg'), f);
    $('#s8Dots').innerHTML = microDotsHtml(st, 4);
    $('#s8Back').disabled = st === 0;
    $('#s8Go').textContent = ['① 对 60 右旋拉直', '② 对 20 左旋', '③ 更新高度与 BF', '重播'][st];
    $('#s8Txt').className = 'formulaReveal' + (st === 3 ? ' isOk' : '');
    $('#s8Txt').innerHTML = f.txt;
    $('#s8Inv').textContent = f.inv;
  }

  // 屏 9：经典插入连环演练（10→20→30(RR)→25→28(LR) 逐微步 + 可切课件 9 键原序列）
  function buildInsertFrames(seq) {
    // 把一个插入序列预编译为逐微步帧（插入落叶 → 遇双旋先转子 → 再转根），所有节点共用稳定 key-based ID
    const frames = [];
    let root = null;
    const idOf = k => 900 + k;

    function insRaw(nd, key) {
      if (!nd) return mkNode(key, null, null, idOf(key));
      if (key < nd.key) nd.left = insRaw(nd.left, key);
      else if (key > nd.key) nd.right = insRaw(nd.right, key);
      recalcNode(nd);
      return nd;
    }
    function findDeepestBad(nd) {
      if (!nd) return null;
      return findDeepestBad(nd.left) || findDeepestBad(nd.right) || (Math.abs(nd.bf) > 1 ? nd : null);
    }
    function applySubRot(nd, pivotKey, dir) {
      if (!nd) return null;
      if (nd.key === pivotKey) {
        if (dir === 'L_left') nd.left = rotateLeft(nd.left);
        else if (dir === 'R_right') nd.right = rotateRight(nd.right);
        else if (dir === 'R') nd = rotateRight(nd);
        else if (dir === 'L') nd = rotateLeft(nd);
        recalcNode(nd);
        return nd;
      }
      if (pivotKey < nd.key) nd.left = applySubRot(nd.left, pivotKey, dir);
      else nd.right = applySubRot(nd.right, pivotKey, dir);
      recalcNode(nd);
      return nd;
    }

    frames.push({
      tree: null, seqDone: 0, focus: [], badges: {}, ok: false,
      txt: `空树就绪：按序插入 <b>${seq.join(' → ')}</b>，一步一动看 AVL 如何自动锁死树高。`
    });

    seq.forEach((k, idx) => {
      root = insRaw(root, k);
      const bad = findDeepestBad(root);
      if (!bad) {
        frames.push({
          tree: cloneTree(root), seqDone: idx + 1, focus: [idOf(k)], badges: { [idOf(k)]: `插入 ${k} ✓` }, ok: true,
          txt: `<strong>插入 ${k}</strong>：沿路径更新 BF 后全树 |BF|≤1，无需旋转（当前树高 ${hOf(root)}）。`
        });
      } else {
        const isLL = bad.bf < -1 && bad.left.bf <= 0;
        const isLR = bad.bf < -1 && bad.left.bf > 0;
        const isRR = bad.bf > 1 && bad.right.bf >= 0;
        const type = isLL ? 'LL 右单旋' : isLR ? 'LR 左右双旋' : isRR ? 'RR 左单旋' : 'RL 右左双旋';
        frames.push({
          tree: cloneTree(root), seqDone: idx + 1, focus: [bad.id, idOf(k)],
          badges: { [bad.id]: `BF=${fmtBf(bad.bf)} (${type.slice(0, 2)})` }, ok: false,
          txt: `<strong>插入 ${k} 触发失衡！</strong>回溯到 <b>${bad.key}</b> 时 BF=${fmtBf(bad.bf)}，准备执行 <strong>${type}</strong>。`
        });
        if (isLL) {
          root = applySubRot(root, bad.key, 'R');
          frames.push({
            tree: cloneTree(root), seqDone: idx + 1, focus: [idOf(k)], badges: {}, ok: true,
            txt: `<strong>执行 LL 右单旋（轴 ${bad.key}）</strong>：高度立刻复原为 ${hOf(root)}，全树平衡 ✓`
          });
        } else if (isRR) {
          root = applySubRot(root, bad.key, 'L');
          frames.push({
            tree: cloneTree(root), seqDone: idx + 1, focus: [idOf(k)], badges: {}, ok: true,
            txt: `<strong>执行 RR 左单旋（轴 ${bad.key}）</strong>：高度立刻复原为 ${hOf(root)}，全树平衡 ✓`
          });
        } else if (isLR) {
          const childK = bad.left.key;
          root = applySubRot(root, bad.key, 'L_left');
          frames.push({
            tree: cloneTree(root), seqDone: idx + 1, focus: [bad.id], badges: { [bad.id]: '已拉直成 LL' }, ok: false,
            txt: `<strong>LR 步 1（左旋左子 ${childK}）</strong>：把折线拉直成 LL，下一步对 ${bad.key} 右旋。`
          });
          root = applySubRot(root, bad.key, 'R');
          frames.push({
            tree: cloneTree(root), seqDone: idx + 1, focus: [idOf(k)], badges: {}, ok: true,
            txt: `<strong>LR 步 2（右旋根 ${bad.key}）</strong>：双旋完工，高度锁死在 ${hOf(root)}，全树平衡 ✓`
          });
        } else {
          const childK = bad.right.key;
          root = applySubRot(root, bad.key, 'R_right');
          frames.push({
            tree: cloneTree(root), seqDone: idx + 1, focus: [bad.id], badges: { [bad.id]: '已拉直成 RR' }, ok: false,
            txt: `<strong>RL 步 1（右旋右子 ${childK}）</strong>：把折线拉直成 RR，下一步对 ${bad.key} 左旋。`
          });
          root = applySubRot(root, bad.key, 'L');
          frames.push({
            tree: cloneTree(root), seqDone: idx + 1, focus: [idOf(k)], badges: {}, ok: true,
            txt: `<strong>RL 步 2（左旋根 ${bad.key}）</strong>：双旋完工，高度锁死在 ${hOf(root)}，全树平衡 ✓`
          });
        }
      }
    });
    return frames;
  }

  const S9_SHORT_SEQ = [10, 20, 30, 25, 28];
  const S9_SLIDE_SEQ = [16, 3, 7, 11, 9, 26, 18, 14, 15];
  let s9CacheShort = null, s9CacheSlide = null;

  function renderS9() {
    const isShort = state.s9Preset === 'short';
    const seq = isShort ? S9_SHORT_SEQ : S9_SLIDE_SEQ;
    const frames = isShort
      ? (s9CacheShort || (s9CacheShort = buildInsertFrames(S9_SHORT_SEQ)))
      : (s9CacheSlide || (s9CacheSlide = buildInsertFrames(S9_SLIDE_SEQ)));
    const st = Math.min(state.s9Step, frames.length - 1);
    const f = frames[st];
    const subs = {};
    inorderNodes(f.tree).forEach(nd => { subs[nd.id] = `BF=${fmtBf(nd.bf)}`; });

    $('#storyEyebrow').textContent = '每插一个键至多做 1 次单旋或双旋，树高被牢牢锁死在 O(log n)';
    if (!$('#s9Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s9Svg" viewBox="0 0 560 320" role="img" aria-label="AVL 插入连环演练"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">经典插入连环演练：锁死树高</h2>` +
        `<p class="promptText">逐帧慢动作走完插入序列，遇双旋也分两步单旋，绝不瞬移。</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn isOrange" data-s9p="short" aria-pressed="${isShort}">精简 5 键 (RR+LR)</button>` +
        `<button class="pillBtn" data-s9p="slide" aria-pressed="${!isShort}">课件 9 键 (四旋全遇)</button>` +
        `</div>` +
        `<div class="seqTrack" id="s9Seq"></div>` +
        `<div id="s9Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s9Back">← 上一步</button><button class="sketchBtn" id="s9Go"></button><button class="back" id="s9End">直达终态</button></div>` +
        `<div class="formulaReveal" id="s9Txt"></div>` +
        `<div class="invStrip" id="s9Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-s9p]').forEach(b => {
        b.onclick = () => { state.s9Preset = b.dataset.s9p; state.s9Step = 0; renderS9(); };
      });
      $('#s9Back').onclick = () => {
        if (state.s9Step > 0) { state.s9Step--; renderS9(); }
      };
      $('#s9Go').onclick = () => {
        const curFrames = state.s9Preset === 'short' ? s9CacheShort : s9CacheSlide;
        state.s9Step = (state.s9Step + 1) % curFrames.length;
        renderS9();
      };
      $('#s9End').onclick = () => {
        const curFrames = state.s9Preset === 'short' ? s9CacheShort : s9CacheSlide;
        state.s9Step = curFrames.length - 1;
        renderS9();
      };
    }

    mount.querySelectorAll('[data-s9p]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.s9p === state.s9Preset))
    );
    const canvas = $('#s9Svg')._btc || ($('#s9Svg')._btc = new BinaryTreeCanvas($('#s9Svg')));
    canvas.draw(f.tree, { focusIds: f.focus, subs, badges: f.badges, emptyText: '点右侧「下一步」开始插入第 1 个键' });
    $('#s9Seq').innerHTML = '<span>序列：</span>' + seq.map((v, i) =>
      `<span class="seqChip ${i < f.seqDone ? 'isDone' : ''} ${i === f.seqDone ? 'isNow' : ''}">${v}</span>`
    ).join('');
    $('#s9Dots').innerHTML = microDotsHtml(st, frames.length);
    $('#s9Back').disabled = st === 0;
    $('#s9Go').textContent = st < frames.length - 1 ? '下一步慢放' : '重头演练';
    $('#s9Txt').className = 'formulaReveal' + (f.ok ? ' isOk' : '');
    $('#s9Txt').innerHTML = f.txt;
    $('#s9Inv').innerHTML =
      `<span>已插 <b>${f.seqDone} / ${seq.length}</b></span>` +
      `<span>当前树高 <b class="ok">${hOf(f.tree)}</b></span>` +
      `<span>状态：<b class="${f.ok || st === 0 ? 'ok' : 'bad'}">${st === 0 ? '就绪' : f.ok ? '全树 |BF|≤1 ✓' : '待旋转修复'}</b></span>`;
  }

  /* ------------------------------------------------------------------------
     三、删除连环回溯、作业拓展单旋变形与万步实测（屏 10–12）
     ------------------------------------------------------------------------ */
  // 屏 10：删除为何可能一路连环旋转？
  function renderS10() {
    function buildS10Frame(step) {
      let r = buildDoubleDelTree();
      if (step === 0) {
        return {
          tree: r, focus: [1015], badges: { 1015: '待删叶', 1017: 'h=3 BF=+1', 1013: 'h=5 BF=−1' }, ok: true,
          txt: '这是 12 结点最小 Fibonacci AVL 树（高 5）。盯住 <b>17 (高 3)</b> 与根 <b>13 (BF=−1)</b>，点下一步删掉叶结点 15！'
        };
      }
      r = bstDelete(r, 15).root;
      if (step === 1) {
        return {
          tree: r, focus: [1017], badges: { 1017: '第 1 处失衡 BF=+2!' }, ok: false,
          txt: '<strong>步 1（删叶 15）</strong>：17 左空右高 2，变为 <strong>BF=+2</strong>（且右子 19 同号 BF=+1），必须先对 17 执行第 1 次左单旋！'
        };
      }
      r.right = rotateLeft(r.right);
      recalcAll(r);
      if (step === 2) {
        return {
          tree: r, focus: [1013, 1019], badges: { 1019: '右子树高 3→2!', 1013: '第 2 处失衡 BF=−2!' }, ok: false,
          txt: '<strong>步 2（第 1 旋刚修完，高度跌了 1 层！）</strong>：17 左旋后虽然局部 BF 归零，但右子树高从 <strong>3 跌到 2</strong>——立刻把根 13 拖进 <strong>BF=−2</strong>，被迫再转！'
        };
      }
      r = rotateRight(r);
      recalcAll(r);
      return {
        tree: r, focus: [1008], badges: { 1008: '第 2 旋完成 (高 5→4)' }, ok: true,
        txt: '<strong>步 3（第 2 旋收工）</strong>：根 13 被迫再做 LL 右旋。删一个叶连转 2 次；树高为 h 时最坏一路连转 <strong>O(log n)</strong> 次——这正是第 04 讲红黑树要解决的痛点！'
      };
    }

    const st = state.s10Step;
    const f = buildS10Frame(st);
    const subs = {};
    inorderNodes(f.tree).forEach(nd => { subs[nd.id] = `h=${nd.height} BF=${fmtBf(nd.bf)}`; });

    $('#storyEyebrow').textContent = '插入旋转必复原高度故 ≤1 次；删除旋转后子树高度仍可能跌 1 层，继续触发祖先失衡';
    if (!$('#s10Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s10Svg" viewBox="0 0 580 325" role="img" aria-label="AVL 删除连环旋转反例"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">删除为何会一路连环旋转？</h2>` +
        `<p class="promptText">与插入不同：删除旋转修好局部后，子树高度仍可能跌 1 层，把失衡继续传给祖父。</p>` +
        `<div id="s10Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s10Back">← 上一步</button><button class="sketchBtn" id="s10Go"></button></div>` +
        `<div class="formulaReveal" id="s10Txt"></div>` +
        `<div class="invStrip" id="s10Inv"></div>` +
        `</div></div>`;
      $('#s10Back').onclick = () => { if (state.s10Step > 0) { state.s10Step--; renderS10(); } };
      $('#s10Go').onclick = () => { state.s10Step = (state.s10Step + 1) % 4; renderS10(); };
    }

    const canvas = $('#s10Svg')._btc || ($('#s10Svg')._btc = new BinaryTreeCanvas($('#s10Svg')));
    canvas.draw(f.tree, { focusIds: f.focus, subs, badges: f.badges });
    $('#s10Dots').innerHTML = microDotsHtml(st, 4);
    $('#s10Back').disabled = st === 0;
    $('#s10Go').textContent = ['① 删除叶结点 15', '② 对 17 第 1 旋 (RR)', '③ 对根 13 第 2 旋 (LL)', '重播'][st];
    $('#s10Txt').className = 'formulaReveal' + (st === 3 ? ' isOk' : '');
    $('#s10Txt').innerHTML = f.txt;
    $('#s10Inv').innerHTML =
      `<span>整树高度 <b>${hOf(f.tree)}</b></span>` +
      `<span>已触发旋转 <b class="${st >= 2 ? 'bad' : ''}">${st < 2 ? 0 : st - 1}</b> 次</span>` +
      `<span>最坏删除旋转：<b>O(log n)</b>（伏笔 → 第 04 讲红黑树）</span>`;
  }

  // 屏 11：作业拓展 —— 任意同键 BST 可通过单旋互相变形（三幕：T_A 右旋成链 → 现场把 T_B 右旋拆链记下录像 → 倒放录像改成左旋还原 T_B）
  function renderS11() {
    // 起始树 T_A: 30( 20(10, null), 40(null, 50) )
    // 目标树 T_B: 40( 20(10, 30), 50 )
    function mkStart() {
      const n10 = mkNode(10, null, null, 1110);
      const n20 = mkNode(20, n10, null, 1120);
      const n50 = mkNode(50, null, null, 1150);
      const n40 = mkNode(40, null, n50, 1140);
      return mkNode(30, n20, n40, 1130);
    }
    function mkTarget() {
      const n10 = mkNode(10, null, null, 1210);
      const n30 = mkNode(30, null, null, 1230);
      const n20 = mkNode(20, n10, n30, 1220);
      const n50 = mkNode(50, null, null, 1250);
      return mkNode(40, n20, n50, 1240);
    }

    function buildStep(st) {
      let cur = mkStart();
      let tgt = mkTarget();

      // 第一幕（步 0..2）：把起始树 T_A 右旋拉成唯一右单链
      if (st === 0) {
        return {
          cur, curFocus: [1130], curBadge: { 1130: '有左子 → 右旋' },
          tgt, tgtFocus: [], tgtEdges: [], tgtBadge: {},
          leftCap: '① 起始树 T<sub>A</sub>（准备右旋成链）',
          rightCap: '目标树 T<sub>B</sub>（蓝图）',
          txt: '<strong>起点（T<sub>A</sub> → T<sub>B</sub>）</strong>：两棵树键集同为 {10,20,30,40,50}。<strong>第一幕</strong>：只要右脊柱上有左孩子就做右旋，先把左图 T<sub>A</sub> 拉成唯一右单链！'
        };
      }
      cur = rotateRight(cur); // 20(10, 30(null, 40(null, 50)))
      if (st === 1) {
        return {
          cur, curFocus: [1120], curBadge: { 1120: '还有左子 10 → 再右旋' },
          tgt, tgtFocus: [], tgtEdges: [], tgtBadge: {},
          leftCap: '① T<sub>A</sub> 拉链中（已右旋 1 次）',
          rightCap: '目标树 T<sub>B</sub>（蓝图）',
          txt: '<strong>第一幕 · 步 1（右旋 30）</strong>：20 升根，右链上已有 30→40→50；根 20 还有左子 10，继续右旋一次！'
        };
      }
      cur = rotateRight(cur); // 10 -> 20 -> 30 -> 40 -> 50
      if (st === 2) {
        return {
          cur, curFocus: [1110], curBadge: { 1110: '唯一右单链 ✓' },
          tgt, tgtFocus: [1240], tgtEdges: [1220], tgtBadge: { 1240: '下一步：拆目标树找逆序！' },
          leftCap: '① T<sub>A</sub> 已拉成唯一右单链 ✓',
          rightCap: '② 下一步：在右图拆 T<sub>B</sub> 找左旋选点',
          txt: '<strong>第一幕完成！关键问题：怎么知道接下来要左旋哪几个点才能变出 T<sub>B</sub>？</strong>诀窍极简单：既然单旋可逆，我们先在<strong>右图把 T<sub>B</sub> 也右旋拆成右链</strong>，记下每一步，等会儿<strong>倒序改左旋</strong>即可！'
        };
      }

      // 第二幕（步 3..5）：左图停在右单链，右图实地演示如何把 T_B 右旋拆成同一条右单链（A → B → C）
      if (st === 3) {
        tgt = rotateRight(tgt); // A: 右旋 40（提左子 20）→ 20(10, 40(30, 50))
        return {
          cur, curFocus: [], curBadge: { 1110: '右单链待命' },
          tgt, tgtFocus: [1220, 1240], tgtEdges: [1240], tgtBadge: { 1220: '被提上来的左子', 1240: 'A：刚右旋 40' },
          leftCap: '左图：右单链待命',
          rightCap: '② 拆 T<sub>B</sub> · 录像 A（右旋 40 提 20）',
          txt: '<strong>第二幕 · 录像 A（对 T<sub>B</sub> 右旋 40）</strong>：把 40 的左子 <b>20</b> 提上根（30 交接给 40 左手）。记住互逆规律：<strong>右旋把左子 20 提上去，倒放就是「左旋 20」把它折回来</strong>！'
        };
      }
      if (st === 4) {
        tgt = rotateRight(tgt);
        tgt.right = rotateRight(tgt.right); recalcAll(tgt); // B: 右旋 40（提左子 30）→ 20(10, 30(null, 40(null, 50)))
        return {
          cur, curFocus: [], curBadge: { 1110: '右单链待命' },
          tgt, tgtFocus: [1230, 1240], tgtEdges: [1230, 1240], tgtBadge: { 1230: '被提上来的左子', 1240: 'B：刚右旋 40' },
          leftCap: '左图：右单链待命',
          rightCap: '② 拆 T<sub>B</sub> · 录像 B（右旋 40 提 30）',
          txt: '<strong>第二幕 · 录像 B（对右脊柱上的 40 再右旋）</strong>：把 40 的左子 <b>30</b> 提上右脊柱。倒放对应：<strong>「左旋 30」</strong>就能把 30 折回 40 左手！'
        };
      }
      if (st === 5) {
        tgt = rotateRight(tgt);
        tgt.right = rotateRight(tgt.right); recalcAll(tgt);
        tgt = rotateRight(tgt); // C: 右旋 20（提左子 10）→ 10 -> 20 -> 30 -> 40 -> 50
        return {
          cur, curFocus: [1110], curBadge: { 1110: '两边右链会师 ✓' },
          tgt, tgtFocus: [1210, 1220], tgtEdges: [1220], tgtBadge: { 1210: 'C：提 10 成右链 ✓' },
          leftCap: '左图：右单链（即将倒放）',
          rightCap: '② 拆 T<sub>B</sub> · 录像 C（右旋 20 提 10 → 会师！）',
          txt: '<strong>第二幕完成（两树在右单链会师！）</strong>：拆 T<sub>B</sub> 共 3 刀右旋 <b>A(提20) → B(提30) → C(提10)</b>。所以<strong>从右链还原 T<sub>B</sub> 的选点清单</strong>就是完全倒序并改左旋：<strong>逆C(左旋 10) → 逆B(左旋 30) → 逆A(左旋 20)</strong>！'
        };
      }

      // 第三幕（步 6..8）：右图亮回目标蓝图 T_B 并同步高亮对应边，左图严格按「逆C → 逆B → 逆A」左旋拼出 T_B
      cur = rotateLeft(cur); // 逆C: 左旋 10 → 20(10, 30(null, 40(null, 50)))
      if (st === 6) {
        return {
          cur, curFocus: [1110, 1120], curBadge: { 1120: '逆C：左旋 10 → 10 折回左下' },
          tgt, tgtFocus: [1210, 1220], tgtEdges: [1210], tgtBadge: { 1210: '刚拼好 20→10 ✓' },
          leftCap: '③ 倒放执行 1/3：逆C（左旋 10）',
          rightCap: '目标蓝图 T<sub>B</sub>（对照高亮已还原边）',
          txt: '<strong>第三幕 · 逆C（左旋 10）</strong>：因为拆 T<sub>B</sub> 最后一刀 C 把 <b>10</b> 提成根，现在倒放第一步就选 <strong>10 左旋</strong>——10 精准折回 20 左下（对照右图高亮边）！'
        };
      }
      cur.right = rotateLeft(cur.right); recalcAll(cur); // 逆B: 左旋 30 → 20(10, 40(30, 50))
      if (st === 7) {
        return {
          cur, curFocus: [1130, 1140], curBadge: { 1140: '逆B：左旋 30 → 40 跨过 30' },
          tgt, tgtFocus: [1230, 1240], tgtEdges: [1220, 1230], tgtBadge: { 1230: '30 已备好挂在 40 左手' },
          leftCap: '③ 倒放执行 2/3：逆B（左旋 30）',
          rightCap: '目标蓝图 T<sub>B</sub>（40 已就位准备登顶）',
          txt: '<strong>第三幕 · 逆B（左旋 30）</strong>：对应录像 B（曾右旋 40 提 30），倒放就选 <strong>30 左旋</strong>——30 折到 40 左手，让 40 升到 20 的正右方，为下一步 40 登顶铺好路！'
        };
      }
      cur = rotateLeft(cur); // 逆A: 左旋 20 → 40(20(10, 30), 50)
      return {
        cur, curFocus: [1140], curBadge: { 1140: '逆A：左旋 20 → 精确重合 ✓' },
        tgt, tgtFocus: [1240], tgtEdges: [1220, 1210, 1230, 1250], tgtBadge: { 1240: '完全同构 ✓' },
        leftCap: '③ 倒放执行 3/3：逆A（左旋 20 → 完工！）',
        rightCap: '目标蓝图 T<sub>B</sub>（100% 重合 ✓）',
        txt: '<strong>第三幕完成 · 逆A（左旋 20 → 变形成功！）</strong>：对应录像 A（曾右旋 40 提 20），最后选 <strong>20 左旋</strong>——40 登顶、20 折回左下，原 40 左手的 30 自动交接给 20 右手！全程仅 5 次单旋（上界 ≤ 2(n−1)）！'
      };
    }

    const st = state.s11Step;
    const f = buildStep(st);

    // 选点倒放对照条数据（清晰呈现“拆 T_B 录像 A/B/C”与“倒放左旋 逆C/逆B/逆A”的一一对应）
    const recItems = [
      { code: 'A', label: 'A 拆:右旋40(提20)', done: st >= 4, now: st === 3 },
      { code: 'B', label: 'B 拆:右旋40(提30)', done: st >= 5, now: st === 4 },
      { code: 'C', label: 'C 拆:右旋20(提10)', done: st >= 6, now: st === 5 }
    ];
    const invItems = [
      { label: '逆C:左旋10', done: st > 6, now: st === 6 },
      { label: '逆B:左旋30', done: st > 7, now: st === 7 },
      { label: '逆A:左旋20', done: st > 8, now: st === 8 }
    ];

    $('#storyEyebrow').innerHTML = '左旋选点核心法则：把目标树 T<sub>B</sub> 也右旋拆成右链记下每步，再倒序并把「右旋提 x」改成「左旋 x」';
    if (!$('#s11Cur')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">作业拓展：任意同键 BST 可用单旋互变</h2>` +
        `<p class="promptText">不止拉成右链：亲眼看右图如何把 T<sub>B</sub> 也拆成右链，再倒放成左旋清单逐个选点还原！</p></div>` +
        `<div class="leanCtrl" style="width:auto;"><div id="s11Dots"></div><button type="button" class="back" id="s11Back">← 上一步</button><button class="sketchBtn" id="s11Go"></button></div>` +
        `</div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap" id="s11Cap"></div><svg id="s11Cur" viewBox="0 0 460 278" role="img" aria-label="单旋变形过程"></svg></div>` +
        `<div class="leanViz"><div class="paneCap" id="s11TgtCap"></div><svg id="s11Tgt" viewBox="0 0 460 278" role="img" aria-label="目标 BST 与拆链演示"></svg></div>` +
        `</div>` +
        `<div class="seqTrack" id="s11Plan" style="flex-wrap:wrap;row-gap:6px;"></div>` +
        `<div class="formulaReveal" id="s11Txt"></div>` +
        `<div class="invStrip" id="s11Inv"></div>` +
        `<details class="cornerNote"><summary>证明思路与 DSW / 自顶向下无回溯删除的联系</summary><div class="noteBody">① 右链化：每次把右脊柱上任意含左子的结点右旋，右链长度严格 +1，至多 n−1 步到达唯一右链。② 可逆性与左旋选点：若右旋父结点 p 把其左子 x 提上右脊柱，则其唯一逆运算正是<strong>左旋 x</strong>（把 x 重新折回 p 的左手）。因此只需把目标树 T<sub>B</sub> 的右链化序列 A→B→C <strong>完全倒序</strong>并将每次「右旋提 x」改为「左旋 x」，即得从右链变出 T<sub>B</sub> 的精确选点顺序，总单旋数 ≤ 2(n−1)（DSW 完全平衡算法正是先右链化再按批左旋）。此外，另一类拓展思路利用删除前的 BF 寻找 LastNode 锚点，可实现自顶向下无回溯 AVL 删除。</div></details>` +
        `</div>`;
      $('#s11Back').onclick = () => { if (state.s11Step > 0) { state.s11Step--; renderS11(); } };
      $('#s11Go').onclick = () => { state.s11Step = (state.s11Step + 1) % 9; renderS11(); };
    }

    const cCur = $('#s11Cur')._btc || ($('#s11Cur')._btc = new BinaryTreeCanvas($('#s11Cur')));
    const cTgt = $('#s11Tgt')._btc || ($('#s11Tgt')._btc = new BinaryTreeCanvas($('#s11Tgt')));
    cCur.draw(f.cur, { focusIds: f.curFocus, badges: f.curBadge });
    cTgt.draw(f.tgt, { focusIds: f.tgtFocus, activeEdgeToIds: f.tgtEdges, badges: f.tgtBadge });
    $('#s11Cap').innerHTML = f.leftCap;
    $('#s11TgtCap').innerHTML = f.rightCap;
    $('#s11Dots').innerHTML = microDotsHtml(st, 9);
    $('#s11Back').disabled = st === 0;
    $('#s11Go').textContent = [
      '① 拆起始树：右旋 30',
      '② 拆起始树：右旋 20 → 右链',
      '③ 拆目标树录像 A：右旋 40',
      '④ 拆目标树录像 B：右旋 40',
      '⑤ 拆目标树录像 C：右旋 20',
      '⑥ 倒放 逆C：左旋 10',
      '⑦ 倒放 逆B：左旋 30',
      '⑧ 倒放 逆A：左旋 20 → 完工',
      '重播'
    ][st];
    $('#s11Plan').innerHTML =
      `<span>拆 T<sub>B</sub> 录像：</span>` +
      recItems.map(x => `<span class="seqChip ${x.done ? 'isDone' : ''} ${x.now ? 'isNow' : ''}">${x.label}</span>`).join('') +
      `<span style="margin:0 4px;color:var(--copper);font-weight:700;">⇄ 倒序改左旋：</span>` +
      invItems.map(x => `<span class="seqChip ${x.done ? 'isDone' : ''} ${x.now ? 'isNow' : ''}">${x.label}</span>`).join('');
    $('#s11Txt').className = 'formulaReveal' + (st === 8 ? ' isOk' : '');
    $('#s11Txt').innerHTML = f.txt;
    $('#s11Inv').innerHTML = `${inorderHtml(f.cur)}<span>当前幕：<b class="${st === 8 ? 'ok' : ''}">${st <= 2 ? '一、T<sub>A</sub> 右旋成链' : st <= 5 ? '二、拆 T<sub>B</sub> 录下逆序' : st < 8 ? '三、倒放左旋拼 T<sub>B</sub>' : '完全同构 ✓'}</b></span>`;
  }

  // 屏 12：10 → 100 → 1,000 → 10,000 步真代码实测（BST vs AVL）
  function renderS12() {
    const data = getBenchData();
    const lim = state.s12Limit;
    const isH = state.s12Metric === 'height';
    const pts = data.points.filter(p => p.x <= lim);
    const maxY = Math.max(4, ...pts.map(p => Math.max(isH ? p.bstH : p.bstAvg, isH ? p.avlH : p.avlAvg)));
    const shownRows = data.rows.filter(r => r.n <= lim);

    $('#storyEyebrow').textContent = '真代码同序列实测：把规模拉到 10,000，看普通 BST 树高狂飙与 AVL 死守对数界';
    if (!$('#s12GraphWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">10,000 步真代码实测：普通 BST vs AVL</h2>` +
        `<p class="promptText">同一条近有序混合序列实时插入普通 BST（黑线）与 AVL（橙线），比树高与平均查找深度。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button class="pillBtn" data-m12="height" aria-pressed="${isH}">看树高 h</button>` +
        `<button class="pillBtn isOrange" data-m12="avg" aria-pressed="${!isH}">看平均查找深度</button>` +
        `<div class="trials" id="s12Tiers">` +
        `<button data-t="10" aria-pressed="${lim === 10}">10</button>` +
        `<button data-t="100" aria-pressed="${lim === 100}">100</button>` +
        `<button data-t="1000" aria-pressed="${lim === 1000}">1,000</button>` +
        `<button data-t="10000" aria-pressed="${lim === 10000}">10,000</button>` +
        `</div></div></div>` +
        `<div class="expKey" id="s12Key"></div>` +
        `<div class="graph" id="s12GraphWrap" style="height:172px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;" title="小屏可左右滑动查看完整数据"><table class="cleanTable"><thead><tr><th>规模 n</th><th>BST 树高</th><th>AVL 树高</th><th>BST 均深</th><th>AVL 均深</th><th>AVL 累计旋转</th></tr></thead><tbody id="s12Tbody"></tbody></table></div>` +
        `</div>`;
      benchChart = new ZoomChart($('#s12GraphWrap'));
      mount.querySelectorAll('[data-t]').forEach(b => {
        b.onclick = () => { state.s12Limit = Number(b.dataset.t); renderS12(); };
      });
      mount.querySelectorAll('[data-m12]').forEach(b => {
        b.onclick = () => { state.s12Metric = b.dataset.m12; renderS12(); };
      });
    }

    mount.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.t) === lim)));
    mount.querySelectorAll('[data-m12]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m12 === state.s12Metric)));
    $('#s12Key').innerHTML = isH
      ? '<span class="keyLine">普通 BST 树高 h</span><span class="keyLine orange">AVL 树高 h</span>'
      : '<span class="keyLine">普通 BST 平均查找深度</span><span class="keyLine orange">AVL 平均查找深度</span>';

    benchChart.render({
      mode: 'step',
      xMin: 0, xMax: lim, yMax: maxY * 1.12,
      xLabel: '插入规模 n',
      series: pts.map(p => ({
        x: p.x,
        actual: isH ? p.bstH : p.bstAvg,
        amort: isH ? p.avlH : p.avlAvg,
        tipHtml: isH
          ? `n = ${p.x.toLocaleString('zh-CN')} · BST 高 <b>${p.bstH}</b> · AVL 高 <b>${p.avlH}</b>`
          : `n = ${p.x.toLocaleString('zh-CN')} · BST 均深 <b>${p.bstAvg.toFixed(1)}</b> · AVL 均深 <b>${p.avlAvg.toFixed(2)}</b>`
      }))
    });

    $('#s12Tbody').innerHTML = shownRows.map(r =>
      `<tr><td>${r.n.toLocaleString('zh-CN')}</td><td>${r.bstH}</td><td class="hi">${r.avlH}</td><td>${r.bstAvg.toFixed(1)}</td><td class="hi">${r.avlAvg.toFixed(2)}</td><td>${r.rots.toLocaleString('zh-CN')}</td></tr>`
    ).join('');
  }

  /* ------------------------------------------------------------------------
     四、生动视觉证明（屏 13–14）
     ------------------------------------------------------------------------ */
  // 屏 13：证明 ① —— 拼积木推演最瘦 AVL 树 N(h) = N(h-1) + N(h-2) + 1 = F_{h+2} - 1
  function drawFibBlocksSvg(h) {
    const nh = minAvlNodes(h);
    const nh1 = minAvlNodes(h - 1);
    const nh2 = minAvlNodes(h - 2);
    if (h === 1) {
      return (
        `<circle cx="240" cy="110" r="26" fill="var(--orange)" stroke="var(--copper)" stroke-width="2.6"/>` +
        `<text x="240" y="116" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">根 (1)</text>` +
        `<text x="240" y="176" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">基例 h = 1：仅 1 个根结点</text>` +
        `<text x="240" y="206" text-anchor="middle" font-size="15" font-weight="600" fill="var(--copper)">N(1) = 1 = F₃ − 1</text>`
      );
    }
    const leftH = Math.min(126, 48 + (h - 1) * 15);
    const rightH = Math.min(108, 36 + Math.max(0, h - 2) * 15);
    return (
      // 连线
      `<line x1="240" y1="48" x2="132" y2="104" stroke="var(--ink)" stroke-width="2.6"/>` +
      `<line x1="240" y1="48" x2="348" y2="104" stroke="var(--ink)" stroke-width="2.6"/>` +
      // 顶部 1 根
      `<circle cx="240" cy="46" r="22" fill="var(--ink)"/>` +
      `<text x="240" y="52" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">+1 根</text>` +
      // 左侧 N(h-1) 树块
      `<rect x="52" y="102" width="160" height="${leftH}" rx="8" fill="rgba(217,119,87,0.14)" stroke="var(--orange)" stroke-width="2.4" stroke-dasharray="6 4"/>` +
      `<text x="132" y="${102 + leftH / 2 - 8}" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--copper)">左最瘦块：高 h−1 = ${h - 1}</text>` +
      `<text x="132" y="${102 + leftH / 2 + 16}" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">N(${h - 1}) = ${nh1} 点</text>` +
      // 右侧 N(h-2) 树块
      `<rect x="268" y="102" width="160" height="${rightH}" rx="8" fill="#f6f6f3" stroke="var(--ink)" stroke-width="2.2" stroke-dasharray="6 4"/>` +
      `<text x="348" y="${102 + rightH / 2 - 8}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">右最瘦块：高 h−2 = ${h - 2}</text>` +
      `<text x="348" y="${102 + rightH / 2 + 16}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--sub)">N(${h - 2}) = ${nh2} 点</text>` +
      // 底部拼装等式
      `<text x="240" y="258" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">1 + N(${h - 1}) + N(${h - 2}) = 1 + ${nh1} + ${nh2} = <tspan fill="var(--copper)">${nh}</tspan> = F<tspan dy="3" font-size="11">${h + 2}</tspan><tspan dy="-3"> − 1</tspan></text>`
    );
  }

  function renderS13() {
    const h = state.s13H;
    const nh = minAvlNodes(h);
    const built = buildFibAvl(h, 1).node;
    const subs = {};
    inorderNodes(built).forEach(nd => { subs[nd.id] = `BF=${fmtBf(nd.bf)}`; });

    $('#storyEyebrow').textContent = '要让树高达到 h 且结点最少，左右两翼必须取最悬殊合法高度 h−1 与 h−2';
    if (!$('#s13Blocks')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">证明 ①：高度为 h 的最瘦 AVL 树至少有几个结点？</h2>` +
        `<p class="promptText">拖动高度 h = 1..6，亲眼把左侧 N(h−1) 块 + 右侧 N(h−2) 块 + 1 根拼出斐波那契最小树。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<label class="leanSlider" style="width:auto;">高度 h <input type="range" id="s13Range" min="1" max="6" step="1" value="${h}"><b id="s13Val">${h}</b></label>` +
        `<button type="button" class="back" id="s13Back">← 上一层</button>` +
        `<button class="sketchBtn" id="s13Step">递推下一层 h+1</button>` +
        `</div></div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap">拼积木递推：N(h) = 1 + N(h−1) + N(h−2)</div><svg id="s13Blocks" viewBox="0 0 480 278" role="img" aria-label="最瘦 AVL 树积木分解"></svg></div>` +
        `<div class="leanViz"><div class="paneCap" id="s13TreeCap">真实最小 AVL 树</div><svg id="s13Tree" viewBox="0 0 500 278" role="img" aria-label="真实最小 AVL 树"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal isOk" id="s13Rev"></div>` +
        `<div class="invStrip" id="s13Inv"></div>` +
        `<details class="cornerNote"><summary>注：关于 F<sub>h+2</sub> − 1 与 F<sub>h+3</sub> − 1 两种写法的区别</summary><div class="noteBody">本讲按结点层数计树高（空树 h=0、单结点 h=1），配合 F₁=1, F₂=1, F₃=2… 得 N(h) = F<sub>h+2</sub> − 1；若按边数计树高（空树 h=−1、单结点 h=0），下标平移 1 即写作 N(h) = F<sub>h+3</sub> − 1，对应的完全是同一棵树！</div></details>` +
        `</div>`;
      $('#s13Range').addEventListener('input', e => { state.s13H = Number(e.target.value); renderS13(); });
      $('#s13Back').onclick = () => { if (state.s13H > 1) { state.s13H--; $('#s13Range').value = state.s13H; renderS13(); } };
      $('#s13Step').onclick = () => { state.s13H = state.s13H >= 6 ? 1 : state.s13H + 1; $('#s13Range').value = state.s13H; renderS13(); };
    }

    $('#s13Val').textContent = h;
    $('#s13Range').value = h;
    $('#s13Blocks').innerHTML = drawFibBlocksSvg(h);
    $('#s13TreeCap').textContent = `真实最小 AVL 树（h = ${h}，最少 ${nh} 结点，非叶 BF 全为 −1）`;
    const c = $('#s13Tree')._btc || ($('#s13Tree')._btc = new BinaryTreeCanvas($('#s13Tree')));
    c.draw(built, { focusIds: built ? [built.id] : [], subs, maxDx: 62, maxDy: 62 });
    $('#s13Back').disabled = h <= 1;
    $('#s13Step').textContent = h < 6 ? `递推下一层 (h = ${h + 1})` : '回到 h = 1';
    $('#s13Rev').innerHTML =
      `当 h = <b>${h}</b> 时，最少需要 <strong>N(${h}) = ${nh}</strong> 个结点` +
      (h >= 2 ? `（1 + N(${h - 1}) + N(${h - 2}) = 1 + ${minAvlNodes(h - 1)} + ${minAvlNodes(h - 2)} = F<sub>${h + 2}</sub> − 1）。` : '（基例 F₃ − 1 = 1）。');
    $('#s13Inv').innerHTML = [1, 2, 3, 4, 5, 6].map(k =>
      `<span>h=${k} → <b class="${k === h ? 'bad' : ''}">${minAvlNodes(k)}</b></span>`
    ).join('');
  }

  // 屏 14：证明 ② —— 由斐波那契指数下界推出 h < 1.44 log₂(n+2) 与三树高度条对比
  function drawBoundProofSvg(step, nVal) {
    if (step === 0) {
      // 斐波那契阶梯柱状图 + 黄金比例 φ ≈ 1.618 指数增长曲线
      const hs = [1, 2, 3, 4, 5, 6];
      const vals = hs.map(k => minAvlNodes(k));
      const maxV = 22;
      let svg = `<text x="280" y="26" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--ink)">每增高 1 层，最少结点数至少乘以黄金比例 φ ≈ 1.618</text>`;
      const baseY = 236, maxBarH = 170;
      const pts = [];
      hs.forEach((k, i) => {
        const x = 68 + i * 82;
        const bh = Math.max(12, (vals[i] / maxV) * maxBarH);
        const y = baseY - bh;
        pts.push(`${x + 22},${y}`);
        svg += `<rect x="${x}" y="${y.toFixed(1)}" width="44" height="${bh.toFixed(1)}" rx="4" fill="${i >= 4 ? 'rgba(217,119,87,0.28)' : '#ecece8'}" stroke="${i >= 4 ? 'var(--orange)' : 'var(--ink)'}" stroke-width="2"/>`;
        svg += `<text x="${x + 22}" y="${(y - 8).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="${i >= 4 ? 'var(--copper)' : 'var(--ink)'}">${vals[i]}</text>`;
        svg += `<text x="${x + 22}" y="${baseY + 20}" text-anchor="middle" font-size="12.5" fill="var(--sub)">h = ${k}</text>`;
      });
      svg += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--orange)" stroke-width="2.6" stroke-dasharray="6 4"/>`;
      svg += `<rect x="54" y="268" width="452" height="36" rx="5" fill="rgba(217,119,87,0.12)" stroke="var(--orange)" stroke-width="1.8"/>`;
      svg += `<text x="280" y="291" text-anchor="middle" font-size="14" font-weight="700" fill="var(--copper)">n ≥ N(h) = F<tspan dy="3" font-size="10.5">h+2</tspan><tspan dy="-3"> − 1  ⇒  n + 2 &gt; φ</tspan><tspan dy="-5" font-size="10.5">h+2</tspan><tspan dy="5"> / √5（φ ≈ 1.618）</tspan></text>`;
      return svg;
    }
    if (step === 1) {
      // 三块色块翻转取对数推导
      return (
        `<rect x="34" y="28" width="492" height="62" rx="6" fill="#f7f7f4" stroke="var(--ink)" stroke-width="2"/>` +
        `<text x="280" y="54" text-anchor="middle" font-size="13" fill="var(--sub)">① 由斐波那契指数下界出发</text>` +
        `<text x="280" y="78" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">φ<tspan dy="-5" font-size="11">h+2</tspan><tspan dy="5"> / √5 &lt; n + 2　（其中 φ = (1+√5)/2 ≈ 1.618）</tspan></text>` +

        `<path d="M280 94 V120 M272 112 L280 122 L288 112" fill="none" stroke="var(--orange)" stroke-width="2.6"/>` +

        `<rect x="34" y="124" width="492" height="66" rx="6" fill="#fff" stroke="var(--orange)" stroke-width="2.2"/>` +
        `<text x="280" y="148" text-anchor="middle" font-size="12.5" fill="var(--copper)">② 同取 log₂（1/log₂φ ≈ 1.4404；log₂√5 / log₂φ − 2 ≈ −0.328）</text>` +
        `<text x="280" y="175" text-anchor="middle" font-size="16" font-weight="700" fill="var(--ink)">h &lt; (1 / log₂ φ) · log₂(n + 2) − 0.328</text>` +

        `<path d="M280 192 V218 M272 210 L280 220 L288 210" fill="none" stroke="#3d7a4f" stroke-width="2.6"/>` +

        `<rect x="34" y="222" width="492" height="72" rx="6" fill="rgba(61,122,79,0.1)" stroke="#3d7a4f" stroke-width="2.4"/>` +
        `<text x="280" y="251" text-anchor="middle" font-size="17" font-weight="700" fill="#2c623d">结论：h &lt; 1.44 · log₂(n + 2) = O(log n)</text>` +
        `<text x="280" y="278" text-anchor="middle" font-size="13" fill="var(--sub)">（若按单结点边高 h=0 计则 −1.328；查找/插/删最坏全为 O(log n)）</text>`
      );
    }
    // 步 2：三根横向高度对比条（满二叉树 1.00 vs AVL 1.44 vs 红黑树 2.00）
    const log2N = Math.log2(nVal + 1);
    const hFull = Math.ceil(log2N);
    const hAvl = Math.floor(1.4404 * Math.log2(nVal + 2) - 0.328);
    const hRb = Math.floor(2 * log2N);
    const maxRef = Math.max(hRb, 1);
    const maxW = 330;
    const bars = [
      { label: '满二叉树 (1.00 log₂n)', val: hFull, color: 'var(--ink)', fill: '#deded9', note: '理论最矮极限' },
      { label: 'AVL 树 (1.44 log₂n)', val: hAvl, color: 'var(--copper)', fill: 'var(--orange)', note: '本讲主角 · 仅高出 44%' },
      { label: '红黑树 (2.00 log₂n)', val: hRb, color: 'var(--sub)', fill: '#b8b8b2', note: '第 04 讲 · 换来 O(1) 旋转' }
    ];
    let svg = `<text x="280" y="28" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">当结点规模 n = ${nVal.toLocaleString('zh-CN')} 时，三类树最坏高度上限对比</text>`;
    bars.forEach((b, i) => {
      const y = 62 + i * 76;
      const w = Math.max(24, (b.val / maxRef) * maxW);
      svg += `<text x="26" y="${y}" font-size="13.5" font-weight="${i === 1 ? 700 : 600}" fill="${b.color}">${b.label}</text>`;
      svg += `<text x="534" y="${y}" text-anchor="end" font-size="12.5" fill="var(--sub)">${b.note}</text>`;
      svg += `<rect x="26" y="${y + 10}" width="${maxW}" height="24" rx="4" fill="#f3f3ef"/>`;
      svg += `<rect x="26" y="${y + 10}" width="${w.toFixed(1)}" height="24" rx="4" fill="${b.fill}"/>`;
      svg += `<text x="${(36 + w).toFixed(1)}" y="${y + 27}" font-size="14.5" font-weight="700" fill="${b.color}">≤ ${b.val} 层</text>`;
    });
    svg += `<text x="280" y="294" text-anchor="middle" font-size="14" font-weight="600" fill="#2c623d">即使存下 10 亿个键，AVL 树最坏也只需比较 42 次！</text>`;
    return svg;
  }

  function renderS14() {
    const st = state.s14Step;
    const nVal = state.s14N;
    const msgs = [
      '<strong>步 1（指数下界）</strong>：因为 N(h) 按斐波那契增长，树高每涨 1 层，结点数至少放大 <strong>φ ≈ 1.618 倍</strong>。',
      '<strong>步 2（反解树高）</strong>：两边取 log₂，由于 1 / log₂(1.618) ≈ <strong>1.44</strong>，树高被死死锁在 <strong>1.44 log₂(n+2)</strong> 以内！',
      '<strong>步 3（横向对比）</strong>：切换下方规模 n，亲眼对比满二叉树、AVL 树与红黑树的最坏查找层数！'
    ];
    $('#storyEyebrow').textContent = '三步色块推完 1.44 log₂n：下一步进入自由沙盒，亲手体验双引擎对比';
    if (!$('#s14Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s14Svg" viewBox="0 0 560 315" role="img" aria-label="AVL 高度界证明"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">证明 ②：推出 h &lt; 1.44 log₂(n+2)</h2>` +
        `<p class="promptText">把上一屏的斐波那契下界翻过来取对数，直接得到严格对数高度上界。</p>` +
        `<div id="s14Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s14Back">← 上一步</button><button class="sketchBtn" id="s14Go"></button></div>` +
        `<div class="leanCtrl" id="s14NRow" hidden>` +
        `<span style="font-size:13.5px;color:var(--sub);">规模 n：</span>` +
        `<button class="pillBtn" data-n14="100" aria-pressed="${nVal === 100}">100</button>` +
        `<button class="pillBtn" data-n14="10000" aria-pressed="${nVal === 10000}">10⁴</button>` +
        `<button class="pillBtn isOrange" data-n14="1000000" aria-pressed="${nVal === 1000000}">10⁶</button>` +
        `<button class="pillBtn" data-n14="1000000000" aria-pressed="${nVal === 1000000000}">10⁹</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s14Txt"></div>` +
        `</div></div>`;
      $('#s14Back').onclick = () => { if (state.s14Step > 0) { state.s14Step--; renderS14(); } };
      $('#s14Go').onclick = () => { state.s14Step = (state.s14Step + 1) % 3; renderS14(); };
      mount.querySelectorAll('[data-n14]').forEach(b => {
        b.onclick = () => { state.s14N = Number(b.dataset.n14); renderS14(); };
      });
    }

    $('#s14Svg').innerHTML = drawBoundProofSvg(st, nVal);
    $('#s14Dots').innerHTML = microDotsHtml(st, 3);
    $('#s14Back').disabled = st === 0;
    $('#s14Go').textContent = st === 0 ? '① 两边取对数反解 h' : st === 1 ? '② 对比三类树高度条' : '重播';
    $('#s14NRow').hidden = st !== 2;
    mount.querySelectorAll('[data-n14]').forEach(b =>
      b.setAttribute('aria-pressed', String(Number(b.dataset.n14) === nVal))
    );
    $('#s14Txt').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s14Txt').innerHTML = msgs[st];
  }

  /* ========================================================================
     五、自由沙盒（BST / AVL 双引擎切换 + 实时 h / BF 标注 + 6 项结构审计）
     ======================================================================== */
  const sbCanvas = new BinaryTreeCanvas($('#sbSvg'));

  function pushHist() {
    state.sbHist.push({ eng: state.sbEng, root: cloneTree(state.sbRoot) });
    if (state.sbHist.length > 40) state.sbHist.shift();
  }

  function renderSandbox(msg, isErr = false) {
    const isAvl = state.sbEng === 'avl';
    const aud = auditTree(state.sbRoot, isAvl);
    const idealH = aud.count ? Math.floor(Math.log2(aud.count)) + 1 : 0;
    $('#sbCap').textContent =
      `${isAvl ? 'AVL 自动平衡树' : '普通 BST（无旋转对照）'} · n = ${aud.count}，树高 h = ${aud.rootH}（理想 ${idealH}）`;

    const subs = {};
    const badges = {};
    inorderNodes(state.sbRoot).forEach(nd => {
      subs[nd.id] = `h=${nd.height} BF=${fmtBf(nd.bf)}`;
      if (Math.abs(nd.bf) > 1) badges[nd.id] = `BF=${fmtBf(nd.bf)}!`;
    });
    const selNd = state.sbSelId !== null ? findById(state.sbRoot, state.sbSelId) : null;
    if (selNd && !badges[selNd.id]) badges[selNd.id] = '已选中';
    else if (!selNd) state.sbSelId = null;

    const focusIds = [...state.sbFocus];
    if (selNd && !focusIds.includes(selNd.id)) focusIds.push(selNd.id);

    sbCanvas.draw(state.sbRoot, {
      pickAll: true,
      focusIds,
      activeEdgeToIds: state.sbPath,
      subs,
      badges,
      emptyText: '空树：请输入整数键插入，或点击下方预设',
      onNodeClick: (id, nd) => {
        state.sbSelId = id;
        state.sbFocus = [id];
        state.sbPath = [];
        $('#sbKey').value = nd.key;
        renderSandbox(`已选中结点 ${nd.key}：h = ${nd.height}，BF = ${fmtBf(nd.bf)}，左子 ${nd.left ? nd.left.key : 'NIL'}，右子 ${nd.right ? nd.right.key : 'NIL'}。`);
      }
    });

    renderAudit($('#auditBook'), aud.checks);
    $('#sbInorder').innerHTML = inorderHtml(state.sbRoot, selNd ? [selNd.key] : []);
    $('#sbUndo').disabled = state.sbHist.length === 0;
    document.querySelectorAll('[data-eng]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.eng === state.sbEng))
    );
    document.querySelectorAll('[data-pol]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.pol === state.sbPolicy))
    );
    if (msg !== undefined) {
      const el = $('#sbMsg');
      el.textContent = msg;
      el.classList.toggle('err', isErr);
    }
  }

  function setMode(m) {
    clearEffects();
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') { mount.innerHTML = ''; benchChart = null; renderScreen(); }
    else { renderSandbox(); shell.updateProgress('sandbox', state.screen); }
  }

  const shell = global.SiteShell.mountChapter({
    id: '02',
    shortTitle: 'BST 与 AVL',
    screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => {
      state.screen = Math.max(0, Math.min(SCREENS.length - 1, i));
      setMode('story');
    },
    onRestart: () => {
      clearEffects();
      const fresh = createInitialState();
      // 完整复位全部 14 屏状态，保留沙盒引擎与数据也干净复位
      Object.assign(state, fresh);
      setMode('story');
    },
    onStepDelta: d => {
      if (state.mode !== 'story') return;
      const nxt = state.screen + d;
      if (nxt >= 0 && nxt < SCREENS.length) {
        clearEffects();
        state.screen = nxt;
        mount.innerHTML = '';
        benchChart = null;
        renderScreen();
      }
    }
  });

  $('#btnPrev').onclick = () => {
    if (state.screen > 0) {
      clearEffects();
      state.screen--;
      mount.innerHTML = '';
      benchChart = null;
      renderScreen();
    }
  };
  $('#btnNext').onclick = () => {
    if (state.screen < SCREENS.length - 1) {
      clearEffects();
      state.screen++;
      mount.innerHTML = '';
      benchChart = null;
      renderScreen();
    } else {
      setMode('sandbox');
    }
  };

  // 沙盒交互绑定
  document.querySelectorAll('[data-eng]').forEach(b => {
    b.onclick = () => {
      const targetEng = b.dataset.eng;
      if (state.sbEng === targetEng) return;
      pushHist();
      state.sbEng = targetEng;
      state.sbFocus = [];
      state.sbPath = [];
      state.sbSelId = null;
      if (targetEng === 'avl') {
        const keys = inorderNodes(state.sbRoot).map(n => n.key);
        state.sbRoot = buildAvlFromSeq(keys);
        renderSandbox(`已切换为「AVL 自动平衡」并用当前 ${keys.length} 键重建（树高 h = ${hOf(state.sbRoot)}）。`);
      } else {
        renderSandbox('已切换为「普通 BST 对照」：后续插删不再旋转，试试点「有序递增」对比树高。');
      }
    };
  });

  document.querySelectorAll('[data-pol]').forEach(b => {
    b.onclick = () => {
      state.sbPolicy = b.dataset.pol;
      renderSandbox(`双孩子删除替换已切为「${state.sbPolicy === 'succ' ? '右子树最小后继' : '左子树最大前驱'}」。`);
    };
  });

  $('#sbIns').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    pushHist();
    const res = state.sbEng === 'avl' ? avlInsert(state.sbRoot, k) : bstInsert(state.sbRoot, k);
    if (res.duplicate) {
      state.sbHist.pop();
      return renderSandbox(`键 ${k} 已存在（BST / AVL 不允许重复键）。`, true);
    }
    state.sbRoot = res.root;
    state.sbSelId = res.inserted ? res.inserted.id : null;
    state.sbFocus = res.inserted ? [res.inserted.id] : [];
    state.sbPath = res.pathIds.slice(1);
    const rotStr = res.rotations.length ? `触发 ${res.rotations.map(r => r.type).join('+')} 旋转` : '未触发旋转';
    renderSandbox(`已插入 ${k}（${rotStr}），当前树高 h = ${hOf(state.sbRoot)}。`);
  };

  $('#sbDel').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    pushHist();
    const res = state.sbEng === 'avl'
      ? avlDelete(state.sbRoot, k, state.sbPolicy)
      : bstDelete(state.sbRoot, k, state.sbPolicy);
    if (!res.deleted) {
      state.sbHist.pop();
      return renderSandbox(`未找到键值 ${k}。`, true);
    }
    state.sbRoot = res.root;
    state.sbSelId = null;
    state.sbFocus = state.sbRoot ? [state.sbRoot.id] : [];
    state.sbPath = [];
    const rotStr = res.rotations.length ? `触发 ${res.rotations.length} 次旋转 (${res.rotations.map(r => r.type).join('→')})` : '0 次旋转';
    renderSandbox(`已删除 ${k}（${res.caseDesc}，${rotStr}）。`);
  };

  $('#sbFind').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    const res = findPath(state.sbRoot, k);
    state.sbPath = res.path.slice(1).map(n => n.id);
    state.sbFocus = res.node ? [res.node.id] : (res.path.length ? [res.path[res.path.length - 1].id] : []);
    state.sbSelId = res.node ? res.node.id : null;
    renderSandbox(
      res.found
        ? `命中 ${k}：路径 ${res.path.map(n => n.key).join(' → ')}（比较 ${res.path.length} 次）。`
        : `未找到 ${k}：比较 ${res.path.length} 次停于空指针。`,
      !res.found
    );
  };

  $('#sbAsc').onclick = () => {
    pushHist();
    const seq = [10, 20, 30, 40, 50, 60];
    state.sbRoot = state.sbEng === 'avl' ? buildAvlFromSeq(seq) : buildBstFromSeq(seq);
    state.sbSelId = null; state.sbFocus = []; state.sbPath = [];
    renderSandbox(
      state.sbEng === 'avl'
        ? '升序连插 10..60：AVL 自动左旋把树高锁在 h = 3（切普通 BST 会退化为 h = 6）。'
        : '升序连插 10..60：普通 BST 退化为高 h = 6 的单链！点击上方切回 AVL 立见平衡威力。'
    );
  };

  $('#sbSlide').onclick = () => {
    pushHist();
    const seq = [16, 3, 7, 11, 9, 26, 18, 14, 15];
    state.sbRoot = state.sbEng === 'avl' ? buildAvlFromSeq(seq) : buildBstFromSeq(seq);
    state.sbSelId = null; state.sbFocus = []; state.sbPath = [];
    renderSandbox(`已载入课件例树 {16, 3, 7, 11, 9, 26, 18, 14, 15}（树高 h = ${hOf(state.sbRoot)}）。`);
  };

  $('#sbFib').onclick = () => {
    pushHist();
    state.sbEng = 'avl';
    state.sbRoot = buildDoubleDelTree();
    const n15 = findPath(state.sbRoot, 15).node;
    state.sbSelId = n15 ? n15.id : null;
    state.sbFocus = n15 ? [n15.id] : [];
    state.sbPath = [];
    $('#sbKey').value = 15;
    renderSandbox('已载入 12 点最小 Fibonacci AVL 树并选中 15，点「删除」即可观测连续 2 次旋转！');
  };

  $('#sbRand').onclick = () => {
    pushHist();
    let added = 0, guard = 0;
    while (added < 5 && guard++ < 100) {
      const k = 1 + Math.floor(Math.random() * 99);
      const res = state.sbEng === 'avl' ? avlInsert(state.sbRoot, k) : bstInsert(state.sbRoot, k);
      if (!res.duplicate) { state.sbRoot = res.root; added++; }
    }
    state.sbSelId = null; state.sbFocus = []; state.sbPath = [];
    renderSandbox(`已随机插入 ${added} 个新键，当前树高 h = ${hOf(state.sbRoot)}。`);
  };

  $('#sbUndo').onclick = () => {
    if (!state.sbHist.length) return;
    const prev = state.sbHist.pop();
    state.sbEng = prev.eng;
    state.sbRoot = prev.root;
    state.sbSelId = null; state.sbFocus = []; state.sbPath = [];
    renderSandbox('已撤销上一步操作。');
  };

  $('#sbClear').onclick = () => {
    pushHist();
    state.sbRoot = null; state.sbSelId = null; state.sbFocus = []; state.sbPath = [];
    renderSandbox('已清空当前树。');
  };

  renderScreen();
})(typeof window !== 'undefined' ? window : globalThis);
