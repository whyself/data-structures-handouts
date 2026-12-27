/* ==========================================================================
   第 06 讲：【拓展】替罪羊树与 DSW 完全平衡重建（10 屏精炼引导 + 双模式自由沙盒）
   一、替罪羊树（屏 1–5）：
       1. 不旋转、不存高度/颜色，能平衡吗？
       2. 核心指标：α-重量平衡与寻找最高替罪羊
       3. 重建三步慢动作（拍平 → 二分 → 接回）
       4. 惰性删除（墓碑标记）与全局重建触发
       5. 视觉证明与 α 连续调节权衡
   二、DSW 算法（屏 6–10）：
       6. 痛点与思路：不给 O(n) 数组如何原地平衡？
       7. Phase 1：树转右藤（Tree-to-Vine）逐次右旋慢动作
       8. Phase 2a：先消化多余叶（m₀ 次隔点左旋）
       9. Phase 2b：逐轮减半左旋（compress(3) → compress(1)）成型
      10. 视觉证明：为何严格 < 2n 次旋转 + O(1) 空间
   三、自由沙盒：替罪羊树实验室 / DSW 原地平衡演示台 + 实时结构审计
   ========================================================================== */
(function (global) {
  'use strict';

  const InkKit = global.InkKit || {};
  const escapeHtml = InkKit.escapeHtml || (s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

  const SCREENS = [
    // 一、替罪羊树（1–5）
    { stage: '一、替罪羊树', title: '不旋转不存颜色，能平衡吗？' },
    { stage: '一、替罪羊树', title: 'α-重量平衡与寻找最高替罪羊' },
    { stage: '一、替罪羊树', title: '重建三步：拍平 → 二分 → 接回' },
    { stage: '一、替罪羊树', title: '惰性删除（墓碑）与全局重建' },
    { stage: '一、替罪羊树', title: '视觉证明与 α 连续调节权衡' },
    // 二、DSW 算法（6–10）
    { stage: '二、DSW 原地平衡', title: '痛点与思路：O(1) 空间原地平衡' },
    { stage: '二、DSW 原地平衡', title: 'Phase 1：树转右藤逐次右旋' },
    { stage: '二、DSW 原地平衡', title: 'Phase 2a：先消化 m₀ 个多余叶' },
    { stage: '二、DSW 原地平衡', title: 'Phase 2b：逐轮减半左旋成型' },
    { stage: '二、DSW 原地平衡', title: '视觉证明：< 2n 次旋转与 O(1) 空间' }
  ];

  /* ========================================================================
     1. 严格输入校验与通用数学辅助
     ======================================================================== */
  function parseStrictInt(rawStr, min = -999, max = 9999) {
    const s = String(rawStr ?? '').trim();
    if (!/^-?\d+$/.test(s)) {
      return { ok: false, err: '请输入有效整数（不支持小数或科学计数法）。' };
    }
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      return { ok: false, err: `请输入 ${min} 到 ${max} 之间的整数。` };
    }
    return { ok: true, val: n };
  }

  function clampAlpha(a) {
    const n = Number(a);
    if (!Number.isFinite(n)) return 0.70;
    return Math.round(Math.max(0.55, Math.min(0.90, n)) * 100) / 100;
  }

  function isValidKey(key) {
    return typeof key === 'number' && Number.isFinite(key) && Number.isSafeInteger(key);
  }

  /** 节点层数口径的树高（空树 0，单结点 1，满 7 结点树高 3，完全平衡树高 ⌊log₂n⌋ + 1） */
  function treeHeight(nd) {
    if (!nd) return 0;
    return 1 + Math.max(treeHeight(nd.left), treeHeight(nd.right));
  }

  /** 允许的最大节点深度（根深度 = 0）：⌊log_{1/α}(n)⌋ */
  function depthLimit(alpha, n) {
    if (n <= 1) return 0;
    return Math.floor(Math.log(n) / Math.log(1 / alpha));
  }

  function dswMaxFullM(n) {
    if (n <= 1) return 0;
    return Math.pow(2, Math.floor(Math.log2(n + 1))) - 1;
  }

  /* ========================================================================
     2. 核心数据结构内核：替罪羊树 & DSW 原地步进器
     ======================================================================== */
  let NEXT_ID = 1;
  function makeNode(key, id) {
    return {
      id: id !== undefined ? id : NEXT_ID++,
      key,
      left: null,
      right: null,
      size: 1,
      valid: 1,
      deleted: false
    };
  }

  function cloneTree(nd) {
    if (!nd) return null;
    return {
      id: nd.id,
      key: nd.key,
      left: cloneTree(nd.left),
      right: cloneTree(nd.right),
      size: nd.size,
      valid: nd.valid,
      deleted: !!nd.deleted
    };
  }

  function recomputeStats(nd) {
    if (!nd) return { size: 0, valid: 0 };
    const L = recomputeStats(nd.left);
    const R = recomputeStats(nd.right);
    nd.size = 1 + L.size + R.size;
    nd.valid = (nd.deleted ? 0 : 1) + L.valid + R.valid;
    return { size: nd.size, valid: nd.valid };
  }

  function collectInorder(nd, out, includeDeleted) {
    if (!nd) return out;
    collectInorder(nd.left, out, includeDeleted);
    if (includeDeleted || !nd.deleted) out.push(nd);
    collectInorder(nd.right, out, includeDeleted);
    return out;
  }

  function buildBalancedFromNodes(arr, lo, hi) {
    if (lo > hi) return null;
    const mid = (lo + hi) >> 1;
    const nd = arr[mid];
    nd.deleted = false;
    nd.left = buildBalancedFromNodes(arr, lo, mid - 1);
    nd.right = buildBalancedFromNodes(arr, mid + 1, hi);
    nd.size = 1 + (nd.left ? nd.left.size : 0) + (nd.right ? nd.right.size : 0);
    nd.valid = nd.size;
    return nd;
  }

  function rebuildSubtreeKeepIds(subRoot, dropDeleted = true) {
    const arr = collectInorder(subRoot, [], !dropDeleted);
    if (!arr.length) return null;
    return buildBalancedFromNodes(arr, 0, arr.length - 1);
  }

  function isWeightViolated(nd, alpha) {
    if (!nd || nd.size <= 1) return false;
    const ls = nd.left ? nd.left.size : 0;
    const rs = nd.right ? nd.right.size : 0;
    return Math.max(ls, rs) > alpha * nd.size + 1e-9;
  }

  function findHighestScapegoatOnPath(path, alpha) {
    for (let i = 0; i < path.length; i++) {
      if (isWeightViolated(path[i], alpha)) {
        return { node: path[i], index: i };
      }
    }
    return null;
  }

  function findPathToKey(root, key) {
    const path = [];
    let cur = root;
    while (cur) {
      path.push(cur);
      if (key === cur.key) break;
      cur = key < cur.key ? cur.left : cur.right;
    }
    return path;
  }

  function findNodeById(root, id) {
    if (!root) return null;
    if (root.id === id) return root;
    return findNodeById(root.left, id) || findNodeById(root.right, id);
  }

  class ScapegoatTree {
    constructor(alpha = 0.70) {
      this._alpha = clampAlpha(alpha);
      this.root = null;
      this.maxSize = 0;
      this.localRebuilds = 0;
      this.globalRebuilds = 0;
    }

    get alpha() { return this._alpha; }
    set alpha(val) { this._alpha = clampAlpha(val); }

    get totalSize() { return this.root ? this.root.size : 0; }
    get activeSize() { return this.root ? this.root.valid : 0; }
    get tombstoneCount() { return this.totalSize - this.activeSize; }

    _replaceAt(parent, oldChild, newChild) {
      if (!parent) this.root = newChild;
      else if (parent.left === oldChild) parent.left = newChild;
      else parent.right = newChild;
    }

    insert(key, opts = {}) {
      if (!isValidKey(key)) return { status: 'invalid' };
      const autoRebuild = opts.autoRebuild !== false;

      if (!this.root) {
        this.root = makeNode(key);
        this.maxSize = Math.max(this.maxSize, 1);
        return { status: 'inserted', node: this.root, path: [this.root], rebuilt: false };
      }

      const path = [];
      let cur = this.root;
      while (cur) {
        path.push(cur);
        if (key === cur.key) {
          if (cur.deleted) {
            cur.deleted = false;
            recomputeStats(this.root);
            return { status: 'revived', node: cur, path, rebuilt: false };
          }
          return { status: 'duplicate', node: cur, path, rebuilt: false };
        }
        const nxt = key < cur.key ? cur.left : cur.right;
        if (!nxt) {
          const fresh = makeNode(key);
          if (key < cur.key) cur.left = fresh;
          else cur.right = fresh;
          path.push(fresh);
          recomputeStats(this.root);
          this.maxSize = Math.max(this.maxSize, this.totalSize);

          let rebuilt = false;
          let sgKey = null;
          let rebuiltSize = 0;
          if (autoRebuild) {
            const pick = findHighestScapegoatOnPath(path, this._alpha);
            if (pick) {
              sgKey = pick.node.key;
              rebuiltSize = pick.node.size;
              const parent = pick.index === 0 ? null : path[pick.index - 1];
              const sub = rebuildSubtreeKeepIds(pick.node, true);
              this._replaceAt(parent, pick.node, sub);
              recomputeStats(this.root);
              if (!parent) this.maxSize = this.totalSize;
              this.localRebuilds++;
              rebuilt = true;
            }
          }
          return { status: 'inserted', node: fresh, path, rebuilt, sgKey, rebuiltSize };
        }
        cur = nxt;
      }
      return { status: 'invalid' };
    }

    find(key) {
      if (!isValidKey(key)) return { status: 'invalid', path: [] };
      const path = [];
      let cur = this.root;
      while (cur) {
        path.push(cur);
        if (key === cur.key) {
          return { status: cur.deleted ? 'deleted' : 'found', node: cur, path };
        }
        cur = key < cur.key ? cur.left : cur.right;
      }
      return { status: 'missing', node: null, path };
    }

    lazyDelete(key, opts = {}) {
      if (!isValidKey(key)) return { status: 'invalid' };
      const autoGlobal = opts.autoGlobal !== false;
      const path = findPathToKey(this.root, key);
      const target = path.length && path[path.length - 1].key === key ? path[path.length - 1] : null;
      if (!target) return { status: 'missing' };
      if (target.deleted) return { status: 'alreadyDeleted', node: target };

      target.deleted = true;
      recomputeStats(this.root);

      const belowHalf = this.maxSize > 0 && this.activeSize * 2 < this.maxSize;
      let globalRebuilt = false;
      let cleaned = 0;
      if (belowHalf && autoGlobal) {
        cleaned = this.tombstoneCount;
        this.globalRebuild();
        globalRebuilt = true;
      }
      return { status: 'deleted', node: target, path, belowHalf, globalRebuilt, cleaned };
    }

    globalRebuild() {
      const cleaned = this.tombstoneCount;
      this.root = rebuildSubtreeKeepIds(this.root, true);
      recomputeStats(this.root);
      this.maxSize = this.activeSize;
      this.globalRebuilds++;
      return { cleaned, activeAfter: this.activeSize };
    }
  }

  /** DSW 原地平衡步进器：仅维护 pseudo / tail / cur 指针与计数器，O(1) 额外空间 */
  class DSWStepper {
    constructor(sourceRoot) {
      this.root = cloneTree(sourceRoot);
      if (this.root) recomputeStats(this.root);
      this.n = this.root ? this.root.size : 0;
      this.m = dswMaxFullM(this.n);
      this.phase = this.n <= 1 ? 'done' : 'vine';
      this.vineRotations = 0;
      this.compressRotations = 0;
      this.pseudo = { id: -999, key: -Infinity, left: null, right: this.root };
      this.tail = this.pseudo;

      this.rounds = [];
      if (this.n > 1) {
        const m0 = this.n - this.m;
        if (m0 > 0) this.rounds.push({ label: `首轮 m₀=${m0}`, target: m0, done: 0, isExcess: true });
        let k = Math.floor(this.m / 2);
        while (k >= 1) {
          this.rounds.push({ label: `compress(${k})`, target: k, done: 0, isExcess: false });
          k = Math.floor(k / 2);
        }
      }
      this.roundIdx = 0;
      this.focusIds = this.root ? [this.root.id] : [];
      this.activeEdgeToIds = [];
      this.lastAction = this.n <= 1
        ? '结点数 ≤ 1，无需旋转。'
        : `共 ${this.n} 个结点，满树基数 m = ${this.m}，多余叶 m₀ = ${this.n - this.m}。`;
    }

    syncRoot() {
      this.root = this.pseudo.right;
      if (this.root) recomputeStats(this.root);
    }

    /** 执行 Phase 1 的 1 步（有左孩子做右旋，无左孩子右移）；或 Phase 2 的 1 次左旋 */
    step() {
      if (this.phase === 'done') return { done: true, msg: this.lastAction };

      if (this.phase === 'vine') {
        const cur = this.tail.right;
        if (!cur) {
          this._enterCompress();
          return { done: this.phase === 'done', msg: this.lastAction };
        }
        if (cur.left) {
          const leftChild = cur.left;
          cur.left = leftChild.right;
          leftChild.right = cur;
          this.tail.right = leftChild;
          this.vineRotations++;
          this.syncRoot();
          this.focusIds = [leftChild.id, cur.id];
          this.activeEdgeToIds = [cur.id];
          this.lastAction = `Phase 1 右旋：${cur.key} 有左孩子 ${leftChild.key}，右旋将 ${leftChild.key} 拉进右链。`;
          return { done: false, rotated: 'R', msg: this.lastAction };
        }
        this.tail = cur;
        this.syncRoot();
        const nxt = this.tail.right;
        if (!nxt) {
          this._enterCompress();
        } else {
          this.focusIds = [nxt.id];
          this.activeEdgeToIds = [nxt.id];
          this.lastAction = `Phase 1 右移：${cur.key} 无左孩子，已并入右链，cur 移至 ${nxt.key}。`;
        }
        return { done: this.phase === 'done', rotated: null, msg: this.lastAction };
      }

      // Phase 2：隔点左旋
      const round = this.rounds[this.roundIdx];
      if (!round) {
        this.phase = 'done';
        this.focusIds = [];
        this.activeEdgeToIds = [];
        this.lastAction = `平衡完成：树高 ${treeHeight(this.root)}，总旋转 ${this.vineRotations + this.compressRotations} 次。`;
        return { done: true, msg: this.lastAction };
      }

      const child = this.tail.right;
      const rGrand = child ? child.right : null;
      if (!child || !rGrand) {
        this._advanceRound();
        return { done: this.phase === 'done', msg: this.lastAction };
      }

      this.tail.right = rGrand;
      child.right = rGrand.left;
      rGrand.left = child;
      this.tail = rGrand;

      this.compressRotations++;
      round.done++;
      this.syncRoot();
      this.focusIds = [rGrand.id, child.id];
      this.activeEdgeToIds = [child.id];
      this.lastAction = `Phase 2 左旋（${round.label} · ${round.done}/${round.target}）：${rGrand.key} 上位，${child.key} 折作左孩子。`;

      if (round.done >= round.target) this._advanceRound();
      return { done: this.phase === 'done', rotated: 'L', msg: this.lastAction };
    }

    /** Phase 1 推进至发生一次右旋或进入 Phase 2（用于沙盒“单步 Phase 1 右旋”） */
    stepPhase1Rotation() {
      if (this.phase !== 'vine') return { done: true, rotated: null, msg: 'Phase 1 已完成，请执行 Phase 2 左旋。' };
      let guard = 0;
      while (this.phase === 'vine' && guard++ < 200) {
        const r = this.step();
        if (r.rotated === 'R' || this.phase !== 'vine') return r;
      }
      return { done: this.phase === 'done', rotated: null, msg: this.lastAction };
    }

    _enterCompress() {
      if (!this.rounds.length) {
        this.phase = 'done';
        this.focusIds = [];
        this.activeEdgeToIds = [];
        this.lastAction = `右藤化完成（右旋 ${this.vineRotations} 次），树已平衡。`;
        return;
      }
      this.phase = 'compress';
      this.roundIdx = 0;
      this.tail = this.pseudo;
      this.focusIds = this.root ? [this.root.id] : [];
      this.activeEdgeToIds = [];
      const r0 = this.rounds[0];
      this.lastAction = `Phase 1 右藤完成（右旋 ${this.vineRotations} 次），进入 Phase 2：下一轮 ${r0.label}。`;
    }

    _advanceRound() {
      this.roundIdx++;
      if (this.roundIdx >= this.rounds.length) {
        this.phase = 'done';
        this.focusIds = [];
        this.activeEdgeToIds = [];
        const minH = this.n <= 0 ? 0 : Math.floor(Math.log2(this.n)) + 1;
        this.lastAction = `DSW 完成：最终树高 ${treeHeight(this.root)}（= ⌊log₂${this.n}⌋+1 = ${minH}），总旋转 ${this.vineRotations + this.compressRotations} 次（< 2n = ${2 * this.n}）。`;
      } else {
        this.tail = this.pseudo;
      }
    }

    finishPhase() {
      if (this.phase === 'done') return;
      const target = this.phase;
      let guard = 0;
      while (this.phase === target && guard++ < 500) this.step();
    }

    finishRound() {
      if (this.phase !== 'compress') return;
      const targetIdx = this.roundIdx;
      let guard = 0;
      while (this.phase === 'compress' && this.roundIdx === targetIdx && guard++ < 500) this.step();
    }
  }

  function plainBstInsert(root, key) {
    if (!isValidKey(key)) return { root, inserted: false };
    if (!root) return { root: makeNode(key), inserted: true };
    let cur = root;
    while (cur) {
      if (key === cur.key) return { root, inserted: false };
      if (key < cur.key) {
        if (!cur.left) { cur.left = makeNode(key); recomputeStats(root); return { root, inserted: true }; }
        cur = cur.left;
      } else {
        if (!cur.right) { cur.right = makeNode(key); recomputeStats(root); return { root, inserted: true }; }
        cur = cur.right;
      }
    }
    return { root, inserted: false };
  }

  function buildBstFromKeys(keys) {
    let r = null;
    for (const k of keys) r = plainBstInsert(r, k).root;
    return r;
  }

  function buildRightVine(n, step = 10) {
    let head = null, tail = null;
    for (let i = 1; i <= n; i++) {
      const nd = makeNode(i * step);
      if (!head) { head = nd; tail = nd; }
      else { tail.right = nd; tail = nd; }
    }
    if (head) recomputeStats(head);
    return head;
  }

  /* ========================================================================
     3. 实时不变式审计引擎
     ======================================================================== */
  function auditScapegoat(sg) {
    const all = collectInorder(sg.root, [], true);
    let ordered = true;
    for (let i = 1; i < all.length; i++) {
      if (all[i - 1].key >= all[i].key) { ordered = false; break; }
    }

    let violatedCount = 0;
    let firstBad = '';
    function checkWeight(nd) {
      if (!nd) return;
      if (isWeightViolated(nd, sg.alpha)) {
        violatedCount++;
        if (!firstBad) {
          const ls = nd.left ? nd.left.size : 0;
          const rs = nd.right ? nd.right.size : 0;
          firstBad = `结点 ${nd.key}（最大子 ${Math.max(ls, rs)} / 总 ${nd.size} > ${sg.alpha.toFixed(2)}）`;
        }
      }
      checkWeight(nd.left);
      checkWeight(nd.right);
    }
    checkWeight(sg.root);

    const active = sg.activeSize;
    const maxS = sg.maxSize;
    const halfOk = maxS === 0 || active * 2 >= maxS;
    const pct = maxS > 0 ? ((active / maxS) * 100).toFixed(1) : '100.0';

    const h = treeHeight(sg.root);
    const maxAllowedH = sg.totalSize <= 1 ? sg.totalSize : depthLimit(sg.alpha, Math.max(1, sg.totalSize)) + 2;
    const hOk = !sg.root || h <= maxAllowedH;

    return [
      {
        name: '1. BST 中序严格有序',
        ok: ordered,
        detail: all.length ? `共 ${all.length} 个物理结点（有效 ${active}），中序严格递增` : '空树'
      },
      {
        name: `2. 各子树 α-重量平衡 (α=${sg.alpha.toFixed(2)})`,
        ok: violatedCount === 0,
        detail: violatedCount === 0
          ? '所有子树均满足 max(size(L), size(R)) ≤ α·size(v)'
          : `${violatedCount} 处超过当前 α 阈值，如 ${firstBad}（可点重建修复）`
      },
      {
        name: '3. 墓碑控制 active ≥ maxSize / 2',
        ok: halfOk,
        detail: maxS === 0
          ? '空树（active = maxSize = 0）'
          : `active = ${active} / maxSize = ${maxS}（${pct}%，墓碑 ${sg.tombstoneCount} 个）`
      },
      {
        name: '4. 树高受控 h ≤ ⌊log(1/α) n⌋ + 2',
        ok: hOk,
        detail: sg.root
          ? `当前树高 h = ${h}，层数上界 ⌊log(1/${sg.alpha.toFixed(2)})(${sg.totalSize})⌋ + 2 = ${maxAllowedH}`
          : '空树高度 h = 0'
      }
    ];
  }

  function auditDsw(dsw) {
    const all = collectInorder(dsw.root, [], true);
    let ordered = true;
    for (let i = 1; i < all.length; i++) {
      if (all[i - 1].key >= all[i].key) { ordered = false; break; }
    }
    const totalRot = dsw.vineRotations + dsw.compressRotations;
    const rotOk = dsw.n === 0 || totalRot < 2 * dsw.n;
    const h = treeHeight(dsw.root);
    const idealH = dsw.n <= 0 ? 0 : Math.floor(Math.log2(dsw.n)) + 1;
    const shapeOk = dsw.phase !== 'done' || h === idealH;

    return [
      {
        name: '1. BST 中序严格递增',
        ok: ordered,
        detail: all.length ? `旋转全程保序，中序 ${all.length} 个键严格递增` : '空树'
      },
      {
        name: '2. 总旋转次数严格 < 2n',
        ok: rotOk,
        detail: `已右旋 ${dsw.vineRotations} + 已左旋 ${dsw.compressRotations} = ${totalRot} 次（上界 2n = ${2 * dsw.n}）`
      },
      {
        name: '3. 完全平衡树高 h = ⌊log₂n⌋ + 1',
        ok: shapeOk,
        detail: dsw.n === 0
          ? '空树高度 h = 0'
          : dsw.phase === 'done'
            ? `已平衡：树高 h = ${h} = ⌊log₂${dsw.n}⌋ + 1`
            : `进行中：当前树高 h = ${h}，目标完全平衡高 ${idealH}`
      },
      {
        name: '4. 额外辅助空间 O(1)',
        ok: true,
        detail: '仅用 pseudo / tail / cur 指针与轮次计数，无数组与递归栈'
      }
    ];
  }

  /* Node 环境单测钩子 */
  if (typeof document === 'undefined') {
    global._Ch05TestExports = {
      parseStrictInt,
      clampAlpha,
      ScapegoatTree,
      DSWStepper,
      auditScapegoat,
      auditDsw,
      treeHeight,
      depthLimit,
      dswMaxFullM,
      buildRightVine
    };
    return;
  }

  /* ========================================================================
     4. 浏览器 UI：公共辅助与视觉证明 SVG 绘制器
     ======================================================================== */
  const { BinaryTreeCanvas, renderAudit } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) {
      out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    }
    out += `<span>步骤 ${step + 1} / ${total}</span></div>`;
    return out;
  }

  function drawHeightGuide(svgEl, layout, limitDepth, labelText) {
    if (!svgEl || !layout || !layout.coords || !layout.coords.size) return;
    const vb = (svgEl.getAttribute('viewBox') || '0 0 580 330').split(/\s+/).map(Number);
    const W = vb[2] || 580;
    const H = vb[3] || 330;
    const parentMap = new Map();
    for (const n of layout.flat) parentMap.set(n.id, n.parentId);
    const ysByDepth = new Map();
    for (const n of layout.flat) {
      let d = 0, p = n.parentId;
      while (p !== null && p !== undefined) { d++; p = parentMap.get(p); }
      const pt = layout.coords.get(n.id);
      if (pt) ysByDepth.set(d, pt[1]);
    }
    const depths = [...ysByDepth.keys()].sort((a, b) => a - b);
    if (!depths.length) return;
    const maxD = depths[depths.length - 1];
    let yLine;
    if (limitDepth <= maxD && ysByDepth.has(limitDepth)) {
      const stepY = depths.length >= 2 ? (ysByDepth.get(depths[1]) - ysByDepth.get(depths[0])) : 50;
      yLine = ysByDepth.get(limitDepth) + stepY * 0.48;
    } else {
      yLine = Math.min(H - 16, ysByDepth.get(maxD) + 30);
    }
    let sumX = 0, cnt = 0;
    for (const pt of layout.coords.values()) {
      if (Math.abs(pt[1] - yLine) < 58) { sumX += pt[0]; cnt++; }
    }
    const putLeft = (cnt ? sumX / cnt : W / 2) >= W / 2;
    const notesG = svgEl.querySelector('.notes');
    if (!notesG) return;
    notesG.insertAdjacentHTML(
      'beforeend',
      `<line class="heightGuideLine" x1="18" y1="${yLine.toFixed(1)}" x2="${W - 18}" y2="${yLine.toFixed(1)}"/>` +
      `<text class="heightGuideLabel" x="${putLeft ? 22 : W - 22}" y="${(yLine - 6).toFixed(1)}" text-anchor="${putLeft ? 'start' : 'end'}">${escapeHtml(labelText)}</text>`
    );
  }

  /** 屏 5 视觉证明图：统一使用节点层数口径（根为第 1 层，n=1000 满树 10 层） */
  function renderScreen5Svg(svgEl, alpha) {
    const nRef = 1000;
    const idealH = Math.floor(Math.log2(nRef)) + 1; // 10 层（与本讲其余屏统一口径）
    const worstH = Math.floor(Math.log(nRef) / Math.log(1 / alpha)) + 1;
    const maxHCap = 72;

    const subSize = 100;
    const needIns = Math.ceil((alpha - 0.5) * subSize); // 5 .. 40
    const maxInsCap = 45;
    const amortConst = (1 / (alpha - 0.5)).toFixed(1);

    // 坐标系严格在 viewBox="0 0 580 315" 安全区内
    const baseY = 250;
    const barMaxH = 166;
    const rightBarMaxH = 128;

    const idealPx = (idealH / maxHCap) * barMaxH;
    const worstPx = Math.min(barMaxH, (worstH / maxHCap) * barMaxH);

    const halfPx = (50 / 100) * 184;
    const trigPx = (alpha * 100 / 100) * 184;
    const insBarPx = Math.min(rightBarMaxH, (needIns / maxInsCap) * rightBarMaxH);

    svgEl.innerHTML =
      `<line x1="290" y1="20" x2="290" y2="292" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="5 5"/>` +

      `<text x="150" y="28" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">① 最坏树高上界 (n = 1000)</text>` +
      `<text x="150" y="48" text-anchor="middle" font-size="12.5" fill="var(--sub)">⌊log<tspan dy="3" font-size="9.5">1/${alpha.toFixed(2)}</tspan><tspan dy="-3"> 1000⌋ + 1 = ${worstH} 层</tspan></text>` +
      `<line x1="42" y1="${baseY}" x2="262" y2="${baseY}" stroke="var(--ink)" stroke-width="2"/>` +
      `<rect x="68" y="${(baseY - idealPx).toFixed(1)}" width="54" height="${idealPx.toFixed(1)}" rx="3" fill="#d9d8d3" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<text x="95" y="${(baseY - idealPx - 7).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--ink)">${idealH}</text>` +
      `<text x="95" y="${baseY + 18}" text-anchor="middle" font-size="12.5" fill="var(--sub)">理想满树</text>` +
      `<text x="95" y="${baseY + 34}" text-anchor="middle" font-size="11.5" fill="var(--sub)">⌊log₂ n⌋ + 1</text>` +
      `<rect x="166" y="${(baseY - worstPx).toFixed(1)}" width="58" height="${worstPx.toFixed(1)}" rx="3" fill="var(--orange)" stroke="var(--copper)" stroke-width="2"/>` +
      `<text x="195" y="${(baseY - worstPx - 7).toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--copper)">${worstH}</text>` +
      `<text x="195" y="${baseY + 18}" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink)">α = ${alpha.toFixed(2)}</text>` +
      `<text x="195" y="${baseY + 34}" text-anchor="middle" font-size="11.5" fill="var(--copper)">≈ ${(1 / Math.log2(1 / alpha)).toFixed(2)}× log₂n</text>` +

      `<text x="435" y="28" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">② 重建前最少插入 (size = 100)</text>` +
      `<text x="435" y="48" text-anchor="middle" font-size="12.5" fill="var(--sub)">从 50% 歪到 ${(alpha * 100).toFixed(0)}% 需净增 (α−0.5)·size</text>` +
      `<rect x="342" y="60" width="184" height="16" rx="3" fill="#f2f1ed" stroke="var(--ink)" stroke-width="1.5"/>` +
      `<rect x="342" y="60" width="${halfPx.toFixed(1)}" height="16" fill="#d9d8d3"/>` +
      `<rect x="${(342 + halfPx).toFixed(1)}" y="60" width="${(trigPx - halfPx).toFixed(1)}" height="16" fill="var(--orange)"/>` +
      `<line x1="${(342 + halfPx).toFixed(1)}" y1="57" x2="${(342 + halfPx).toFixed(1)}" y2="79" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<text x="${(342 + halfPx - 4).toFixed(1)}" y="92" text-anchor="end" font-size="11" fill="var(--sub)">50%</text>` +
      `<text x="${(342 + trigPx + 4).toFixed(1)}" y="92" text-anchor="start" font-size="11" font-weight="700" fill="var(--copper)">${(alpha * 100).toFixed(0)}%</text>` +

      `<line x1="322" y1="${baseY}" x2="554" y2="${baseY}" stroke="var(--ink)" stroke-width="2"/>` +
      `<rect x="348" y="${(baseY - insBarPx).toFixed(1)}" width="62" height="${insBarPx.toFixed(1)}" rx="3" fill="#3d7a4f" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<text x="379" y="${(baseY - insBarPx - 7).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="#2c623d">≥ ${needIns} 次</text>` +
      `<text x="379" y="${baseY + 18}" text-anchor="middle" font-size="12.5" fill="var(--ink)">重建前最少插</text>` +
      `<text x="379" y="${baseY + 34}" text-anchor="middle" font-size="11.5" fill="var(--sub)">(α−0.5)·size</text>` +

      `<rect x="430" y="132" width="122" height="106" rx="5" fill="rgba(217,119,87,0.10)" stroke="var(--orange)" stroke-width="1.8"/>` +
      `<text x="491" y="156" text-anchor="middle" font-size="12" fill="var(--sub)">每次插入分摊</text>` +
      `<text x="491" y="182" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--copper)">1 / (α−0.5)</text>` +
      `<text x="491" y="206" text-anchor="middle" font-size="17" font-weight="700" fill="var(--ink)">≈ ${amortConst}</text>` +
      `<text x="491" y="226" text-anchor="middle" font-size="11.5" fill="var(--sub)">每层常数开销</text>` +

      `<text x="290" y="306" text-anchor="middle" font-size="12.2" font-weight="600" fill="var(--ink)">单层重建 O(size) ÷ 间隔 Ω(size) = O(1)，沿路径 O(log n) 层合计 ⇒ 均摊 O(log n)</text>`;
  }

  /** 屏 10 视觉证明图：DSW 两阶段旋转次数等比求和 < 2n（所有文字避开虚线与色块接缝！） */
  function renderScreen10Svg(svgEl, n) {
    const k = Math.floor(Math.log2(n + 1));
    const m = Math.pow(2, k) - 1;
    const m0 = n - m;
    const p1Max = n - 1;

    const rounds = [];
    if (m0 > 0) rounds.push({ lbl: `m₀=${m0}`, val: m0, col: '#c25937' });
    let cur = Math.floor(m / 2);
    const palette = ['#d97757', '#e59578', '#efb39b', '#f5cec0'];
    let pi = 0;
    while (cur >= 1) {
      rounds.push({ lbl: `${cur}`, val: cur, col: palette[pi % palette.length] });
      cur = Math.floor(cur / 2);
      pi++;
    }
    const p2Total = rounds.reduce((s, r) => s + r.val, 0);
    const grandMax = p1Max + p2Total;

    const barX = 96;
    const maxBarW = 368; // 右侧留足 116px 给总计/上界标签，绝不穿虚线不超 580！
    const unitPx = maxBarW / Math.max(2 * n, 1);
    const nMarkX = barX + n * unitPx;
    const twoNMarkX = barX + 2 * n * unitPx;

    let curX = barX;
    let p2Segments = '';
    for (const r of rounds) {
      const w = r.val * unitPx;
      p2Segments += `<rect x="${curX.toFixed(1)}" y="128" width="${Math.max(2, w - 1.5).toFixed(1)}" height="32" rx="2" fill="${r.col}" stroke="var(--ink)" stroke-width="1.4"/>`;
      if (w >= 26) {
        p2Segments += `<text x="${(curX + w / 2).toFixed(1)}" y="149" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff">${r.lbl}</text>`;
      }
      curX += w;
    }

    const p1W = p1Max * unitPx;
    const p2W = p2Total * unitPx;
    const labelRightX = nMarkX + 10;

    svgEl.innerHTML =
      `<text x="290" y="24" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--ink)">n = ${n} 个结点时，两阶段旋转次数的精确上界拆解</text>` +

      // 纵贯虚线标尺：n 与 2n
      `<line x1="${nMarkX.toFixed(1)}" y1="44" x2="${nMarkX.toFixed(1)}" y2="250" stroke="#3d7a4f" stroke-width="1.8" stroke-dasharray="5 4"/>` +
      `<text x="${nMarkX.toFixed(1)}" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="#2c623d">n = ${n}</text>` +
      `<line x1="${twoNMarkX.toFixed(1)}" y1="44" x2="${twoNMarkX.toFixed(1)}" y2="250" stroke="var(--copper)" stroke-width="1.8" stroke-dasharray="5 4"/>` +
      `<text x="${twoNMarkX.toFixed(1)}" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)">2n = ${2 * n}</text>` +

      // 行 1：Phase 1 右旋上界（标签严格放在绿虚线右侧，零穿线！）
      `<text x="86" y="75" text-anchor="end" font-size="13" font-weight="700" fill="var(--ink)">Phase 1</text>` +
      `<text x="86" y="92" text-anchor="end" font-size="11.5" fill="var(--sub)">右旋上界</text>` +
      `<rect x="${barX}" y="60" width="${p1W.toFixed(1)}" height="32" rx="3" fill="var(--ink)"/>` +
      `<text x="${labelRightX.toFixed(1)}" y="81" font-size="13" font-weight="700" fill="var(--ink)" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">≤ ${p1Max} 次 (= n−1)</text>` +

      // 行 2：Phase 2 等比左旋拆解（标签同样在绿虚线右侧对齐，零穿线！）
      `<text x="86" y="143" text-anchor="end" font-size="13" font-weight="700" fill="var(--copper)">Phase 2</text>` +
      `<text x="86" y="160" text-anchor="end" font-size="11.5" fill="var(--sub)">等比左旋</text>` +
      p2Segments +
      `<text x="${labelRightX.toFixed(1)}" y="149" font-size="13" font-weight="700" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">= ${p2Total} 次 (&lt; n)</text>` +

      // 行 3：全程总计（黑/橙段各居各自段内，总计放 2n 虚线右侧清晰无跨缝！）
      `<text x="86" y="211" text-anchor="end" font-size="13" font-weight="700" fill="var(--ink)">全程总计</text>` +
      `<text x="86" y="228" text-anchor="end" font-size="11.5" fill="var(--sub)">最坏合计</text>` +
      `<rect x="${barX}" y="196" width="${p1W.toFixed(1)}" height="32" rx="3" fill="var(--ink)"/>` +
      `<rect x="${(barX + p1W + 1).toFixed(1)}" y="196" width="${Math.max(2, p2W - 1).toFixed(1)}" height="32" rx="3" fill="var(--orange)"/>` +
      (p1W >= 46 ? `<text x="${(barX + p1W / 2).toFixed(1)}" y="217" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">≤${p1Max}</text>` : '') +
      (p2W >= 40 ? `<text x="${(barX + p1W + p2W / 2).toFixed(1)}" y="217" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">+${p2Total}</text>` : '') +
      `<text x="${(twoNMarkX + 10).toFixed(1)}" y="217" font-size="13" font-weight="700" fill="var(--copper)">= ${grandMax} &lt; ${2 * n}</text>` +

      // 底部证明结论条
      `<rect x="24" y="264" width="532" height="40" rx="5" fill="rgba(217,119,87,0.10)" stroke="var(--orange)" stroke-width="1.6"/>` +
      `<text x="290" y="289" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--ink)">Phase 1 ≤ n−1，Phase 2 = ${rounds.map(r => r.val).join(' + ')} = ${p2Total} (&lt; n) ⇒ 总计 ${grandMax} &lt; 2n，空间 O(1)</text>`;
  }

  /* ========================================================================
     5. 10 屏引导推演 + 双模式沙盒状态机
     ======================================================================== */
  const state = {
    mode: 'story',
    screen: 0,
    // 屏 1：3 步总览（0 歪树 -> 1 插 60 失衡 -> 2 重建后）
    s1Step: 0,
    // 屏 2：α=0.7 寻找最高替罪羊（0 初始 11 点 -> 1 插 90 深度 7>6 -> 2 查 85/80 -> 3 查 75..60 -> 4 查根 50 锁定 60）
    s2Step: 0,
    // 屏 3：重建三步（0 锁定 60 -> 1 拍平数组 -> 2 二分满树 -> 3 接回父 50）
    s3Step: 0,
    // 屏 4：惰性删除（8 结点树，可点任意点或点按钮，跌破 0.5 亮起全局重建）
    s4Sg: null,
    s4LastMsg: '',
    // 屏 5：α 连续调节
    s5Alpha: 0.70,
    // 屏 6：DSW 总览 3 步
    s6Step: 0,
    // 屏 7：Phase 1 逐次右旋慢动作
    s7Dsw: null,
    // 屏 8：Phase 2a 10 结点右藤消化 m0=3
    s8Dsw: null,
    // 屏 9：Phase 2b 7 结点主干 compress(3) -> compress(1)
    s9Dsw: null,
    // 屏 10：DSW 柱条证明 n 滑块
    s10N: 10,

    // 定时器集中管理
    storyTimer: null,
    sbTimer: null,

    // 自由沙盒
    sbTab: 'sg',
    sbSg: null,
    sbSgSelId: null,
    sbSgFocus: [],
    sbSgSeqCursor: 85,
    sbDsw: null
  };

  function makeS4Tree() {
    const sg = new ScapegoatTree(0.70);
    const nodes = [10, 20, 30, 40, 50, 60, 70, 80].map((k, i) => makeNode(k, 400 + i));
    sg.root = buildBalancedFromNodes(nodes, 0, nodes.length - 1);
    recomputeStats(sg.root);
    sg.maxSize = 8;
    return sg;
  }

  function makeS7Dsw() {
    // 7 结点 BST，4 次右旋即可完整拉成递增右藤
    const r = buildBstFromKeys([40, 20, 60, 10, 30, 50, 70]);
    return new DSWStepper(r);
  }

  function makeS8Dsw() {
    const dsw = new DSWStepper(buildRightVine(10, 10));
    dsw.finishPhase(); // 10 点已是右藤，0 次右旋直接进入 Phase 2a（m0 = 3）
    dsw.lastAction = '10 点右藤就绪：最大满树 m = 7，需先在藤头执行 m₀ = 3 次隔点左旋。';
    return dsw;
  }

  function makeS9Dsw() {
    const dsw = new DSWStepper(buildRightVine(10, 10));
    dsw.finishPhase(); // 跳过 Phase 1
    dsw.finishRound(); // 先完成 m0 = 3 首轮，留下 7 点主干 + 3 个底层左叶
    dsw.lastAction = '7 点主干已就绪（3 个多余叶已藏底层）：点击下方开始 compress(3) → compress(1)。';
    return dsw;
  }

  function makeSbSgExample() {
    const sg = new ScapegoatTree(0.70);
    [40, 20, 60, 10, 30, 50, 70, 25, 35].forEach(k => sg.insert(k, { autoRebuild: true }));
    return sg;
  }

  function makeSbDswSkew() {
    return new DSWStepper(buildBstFromKeys([50, 20, 70, 10, 35, 30, 40, 60, 85, 80]));
  }

  function resetAllStoryState() {
    state.screen = 0;
    state.s1Step = 0;
    state.s2Step = 0;
    state.s3Step = 0;
    state.s4Sg = makeS4Tree();
    state.s4LastMsg = '初始 8 个有效结点（100%）。点击树上结点或下方按钮执行惰性删除。';
    state.s5Alpha = 0.70;
    state.s6Step = 0;
    state.s7Dsw = makeS7Dsw();
    state.s8Dsw = makeS8Dsw();
    state.s9Dsw = makeS9Dsw();
    state.s10N = 10;
  }

  let activeStoryCanvas = null;
  let sbCanvas = null;

  function stopAllTimers() {
    if (state.storyTimer) {
      clearInterval(state.storyTimer);
      state.storyTimer = null;
    }
    if (state.sbTimer) {
      clearInterval(state.sbTimer);
      state.sbTimer = null;
      const autoBtn = $('#sbDswAuto');
      if (autoBtn) autoBtn.textContent = '自动慢放平衡';
    }
    if (activeStoryCanvas && activeStoryCanvas.rafId) {
      cancelAnimationFrame(activeStoryCanvas.rafId);
      activeStoryCanvas.rafId = 0;
    }
    if (sbCanvas && sbCanvas.rafId) {
      cancelAnimationFrame(sbCanvas.rafId);
      sbCanvas.rafId = 0;
    }
  }

  const mount = $('#storyMount');

  /* ========================================================================
     6. 10 屏逐屏渲染实现
     ======================================================================== */
  // 屏 1：不旋转、不存高度/颜色，能平衡吗？
  function renderS1() {
    const st = state.s1Step;
    const n10 = () => makeNode(10, 101);
    const n20 = () => makeNode(20, 102);
    const n30 = () => makeNode(30, 103);
    const n40 = () => makeNode(40, 104);
    const n50 = () => makeNode(50, 105);
    const n60 = () => makeNode(60, 106);

    function buildTree(step) {
      if (step === 0) {
        const a = n20(); a.left = n10();
        const b = n30(); const c = n40(); c.right = n50(); b.right = c; a.right = b;
        recomputeStats(a); return a;
      }
      if (step === 1) {
        const a = n20(); a.left = n10();
        const b = n30(); const c = n40(); const d = n50(); d.right = n60(); c.right = d; b.right = c; a.right = b;
        recomputeStats(a); return a;
      }
      const arr = [n10(), n20(), n30(), n40(), n50(), n60()];
      return buildBalancedFromNodes(arr, 0, arr.length - 1);
    }

    const root = buildTree(st);
    const subs = {};
    collectInorder(root, [], true).forEach(nd => { subs[nd.id] = `s=${nd.size}`; });
    const h = treeHeight(root);
    const focusIds = st === 0 ? [] : st === 1 ? [102, 106] : [103];
    const badges = st === 1 ? { 102: '右重 4/6 > α', 106: '新插' } : st === 2 ? { 103: '重建新根' } : {};
    const msgs = [
      '<strong>步 1（像普通 BST）</strong>：结点不存高度也不存颜色，平时只做最简单的 BST 插入，零旋转。',
      '<strong>步 2（歪到超标）</strong>：再插 <b>60</b> 后树高飙到 5 层，根 20 右子树占比超过 α，触发重建。',
      '<strong>步 3（整棵重建）</strong>：直接把失衡子树重构成完全平衡树，树高从 <b>5 → 3</b>，代码极简！'
    ];
    const inorderStr = collectInorder(root, [], true).map(x => x.key).join(', ');

    $('#storyEyebrow').textContent = '替罪羊树的核心思想：平时不管，歪超标时原地拍平重来';
    if (!$('#s1Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 580 325" role="img" aria-label="替罪羊树核心思想演示"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">遇到不能旋转的树怎么办？替罪羊树思路</h2>` +
        `<p class="promptText">带高维或复杂聚合信息的树（如 k-d 树）没法做旋转，红黑树规则也繁琐。替罪羊树平时像普通 BST 直接插，只在子树歪超比例 α 时整棵原地重排。</p>` +
        `<div id="s1Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s1Back">← 上一步</button><button class="sketchBtn" id="s1Next"></button></div>` +
        `<div class="formulaReveal" id="s1Rev"></div>` +
        `<div class="invStrip" id="s1Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s1Svg'));
      $('#s1Back').onclick = () => { if (state.s1Step > 0) { state.s1Step--; renderS1(); } };
      $('#s1Next').onclick = () => { state.s1Step = (state.s1Step + 1) % 3; renderS1(); };
    }
    activeStoryCanvas.draw(root, { focusIds, badges, subs });
    $('#s1Dots').innerHTML = microDotsHtml(st, 3);
    $('#s1Back').disabled = (st === 0);
    $('#s1Next').textContent = ['① 插入 60（观察歪斜）', '② 整棵原地重建', '重播'][st];
    $('#s1Rev').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s1Rev').innerHTML = msgs[st];
    $('#s1Inv').innerHTML =
      `<span>中序：<b class="ok">${escapeHtml(inorderStr)}</b></span>` +
      `<span>树高：<b class="${st === 1 ? 'bad' : 'ok'}">${h}</b></span>` +
      `<span>旋转次数：<b>0</b></span>`;
  }

  // 屏 2：核心指标：α-重量平衡与寻找最高替罪羊（α = 0.7）
  function renderS2() {
    const st = state.s2Step;
    const alpha = 0.70;
    function makeTree(with90) {
      const m = (k, id) => makeNode(k, id);
      const r50 = m(50, 201);
      const n20 = m(20, 202), n10 = m(10, 203), n30 = m(30, 204), n25 = m(25, 205);
      n30.left = n25; n20.left = n10; n20.right = n30; r50.left = n20;

      const chain = [m(60, 206), m(65, 207), m(70, 208), m(75, 209), m(80, 210), m(85, 211)];
      if (with90) chain.push(m(90, 212));
      for (let i = 0; i < chain.length - 1; i++) chain[i].right = chain[i + 1];
      r50.right = chain[0];
      recomputeStats(r50);
      return r50;
    }

    const root = makeTree(st >= 1);
    const n = root.size;
    const lim = depthLimit(alpha, n); // n=11 -> 6; n=12 -> 6
    const subs = {};
    collectInorder(root, [], true).forEach(nd => { subs[nd.id] = `s=${nd.size}`; });

    const focusMap = [
      [],
      [212],
      [210, 211],
      [206, 207, 208, 209],
      [206]
    ];
    const edgeMap = [
      [],
      [206, 207, 208, 209, 210, 211, 212],
      [211, 212],
      [207, 208, 209, 210],
      [206]
    ];
    const badgeMap = [
      { 211: '深度 6 ≤ 6' },
      { 212: '深度 7 > 6!' },
      { 211: '1/2=50% ✓', 210: '2/3=67% ✓' },
      { 209: '75% ✗', 208: '80% ✗', 207: '83% ✗', 206: '86% ✗' },
      { 201: '根 7/12=58% ✓', 206: '最高替罪羊!' }
    ];
    const msgs = [
      '设定 <b>α = 0.70</b>，11 结点允许最大深度 ⌊log<sub>1/0.7</sub> 11⌋ = <b>6</b>。当前最深叶 85 刚好压线。',
      '<strong>步 1（插入 90 超标）</strong>：新叶 90 深度达 <b>7 > 6</b>！沿插入路径向上逐点检查 size(child) > 0.7·size(node)。',
      '<strong>步 2（底段未超标）</strong>：85 占比 1/2 = 50% ✓，80 占比 2/3 = 67% ✓，都 ≤ 70%，继续向上检查。',
      '<strong>步 3（中段连片失衡）</strong>：75 (75%)、70 (80%)、65 (83%)、60 (86%) 全部超过 70%！还要再往上查到根。',
      '<strong>步 4（锁定最高替罪羊）</strong>：根 50 右子占比 7/12 = 58% ✓ 平衡！因此最靠近根的失衡祖先 <strong>60</strong> 就是替罪羊！'
    ];

    $('#storyEyebrow').textContent = 'α = 0.70：先由深度超标触发，再沿路径向上锁定最靠近根的失衡祖先';
    if (!$('#s2Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 580 340" role="img" aria-label="寻找最高替罪羊"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">核心指标：α-重量平衡与寻找最高替罪羊</h2>` +
        `<p class="promptText">给定 α = 0.7，插入导致深度超标后，沿插入路径向上检查 size(child) &gt; α·size(node)，取最靠近根的失衡祖先。</p>` +
        `<div id="s2Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s2Back">← 上一步</button><button class="sketchBtn" id="s2Next"></button></div>` +
        `<div class="formulaReveal" id="s2Rev"></div>` +
        `<div class="invStrip" id="s2Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s2Svg'));
      $('#s2Back').onclick = () => { if (state.s2Step > 0) { state.s2Step--; renderS2(); } };
      $('#s2Next').onclick = () => { state.s2Step = (state.s2Step + 1) % 5; renderS2(); };
    }
    const layout = activeStoryCanvas.draw(root, {
      focusIds: focusMap[st],
      activeEdgeToIds: edgeMap[st],
      badges: badgeMap[st],
      subs
    });
    drawHeightGuide(
      $('#s2Svg'),
      layout,
      lim,
      `深度(边数)上限 ⌊log(1/0.7)(${n})⌋ = ${lim}`
    );
    $('#s2Dots').innerHTML = microDotsHtml(st, 5);
    $('#s2Back').disabled = (st === 0);
    $('#s2Next').textContent = ['① 插入 90 触发超标', '② 检查 85 与 80', '③ 检查 75→60', '④ 检查根 50 锁定替罪羊', '重播'][st];
    $('#s2Rev').className = 'formulaReveal' + (st === 4 ? ' isOk' : '');
    $('#s2Rev').innerHTML = msgs[st];
    $('#s2Inv').innerHTML =
      `<span>α = <b>0.70</b></span>` +
      `<span>结点 n = <b>${n}</b></span>` +
      `<span>最深叶深度：<b class="${st >= 1 ? 'bad' : 'ok'}">${st >= 1 ? 7 : 6} / ${lim}</b></span>`;
  }

  // 屏 3：重建三步慢动作（拍平 → 二分 → 接回）
  function renderS3() {
    const st = state.s3Step;
    const m = (k, id) => makeNode(k, id);
    function buildTree(step) {
      const r50 = m(50, 301);
      const n20 = m(20, 302), n10 = m(10, 303), n30 = m(30, 304), n25 = m(25, 305);
      n30.left = n25; n20.left = n10; n20.right = n30; r50.left = n20;

      const arr = [m(60, 306), m(65, 307), m(70, 308), m(75, 309), m(80, 310), m(85, 311), m(90, 312)];
      if (step <= 1) {
        for (let i = 0; i < arr.length - 1; i++) arr[i].right = arr[i + 1];
        r50.right = arr[0];
      } else {
        r50.right = buildBalancedFromNodes(arr, 0, arr.length - 1);
      }
      recomputeStats(r50);
      return r50;
    }

    const root = buildTree(st);
    const h = treeHeight(root);
    const subKeys = [60, 65, 70, 75, 80, 85, 90];
    const focusMap = [
      [306],
      [306, 307, 308, 309, 310, 311, 312],
      [309, 307, 311],
      [301, 309]
    ];
    const cutEdges = st === 2 ? [309] : [];
    const activeEdges = st === 3 ? [309] : st === 0 ? [306] : [];
    const badges = st === 0
      ? { 301: '原父指针', 306: '替罪羊 60' }
      : st === 1
        ? { 306: '中序起点', 309: '中点 75' }
        : st === 2
          ? { 309: '中点新根', 307: '左中点', 311: '右中点' }
          : { 301: '50.right → 75', 309: '接回完成 ✓' };

    const msgs = [
      '已锁定替罪羊子树 <b>60</b>（共 7 点，高 7 层），它挂在父结点 <b>50</b> 的右指针下。',
      '<strong>步 1（中序拍平）</strong>：按中序遍历将子树 7 点依次压入有序数组 [60, 65, 70, 75, 80, 85, 90]，天然有序！',
      '<strong>步 2（二分建满树）</strong>：取中点 <b>75</b> 作新根，左右半段各取中点 <b>65</b>、<b>85</b> 递归连接成 3 层满树。',
      '<strong>步 3（接回父指针）</strong>：将 <b>50.right</b> 指向新根 <b>75</b>！中序 100% 守恒，整树高从 <b>8 骤降为 4</b>！'
    ];

    $('#storyEyebrow').textContent = '无需分情况讨论左旋右旋：拍平 → 二分 → 接回三步通吃一切失衡';
    if (!$('#s3Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s3Svg" viewBox="0 0 580 340" role="img" aria-label="替罪羊重建三步动画"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">重建三步慢动作：拍平 → 二分 → 接回</h2>` +
        `<p class="promptText">把替罪羊子树按中序压进数组，再取中点二分连成满二叉树，最后接回原父结点。</p>` +
        `<div id="s3Dots"></div>` +
        `<div class="flatStrip" id="s3Flat"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s3Back">← 上一步</button><button class="sketchBtn" id="s3Next"></button></div>` +
        `<div class="formulaReveal" id="s3Rev"></div>` +
        `<div class="invStrip" id="s3Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s3Svg'));
      $('#s3Back').onclick = () => { if (state.s3Step > 0) { state.s3Step--; renderS3(); } };
      $('#s3Next').onclick = () => { state.s3Step = (state.s3Step + 1) % 4; renderS3(); };
    }

    activeStoryCanvas.draw(root, {
      focusIds: focusMap[st],
      activeEdgeToIds: activeEdges,
      cutEdgeToIds: cutEdges,
      badges
    });
    $('#s3Dots').innerHTML = microDotsHtml(st, 4);
    $('#s3Back').disabled = (st === 0);
    $('#s3Flat').innerHTML = st === 0
      ? '<span>中序数组：<em>点击开始中序拍平…</em></span>'
      : '<span>中序数组：</span>' + subKeys.map((k, i) => {
          const cls = st >= 1 && i === 3 ? 'isMid' : st >= 2 && (i === 1 || i === 5) ? 'isSubMid' : '';
          return `<span class="flatCell ${cls}">${k}</span>`;
        }).join('');
    $('#s3Next').textContent = ['① 中序拍平进数组', '② 二分连成满树', '③ 接回父结点 50', '重播'][st];
    $('#s3Rev').className = 'formulaReveal' + (st === 3 ? ' isOk' : '');
    $('#s3Rev').innerHTML = msgs[st];
    const allInorder = collectInorder(root, [], true).map(x => x.key).join(',');
    $('#s3Inv').innerHTML =
      `<span>整树高：<b class="${st >= 2 ? 'ok' : 'bad'}">${h} 层</b></span>` +
      `<span>中序守恒：<b class="ok">✓ (${escapeHtml(allInorder)})</b></span>`;
  }

  // 屏 4：惰性删除（墓碑标记）与全局重建触发
  function renderS4() {
    if (!state.s4Sg) state.s4Sg = makeS4Tree();
    const sg = state.s4Sg;
    const active = sg.activeSize;
    const maxS = Math.max(1, sg.maxSize);
    const ratio = active / maxS;
    const pct = (ratio * 100).toFixed(1);
    const belowHalf = active * 2 < sg.maxSize;

    const focusIds = [];
    const subs = {};
    collectInorder(sg.root, [], true).forEach(nd => {
      subs[nd.id] = nd.deleted ? '墓碑' : `s=${nd.size}`;
      if (nd.deleted) focusIds.push(nd.id);
    });

    const delOrder = [10, 20, 30, 50, 70, 60, 80, 40];
    const nextAlive = delOrder.find(k => {
      const r = sg.find(k);
      return r.status === 'found';
    });

    $('#storyEyebrow').textContent = '直接点击树上任意有效结点打墓碑标记；当有效占比跌破 0.5 时触发全局清理';
    if (!$('#s4Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 580 325" role="img" aria-label="惰性删除与墓碑清理"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">惰性删除（墓碑标记）与全局重建</h2>` +
        `<p class="promptText">删除结点时不改树结构，只画斜线打墓碑标记；一旦有效数 / 历史峰值跌破 0.5，立刻全局清墓碑重建。</p>` +
        `<div class="ratioBarWrap">` +
        `  <div class="ratioBarHead"><span>有效占比 active / maxSize</span><b id="s4RatioTxt"></b></div>` +
        `  <div class="ratioTrack"><div class="ratioFill" id="s4RatioFill"></div><div class="ratioMark"></div></div>` +
        `</div>` +
        `<div class="leanCtrl">` +
        `  <button class="sketchBtn" id="s4DelBtn"></button>` +
        `  <button class="sketchBtn" id="s4CleanBtn" hidden>⚡ 跌破 0.5：立即全局清墓碑重建</button>` +
        `  <button class="back" id="s4ResetBtn">重置 8 点树</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s4Rev"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s4Svg'));
      $('#s4ResetBtn').onclick = () => {
        state.s4Sg = makeS4Tree();
        state.s4LastMsg = '已重置 8 结点平衡树（active = 8, maxSize = 8）。';
        renderS4();
      };
      $('#s4CleanBtn').onclick = () => {
        const r = state.s4Sg.globalRebuild();
        state.s4LastMsg = `<strong>全局重建完成！</strong>一次性清除 ${r.cleaned} 个墓碑，剩余 ${r.activeAfter} 个有效结点重构成完全平衡树，maxSize 重置为 ${r.activeAfter}！`;
        renderS4();
      };
    }

    function doMark(k) {
      const r = state.s4Sg.lazyDelete(k, { autoGlobal: false });
      if (r.status !== 'deleted') return;
      if (r.belowHalf) {
        state.s4LastMsg = `标记 <b>${k}</b> 后有效数降至 <b>${state.s4Sg.activeSize} / ${state.s4Sg.maxSize}（${((state.s4Sg.activeSize / state.s4Sg.maxSize) * 100).toFixed(1)}%）&lt; 50%</b>！请点击按钮执行全局清墓碑重建。`;
      } else {
        state.s4LastMsg = `已给 <b>${k}</b> 打上删除斜线（deleted = true），树结构不动；当前有效 ${state.s4Sg.activeSize} / ${state.s4Sg.maxSize} ≥ 50%。`;
      }
      renderS4();
    }

    activeStoryCanvas.draw(sg.root, {
      focusIds,
      subs,
      pickAll: true,
      onNodeClick: (_id, nd) => {
        if (!nd.deleted) doMark(nd.key);
      }
    });

    const delBtn = $('#s4DelBtn');
    const cleanBtn = $('#s4CleanBtn');
    delBtn.hidden = belowHalf;
    delBtn.disabled = nextAlive === undefined;
    delBtn.textContent = nextAlive !== undefined ? `惰性删除 ${nextAlive}` : '全部已删';
    delBtn.onclick = () => { if (nextAlive !== undefined) doMark(nextAlive); };

    cleanBtn.hidden = !belowHalf;

    const rTxt = $('#s4RatioTxt');
    rTxt.textContent = `${active} / ${sg.maxSize} = ${pct}%`;
    rTxt.className = belowHalf ? 'bad' : '';
    const rFill = $('#s4RatioFill');
    rFill.style.width = `${Math.max(0, Math.min(100, ratio * 100)).toFixed(1)}%`;
    rFill.className = 'ratioFill' + (belowHalf ? ' isLow' : ratio <= 0.625 ? ' isWarn' : '');

    $('#s4Rev').className = 'formulaReveal' + (sg.tombstoneCount === 0 && sg.globalRebuilds > 0 ? ' isOk' : '');
    $('#s4Rev').innerHTML = state.s4LastMsg;
  }

  // 屏 5：视觉证明与 α 连续调节权衡（滑块原地刷新！）
  function renderS5() {
    $('#storyEyebrow').textContent = '连续拖动 α 滑块：观察最坏树高上界与重建前积累插入数的反向权衡';
    if (!$('#s5Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 580 315" role="img" aria-label="α 连续调节视觉证明图"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">视觉证明：为何均摊仍是 O(log n)？</h2>` +
        `<p class="promptText">每棵 size 结点子树刚重建完左右对半，下次触发重建前必先积累至少 (α − 0.5)·size 次插入，正好摊平重建开销！</p>` +
        `<label class="leanSlider">平衡因子 α <input type="range" id="s5Alpha" min="0.55" max="0.90" step="0.01" value="${state.s5Alpha.toFixed(2)}"><b id="s5AlphaVal">${state.s5Alpha.toFixed(2)}</b></label>` +
        `<div class="leanCtrl">` +
        `  <button class="pillBtn" data-a5="0.55" aria-pressed="false">α=0.55 严格</button>` +
        `  <button class="pillBtn isOrange" data-a5="0.70" aria-pressed="true">α=0.70 推荐</button>` +
        `  <button class="pillBtn" data-a5="0.90" aria-pressed="false">α=0.90 松弛</button>` +
        `</div>` +
        `<div class="formulaReveal isOk" id="s5Rev"></div>` +
        `</div></div>`;
      $('#s5Alpha').addEventListener('input', e => {
        state.s5Alpha = clampAlpha(e.target.value);
        updateS5InPlace();
      });
      mount.querySelectorAll('[data-a5]').forEach(btn => {
        btn.onclick = () => {
          state.s5Alpha = clampAlpha(btn.dataset.a5);
          $('#s5Alpha').value = state.s5Alpha.toFixed(2);
          updateS5InPlace();
        };
      });
    }
    updateS5InPlace();
  }

  function updateS5InPlace() {
    const a = state.s5Alpha;
    const slider = $('#s5Alpha');
    if (slider && Math.abs(Number(slider.value) - a) > 1e-4) slider.value = a.toFixed(2);
    $('#s5AlphaVal').textContent = a.toFixed(2);
    renderScreen5Svg($('#s5Svg'), a);
    mount.querySelectorAll('[data-a5]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(Math.abs(Number(btn.dataset.a5) - a) < 0.005));
    });
    const worstH = Math.floor(Math.log(1000) / Math.log(1 / a));
    const needIns = Math.ceil((a - 0.5) * 100);
    const tip = a <= 0.60
      ? `<b>偏向严格平衡</b>：树高仅 ${worstH} 层，但 100 点子树只需再插 ${needIns} 次就重建，插入常数大。`
      : a >= 0.82
        ? `<b>偏向懒惰松弛</b>：100 点子树要净插 ${needIns} 次才重建，插入极快，但最坏查找拖到 ${worstH} 层。`
        : `<b>工程黄金区（0.65–0.75）</b>：最坏高度约 ${worstH} 层，每 100 点至少攒够 ${needIns} 次插入才重建，读写双优！`;
    $('#s5Rev').innerHTML = tip;
  }

  // 屏 6：DSW 痛点与思路总览
  function renderS6() {
    const st = state.s6Step;
    const mk = (k, id) => makeNode(k, id);
    function buildTree(step) {
      const ns = [10, 20, 30, 40, 50, 60, 70].map((k, i) => mk(k, 601 + i));
      if (step === 0) {
        const a = mk(50, 605), b = mk(20, 602), c = mk(10, 601), d = mk(30, 603), e = mk(40, 604), f = mk(60, 606), g = mk(70, 607);
        d.right = e; b.left = c; b.right = d; f.right = g; a.left = b; a.right = f;
        recomputeStats(a); return a;
      }
      if (step === 1) {
        for (let i = 0; i < ns.length - 1; i++) ns[i].right = ns[i + 1];
        recomputeStats(ns[0]); return ns[0];
      }
      return buildBalancedFromNodes(ns, 0, ns.length - 1);
    }

    const root = buildTree(st);
    const msgs = [
      '<strong>痛点</strong>：替罪羊树重建要先建 O(n) 中序数组。若内存受限、只给 <b>O(1) 指针空间</b>，如何把这棵歪树变满树？',
      '<strong>Phase 1（树转右藤）</strong>：只靠右旋，原地把所有左孩子依次拉进右链，变成一根有序右藤，<b>0 额外数组</b>！',
      '<strong>Phase 2（右藤折满树）</strong>：按轮次对右藤隔点左旋，原地折叠成高度最小的完全平衡树！'
    ];
    const badges = st === 0 ? { 605: '歪斜 BST' } : st === 1 ? { 601: '有序右藤' } : { 604: '完全平衡 ✓' };

    $('#storyEyebrow').textContent = 'Day–Stout–Warren（DSW）算法：0 辅助数组、0 递归栈，原地完全平衡';
    if (!$('#s6Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s6Svg" viewBox="0 0 580 330" role="img" aria-label="DSW 两阶段总览"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">不给 O(n) 空间，怎么原地完全平衡？</h2>` +
        `<p class="promptText">DSW 算法只用常数个指针，分两步走：先全部右旋压成右斜藤，再按轮次隔点左旋折成完全平衡树。</p>` +
        `<div id="s6Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s6Back">← 上一步</button><button class="sketchBtn" id="s6Next"></button></div>` +
        `<div class="formulaReveal" id="s6Rev"></div>` +
        `<div class="invStrip" id="s6Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s6Svg'));
      $('#s6Back').onclick = () => { if (state.s6Step > 0) { state.s6Step--; renderS6(); } };
      $('#s6Next').onclick = () => { state.s6Step = (state.s6Step + 1) % 3; renderS6(); };
    }
    activeStoryCanvas.draw(root, { focusIds: st === 1 ? [601, 604, 607] : st === 2 ? [604] : [], badges });
    $('#s6Dots').innerHTML = microDotsHtml(st, 3);
    $('#s6Back').disabled = (st === 0);
    $('#s6Next').textContent = ['① 看 Phase 1：压成右藤', '② 看 Phase 2：折成满树', '重播'][st];
    $('#s6Rev').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s6Rev').innerHTML = msgs[st];
    $('#s6Inv').innerHTML =
      `<span>额外空间：<b class="ok">O(1)</b></span>` +
      `<span>当前树高：<b>${treeHeight(root)} 层</b></span>` +
      `<span>中序：<b class="ok">10..70 守恒</b></span>`;
  }

  // 屏 7：Phase 1：树转右藤（Tree-to-Vine）逐次右旋慢动作
  function renderS7() {
    if (!state.s7Dsw) state.s7Dsw = makeS7Dsw();
    const dsw = state.s7Dsw;
    const isVineDone = dsw.phase !== 'vine';
    const curNd = dsw.phase === 'vine' ? dsw.tail.right : null;

    const badges = {};
    const subs = {};
    let leftCount = 0;
    collectInorder(dsw.root, [], true).forEach(nd => {
      if (nd.left) leftCount++;
      subs[nd.id] = nd.left ? '有左' : '无左';
    });
    if (curNd) badges[curNd.id] = 'cur';

    $('#storyEyebrow').textContent = 'Phase 1：只要 cur 有左孩子就右旋，否则右移；每个点最多被右旋 1 次';
    if (!$('#s7Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s7Svg" viewBox="0 0 580 340" role="img" aria-label="DSW Phase 1 右旋藤蔓化"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">Phase 1：树转右藤逐次右旋慢动作</h2>` +
        `<p class="promptText">指针 cur 沿右链向下扫描：只要有左孩子就做一次右旋把它拉进右链；没有左孩子就向右前进一步。</p>` +
        `<div class="leanCtrl">` +
        `  <button class="sketchBtn" id="s7Step">单步执行</button>` +
        `  <button class="sketchBtn" id="s7Auto">一键慢放</button>` +
        `  <button class="back" id="s7Reset">重置</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s7Rev"></div>` +
        `<div class="invStrip" id="s7Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s7Svg'));
      $('#s7Step').onclick = () => {
        stopAllTimers();
        if (state.s7Dsw.phase === 'vine') state.s7Dsw.step();
        renderS7();
      };
      $('#s7Auto').onclick = () => {
        if (state.storyTimer) { stopAllTimers(); renderS7(); return; }
        if (state.s7Dsw.phase !== 'vine') { state.s7Dsw = makeS7Dsw(); }
        state.storyTimer = setInterval(() => {
          if (state.s7Dsw.phase !== 'vine') { stopAllTimers(); renderS7(); return; }
          state.s7Dsw.step();
          renderS7();
          if (state.s7Dsw.phase !== 'vine') { stopAllTimers(); renderS7(); }
        }, 640);
        renderS7();
      };
      $('#s7Reset').onclick = () => { stopAllTimers(); state.s7Dsw = makeS7Dsw(); renderS7(); };
    }

    activeStoryCanvas.draw(dsw.root, {
      focusIds: dsw.focusIds,
      activeEdgeToIds: dsw.activeEdgeToIds,
      badges,
      subs
    });
    $('#s7Step').disabled = isVineDone;
    $('#s7Auto').textContent = state.storyTimer ? '暂停慢放' : (isVineDone ? '重播慢放' : '一键慢放');
    $('#s7Rev').className = 'formulaReveal' + (isVineDone ? ' isOk' : '');
    $('#s7Rev').innerHTML = isVineDone
      ? `<strong>右藤成型！</strong>仅用 <b>${dsw.vineRotations}</b> 次右旋（≤ n−1 = 6）、零额外数组，整棵树已变为严格递增右链。`
      : escapeHtml(dsw.lastAction);
    $('#s7Inv').innerHTML =
      `<span>已右旋：<b>${dsw.vineRotations}</b> 次</span>` +
      `<span>剩余左分支：<b class="${leftCount === 0 ? 'ok' : 'bad'}">${leftCount}</b></span>` +
      `<span>额外空间：<b class="ok">O(1)</b></span>`;
  }

  // 屏 8：Phase 2a：先消化多余叶（10 结点右藤，m=7，m0=3）
  function renderS8() {
    if (!state.s8Dsw) state.s8Dsw = makeS8Dsw();
    const dsw = state.s8Dsw;
    const r0 = dsw.rounds[0]; // 首轮 m0=3
    const doneP2a = dsw.roundIdx > 0 || dsw.phase === 'done';
    const curChild = (!doneP2a && dsw.tail.right) ? dsw.tail.right : null;

    // 统计当前右主干长度与已藏底层叶数
    let spineLen = 0, p = dsw.root;
    const spineIds = new Set();
    while (p) { spineLen++; spineIds.add(p.id); p = p.right; }
    const hiddenLeaves = dsw.n - spineLen;

    const badges = {};
    const subs = {};
    collectInorder(dsw.root, [], true).forEach(nd => {
      if (!spineIds.has(nd.id)) subs[nd.id] = '底叶';
    });
    if (curChild) badges[curChild.id] = '左旋轴';

    $('#storyEyebrow').textContent = '10 点右藤：最大满树 m = 2³−1 = 7，先在藤头执行 m₀ = 3 次隔点左旋';
    if (!$('#s8Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s8Svg" viewBox="0 0 580 345" role="img" aria-label="DSW Phase 2a 消化多余叶"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">Phase 2a：先消化多余叶（m₀ = 3 次左旋）</h2>` +
        `<p class="promptText">10 个结点能拼出的最大满树是 m = 7，多出 m₀ = 3 个叶。先隔点左旋 3 次把它们藏到底层，留下 7 点主干！</p>` +
        `<div id="s8Dots"></div>` +
        `<div class="leanCtrl">` +
        `  <button class="sketchBtn" id="s8Step"></button>` +
        `  <button class="back" id="s8Reset">重置 10 点右藤</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s8Rev"></div>` +
        `<div class="invStrip" id="s8Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s8Svg'));
      $('#s8Step').onclick = () => {
        if (state.s8Dsw.roundIdx === 0 && state.s8Dsw.phase === 'compress') {
          state.s8Dsw.step();
        } else {
          state.s8Dsw = makeS8Dsw();
        }
        renderS8();
      };
      $('#s8Reset').onclick = () => { state.s8Dsw = makeS8Dsw(); renderS8(); };
    }

    activeStoryCanvas.draw(dsw.root, {
      focusIds: dsw.focusIds,
      activeEdgeToIds: dsw.activeEdgeToIds,
      badges,
      subs
    });
    $('#s8Dots').innerHTML = microDotsHtml(r0.done, r0.target + 1);
    $('#s8Step').textContent = doneP2a
      ? '重播 3 次左旋'
      : `执行第 ${r0.done + 1} / 3 次隔点左旋`;
    $('#s8Rev').className = 'formulaReveal' + (doneP2a ? ' isOk' : '');
    $('#s8Rev').innerHTML = doneP2a
      ? '<strong>Phase 2a 完成！</strong>3 个多余叶（10、30、50）已折入底层左侧，右链恰好剩下 <b>7 点主干 [20,40,60,70,80,90,100]</b>（中点为 70）！'
      : escapeHtml(dsw.lastAction);
    $('#s8Inv').innerHTML =
      `<span>主干长度：<b class="${spineLen === 7 ? 'ok' : ''}">${spineLen}</b> (目标 7)</span>` +
      `<span>已藏底叶：<b class="ok">${hiddenLeaves} / 3</b></span>`;
  }

  // 屏 9：Phase 2b：逐轮减半左旋（compress(3) → compress(1)）成型
  function renderS9() {
    if (!state.s9Dsw) state.s9Dsw = makeS9Dsw();
    const dsw = state.s9Dsw;
    const isDone = dsw.phase === 'done';
    const curChild = (!isDone && dsw.tail.right) ? dsw.tail.right : null;
    const badges = curChild ? { [curChild.id]: '左旋轴' } : (isDone && dsw.root ? { [dsw.root.id]: '完全平衡 ✓' } : {});

    // 仅展示 Phase 2b 两轮（rounds[1]=compress(3), rounds[2]=compress(1)）
    const p2bRounds = dsw.rounds.slice(1);
    const curH = treeHeight(dsw.root);

    $('#storyEyebrow').textContent = '承接屏 8 的 7 点主干：每轮隔点左旋数量减半，主干折成 3 层满树、整树高 4';
    if (!$('#s9Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s9Svg" viewBox="0 0 580 340" role="img" aria-label="DSW Phase 2b 逐轮减半左旋"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">Phase 2b：逐轮减半左旋成型！</h2>` +
        `<p class="promptText">对 7 点主干 <code>[20,40,60,70,80,90,100]</code> 依次执行 compress(3) 与 compress(1)，中点 <b>70</b> 最终登顶成 3 层满骨架（含底叶共 4 层）。</p>` +
        `<div class="dswRoundRow" id="s9Rounds"></div>` +
        `<div class="leanCtrl">` +
        `  <button class="sketchBtn" id="s9Step">单步左旋</button>` +
        `  <button class="sketchBtn" id="s9Round">完成本轮</button>` +
        `  <button class="back" id="s9Reset">重置主干</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s9Rev"></div>` +
        `<div class="invStrip" id="s9Inv"></div>` +
        `</div></div>`;
      activeStoryCanvas = new BinaryTreeCanvas($('#s9Svg'));
      $('#s9Step').onclick = () => {
        if (state.s9Dsw.phase === 'compress') state.s9Dsw.step();
        renderS9();
      };
      $('#s9Round').onclick = () => {
        if (state.s9Dsw.phase === 'compress') state.s9Dsw.finishRound();
        renderS9();
      };
      $('#s9Reset').onclick = () => { state.s9Dsw = makeS9Dsw(); renderS9(); };
    }

    activeStoryCanvas.draw(dsw.root, {
      focusIds: dsw.focusIds,
      activeEdgeToIds: dsw.activeEdgeToIds,
      badges
    });

    $('#s9Rounds').innerHTML = p2bRounds.map((r, i) => {
      const realIdx = i + 1;
      const cls = isDone || realIdx < dsw.roundIdx ? 'isDone'
        : realIdx === dsw.roundIdx ? 'isNow' : '';
      return `<span class="dswPill ${cls}">${escapeHtml(r.label)}（${r.done}/${r.target}）</span>`;
    }).join('');
    $('#s9Step').disabled = isDone;
    $('#s9Round').disabled = isDone;
    $('#s9Rev').className = 'formulaReveal' + (isDone ? ' isOk' : '');
    $('#s9Rev').innerHTML = isDone
      ? '<strong>完全平衡成型！</strong>7 个主干结点（70 为根）恰好折成 3 层满二叉树，加上 3 个底层左叶整树高 <b>4 = ⌊log₂10⌋ + 1</b>！'
      : escapeHtml(dsw.lastAction);
    $('#s9Inv').innerHTML =
      `<span>当前树高：<b class="${isDone ? 'ok' : ''}">${curH} 层</b> (最小 4)</span>` +
      `<span>Phase 2 总左旋：<b>${dsw.compressRotations}</b> 次</span>`;
  }

  // 屏 10：视觉证明：为什么 DSW 严格只需 O(n) 次旋转 + O(1) 空间？
  function renderS10() {
    $('#storyEyebrow').textContent = '拖动 n 滑块实时验算：两阶段柱条之和永远压在 2n 标尺左侧，随后进入自由沙盒';
    if (!$('#s10Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s10Svg" viewBox="0 0 580 315" role="img" aria-label="DSW 旋转次数视觉证明"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">视觉证明：为何严格 &lt; 2n 旋 + O(1) 空间？</h2>` +
        `<p class="promptText">Phase 1 每个不在右链的点至多右旋 1 次（≤ n−1）；Phase 2 各轮左旋按等比折半相加（严格 &lt; n），全程 &lt; 2n！</p>` +
        `<label class="leanSlider">结点数 n <input type="range" id="s10N" min="5" max="31" step="1" value="${state.s10N}"><b id="s10NVal">${state.s10N}</b></label>` +
        `<div class="formulaReveal isOk" id="s10Rev"></div>` +
        `<div class="invStrip" id="s10Inv"></div>` +
        `</div></div>`;
      $('#s10N').addEventListener('input', e => {
        state.s10N = Math.max(5, Math.min(31, Number(e.target.value) || 10));
        updateS10InPlace();
      });
    }
    updateS10InPlace();
  }

  function updateS10InPlace() {
    const n = state.s10N;
    const slider = $('#s10N');
    if (slider && Number(slider.value) !== n) slider.value = String(n);
    $('#s10NVal').textContent = String(n);
    renderScreen10Svg($('#s10Svg'), n);

    const k = Math.floor(Math.log2(n + 1));
    const m = Math.pow(2, k) - 1;
    const m0 = n - m;
    const p2Total = n - k;
    const grandMax = (n - 1) + p2Total;
    $('#s10Rev').innerHTML =
      `当 <b>n = ${n}</b>（满树基数 m = ${m}，多余叶 m₀ = ${m0}）：Phase 1 至多 <b>${n - 1}</b> 次右旋，` +
      `Phase 2 精确 <b>${p2Total}</b> 次左旋，合计 <strong>${grandMax} &lt; 2n = ${2 * n}</strong>！`;
    $('#s10Inv').innerHTML =
      `<span>时间：<b class="ok">O(n)</b></span>` +
      `<span>额外空间：<b class="ok">O(1)</b></span>` +
      `<span>平衡后树高：<b class="ok">${Math.floor(Math.log2(n)) + 1} 层</b></span>`;
  }

  const SCREEN_RENDERERS = [
    renderS1, renderS2, renderS3, renderS4, renderS5,
    renderS6, renderS7, renderS8, renderS9, renderS10
  ];

  function renderStoryScreen() {
    stopAllTimers();
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    mount.innerHTML = '';
    activeStoryCanvas = null;
    SCREEN_RENDERERS[idx]();
    if (shell) shell.updateProgress('story', idx);
  }

  /* ========================================================================
     7. 自由沙盒渲染与交互（双模式：替罪羊树实验室 / DSW 原地平衡演示台）
     ======================================================================== */
  sbCanvas = new BinaryTreeCanvas($('#sbSvg'));

  function setSbMsg(msg, isErr = false) {
    const el = $('#sbMsg');
    el.textContent = msg;
    el.classList.toggle('err', !!isErr);
  }

  function renderSandbox(msg, isErr = false) {
    const isSg = state.sbTab === 'sg';
    $('#sbTabSg').setAttribute('aria-pressed', String(isSg));
    $('#sbTabDsw').setAttribute('aria-pressed', String(!isSg));
    $('#sbAlphaWrap').hidden = !isSg;
    $('#sbSgTools').hidden = !isSg;
    $('#sbDswTools').hidden = isSg;
    $('#sbDswRounds').hidden = isSg;

    if (isSg) {
      const sg = state.sbSg;
      const alphaSlider = $('#sbAlpha');
      if (Math.abs(Number(alphaSlider.value) - sg.alpha) > 1e-4) alphaSlider.value = sg.alpha.toFixed(2);
      $('#sbAlphaVal').textContent = sg.alpha.toFixed(2);

      const selNd = state.sbSgSelId !== null ? findNodeById(sg.root, state.sbSgSelId) : null;
      if (!selNd) state.sbSgSelId = null;

      const focusIds = [...state.sbSgFocus];
      const badges = {};
      const subs = {};
      collectInorder(sg.root, [], true).forEach(nd => {
        subs[nd.id] = nd.deleted ? '墓碑' : `s=${nd.size}`;
        if (nd.id === state.sbSgSelId) {
          if (!focusIds.includes(nd.id)) focusIds.push(nd.id);
          badges[nd.id] = '选中';
        } else if (isWeightViolated(nd, sg.alpha)) {
          badges[nd.id] = '超 α';
        }
      });

      const h = treeHeight(sg.root);
      $('#sbCap').textContent = `替罪羊树（α = ${sg.alpha.toFixed(2)}，有效 ${sg.activeSize} / 峰值 ${sg.maxSize}，树高 ${h}）`;
      sbCanvas.draw(sg.root, {
        focusIds,
        badges,
        subs,
        pickAll: true,
        emptyText: '空替罪羊树，请插入整数键值或点「示例树」',
        onNodeClick: (id, nd) => {
          state.sbSgSelId = id;
          state.sbSgFocus = [id];
          $('#sbSgKey').value = String(nd.key);
          renderSandbox(`已选中结点 ${nd.key}（size=${nd.size}，${nd.deleted ? '墓碑' : '有效'}）。`);
        }
      });

      const ratioPct = sg.maxSize > 0 ? ((sg.activeSize / sg.maxSize) * 100).toFixed(1) : '100.0';
      $('#sbStats').innerHTML =
        `<span>有效 active：<b>${sg.activeSize}</b></span>` +
        `<span>峰值 maxSize：<b>${sg.maxSize}</b></span>` +
        `<span>占比：<b class="${sg.maxSize > 0 && sg.activeSize * 2 < sg.maxSize ? 'hot' : ''}">${ratioPct}%</b></span>` +
        `<span>墓碑：<b>${sg.tombstoneCount}</b></span>` +
        `<span>树高 h：<b>${h}</b></span>` +
        `<span>重建：<b class="hot">局部 ${sg.localRebuilds} · 全局 ${sg.globalRebuilds}</b></span>`;

      renderAudit($('#auditBook'), auditScapegoat(sg));
    } else {
      const dsw = state.sbDsw;
      const totalRot = dsw.vineRotations + dsw.compressRotations;
      const h = treeHeight(dsw.root);
      const minH = dsw.n <= 0 ? 0 : Math.floor(Math.log2(dsw.n)) + 1;
      const phaseLabel = dsw.phase === 'vine' ? 'Phase 1：树转右藤' : dsw.phase === 'compress' ? 'Phase 2：隔点左旋' : '已完成完全平衡';

      $('#sbCap').textContent = `DSW 原地平衡演示台（${phaseLabel} · n = ${dsw.n}，总旋转 ${totalRot}）`;
      const badges = {};
      if (dsw.phase === 'vine' && dsw.tail.right) badges[dsw.tail.right.id] = 'cur';
      if (dsw.phase === 'compress' && dsw.tail.right) badges[dsw.tail.right.id] = '左旋轴';

      sbCanvas.draw(dsw.root, {
        focusIds: dsw.focusIds,
        activeEdgeToIds: dsw.activeEdgeToIds,
        badges,
        emptyText: '空树，请插入键值或点「随机歪树」/「10 点右藤」'
      });

      $('#sbStats').innerHTML =
        `<span>阶段：<b class="hot">${escapeHtml(phaseLabel)}</b></span>` +
        `<span>结点 n：<b>${dsw.n}</b></span>` +
        `<span>满树 m：<b>${dsw.m}</b></span>` +
        `<span>树高 / 目标：<b>${h} / ${minH}</b></span>` +
        `<span>总旋转：<b class="hot">${totalRot}</b> (右 ${dsw.vineRotations} + 左 ${dsw.compressRotations} &lt; ${2 * dsw.n})</span>`;

      $('#sbDswRounds').innerHTML = dsw.rounds.length
        ? dsw.rounds.map((r, idx) => {
            const cls = dsw.phase === 'done' || (dsw.phase === 'compress' && idx < dsw.roundIdx) ? 'isDone'
              : (dsw.phase === 'compress' && idx === dsw.roundIdx) ? 'isNow' : '';
            return `<span class="dswPill ${cls}">${escapeHtml(r.label)}（${r.done}/${r.target}）</span>`;
          }).join('')
        : '<span class="dswPill isDone">n ≤ 1，无需左旋压缩</span>';

      renderAudit($('#auditBook'), auditDsw(dsw));
    }

    if (msg !== undefined) setSbMsg(msg, isErr);
  }

  function setMode(m) {
    stopAllTimers();
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') {
      renderStoryScreen();
    } else {
      renderSandbox();
      if (shell) shell.updateProgress('sandbox', state.screen);
    }
  }

  /* ========================================================================
     8. 事件绑定与挂载 SiteShell
     ======================================================================== */
  resetAllStoryState();
  state.sbSg = makeSbSgExample();
  state.sbDsw = makeSbDswSkew();

  const shell = global.SiteShell.mountChapter({
    id: '06',
    shortTitle: '替罪羊与 DSW',
    screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => {
      state.screen = Math.max(0, Math.min(SCREENS.length - 1, i));
      setMode('story');
    },
    onRestart: () => {
      stopAllTimers();
      resetAllStoryState();
      state.sbSg = makeSbSgExample();
      state.sbSgSelId = null;
      state.sbSgFocus = [];
      state.sbDsw = makeSbDswSkew();
      setMode('story');
    },
    onStepDelta: d => {
      if (state.mode !== 'story') return;
      const nxt = state.screen + d;
      if (nxt >= 0 && nxt < SCREENS.length) {
        state.screen = nxt;
        renderStoryScreen();
      }
    }
  });

  $('#btnPrev').onclick = () => {
    if (state.screen > 0) { state.screen--; renderStoryScreen(); }
  };
  $('#btnNext').onclick = () => {
    if (state.screen < SCREENS.length - 1) { state.screen++; renderStoryScreen(); }
    else setMode('sandbox');
  };

  // 沙盒 Tab 切换
  document.querySelectorAll('[data-sbtab]').forEach(btn => {
    btn.onclick = () => {
      stopAllTimers();
      state.sbTab = btn.dataset.sbtab;
      renderSandbox(state.sbTab === 'sg'
        ? '已切换至替罪羊树实验室，可连续拖动 α 并体验插入与惰性删除。'
        : '已切换至 DSW 原地平衡演示台，可逐步体验 Phase 1 右旋与 Phase 2 左旋。');
    };
  });

  // 沙盒 α 滑块原地刷新（不重建滑块 DOM）
  $('#sbAlpha').addEventListener('input', e => {
    state.sbSg.alpha = clampAlpha(e.target.value);
    renderSandbox(`平衡因子 α 已调至 ${state.sbSg.alpha.toFixed(2)}（将在后续插入或手动重建时按新阈值平衡）。`);
  });

  // 替罪羊沙盒操作
  $('#sbSgIns').onclick = () => {
    const p = parseStrictInt($('#sbSgKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const r = state.sbSg.insert(p.val, { autoRebuild: true });
    if (r.status === 'duplicate') return renderSandbox(`键值 ${p.val} 已存在。`, true);
    state.sbSgSelId = r.node.id;
    state.sbSgFocus = [r.node.id];
    $('#sbSgKey').value = String(Math.min(9999, p.val + 5));
    if (r.status === 'revived') {
      renderSandbox(`键值 ${p.val} 原为墓碑，已原地恢复有效。`);
    } else if (r.rebuilt) {
      renderSandbox(`插入 ${p.val} 触发替罪羊 ${r.sgKey}（${r.rebuiltSize} 结点）原地重建，已恢复 α-重量平衡！`);
    } else {
      renderSandbox(`已插入 ${p.val}，各子树均满足 α-重量平衡。`);
    }
  };

  $('#sbSgDel').onclick = () => {
    const p = parseStrictInt($('#sbSgKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const r = state.sbSg.lazyDelete(p.val, { autoGlobal: true });
    if (r.status === 'missing') return renderSandbox(`未找到键值 ${p.val}。`, true);
    if (r.status === 'alreadyDeleted') return renderSandbox(`结点 ${p.val} 已标记为墓碑。`, true);
    if (r.globalRebuilt) {
      state.sbSgSelId = null;
      state.sbSgFocus = [];
      renderSandbox(`删除 ${p.val} 后有效占比跌破 0.5，已自动清理 ${r.cleaned} 个墓碑并全局完全平衡重建！`);
    } else {
      state.sbSgSelId = r.node.id;
      state.sbSgFocus = [r.node.id];
      renderSandbox(`已对 ${p.val} 打上墓碑斜线（有效 ${state.sbSg.activeSize} / 峰值 ${state.sbSg.maxSize} ≥ 0.5）。`);
    }
  };

  $('#sbSgFind').onclick = () => {
    const p = parseStrictInt($('#sbSgKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const r = state.sbSg.find(p.val);
    state.sbSgFocus = r.path.map(x => x.id);
    state.sbSgSelId = r.node ? r.node.id : null;
    if (r.status === 'found') renderSandbox(`命中有效结点 ${p.val}，沿路径比较 ${r.path.length} 次。`);
    else if (r.status === 'deleted') renderSandbox(`键值 ${p.val} 仅残留墓碑标记（逻辑上已删除）。`, true);
    else renderSandbox(`未找到键值 ${p.val}（比较 ${r.path.length} 次停于空指针）。`, true);
  };

  $('#sbSgSeq8').onclick = () => {
    const sg = state.sbSg;
    let maxKey = 0;
    collectInorder(sg.root, [], true).forEach(nd => { if (nd.key > maxKey) maxKey = nd.key; });
    let cur = Math.max(state.sbSgSeqCursor, maxKey + 5);
    if (cur + 40 > 9999) cur = -500;
    const inserted = [];
    let reb = 0;
    for (let i = 0; i < 8; i++) {
      const r = sg.insert(cur, { autoRebuild: true });
      if (r.status === 'inserted') {
        inserted.push(cur);
        if (r.rebuilt) reb++;
      }
      cur += 5;
    }
    state.sbSgSeqCursor = cur;
    state.sbSgFocus = [];
    state.sbSgSelId = null;
    renderSandbox(`已顺序插入 8 键 [${inserted.join(', ')}]，自动触发 ${reb} 次替罪羊重建，树高保持受控！`);
  };

  $('#sbSgRebuild').onclick = () => {
    if (!state.sbSg.root) return renderSandbox('当前树为空。', true);
    const r = state.sbSg.globalRebuild();
    state.sbSgFocus = [];
    state.sbSgSelId = null;
    renderSandbox(`已全局重建：清除 ${r.cleaned} 个墓碑，剩余 ${r.activeAfter} 个有效结点完全平衡。`);
  };

  $('#sbSgReset').onclick = () => {
    const curAlpha = state.sbSg.alpha;
    state.sbSg = makeSbSgExample();
    state.sbSg.alpha = curAlpha;
    state.sbSgFocus = [];
    state.sbSgSelId = null;
    state.sbSgSeqCursor = 85;
    renderSandbox('已载入 9 结点示例树。');
  };

  $('#sbSgClear').onclick = () => {
    state.sbSg = new ScapegoatTree(state.sbSg.alpha);
    state.sbSgFocus = [];
    state.sbSgSelId = null;
    state.sbSgSeqCursor = 10;
    renderSandbox('已清空替罪羊树。');
  };

  // DSW 沙盒操作
  $('#sbDswIns').onclick = () => {
    stopAllTimers();
    const p = parseStrictInt($('#sbDswKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const res = plainBstInsert(state.sbDsw.root, p.val);
    if (!res.inserted) return renderSandbox(`键值 ${p.val} 已存在。`, true);
    state.sbDsw = new DSWStepper(res.root);
    $('#sbDswKey').value = String(Math.min(9999, p.val + 7));
    renderSandbox(`已按普通 BST 插入 ${p.val}（当前 n = ${state.sbDsw.n}），可点击单步或自动慢放平衡。`);
  };

  $('#sbDswRand').onclick = () => {
    stopAllTimers();
    const pool = [];
    let guard = 0;
    while (pool.length < 10 && guard++ < 120) {
      const v = 5 + Math.floor(Math.random() * 90);
      if (!pool.includes(v)) pool.push(v);
    }
    // 部分半有序制造自然歪斜树形
    pool.sort((a, b) => a - b);
    const skewed = [pool[2], pool[0], pool[1], pool[4], pool[3], pool[6], pool[5], pool[7], pool[8], pool[9]];
    state.sbDsw = new DSWStepper(buildBstFromKeys(skewed));
    renderSandbox('已随机生成 10 结点歪斜 BST，准备执行 DSW 原地平衡。');
  };

  $('#sbDswVine10').onclick = () => {
    stopAllTimers();
    state.sbDsw = new DSWStepper(buildRightVine(10, 10));
    state.sbDsw.finishPhase();
    renderSandbox('已载入 10 结点右藤（Phase 1 需 0 次右旋），可直接体验 Phase 2 左旋压缩！');
  };

  $('#sbDswP1').onclick = () => {
    stopAllTimers();
    if (state.sbDsw.n <= 1) return renderSandbox('结点数 ≤ 1，无需旋转。');
    if (state.sbDsw.phase !== 'vine') {
      return renderSandbox('Phase 1（树转右藤）已完成，请点击「单步 Phase 2 左旋」。');
    }
    state.sbDsw.stepPhase1Rotation();
    renderSandbox(state.sbDsw.lastAction);
  };

  $('#sbDswP2').onclick = () => {
    stopAllTimers();
    if (state.sbDsw.n <= 1) return renderSandbox('结点数 ≤ 1，无需旋转。');
    if (state.sbDsw.phase === 'vine') {
      return renderSandbox('尚未完成 Phase 1 右藤化，请先完成 Phase 1 或点「自动慢放平衡」。', true);
    }
    if (state.sbDsw.phase === 'done') {
      return renderSandbox('当前树已完成 DSW 完全平衡！');
    }
    state.sbDsw.step();
    renderSandbox(state.sbDsw.lastAction);
  };

  $('#sbDswAuto').onclick = () => {
    if (state.sbTimer) {
      stopAllTimers();
      renderSandbox('已暂停自动慢放。');
      return;
    }
    if (state.sbDsw.phase === 'done') {
      return renderSandbox('当前树已完全平衡，可点「随机歪树」或「插入」再试。');
    }
    $('#sbDswAuto').textContent = '暂停慢放';
    state.sbTimer = setInterval(() => {
      if (state.sbDsw.phase === 'done') {
        stopAllTimers();
        renderSandbox(state.sbDsw.lastAction);
        return;
      }
      state.sbDsw.step();
      renderSandbox(state.sbDsw.lastAction);
      if (state.sbDsw.phase === 'done') stopAllTimers();
    }, 520);
  };

  $('#sbDswClear').onclick = () => {
    stopAllTimers();
    state.sbDsw = new DSWStepper(null);
    renderSandbox('已清空 DSW 演示台。');
  };

  renderStoryScreen();
})(window);
