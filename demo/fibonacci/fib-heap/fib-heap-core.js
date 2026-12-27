/* ==========================================================================
   FibCore — 严格按课程 PPT / CLRS 第 19 章实现的真实斐波那契堆与内部审计模块
   - 底层表示：真实循环双向链表（left / right / parent / child / degree / mark）
   - 支持全部 7 操作：Make-Heap, Insert, Minimum, Extract-Min, Union, Decrease-Key, Delete
   - 完整 5 项内部结构审计：循环双向链表、父子指针与度数、最小堆序、H.min、D(n) 上界
   ========================================================================== */
(function (global) {
  'use strict';

  const PHI = (1 + Math.sqrt(5)) / 2;

  function maxAllowedDegree(n) {
    if (n <= 1) return 0;
    return Math.floor(Math.log(n) / Math.log(PHI) + 1e-9);
  }

  class FibNode {
    constructor(id, key) {
      this.id = id;
      this.key = key;
      this.degree = 0;
      this.mark = false;
      this.parent = null;
      this.child = null;
      this.left = this;
      this.right = this;
    }
  }

  /** 将节点 x 插入到以 head 为代表元的循环双向链表（插在 head 左侧，即表尾） */
  function listInsertBefore(head, x) {
    if (!head) {
      x.left = x;
      x.right = x;
      return x;
    }
    const left = head.left;
    left.right = x;
    x.left = left;
    x.right = head;
    head.left = x;
    return head;
  }

  /** 从循环双向链表中摘除节点 x，返回新的代表元（若只剩自己则返回 null） */
  function listRemove(head, x) {
    if (x.right === x) {
      return null;
    }
    x.left.right = x.right;
    x.right.left = x.left;
    const nextHead = head === x ? x.right : head;
    x.left = x;
    x.right = x;
    return nextHead;
  }

  /** 遍历循环双向链表返回节点数组（带上限防异常死循环） */
  function listToArray(head, limit = 200000) {
    if (!head) return [];
    const arr = [];
    let cur = head;
    let guard = 0;
    do {
      arr.push(cur);
      cur = cur.right;
      guard++;
      if (guard > limit) throw new Error('循环双向链表遍历超出安全上限，可能存在断环');
    } while (cur !== head);
    return arr;
  }

  /** O(1) 拼接两个循环双向链表 */
  function listConcat(a, b) {
    if (!a) return b;
    if (!b) return a;
    const aLeft = a.left;
    const bLeft = b.left;
    aLeft.right = b;
    b.left = aLeft;
    bLeft.right = a;
    a.left = bLeft;
    return a;
  }

  class FibonacciHeap {
    constructor() {
      this.min = null;
      this.rootHead = null; // 稳定顺序的根表头（使展示顺序可预测且仍是循环双向链表）
      this.n = 0;
      this.rootCount = 0;
      this.markCount = 0;
      this.nextNodeId = 1;
      this.nodeMap = new Map(); // 仅用于按 id 模拟持有 O(1) 句柄
    }

    potential() {
      return this.rootCount + 2 * this.markCount;
    }

    stats() {
      return {
        n: this.n,
        t: this.rootCount,
        m: this.markCount,
        phi: this.potential(),
        minKey: this.min ? this.min.key : null
      };
    }

    /** 1. Make-Heap */
    static makeHeap() {
      return new FibonacciHeap();
    }

    /** 2. Minimum(H) — O(1) */
    minimum() {
      return this.min;
    }

    /** 3. Insert(H, x) — O(1) */
    insert(key, fixedId = null) {
      const beforePhi = this.potential();
      const id = fixedId !== null ? fixedId : this.nextNodeId++;
      if (id >= this.nextNodeId) this.nextNodeId = id + 1;
      const x = new FibNode(id, key);
      this.rootHead = listInsertBefore(this.rootHead, x);
      if (!this.min || x.key < this.min.key) this.min = x;
      this.n++;
      this.rootCount++;
      this.nodeMap.set(x.id, x);
      const afterPhi = this.potential();
      return {
        op: 'insert',
        node: x,
        actual: 1,
        beforePhi,
        afterPhi,
        deltaPhi: afterPhi - beforePhi,
        amortized: 1 + (afterPhi - beforePhi),
        detail: `直接将 ${key} 放进根表`
      };
    }

    /** 4. Union(H1, H2) — O(1) 拼接两条根表 */
    static union(h1, h2) {
      const out = new FibonacciHeap();
      const beforePhi = h1.potential() + h2.potential();
      out.rootHead = listConcat(h1.rootHead, h2.rootHead);
      if (!h1.min) out.min = h2.min;
      else if (!h2.min) out.min = h1.min;
      else out.min = h2.min.key < h1.min.key ? h2.min : h1.min;

      out.n = h1.n + h2.n;
      out.rootCount = h1.rootCount + h2.rootCount;
      out.markCount = h1.markCount + h2.markCount;
      out.nextNodeId = Math.max(h1.nextNodeId, h2.nextNodeId);
      for (const [id, node] of h1.nodeMap) out.nodeMap.set(id, node);
      for (const [id, node] of h2.nodeMap) out.nodeMap.set(id, node);

      // 避免原堆再被误改
      h1.min = h1.rootHead = null; h1.n = h1.rootCount = h1.markCount = 0; h1.nodeMap.clear();
      h2.min = h2.rootHead = null; h2.n = h2.rootCount = h2.markCount = 0; h2.nodeMap.clear();

      const afterPhi = out.potential();
      return {
        heap: out,
        op: 'union',
        actual: 1,
        beforePhi,
        afterPhi,
        deltaPhi: afterPhi - beforePhi,
        amortized: 1 + (afterPhi - beforePhi),
        detail: `O(1) 拼接两条根表，总结点数 ${out.n}`
      };
    }

    /** FIB-HEAP-LINK(H, y, x): 将根 y 挂到根 x 下面 */
    _link(y, x) {
      this.rootHead = listRemove(this.rootHead, y);
      this.rootCount--;
      y.parent = x;
      x.child = listInsertBefore(x.child, y);
      x.degree++;
      if (y.mark) {
        y.mark = false;
        this.markCount--;
      }
    }

    /** CONSOLIDATE(H): 按 PPT 度数桶数组 A[0..D(n)] 两两合并同度根 */
    _consolidate(recordSteps = false) {
      const bound = Math.max(6, maxAllowedDegree(Math.max(2, this.n)) + 4);
      const A = new Array(bound).fill(null);
      const roots = listToArray(this.rootHead);
      let links = 0;
      const steps = [];

      for (let w of roots) {
        let x = w;
        let d = x.degree;
        while (d >= A.length) A.push(null);

        if (recordSteps && A[d] === null) {
          steps.push({ type: 'place', degree: d, rootKey: x.key, rootId: x.id });
        }
        while (A[d] !== null) {
          let y = A[d];
          if (x.key > y.key) {
            const tmp = x; x = y; y = tmp;
          }
          if (recordSteps) {
            steps.push({
              type: 'link',
              degree: d,
              parentKey: x.key,
              parentId: x.id,
              childKey: y.key,
              childId: y.id,
              newDegree: d + 1
            });
          }
          this._link(y, x);
          links++;
          A[d] = null;
          d++;
          while (d >= A.length) A.push(null);
        }
        A[d] = x;
      }

      // 从度数桶按度数升序重建根表并更新 H.min
      this.rootHead = null;
      this.min = null;
      this.rootCount = 0;
      let scans = 0;
      for (let i = 0; i < A.length; i++) {
        if (A[i] !== null) {
          const r = A[i];
          r.left = r; r.right = r;
          this.rootHead = listInsertBefore(this.rootHead, r);
          this.rootCount++;
          scans++;
          if (!this.min || r.key < this.min.key) this.min = r;
        }
      }
      return { links, scans, steps };
    }

    /** 5. Extract-Min(H) */
    extractMin(opts = {}) {
      const beforePhi = this.potential();
      const z = this.min;
      if (!z) {
        return {
          op: 'extractMin',
          removed: null,
          actual: 1,
          beforePhi,
          afterPhi: beforePhi,
          deltaPhi: 0,
          amortized: 1,
          links: 0,
          promoted: 0,
          scans: 0,
          steps: [],
          detail: '空堆，无可取出元素'
        };
      }

      const children = listToArray(z.child);
      const promoted = children.length;
      z.child = null;
      z.degree = 0;

      // 将 z 的孩子全部提升到根表（升为根时清除标记，势能 Δm ≤ 0）
      for (const ch of children) {
        ch.parent = null;
        ch.left = ch; ch.right = ch;
        if (ch.mark) {
          ch.mark = false;
          this.markCount--;
        }
        this.rootHead = listInsertBefore(this.rootHead, ch);
        this.rootCount++;
      }

      // 从根表移除 z
      this.rootHead = listRemove(this.rootHead, z);
      this.rootCount--;
      this.n--;
      this.nodeMap.delete(z.id);

      let links = 0;
      let scans = 0;
      let steps = [];
      if (this.rootHead === null) {
        this.min = null;
      } else {
        const res = this._consolidate(!!opts.recordSteps);
        links = res.links;
        scans = res.scans;
        steps = res.steps;
      }

      const afterPhi = this.potential();
      const actual = 1 + promoted + links + scans;
      const deltaPhi = afterPhi - beforePhi;
      return {
        op: 'extractMin',
        removed: z,
        actual,
        beforePhi,
        afterPhi,
        deltaPhi,
        amortized: actual + deltaPhi,
        links,
        promoted,
        scans,
        steps,
        detail: `移出最小根 ${z.key}，提升 ${promoted} 个孩子，合并 ${links} 次，整理后剩 ${scans} 个根`
      };
    }

    /** CUT(H, x, y): 将 x 从父结点 y 剪下放到根表 */
    _cut(x, y) {
      y.child = listRemove(y.child, x);
      y.degree--;
      x.parent = null;
      x.left = x; x.right = x;
      if (x.mark) {
        x.mark = false;
        this.markCount--;
      }
      this.rootHead = listInsertBefore(this.rootHead, x);
      this.rootCount++;
    }

    /** CASCADING-CUT(H, y) */
    _cascadingCut(y, cutNodes, markedNodes) {
      let cur = y;
      let cuts = 0;
      while (cur && cur.parent !== null) {
        const z = cur.parent;
        if (!cur.mark) {
          cur.mark = true;
          this.markCount++;
          markedNodes.push(cur);
          break;
        } else {
          this._cut(cur, z);
          cutNodes.push(cur);
          cuts++;
          cur = z;
        }
      }
      return cuts;
    }

    /** 6. Decrease-Key(H, x, k) — 支持 disableMark 仅用于教学演示“放任乱剪把树剪秃” */
    decreaseKey(nodeOrId, newKey, opts = {}) {
      const x = typeof nodeOrId === 'number' ? this.nodeMap.get(nodeOrId) : nodeOrId;
      if (!x) throw new Error('未找到指定结点');
      if (newKey > x.key) throw new Error(`新键值 ${newKey} 不能大于当前键值 ${x.key}`);

      const beforePhi = this.potential();
      const oldKey = x.key;
      x.key = newKey;
      const y = x.parent;
      const cutNodes = [];
      const markedNodes = [];
      let cuts = 0;

      if (y !== null && x.key < y.key) {
        this._cut(x, y);
        cutNodes.push(x);
        cuts = 1;
        if (!opts.disableMark) {
          cuts += this._cascadingCut(y, cutNodes, markedNodes);
        }
      }
      if (!this.min || x.key < this.min.key) {
        this.min = x;
      }

      const afterPhi = this.potential();
      const actual = 1 + cuts;
      const deltaPhi = afterPhi - beforePhi;
      const detail = cuts === 0
        ? `将 ${oldKey} 降到 ${newKey}，未破坏父子堆序，无需剪切`
        : cuts === 1
          ? `将 ${oldKey} 降到 ${newKey}，剪下 1 棵子树${markedNodes.length ? `，父结点 ${markedNodes[0].key} 标橙点` : ''}`
          : `将 ${oldKey} 降到 ${newKey}，触发级联剪切共 ${cuts} 刀`;

      return {
        op: 'decreaseKey',
        node: x,
        oldKey,
        newKey,
        cuts,
        cutNodes,
        markedNodes,
        actual,
        beforePhi,
        afterPhi,
        deltaPhi,
        amortized: actual + deltaPhi,
        detail
      };
    }

    /** 7. Delete(H, x) = Decrease-Key(H, x, -∞) + Extract-Min(H) */
    deleteNode(nodeOrId) {
      const x = typeof nodeOrId === 'number' ? this.nodeMap.get(nodeOrId) : nodeOrId;
      if (!x) throw new Error('未找到指定结点');
      const beforePhi = this.potential();
      const oldKey = x.key;
      const dec = this.decreaseKey(x, -Infinity);
      const ext = this.extractMin();
      const afterPhi = this.potential();
      const actual = dec.actual + ext.actual;
      const deltaPhi = afterPhi - beforePhi;
      return {
        op: 'delete',
        removedKey: oldKey,
        cuts: dec.cuts,
        links: ext.links,
        actual,
        beforePhi,
        afterPhi,
        deltaPhi,
        amortized: actual + deltaPhi,
        detail: `删除 ${oldKey}：先降键到 -∞（剪 ${dec.cuts} 刀），再取出最小并合并 ${ext.links} 次`
      };
    }

    /** 深拷贝整个堆（用于撤销与教学快照） */
    clone() {
      const copy = new FibonacciHeap();
      copy.n = this.n;
      copy.rootCount = this.rootCount;
      copy.markCount = this.markCount;
      copy.nextNodeId = this.nextNodeId;
      if (!this.rootHead) return copy;

      const cloneList = (head, parentCopy) => {
        if (!head) return null;
        const arr = listToArray(head);
        let newHead = null;
        for (const orig of arr) {
          const nd = new FibNode(orig.id, orig.key);
          nd.degree = orig.degree;
          nd.mark = orig.mark;
          nd.parent = parentCopy;
          copy.nodeMap.set(nd.id, nd);
          if (orig === this.min) copy.min = nd;
          nd.child = cloneList(orig.child, nd);
          newHead = listInsertBefore(newHead, nd);
        }
        return newHead;
      };

      copy.rootHead = cloneList(this.rootHead, null);
      return copy;
    }

    /** 导出供 InkKit.layoutForest 渲染的树列表 */
    toForest() {
      const roots = listToArray(this.rootHead);
      const build = (node) => ({
        id: node.id,
        key: node.key,
        mark: node.mark,
        degree: node.degree,
        isMin: node === this.min,
        isRoot: node.parent === null,
        children: listToArray(node.child).map(build)
      });
      return roots.map(build);
    }

    /** 返回当前堆中所有节点的最大度数 */
    currentMaxDegree() {
      let maxD = 0;
      for (const nd of this.nodeMap.values()) {
        if (nd.degree > maxD) maxD = nd.degree;
      }
      return maxD;
    }
  }

  /* ------------------------------------------------------------------------
     完整 5 项内部结构审计模块（对应课程 PPT 第 7 页 & 大作业要求第 2 条）
     ------------------------------------------------------------------------ */
  function auditHeap(heap, opts = {}) {
    const checks = [];
    const visited = new Set();
    let listOk = true;
    let listMsg = '根表与全部孩子循环双向链表闭环互逆';
    let parentDegOk = true;
    let parentDegMsg = '父子指针、度数与总结点数完全一致';
    let heapOrderOk = true;
    let heapOrderMsg = '所有非根结点均满足 x.key ≥ x.parent.key';
    let minOk = true;
    let minMsg = '';
    let degreeBoundOk = true;
    let degreeBoundMsg = '';

    let countedMarks = 0;
    let countedRoots = 0;
    let maxDeg = 0;
    let minSeen = null;
    let minFoundInRoots = false;

    function verifyRing(head, expectedParent) {
      if (!head) return [];
      const arr = [];
      let cur = head;
      let guard = 0;
      const limit = Math.max(20, heap.n + 10);
      do {
        if (!cur || !cur.right || !cur.left) {
          listOk = false;
          listMsg = '检测到空左右指针';
          return arr;
        }
        if (cur.right.left !== cur || cur.left.right !== cur) {
          listOk = false;
          listMsg = `结点 ${cur.key} 的左右互逆指针不一致`;
          return arr;
        }
        if (visited.has(cur)) {
          listOk = false;
          listMsg = `结点 ${cur.key} 被重复引用或存在环污染`;
          return arr;
        }
        visited.add(cur);
        arr.push(cur);

        if (cur.parent !== expectedParent) {
          parentDegOk = false;
          parentDegMsg = `结点 ${cur.key} 的父指针不匹配`;
        }
        if (expectedParent !== null && cur.key < expectedParent.key) {
          heapOrderOk = false;
          heapOrderMsg = `违背最小堆序：子结点 ${cur.key} < 父结点 ${expectedParent.key}`;
        }
        if (cur.mark) countedMarks++;
        if (cur.degree > maxDeg) maxDeg = cur.degree;
        if (!minSeen || cur.key < minSeen.key) minSeen = cur;

        cur = cur.right;
        guard++;
        if (guard > limit) {
          listOk = false;
          listMsg = '链表未能在合法步数内闭环';
          return arr;
        }
      } while (cur !== head);

      for (const nd of arr) {
        const chArr = verifyRing(nd.child, nd);
        if (chArr.length !== nd.degree) {
          parentDegOk = false;
          parentDegMsg = `结点 ${nd.key} 记录度数为 ${nd.degree}，实际孩子数为 ${chArr.length}`;
        }
      }
      return arr;
    }

    const rootArr = verifyRing(heap.rootHead, null);
    countedRoots = rootArr.length;
    for (const r of rootArr) {
      if (r === heap.min) minFoundInRoots = true;
    }

    if (visited.size !== heap.n) {
      parentDegOk = false;
      parentDegMsg = `记录结点数 H.n=${heap.n}，遍历实得 ${visited.size}`;
    }

    if (heap.n === 0) {
      if (heap.min !== null || countedRoots !== 0 || countedMarks !== 0) {
        minOk = false;
        minMsg = '空堆但 min 或计数非零';
      } else {
        minMsg = '空堆：H.min = NIL，Φ = 0';
      }
    } else {
      if (!minFoundInRoots || !heap.min) {
        minOk = false;
        minMsg = 'H.min 未指向根表中的有效结点';
      } else if (heap.min.key > minSeen.key) {
        minOk = false;
        minMsg = `H.min=${heap.min.key} 并非全局最小值 ${minSeen.key}`;
      } else if (countedRoots !== heap.rootCount || countedMarks !== heap.markCount) {
        minOk = false;
        minMsg = `势能统计失配：实测 t=${countedRoots}, m=${countedMarks}`;
      } else {
        const tStr = countedRoots.toLocaleString('zh-CN');
        const mStr = countedMarks.toLocaleString('zh-CN');
        const phiStr = (countedRoots + 2 * countedMarks).toLocaleString('zh-CN');
        minMsg = `H.min = ${heap.min.key} 确为全局最小，复算 <span class="nowrap">Φ = ${tStr} + 2×${mStr} = ${phiStr}</span>`;
      }
    }

    const bound = maxAllowedDegree(heap.n);
    const nFmt = heap.n.toLocaleString('zh-CN');
    if (!opts.allowUnbounded && maxDeg > bound) {
      degreeBoundOk = false;
      degreeBoundMsg = `实测最大度数 ${maxDeg} 超出理论上限 ⌊log<sub>φ</sub>(${nFmt})⌋ = ${bound}`;
    } else if (opts.allowUnbounded && maxDeg > bound) {
      degreeBoundOk = false;
      degreeBoundMsg = `教学反例触发违规：最大度数 ${maxDeg} 已突破 ⌊log<sub>φ</sub>(${nFmt})⌋ = ${bound}`;
    } else {
      degreeBoundMsg = `实测最大度数 ${maxDeg} ≤ 理论上限 ⌊log<sub>φ</sub>(${nFmt})⌋ = ${bound}`;
    }

    // 若刚执行过 Consolidate，再额外核对各根度数互异
    if (opts.checkDistinctDegrees) {
      const seenDeg = new Set();
      for (const r of rootArr) {
        if (seenDeg.has(r.degree)) {
          degreeBoundOk = false;
          degreeBoundMsg = `整理后根表仍存在重复度数 ${r.degree}`;
          break;
        }
        seenDeg.add(r.degree);
      }
    }

    checks.push(
      { id: 'ring', name: '1. 循环双向链表', ok: listOk, detail: listMsg },
      { id: 'parent', name: '2. 父子指针与度数', ok: parentDegOk, detail: parentDegMsg },
      { id: 'order', name: '3. 最小堆序性质', ok: heapOrderOk, detail: heapOrderMsg },
      { id: 'min', name: '4. H.min 与势能复算', ok: minOk, detail: minMsg },
      { id: 'degree', name: '5. 最大度数 D(n) 上界', ok: degreeBoundOk, detail: degreeBoundMsg }
    );

    const ok = checks.every(c => c.ok);
    return {
      ok,
      n: heap.n,
      t: countedRoots,
      m: countedMarks,
      phi: countedRoots + 2 * countedMarks,
      maxDeg,
      bound,
      checks,
      summary: ok
        ? `5/5 项审计通过 · n=${heap.n.toLocaleString('zh-CN')}, D≤${bound}, Φ=${(countedRoots + 2 * countedMarks).toLocaleString('zh-CN')}`
        : `审计告警：${checks.filter(c => !c.ok).map(c => c.name).join('、')}`
    };
  }

  /** 快速构造教学专用的 8 结点标准 B3 树（根 3，与屏 4 度数桶合并结果 100% 同一结构） */
  function buildStoryTreeB3() {
    const h = FibonacciHeap.makeHeap();
    const keys = [1, 3, 9, 12, 20, 14, 21, 26, 37];
    keys.forEach((k, i) => h.insert(k, i + 1));
    h.extractMin();
    return h;
  }

  global.FibCore = {
    PHI,
    maxAllowedDegree,
    FibNode,
    FibonacciHeap,
    auditHeap,
    buildStoryTreeB3
  };
})(window);
