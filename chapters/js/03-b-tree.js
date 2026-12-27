/* ==========================================================================
   第 03 讲：B 树（14 屏慢动作精讲 · 4 路无回溯 · 批量/区间操作 · 自由沙盒）
   纯原生 JS，零构建离线运行；同时支持 Node 环境导出进行随机插删 5 项审计自检。
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     一、m 阶 B 树核心数据结构与算法引擎（严格支持 m >= 3）
     ======================================================================== */
  let _nextNodeId = 1;
  function allocId() { return _nextNodeId++; }

  function makeNode(keys, children) {
    return {
      id: allocId(),
      keys: keys ? keys.slice() : [],
      children: children ? children.slice() : []
    };
  }

  function cloneTree(node, keepIds) {
    if (!node) return null;
    return {
      id: keepIds ? node.id : allocId(),
      keys: node.keys.slice(),
      children: node.children.map(c => cloneTree(c, keepIds))
    };
  }

  function getBounds(m) {
    const minChildren = Math.ceil(m / 2);
    const minKeys = minChildren - 1;
    const maxKeys = m - 1;
    return { m, t: minChildren, minChildren, minKeys, maxKeys };
  }

  function heightBound(n, m) {
    if (!n || n <= 0) return 0;
    const t = Math.ceil(m / 2);
    return Math.floor(Math.log((n + 1) / 2) / Math.log(t) + 1e-9) + 1;
  }

  function treeHeight(node) {
    if (!node) return 0;
    let h = 1;
    let cur = node;
    while (cur.children && cur.children.length > 0) {
      h++;
      cur = cur.children[0];
    }
    return h;
  }

  function countKeys(node) {
    if (!node) return 0;
    let total = node.keys.length;
    for (let i = 0; i < node.children.length; i++) total += countKeys(node.children[i]);
    return total;
  }

  function countNodes(node) {
    if (!node) return 0;
    let total = 1;
    for (let i = 0; i < node.children.length; i++) total += countNodes(node.children[i]);
    return total;
  }

  function inorderKeys(node, out) {
    const res = out || [];
    if (!node) return res;
    const isLeaf = !node.children || node.children.length === 0;
    for (let i = 0; i < node.keys.length; i++) {
      if (!isLeaf && node.children[i]) inorderKeys(node.children[i], res);
      res.push(node.keys[i]);
    }
    if (!isLeaf && node.children[node.keys.length]) {
      inorderKeys(node.children[node.keys.length], res);
    }
    return res;
  }

  function findFirstGE(arr, target) {
    let lo = 0, hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function findFirstGT(arr, target) {
    let lo = 0, hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /**
   * 5 项 B 树结构不变式审计：
   *   1. 结点内与跨子树中序严格有序
   *   2. 非根键数 ∈ [⌈m/2⌉−1, m−1]（根 ∈ [1, m−1]）
   *   3. 孩子指针数 = keys + 1（叶结点无孩子）
   *   4. 所有叶子深度严格相等
   *   5. 高度满足 h ≤ ⌊logₜ((n+1)/2)⌋ + 1（t = ⌈m/2⌉）
   */
  function auditBTree(root, m) {
    const { t, minKeys, maxKeys } = getBounds(m);
    if (!root) {
      return [
        { name: '① 结点内与跨子树中序有序', ok: true, detail: '空树满足严格升序' },
        { name: `② 非根键数 ∈ [${minKeys}, ${maxKeys}]`, ok: true, detail: `阶数 m=${m}，根允许 [1, ${maxKeys}]` },
        { name: '③ 孩子指针数 = keys + 1', ok: true, detail: '空树无指针异常' },
        { name: '④ 所有叶子深度相等', ok: true, detail: '空树高度 h = 0' },
        { name: `⑤ 高度 ≤ ⌊log${toSub(t)}((n+1)/2)⌋ + 1`, ok: true, detail: '空树 h = 0 ≤ 0' }
      ];
    }

    let orderBad = null;
    let countBad = null;
    let childBad = null;
    const leafDepths = new Set();
    const flatKeys = [];

    function walk(node, depth, isRoot, low, high) {
      if (!node) return;
      const ks = node.keys;
      const ch = node.children || [];

      for (let i = 1; i < ks.length; i++) {
        if (!(ks[i - 1] < ks[i]) && !orderBad) {
          orderBad = `结点 [${ks.join(', ')}] 内出现 ${ks[i - 1]} ≥ ${ks[i]}`;
        }
      }

      if (isRoot) {
        if (ks.length < 1 || ks.length > maxKeys) {
          if (!countBad) countBad = `根 [${ks.join(', ')}] 有 ${ks.length} 键，超出 [1, ${maxKeys}]`;
        }
      } else if (ks.length < minKeys || ks.length > maxKeys) {
        if (!countBad) countBad = `非根 [${ks.join(', ')}] 有 ${ks.length} 键，超出 [${minKeys}, ${maxKeys}]`;
      }

      const isLeaf = ch.length === 0;
      if (!isLeaf && ch.length !== ks.length + 1 && !childBad) {
        childBad = `内部块 [${ks.join(', ')}] 有 ${ks.length} 键却含 ${ch.length} 个指针（应为 ${ks.length + 1}）`;
      }
      if (isLeaf) leafDepths.add(depth);

      for (let i = 0; i < ks.length; i++) {
        const k = ks[i];
        if (((low !== null && !(k > low)) || (high !== null && !(k < high))) && !orderBad) {
          const lb = low === null ? '−∞' : low;
          const rb = high === null ? '+∞' : high;
          orderBad = `键 ${k} 越出子树区间 (${lb}, ${rb})`;
        }
        if (!isLeaf && i < ch.length) walk(ch[i], depth + 1, false, i === 0 ? low : ks[i - 1], k);
        flatKeys.push(k);
      }
      if (!isLeaf && ks.length < ch.length) {
        walk(ch[ks.length], depth + 1, false, ks.length > 0 ? ks[ks.length - 1] : low, high);
      }
      if (!isLeaf && ch.length > ks.length + 1) {
        for (let j = ks.length + 1; j < ch.length; j++) walk(ch[j], depth + 1, false, null, null);
      }
    }

    walk(root, 0, true, null, null);
    if (!orderBad) {
      for (let i = 1; i < flatKeys.length; i++) {
        if (!(flatKeys[i - 1] < flatKeys[i])) {
          orderBad = `中序在 ${flatKeys[i - 1]} 与 ${flatKeys[i]} 处非严格递增`;
          break;
        }
      }
    }

    const depths = [...leafDepths].sort((a, b) => a - b);
    const sameLevel = depths.length <= 1;
    const h = treeHeight(root);
    const n = flatKeys.length;
    const bound = heightBound(n, m);
    const hOk = h <= bound;

    return [
      {
        name: '① 结点内与跨子树中序有序',
        ok: !orderBad,
        detail: orderBad || `全部 ${n} 个键在结点内与跨子树均严格递增`
      },
      {
        name: `② 非根键数 ∈ [${minKeys}, ${maxKeys}]`,
        ok: !countBad,
        detail: countBad || `根 ∈ [1, ${maxKeys}]，所有非根 ∈ [${minKeys}, ${maxKeys}]（m=${m}）`
      },
      {
        name: '③ 孩子指针数 = keys + 1',
        ok: !childBad,
        detail: childBad || '所有内部块指针数 = 键数 + 1，叶结点无孩子'
      },
      {
        name: '④ 所有叶子深度相等',
        ok: sameLevel,
        detail: sameLevel
          ? `全部叶子齐平于深度 ${depths[0]}（树高 h = ${depths[0] + 1}）`
          : `叶子分散在深度 {${depths.join(', ')}}，未齐平`
      },
      {
        name: `⑤ 高度 ≤ ⌊log${toSub(t)}((n+1)/2)⌋ + 1`,
        ok: hOk,
        detail: `n = ${n}，t = ⌈${m}/2⌉ = ${t}，当前 h = ${h} ${hOk ? '≤' : '>'} 上界 ${bound}`
      }
    ];
  }

  function toSub(num) {
    const map = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
    return String(num).replace(/\d/g, d => map[d] || d);
  }

  /** 标准 m 阶 B 树（支持插入/分裂回溯、删除/借键/合并、查找） */
  class BTreeCore {
    constructor(m = 3, root = null) {
      this.m = m;
      this.root = root;
    }

    get bounds() { return getBounds(this.m); }

    clone(keepIds = false) { return new BTreeCore(this.m, cloneTree(this.root, keepIds)); }

    search(key) {
      if (!Number.isFinite(key)) return { found: false, node: null, index: 0, pathNodeIds: [], comparisons: 0, steps: [] };
      const pathNodeIds = [];
      const steps = [];
      let comparisons = 0;
      let cur = this.root;
      while (cur) {
        pathNodeIds.push(cur.id);
        let lo = 0, hi = cur.keys.length - 1, pos = cur.keys.length, cmpHere = 0;
        let hitIdx = -1;
        const cmpLog = [];
        while (lo <= hi) {
          comparisons++; cmpHere++;
          const mid = (lo + hi) >> 1;
          const mk = cur.keys[mid];
          if (mk === key) { cmpLog.push(`${key} == ${mk}`); hitIdx = mid; break; }
          if (mk < key) { cmpLog.push(`${key} > ${mk}`); lo = mid + 1; }
          else { cmpLog.push(`${key} < ${mk}`); pos = mid; hi = mid - 1; }
        }
        steps.push({ nodeId: cur.id, keys: cur.keys.slice(), cmpHere, cmpLog, branchIdx: hitIdx >= 0 ? hitIdx : pos, hit: hitIdx >= 0 });
        if (hitIdx >= 0) return { found: true, node: cur, index: hitIdx, pathNodeIds, comparisons, steps };
        if (cur.children.length === 0) return { found: false, node: cur, index: pos, pathNodeIds, comparisons, steps };
        cur = cur.children[pos];
      }
      return { found: false, node: null, index: 0, pathNodeIds, comparisons, steps };
    }

    insert(key, recordTrace = false) {
      if (!Number.isFinite(key)) return { ok: false, invalid: true, splits: 0, grew: false, pathNodeIds: [], focusKeys: [], trace: [] };
      const { maxKeys } = this.bounds;
      const trace = [];
      const snap = (msg, fNodes = [], fKeys = [], ann = {}) => {
        if (recordTrace) trace.push({ tree: cloneTree(this.root, true), focusNodeIds: fNodes, focusKeys: fKeys, annotations: ann, msg });
      };
      if (!this.root) {
        this.root = makeNode([key], []);
        snap(`空树，直接创建单键根 [${key}] 完成。`, [this.root.id], [key], { [this.root.id]: '新根 ✓' });
        return { ok: true, splits: 0, grew: true, pathNodeIds: [this.root.id], focusKeys: [key], trace };
      }

      const stack = [];
      let cur = this.root;
      while (true) {
        const idx = findFirstGE(cur.keys, key);
        if (idx < cur.keys.length && cur.keys[idx] === key) {
          return { ok: false, duplicate: true, pathNodeIds: [...stack.map(s => s.node.id), cur.id], focusKeys: [key], trace };
        }
        if (cur.children.length === 0) {
          const pathIds = [...stack.map(s => s.node.id), cur.id];
          snap(`步 1（定位叶块）：沿根→叶找到目标叶 [${cur.keys.join(', ')}]，准备插入 ${key}。`, pathIds, [], { [cur.id]: `插入 ${key} 的落叶` });
          cur.keys.splice(idx, 0, key);
          break;
        }
        stack.push({ node: cur, childIdx: idx });
        cur = cur.children[idx];
      }

      let splits = 0, grew = false;
      const focusNodeIds = [cur.id];
      const focusKeys = [key];

      if (cur.keys.length > maxKeys) {
        snap(`写入 ${key} 后，[${cur.keys.join(', ')}] 已有 ${cur.keys.length} 键 > 上限 ${maxKeys}（满溢！），准备分裂上推中键。`, [cur.id], [key], { [cur.id]: '满溢需分裂!' });
      } else {
        snap(`直接写入叶块成 [${cur.keys.join(', ')}]（≤ ${maxKeys} 键未满），0 分裂完成 ✓`, [cur.id], [key], { [cur.id]: '写入完成 ✓' });
      }

      while (cur.keys.length > maxKeys) {
        splits++;
        const midIdx = Math.ceil(this.m / 2) - 1;
        const upKey = cur.keys[midIdx];
        const rightKeys = cur.keys.slice(midIdx + 1);
        const rightChildren = cur.children.length > 0 ? cur.children.slice(midIdx + 1) : [];
        cur.keys = cur.keys.slice(0, midIdx);
        if (cur.children.length > 0) cur.children = cur.children.slice(0, midIdx + 1);
        const rightNode = makeNode(rightKeys, rightChildren);
        focusNodeIds.push(rightNode.id);
        focusKeys.push(upKey);

        if (stack.length === 0) {
          const newRoot = makeNode([upKey], [cur, rightNode]);
          this.root = newRoot;
          focusNodeIds.push(newRoot.id);
          grew = true;
          snap(`第 ${splits} 次分裂（根分裂！）：中键 ${upKey} 升为新根，树高 +1 完成 ✓`, [newRoot.id, cur.id, rightNode.id], [upKey], { [newRoot.id]: '新根 (树高+1)' });
          break;
        }
        const { node: parent, childIdx } = stack.pop();
        parent.keys.splice(childIdx, 0, upKey);
        parent.children.splice(childIdx + 1, 0, rightNode);
        focusNodeIds.push(parent.id);
        cur = parent;
        if (cur.keys.length > maxKeys) {
          snap(`第 ${splits} 次分裂：中键 ${upKey} 上推给父成 [${cur.keys.join(', ')}]，父也满溢（> ${maxKeys}）需继续向上分裂！`, [cur.id, rightNode.id], [upKey], { [cur.id]: '父满溢继续拆!' });
        } else {
          snap(`第 ${splits} 次分裂：中键 ${upKey} 并入父块成 [${cur.keys.join(', ')}]（未满），插入完成 ✓`, [cur.id, rightNode.id], [upKey], { [cur.id]: '并入父完成 ✓' });
        }
      }
      return { ok: true, splits, grew, pathNodeIds: focusNodeIds, focusKeys, trace };
    }

    delete(key, recordTrace = false) {
      if (!Number.isFinite(key)) return { ok: false, invalid: true, trace: [] };
      if (!this.root) return { ok: false, notFound: true, trace: [] };
      const { minKeys } = this.bounds;
      const trace = [];
      const snap = (msg, fNodes = [], fKeys = [], ann = {}) => {
        if (recordTrace) trace.push({ tree: cloneTree(this.root, true), focusNodeIds: fNodes, focusKeys: fKeys, annotations: ann, msg });
      };
      const stack = [];
      let cur = this.root, targetIdx = -1;

      while (cur) {
        const idx = findFirstGE(cur.keys, key);
        if (idx < cur.keys.length && cur.keys[idx] === key) { targetIdx = idx; break; }
        if (cur.children.length === 0) return { ok: false, notFound: true, trace };
        stack.push({ node: cur, childIdx: idx });
        cur = cur.children[idx];
      }

      const isInternal = cur.children.length > 0;
      snap(
        isInternal
          ? `定位待删键 ${key}（在内部块 [${cur.keys.join(', ')}] 内）：需先找右子树最小后继叶键原地替换。`
          : `定位待删键 ${key}（在叶块 [${cur.keys.join(', ')}] 内）：准备直接从叶块摘除。`,
        [...stack.map(s => s.node.id), cur.id], [key], { [cur.id]: isInternal ? '内部待删键' : '叶块待删键' }
      );

      let replacedWith = null;
      if (isInternal) {
        const internalNode = cur, internalIdx = targetIdx;
        stack.push({ node: internalNode, childIdx: internalIdx + 1 });
        cur = internalNode.children[internalIdx + 1];
        while (cur.children.length > 0) {
          stack.push({ node: cur, childIdx: 0 });
          cur = cur.children[0];
        }
        replacedWith = cur.keys[0];
        internalNode.keys[internalIdx] = replacedWith;
        targetIdx = 0;
        snap(`找右子树最小叶键 ${replacedWith} 覆写原内部位；接下来统一转为删除底叶中的 ${replacedWith}。`, [internalNode.id, cur.id], [replacedWith], { [internalNode.id]: `已覆写为 ${replacedWith}`, [cur.id]: `转删叶键 ${replacedWith}` });
      }

      const removedKey = cur.keys[targetIdx];
      cur.keys.splice(targetIdx, 1);
      let borrows = 0, merges = 0, shrunk = false;
      const focusNodeIds = [cur.id];

      if (cur !== this.root && cur.keys.length < minKeys) {
        snap(`从叶摘除 ${removedKey} 后仅剩 ${cur.keys.length} 键 < 下界 ${minKeys}（欠载！），准备向兄弟借键或合并。`, [cur.id], [], { [cur.id]: `欠载 (${cur.keys.length} < ${minKeys})` });
      } else if (this.root.keys.length > 0 || this.root.children.length === 0) {
        snap(`从叶摘除 ${removedKey} 后仍满足下界（≥ ${minKeys} 键），0 借键 0 合并直接完成 ✓`, [cur.id], [], { [cur.id]: '摘除完成 ✓' });
      }

      while (cur !== this.root && cur.keys.length < minKeys) {
        const { node: parent, childIdx } = stack.pop();
        const rightSib = childIdx < parent.children.length - 1 ? parent.children[childIdx + 1] : null;
        const leftSib = childIdx > 0 ? parent.children[childIdx - 1] : null;

        if (rightSib && rightSib.keys.length > minKeys) {
          borrows++;
          const downKey = parent.keys[childIdx], upKey = rightSib.keys.shift();
          cur.keys.push(downKey);
          parent.keys[childIdx] = upKey;
          if (rightSib.children.length > 0) cur.children.push(rightSib.children.shift());
          focusNodeIds.push(parent.id, rightSib.id);
          snap(`向右兄借键：父分隔键 ${downKey} 下沉补位，右兄最小键 ${upKey} 上提替父，局部平衡结束 ✓`, [cur.id, parent.id, rightSib.id], [downKey, upKey], { [cur.id]: '借键补齐 ✓', [parent.id]: `${upKey} 替父` });
          break;
        }
        if (leftSib && leftSib.keys.length > minKeys) {
          borrows++;
          const downKey = parent.keys[childIdx - 1], upKey = leftSib.keys.pop();
          cur.keys.unshift(downKey);
          parent.keys[childIdx - 1] = upKey;
          if (leftSib.children.length > 0) cur.children.unshift(leftSib.children.pop());
          focusNodeIds.push(parent.id, leftSib.id);
          snap(`向左兄借键：父分隔键 ${downKey} 下沉补位，左兄最大键 ${upKey} 上提替父，局部平衡结束 ✓`, [cur.id, parent.id, leftSib.id], [downKey, upKey], { [cur.id]: '借键补齐 ✓', [parent.id]: `${upKey} 替父` });
          break;
        }
        merges++;
        if (rightSib) {
          const sepKey = parent.keys.splice(childIdx, 1)[0];
          parent.children.splice(childIdx + 1, 1);
          cur.keys.push(sepKey, ...rightSib.keys);
          if (rightSib.children.length > 0) cur.children.push(...rightSib.children);
          focusNodeIds.push(cur.id, parent.id);
          snap(
            parent !== this.root && parent.keys.length < minKeys
              ? `第 ${merges} 次合并：拉下父键 ${sepKey} 与右兄合并成 [${cur.keys.join(', ')}]，父变欠载需继续上溯！`
              : parent === this.root && parent.keys.length === 0
                ? `第 ${merges} 次合并：拉下根键 ${sepKey} 合并成 [${cur.keys.join(', ')}]，旧根已空准备降高！`
                : `第 ${merges} 次合并：拉下父键 ${sepKey} 与右兄合并成 [${cur.keys.join(', ')}]，父仍合法完成 ✓`,
            [cur.id, parent.id], [sepKey], { [cur.id]: '合并新块' }
          );
        } else {
          const sepKey = parent.keys.splice(childIdx - 1, 1)[0];
          parent.children.splice(childIdx, 1);
          leftSib.keys.push(sepKey, ...cur.keys);
          if (cur.children.length > 0) leftSib.children.push(...cur.children);
          focusNodeIds.push(leftSib.id, parent.id);
          snap(
            parent !== this.root && parent.keys.length < minKeys
              ? `第 ${merges} 次合并：拉下父键 ${sepKey} 与左兄合并成 [${leftSib.keys.join(', ')}]，父变欠载需继续上溯！`
              : parent === this.root && parent.keys.length === 0
                ? `第 ${merges} 次合并：拉下根键 ${sepKey} 合并成 [${leftSib.keys.join(', ')}]，旧根已空准备降高！`
                : `第 ${merges} 次合并：拉下父键 ${sepKey} 与左兄合并成 [${leftSib.keys.join(', ')}]，父仍合法完成 ✓`,
            [leftSib.id, parent.id], [sepKey], { [leftSib.id]: '合并新块' }
          );
        }
        cur = parent;
      }

      if (this.root.keys.length === 0) {
        if (this.root.children.length > 0) {
          this.root = this.root.children[0];
          shrunk = true;
          focusNodeIds.push(this.root.id);
          snap(`旧根变空被摘除，合并后的子块 [${this.root.keys.join(', ')}] 晋升为新根（树高 −1）完成 ✓`, [this.root.id], [], { [this.root.id]: '新根 (树高−1) ✓' });
        } else {
          this.root = null;
          snap(`已删去最后一个键，树变为空树 ✓`, [], [], {});
        }
      }
      return { ok: true, replacedWith, borrows, merges, shrunk, focusNodeIds, trace };
    }
  }

  /** 4 路 B 树自顶向下无回溯插入（遇满 3-Key 立即预分裂） */
  function insertTopDown4(root, key, recordTrace = false) {
    if (!Number.isFinite(key)) return { ok: false, invalid: true, root, splits: 0, log: ['输入非法'], trace: [] };
    const cloned = cloneTree(root, true);
    const trace = [];
    const snap = (r, msg, fNodes = [], fKeys = [], ann = {}) => {
      if (recordTrace) trace.push({ tree: cloneTree(r, true), focusNodeIds: fNodes, focusKeys: fKeys, annotations: ann, msg });
    };
    if (!cloned) {
      const nr = makeNode([key], []);
      snap(nr, `空树，直接创建单键根 [${key}] 完成。`, [nr.id], [key], { [nr.id]: '新根 ✓' });
      return { ok: true, root: nr, splits: 0, grows: true, log: ['空树，直接创建单键根结点'], trace };
    }

    let curRoot = cloned, parent = null, parentChildIdx = -1, cur = curRoot, splits = 0;
    const log = [];
    snap(curRoot, `出发准备 4 阶无回溯插入 ${key}：从根往下走，遇满 3-Key 立刻预分裂。`, [curRoot.id], [], { [curRoot.id]: '从根出发' });
    while (true) {
      if (cur.keys.includes(key)) {
        return { ok: false, duplicate: true, root: curRoot, splits, log: [`键 ${key} 已存在`], trace };
      }
      if (cur.keys.length === 3) {
        splits++;
        const [k1, k2, k3] = cur.keys;
        const leftNode = makeNode([k1], cur.children.length ? cur.children.slice(0, 2) : []);
        const rightNode = makeNode([k3], cur.children.length ? cur.children.slice(2, 4) : []);
        if (!parent) {
          curRoot = makeNode([k2], [leftNode, rightNode]);
          parent = curRoot;
          log.push(`根 [${k1},${k2},${k3}] 预分裂，${k2} 升为新根`);
          snap(curRoot, `预分裂 #${splits}：根 [${k1},${k2},${k3}] 已满 3-Key，提前拆开，${k2} 升为新根（树高 +1）。`, [curRoot.id, leftNode.id, rightNode.id], [k2], { [curRoot.id]: '预分裂新根' });
        } else {
          parent.keys.splice(parentChildIdx, 0, k2);
          parent.children.splice(parentChildIdx, 1, leftNode, rightNode);
          log.push(`遇满 [${k1},${k2},${k3}] 预分裂，${k2} 并入未满父结点`);
          snap(curRoot, `预分裂 #${splits}：半路遇满 [${k1},${k2},${k3}]，因父 ≤ 2 键直接并入 ${k2} 成 [${parent.keys.join(', ')}]，零回溯！`, [parent.id, leftNode.id, rightNode.id], [k2], { [parent.id]: '父未满直收 ✓' });
        }
        if (key === k2) return { ok: false, duplicate: true, root: curRoot, splits, log, trace };
        if (key < k2) { parentChildIdx = parent.children.indexOf(leftNode); cur = leftNode; }
        else { parentChildIdx = parent.children.indexOf(rightNode); cur = rightNode; }
      }
      if (cur.children.length === 0) {
        const pos = findFirstGE(cur.keys, key);
        cur.keys.splice(pos, 0, key);
        log.push(`落叶写入 ${key}，零回溯结束`);
        snap(curRoot, `抵达叶块直接写入 ${key} 成 [${cur.keys.join(', ')}]，单趟零回溯完成 ✓`, [cur.id], [key], { [cur.id]: '写入完成 ✓' });
        return { ok: true, root: curRoot, splits, log, focusNodeId: cur.id, trace };
      }
      const nextIdx = findFirstGE(cur.keys, key);
      if (nextIdx < cur.keys.length && cur.keys[nextIdx] === key) {
        return { ok: false, duplicate: true, root: curRoot, splits, log: [`键 ${key} 已存在`], trace };
      }
      parent = cur; parentChildIdx = nextIdx; cur = cur.children[nextIdx];
    }
  }

  /** 4 路 B 树自顶向下无回溯删除（CLRS t=2 单趟预借/预合并） */
  function deleteTopDown4(root, key, recordTrace = false) {
    if (!Number.isFinite(key)) return { ok: false, invalid: true, root, trace: [] };
    if (!root) return { ok: false, notFound: true, root: null, trace: [] };

    // 先做一次只读定位，确保待删键存在时不无谓改写原树结构
    let probe = root, found = false;
    while (probe) {
      const i = findFirstGE(probe.keys, key);
      if (i < probe.keys.length && probe.keys[i] === key) { found = true; break; }
      if (probe.children.length === 0) break;
      probe = probe.children[i];
    }
    if (!found) return { ok: false, notFound: true, root, trace: [] };

    let curRoot = cloneTree(root, true);
    let borrows = 0, merges = 0, shrunk = false;
    const trace = [];
    const snap = (msg, fNodes = [], fKeys = [], ann = {}) => {
      if (recordTrace) trace.push({ tree: cloneTree(curRoot, true), focusNodeIds: fNodes, focusKeys: fKeys, annotations: ann, msg });
    };
    snap(`出发准备 4 阶无回溯删除 ${key}：下降绝不踩进单薄 1-Key 非根块。`, [curRoot.id], [key], { [curRoot.id]: '从根出发' });

    function maxOf(nd) {
      let c = nd; while (c.children.length) c = c.children[c.children.length - 1];
      return c.keys[c.keys.length - 1];
    }
    function minOf(nd) {
      let c = nd; while (c.children.length) c = c.children[0];
      return c.keys[0];
    }

    function delRec(x, k) {
      const idx = findFirstGE(x.keys, k);
      const isLeaf = x.children.length === 0;

      // 情况 1 & 2：目标键 k 在当前结点 x 内
      if (idx < x.keys.length && x.keys[idx] === k) {
        if (isLeaf) {
          x.keys.splice(idx, 1);
          snap(`在厚实叶块中直接摘除 ${k}（剩余 [${x.keys.join(', ')}]），单趟零回溯！`, [x.id], [], { [x.id]: `已删 ${k} ✓` });
          return;
        }
        const y = x.children[idx];
        const z = x.children[idx + 1];
        if (y.keys.length >= 2) {
          const pred = maxOf(y);
          snap(`内部命中 ${k} 且左子 [${y.keys.join(', ')}] 富裕（≥2 键）：用左前驱 ${pred} 替换并下钻左支删 ${pred}。`, [x.id, y.id], [k, pred], { [x.id]: `将用前驱 ${pred} 替换` });
          x.keys[idx] = pred;
          delRec(y, pred);
        } else if (z.keys.length >= 2) {
          const succ = minOf(z);
          snap(`内部命中 ${k} 且右子 [${z.keys.join(', ')}] 富裕（≥2 键）：用右后继 ${succ} 替换并下钻右支删 ${succ}。`, [x.id, z.id], [k, succ], { [x.id]: `将用后继 ${succ} 替换` });
          x.keys[idx] = succ;
          delRec(z, succ);
        } else {
          // y、z 均仅 1 键：拖下分隔键 k 合并为 3-Key 结点，再在合并块内删 k
          merges++;
          y.keys.push(k, ...z.keys);
          if (z.children.length) y.children.push(...z.children);
          x.keys.splice(idx, 1);
          x.children.splice(idx + 1, 1);
          if (x === curRoot && x.keys.length === 0) { curRoot = y; shrunk = true; }
          snap(`预合并 #${merges}：内部键 ${k} 左右子均仅 1-Key，拉下 ${k} 合并成 [${y.keys.join(', ')}] 再继续往下删 ${k}。`, [y.id], [k], { [y.id]: '拉下 k 预合并' });
          delRec(y, k);
        }
        return;
      }

      if (isLeaf) return;

      // 情况 3：下降前确保要进入的子结点 c 至少有 2 键
      let ci = idx;
      let c = x.children[ci];
      if (c.keys.length === 1) {
        const leftSib = ci > 0 ? x.children[ci - 1] : null;
        const rightSib = ci < x.children.length - 1 ? x.children[ci + 1] : null;
        if (leftSib && leftSib.keys.length >= 2) {
          borrows++;
          const downK = x.keys[ci - 1], upK = leftSib.keys.pop();
          c.keys.unshift(downK);
          x.keys[ci - 1] = upK;
          if (leftSib.children.length) c.children.unshift(leftSib.children.pop());
          snap(`预借 #${borrows}：欲进 1-Key 块，向左兄借键（${upK} 上提、${downK} 下沉）提前加厚成 [${c.keys.join(', ')}]！`, [x.id, c.id, leftSib.id], [downK, upK], { [c.id]: '预借加厚 ✓' });
        } else if (rightSib && rightSib.keys.length >= 2) {
          borrows++;
          const downK = x.keys[ci], upK = rightSib.keys.shift();
          c.keys.push(downK);
          x.keys[ci] = upK;
          if (rightSib.children.length) c.children.push(rightSib.children.shift());
          snap(`预借 #${borrows}：欲进 1-Key 块，向右兄借键（${upK} 上提、${downK} 下沉）提前加厚成 [${c.keys.join(', ')}]！`, [x.id, c.id, rightSib.id], [downK, upK], { [c.id]: '预借加厚 ✓' });
        } else if (leftSib) {
          merges++;
          const sep = x.keys.splice(ci - 1, 1)[0];
          x.children.splice(ci, 1);
          leftSib.keys.push(sep, ...c.keys);
          if (c.children.length) leftSib.children.push(...c.children);
          c = leftSib;
          if (x === curRoot && x.keys.length === 0) { curRoot = c; shrunk = true; }
          snap(`预合并 #${merges}：欲进 1-Key 且左兄也仅 1-Key，拉下父键 ${sep} 提前合成 [${c.keys.join(', ')}]！`, [c.id], [sep], { [c.id]: '预合并加厚 ✓' });
        } else if (rightSib) {
          merges++;
          const sep = x.keys.splice(ci, 1)[0];
          x.children.splice(ci + 1, 1);
          c.keys.push(sep, ...rightSib.keys);
          if (rightSib.children.length) c.children.push(...rightSib.children);
          if (x === curRoot && x.keys.length === 0) { curRoot = c; shrunk = true; }
          snap(`预合并 #${merges}：欲进 1-Key 且右兄也仅 1-Key，拉下父键 ${sep} 提前合成 [${c.keys.join(', ')}]！`, [c.id], [sep], { [c.id]: '预合并加厚 ✓' });
        }
      }
      delRec(c, k);
    }

    delRec(curRoot, key);
    if (curRoot && curRoot.keys.length === 0) {
      if (curRoot.children.length > 0) { curRoot = curRoot.children[0]; shrunk = true; }
      else { curRoot = null; snap(`已删去最后一个键，树变为空树 ✓`, [], [], {}); }
    }
    return { ok: true, root: curRoot, borrows, merges, shrunk, trace };
  }

  /** 顺序批量构建：隔 t = ⌈m/2⌉ − 1 抽 1 自底向上 Θ(n) 建树 */
  function buildBatchBTree(rawKeys, m) {
    const uniq = [...new Set(rawKeys.filter(Number.isFinite))].sort((a, b) => a - b);
    const { minKeys: t, maxKeys: M } = getBounds(m);
    if (!uniq.length) return { root: null, layers: [], sorted: [] };
    if (uniq.length <= M) {
      return { root: makeNode(uniq, []), sorted: uniq, layers: [{ level: 0, isRoot: true, chunks: [uniq.slice()], separators: [] }] };
    }
    let curKeys = uniq.slice(), curChildren = null, level = 0;
    const layers = [];
    while (curKeys.length > M) {
      const L = curKeys.length;
      const B = Math.floor((L + 1) / (t + 1));
      const r = L - (B - 1) - B * t;
      const sizes = new Array(B).fill(t);
      if (r > 0) {
        const comb = 2 * t + r;
        sizes[B - 2] = Math.floor(comb / 2);
        sizes[B - 1] = Math.ceil(comb / 2);
      }
      const chunks = [], separators = [], nextNodes = [];
      let kPos = 0, cPos = 0;
      for (let bi = 0; bi < B; bi++) {
        const sz = sizes[bi];
        const bk = curKeys.slice(kPos, kPos + sz); kPos += sz;
        chunks.push(bk);
        const bc = curChildren ? curChildren.slice(cPos, cPos + sz + 1) : [];
        if (curChildren) cPos += sz + 1;
        nextNodes.push(makeNode(bk, bc));
        if (bi < B - 1) { separators.push(curKeys[kPos]); kPos++; }
      }
      layers.push({ level, isRoot: false, chunks, separators });
      curKeys = separators; curChildren = nextNodes; level++;
    }
    const root = makeNode(curKeys, curChildren || []);
    layers.push({ level, isRoot: true, chunks: [curKeys.slice()], separators: [] });
    return { root, layers, sorted: uniq };
  }

  /* 拉链法区间删除 [L, R] */
  function insertSingleIntoRoot(root, m, key) { const bt = new BTreeCore(m, root); bt.insert(key); return bt.root; }
  function deleteMaxFromRoot(root, m) {
    let cur = root; while (cur.children.length > 0) cur = cur.children[cur.children.length - 1];
    const maxKey = cur.keys[cur.keys.length - 1];
    const bt = new BTreeCore(m, root); bt.delete(maxKey);
    return { maxKey, root: bt.root };
  }

  function joinWithKey(t1, sepKey, t2, m) {
    const { minKeys, maxKeys } = getBounds(m);
    if (!t1 && !t2) return makeNode([sepKey], []);
    if (!t1) return insertSingleIntoRoot(t2, m, sepKey);
    if (!t2) return insertSingleIntoRoot(t1, m, sepKey);
    const h1 = treeHeight(t1), h2 = treeHeight(t2);

    if (h1 < h2 && t1.keys.length < minKeys) {
      if (!t1.children.length) {
        let res = insertSingleIntoRoot(t2, m, sepKey);
        for (let i = t1.keys.length - 1; i >= 0; i--) res = insertSingleIntoRoot(res, m, t1.keys[i]);
        return res;
      }
      let res = joinWithKey(t1.children[t1.children.length - 1], sepKey, t2, m);
      for (let i = t1.keys.length - 1; i >= 0; i--) res = joinWithKey(t1.children[i], t1.keys[i], res, m);
      return res;
    }
    if (h2 < h1 && t2.keys.length < minKeys) {
      if (!t2.children.length) {
        let res = insertSingleIntoRoot(t1, m, sepKey);
        for (let i = 0; i < t2.keys.length; i++) res = insertSingleIntoRoot(res, m, t2.keys[i]);
        return res;
      }
      let res = joinWithKey(t1, sepKey, t2.children[0], m);
      for (let i = 0; i < t2.keys.length; i++) res = joinWithKey(res, t2.keys[i], t2.children[i + 1], m);
      return res;
    }
    if (h1 === h2) {
      if (t1.keys.length >= minKeys && t2.keys.length >= minKeys) return makeNode([sepKey], [t1, t2]);
      const allKeys = [...t1.keys, sepKey, ...t2.keys];
      const allCh = [...t1.children, ...t2.children];
      if (allKeys.length <= maxKeys) return makeNode(allKeys, allCh);
      const mid = Math.floor(allKeys.length / 2);
      return makeNode([allKeys[mid]], [
        makeNode(allKeys.slice(0, mid), allCh.length ? allCh.slice(0, mid + 1) : []),
        makeNode(allKeys.slice(mid + 1), allCh.length ? allCh.slice(mid + 1) : [])
      ]);
    }
    if (h1 > h2) {
      const path = []; let cur = t1, curH = h1;
      while (curH > h2 + 1) { path.push(cur); cur = cur.children[cur.children.length - 1]; curH--; }
      cur.keys.push(sepKey); cur.children.push(t2);
      while (cur.keys.length > maxKeys) {
        const midIdx = Math.ceil(m / 2) - 1;
        const upKey = cur.keys[midIdx];
        const rNode = makeNode(cur.keys.slice(midIdx + 1), cur.children.slice(midIdx + 1));
        cur.keys = cur.keys.slice(0, midIdx); cur.children = cur.children.slice(0, midIdx + 1);
        if (!path.length) return makeNode([upKey], [cur, rNode]);
        const p = path.pop(); p.keys.push(upKey); p.children.push(rNode); cur = p;
      }
      return t1;
    }
    const path = []; let cur = t2, curH = h2;
    while (curH > h1 + 1) { path.push(cur); cur = cur.children[0]; curH--; }
    cur.keys.unshift(sepKey); cur.children.unshift(t1);
    while (cur.keys.length > maxKeys) {
      const midIdx = Math.ceil(m / 2) - 1;
      const upKey = cur.keys[midIdx];
      const rNode = makeNode(cur.keys.slice(midIdx + 1), cur.children.slice(midIdx + 1));
      cur.keys = cur.keys.slice(0, midIdx); cur.children = cur.children.slice(0, midIdx + 1);
      if (!path.length) return makeNode([upKey], [cur, rNode]);
      const p = path.pop(); p.keys.unshift(upKey); p.children.splice(1, 0, rNode); cur = p;
    }
    return t2;
  }

  function joinTwoTrees(tL, tR, m) {
    if (!tL) return tR;
    if (!tR) return tL;
    const { maxKey, root: tLPrime } = deleteMaxFromRoot(tL, m);
    return joinWithKey(tLPrime, maxKey, tR, m);
  }

  function splitLessThan(root, m, L) {
    if (!root) return null;
    const pieces = []; let leafKeys = [], cur = root;
    while (cur) {
      const idx = findFirstGE(cur.keys, L);
      if (!cur.children.length) { leafKeys = cur.keys.slice(0, idx); break; }
      if (idx > 0) {
        const lt = idx === 1 ? cur.children[0] : makeNode(cur.keys.slice(0, idx - 1), cur.children.slice(0, idx));
        pieces.push({ tree: lt, sepKey: cur.keys[idx - 1] });
      }
      cur = cur.children[idx];
    }
    let acc = leafKeys.length ? makeNode(leafKeys, []) : null;
    for (let i = pieces.length - 1; i >= 0; i--) acc = joinWithKey(pieces[i].tree, pieces[i].sepKey, acc, m);
    return acc;
  }

  function splitGreaterThan(root, m, R) {
    if (!root) return null;
    const pieces = []; let leafKeys = [], cur = root;
    while (cur) {
      const idx = findFirstGT(cur.keys, R);
      if (!cur.children.length) { leafKeys = cur.keys.slice(idx); break; }
      const rc = cur.keys.length - idx;
      if (rc > 0) {
        const rt = rc === 1 ? cur.children[cur.children.length - 1] : makeNode(cur.keys.slice(idx + 1), cur.children.slice(idx + 1));
        pieces.push({ sepKey: cur.keys[idx], tree: rt });
      }
      cur = cur.children[idx];
    }
    let acc = leafKeys.length ? makeNode(leafKeys, []) : null;
    for (let i = pieces.length - 1; i >= 0; i--) acc = joinWithKey(acc, pieces[i].sepKey, pieces[i].tree, m);
    return acc;
  }

  function zipperRangeDelete(root, m, rawL, rawR) {
    if (!Number.isFinite(rawL) || !Number.isFinite(rawR)) {
      return { root, L: 0, R: 0, leftPathIds: [], rightPathIds: [], prunedRootIds: [], prunedSubtreeCount: 0, prunedKeyCount: 0, pathDeletedKeys: [], totalDeletedCount: 0, visitedNodeCount: 0 };
    }
    const L = Math.min(rawL, rawR), R = Math.max(rawL, rawR);
    if (!root) {
      return { root: null, L, R, leftPathIds: [], rightPathIds: [], prunedRootIds: [], prunedSubtreeCount: 0, prunedKeyCount: 0, pathDeletedKeys: [], totalDeletedCount: 0, visitedNodeCount: 0 };
    }
    const leftPathIds = [], rightPathIds = [], prunedRootIds = [], pathDeletedKeys = [];
    let prunedKeyCount = 0, u = root, v = root;
    while (u && v) {
      leftPathIds.push(u.id); rightPathIds.push(v.id);
      const iL = findFirstGE(u.keys, L), iR = findFirstGT(v.keys, R);
      if (u === v) {
        for (let k = iL; k < iR; k++) pathDeletedKeys.push(u.keys[k]);
        if (!u.children.length) break;
        for (let c = iL + 1; c < iR; c++) { prunedRootIds.push(u.children[c].id); prunedKeyCount += countKeys(u.children[c]); }
        u = u.children[iL]; v = v.children[iR];
      } else {
        for (let k = iL; k < u.keys.length; k++) pathDeletedKeys.push(u.keys[k]);
        for (let k = 0; k < iR; k++) pathDeletedKeys.push(v.keys[k]);
        if (!u.children.length) break;
        for (let c = iL + 1; c < u.children.length; c++) { prunedRootIds.push(u.children[c].id); prunedKeyCount += countKeys(u.children[c]); }
        for (let c = 0; c < iR; c++) { prunedRootIds.push(v.children[c].id); prunedKeyCount += countKeys(v.children[c]); }
        u = u.children[iL]; v = v.children[iR];
      }
    }
    const visitedNodeCount = new Set([...leftPathIds, ...rightPathIds]).size;
    const leftTree = splitLessThan(cloneTree(root, false), m, L);
    const rightTree = splitGreaterThan(cloneTree(root, false), m, R);
    const leftTreeSnap = cloneTree(leftTree, false);
    const rightTreeSnap = cloneTree(rightTree, false);
    let sepKey = null, leftAfterMax = null;
    let mergedRoot = null;
    if (!leftTree) mergedRoot = rightTree;
    else if (!rightTree) mergedRoot = leftTree;
    else {
      const pulled = deleteMaxFromRoot(leftTree, m);
      sepKey = pulled.maxKey;
      leftAfterMax = cloneTree(pulled.root, false);
      mergedRoot = joinWithKey(pulled.root, sepKey, rightTree, m);
    }
    return {
      root: mergedRoot, L, R, leftPathIds, rightPathIds, prunedRootIds,
      prunedSubtreeCount: prunedRootIds.length, prunedKeyCount, pathDeletedKeys,
      totalDeletedCount: countKeys(root) - countKeys(mergedRoot), visitedNodeCount,
      leftTree: leftTreeSnap, rightTree: rightTreeSnap, sepKey, leftAfterMax
    };
  }

  /* 轻量化真实 BST 与 AVL 引擎（供屏 12 真代码 5,000 步同序列实测） */
  function bstInsert(root, key) {
    if (!root) return { key, left: null, right: null };
    let cur = root;
    while (true) {
      if (key === cur.key) return root;
      if (key < cur.key) { if (!cur.left) { cur.left = { key, left: null, right: null }; return root; } cur = cur.left; }
      else { if (!cur.right) { cur.right = { key, left: null, right: null }; return root; } cur = cur.right; }
    }
  }
  function bstHeight(nd) {
    if (!nd) return 0;
    let h = 0, q = [nd];
    while (q.length) {
      h++; const nxt = [];
      for (let i = 0; i < q.length; i++) { if (q[i].left) nxt.push(q[i].left); if (q[i].right) nxt.push(q[i].right); }
      q = nxt;
    }
    return h;
  }
  function avlH(nd) { return nd ? nd.h : 0; }
  function avlUpd(nd) { nd.h = 1 + Math.max(avlH(nd.left), avlH(nd.right)); return nd; }
  function avlRotL(x) { const y = x.right; x.right = y.left; y.left = avlUpd(x); return avlUpd(y); }
  function avlRotR(x) { const y = x.left; x.left = y.right; y.right = avlUpd(x); return avlUpd(y); }
  function avlInsert(root, key) {
    if (!root) return { key, h: 1, left: null, right: null };
    if (key < root.key) root.left = avlInsert(root.left, key);
    else if (key > root.key) root.right = avlInsert(root.right, key);
    else return root;
    avlUpd(root);
    const bf = avlH(root.right) - avlH(root.left);
    if (bf > 1) { if (avlH(root.right.right) < avlH(root.right.left)) root.right = avlRotR(root.right); return avlRotL(root); }
    if (bf < -1) { if (avlH(root.left.left) < avlH(root.left.right)) root.left = avlRotL(root.left); return avlRotR(root); }
    return root;
  }

  // Node 导出（供命令行 500 步随机插删自测）
  const exportedApi = {
    BTreeCore, auditBTree, buildBatchBTree, zipperRangeDelete,
    insertTopDown4, deleteTopDown4, inorderKeys, countKeys, treeHeight, heightBound, makeNode
  };
  global.BTreeChapter06 = exportedApi;
  if (typeof module !== 'undefined' && module.exports) module.exports = exportedApi;
  if (typeof document === 'undefined' || !global.InkKit || !global.SiteShell) return;

  /* ========================================================================
     二、14 屏引导推演 UI 与自由沙盒
     ======================================================================== */
  const { drawBTree, renderAudit, ZoomChart, escapeHtml } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    // 一、为什么需要 B 树（1–3）
    { stage: '一、为什么需要 B 树', title: '痛点：磁盘 I/O 与二叉树高度灾难' },
    { stage: '一、为什么需要 B 树', title: 'm 阶 B 树的 5 条结构铁律' },
    { stage: '一、为什么需要 B 树', title: 'B 树查找慢动作' },
    // 二、插入与分裂全慢动作（4–6）
    { stage: '二、插入与分裂', title: '不溢出直接落叶' },
    { stage: '二、插入与分裂', title: '叶满溢 → 分裂并上推中位键' },
    { stage: '二、插入与分裂', title: '连锁分裂与树高增长唯一途径' },
    // 三、删除：借键与合并全慢动作（7–9）
    { stage: '三、删除与救济', title: '内部键删除 → 前驱/后继叶键替换' },
    { stage: '三、删除与救济', title: '欠载救济 ①：向富裕兄弟借键' },
    { stage: '三、删除与救济', title: '欠载救济 ②：拖下父分隔键合并' },
    // 四、4 阶 B 树自顶向下无回溯（10–12，衔接下一讲红黑树）
    { stage: '四、4 阶无回溯', title: '动机：为什么无回溯？为什么偏要 4 阶？' },
    { stage: '四、4 阶无回溯', title: '无回溯插入：遇满 3-Key 提前预分裂' },
    { stage: '四、4 阶无回溯', title: '无回溯删除：绝不踩 1-Key，预借与预合并' },
    // 五、批量建树与区间删除拉链（13–15）
    { stage: '五、批量建树与区间删', title: '批量有序建树 O(n)：隔 t 抽 1 与余数均分' },
    { stage: '五、批量建树与区间删', title: '区间删除拉链 ①：双切线切割与整棵摘除' },
    { stage: '五、批量建树与区间删', title: '区间删除拉链 ②：左右树拉链缝合全步骤' },
    // 六、实测与视觉证明（16–18）
    { stage: '六、实测与证明', title: '5,000 步真代码实测（BST / AVL / B 树）' },
    { stage: '六、实测与证明', title: '证明 ①：高度上界公式拼装' },
    { stage: '六、实测与证明', title: '证明 ②：磁盘 I/O 与 B+ 树对照' }
  ];

  const state = {
    mode: 'story',
    screen: 0,
    // 屏 1
    s1Exp: 7,       // 10^7 = 1000 万
    s1M: 1000,
    // 屏 2
    s2M: 4,
    s2PickId: null,
    // 屏 3
    s3Target: 65,
    s3Step: 0,
    // 屏 4
    s4Step: 0,
    // 屏 5
    s5Step: 0,
    // 屏 6
    s6Step: 0,
    // 屏 7
    s7Mode: 'succ', // 'succ' | 'pred'
    s7Step: 0,
    // 屏 8
    s8Step: 0,
    // 屏 9
    s9Tab: 'shrink', // 'shrink' | 'cascade'
    s9Step: 0,
    // 屏 10–12：4 阶自顶向下无回溯三屏精讲
    s10View: 'why',  // 'why' | 'order4'
    s10InsStep: 0,
    s10DelStep: 0,
    // 屏 13–15：批量有序建树 + 区间删除拉链（切割 & 缝合拆两屏）
    s11BatchN: 15,
    s11Layer: 0,
    s11SplitStep: 0,
    s11JoinStep: 0,
    // 屏 12
    s12Limit: 1000,
    s12Cmp: 'b16',   // 'b4' | 'b16'
    // 屏 13
    s13M: 5,
    s13H: 3,
    // 沙盒
    sbM: 3,
    sbEng: 'std',    // 'std' | 'td4'
    sbPlayMode: 'step', // 'step'（单步演示） | 'fast'（一步到位）
    sbTrace: null,      // { frames, idx }
    sbTree: new BTreeCore(3, null),
    sbHist: [],
    sbFocus: { nodeIds: [], keys: [], annotations: {} }
  };

  function makePresetTree(m) {
    const bt = new BTreeCore(m, null);
    const seq = m === 3
      ? [50, 30, 60, 70, 10, 40, 55, 58, 65, 75, 80]
      : m === 4
        ? [30, 10, 20, 40, 50, 60, 70, 15, 25, 35, 45, 55, 65, 80, 90]
        : m === 5
          ? [10, 20, 30, 40, 50, 60, 70, 80, 90, 15, 25, 35, 45, 55, 65, 75, 85, 95, 5, 12]
          : [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 15, 25, 35, 45, 55, 65, 75, 85, 95, 5, 12, 22, 33];
    seq.forEach(k => bt.insert(k));
    return bt;
  }
  state.sbTree = makePresetTree(3);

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

  function clearActiveTimers() {
    if (benchChart && benchChart.rafId) { cancelAnimationFrame(benchChart.rafId); benchChart.rafId = 0; }
  }

  /* 专属手绘多键块辅助（用于分裂、借键、合并等定制慢放 SVG） */
  function drawKeyBoxSvg(x, y, keys, opts = {}) {
    const cellW = opts.cellW || 38;
    const h = opts.h || 34;
    const w = Math.max(cellW, keys.length * cellW);
    const bx = x - w / 2, by = y - h / 2;
    const fill = opts.overflow ? 'rgba(217,119,87,0.18)' : opts.ok ? 'rgba(61,122,79,0.10)' : '#fff';
    const stroke = opts.overflow ? 'var(--copper)' : opts.focus ? 'var(--orange)' : opts.ok ? '#3d7a4f' : 'var(--ink)';
    const dash = opts.overflow ? 'stroke-dasharray="6 3"' : '';
    let s = `<g>`;
    s += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${opts.focus || opts.overflow ? 2.6 : 2}" ${dash}/>`;
    keys.forEach((k, i) => {
      const kx = bx + i * cellW;
      if (opts.hotKeys && opts.hotKeys.includes(k)) {
        s += `<rect x="${(kx + 1.5).toFixed(1)}" y="${(by + 1.5).toFixed(1)}" width="${cellW - 3}" height="${h - 3}" rx="2" fill="rgba(217,119,87,0.28)"/>`;
      }
      if (i > 0) s += `<line x1="${kx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${kx.toFixed(1)}" y2="${(by + h).toFixed(1)}" stroke="${stroke}" stroke-width="1.4"/>`;
      s += `<text x="${(kx + cellW / 2).toFixed(1)}" y="${(y + 5.5).toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" font-family="Arial,sans-serif" fill="var(--ink)">${escapeHtml(k)}</text>`;
    });
    if (opts.tag) {
      const ty = opts.tagPos === 'bottom' ? y + h / 2 + 17 : y - h / 2 - 8;
      s += `<text x="${x.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600" fill="${opts.tagColor || (opts.overflow ? 'var(--copper)' : opts.ok ? '#2c623d' : 'var(--copper)')}">${escapeHtml(opts.tag)}</text>`;
    }
    return s + `</g>`;
  }

  function arrowDef(id, color = 'var(--copper)') {
    return `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="${color}"/></marker>`;
  }

  /* 惰性缓存 5,000 步真代码实测数据 */
  let benchCache = null;
  function getBenchData() {
    if (benchCache) return benchCache;
    let seed = 20261227;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let bst = null, avl = null;
    const b4 = new BTreeCore(4, null);
    const b16 = new BTreeCore(16, null);
    const seen = new Set();
    const milestones = [10, 100, 1000, 5000];
    const rows = [], points = [];
    let step = 0, n = 0;

    while (step < 5000) {
      const k = Math.floor(rand() * 200000);
      if (seen.has(k)) continue;
      seen.add(k); step++; n++;
      bst = bstInsert(bst, k);
      avl = avlInsert(avl, k);
      b4.insert(k);
      b16.insert(k);
      const record = step <= 20 || (step <= 100 && step % 5 === 0) || (step <= 1000 && step % 50 === 0) || step % 250 === 0;
      if (record) {
        points.push({ x: step, n, avlH: avlH(avl), b4H: treeHeight(b4.root), b16H: treeHeight(b16.root) });
      }
      if (milestones.includes(step)) {
        rows.push({
          step, n,
          bstH: bstHeight(bst),
          avlH: avlH(avl),
          b4H: treeHeight(b4.root),
          b16H: treeHeight(b16.root)
        });
      }
    }
    benchCache = { rows, points };
    return benchCache;
  }

  const mount = $('#storyMount');
  let benchChart = null;

  /* ------------------------------------------------------------------------
     屏 1：痛点：磁盘 I/O 与二叉树高度灾难
     ------------------------------------------------------------------------ */
  function fmtBigN(v) {
    if (v >= 1e8) return `${(v / 1e8).toFixed(v % 1e8 === 0 ? 0 : 1)} 亿`;
    if (v >= 1e4) return `${Math.round(v / 1e4).toLocaleString('zh-CN')} 万`;
    return Math.round(v).toLocaleString('zh-CN');
  }

  function renderS1() {
    $('#storyEyebrow').textContent = '磁盘读一次慢过内存百万次：降低树高 = 直接削减寻道次数';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 560 278" role="img" aria-label="二叉树与 B 树高度对比"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">痛点：千万条记录，二叉树要寻道 24 次</h2>` +
      `<p class="promptText">磁盘每次按整块读取。把每个结点扩成能塞 <b>m−1</b> 个键的多路磁盘块，层数瞬间塌缩到个位数。</p>` +
      `<label class="leanSlider">数据量 N <input type="range" id="s1Exp" min="3" max="9" step="0.5" value="${state.s1Exp}"><b id="s1NVal"></b></label>` +
      `<label class="leanSlider">阶数 m <input type="range" id="s1M" min="4" max="1024" step="4" value="${state.s1M}"><b id="s1MVal">${state.s1M}</b></label>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="pillBtn" data-s1m="4" aria-pressed="${state.s1M === 4}">m = 4</button>` +
      `<button type="button" class="pillBtn" data-s1m="100" aria-pressed="${state.s1M === 100}">m = 100</button>` +
      `<button type="button" class="pillBtn isOrange" data-s1m="1000" aria-pressed="${state.s1M === 1000}">m = 1000</button>` +
      `</div>` +
      `<div class="formulaReveal" id="s1Rev"></div>` +
      `</div></div>`;

    function update() {
      const N = Math.round(Math.pow(10, state.s1Exp));
      const m = state.s1M;
      const t = Math.ceil(m / 2);
      const binH = Math.ceil(Math.log2(N + 1));
      const btH = heightBound(N, m);
      const bstAvgH = Math.round(2 * Math.log(N));
      const maxH = Math.max(binH, bstAvgH, 10);

      $('#s1NVal').textContent = fmtBigN(N);
      $('#s1MVal').textContent = m;
      mount.querySelectorAll('[data-s1m]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.s1m) === m)));

      const x0 = 152, barMaxW = 290;
      const bars = [
        { y: 66, label: '随机 BST (平均深度)', val: bstAvgH, text: `~${bstAvgH} 次 I/O`, fill: '#8e8e88' },
        { y: 138, label: '理想平衡二叉树', val: binH, text: `${binH} 次 I/O`, fill: 'var(--ink)' },
        { y: 210, label: `${m} 阶 B 树 (最坏上界)`, val: btH, text: `≤ ${btH} 次 I/O`, fill: 'var(--orange)' }
      ];
      let svg = `<text x="280" y="26" text-anchor="middle" font-size="14" font-weight="600" fill="var(--sub)">存储 ${escapeHtml(fmtBigN(N))} 条记录的典型树高 / 磁盘 I/O 参考</text>`;
      bars.forEach(b => {
        const bw = Math.max(10, (b.val / maxH) * barMaxW);
        svg += `<text x="${x0 - 12}" y="${b.y + 5}" text-anchor="end" font-size="13" font-weight="600" fill="var(--ink)">${escapeHtml(b.label)}</text>`;
        svg += `<rect x="${x0}" y="${b.y - 17}" width="${bw.toFixed(1)}" height="32" rx="4" fill="${b.fill}"/>`;
        svg += `<text x="${(x0 + bw + 8).toFixed(1)}" y="${b.y + 5}" text-anchor="start" font-size="13.5" font-weight="700" fill="${b.fill === 'var(--orange)' ? 'var(--copper)' : 'var(--ink)'}">${escapeHtml(b.text)}</text>`;
      });
      svg += `<text x="${x0}" y="262" font-size="12" fill="var(--sub)">最窄分支 t = ⌈${m}/2⌉ = ${t} · 单块最多存 ${m - 1} 键 · 省下 ${(binH / btH).toFixed(1)}× 磁盘寻道</text>`;
      $('#s1Svg').innerHTML = svg;

      $('#s1Rev').innerHTML = `<b>${fmtBigN(N)}</b> 条记录：二叉树需 <strong>${binH}</strong> 层，<b>${m}</b> 阶 B 树仅 <strong>≤ ${btH}</strong> 层（少读 ${binH - btH} 块盘）。`;
    }
    update();
    $('#s1Exp').oninput = e => { state.s1Exp = Number(e.target.value); update(); };
    $('#s1M').oninput = e => { state.s1M = Number(e.target.value); update(); };
    mount.querySelectorAll('[data-s1m]').forEach(b => {
      b.onclick = () => { state.s1M = Number(b.dataset.s1m); $('#s1M').value = String(state.s1M); update(); };
    });
  }

  /* ------------------------------------------------------------------------
     屏 2：m 阶 B 树的 5 条结构铁律（点任意结点实时查验）
     ------------------------------------------------------------------------ */
  function buildS2Tree(m) {
    if (m === 4) {
      const c1 = makeNode([5, 8], []), c2 = makeNode([15], []), c3 = makeNode([25, 28], []);
      const c4 = makeNode([42, 48], []), c5 = makeNode([62], []), c6 = makeNode([75, 82, 90], []);
      const l = makeNode([10, 20], [c1, c2, c3]);
      const r = makeNode([60, 70], [c4, c5, c6]);
      return makeNode([35], [l, r]);
    }
    const c1 = makeNode([5, 8], []), c2 = makeNode([12, 16, 18], []), c3 = makeNode([25, 28], []);
    const c4 = makeNode([42, 48], []), c5 = makeNode([62, 66], []), c6 = makeNode([75, 82, 90, 95], []);
    const l = makeNode([10, 20], [c1, c2, c3]);
    const r = makeNode([60, 70], [c4, c5, c6]);
    return makeNode([35], [l, r]);
  }

  function renderS2() {
    const m = state.s2M;
    const { minKeys, maxKeys } = getBounds(m);
    const root = buildS2Tree(m);
    const metaMap = new Map();
    const leafDepths = new Set();

    (function scan(nd, depth, isRoot, low, high) {
      const isLeaf = !nd.children.length;
      if (isLeaf) leafDepths.add(depth);
      metaMap.set(nd.id, { nd, depth, isRoot, isLeaf, low, high });
      nd.children.forEach((c, i) => {
        const lo = i === 0 ? low : nd.keys[i - 1];
        const hi = i === nd.keys.length ? high : nd.keys[i];
        scan(c, depth + 1, false, lo, hi);
      });
    })(root, 0, true, null, null);

    if (!state.s2PickId || !metaMap.has(state.s2PickId)) state.s2PickId = root.children[0].id;
    const pick = metaMap.get(state.s2PickId);
    const ks = pick.nd.keys, ch = pick.nd.children;
    const depthAll = [...leafDepths][0];

    $('#storyEyebrow').textContent = '点树上任意结点方块，逐条核验它是否守住 m 阶 B 树的 5 条铁律';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 580 265" role="img" aria-label="m 阶 B 树结点铁律查验"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">m 阶 B 树的 5 条结构铁律</h2>` +
      `<p class="promptText">点左图任意结点查验。切换阶数看非根键数下界 <b>⌈m/2⌉−1</b> 变化。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="pillBtn" data-s2m="4" aria-pressed="${m === 4}">4 阶 B 树（1~3 键）</button>` +
      `<button type="button" class="pillBtn isOrange" data-s2m="5" aria-pressed="${m === 5}">5 阶 B 树（2~4 键）</button>` +
      `</div>` +
      `<div class="checkList">` +
      `<div class="checkItem"><span class="mark">✓</span><span><b>当前块</b> [${escapeHtml(ks.join(', '))}]（${pick.isRoot ? '根' : pick.isLeaf ? '叶' : '内部'} · 第 ${pick.depth + 1} 层）</span></div>` +
      `<div class="checkItem"><span class="mark">✓</span><span>键数 ${ks.length} ∈ [${pick.isRoot ? 1 : minKeys}, ${maxKeys}]</span></div>` +
      `<div class="checkItem"><span class="mark">✓</span><span>孩子指针 = ${ch.length}${pick.isLeaf ? '（叶结点无孩子）' : ` = ${ks.length} + 1`}</span></div>` +
      `<div class="checkItem"><span class="mark">✓</span><span>块内有序，且落在区间 (${pick.low === null ? '−∞' : pick.low}, ${pick.high === null ? '+∞' : pick.high})</span></div>` +
      `<div class="checkItem"><span class="mark">✓</span><span>全树所有叶子统一位于第 ${depthAll + 1} 层</span></div>` +
      `</div>` +
      `<div class="invStrip"><span>m = <b>${m}</b></span><span>n = <b>${countKeys(root)}</b></span><span>h = <b>${depthAll + 1}</b></span><span><b class="ok">5 / 5 铁律通过</b></span></div>` +
      `</div></div>`;

    drawBTree($('#s2Svg'), root, {
      focusNodeIds: [pick.nd.id],
      annotations: { [pick.nd.id]: pick.isRoot ? '根结点' : `第 ${pick.depth + 1} 层` },
      levelH: 78,
      onNodeClick: id => { state.s2PickId = id; renderS2(); }
    });
    mount.querySelectorAll('[data-s2m]').forEach(b => {
      b.onclick = () => { state.s2M = Number(b.dataset.s2m); state.s2PickId = null; renderS2(); };
    });
  }

  /* ------------------------------------------------------------------------
     屏 3：B 树查找慢动作（磁盘读块次数 vs 内存键比较次数）
     ------------------------------------------------------------------------ */
  function buildS3Tree() {
    const c1 = makeNode([5, 12], []), c2 = makeNode([22, 26], []), c3 = makeNode([36], []);
    const c4 = makeNode([44, 48], []), c5 = makeNode([55, 58], []), c6 = makeNode([65, 68], []), c7 = makeNode([80, 92], []);
    const l = makeNode([18, 30], [c1, c2, c3]);
    const r = makeNode([50, 62, 72], [c4, c5, c6, c7]);
    return makeNode([40], [l, r]);
  }

  function renderS3() {
    const root = buildS3Tree();
    const bt = new BTreeCore(4, root);
    const res = bt.search(state.s3Target);
    const st = Math.min(state.s3Step, res.steps.length - 1);
    const curStep = res.steps[st];
    const cmpTotal = res.steps.slice(0, st + 1).reduce((a, x) => a + x.cmpHere, 0);
    const ann = {};
    res.steps.slice(0, st + 1).forEach((s, i) => {
      ann[s.nodeId] = i === st ? (s.hit ? '命中 ✓' : `读块 #${i + 1}`) : `读块 #${i + 1}`;
    });

    const isLast = st === res.steps.length - 1;
    const logStr = curStep.cmpLog.map(s => escapeHtml(s)).join(' → ');
    const sumBreakdown = res.steps.slice(0, st + 1).map(x => x.cmpHere).join('+');
    const desc = curStep.hit
      ? `在块 [${curStep.keys.join(', ')}] 内二分 <b>${curStep.cmpHere}</b> 次（<code>${logStr}</code>）<strong>命中 ✓</strong>！共读 <strong>${st + 1} 块磁盘</strong>，内存累计比较 ${st > 0 ? `${sumBreakdown} = ` : ''}<strong>${cmpTotal}</strong> 次。`
      : isLast
        ? `抵达叶块 [${curStep.keys.join(', ')}] 后二分 <b>${curStep.cmpHere}</b> 次（<code>${logStr}</code>），查无 <b>${state.s3Target}</b> 结束（共读 ${st + 1} 块，累计比较 ${sumBreakdown} = ${cmpTotal} 次）。`
        : `在块 [${curStep.keys.join(', ')}] 内二分 <b>${curStep.cmpHere}</b> 次（<code>${logStr}</code>），确定落入第 <b>P<sub>${curStep.branchIdx}</sub></b> 夹缝，下钻下一块！`;

    $('#storyEyebrow').textContent = '对比：磁盘块读次数决定耗时，块内二分比较全在极快内存里完成';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s3Svg" viewBox="0 0 590 272" role="img" aria-label="B 树查找慢动作"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">B 树查找：块内二分 → 沿夹缝下钻</h2>` +
      `<p class="promptText">选一个目标键，慢动作逐层看磁盘块读与内存比较的分离。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="pillBtn" data-t3="65" aria-pressed="${state.s3Target === 65}">查 65（命中）</button>` +
      `<button type="button" class="pillBtn" data-t3="12" aria-pressed="${state.s3Target === 12}">查 12（命中）</button>` +
      `<button type="button" class="pillBtn isOrange" data-t3="47" aria-pressed="${state.s3Target === 47}">查 47（未命中）</button>` +
      `</div>` +
      microDotsHtml(st, res.steps.length) +
      `<div class="leanCtrl"><button type="button" class="back" id="s3Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s3Go">${isLast ? '重播' : '下一层下钻'}</button></div>` +
      `<div class="formulaReveal ${curStep.hit ? 'isOk' : ''}">${desc}</div>` +
      `<div class="invStrip"><span>磁盘块读：<b>${st + 1}</b> 次</span><span>内存键比较：<b>${cmpTotal}</b> 次</span></div>` +
      `</div></div>`;

    drawBTree($('#s3Svg'), root, {
      focusNodeIds: res.steps.slice(0, st + 1).map(s => s.nodeId),
      focusKeys: curStep.hit ? [state.s3Target] : [],
      annotations: ann,
      levelH: 82
    });
    mount.querySelectorAll('[data-t3]').forEach(b => {
      b.onclick = () => { state.s3Target = Number(b.dataset.t3); state.s3Step = 0; renderS3(); };
    });
    $('#s3Back').onclick = () => { state.s3Step = Math.max(0, state.s3Step - 1); renderS3(); };
    $('#s3Go').onclick = () => { state.s3Step = (state.s3Step + 1) % res.steps.length; renderS3(); };
  }

  /* ------------------------------------------------------------------------
     屏 4：不溢出直接落叶
     ------------------------------------------------------------------------ */
  function renderS4() {
    const st = state.s4Step;
    const makeT = (withNew) => {
      const c1 = makeNode([10, 15], []), c2 = makeNode(withNew ? [22, 27, 30] : [22, 30], []), c3 = makeNode([45, 55], []);
      return { root: makeNode([20, 40], [c1, c2, c3]), target: c2 };
    };
    const t = makeT(st === 2);
    const notes = [
      '准备向 4 阶 B 树（单块最多 3 键）插入 <b>27</b>。铁律：新键<strong>永远只插进最底层叶子</strong>。',
      '<b>步 1（定位叶块）</b>：20 &lt; 27 &lt; 40，沿夹缝 P<sub>1</sub> 下钻至叶块 [22, 30]，目前仅 2 键 &lt; 3，未满！',
      '<b>步 2（有序腾位）</b>：30 后移一位，27 写入中间得 <strong>[22, 27, 30]</strong>，只写回这 1 个叶块，0 分裂结束。'
    ];
    $('#storyEyebrow').textContent = '只要目标叶块没满（< m − 1 键），插入根本不会触碰上层任何结点';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 560 250" role="img" aria-label="不溢出直接落叶"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">不溢出直接落叶（0 分裂）</h2>` +
      `<p class="promptText">4 阶 B 树每块最多放 3 键。插 <b>27</b> 进 2 键叶块，直接排序写回即可。</p>` +
      microDotsHtml(st, 3) +
      `<div class="leanCtrl"><button type="button" class="back" id="s4Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s4Go">${st < 2 ? '下一步' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">${notes[st]}</div>` +
      `<div class="invStrip"><span>叶键数：<b>${st === 2 ? 3 : 2} ≤ 3</b></span><span>分裂：<b>0 次</b></span><span>叶同层：<b class="ok">✓</b></span></div>` +
      `</div></div>`;

    drawBTree($('#s4Svg'), t.root, {
      focusNodeIds: st === 0 ? [] : st === 1 ? [t.root.id, t.target.id] : [t.target.id],
      focusKeys: st === 2 ? [27] : [],
      annotations: st === 1 ? { [t.target.id]: '2 键 < 3，有空位!' } : st === 2 ? { [t.target.id]: '写入 27 完成 ✓' } : {},
      levelH: 88
    });
    $('#s4Back').onclick = () => { state.s4Step = Math.max(0, state.s4Step - 1); renderS4(); };
    $('#s4Go').onclick = () => { state.s4Step = (state.s4Step + 1) % 3; renderS4(); };
  }

  /* ------------------------------------------------------------------------
     屏 5：叶结点满溢 → 分裂并上推中位键（3 步慢放，5 阶对称切分）
     ------------------------------------------------------------------------ */
  function renderS5() {
    const st = state.s5Step;
    const notes = [
      '<b>步 1（临时溢出）</b>：5 阶 B 树最多 4 键。往满叶 [50, 60, 70, 80] 插 <b>65</b>，临时塞成 5 键标红溢出！',
      '<b>步 2（切半上推）</b>：抽出正中键 <b>65</b> 向上推给父结点；剩下左 [50, 60] 与右 [70, 80] 各自正好满足下界 2 键！',
      '<b>步 3（接回指针）</b>：<b>65</b> 嵌入父块成 [40, 65]，新左右叶挂到 65 两侧夹缝。全树叶子依然严格同层！'
    ];
    let svg = `<defs>${arrowDef('arrS5', 'var(--copper)')}</defs>`;
    if (st === 0) {
      svg += `<line x1="252" y1="68" x2="128" y2="162" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="308" y1="68" x2="365" y2="162" stroke="var(--copper)" stroke-width="2.6"/>`;
      svg += drawKeyBoxSvg(280, 52, [40], { cellW: 46, tag: '父结点（仅 1 键，有空位）', tagColor: 'var(--sub)' });
      svg += drawKeyBoxSvg(128, 180, [15, 25], { cellW: 42, tag: '左叶 2 键 ✓', tagPos: 'bottom', tagColor: '#2c623d' });
      svg += drawKeyBoxSvg(365, 180, [50, 60, 65, 70, 80], { cellW: 42, overflow: true, hotKeys: [65], tag: '5 键 > 上界 4（满溢！）', tagPos: 'bottom' });
    } else if (st === 1) {
      svg += `<line x1="252" y1="68" x2="112" y2="180" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<path d="M352 138 Q352 96 306 68" fill="none" stroke="var(--copper)" stroke-width="2.8" marker-end="url(#arrS5)"/>`;
      svg += `<text x="366" y="102" font-size="12.5" font-weight="700" fill="var(--copper)">上推中位键 65</text>`;
      svg += drawKeyBoxSvg(280, 52, [40], { cellW: 46, focus: true, tag: '接收上推的 65', tagColor: 'var(--copper)' });
      svg += drawKeyBoxSvg(112, 198, [15, 25], { cellW: 42, tag: '2 键 ✓', tagPos: 'bottom', tagColor: '#2c623d' });
      svg += drawKeyBoxSvg(352, 146, [65], { cellW: 42, focus: true, hotKeys: [65] });
      svg += drawKeyBoxSvg(276, 206, [50, 60], { cellW: 42, ok: true, tag: '左半 2 键 ✓', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(438, 206, [70, 80], { cellW: 42, ok: true, tag: '右半 2 键 ✓', tagPos: 'bottom' });
      svg += `<line x1="332" y1="164" x2="296" y2="188" stroke="var(--orange)" stroke-width="2" stroke-dasharray="5 3"/>`;
      svg += `<line x1="372" y1="164" x2="418" y2="188" stroke="var(--orange)" stroke-width="2" stroke-dasharray="5 3"/>`;
    } else {
      svg += `<line x1="234" y1="68" x2="112" y2="172" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="280" y1="68" x2="278" y2="172" stroke="var(--orange)" stroke-width="2.6"/>`;
      svg += `<line x1="326" y1="68" x2="444" y2="172" stroke="var(--orange)" stroke-width="2.6"/>`;
      svg += drawKeyBoxSvg(280, 52, [40, 65], { cellW: 46, ok: true, hotKeys: [65], tag: '父结点（2 键 ≤ 4，合法 ✓）', tagColor: '#2c623d' });
      svg += drawKeyBoxSvg(112, 190, [15, 25], { cellW: 42, ok: true, tag: '深度 2 · 2 键 ✓', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(278, 190, [50, 60], { cellW: 42, ok: true, tag: '深度 2 · 2 键 ✓', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(444, 190, [70, 80], { cellW: 42, ok: true, tag: '深度 2 · 2 键 ✓', tagPos: 'bottom' });
    }

    $('#storyEyebrow').textContent = '切分公式：左留 ⌈m/2⌉−1 键，第 ⌈m/2⌉ 键上推，右得 m−⌈m/2⌉ 键';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 560 250" role="img" aria-label="叶结点满溢分裂慢动作">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">叶满溢：切半并上推中位键</h2>` +
      `<p class="promptText">在 5 阶 B 树（合法 2~4 键）里把满叶撑出第 5 键 <b>65</b>，三步看清对称分裂。</p>` +
      microDotsHtml(st, 3) +
      `<div class="leanCtrl"><button type="button" class="back" id="s5Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s5Go">${st < 2 ? '下一步慢放' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">${notes[st]}</div>` +
      `<div class="invStrip"><span>兄弟键数：<b>${st === 0 ? '2, 5 ✗' : '2, 2, 2 ∈ [2,4] ✓'}</b></span><span>叶同层：<b class="ok">✓</b></span></div>` +
      `</div></div>`;
    $('#s5Back').onclick = () => { state.s5Step = Math.max(0, state.s5Step - 1); renderS5(); };
    $('#s5Go').onclick = () => { state.s5Step = (state.s5Step + 1) % 3; renderS5(); };
  }

  /* ------------------------------------------------------------------------
     屏 6：连锁分裂与树高增长唯一途径（根分裂，4 步慢放）
     ------------------------------------------------------------------------ */
  function renderS6() {
    const st = state.s6Step;
    const notes = [
      '<b>步 1（叶满溢出）</b>：3 阶 B 树（最多 2 键）插入 <b>101</b>，右叶临时变成 [101, 139, 145] 标红溢出。',
      '<b>步 2（连锁把根撑爆）</b>：右叶裂出 <b>139</b> 上推，没想到父根原来也满 2 键，立刻被撑成 [49, 75, 139] 再次溢出！',
      '<b>步 3（根分裂建新根）</b>：根再切半为 [49] 与 [139]，中位键 <b>75</b> 单独升顶成为<strong>全新单键根</strong>！',
      '<b>步 4（同步下沉）</b>：树高从 2 变成 3——全树 <b>4 片叶子同时下沉 1 层</b>！这就是 B 树永远向上长高、天然同层的原因。'
    ];
    let svg = `<defs>${arrowDef('arrS6', 'var(--copper)')}</defs>`;
    if (st === 0) {
      svg += `<line x1="230" y1="68" x2="112" y2="164" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="274" y1="68" x2="238" y2="164" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="318" y1="68" x2="394" y2="164" stroke="var(--copper)" stroke-width="2.6"/>`;
      svg += drawKeyBoxSvg(274, 52, [49, 75], { cellW: 44, tag: '根已满 2 键！' });
      svg += drawKeyBoxSvg(112, 182, [36], { cellW: 42, tag: '层 2', tagPos: 'bottom', tagColor: 'var(--sub)' });
      svg += drawKeyBoxSvg(238, 182, [53], { cellW: 42, tag: '层 2', tagPos: 'bottom', tagColor: 'var(--sub)' });
      svg += drawKeyBoxSvg(394, 182, [101, 139, 145], { cellW: 46, overflow: true, hotKeys: [101], tag: '溢出 3 键！', tagPos: 'bottom' });
    } else if (st === 1) {
      svg += `<line x1="210" y1="74" x2="94" y2="178" stroke="var(--ink)" stroke-width="2"/>`;
      svg += `<line x1="254" y1="74" x2="210" y2="178" stroke="var(--ink)" stroke-width="2"/>`;
      svg += `<line x1="298" y1="74" x2="334" y2="178" stroke="var(--orange)" stroke-width="2.4"/>`;
      svg += `<line x1="342" y1="74" x2="454" y2="178" stroke="var(--orange)" stroke-width="2.4"/>`;
      svg += drawKeyBoxSvg(276, 56, [49, 75, 139], { cellW: 48, overflow: true, hotKeys: [139], tag: '139 上推 → 根也溢出！' });
      svg += drawKeyBoxSvg(94, 196, [36], { cellW: 42 });
      svg += drawKeyBoxSvg(210, 196, [53], { cellW: 42 });
      svg += drawKeyBoxSvg(334, 196, [101], { cellW: 44, ok: true });
      svg += drawKeyBoxSvg(454, 196, [145], { cellW: 44, ok: true });
    } else if (st === 2) {
      svg += `<path d="M276 92 L276 58" fill="none" stroke="var(--copper)" stroke-width="2.8" marker-end="url(#arrS6)"/>`;
      svg += drawKeyBoxSvg(276, 38, [75], { cellW: 46, focus: true, hotKeys: [75], tag: '新根（向上长高 +1 层）', tagColor: 'var(--copper)' });
      svg += `<line x1="256" y1="54" x2="172" y2="108" stroke="var(--orange)" stroke-width="2.2" stroke-dasharray="5 3"/>`;
      svg += `<line x1="296" y1="54" x2="380" y2="108" stroke="var(--orange)" stroke-width="2.2" stroke-dasharray="5 3"/>`;
      svg += drawKeyBoxSvg(172, 124, [49], { cellW: 44, ok: true });
      svg += drawKeyBoxSvg(380, 124, [139], { cellW: 48, ok: true });
      svg += `<line x1="154" y1="142" x2="94" y2="198" stroke="var(--ink)" stroke-width="2"/>`;
      svg += `<line x1="190" y1="142" x2="214" y2="198" stroke="var(--ink)" stroke-width="2"/>`;
      svg += `<line x1="360" y1="142" x2="336" y2="198" stroke="var(--ink)" stroke-width="2"/>`;
      svg += `<line x1="400" y1="142" x2="456" y2="198" stroke="var(--ink)" stroke-width="2"/>`;
      svg += drawKeyBoxSvg(94, 214, [36], { cellW: 42 });
      svg += drawKeyBoxSvg(214, 214, [53], { cellW: 42 });
      svg += drawKeyBoxSvg(336, 214, [101], { cellW: 44 });
      svg += drawKeyBoxSvg(456, 214, [145], { cellW: 44 });
    } else {
      svg += `<rect x="44" y="186" width="464" height="58" rx="6" fill="rgba(61,122,79,0.08)" stroke="#3d7a4f" stroke-dasharray="5 4"/>`;
      svg += `<line x1="256" y1="56" x2="156" y2="112" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="296" y1="56" x2="396" y2="112" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="136" y1="146" x2="94" y2="198" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="176" y1="146" x2="214" y2="198" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="374" y1="146" x2="336" y2="198" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="418" y1="146" x2="456" y2="198" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += drawKeyBoxSvg(276, 40, [75], { cellW: 46, ok: true, hotKeys: [75], tag: '根（允许低至 1 键 ✓）', tagColor: '#2c623d' });
      svg += drawKeyBoxSvg(156, 128, [49], { cellW: 44, ok: true });
      svg += drawKeyBoxSvg(396, 128, [139], { cellW: 48, ok: true });
      svg += drawKeyBoxSvg(94, 214, [36], { cellW: 42, ok: true });
      svg += drawKeyBoxSvg(214, 214, [53], { cellW: 42, ok: true });
      svg += drawKeyBoxSvg(336, 214, [101], { cellW: 44, ok: true });
      svg += drawKeyBoxSvg(456, 214, [145], { cellW: 44, ok: true });
      svg += `<text x="276" y="260" text-anchor="middle" font-size="12.5" font-weight="600" fill="#2c623d">4 片叶子同步从第 2 层沉到第 3 层 · 严格齐平 ✓</text>`;
    }

    $('#storyEyebrow').textContent = '对应原课件序列 53, 75, 139, 49, 145, 36, 101 的最后一次关键插入';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s6Svg" viewBox="0 0 560 272" role="img" aria-label="连锁分裂与根分裂">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">连锁分裂：树高增长的唯一途径</h2>` +
      `<p class="promptText">叶满上推把根撑爆时，<b>只有根分裂</b>才会增加新层——因此整棵树所有叶子同步往下沉 1 层。</p>` +
      microDotsHtml(st, 4) +
      `<div class="leanCtrl"><button type="button" class="back" id="s6Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s6Go">${st < 3 ? '下一步慢放' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 3 ? 'isOk' : ''}">${notes[st]}</div>` +
      `<div class="invStrip"><span>树高：<b>${st >= 2 ? '3 层 (+1)' : '2 层'}</b></span><span>叶深度：<b class="ok">${st >= 2 ? '全部深度 2 ✓' : '全部深度 1'}</b></span></div>` +
      `</div></div>`;
    $('#s6Back').onclick = () => { state.s6Step = Math.max(0, state.s6Step - 1); renderS6(); };
    $('#s6Go').onclick = () => { state.s6Step = (state.s6Step + 1) % 4; renderS6(); };
  }

  /* ------------------------------------------------------------------------
     屏 7：内部键删除 → 用前驱/后继叶键替换（2 步慢放）
     ------------------------------------------------------------------------ */
  function makeSlideDelTree() {
    const d = makeNode([10], []), e = makeNode([40], []), f = makeNode([55, 58], []), g = makeNode([65], []), h = makeNode([75, 80], []);
    const b = makeNode([30], [d, e]), c = makeNode([60, 70], [f, g, h]);
    return { a: makeNode([50], [b, c]), b, c, d, e, f, g, h };
  }

  function renderS7() {
    const isSucc = state.s7Mode === 'succ';
    const st = state.s7Step;
    const t = makeSlideDelTree();
    const repVal = isSucc ? 55 : 40;
    const repLeaf = isSucc ? t.f : t.e;
    if (st === 1) {
      t.a.keys = [repVal];
      if (isSucc) t.f.keys = [58];
      else t.e.keys = ['∅'];
    }
    const focusNodes = st === 0 ? [t.a.id, repLeaf.id] : [t.a.id, repLeaf.id];
    const ann = st === 0
      ? { [t.a.id]: '待删内部键 50', [repLeaf.id]: isSucc ? '右子树最小叶键 55' : '左子树最大叶键 40' }
      : { [t.a.id]: `50 → ${repVal}`, [repLeaf.id]: isSucc ? '叶剩 [58] ✓' : '转为删叶（欠载待救济！）' };

    const msg = st === 0
      ? `不能直接挖空内部根键 <b>50</b>（否则丢了左右子树分隔点）。先定位${isSucc ? '右子树最左叶的<b>后继 55</b>' : '左子树最右叶的<b>前驱 40</b>'}。`
      : isSucc
        ? `用 <b>55</b> 原地顶替根键 50，再把叶 [55, 58] 里的 55 删掉——剩 [58] 合法，<strong>一次收工</strong>！`
        : `用 <b>40</b> 原地顶替根键 50，再删叶 [40] → 变成删叶欠载 <b>∅</b>。任意删除都被统一降维成「删叶结点」！`;

    $('#storyEyebrow').textContent = '对应原课件删除 p17：内部删 → 原地替换 → 统一归约到叶结点';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s7Svg" viewBox="0 0 580 262" role="img" aria-label="内部键删除降维"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">内部键删除：用前驱或后继顶替</h2>` +
      `<p class="promptText">挖空内部键会破坏指针结构。改用紧邻的叶键替换，把所有删除统一降维成删叶。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="pillBtn" data-s7="succ" aria-pressed="${isSucc}">用后继 55 替换</button>` +
      `<button type="button" class="pillBtn isOrange" data-s7="pred" aria-pressed="${!isSucc}">用前驱 40 替换</button>` +
      `</div>` +
      microDotsHtml(st, 2) +
      `<div class="leanCtrl"><button type="button" class="back" id="s7Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s7Go">${st === 0 ? '执行替换并删叶' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 1 && isSucc ? 'isOk' : ''}">${msg}</div>` +
      `<div class="invStrip"><span>中序：<b>${st === 0 ? '… 40, [50], 55, 58 …' : isSucc ? '… 40, 55, 58 … ✓' : '… 30, 40, 55, 58 … ✓'}</b></span></div>` +
      `</div></div>`;

    drawBTree($('#s7Svg'), t.a, {
      focusNodeIds: focusNodes,
      focusKeys: st === 0 ? [50, repVal] : isSucc ? [55] : [40, '∅'],
      annotations: ann,
      levelH: 82
    });
    mount.querySelectorAll('[data-s7]').forEach(b => {
      b.onclick = () => { state.s7Mode = b.dataset.s7; state.s7Step = 0; renderS7(); };
    });
    $('#s7Back').onclick = () => { state.s7Step = Math.max(0, state.s7Step - 1); renderS7(); };
    $('#s7Go').onclick = () => { state.s7Step = (state.s7Step + 1) % 2; renderS7(); };
  }

  /* ------------------------------------------------------------------------
     屏 8：叶欠载救济 ①：向富裕兄弟借键（3 步旋转式慢放）
     ------------------------------------------------------------------------ */
  function renderS8() {
    const st = state.s8Step;
    const notes = [
      '<b>步 1（叶欠载）</b>：3 阶 B 树删去叶 <b>65</b> 后变空块 ∅。看右兄 [75, 80] 有 2 键 &gt; 下界 1，富裕可借！',
      '<b>步 2（旋转式借键）</b>：不能让 75 直接跳给左块（会乱序）！必须<strong>父分隔键 70 下沉填缺 + 右兄首键 75 上提顶替父位</strong>。',
      '<b>步 3（守恒完成）</b>：左得 [70]、父变 [60, 75]、右剩 [80]。中序仍为 60 &lt; 70 &lt; 75 &lt; 80，树高不变，0 回溯！'
    ];
    let svg = `<defs>${arrowDef('arrS8a', 'var(--copper)')}${arrowDef('arrS8b', '#2c623d')}</defs>`;
    if (st === 0) {
      svg += `<line x1="230" y1="74" x2="110" y2="178" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="278" y1="74" x2="262" y2="178" stroke="var(--copper)" stroke-width="2.6"/>`;
      svg += `<line x1="326" y1="74" x2="424" y2="178" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += drawKeyBoxSvg(278, 56, [60, 70], { cellW: 48, tag: '父分隔键 70', tagColor: 'var(--sub)' });
      svg += drawKeyBoxSvg(110, 196, [55, 58], { cellW: 42, tag: '左兄', tagPos: 'bottom', tagColor: 'var(--sub)' });
      svg += drawKeyBoxSvg(262, 196, ['∅'], { cellW: 48, overflow: true, hotKeys: ['∅'], tag: '删 65 后欠载！', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(424, 196, [75, 80], { cellW: 44, ok: true, hotKeys: [75], tag: '富裕：2 键 > 1', tagPos: 'bottom' });
    } else if (st === 1) {
      svg += `<line x1="230" y1="74" x2="110" y2="178" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="278" y1="74" x2="262" y2="178" stroke="#c8c8c3" stroke-width="2" stroke-dasharray="4 4"/>`;
      svg += `<line x1="326" y1="74" x2="424" y2="178" stroke="#c8c8c3" stroke-width="2" stroke-dasharray="4 4"/>`;
      svg += `<path d="M294 74 Q266 118 262 170" fill="none" stroke="var(--copper)" stroke-width="3" marker-end="url(#arrS8a)"/>`;
      svg += `<text x="252" y="148" text-anchor="end" font-size="12.5" font-weight="700" fill="var(--copper)" stroke="#fff" stroke-width="5" paint-order="stroke" stroke-linejoin="round">70 下沉填缺</text>`;
      svg += `<path d="M402 174 Q376 112 314 68" fill="none" stroke="#2c623d" stroke-width="3" marker-end="url(#arrS8b)"/>`;
      svg += `<text x="388" y="114" font-size="12.5" font-weight="700" fill="#2c623d" stroke="#fff" stroke-width="5" paint-order="stroke" stroke-linejoin="round">75 上提顶父</text>`;
      svg += drawKeyBoxSvg(278, 56, [60, 70], { cellW: 48, hotKeys: [70], focus: true });
      svg += drawKeyBoxSvg(110, 196, [55, 58], { cellW: 42 });
      svg += drawKeyBoxSvg(262, 196, ['∅'], { cellW: 48, overflow: true });
      svg += drawKeyBoxSvg(424, 196, [75, 80], { cellW: 44, hotKeys: [75], ok: true });
    } else {
      svg += `<line x1="230" y1="74" x2="110" y2="178" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="278" y1="74" x2="262" y2="178" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += `<line x1="326" y1="74" x2="424" y2="178" stroke="var(--ink)" stroke-width="2.2"/>`;
      svg += drawKeyBoxSvg(278, 56, [60, 75], { cellW: 48, ok: true, hotKeys: [75], tag: '75 顶替父位 ✓', tagColor: '#2c623d' });
      svg += drawKeyBoxSvg(110, 196, [55, 58], { cellW: 42, ok: true });
      svg += drawKeyBoxSvg(262, 196, [70], { cellW: 48, ok: true, hotKeys: [70], tag: '70 补位 ✓', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(424, 196, [80], { cellW: 44, ok: true, tag: '剩 1 键 ✓', tagPos: 'bottom' });
    }

    $('#storyEyebrow').textContent = '父键下沉 + 兄弟边缘键上提：像转轮一样既填缺又严守中序';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s8Svg" viewBox="0 0 550 250" role="img" aria-label="向富裕兄弟旋转式借键">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">欠载救济 ①：向富裕兄弟借键</h2>` +
      `<p class="promptText">删键后若相邻兄弟有多余键（&gt; ⌈m/2⌉−1），通过父块中转借 1 键，不改变树高。</p>` +
      microDotsHtml(st, 3) +
      `<div class="leanCtrl"><button type="button" class="back" id="s8Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s8Go">${st < 2 ? '下一步慢放' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">${notes[st]}</div>` +
      `<div class="invStrip"><span>中序：<b>${st === 0 ? '55, 58, 60, ∅, 70, 75, 80' : '55, 58, 60, 70, 75, 80 ✓'}</b></span></div>` +
      `</div></div>`;
    $('#s8Back').onclick = () => { state.s8Step = Math.max(0, state.s8Step - 1); renderS8(); };
    $('#s8Go').onclick = () => { state.s8Step = (state.s8Step + 1) % 3; renderS8(); };
  }

  /* ------------------------------------------------------------------------
     屏 9：叶欠载救济 ②：兄弟也单薄 → 拖下父分隔键合并（含根变空缩高）
     ------------------------------------------------------------------------ */
  function renderS9() {
    const isShrink = state.s9Tab === 'shrink';
    const st = Math.min(state.s9Step, 2);

    let svg = `<defs>${arrowDef('arrS9', 'var(--copper)')}</defs>`;
    let msg = '', inv = '', cascadeDraw = null;

    if (isShrink) {
      if (st === 0) {
        svg += `<line x1="252" y1="68" x2="178" y2="170" stroke="var(--ink)" stroke-width="2.2"/>`;
        svg += `<line x1="304" y1="68" x2="378" y2="170" stroke="var(--copper)" stroke-width="2.6"/>`;
        svg += drawKeyBoxSvg(278, 52, [30], { cellW: 48, tag: '根（仅 1 键）' });
        svg += drawKeyBoxSvg(178, 188, [10], { cellW: 48, tag: '左兄仅 1 键（无法借）', tagPos: 'bottom', tagColor: 'var(--sub)' });
        svg += drawKeyBoxSvg(378, 188, ['∅'], { cellW: 48, overflow: true, hotKeys: ['∅'], tag: '删 40 后欠载', tagPos: 'bottom' });
        msg = '<b>步 1（借无可借）</b>：删 <b>40</b> 后欠载，左兄 [10] 也卡在下界 1 键。只能合并！';
        inv = '树高：<b>2 层</b> · 兄弟键数：<b>1, 0 ✗</b>';
      } else if (st === 1) {
        svg += `<path d="M278 72 L278 148" fill="none" stroke="var(--copper)" stroke-width="3" marker-end="url(#arrS9)"/>`;
        svg += `<text x="292" y="114" font-size="12.5" font-weight="700" fill="var(--copper)">拖下父键 30</text>`;
        svg += drawKeyBoxSvg(278, 52, ['∅'], { cellW: 48, overflow: true, tag: '根变空！', tagColor: 'var(--copper)' });
        svg += drawKeyBoxSvg(278, 178, [10, 30], { cellW: 52, ok: true, hotKeys: [30], tag: '三合一成 [10, 30]（≤ 2 键）', tagPos: 'bottom' });
        msg = '<b>步 2（三合一）</b>：左叶 [10] + 父键 <b>30</b> + 空右叶，合成合法块 [10, 30]；但根被拖空只剩 1 条指针。';
        inv = '原根键数：<b>0（待摘除）</b>';
      } else {
        svg += drawKeyBoxSvg(278, 118, [10, 30], { cellW: 58, ok: true, hotKeys: [10, 30], tag: '摘除空根 → 新根升顶，全树缩高 2 → 1！', tagColor: '#2c623d' });
        svg += `<text x="278" y="168" text-anchor="middle" font-size="13" fill="var(--sub)">所有叶子同步上浮 1 层，依然严格齐平 ✓</text>`;
        msg = '<b>步 3（树高变矮唯一途径）</b>：摘除空根，唯一子块 [10, 30] 接任新根——树高 <strong>2 → 1</strong>！';
        inv = '树高：<b>1 层 (−1)</b> · 叶同层：<b class="ok">✓</b>';
      }
    } else {
      // 连锁合并上传（原课件删 40）
      const t = makeSlideDelTree();
      let drawRoot = t.a, fNodes = [t.e.id, t.d.id, t.b.id], fKeys = [40, 30], ann = { [t.d.id]: '左兄仅 1 键', [t.e.id]: '删 40 后欠载', [t.b.id]: '拖下 30' };
      if (st === 1) {
        const d1 = makeNode([10, 30], []), b1 = makeNode(['∅'], [d1]);
        const c1 = makeNode([60, 70], [makeNode([55, 58], []), makeNode([65], []), makeNode([75, 80], [])]);
        drawRoot = makeNode([50], [b1, c1]);
        fNodes = [d1.id, b1.id, c1.id]; fKeys = [30, 50, 60];
        ann = { [d1.id]: '合并 [10,30]', [b1.id]: '父也欠载上传!', [c1.id]: '右兄富裕可借' };
      } else if (st === 2) {
        const d2 = makeNode([10, 30], []), f2 = makeNode([55, 58], []);
        const b2 = makeNode([50], [d2, f2]);
        const c2 = makeNode([70], [makeNode([65], []), makeNode([75, 80], [])]);
        drawRoot = makeNode([60], [b2, c2]);
        fNodes = [drawRoot.id, b2.id, f2.id]; fKeys = [50, 60];
        ann = { [drawRoot.id]: '60 上提', [b2.id]: '50 下沉', [f2.id]: '子树随借迁移 ✓' };
      }
      svg = '';
      msg = st === 0
        ? '<b>步 1</b>：删 40 后叶欠载、左兄 [10] 仅 1 键，只能拖下父键 <b>30</b> 合并。'
        : st === 1
          ? '<b>步 2（欠载上传）</b>：合并后父块 b 被拖空，问题<strong>上传到上一层</strong>！刚好右兄 [60, 70] 富裕。'
          : '<b>步 3（非叶借键收尾）</b>：根 50 下沉、60 上提，连同夹在中间的子树 <b>[55, 58]</b> 一起迁入 b 右手！';
      inv = st === 2 ? '全树 5 / 5 合法 · 中序不变 <b class="ok">✓</b>' : '正在向上修复欠载…';
      cascadeDraw = { drawRoot, fNodes, fKeys, ann };
    }

    $('#storyEyebrow').textContent = '合并会让父结点少 1 键：要么父借键/合并吸收，要么空根摘除整树缩高';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="${isShrink ? 's9Svg' : 's9TreeSvg'}" viewBox="0 0 ${isShrink ? '556 244' : '600 264'}" role="img" aria-label="B 树合并与根缩减">${isShrink ? svg : ''}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">欠载救济 ②：拖下父分隔键合并</h2>` +
      `<p class="promptText">兄弟也卡在下界时，把<b>左块 + 父分隔键 + 右块</b>三合一。若根变空则直接摘除。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="pillBtn" data-s9="shrink" aria-pressed="${isShrink}">根变空缩高 (2→1)</button>` +
      `<button type="button" class="pillBtn isOrange" data-s9="cascade" aria-pressed="${!isShrink}">连锁上传 (课件删 40)</button>` +
      `</div>` +
      microDotsHtml(st, 3) +
      `<div class="leanCtrl"><button type="button" class="back" id="s9Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button type="button" class="sketchBtn" id="s9Go">${st < 2 ? '下一步慢放' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">${msg}</div>` +
      `<div class="invStrip">${inv}</div>` +
      `</div></div>`;

    if (cascadeDraw) {
      drawBTree($('#s9TreeSvg'), cascadeDraw.drawRoot, {
        focusNodeIds: cascadeDraw.fNodes,
        focusKeys: cascadeDraw.fKeys,
        annotations: cascadeDraw.ann,
        levelH: 80
      });
    }

    mount.querySelectorAll('[data-s9]').forEach(b => {
      b.onclick = () => { state.s9Tab = b.dataset.s9; state.s9Step = 0; renderS9(); };
    });
    $('#s9Back').onclick = () => { state.s9Step = Math.max(0, state.s9Step - 1); renderS9(); };
    $('#s9Go').onclick = () => { state.s9Step = (state.s9Step + 1) % 3; renderS9(); };
  }

  /* ------------------------------------------------------------------------
     屏 10：为什么需要「自顶向下无回溯」？3-Key 本来合法为何提前拆？为何偏要 4 阶？
     ------------------------------------------------------------------------ */
  function renderS10Intro() {
    const view = state.s10View; // 'why' | 'presplit' | 'order4'
    let svg = `<defs>${arrowDef('arrS10K', 'var(--ink)')}${arrowDef('arrS10O', 'var(--copper)')}${arrowDef('arrS10G', '#3d7a4f')}</defs>`;

    if (view === 'why') {
      // ① 标准两趟回溯 vs 无回溯单趟排雷
      svg += `<rect x="18" y="14" width="544" height="114" rx="8" fill="#fbfbf9" stroke="var(--line)" stroke-width="1.5"/>`;
      svg += `<text x="34" y="38" font-size="13.5" font-weight="700" fill="var(--ink)">标准 B 树（两趟 · 需回溯）</text>`;
      svg += `<text x="546" y="38" text-anchor="end" font-size="12" fill="var(--copper)">需存父指针 / 递归栈 / 锁整条祖先链</text>`;
      svg += drawKeyBoxSvg(98, 84, [30], { cellW: 44, h: 32, tag: '根', tagPos: 'bottom', tagColor: 'var(--sub)' });
      svg += drawKeyBoxSvg(276, 84, [8, 15, 20], { cellW: 36, h: 32, focus: true, tag: '半路已满未处理', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(468, 84, [25, 26, 27, 28], { cellW: 30, h: 32, overflow: true, tag: '叶溢出 → 沿路爬回!', tagPos: 'bottom' });
      svg += `<path d="M126 76 L214 76" fill="none" stroke="var(--ink)" stroke-width="2.2" marker-end="url(#arrS10K)"/>`;
      svg += `<path d="M336 76 L400 76" fill="none" stroke="var(--ink)" stroke-width="2.2" marker-end="url(#arrS10K)"/>`;
      svg += `<text x="276" y="61" text-anchor="middle" font-size="11.5" fill="var(--sub)">① 先一路往下找叶</text>`;
      svg += `<path d="M402 95 Q368 112 336 95" fill="none" stroke="var(--copper)" stroke-width="2.5" stroke-dasharray="5 3" marker-end="url(#arrS10O)"/>`;
      svg += `<path d="M214 95 Q170 112 126 95" fill="none" stroke="var(--copper)" stroke-width="2.5" stroke-dasharray="5 3" marker-end="url(#arrS10O)"/>`;
      svg += `<text x="170" y="117" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--copper)">② 连锁回溯爬回修父</text>`;

      svg += `<rect x="18" y="142" width="544" height="122" rx="8" fill="rgba(61,122,79,0.05)" stroke="#3d7a4f" stroke-width="1.8"/>`;
      svg += `<text x="34" y="166" font-size="13.5" font-weight="700" fill="#2c623d">4 阶无回溯（单趟到底 · 绝不回头）</text>`;
      svg += `<text x="546" y="166" text-anchor="end" font-size="12" font-weight="600" fill="#2c623d">0 回溯 · 0 父指针 · 随走随释放上层锁</text>`;
      svg += drawKeyBoxSvg(94, 214, [6, 15], { cellW: 36, h: 32, ok: true, tag: '父 ≤ 2 键 ✓', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(276, 214, [8, 15, 20], { cellW: 34, h: 32, focus: true, tag: '路上撞满立刻预拆!', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(474, 214, [25, 26, 27], { cellW: 32, h: 32, ok: true, hotKeys: [27], tag: '到叶直接写入收工 ✓', tagPos: 'bottom' });
      svg += `<path d="M136 214 L216 214" fill="none" stroke="#3d7a4f" stroke-width="2.6" marker-end="url(#arrS10G)"/>`;
      svg += `<path d="M334 214 L416 214" fill="none" stroke="#3d7a4f" stroke-width="2.6" marker-end="url(#arrS10G)"/>`;
      svg += `<text x="276" y="189" text-anchor="middle" font-size="12" font-weight="700" fill="#2c623d">下降一路顺手排雷：插前预拆 3-Key · 删前预补 1-Key</text>`;
    } else if (view === 'presplit') {
      // ② 解答核心困惑：3-Key 本来合法，为什么一遇到就直接拆？
      svg += `<rect x="18" y="16" width="258" height="246" rx="8" fill="rgba(217,119,87,0.06)" stroke="var(--copper)" stroke-width="1.8"/>`;
      svg += `<text x="147" y="42" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--copper)">偷懒不提前拆会怎样？✗</text>`;
      svg += drawKeyBoxSvg(147, 86, [8, 15, 20], { cellW: 40, h: 34, focus: true, tag: '半路满 3 键 (此刻虽合法)', tagPos: 'bottom' });
      svg += `<path d="M147 126 V164" fill="none" stroke="var(--ink)" stroke-width="2.2" marker-end="url(#arrS10K)"/>`;
      svg += `<text x="157" y="150" text-anchor="start" font-size="11.5" fill="var(--sub)">不知叶满否?</text>`;
      svg += drawKeyBoxSvg(147, 188, ['?', '?', '?'], { cellW: 36, h: 32, overflow: true, tag: '万一叶也满 → 溢出上推!', tagPos: 'bottom' });
      svg += `<path d="M84 184 Q52 138 82 92" fill="none" stroke="var(--copper)" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#arrS10O)"/>`;
      svg += `<text x="147" y="248" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)">撞爆 [8,15,20] 成 4 键 → 被迫回溯!</text>`;

      svg += `<rect x="304" y="16" width="258" height="246" rx="8" fill="rgba(61,122,79,0.06)" stroke="#3d7a4f" stroke-width="2"/>`;
      svg += `<text x="433" y="40" text-anchor="middle" font-size="13.5" font-weight="700" fill="#2c623d">见满 3-Key 先拆为敬 ✓</text>`;
      svg += drawKeyBoxSvg(433, 90, [6, 15], { cellW: 42, h: 32, ok: true, hotKeys: [15], tag: '父原 ≤ 2 键，一口接住 15', tagPos: 'top' });
      svg += `<line x1="412" y1="106" x2="372" y2="146" stroke="#3d7a4f" stroke-width="2.2"/>`;
      svg += `<line x1="454" y1="106" x2="494" y2="146" stroke="#3d7a4f" stroke-width="2.2"/>`;
      svg += drawKeyBoxSvg(372, 164, [8], { cellW: 42, h: 32, ok: true });
      svg += drawKeyBoxSvg(494, 164, [20], { cellW: 42, h: 32, ok: true, tag: '仅 1 键留足空位', tagPos: 'bottom' });
      svg += `<text x="433" y="222" text-anchor="middle" font-size="12" font-weight="700" fill="#2c623d">① 拆完仍 100% 合法（仅 O(1)）</text>`;
      svg += `<text x="433" y="244" text-anchor="middle" font-size="12" font-weight="700" fill="#2c623d">② 无论叶满不满，都绝不再回头！</text>`;
    } else {
      // ③ 为什么 3 阶不行，偏要 4 阶？
      svg += `<rect x="18" y="18" width="258" height="242" rx="8" fill="rgba(217,119,87,0.06)" stroke="var(--copper)" stroke-width="1.8"/>`;
      svg += `<text x="147" y="44" text-anchor="middle" font-size="14" font-weight="700" fill="var(--copper)">3 阶 B 树（合法 1~2 键）✗</text>`;
      svg += drawKeyBoxSvg(147, 94, [20, 40], { cellW: 48, h: 36, overflow: true, tag: '满块只有 2 个键', tagPos: 'bottom' });
      svg += `<path d="M147 136 V164" fill="none" stroke="var(--copper)" stroke-width="2.4" marker-end="url(#arrS10O)"/>`;
      svg += `<text x="147" y="188" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--copper)">上推 1 键后只剩 1 键！</text>`;
      svg += drawKeyBoxSvg(96, 224, [20], { cellW: 42, h: 32, ok: true });
      svg += `<rect x="166" y="208" width="54" height="32" rx="4" fill="#fff" stroke="var(--copper)" stroke-width="2" stroke-dasharray="5 3"/>`;
      svg += `<text x="193" y="229" text-anchor="middle" font-size="13" font-weight="700" fill="var(--copper)">0 键 ✗</text>`;
      svg += `<text x="147" y="253" text-anchor="middle" font-size="11.5" fill="var(--copper)">分不出两个 ≥1 键的子块，无法预分裂</text>`;

      svg += `<rect x="304" y="18" width="258" height="242" rx="8" fill="rgba(61,122,79,0.06)" stroke="#3d7a4f" stroke-width="2"/>`;
      svg += `<text x="433" y="44" text-anchor="middle" font-size="14" font-weight="700" fill="#2c623d">4 阶 B 树（合法 1~3 键）✓</text>`;
      svg += drawKeyBoxSvg(433, 94, [10, 20, 30], { cellW: 44, h: 36, focus: true, hotKeys: [20], tag: '满块刚好 3 键：可对称切开', tagPos: 'bottom' });
      svg += `<path d="M433 136 V164" fill="none" stroke="#3d7a4f" stroke-width="2.6" marker-end="url(#arrS10G)"/>`;
      svg += `<text x="433" y="184" text-anchor="middle" font-size="13" font-weight="700" fill="#2c623d">中键 20 上推给父（父 ≤ 2 键必接得住）</text>`;
      svg += drawKeyBoxSvg(374, 222, [10], { cellW: 46, h: 32, ok: true, tag: '左 1 键 ✓', tagPos: 'bottom' });
      svg += drawKeyBoxSvg(492, 222, [30], { cellW: 46, h: 32, ok: true, tag: '右 1 键 ✓', tagPos: 'bottom' });
    }

    const revealHtml = view === 'why'
      ? '<b>核心思想</b>：它依然是<strong>100% 标准的 4 阶 B 树</strong>（合法 1~3 键）。只是把“到叶溢出/下溢再爬回修”改成“<strong>下降顺手排雷</strong>”——插前见 3-Key 先预拆，删前见 1-Key 先预补。'
      : view === 'presplit'
        ? '<b>为什么 3-Key 本来合法还要拆？</b>因为 3 键是合法上限，树里自然会攒满 3-Key。你站在半路时还不知道底下叶子满没满——<strong>宁可花 O(1) 提前拆成两块合法 1-Key，也绝不赌底下不溢出</strong>，这样就 100% 杜绝回头！'
        : '<b>为什么 3 阶做不到？</b>只有满块至少 <strong>3 键（4 阶起）</strong>，才能在插新键之前就合法拆出「左 1 键 + 上推 1 键 + 右 1 键」，而且 4 阶 B 树正好与下一讲<strong>红黑树</strong>等价！';

    $('#storyEyebrow').textContent = '先打通三个底层疑问，下两屏再分别慢动作演练无回溯插入与无回溯删除';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s10IntroSvg" viewBox="0 0 580 278" role="img" aria-label="为什么需要4阶无回溯">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">为什么需要“自顶向下无回溯”？</h2>` +
      `<p class="promptText">它仍是标准 4 阶 B 树（合法 1~3 键）。点下面 3 个问题，逐一弄懂“为何不回溯、为何见 3-Key 就拆、为何偏要 4 阶”：</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="pillBtn isOrange" data-v10="why" aria-pressed="${view === 'why'}">① 为何不回溯？</button>` +
      `<button type="button" class="pillBtn isOrange" data-v10="presplit" aria-pressed="${view === 'presplit'}">② 3-Key 合法为何提前拆？</button>` +
      `<button type="button" class="pillBtn" data-v10="order4" aria-pressed="${view === 'order4'}">③ 为何偏要 4 阶？</button>` +
      `</div>` +
      `<div class="formulaReveal ${view === 'why' ? '' : 'isOk'}">${revealHtml}</div>` +
      `<div class="invStrip"><span>结构身份：<b>标准 4 阶 B 树（1~3 键）</b></span><span>策略：<b>宁可 O(1) 预拆/预补，绝不回溯</b></span></div>` +
      `</div></div>`;

    mount.querySelectorAll('[data-v10]').forEach(b => {
      b.onclick = () => { state.s10View = b.dataset.v10; renderS10Intro(); };
    });
  }

  /* ------------------------------------------------------------------------
     屏 11：4 阶无回溯插入全慢动作（5 步：出发 → 预拆根 → 遇满子块查父空位 → 预拆塞入父 → 直写叶）
     ------------------------------------------------------------------------ */
  function buildS10InsFrames() {
    const m1 = makeNode([2, 4], [makeNode([1], []), makeNode([3], []), makeNode([5], [])]);
    const m2 = makeNode([8, 15, 20], [makeNode([7], []), makeNode([9], []), makeNode([16], []), makeNode([25, 26], [])]);
    const m3 = makeNode([32], [makeNode([31], []), makeNode([33], [])]);
    const m4 = makeNode([45], [makeNode([40], []), makeNode([55], [])]);
    const r0 = makeNode([6, 30, 35], [m1, m2, m3, m4]);

    const t1 = cloneTree(r0, false);
    const p6 = makeNode([6], t1.children.slice(0, 2));
    const p35 = makeNode([35], t1.children.slice(2, 4));
    const r1 = makeNode([30], [p6, p35]);

    const t1b = cloneTree(r1, false);
    const bP6 = t1b.children[0], bM2 = bP6.children[1];

    const t2 = cloneTree(r1, false);
    const tp6 = t2.children[0], tm2 = tp6.children[1];
    const n8 = makeNode([8], tm2.children.slice(0, 2)), n20 = makeNode([20], tm2.children.slice(2, 4));
    tp6.keys = [6, 15]; tp6.children.splice(1, 1, n8, n20);

    const t3 = cloneTree(t2, false);
    const leaf = t3.children[0].children[2].children[1];
    leaf.keys = [25, 26, 27];

    return [
      {
        root: r0, fNodes: [r0.id, m2.id], fKeys: [6, 30, 35, 8, 15, 20],
        ann: { [r0.id]: '满 3-Key (第1颗雷)', [m2.id]: '满 3-Key (第2颗雷)' },
        inv: '当前不变式：出发前发现下降路径上有 <b>2 个满 3-Key 块</b> · 已预分裂 <b>0</b> 次 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>起点（准备向标准 4 阶 B 树无回溯插入 27）</b>：3 键在 4 阶 B 树里原本合法，所以树里自然攒下了满块 [6,30,35] 和 [8,15,20]。但从根出发时<strong>还不知道底下叶子满不满</strong>，为防回头，见满 3-Key 立刻先拆！'
      },
      {
        root: r1, fNodes: [r1.id, p6.id, p35.id], fKeys: [30],
        ann: { [r1.id]: '30 提为新根', [p6.id]: '拆后仅 1 键 ≤ 2 ✓' },
        inv: '关键保证：拆完根后，新父块 [6] 仅 <b>1 键 ≤ 2</b>（留出空位！） · 已预分裂 <b>1</b> 次 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>步 1（预分裂满根）</b>：把根 [6, 30, 35] 对称拆成 [6] 和 [35]，中键 <b>30</b> 提成新根（树高 +1）。接下来找 27：27 &lt; 30 走左到 [6]（仅 1 键未满，安全通过）。'
      },
      {
        root: t1b, fNodes: [bP6.id, bM2.id], fKeys: [6, 8, 15, 20],
        ann: { [bP6.id]: '父 [6] 仅 1 键 ≤ 2 ✓', [bM2.id]: '撞见满 3-Key → 放心拆!' },
        inv: '为什么绝不会回溯？因上一步已保证父 [6] 仅 <b>1 键 ≤ 2</b>，必能直接接住上推键！ · 回溯 <b class="ok">0</b> 次',
        txt: '<b>步 2（下降又撞满块 [8, 15, 20]）</b>：从 [6] 往右准备进 [8, 15, 20]，发现它又满 3 键！<strong>为什么敢当场拆而不怕连锁回溯？</strong>因为父 [6] 上一步已经被保证 ≤ 2 键，一定塞得下！'
      },
      {
        root: t2, fNodes: [tp6.id, n8.id, n20.id], fKeys: [15],
        ann: { [tp6.id]: '15 直接并入成 [6, 15] ✓', [n20.id]: '拆成 [8] 与 [20]' },
        inv: '不变式延续：父 [6, 15] 仅 <b>2 键 ≤ 3</b>，零回溯！ · 已预分裂 <b>2</b> 次 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>步 3（预分裂并安全并入父）</b>：把 [8, 15, 20] 拆成 [8] 和 [20]，中键 <b>15</b> 直接塞进父成 <strong>[6, 15]</strong>（2 键合法，绝不往上波及根 30）。继续沿 20 右侧下钻叶块！'
      },
      {
        root: t3, fNodes: [leaf.id], fKeys: [27],
        ann: { [leaf.id]: '直接写 27 完工 ✓' },
        inv: '单趟收工！全程预分裂 <b>2</b> 次，向上回溯 <b class="ok">0 次</b>（与下一讲红黑树自顶向下 colorFlip 完全等价！）',
        txt: '<b>步 4（单趟落叶完工！）</b>：走到叶 [25, 26] 发现它才 2 键，直接写 <b>27</b> 收工！前面两次预拆虽像是“白拆”，但拆完仍是 100% 合法的 4 阶 B 树，且<strong>就算叶原本满了也能被父 [20] 直接接住，绝不回头！</strong>'
      }
    ];
  }

  function renderS10Ins() {
    const fs = buildS10InsFrames();
    const st = Math.min(state.s10InsStep, fs.length - 1);
    const f = fs[st];

    $('#storyEyebrow').textContent = '不变式铁律：只要一路上逢满 3-Key 就预拆，每次拆开时父结点必然 ≤ 2 键，永远接得住！';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">无回溯插入：路上遇满 3-Key 提前预分裂</h2>` +
      `<p class="promptText">慢动作走完「插 27」的 5 步，盯紧每一步<strong>父结点永远 ≤ 2 键</strong>的空位保证。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      microDotsHtml(st, fs.length) +
      `<button type="button" class="back" id="s10InsBack"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button type="button" class="sketchBtn" id="s10InsGo">${['① 预分裂满根 [6,30,35]', '② 下降遇满块 [8,15,20]', '③ 预拆并塞 15 进父', '④ 直接写 27 入叶', '重播'][st]}</button>` +
      `</div></div>` +
      `<div class="leanViz"><svg id="s10InsSvg" viewBox="0 0 760 248" role="img" aria-label="4 阶无回溯预分裂插入"></svg></div>` +
      `<div class="formulaReveal ${st === fs.length - 1 ? 'isOk' : ''}">${f.txt}</div>` +
      `<div class="invStrip">${f.inv}</div>` +
      `</div>`;

    drawBTree($('#s10InsSvg'), f.root, { focusNodeIds: f.fNodes, focusKeys: f.fKeys, annotations: f.ann, levelH: 76, keyW: 34 });
    $('#s10InsBack').onclick = () => { state.s10InsStep = Math.max(0, state.s10InsStep - 1); renderS10Ins(); };
    $('#s10InsGo').onclick = () => { state.s10InsStep = (state.s10InsStep + 1) % fs.length; renderS10Ins(); };
  }

  /* ------------------------------------------------------------------------
     屏 12：4 阶无回溯删除全慢动作（5 步：审视 1-Key → 根下预合并降高 → 查左兄预借 → 叶层预合并 → 直删 40）
     ------------------------------------------------------------------------ */
  function buildS10DelFrames() {
    const mk = () => {
      const n2 = makeNode([2], [makeNode([1], []), makeNode([4], [])]);
      const n12 = makeNode([12], [makeNode([10], []), makeNode([15], [])]);
      const n3234 = makeNode([32, 34], [makeNode([31], []), makeNode([33], []), makeNode([35], [])]);
      const n45 = makeNode([45], [makeNode([40], []), makeNode([55], [])]);
      const n6 = makeNode([6], [n2, n12]), n36 = makeNode([36], [n3234, n45]);
      return { root: makeNode([30], [n6, n36]), n6, n36, n2, n12, n3234, n45 };
    };
    const s0 = mk(), s1r = mk();
    const r1 = makeNode([6, 30, 36], [s1r.n2, s1r.n12, s1r.n3234, s1r.n45]);

    const r2 = cloneTree(r1, false);
    const l3234 = r2.children[2], n45 = r2.children[3];
    const m35 = l3234.children.pop();
    l3234.keys = [32]; r2.keys[2] = 34; n45.keys = [36, 45]; n45.children.unshift(m35);

    const r3a = cloneTree(r2, false);
    const p3645a = r3a.children[3], mergedFull = makeNode([40, 45, 55], []);
    p3645a.keys = [36]; p3645a.children.splice(1, 2, mergedFull);

    const r3b = cloneTree(r3a, false);
    const p3645b = r3b.children[3], mergedDone = p3645b.children[1];
    mergedDone.keys = [45, 55];

    return [
      {
        root: s0.root, fNodes: [s0.root.id, s0.n6.id, s0.n36.id], fKeys: [30, 6, 36],
        ann: { [s0.n6.id]: '左兄仅 1-Key', [s0.n36.id]: '欲进 1-Key → 禁直接踩!' },
        inv: '删除铁律：绝不迈进 <b>1-Key 非根块</b>！先看左右兄弟：富就预借，都 1-Key 就拉父预合并 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>起点（准备无回溯删除 40）</b>：找 40 要从根 [30] 进右子 <b>[36]</b>，但它只有 1 键，左兄 [6] 也只有 1 键！绝不能直接踩进去——立刻把根 [30] 拉下来预合并！'
      },
      {
        root: r1, fNodes: [r1.id, s1r.n3234.id, s1r.n45.id], fKeys: [6, 30, 36, 45],
        ann: { [r1.id]: '根下预合并 (树高−1)', [s1r.n3234.id]: '左兄 2-Key (富裕!)', [s1r.n45.id]: '欲进 1-Key!' },
        inv: '当前块 [6, 30, 36] 有 <b>3 键 ≥ 2</b>（可安全借/合） · 已预合并 <b>1</b> 次 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>步 1（根下预合并降高 + 检查下一层）</b>：[6, 30, 36] 合成 3 键新根（唯一允许根变空降高的特例）。接着 40 &gt; 36 欲进 <b>[45]</b>，它又是单薄 1-Key——幸好左兄 <b>[32, 34]</b> 有 2 键，立刻预借！'
      },
      {
        root: r2, fNodes: [r2.id, n45.id, n45.children[1].id, n45.children[2].id], fKeys: [34, 36, 40, 55],
        ann: { [n45.id]: '加厚成 [36, 45] ≥ 2 ✓', [n45.children[1].id]: '欲进 1-Key 叶!', [n45.children[2].id]: '右兄亦 1-Key' },
        inv: '父块 [36, 45] 已加厚到 <b>2 键 ≥ 2</b>，拉走 45 仍留 [36] 合法！ · 预借 <b>1</b> 次 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>步 2（向右预借，加厚成 [36, 45]）</b>：左兄 34 上提替父、父键 36 下沉成 <strong>[36, 45]</strong>（子树 [35] 过继）。现在迈进 [36, 45] 准备进目标叶 <b>[40]</b>——它和右兄 [55] 都仅 1 键，拉下父键 <b>45</b> 预合并！'
      },
      {
        root: r3a, fNodes: [p3645a.id, mergedFull.id], fKeys: [40, 45, 55],
        ann: { [p3645a.id]: '父留 [36] 依然合法 ✓', [mergedFull.id]: '合并成 3 键厚叶!' },
        inv: '拉走 45 后父仍留 <b>1 键合法</b>（全靠上一步预借加厚！） · 预合并 <b>2</b> 次 · 回溯 <b class="ok">0</b> 次',
        txt: '<b>步 3（叶层预合并）</b>：把父分隔键 <b>45</b> 拉下来，把 [40] 与 [55] 合并成厚实的 3 键叶 <strong>[40, 45, 55]</strong>。因为上一步已经把父加厚成 2 键，父留 [36] 毫发无损！'
      },
      {
        root: r3b, fNodes: [p3645b.id, mergedDone.id], fKeys: [45, 55],
        ann: { [mergedDone.id]: '直删 40 留 [45, 55] ✓' },
        inv: '单趟完工！预借 <b>1</b> 次 + 预合并 <b>2</b> 次，向上回溯 <b class="ok">0 次</b>（进入 04 红黑树即可看到它的红黑等价版！）',
        txt: '<b>步 4（直接删 40，零回溯完工！）</b>：在厚实的 [40, 45, 55] 中直接删去 <b>40</b> 剩 [45, 55]（2 键合法）。整个删除从根一路向下，<strong>一步没回头！</strong>'
      }
    ];
  }

  function renderS10Del() {
    const fs = buildS10DelFrames();
    const st = Math.min(state.s10DelStep, fs.length - 1);
    const f = fs[st];

    $('#storyEyebrow').textContent = '不变式铁律：每步迈进前确保目标非根块 ≥ 2 键，所以拉父合并时父结点绝不欠载、永远零回溯！';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">无回溯删除：绝不踩 1-Key，预借与预合并</h2>` +
      `<p class="promptText">慢动作走完「删 40」的 5 步，看清每层如何提前把 1-Key 加厚，保证父块永远兜得住。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      microDotsHtml(st, fs.length) +
      `<button type="button" class="back" id="s10DelBack"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button type="button" class="sketchBtn" id="s10DelGo">${['① 根下预合并降高', '② 向左兄预借加厚', '③ 拉 45 预合并叶块', '④ 直接删 40 完工', '重播'][st]}</button>` +
      `</div></div>` +
      `<div class="leanViz"><svg id="s10DelSvg" viewBox="0 0 760 248" role="img" aria-label="4 阶无回溯预借与预合并删除"></svg></div>` +
      `<div class="formulaReveal ${st === fs.length - 1 ? 'isOk' : ''}">${f.txt}</div>` +
      `<div class="invStrip">${f.inv}</div>` +
      `</div>`;

    drawBTree($('#s10DelSvg'), f.root, { focusNodeIds: f.fNodes, focusKeys: f.fKeys, annotations: f.ann, levelH: 76, keyW: 34 });
    $('#s10DelBack').onclick = () => { state.s10DelStep = Math.max(0, state.s10DelStep - 1); renderS10Del(); };
    $('#s10DelGo').onclick = () => { state.s10DelStep = (state.s10DelStep + 1) % fs.length; renderS10Del(); };
  }

  /* ------------------------------------------------------------------------
     屏 13：批量有序建树 O(n)（为何不逐个 Insert？隔 t 抽 1 与末尾余数防欠载）
     ------------------------------------------------------------------------ */
  function renderS11Batch() {
    $('#storyEyebrow').textContent = '已排好序的 n 个键别逐个 Insert（O(n log n) 且半空）：自底向上隔 t 抽 1，每键仅写 1 次严格 O(n)';
    if (!$('#s11N')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">批量有序建树 O(n)：隔 t 抽 1 与余数均分</h2>` +
        `<p class="promptText">5 阶 B 树（合法 2~4 键，下界 t=2）：有序数组直接按块打包，每装满 2 键就抽下 1 键上送当分隔键。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button type="button" class="back" id="s11LayerBack">← 上一层</button>` +
        `<button type="button" class="sketchBtn" id="s11Step"></button>` +
        `</div></div>` +
        `<div class="batchLayers" id="s11Layers"></div>` +
        `<div class="leanViz"><svg id="s11Svg" viewBox="0 0 740 198" role="img" aria-label="批量构建 B 树"></svg></div>` +
        `<div class="leanCtrl" style="justify-content:space-between;">` +
        `<label class="leanSlider" style="max-width:340px;white-space:nowrap;">有序键数 n <input type="range" id="s11N" min="9" max="20" value="${state.s11BatchN}"><b id="s11NVal">${state.s11BatchN}</b></label>` +
        `<div class="formulaReveal" id="s11Info" style="flex:1;min-width:260px;"></div>` +
        `</div>` +
        `<div class="invStrip" id="s11Inv"></div>` +
        `</div>`;
      $('#s11N').oninput = e => { state.s11BatchN = Number(e.target.value); state.s11Layer = 0; updateBatch(); };
      $('#s11LayerBack').onclick = () => {
        if (state.s11Layer > 0) { state.s11Layer--; updateBatch(); }
      };
      $('#s11Step').onclick = () => {
        const built = buildBatchBTree(Array.from({ length: state.s11BatchN }, (_, i) => (i + 1) * 5), 5);
        const maxL = built.layers.length - 1;
        state.s11Layer = state.s11Layer < maxL ? state.s11Layer + 1 : 0;
        updateBatch();
      };
    }

    function updateBatch() {
      const keys = Array.from({ length: state.s11BatchN }, (_, i) => (i + 1) * 5);
      const built = buildBatchBTree(keys, 5);
      const maxL = built.layers.length - 1;
      const curL = Math.min(state.s11Layer, maxL);
      state.s11Layer = curL;

      let layerHtml = '';
      for (let i = 0; i <= curL; i++) {
        const L = built.layers[i];
        layerHtml += `<div class="batchRow"><span class="batchTag">${L.isRoot ? '封顶根层' : `第 ${i + 1} 层`}</span>`;
        L.chunks.forEach((ck, idx) => {
          const isBalancedTail = !L.isRoot && ck.length > 2;
          layerHtml += `<span class="btChunk" style="${isBalancedTail ? 'border-color:var(--copper);background:rgba(217,119,87,0.1);' : ''}">${ck.map(v => `<span>${v}</span>`).join('')}</span>`;
          if (idx < L.separators.length) layerHtml += `<span class="btSepPill">${L.separators[idx]}↑</span>`;
        });
        layerHtml += `</div>`;
      }

      const curLayer = built.layers[curL];
      const tailSizes = curLayer.chunks.slice(-2).map(c => c.length);
      const hadRemainder = !curLayer.isRoot && tailSizes.some(sz => sz > 2);
      const info = curLayer.isRoot
        ? `<b>封顶完成！</b>剩余 <b>${curLayer.chunks[0].length}</b> 键 ≤ 上界 4，直接写成根块。全树一次从底向上扫描即合法，总耗时严格 <strong>O(n)</strong>（几何级数 n + n/3 + n/9 + …）。`
        : `<b>第 ${curL + 1} 层切块</b>：按「每 2 键成一块 + 抽 1 个橘色分隔键↑送往上一层」扫描，共抽出 <b>${curLayer.separators.length}</b> 个分隔键。` +
          (hadRemainder
            ? `（<b>防欠载细节</b>：末尾有余数，绝不单独留 1 键块，而是把余数均摊进最后两块 → 橘框 <b>[${tailSizes.join(' 键, ')} 键]</b>，全部 ∈ [2, 4] ✓）`
            : '（刚好整除无余数，每块严格 2 键 ∈ [2, 4] ✓）');

      $('#s11NVal').textContent = state.s11BatchN;
      $('#s11LayerBack').disabled = curL <= 0;
      $('#s11Step').textContent = curL < maxL ? '① 把橘色分隔键送上层封顶' : '回到第 1 层重新看';
      $('#s11Layers').innerHTML = layerHtml;
      $('#s11Info').className = 'formulaReveal' + (curLayer.isRoot ? ' isOk' : '');
      $('#s11Info').innerHTML = info;

      if (curLayer.isRoot) {
        drawBTree($('#s11Svg'), built.root, { focusKeys: built.layers[0].separators, levelH: 74, keyW: 34 });
      } else {
        // 第 1 层尚未封顶时，用清晰的块预览只展示已打包好的叶块与正往上飘的分隔键
        const svg = $('#s11Svg');
        const cks = curLayer.chunks, seps = curLayer.separators;
        const totalSlots = cks.reduce((a, c) => a + c.length, 0) + seps.length;
        const cellW = Math.min(34, Math.floor(660 / Math.max(totalSlots + cks.length * 0.6, 1)));
        let cursorX = 36;
        let s = `<defs>${arrowDef('arrB13', 'var(--copper)')}</defs>`;
        s += `<text x="370" y="24" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">第 1 层已顺序装好 ${cks.length} 个叶块；橘色分隔键正准备送往上一层拼成根块（点右上角按钮继续）</text>`;
        cks.forEach((ck, i) => {
          const w = ck.length * cellW;
          const cx = cursorX + w / 2;
          s += drawKeyBoxSvg(cx, 136, ck, { cellW, h: 34, ok: true, tag: `${ck.length}键`, tagPos: 'bottom' });
          cursorX += w + 8;
          if (i < seps.length) {
            const sx = cursorX + cellW / 2;
            s += `<path d="M${sx.toFixed(1)} 114 V86" fill="none" stroke="var(--copper)" stroke-width="2.2" marker-end="url(#arrB13)"/>`;
            s += drawKeyBoxSvg(sx, 62, [seps[i]], { cellW: Math.max(cellW, 32), h: 30, focus: true, hotKeys: [seps[i]] });
            cursorX += Math.max(cellW, 32) + 8;
          }
        });
        svg.innerHTML = s;
      }

      const totalNodes = countNodes(built.root);
      $('#s11Inv').innerHTML =
        `<span>逐个 Insert：需约 <b>${state.s11BatchN * treeHeight(built.root)}</b> 次根→叶寻路 + 多次分裂</span>` +
        `<span>批量建树：总计仅写 <b class="ok">${totalNodes}</b> 个块（严格 <b>O(n)</b>）</span>`;
    }
    updateBatch();
  }

  /* ------------------------------------------------------------------------
     屏 14：区间删除拉链 ①（Split 切割：双边界下钻 + 中间整棵子树 O(1) 摘除 → 产出 T_L 与 T_R）
     ------------------------------------------------------------------------ */
  let s11ZipBase = null;
  function getS11ZipBase() {
    if (!s11ZipBase) {
      const bt = new BTreeCore(3, null);
      [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95].forEach(k => bt.insert(k));
      s11ZipBase = bt.root;
    }
    return s11ZipBase;
  }

  function renderS11ZipSplit() {
    const base = getS11ZipBase();
    const res = zipperRangeDelete(base, 3, 22, 72);
    const st = Math.min(state.s11SplitStep, 3);
    const leftSet = new Set(res.leftPathIds), rightSet = new Set(res.rightPathIds), prunedSet = new Set(res.prunedRootIds);
    const texts = [
      `<b>步 1（看清痛点）</b>：在 18 键 3 阶 B 树中删除区间 <b>[22, 72]</b>（标橘的 <b>${res.totalDeletedCount}</b> 个键）。若逐个 Delete，要跑 <b>${res.totalDeletedCount} × ${treeHeight(base)} ≈ ${res.totalDeletedCount * treeHeight(base)}</b> 次下钻加反复借合——若删 100 万键就彻底卡死！`,
      `<b>步 2（只沿 L=22 与 R=72 切两刀）</b>：左切线 <b>L</b> 顺着 22 往下、右切线 <b>R</b> 顺着 72 往下，一共只访问了 <b>${res.visitedNodeCount}</b> 个块！夹在 L 与 R 中间的 <b>${res.prunedSubtreeCount} 棵完整子树</b>（[35] 与 [55]，共 ${res.prunedKeyCount} 键）<strong>连门都不用进，O(1) 整棵砍掉！</strong>`,
      `<b>步 3（断掉中间，切口清理）</b>：切断指向 [35] 和 [55] 的指针，把切线上落入 [22, 72] 的键（25, 45, 65, 70）标 <b>×</b> 剔除。现在左半全是 <b>&lt; 22</b> 的有序残片，右半全是 <b>&gt; 72</b> 的有序残片！`,
      `<b>步 4（收拢成两棵独立 B 树 T<sub>L</sub> 与 T<sub>R</sub>）</b>：左残片拼成 <strong>T<sub>L</sub></strong>（{10, 15, 20}，高 ${treeHeight(res.leftTree)}），右残片拼成 <strong>T<sub>R</sub></strong>（{75, 80, 85, 90, 95}，高 ${treeHeight(res.rightTree)}）。下一屏看怎么把这<strong>两棵树像拉链一样缝回一棵合法 B 树</strong>！`
    ];

    $('#storyEyebrow').textContent = '区间删除复杂度只取决于树高 O(log n) 而与删掉的键数 k 无关，秘密在于整棵内部子树 O(1) 摘除';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">区间删除拉链 ①：双切线切割与整棵摘除</h2>` +
      `<p class="promptText">把删除 [22, 72] 拆成两屏：本屏先看怎么只走两条边界路径把树切开，留下 T<sub>L</sub> 与 T<sub>R</sub>。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      microDotsHtml(st, 4) +
      `<button type="button" class="back" id="s11SplitBack"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button type="button" class="sketchBtn" id="s11SplitGo">${['① 沿 L=22 与 R=72 切两刀', '② 断中间子树并删切口 ×', '③ 收拢成独立左右双树', '重播'][st]}</button>` +
      `</div></div>` +
      (st < 3
        ? `<div class="leanViz"><svg id="s11SplitSvg" viewBox="0 0 760 238" role="img" aria-label="区间删除双边界切割"></svg></div>`
        : `<div class="dualCanvas">` +
          `<div class="leanViz"><div class="paneCap">左残留树 T<sub>L</sub>（全 &lt; 22 · 高 ${treeHeight(res.leftTree)} · ${countKeys(res.leftTree)} 键）</div><svg id="s11TL" viewBox="0 0 360 190" role="img" aria-label="左残留树 TL"></svg></div>` +
          `<div class="leanViz"><div class="paneCap">右残留树 T<sub>R</sub>（全 &gt; 72 · 高 ${treeHeight(res.rightTree)} · ${countKeys(res.rightTree)} 键）</div><svg id="s11TR" viewBox="0 0 360 190" role="img" aria-label="右残留树 TR"></svg></div>` +
          `</div>`) +
      `<div class="formulaReveal ${st === 3 ? 'isOk' : ''}">${texts[st]}</div>` +
      `<div class="invStrip"><span>待删键数 k = <b>${res.totalDeletedCount}</b></span><span>实际仅访问边界块：<b>${res.visitedNodeCount}</b> 块</span><span>O(1) 整棵剪除子树：<b>${res.prunedSubtreeCount} 棵（${res.prunedKeyCount} 键）</b></span></div>` +
      `</div>`;

    if (st === 0) {
      drawBTree($('#s11SplitSvg'), base, { focusKeys: inorderKeys(base).filter(k => k >= 22 && k <= 72), levelH: 64, keyW: 32 });
    } else if (st === 1) {
      const ann = {};
      res.leftPathIds.forEach(id => { ann[id] = rightSet.has(id) ? 'L/R 分叉根' : 'L 切线'; });
      res.rightPathIds.forEach(id => { if (!leftSet.has(id)) ann[id] = 'R 切线'; });
      res.prunedRootIds.forEach(id => { ann[id] = '整棵 O(1) 摘除!'; });
      drawBTree($('#s11SplitSvg'), base, { focusNodeIds: [...new Set([...res.leftPathIds, ...res.rightPathIds])], focusKeys: res.pathDeletedKeys, annotations: ann, levelH: 64, keyW: 32 });
    } else if (st === 2) {
      const pv = cloneTree(base, true);
      (function strip(nd) {
        if (!nd) return;
        nd.keys = nd.keys.map(k => (k >= 22 && k <= 72 ? '×' : k));
        nd.children = nd.children.filter(c => !prunedSet.has(c.id));
        nd.children.forEach(strip);
      })(pv);
      drawBTree($('#s11SplitSvg'), pv, { focusNodeIds: [...new Set([...res.leftPathIds, ...res.rightPathIds])], focusKeys: ['×'], levelH: 64, keyW: 32 });
    } else {
      drawBTree($('#s11TL'), res.leftTree, { levelH: 74, keyW: 38 });
      drawBTree($('#s11TR'), res.rightTree, { levelH: 74, keyW: 38 });
    }

    $('#s11SplitBack').onclick = () => { state.s11SplitStep = Math.max(0, state.s11SplitStep - 1); renderS11ZipSplit(); };
    $('#s11SplitGo').onclick = () => { state.s11SplitStep = (state.s11SplitStep + 1) % 4; renderS11ZipSplit(); };
  }

  /* ------------------------------------------------------------------------
     屏 15：区间删除拉链 ②（Join 缝合全手术慢放：摘最大键作拉链齿 → 一高一矮同层对齐 → 缝入挂接块 → 审计全过）
     ------------------------------------------------------------------------ */
  function renderS11ZipJoin() {
    const base = getS11ZipBase();
    const res = zipperRangeDelete(base, 3, 22, 72);
    const st = Math.min(state.s11JoinStep, 4);
    const hL0 = treeHeight(res.leftTree);
    const hL1 = treeHeight(res.leftAfterMax);
    const hR = treeHeight(res.rightTree);
    const sep = res.sepKey; // 真实引擎算出的 20

    const texts = [
      `<b>步 1（面临第一个难题：缺一个“拉链分隔齿”）</b>：刚切完得到 <b>T<sub>L</sub></b>（高 ${hL0}）和 <b>T<sub>R</sub></b>（高 ${hR}）。B 树内部每个结点都要靠“分隔键”把左右子树隔开，现在两者之间空无一物——<strong>去哪找一个严格满足 T<sub>L</sub> &lt; sep &lt; T<sub>R</sub> 的键？</strong>`,
      `<b>步 2（从左树 T<sub>L</sub> 最右下角摘出最大键 ${sep}！）</b>：删掉 T<sub>L</sub> 的最大键 <strong>${sep}</strong> 当作<strong>拉链分隔齿</strong>！注意连锁变化：原叶 [${sep}] 删空触发一次合并，左树 T<sub>L</sub>′ 变成了 <strong>[${inorderKeys(res.leftAfterMax).join(', ')}]</strong>，<strong>树高从 ${hL0} 降成了 ${hL1}</strong>！`,
      `<b>步 3（面临第二个难题：一矮一高怎么对齐？）</b>：现在 T<sub>L</sub>′ 只有 <b>高 ${hL1}</b>，而 T<sub>R</sub> 有 <b>高 ${hR}</b>！<strong>绝不能把 ${sep} 直接放树顶</strong>（否则左叶深度 2、右叶深度 3，打破叶子同层铁律）。解法：沿较高树 T<sub>R</sub> 的最左脊柱往下找，定位到<strong>高度 = 矮树高 + 1 = ${hL1 + 1}</strong> 的挂接块 <strong>[${res.rightTree.keys.join(', ')}]</strong>！`,
      `<b>步 4（拉链缝合！）</b>：把分隔齿 <strong>${sep}</strong> 塞进挂接块 [${res.rightTree.keys.join(', ')}] 最左侧变成 <strong>[${sep}, ${res.rightTree.keys.join(', ')}]</strong>，同时把矮树 T<sub>L</sub>′ = [${inorderKeys(res.leftAfterMax).join(', ')}] 挂成它的最左孩子——左右叶子<strong>瞬间精准齐平在第 ${hR} 层！</strong>`,
      `<b>步 5（5/5 铁律全过 · 万一挂接块超载呢？）</b>：当前挂接块变为 [${res.root.keys.join(', ')}]（2 键 ≤ 上限 2），零分裂直接收工！万一塞入分隔齿后挂接块溢成 3 键，只需按标准 B 树分裂把中键一路往上推——整条拉链路径最长也不超过树高 <strong>O(log n)</strong>！`
    ];

    $('#storyEyebrow').textContent = '把两棵不同高度的 B 树缝合成一棵：摘左树最大键作拉链齿 → 沿高树边界下钻到「矮高+1」层挂接 → 溢则上推';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">区间删除拉链 ②：左右残留树怎么缝成合法 B 树？</h2>` +
      `<p class="promptText">绝不瞬移！5 步看清 T<sub>L</sub> 与 T<sub>R</sub> 如何找分隔齿、对齐树高、像拉链一样严丝合缝拼回去。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      microDotsHtml(st, 5) +
      `<button type="button" class="back" id="s11JoinBack"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button type="button" class="sketchBtn" id="s11JoinGo">${['① 从左树摘最大键 20 作拉链齿', '② 沿高树找同高挂接层', '③ 把 20 与左矮树缝入挂接块', '④ 核验 5/5 铁律与超载处理', '重播'][st]}</button>` +
      `</div></div>` +
      (st === 0
        ? `<div class="dualCanvas">` +
          `<div class="leanViz"><div class="paneCap">左树 T<sub>L</sub>（高 ${hL0} · 盯住最右下最大键 ${sep}）</div><svg id="s11JL" viewBox="0 0 360 196" role="img" aria-label="左树 TL"></svg></div>` +
          `<div class="leanViz"><div class="paneCap">右树 T<sub>R</sub>（高 ${hR} · 全部 &gt; 72）</div><svg id="s11JR" viewBox="0 0 360 196" role="img" aria-label="右树 TR"></svg></div>` +
          `</div>`
        : st === 1 || st === 2
          ? `<div class="dualCanvas withSep">` +
            `<div class="leanViz"><div class="paneCap">矮树 T<sub>L</sub>′（高 <b>${hL1}</b> · 降高了！）</div><svg id="s11JL" viewBox="0 0 300 196" role="img" aria-label="降高后的左树"></svg></div>` +
            `<div class="sepBridge"><span>拉链分隔齿</span><b>${sep}</b><span>T<sub>L</sub>′ &lt; ${sep} &lt; T<sub>R</sub></span></div>` +
            `<div class="leanViz"><div class="paneCap">高树 T<sub>R</sub>（高 <b>${hR}</b> · ${st === 2 ? `锁定高=${hL1 + 1} 挂接块!` : '待对齐高度'}）</div><svg id="s11JR" viewBox="0 0 340 196" role="img" aria-label="高树 TR"></svg></div>` +
            `</div>`
          : `<div class="leanViz"><div class="paneCap">${st === 3 ? `缝合完成：${sep} 塞入 [${res.rightTree.keys.join(', ')}] 左侧，T<sub>L</sub>′ 挂为最左孩子` : `最终合法 3 阶 B 树（剩余 ${countKeys(res.root)} 键 · 高 ${treeHeight(res.root)} · 5/5 铁律通过 ✓）`}</div><svg id="s11JM" viewBox="0 0 760 206" role="img" aria-label="拉链缝合结果"></svg></div>`) +
      `<div class="formulaReveal ${st === 4 ? 'isOk' : ''}">${texts[st]}</div>` +
      `<div class="invStrip"><span>左高 h(T<sub>L</sub>)：<b>${st === 0 ? hL0 : hL1}</b></span><span>右高 h(T<sub>R</sub>)：<b>${hR}</b></span><span>拉链总耗时：<b>O(log n)</b>（与删掉的 k 键完全无关）</span></div>` +
      `</div>`;

    if (st === 0) {
      // 高亮左树最大键 20
      const rightLeaf = res.leftTree.children[res.leftTree.children.length - 1];
      drawBTree($('#s11JL'), res.leftTree, { focusNodeIds: [rightLeaf.id], focusKeys: [sep], annotations: { [rightLeaf.id]: '摘出最大键!' }, levelH: 76, keyW: 40 });
      drawBTree($('#s11JR'), res.rightTree, { levelH: 76, keyW: 40 });
    } else if (st === 1) {
      drawBTree($('#s11JL'), res.leftAfterMax, { focusNodeIds: [res.leftAfterMax.id], annotations: { [res.leftAfterMax.id]: `合并后仅高 ${hL1}` }, levelH: 76, keyW: 42 });
      drawBTree($('#s11JR'), res.rightTree, { levelH: 76, keyW: 40 });
    } else if (st === 2) {
      drawBTree($('#s11JL'), res.leftAfterMax, { focusNodeIds: [res.leftAfterMax.id], annotations: { [res.leftAfterMax.id]: `高 ${hL1} → 挂入右侧高 ${hL1 + 1} 块` }, levelH: 76, keyW: 42 });
      drawBTree($('#s11JR'), res.rightTree, { focusNodeIds: [res.rightTree.id], annotations: { [res.rightTree.id]: `挂接目标 (高 = ${hL1}+1)` }, levelH: 76, keyW: 40 });
    } else if (st === 3) {
      drawBTree($('#s11JM'), res.root, {
        focusNodeIds: [res.root.id, res.root.children[0].id],
        focusKeys: [sep],
        annotations: { [res.root.id]: `拉链齿 ${sep} 缝入左侧 ✓`, [res.root.children[0].id]: '左树与右叶齐平 ✓' },
        levelH: 82, keyW: 40
      });
    } else {
      drawBTree($('#s11JM'), res.root, { levelH: 82, keyW: 40 });
    }

    $('#s11JoinBack').onclick = () => { state.s11JoinStep = Math.max(0, state.s11JoinStep - 1); renderS11ZipJoin(); };
    $('#s11JoinGo').onclick = () => { state.s11JoinStep = (state.s11JoinStep + 1) % 5; renderS11ZipJoin(); };
  }

  /* ------------------------------------------------------------------------
     屏 12：10 → 100 → 1,000 → 5,000 步真代码实测（BST vs AVL vs B 树）
     ------------------------------------------------------------------------ */
  function renderS12() {
    const data = getBenchData();
    const lim = state.s12Limit;
    const isB16 = state.s12Cmp === 'b16';
    const pts = data.points.filter(p => p.x <= lim);
    const maxY = Math.max(4, ...pts.map(p => Math.max(p.avlH, isB16 ? p.b16H : p.b4H)));
    const shownRows = data.rows.filter(r => r.step <= lim);

    $('#storyEyebrow').textContent = '同一随机序列真代码实测：阶数越大，盘块访问深度越贴近地面';
    if (!$('#s12GraphWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">5,000 步实测：BST vs AVL vs m 阶 B 树</h2>` +
        `<p class="promptText">同序列插入，对比实际树高（盘块最坏访问深度）。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button type="button" class="pillBtn" data-cmp12="b4" aria-pressed="false">vs 4 阶</button>` +
        `<button type="button" class="pillBtn isOrange" data-cmp12="b16" aria-pressed="true">vs 16 阶</button>` +
        `<div class="trials" id="s12Tiers">` +
        `<button type="button" data-t12="10" aria-pressed="false">10</button>` +
        `<button type="button" data-t12="100" aria-pressed="false">100</button>` +
        `<button type="button" data-t12="1000" aria-pressed="true">1,000</button>` +
        `<button type="button" data-t12="5000" aria-pressed="false">5,000</button>` +
        `</div></div></div>` +
        `<div class="expKey"><span class="keyLine">AVL 树高</span><span class="keyLine orange" id="s12OrangeLeg">16 阶 B 树高</span></div>` +
        `<div class="graph" id="s12GraphWrap" style="height:164px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable"><thead><tr><th>步数</th><th>键数 n</th><th>BST 高</th><th>AVL 高</th><th>4 阶高</th><th>16 阶高</th></tr></thead><tbody id="s12Tbody"></tbody></table></div>` +
        `</div>`;
      benchChart = new ZoomChart($('#s12GraphWrap'));
      mount.querySelectorAll('[data-t12]').forEach(b => {
        b.onclick = () => { state.s12Limit = Number(b.dataset.t12); renderS12(); };
      });
      mount.querySelectorAll('[data-cmp12]').forEach(b => {
        b.onclick = () => { state.s12Cmp = b.dataset.cmp12; renderS12(); };
      });
    }
    mount.querySelectorAll('[data-t12]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.t12) === lim)));
    mount.querySelectorAll('[data-cmp12]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cmp12 === state.s12Cmp)));
    $('#s12OrangeLeg').textContent = isB16 ? '16 阶 B 树高' : '4 阶 B 树高';

    benchChart.render({
      mode: 'step',
      xMin: 0, xMax: lim, yMax: maxY + 2,
      xLabel: '插入步数',
      series: pts.map(p => ({
        x: p.x,
        actual: p.avlH,
        amort: isB16 ? p.b16H : p.b4H,
        tipHtml: `第 ${p.x} 步 · AVL <b>${p.avlH}</b> 层 · ${isB16 ? '16' : '4'} 阶 B 树 <b>${isB16 ? p.b16H : p.b4H}</b> 层`
      }))
    });
    $('#s12Tbody').innerHTML = shownRows.map(r =>
      `<tr><td>${r.step.toLocaleString('zh-CN')}</td><td>${r.n.toLocaleString('zh-CN')}</td><td>${r.bstH}</td><td>${r.avlH}</td><td class="${!isB16 ? 'hi' : ''}">${r.b4H}</td><td class="${isB16 ? 'hi' : ''}">${r.b16H}</td></tr>`
    ).join('');
  }

  /* ------------------------------------------------------------------------
     屏 13：证明 ① —— 交互拼最瘦 B 树推导 h ≤ ⌊logₜ((n+1)/2)⌋ + 1
     ------------------------------------------------------------------------ */
  function renderS13() {
    $('#storyEyebrow').textContent = '反推最坏树高：假设每层只填最少键数，凑出最少需要多少个键 n';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s13Svg" viewBox="0 0 560 286" role="img" aria-label="最瘦 B 树每层最少分支与键数推导"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ①：高度界 <span style="white-space:nowrap;">h ≤ ⌊log<sub>t</sub>((n+1)/2)⌋ + 1</span></h2>` +
      `<p class="promptText">令 <b>t = ⌈m/2⌉</b>。让根只放 1 键、非根只填 t−1 键，累加每层最少键数再反解 h。</p>` +
      `<label class="leanSlider">阶数 m <input type="range" id="s13M" min="3" max="8" step="1" value="${state.s13M}"><b id="s13MVal">${state.s13M}</b></label>` +
      `<label class="leanSlider">层数 h <input type="range" id="s13H" min="1" max="4" step="1" value="${state.s13H}"><b id="s13HVal">${state.s13H}</b></label>` +
      `<div class="formulaReveal isOk" id="s13Rev"></div>` +
      `</div></div>`;

    function update() {
      const m = state.s13M, h = state.s13H, t = Math.ceil(m / 2);
      $('#s13MVal').textContent = m;
      $('#s13HVal').textContent = h;
      const minN = 2 * Math.pow(t, h - 1) - 1;

      const rowH = 34, gapH = 12, topY = 38;
      let svg = `<text x="280" y="21" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">m = ${m}（最窄分支 t = ⌈${m}/2⌉ = ${t}，非根最少 t−1 = ${t - 1} 键）</text>`;
      for (let i = 1; i <= h; i++) {
        const nodes = i === 1 ? 1 : 2 * Math.pow(t, i - 2);
        const keysPer = i === 1 ? 1 : t - 1;
        const keysLv = nodes * keysPer;
        const y = topY + (i - 1) * (rowH + gapH);
        const showW = Math.min(266, 86 + Math.log2(nodes + 1) * 42);
        svg += `<rect x="${(242 - showW / 2).toFixed(1)}" y="${y}" width="${showW.toFixed(1)}" height="${rowH}" rx="5" fill="${i === 1 ? 'var(--ink)' : i === h ? 'rgba(217,119,87,0.2)' : '#fff'}" stroke="${i === h ? 'var(--copper)' : 'var(--ink)'}" stroke-width="2"/>`;
        svg += `<text x="242" y="${y + 22}" text-anchor="middle" font-size="13" font-weight="700" fill="${i === 1 ? '#fff' : 'var(--ink)'}">${i === 1 ? '1 块（1 键）' : `${nodes} 块 × ${keysPer} 键`}</text>`;
        svg += `<text x="42" y="${y + 22}" text-anchor="start" font-size="12.5" fill="var(--sub)">第 ${i} 层</text>`;
        svg += `<text x="396" y="${y + 22}" text-anchor="start" font-size="13" font-weight="700" fill="${i === h ? 'var(--copper)' : 'var(--ink)'}">= ${keysLv} 键</text>`;
        if (i < h) svg += `<path d="M242 ${y + rowH} V${y + rowH + gapH}" stroke="var(--sub)" stroke-width="1.6" stroke-dasharray="3 3"/>`;
      }
      const sumY = topY + h * (rowH + gapH) + 8;
      svg += `<rect x="40" y="${sumY}" width="480" height="38" rx="5" fill="rgba(61,122,79,0.08)" stroke="#3d7a4f"/>`;
      svg += `<text x="280" y="${sumY + 24}" text-anchor="middle" font-size="14" font-weight="700" fill="#2c623d">最少键数 n ≥ 2·${t}<tspan dy="-5" font-size="10">${h - 1}</tspan><tspan dy="5"> − 1 = ${minN}</tspan></text>`;
      $('#s13Svg').innerHTML = svg;

      $('#s13Rev').innerHTML = `等比求和得 <b>n ≥ 2·${t}<sup>${h - 1}</sup> − 1 = ${minN}</b>；反解取对数即得 <strong>h ≤ ⌊log<sub>${t}</sub>((n+1)/2)⌋ + 1</strong>！`;
    }
    update();
    $('#s13M').oninput = e => { state.s13M = Number(e.target.value); update(); };
    $('#s13H').oninput = e => { state.s13H = Number(e.target.value); update(); };
  }

  /* ------------------------------------------------------------------------
     屏 14：证明 ② —— 磁盘 I/O 总结与 B 树 vs B+ 树一句话对照
     ------------------------------------------------------------------------ */
  function renderS14() {
    $('#storyEyebrow').textContent = '收口总结：工业数据库为什么偏爱在 B 树基础上再进化出 B+ 树';
    const svg =
      `<text x="280" y="22" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">1,000 万条记录 · 典型树高 / 磁盘 I/O 参考</text>` +
      `<text x="116" y="56" text-anchor="end" font-size="12" fill="var(--ink)">随机 BST(平均)</text>` +
      `<rect x="128" y="40" width="332" height="22" rx="3" fill="#8e8e88"/>` +
      `<text x="468" y="56" font-size="12.5" font-weight="700" fill="var(--ink)">~32 次</text>` +
      `<text x="116" y="88" text-anchor="end" font-size="12" fill="var(--ink)">理想平衡二叉树</text>` +
      `<rect x="128" y="72" width="248" height="22" rx="3" fill="var(--ink)"/>` +
      `<text x="384" y="88" font-size="12.5" font-weight="700" fill="var(--ink)">24 次</text>` +
      `<text x="116" y="120" text-anchor="end" font-size="12" font-weight="600" fill="var(--copper)">1000 阶 B 树</text>` +
      `<rect x="128" y="104" width="34" height="22" rx="3" fill="var(--orange)"/>` +
      `<text x="170" y="120" font-size="12.5" font-weight="700" fill="var(--copper)">≤ 3 次</text>` +
      `<line x1="36" y1="146" x2="524" y2="146" stroke="var(--line)" stroke-dasharray="4 4"/>` +
      // B 树 vs B+ 树极简图
      `<text x="148" y="168" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink)">B 树（键 + 记录分散各层）</text>` +
      `<rect x="88" y="178" width="120" height="26" rx="3" fill="#fff" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<text x="148" y="196" text-anchor="middle" font-size="12" fill="var(--ink)">[20• | 50•]</text>` +
      `<line x1="112" y1="204" x2="72" y2="230" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<line x1="148" y1="204" x2="148" y2="230" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<line x1="184" y1="204" x2="224" y2="230" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<rect x="44" y="230" width="56" height="24" rx="3" fill="#fff" stroke="var(--ink)" stroke-width="1.6"/>` +
      `<text x="72" y="247" text-anchor="middle" font-size="11.5">10•</text>` +
      `<rect x="120" y="230" width="56" height="24" rx="3" fill="#fff" stroke="var(--ink)" stroke-width="1.6"/>` +
      `<text x="148" y="247" text-anchor="middle" font-size="11.5">35•</text>` +
      `<rect x="196" y="230" width="56" height="24" rx="3" fill="#fff" stroke="var(--ink)" stroke-width="1.6"/>` +
      `<text x="224" y="247" text-anchor="middle" font-size="11.5">70•</text>` +
      `<text x="412" y="168" text-anchor="middle" font-size="13" font-weight="700" fill="var(--copper)">B+ 树（数据全沉叶 + 双向链表）</text>` +
      `<rect x="352" y="178" width="120" height="26" rx="3" fill="#fff" stroke="var(--orange)" stroke-width="2"/>` +
      `<text x="412" y="196" text-anchor="middle" font-size="12" fill="var(--ink)">[20 | 50] 纯索引</text>` +
      `<line x1="376" y1="204" x2="334" y2="230" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<line x1="412" y1="204" x2="412" y2="230" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<line x1="448" y1="204" x2="490" y2="230" stroke="var(--ink)" stroke-width="1.8"/>` +
      `<rect x="304" y="230" width="60" height="24" rx="3" fill="rgba(217,119,87,0.16)" stroke="var(--copper)" stroke-width="1.6"/>` +
      `<text x="334" y="247" text-anchor="middle" font-size="11">10• 20•</text>` +
      `<rect x="382" y="230" width="60" height="24" rx="3" fill="rgba(217,119,87,0.16)" stroke="var(--copper)" stroke-width="1.6"/>` +
      `<text x="412" y="247" text-anchor="middle" font-size="11">35• 50•</text>` +
      `<rect x="460" y="230" width="60" height="24" rx="3" fill="rgba(217,119,87,0.16)" stroke="var(--copper)" stroke-width="1.6"/>` +
      `<text x="490" y="247" text-anchor="middle" font-size="11">70• 80•</text>` +
      `<path d="M364 242 H382 M442 242 H460" stroke="var(--copper)" stroke-width="2.2"/>` +
      `<text x="412" y="270" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--copper)">← 叶子双向链表，范围扫描不用回跳 →</text>`;

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg viewBox="0 0 560 288" role="img" aria-label="磁盘 I/O 与 B+ 树对照">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">磁盘 I/O 与 B 树 vs B+ 树</h2>` +
      `<p class="promptText"><b>一句话对照</b>：B 树每层都带记录指针；<b>B+ 树内部只存索引键、全部数据下沉叶子并串成双向链表</b>，扇出更高、范围扫描更顺畅。</p>` +
      `<div class="formulaReveal isOk">• 查找/插入/删除：均 <strong>O(log<sub>m</sub> n)</strong> 磁盘 I/O<br>• 批量有序建树：隔 t 抽 1 仅需 <strong>O(n)</strong></div>` +
      `<details class="cornerNote"><summary>拓展注：为什么数据库几乎都选 B+ 树而非 B 树？</summary><div class="noteBody">1. 内部块不存数据记录，相同 16KB 磁盘页能塞进更多索引键，树高更矮。<br>2. 所有数据都在底叶且前后串成双向链表，<code>BETWEEN L AND R</code> 只需顺着链表一路扫完，不必像 B 树那样反复回溯上层。</div></details>` +
      `</div></div>`;
  }

  /* ========================================================================
     三、自由沙盒（m = 3 / 4 / 5 / 6 + 4 阶无回溯 + 5 项审计）
     ======================================================================== */
  function pushHist() {
    state.sbHist.push({ m: state.sbM, eng: state.sbEng, root: cloneTree(state.sbTree.root, true) });
    if (state.sbHist.length > 35) state.sbHist.shift();
  }

  function buildZipperTraceFrames(beforeRoot, res) {
    const frames = [];
    const leftSet = new Set(res.leftPathIds), rightSet = new Set(res.rightPathIds), prunedSet = new Set(res.prunedRootIds);
    const inRange = inorderKeys(beforeRoot).filter(k => k >= res.L && k <= res.R);

    frames.push({
      tree: cloneTree(beforeRoot, true),
      focusNodeIds: [],
      focusKeys: inRange,
      annotations: {},
      msg: `步 1（标出待删区间）：[${res.L}, ${res.R}] 内共命中 ${res.totalDeletedCount} 个键，准备沿双边界切割。`
    });

    const ann1 = {};
    res.leftPathIds.forEach(id => { ann1[id] = rightSet.has(id) ? 'L/R 分叉根' : 'L 切线'; });
    res.rightPathIds.forEach(id => { if (!leftSet.has(id)) ann1[id] = 'R 切线'; });
    res.prunedRootIds.forEach(id => { ann1[id] = '整棵 O(1) 摘除!'; });
    frames.push({
      tree: cloneTree(beforeRoot, true),
      focusNodeIds: [...new Set([...res.leftPathIds, ...res.rightPathIds])],
      focusKeys: res.pathDeletedKeys,
      annotations: ann1,
      msg: `步 2（L/R 双边界下钻）：仅访问 ${res.visitedNodeCount} 块边界结点；中间 ${res.prunedSubtreeCount} 棵完整子树（${res.prunedKeyCount} 键）O(1) 整棵摘除！`
    });

    const cutTree = cloneTree(beforeRoot, true);
    (function strip(nd) {
      if (!nd) return;
      nd.keys = nd.keys.map(k => (k >= res.L && k <= res.R ? '×' : k));
      nd.children = nd.children.filter(c => !prunedSet.has(c.id));
      nd.children.forEach(strip);
    })(cutTree);
    frames.push({
      tree: cutTree,
      focusNodeIds: [...new Set([...res.leftPathIds, ...res.rightPathIds])],
      focusKeys: ['×'],
      annotations: {},
      msg: `步 3（断掉中间子树，剔除切口 ×）：左边剩余 < ${res.L}，右边剩余 > ${res.R}。`
    });

    if (res.leftTree && res.rightTree) {
      const hL0 = treeHeight(res.leftTree), hR = treeHeight(res.rightTree);
      frames.push({
        dual: true,
        leftTree: res.leftTree,
        rightTree: res.rightTree,
        sepKey: null,
        leftCap: `左残留树 T<sub>L</sub>（< ${res.L} · 高 ${hL0} · ${countKeys(res.leftTree)} 键）`,
        rightCap: `右残留树 T<sub>R</sub>（> ${res.R} · 高 ${hR} · ${countKeys(res.rightTree)} 键）`,
        leftKeys: res.sepKey !== null ? [res.sepKey] : [],
        msg: `步 4（收拢成独立左、右两棵残留树）：下一步从左树摘出最大键 ${res.sepKey} 作拉链分隔齿！`
      });
      const hL1 = treeHeight(res.leftAfterMax);
      frames.push({
        dual: true,
        leftTree: res.leftAfterMax,
        rightTree: res.rightTree,
        sepKey: res.sepKey,
        leftCap: res.leftAfterMax ? `矮/余左树 T<sub>L</sub>′（高 ${hL1} · 摘出 ${res.sepKey} 后）` : `左树已空（仅留分隔齿 ${res.sepKey}）`,
        rightCap: `右树 T<sub>R</sub>（高 ${hR} · 按高度差对齐挂接）`,
        leftKeys: [],
        msg: `步 5（摘最大键 ${res.sepKey} 当拉链齿并对齐树高）：沿较高树边界定位到「矮高+1」层，把 ${res.sepKey} 与矮树缝入！`
      });
    }

    frames.push({
      tree: cloneTree(res.root, true),
      focusNodeIds: res.root ? [res.root.id] : [],
      focusKeys: res.sepKey !== null ? [res.sepKey] : [],
      annotations: res.root ? { [res.root.id]: '拉链缝合完成 ✓' } : {},
      msg: `完成！拉链删除 [${res.L}, ${res.R}] 共删 ${res.totalDeletedCount} 键（摘除 ${res.prunedSubtreeCount} 棵整子树），剩余 ${countKeys(res.root)} 键 5/5 审计通过 ✓`
    });
    return frames;
  }

  function startSandboxTrace(frames, fallbackMsg) {
    if (!frames || frames.length <= 1) {
      state.sbTrace = null;
      renderSandbox(frames && frames.length ? frames[0].msg : fallbackMsg);
      return;
    }
    state.sbTrace = {
      frames,
      idx: state.sbPlayMode === 'fast' ? frames.length - 1 : 0
    };
    renderSandbox();
  }

  function renderSandbox(msg, isErr = false) {
    document.querySelectorAll('[data-sbm]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.sbm) === state.sbM)));
    document.querySelectorAll('[data-eng]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.eng === state.sbEng)));
    document.querySelectorAll('[data-sbplay]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sbplay === state.sbPlayMode)));

    const tr = state.sbTrace;
    const frame = tr ? tr.frames[tr.idx] : null;
    const isFinalFrame = !tr || tr.idx === tr.frames.length - 1;

    const { minKeys, maxKeys, t } = getBounds(state.sbM);
    const n = countKeys(state.sbTree.root);
    const h = treeHeight(state.sbTree.root);
    const hb = heightBound(n, state.sbM);

    $('#sbMetrics').innerHTML =
      `<span>m = <b>${state.sbM}</b></span>` +
      `<span>非根键数 ∈ <b>[${minKeys}, ${maxKeys}]</b></span>` +
      `<span>终态 n = <b>${n}</b></span>` +
      `<span>结点 = <b>${countNodes(state.sbTree.root)}</b></span>` +
      `<span>h = <b>${h}</b>（上界 ${hb}）</span>` +
      `<span>t = <b>${t}</b></span>`;

    const svgMain = $('#sbSvg');
    const dualWrap = $('#sbDualWrap');
    if (frame && frame.dual) {
      svgMain.hidden = true;
      dualWrap.hidden = false;
      dualWrap.classList.toggle('withSep', frame.sepKey !== null && frame.sepKey !== undefined);
      $('#sbDualLCap').innerHTML = frame.leftCap;
      $('#sbDualRCap').innerHTML = frame.rightCap;
      const sepBox = $('#sbDualSep');
      if (frame.sepKey !== null && frame.sepKey !== undefined) {
        sepBox.hidden = false;
        $('#sbDualSepVal').textContent = String(frame.sepKey);
      } else {
        sepBox.hidden = true;
      }
      drawBTree($('#sbDualL'), frame.leftTree, { focusKeys: frame.leftKeys || [], levelH: 70, keyW: 36, emptyText: '（空）' });
      drawBTree($('#sbDualR'), frame.rightTree, { levelH: 70, keyW: 36, emptyText: '（空）' });
    } else {
      svgMain.hidden = false;
      dualWrap.hidden = true;
      const drawRoot = frame ? frame.tree : state.sbTree.root;
      const focusNodeIds = frame ? frame.focusNodeIds : state.sbFocus.nodeIds;
      const focusKeys = frame ? frame.focusKeys : state.sbFocus.keys;
      const annotations = frame ? frame.annotations : state.sbFocus.annotations;
      drawBTree(svgMain, drawRoot, {
        focusNodeIds,
        focusKeys,
        annotations,
        levelH: 76,
        keyW: n > 24 ? 32 : 36,
        emptyText: '空 B 树，输入整数插入或点「预设例树」',
        onNodeClick: id => {
          if (!isFinalFrame) return;
          (function find(nd) {
            if (!nd) return;
            if (nd.id === id && nd.keys.length) {
              state.sbTrace = null;
              $('#sbKey').value = String(nd.keys[0]);
              state.sbFocus = { nodeIds: [id], keys: nd.keys.slice(), annotations: { [id]: `共 ${nd.keys.length} 键` } };
              renderSandbox(`已选中结点 [${nd.keys.join(', ')}]，输入框已填入 ${nd.keys[0]}。`);
              return;
            }
            nd.children.forEach(find);
          })(state.sbTree.root);
        }
      });
    }

    const stepBar = $('#sbStepBar');
    if (tr && tr.frames.length > 1) {
      stepBar.hidden = false;
      $('#sbStepDots').innerHTML = microDotsHtml(tr.idx, tr.frames.length);
      $('#sbStepBack').disabled = tr.idx <= 0;
      $('#sbStepNext').disabled = tr.idx >= tr.frames.length - 1;
      $('#sbStepNext').textContent = tr.idx < tr.frames.length - 1 ? `下一步 (${tr.idx + 1}/${tr.frames.length})` : '已到终态 ✓';
      $('#sbStepFast').disabled = tr.idx >= tr.frames.length - 1;
    } else {
      stepBar.hidden = true;
    }

    renderAudit($('#auditBook'), auditBTree(state.sbTree.root, state.sbM));
    $('#sbUndo').disabled = state.sbHist.length === 0;
    const shownMsg = msg !== undefined ? msg : (frame ? frame.msg : undefined);
    if (shownMsg !== undefined) {
      const mEl = $('#sbMsg');
      mEl.textContent = shownMsg;
      mEl.classList.toggle('err', isErr);
    }
  }

  function renderScreen() {
    clearActiveTimers();
    $('#btnPrev').hidden = state.screen === 0;
    $('#btnNextLabel').textContent = state.screen === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    const fns = [
      renderS1, renderS2, renderS3,
      renderS4, renderS5, renderS6,
      renderS7, renderS8, renderS9,
      renderS10Intro, renderS10Ins, renderS10Del,
      renderS11Batch, renderS11ZipSplit, renderS11ZipJoin,
      renderS12, renderS13, renderS14
    ];
    fns[state.screen]();
    shell.updateProgress('story', state.screen);
  }

  function setMode(m) {
    state.mode = m;
    clearActiveTimers();
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') { mount.innerHTML = ''; renderScreen(); }
    else { renderSandbox(); shell.updateProgress('sandbox', state.screen); }
  }

  const shell = global.SiteShell.mountChapter({
    id: '03',
    shortTitle: 'B 树',
    screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => { state.screen = Math.max(0, Math.min(SCREENS.length - 1, i)); setMode('story'); },
    onRestart: () => {
      clearActiveTimers();
      benchChart = null;
      state.screen = 0;
      state.s1Exp = 7; state.s1M = 1000;
      state.s2M = 4; state.s2PickId = null;
      state.s3Target = 65; state.s3Step = 0;
      state.s4Step = 0; state.s5Step = 0; state.s6Step = 0;
      state.s7Mode = 'succ'; state.s7Step = 0;
      state.s8Step = 0;
      state.s9Tab = 'shrink'; state.s9Step = 0;
      state.s10View = 'why'; state.s10InsStep = 0; state.s10DelStep = 0;
      state.s11BatchN = 15; state.s11Layer = 0; state.s11SplitStep = 0; state.s11JoinStep = 0;
      state.s12Limit = 1000; state.s12Cmp = 'b16';
      state.s13M = 5; state.s13H = 3;
      setMode('story');
    },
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

  /* 沙盒交互绑定 */
  document.querySelectorAll('[data-sbplay]').forEach(b => {
    b.onclick = () => {
      state.sbPlayMode = b.dataset.sbplay;
      if (state.sbPlayMode === 'fast' && state.sbTrace) {
        state.sbTrace.idx = state.sbTrace.frames.length - 1;
      }
      renderSandbox(`演示节奏已切为「${state.sbPlayMode === 'step' ? '单步演示（插/删/区间删均逐帧慢放）' : '一步到位（仍可点 ← 上一步回看过程）'}」。`);
    };
  });

  $('#sbStepBack').onclick = () => {
    if (state.sbTrace && state.sbTrace.idx > 0) { state.sbTrace.idx--; renderSandbox(); }
  };
  $('#sbStepNext').onclick = () => {
    if (state.sbTrace && state.sbTrace.idx < state.sbTrace.frames.length - 1) { state.sbTrace.idx++; renderSandbox(); }
  };
  $('#sbStepFast').onclick = () => {
    if (state.sbTrace) { state.sbTrace.idx = state.sbTrace.frames.length - 1; renderSandbox(); }
  };

  document.querySelectorAll('[data-sbm]').forEach(b => {
    b.onclick = () => {
      const nextM = Number(b.dataset.sbm);
      if (nextM === state.sbM) return;
      pushHist();
      state.sbTrace = null;
      state.sbM = nextM;
      if (nextM !== 4 && state.sbEng === 'td4') state.sbEng = 'std';
      const existing = inorderKeys(state.sbTree.root);
      state.sbTree = existing.length
        ? new BTreeCore(nextM, buildBatchBTree(existing, nextM).root)
        : new BTreeCore(nextM, null);
      state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
      renderSandbox(`已切换为 m = ${nextM} 阶 B 树${nextM !== 4 ? '（已自动使用标准自底向上引擎）' : ''}${existing.length ? '' : '（当前为空树，可点「预设例树」载入）'}。`);
    };
  });

  document.querySelectorAll('[data-eng]').forEach(b => {
    b.onclick = () => {
      const nextEng = b.dataset.eng;
      if (nextEng === state.sbEng) return;
      pushHist();
      state.sbTrace = null;
      state.sbEng = nextEng;
      if (nextEng === 'td4' && state.sbM !== 4) {
        state.sbM = 4;
        const existing = inorderKeys(state.sbTree.root);
        state.sbTree = existing.length
          ? new BTreeCore(4, buildBatchBTree(existing, 4).root)
          : new BTreeCore(4, null);
      }
      state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
      renderSandbox(`已切换为「${nextEng === 'td4' ? '4 阶无回溯（预分裂/预合并）' : '标准自底向上'}」引擎。`);
    };
  });

  $('#sbIns').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    pushHist();
    if (state.sbEng === 'td4') {
      const res = insertTopDown4(state.sbTree.root, k, true);
      if (!res.ok) { state.sbHist.pop(); return renderSandbox(`${k} 已存在。`, true); }
      state.sbTree.root = res.root;
      state.sbFocus = { nodeIds: res.focusNodeId ? [res.focusNodeId] : [], keys: [k], annotations: {} };
      startSandboxTrace(res.trace, `无回溯插入 ${k} 完成（预分裂 ${res.splits} 次）。`);
    } else {
      const res = state.sbTree.insert(k, true);
      if (!res.ok) { state.sbHist.pop(); return renderSandbox(`${k} 已存在。`, true); }
      state.sbFocus = { nodeIds: res.pathNodeIds, keys: res.focusKeys, annotations: {} };
      startSandboxTrace(res.trace, `已插入 ${k}（分裂 ${res.splits} 次${res.grew ? '，根分裂树高 +1' : ''}）。`);
    }
  };

  $('#sbDel').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    pushHist();
    if (state.sbEng === 'td4') {
      const res = deleteTopDown4(state.sbTree.root, k, true);
      if (!res.ok) { state.sbHist.pop(); return renderSandbox(`未找到键值 ${k}。`, true); }
      state.sbTree.root = res.root;
      state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
      startSandboxTrace(res.trace, `无回溯删除 ${k} 完成（预借 ${res.borrows} 次，预合并 ${res.merges} 次${res.shrunk ? '，树高 −1' : ''}）。`);
    } else {
      const res = state.sbTree.delete(k, true);
      if (!res.ok) { state.sbHist.pop(); return renderSandbox(`未找到键值 ${k}。`, true); }
      state.sbFocus = { nodeIds: res.focusNodeIds, keys: res.replacedWith !== null ? [res.replacedWith] : [], annotations: {} };
      startSandboxTrace(res.trace, `已删除 ${k}（借键 ${res.borrows} 次，合并 ${res.merges} 次${res.shrunk ? '，根缩减树高 −1' : ''}）。`);
    }
  };

  $('#sbFind').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    state.sbTrace = null;
    const res = state.sbTree.search(k);
    const ann = {};
    res.pathNodeIds.forEach((id, i) => { ann[id] = `块 #${i + 1}`; });
    state.sbFocus = { nodeIds: res.pathNodeIds, keys: res.found ? [k] : [], annotations: ann };
    const cmpDetail = res.steps.map(s => `[${s.cmpLog.join(', ')}]`).join(' → ');
    renderSandbox(
      res.found
        ? `命中 ${k}：读块 ${res.pathNodeIds.length} 次，内存二分 ${res.comparisons} 次（${cmpDetail}）。`
        : `未找到 ${k}：读块 ${res.pathNodeIds.length} 次，比较 ${res.comparisons} 次停于叶块（${cmpDetail}）。`,
      !res.found
    );
  };

  $('#sbRangeDel').onclick = () => {
    const pL = parseStrictInt($('#sbL').value), pR = parseStrictInt($('#sbR').value);
    if (!pL.ok || !pR.ok || pL.val > pR.val) return renderSandbox('请输入合法整数区间 L ≤ R（-999 ~ 9999）。', true);
    if (!state.sbTree.root) return renderSandbox('当前为空树，请先载入预设例树或插入键值。', true);
    pushHist();
    const beforeSnap = cloneTree(state.sbTree.root, true);
    const res = zipperRangeDelete(state.sbTree.root, state.sbM, pL.val, pR.val);
    state.sbTree.root = res.root;
    state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
    if (res.totalDeletedCount === 0) {
      state.sbTrace = null;
      return renderSandbox(`区间 [${res.L}, ${res.R}] 内无任何键，树结构未变化。`);
    }
    const frames = buildZipperTraceFrames(beforeSnap, res);
    startSandboxTrace(frames, `拉链删除 [${res.L}, ${res.R}]：共删 ${res.totalDeletedCount} 键，摘除 ${res.prunedSubtreeCount} 棵内部子树。`);
  };

  $('#sbPreset').onclick = () => {
    pushHist();
    state.sbTrace = null;
    state.sbTree = makePresetTree(state.sbM);
    state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
    renderSandbox(`已载入 m = ${state.sbM} 预设例树。`);
  };

  $('#sbBulk').onclick = () => {
    pushHist();
    state.sbTrace = null;
    const keys = Array.from({ length: 18 }, (_, i) => (i + 1) * 5);
    state.sbTree = new BTreeCore(state.sbM, buildBatchBTree(keys, state.sbM).root);
    state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
    renderSandbox(`已按隔 t 抽 1 批量建出 18 键合法 ${state.sbM} 阶 B 树（O(n)）。`);
  };

  $('#sbRand').onclick = () => {
    pushHist();
    state.sbTrace = null;
    let added = 0, guard = 0;
    const used = new Set(inorderKeys(state.sbTree.root));
    while (added < 5 && guard < 120) {
      guard++;
      const k = 1 + Math.floor(Math.random() * 99);
      if (used.has(k)) continue;
      used.add(k);
      if (state.sbEng === 'td4') {
        const res = insertTopDown4(state.sbTree.root, k);
        if (res.ok) { state.sbTree.root = res.root; added++; }
      } else if (state.sbTree.insert(k).ok) added++;
    }
    state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
    renderSandbox(`已随机插入 ${added} 个新键。`);
  };

  $('#sbUndo').onclick = () => {
    if (!state.sbHist.length) return;
    state.sbTrace = null;
    const prev = state.sbHist.pop();
    state.sbM = prev.m; state.sbEng = prev.eng;
    state.sbTree = new BTreeCore(prev.m, prev.root);
    state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
    renderSandbox('已撤销。');
  };

  $('#sbClear').onclick = () => {
    pushHist();
    state.sbTrace = null;
    state.sbTree.root = null;
    state.sbFocus = { nodeIds: [], keys: [], annotations: {} };
    renderSandbox('已清空。');
  };

  renderScreen();
})(typeof window !== 'undefined' ? window : globalThis);
