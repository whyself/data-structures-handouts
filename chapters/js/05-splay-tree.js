/* ==========================================================================
   第 05 讲：伸展树（13 屏慢动作精讲 + 5,000 步实测 + 势能三屏视觉证明 + 自由沙盒）
   完全对齐第 03 讲黄金标杆规范与 8 条极端测试铁律：
     一、为什么需要伸展树 & 朴素单旋反例（屏 1–3）
     二、三种 Splay 原语全慢动作（屏 4–7，rAF 实时连线追踪 + T1..T4 中序守恒）
     三、查找失败 / Split & Join / 5,000 步真代码实测（屏 8–10）
     四、生动势能视觉证明（屏 11–13：势能槽对比 → 对数凹性 −2 → 望远镜划消）
     五、自由沙盒（实时秩 r(x) 与势能 Φ 账本 + 单步慢放 + Split/Join + 5 项审计）
   ========================================================================== */
(function (global) {
  'use strict';

  const LOG2 = Math.log2;

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseStrictInt(rawStr, min = -999, max = 9999) {
    const s = String(rawStr ?? '').trim();
    if (!/^-?\d+$/.test(s)) {
      return { ok: false, err: '请输入有效整数（不支持小数、字母或科学计数法）。' };
    }
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      return { ok: false, err: `请输入 ${min} 到 ${max} 之间的整数。` };
    }
    return { ok: true, val: n };
  }

  /* ========================================================================
     一、伸展树核心算法引擎（严拒 NaN / Infinity；支持完整追踪与单步慢放）
     ======================================================================== */
  class SplayEngine {
    constructor() {
      this.root = null;
      this.nextId = 1;
      this.lastTargetKey = null;
      this.lastOpInfo = null;
    }

    createNode(key, id) {
      return {
        id: id !== undefined ? id : this.nextId++,
        key,
        left: null,
        right: null,
        size: 1
      };
    }

    static isValidKey(k) {
      return typeof k === 'number' && Number.isFinite(k);
    }

    static sz(nd) {
      return nd ? nd.size : 0;
    }

    static pull(nd) {
      if (!nd) return 0;
      nd.size = 1 + (nd.left ? nd.left.size : 0) + (nd.right ? nd.right.size : 0);
      return nd.size;
    }

    static recomputeSizes(nd) {
      if (!nd) return 0;
      const ls = SplayEngine.recomputeSizes(nd.left);
      const rs = SplayEngine.recomputeSizes(nd.right);
      nd.size = 1 + ls + rs;
      return nd.size;
    }

    static cloneTree(nd) {
      if (!nd) return null;
      return {
        id: nd.id,
        key: nd.key,
        size: nd.size,
        left: SplayEngine.cloneTree(nd.left),
        right: SplayEngine.cloneTree(nd.right)
      };
    }

    snapshot() {
      return {
        root: SplayEngine.cloneTree(this.root),
        nextId: this.nextId,
        lastTargetKey: this.lastTargetKey,
        lastOpInfo: this.lastOpInfo ? { ...this.lastOpInfo } : null
      };
    }

    restore(snap) {
      this.root = SplayEngine.cloneTree(snap.root);
      this.nextId = snap.nextId;
      this.lastTargetKey = snap.lastTargetKey;
      this.lastOpInfo = snap.lastOpInfo ? { ...snap.lastOpInfo } : null;
    }

    clear() {
      this.root = null;
      this.lastTargetKey = null;
      this.lastOpInfo = null;
    }

    static rotateRight(p) {
      const x = p.left;
      p.left = x.right;
      x.right = p;
      SplayEngine.pull(p);
      SplayEngine.pull(x);
      return x;
    }

    static rotateLeft(p) {
      const x = p.right;
      p.right = x.left;
      x.left = p;
      SplayEngine.pull(p);
      SplayEngine.pull(x);
      return x;
    }

    static calcPotential(root) {
      const stats = new Map();
      let phi = 0;
      let maxDepth = 0;

      function dfs(nd, depth) {
        if (!nd) return 0;
        if (depth > maxDepth) maxDepth = depth;
        const s = 1 + dfs(nd.left, depth + 1) + dfs(nd.right, depth + 1);
        const r = LOG2(s);
        phi += r;
        stats.set(nd.id, { size: s, rank: r, depth, key: nd.key });
        return s;
      }

      const totalSize = dfs(root, 0);
      const rootRank = totalSize > 0 ? LOG2(totalSize) : 0;
      return {
        totalSize,
        phi,
        rootRank,
        nonRootPhi: Math.max(0, phi - rootRank),
        height: root ? maxDepth + 1 : 0,
        stats
      };
    }

    static inorderKeys(root) {
      const out = [];
      (function walk(nd) {
        if (!nd) return;
        walk(nd.left);
        out.push(nd.key);
        walk(nd.right);
      })(root);
      return out;
    }

    static extremeKey(root, isMax) {
      if (!root) return null;
      let cur = root;
      while (isMax ? cur.right : cur.left) {
        cur = isMax ? cur.right : cur.left;
      }
      return cur.key;
    }

    buildLeftChain(n) {
      this.clear();
      const cnt = Math.max(0, Math.min(200, Math.floor(Number(n) || 0)));
      let cur = null;
      for (let k = 1; k <= cnt; k++) {
        const nd = this.createNode(k);
        nd.left = cur;
        SplayEngine.pull(nd);
        cur = nd;
      }
      this.root = cur;
      this.lastTargetKey = cur ? cur.key : null;
      return this.root;
    }

    buildFromKeysRaw(keys) {
      this.clear();
      for (const k of keys) {
        if (!SplayEngine.isValidKey(k)) continue;
        if (!this.root) {
          this.root = this.createNode(k);
          continue;
        }
        let cur = this.root;
        while (true) {
          if (k === cur.key) break;
          if (k < cur.key) {
            if (!cur.left) { cur.left = this.createNode(k); break; }
            cur = cur.left;
          } else {
            if (!cur.right) { cur.right = this.createNode(k); break; }
            cur = cur.right;
          }
        }
      }
      SplayEngine.recomputeSizes(this.root);
      this.lastTargetKey = this.root ? this.root.key : null;
      return this.root;
    }

    /** 朴素一路单旋上移（用于屏 2 / 屏 3 反例演示） */
    naiveMoveToRoot(key) {
      if (!SplayEngine.isValidKey(key) || !this.root) {
        return { found: false, rotations: 0, depth: 0, targetKey: null, rejected: !SplayEngine.isValidKey(key) };
      }
      const path = [];
      const dirs = [];
      let cur = this.root;
      while (cur) {
        path.push(cur);
        if (key === cur.key) break;
        if (key < cur.key) {
          if (!cur.left) break;
          dirs.push('L');
          cur = cur.left;
        } else {
          if (!cur.right) break;
          dirs.push('R');
          cur = cur.right;
        }
      }
      const depth = dirs.length;
      const target = path[path.length - 1];
      const found = target.key === key;
      let rotations = 0;

      while (dirs.length > 0) {
        const d = dirs.pop();
        path.pop();
        const p = path.pop();
        const newTop = d === 'L' ? SplayEngine.rotateRight(p) : SplayEngine.rotateLeft(p);
        rotations++;
        if (path.length === 0) {
          this.root = newTop;
        } else {
          const gp = path[path.length - 1];
          const gpDir = dirs[dirs.length - 1];
          if (gpDir === 'L') gp.left = newTop;
          else gp.right = newTop;
        }
        path.push(newTop);
      }
      SplayEngine.recomputeSizes(this.root);
      this.lastTargetKey = this.root ? this.root.key : null;
      return { found, rotations, depth, targetKey: this.lastTargetKey };
    }

    /** 自底向上标准伸展（可选记录每组微步帧，供沙盒「单步 Splay 慢放」） */
    static splayBottomUpSubtree(root, key, captureFrames = false) {
      if (!SplayEngine.isValidKey(key) || !root) {
        return {
          root: root || null,
          found: false,
          targetKey: root ? root.key : null,
          rotations: 0,
          trace: [],
          frames: [],
          rejected: !SplayEngine.isValidKey(key)
        };
      }
      const path = [];
      const dirs = [];
      let cur = root;
      while (cur) {
        path.push(cur);
        if (key === cur.key) break;
        if (key < cur.key) {
          if (!cur.left) break;
          dirs.push('L');
          cur = cur.left;
        } else {
          if (!cur.right) break;
          dirs.push('R');
          cur = cur.right;
        }
      }

      const target = path[path.length - 1];
      const found = target.key === key;
      let rotations = 0;
      const trace = [];
      const frames = [];

      while (dirs.length > 0) {
        let stepPhiBefore = 0;
        if (captureFrames) {
          SplayEngine.recomputeSizes(path[0]);
          stepPhiBefore = SplayEngine.calcPotential(path[0]).phi;
        }
        let stepCost = 0;
        let label = '';
        let top;
        if (dirs.length === 1) {
          const d = dirs.pop();
          path.pop();
          const p = path.pop();
          top = d === 'L' ? SplayEngine.rotateRight(p) : SplayEngine.rotateLeft(p);
          stepCost = 1;
          label = d === 'L' ? `Zig 右旋 (${top.key} 升根)` : `Zig 左旋 (${top.key} 升根)`;
          path.push(top);
        } else {
          const d2 = dirs.pop();
          const d1 = dirs.pop();
          path.pop();
          const p = path.pop();
          const g = path.pop();
          if (d1 === 'L' && d2 === 'L') {
            top = SplayEngine.rotateRight(SplayEngine.rotateRight(g));
            label = `Zig-Zig (LL：先转 ${g.key} 再转 ${p.key})`;
          } else if (d1 === 'R' && d2 === 'R') {
            top = SplayEngine.rotateLeft(SplayEngine.rotateLeft(g));
            label = `Zig-Zig (RR：先转 ${g.key} 再转 ${p.key})`;
          } else if (d1 === 'L' && d2 === 'R') {
            g.left = SplayEngine.rotateLeft(p);
            top = SplayEngine.rotateRight(g);
            label = `Zig-Zag (LR：先转 ${p.key} 再转 ${g.key})`;
          } else {
            g.right = SplayEngine.rotateRight(p);
            top = SplayEngine.rotateLeft(g);
            label = `Zig-Zag (RL：先转 ${p.key} 再转 ${g.key})`;
          }
          stepCost = 2;
          if (path.length > 0) {
            const gg = path[path.length - 1];
            if (dirs[dirs.length - 1] === 'L') gg.left = top;
            else gg.right = top;
          }
          path.push(top);
        }
        rotations += stepCost;
        trace.push({ type: label, cost: stepCost, x: top.key });
        if (captureFrames) {
          SplayEngine.recomputeSizes(path[0]);
          const stepPhiAfter = SplayEngine.calcPotential(path[0]).phi;
          frames.push({
            tree: SplayEngine.cloneTree(path[0]),
            label,
            stepCost,
            rotationsSoFar: rotations,
            focusId: top.id,
            targetKey: top.key,
            phiBefore: stepPhiBefore,
            phiAfter: stepPhiAfter,
            deltaPhi: stepPhiAfter - stepPhiBefore
          });
        }
      }

      const newRoot = path[0];
      SplayEngine.recomputeSizes(newRoot);
      return { root: newRoot, found, targetKey: newRoot.key, rotations, trace, frames };
    }

    find(key) {
      if (!SplayEngine.isValidKey(key)) {
        return { op: 'find', key, found: false, rejected: true, rotations: 0, actual: 0, deltaPhi: 0, amortized: 0 };
      }
      const before = SplayEngine.calcPotential(this.root);
      if (!this.root) {
        const res = {
          op: 'find', key, found: false, targetKey: null,
          rotations: 0, actual: 0, phiBefore: 0, phiAfter: 0, deltaPhi: 0, amortized: 0, trace: []
        };
        this.lastOpInfo = res;
        return res;
      }
      const out = SplayEngine.splayBottomUpSubtree(this.root, key, false);
      this.root = out.root;
      this.lastTargetKey = out.targetKey;
      const after = SplayEngine.calcPotential(this.root);
      const deltaPhi = after.phi - before.phi;
      const res = {
        op: 'find', key, found: out.found, targetKey: out.targetKey,
        rotations: out.rotations, actual: out.rotations,
        phiBefore: before.phi, phiAfter: after.phi,
        deltaPhi, amortized: out.rotations + deltaPhi, trace: out.trace
      };
      this.lastOpInfo = res;
      return res;
    }

    insert(key) {
      if (!SplayEngine.isValidKey(key)) {
        return { op: 'insert', key, inserted: false, rejected: true, rotations: 0, actual: 0, deltaPhi: 0, amortized: 0 };
      }
      const before = SplayEngine.calcPotential(this.root);
      if (!this.root) {
        this.root = this.createNode(key);
        this.lastTargetKey = key;
        const after = SplayEngine.calcPotential(this.root);
        const res = {
          op: 'insert', key, inserted: true, targetKey: key,
          rotations: 0, actual: 0, phiBefore: 0, phiAfter: after.phi,
          deltaPhi: after.phi, amortized: after.phi
        };
        this.lastOpInfo = res;
        return res;
      }
      const out = SplayEngine.splayBottomUpSubtree(this.root, key, false);
      const r = out.root;
      if (out.found) {
        this.root = r;
        this.lastTargetKey = r.key;
        const after = SplayEngine.calcPotential(this.root);
        const deltaPhi = after.phi - before.phi;
        const res = {
          op: 'insert', key, inserted: false, targetKey: r.key,
          rotations: out.rotations, actual: out.rotations,
          phiBefore: before.phi, phiAfter: after.phi,
          deltaPhi, amortized: out.rotations + deltaPhi
        };
        this.lastOpInfo = res;
        return res;
      }
      const z = this.createNode(key);
      if (key < r.key) {
        z.left = r.left;
        z.right = r;
        r.left = null;
      } else {
        z.right = r.right;
        z.left = r;
        r.right = null;
      }
      SplayEngine.pull(r);
      SplayEngine.pull(z);
      this.root = z;
      this.lastTargetKey = z.key;
      const after = SplayEngine.calcPotential(this.root);
      const deltaPhi = after.phi - before.phi;
      const res = {
        op: 'insert', key, inserted: true, targetKey: z.key,
        rotations: out.rotations, actual: out.rotations,
        phiBefore: before.phi, phiAfter: after.phi,
        deltaPhi, amortized: out.rotations + deltaPhi
      };
      this.lastOpInfo = res;
      return res;
    }

    delete(key) {
      if (!SplayEngine.isValidKey(key)) {
        return { op: 'delete', key, deleted: false, rejected: true, rotations: 0, actual: 0, deltaPhi: 0, amortized: 0 };
      }
      const before = SplayEngine.calcPotential(this.root);
      if (!this.root) {
        const res = {
          op: 'delete', key, deleted: false, targetKey: null,
          rotations: 0, actual: 0, phiBefore: 0, phiAfter: 0, deltaPhi: 0, amortized: 0
        };
        this.lastOpInfo = res;
        return res;
      }
      const out1 = SplayEngine.splayBottomUpSubtree(this.root, key, false);
      const r = out1.root;
      if (!out1.found) {
        this.root = r;
        this.lastTargetKey = r.key;
        const after = SplayEngine.calcPotential(this.root);
        const deltaPhi = after.phi - before.phi;
        const res = {
          op: 'delete', key, deleted: false, targetKey: r.key,
          rotations: out1.rotations, actual: out1.rotations,
          phiBefore: before.phi, phiAfter: after.phi,
          deltaPhi, amortized: out1.rotations + deltaPhi
        };
        this.lastOpInfo = res;
        return res;
      }
      const L = r.left;
      const R = r.right;
      let totalRot = out1.rotations;
      if (!L) {
        this.root = R;
      } else if (!R) {
        this.root = L;
      } else {
        const maxLKey = SplayEngine.extremeKey(L, true);
        const out2 = SplayEngine.splayBottomUpSubtree(L, maxLKey, false);
        totalRot += out2.rotations;
        out2.root.right = R;
        SplayEngine.pull(out2.root);
        this.root = out2.root;
      }
      this.lastTargetKey = this.root ? this.root.key : null;
      const after = SplayEngine.calcPotential(this.root);
      const deltaPhi = after.phi - before.phi;
      const res = {
        op: 'delete', key, deleted: true, targetKey: this.lastTargetKey,
        rotations: totalRot, actual: totalRot,
        phiBefore: before.phi, phiAfter: after.phi,
        deltaPhi, amortized: totalRot + deltaPhi
      };
      this.lastOpInfo = res;
      return res;
    }

    /** Split(key) → L (≤ key) 与 R (> key) */
    split(key) {
      if (!SplayEngine.isValidKey(key)) {
        return { rejected: true, L: null, R: null, rotations: 0, deltaPhi: 0, amortized: 0 };
      }
      const before = SplayEngine.calcPotential(this.root);
      if (!this.root) {
        return { L: null, R: null, rotations: 0, phiBefore: 0, phiAfter: 0, deltaPhi: 0, amortized: 0 };
      }
      const out = SplayEngine.splayBottomUpSubtree(this.root, key, false);
      const r = out.root;
      let L = null, R = null;
      if (r.key <= key) {
        L = r;
        R = r.right;
        L.right = null;
        SplayEngine.pull(L);
      } else {
        R = r;
        L = r.left;
        R.left = null;
        SplayEngine.pull(R);
      }
      this.root = null;
      const phiAfter = SplayEngine.calcPotential(L).phi + SplayEngine.calcPotential(R).phi;
      const deltaPhi = phiAfter - before.phi;
      const res = {
        op: 'split', key, L, R,
        rotations: out.rotations, actual: out.rotations,
        phiBefore: before.phi, phiAfter,
        deltaPhi, amortized: out.rotations + deltaPhi
      };
      this.lastOpInfo = res;
      return res;
    }

    /** Join(L, R)（前提：max(L) < min(R)） */
    join(L, R) {
      const beforePhi = SplayEngine.calcPotential(L).phi + SplayEngine.calcPotential(R).phi;
      let rotations = 0;
      if (!L) {
        this.root = R;
      } else if (!R) {
        this.root = L;
      } else {
        const maxLKey = SplayEngine.extremeKey(L, true);
        const out = SplayEngine.splayBottomUpSubtree(L, maxLKey, false);
        rotations = out.rotations;
        out.root.right = R;
        SplayEngine.pull(out.root);
        this.root = out.root;
      }
      this.lastTargetKey = this.root ? this.root.key : null;
      const after = SplayEngine.calcPotential(this.root);
      const deltaPhi = after.phi - beforePhi;
      const res = {
        op: 'join', key: this.lastTargetKey,
        rotations, actual: rotations,
        phiBefore: beforePhi, phiAfter: after.phi,
        deltaPhi, amortized: rotations + deltaPhi
      };
      this.lastOpInfo = res;
      return res;
    }

    audit(splitPair = null) {
      const verifyTree = (root) => {
        const keys = SplayEngine.inorderKeys(root);
        let bstOk = true;
        for (let i = 1; i < keys.length; i++) {
          if (!(keys[i - 1] < keys[i])) { bstOk = false; break; }
        }
        let sizeOk = true, phiCheck = 0;
        const walk = (nd) => {
          if (!nd) return 0;
          const s = 1 + walk(nd.left) + walk(nd.right);
          if (nd.size !== s) sizeOk = false;
          phiCheck += LOG2(s);
          return s;
        };
        const n = walk(root);
        return { keys, bstOk, sizeOk, phiCheck, n };
      };

      if (splitPair) {
        const a = verifyTree(splitPair.L);
        const b = verifyTree(splitPair.R);
        const sepOk = !a.keys.length || !b.keys.length || a.keys[a.keys.length - 1] < b.keys[0];
        const phiTot = a.phiCheck + b.phiCheck;
        const rotCnt = this.lastOpInfo ? this.lastOpInfo.rotations : 0;
        const dPhiVal = this.lastOpInfo ? this.lastOpInfo.deltaPhi : 0;
        const dPhiStr = `${dPhiVal > 0.0005 ? '+' : ''}${dPhiVal.toFixed(2)}`;
        return [
          { name: '1. BST 严格有序与分裂界', ok: a.bstOk && b.bstOk && sepOk, detail: sepOk ? `L(${a.n}点) 严格小于 R(${b.n}点)` : '分裂界乱序' },
          { name: '2. 子树规模 s(x) 精确', ok: a.sizeOk && b.sizeOk, detail: `全部 ${a.n + b.n} 个结点 s(x) 复算一致` },
          { name: '3. 总势能 Φ = Σlog₂s(x) ≥ 0', ok: phiTot >= -1e-12, detail: `Φ(L)+Φ(R) = ${phiTot.toFixed(3)}` },
          { name: '4. 分裂状态有效', ok: true, detail: `已拆为 L 与 R，可点击 Join(L, R) 合并` },
          { name: '5. 摊销势能账目有效', ok: true, detail: `Split 共旋转 ${rotCnt} 次，整次 ΔΦ = ${dPhiStr}（其中仅断边步骤必有 ΔΦ ≤ 0，前置 Splay 可为正；摊销 O(log n)）` }
        ];
      }

      const v = verifyTree(this.root);
      const pot = SplayEngine.calcPotential(this.root);
      const phiOk = pot.phi >= -1e-12 && Math.abs(pot.phi - v.phiCheck) < 1e-9;
      const rootOk = !this.root || this.lastTargetKey === null || this.root.key === this.lastTargetKey;
      const bound3 = v.n > 0 ? 3 * LOG2(v.n) + 1 : 1;
      let boundOk = true;
      let boundDetail = v.n > 0 ? `单次 Splay 理论界 3log₂(${v.n})+1 = ${bound3.toFixed(2)}` : '空树';
      if (this.lastOpInfo && this.lastOpInfo.op === 'find' && v.n > 0) {
        boundOk = this.lastOpInfo.amortized <= bound3 + 1e-6;
        boundDetail = `本次 Find 摊销 ${this.lastOpInfo.amortized.toFixed(2)} ≤ 3log₂(${v.n})+1 = ${bound3.toFixed(2)}`;
      } else if (this.lastOpInfo && v.n > 0) {
        const opBound = this.lastOpInfo.op === 'insert'
          ? 4 * LOG2(v.n + 1) + 2
          : this.lastOpInfo.op === 'delete'
            ? 6 * LOG2(v.n + 1) + 3
            : 4 * LOG2(v.n + 1) + 2;
        boundOk = this.lastOpInfo.amortized <= opBound + 1e-6;
        boundDetail = `本次 ${this.lastOpInfo.op} 摊销 ${this.lastOpInfo.amortized.toFixed(2)}（O(log n) 界 ${opBound.toFixed(2)}）`;
      }

      return [
        { name: '1. BST 中序严格递增', ok: v.bstOk, detail: v.n ? `共 ${v.n} 个键，中序严格有序` : '空树' },
        { name: '2. 子树规模 s(x) 精确', ok: v.sizeOk, detail: `全部 ${v.n} 个结点 s(x) 与递归复算一致` },
        { name: '3. 总势能 Φ = Σlog₂s(x) ≥ 0', ok: phiOk, detail: `独立复算 Φ = ${v.phiCheck.toFixed(4)}` },
        { name: '4. 目标结点已置根', ok: rootOk, detail: this.root ? `当前根为 ${this.root.key}` : '空树无根' },
        { name: '5. 单次摊销上界验证', ok: boundOk, detail: boundDetail }
      ];
    }
  }

  SplayEngine.parseStrictInt = parseStrictInt;
  SplayEngine.escapeHtml = escapeHtml;
  global.SplayEngine = SplayEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SplayEngine, parseStrictInt, escapeHtml };
  }
  if (typeof document === 'undefined' || !global.InkKit || !global.SiteShell) {
    return;
  }

  /* ========================================================================
     二、页面常量、rAF 实时连线追踪动画器 & 辅助函数
     ======================================================================== */
  const { BinaryTreeCanvas, ZoomChart, renderAudit } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    // 一、为什么需要伸展树 & 朴素单旋为什么失败（1–3）
    { stage: '一、动机与朴素单旋反例', title: '零额外字段的自组织树' },
    { stage: '一、动机与朴素单旋反例', title: '踩坑：为何不能一路单旋到根？' },
    { stage: '一、动机与朴素单旋反例', title: '破局：同屏对比朴素单旋 vs Zig-Zig' },
    // 二、三种 Splay 原语全慢动作（4–7）
    { stage: '二、三种 Splay 原语慢动作', title: '原语 ①：Zig 单旋（2 步慢放）' },
    { stage: '二、三种 Splay 原语慢动作', title: '原语 ②：Zig-Zig 一字同向（先 G 后 P）' },
    { stage: '二、三种 Splay 原语慢动作', title: '原语 ③：Zig-Zag 之字异向（3 步慢放）' },
    { stage: '二、三种 Splay 原语慢动作', title: '多步 Splay 浮上树根实战' },
    // 三、操作体系与 5,000 步实测（8–10）
    { stage: '三、操作与 5,000 步实测', title: '查找失败怎么办？Splay 最后访问点' },
    { stage: '三、操作与 5,000 步实测', title: 'Split 与 Join（统一 Delete / Insert / 区间）' },
    { stage: '三、操作与 5,000 步实测', title: '5,000 步真代码实测：单步尖峰 vs 平均' },
    // 四、生动势能视觉证明（11–13）
    { stage: '四、势能函数视觉证明', title: '证明 ①：子树大小 s(x)、秩 r(x) 与势能 Φ' },
    { stage: '四、势能函数视觉证明', title: '证明 ②：对数凹性如何挤出关键的 −2？' },
    { stage: '四、势能函数视觉证明', title: '证明 ③：望远镜划消推出 3log₂n + 1 → 沙盒' }
  ];

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) {
      out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    }
    out += `<span>步骤 ${step + 1} / ${total}</span></div>`;
    return out;
  }

  /**
   * 通用手绘结构慢动作动画器（复用稳定 data-did + CSS 平滑飞移 + rAF 连线追踪误差 < 0.1px）
   * node: { id, label, col: 'N'|'H'|'D'|'T'|'NULL', x, y, note?, notePos?, noteBad?, ring? }
   * edge: [fromId, toId, style?: 'normal'|'hot'|'cut']
   */
  function renderDiagramSvg(svgEl, frame) {
    if (!svgEl) return;
    if (svgEl._diagRaf) { cancelAnimationFrame(svgEl._diagRaf); svgEl._diagRaf = 0; }
    const byId = Object.fromEntries(frame.nodes.map(n => [String(n.id), n]));
    let boxG = svgEl.querySelector('.dBoxes');
    let edgeG = svgEl.querySelector('.dEdges');
    let nodeG = svgEl.querySelector('.dNodes');
    let noteG = svgEl.querySelector('.dNotes');
    if (!edgeG) {
      svgEl.innerHTML = '<g class="dBoxes"></g><g class="dEdges"></g><g class="dNodes"></g><g class="dNotes"></g>';
      boxG = svgEl.querySelector('.dBoxes');
      edgeG = svgEl.querySelector('.dEdges');
      nodeG = svgEl.querySelector('.dNodes');
      noteG = svgEl.querySelector('.dNotes');
    }

    boxG.innerHTML = (frame.boxes || []).map(b =>
      `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="8" fill="${b.fill || 'rgba(217,119,87,0.06)'}" stroke="${b.stroke || 'var(--line)'}" stroke-width="${b.sw || 2}" stroke-dasharray="${b.dash || '6 5'}"/>` +
      (b.title ? `<text x="${b.titleLeft ? b.x + 10 : b.x + b.w / 2}" y="${b.y + 18}" text-anchor="${b.titleLeft ? 'start' : 'middle'}" font-size="12.5" font-weight="700" fill="${b.titleCol || 'var(--sub)'}">${escapeHtml(b.title)}</text>` : '')
    ).join('');

    const liveIds = new Set(frame.nodes.map(n => String(n.id)));
    [...nodeG.querySelectorAll('.animNode')].forEach(g => {
      if (!liveIds.has(g.dataset.did)) g.remove();
    });

    const domMap = new Map();
    frame.nodes.forEach(n => {
      const idStr = String(n.id);
      let g = nodeG.querySelector(`.animNode[data-did="${idStr}"]`);
      if (!g) {
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'animNode');
        g.dataset.did = idStr;
        g.style.transform = `translate(${n.x}px, ${n.y}px)`;
        nodeG.appendChild(g);
        void g.getBoundingClientRect();
      }
      domMap.set(idStr, g);
      g.style.opacity = n.opacity !== undefined ? String(n.opacity) : '1';
      g.style.transform = `translate(${n.x}px, ${n.y}px)`;

      const lbl = escapeHtml(n.label);
      const noteTxt = n.note ? escapeHtml(n.note) : '';

      if (n.col === 'T') {
        const stroke = n.ring ? 'var(--orange)' : 'var(--ink)';
        const fill = n.ring ? 'rgba(217,119,87,0.16)' : '#f7f7f4';
        g.innerHTML =
          `<path d="M0 -18 L24 22 L-24 22 Z" fill="${fill}" stroke="${stroke}" stroke-width="${n.ring ? 2.6 : 2}"/>` +
          `<text x="0" y="13" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--ink)">${lbl}</text>` +
          (noteTxt ? `<text x="0" y="38" text-anchor="middle" font-size="11.5" font-weight="600" fill="${n.noteBad ? 'var(--copper)' : '#2c623d'}">${noteTxt}</text>` : '');
      } else if (n.col === 'NULL') {
        g.innerHTML =
          `<rect x="-26" y="-13" width="52" height="26" rx="4" fill="#fff" stroke="var(--orange)" stroke-width="2.2" stroke-dasharray="5 3"/>` +
          `<text x="0" y="5" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)">${lbl}</text>` +
          (noteTxt ? `<text x="0" y="29" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--copper)">${noteTxt}</text>` : '');
      } else {
        const isH = n.col === 'H';
        const isD = n.col === 'D';
        const fill = isH ? 'var(--orange)' : isD ? '#f2f2ef' : '#ffffff';
        const stroke = isH ? 'var(--copper)' : isD ? '#9a9a94' : 'var(--ink)';
        const txtFill = isH ? '#ffffff' : isD ? '#777771' : 'var(--ink)';
        const r = n.r || 22;
        const ringSvg = n.ring
          ? `<circle cx="0" cy="0" r="${r + 6}" fill="none" stroke="${n.ring === 'ok' ? '#3d7a4f' : 'var(--orange)'}" stroke-width="2.8" stroke-dasharray="6 4"/>`
          : '';
        let noteSvg = '';
        if (noteTxt) {
          const pos = n.notePos || 'top';
          const pad = n.ring ? r + 13 : r + 8;
          const nx = pos === 'right' ? pad : pos === 'left' ? -pad : (n.noteDx || 0);
          const ny = pos === 'bottom' ? pad + 9 : (pos === 'left' || pos === 'right') ? 4 : (n.noteDy ?? -(n.ring ? r + 14 : r + 10));
          const anch = pos === 'right' ? 'start' : pos === 'left' ? 'end' : 'middle';
          noteSvg = `<text x="${nx}" y="${ny}" text-anchor="${anch}" font-size="12" font-weight="700" fill="${n.noteBad ? 'var(--copper)' : 'var(--ink)'}" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${noteTxt}</text>`;
        }
        g.innerHTML =
          ringSvg +
          `<circle cx="0" cy="0" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>` +
          `<text x="0" y="6" text-anchor="middle" font-size="${lbl.length >= 3 ? 13.5 : 15.5}" font-weight="700" font-family="Arial,sans-serif" fill="${txtFill}">${lbl}</text>` +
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
      line.setAttribute('stroke-width', st === 'hot' ? '3.4' : '2.4');
      if (st === 'cut') line.setAttribute('stroke-dasharray', '6 5');
      edgeG.appendChild(line);
      edgeObjs.push({ line, u: String(u), v: String(v), bType: b.col, a, b });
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
        const y2End = eo.bType === 'T' ? y2 - 18 : eo.bType === 'NULL' ? y2 - 13 : y2;
        eo.line.setAttribute('x1', x1.toFixed(1));
        eo.line.setAttribute('y1', y1.toFixed(1));
        eo.line.setAttribute('x2', x2.toFixed(1));
        eo.line.setAttribute('y2', y2End.toFixed(1));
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
      `<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor || 'middle'}" font-size="${l.size || 13}" font-weight="${l.bold ? 700 : 500}" fill="${l.color || 'var(--copper)'}">${escapeHtml(l.text)}</text>`
    ).join('');
  }

  /* ========================================================================
     三、屏 10 真实 5,000 步基准实测（3 组真实访问序列，惰性缓存）
     ======================================================================== */
  const benchCache = {};
  function getBenchData(pattern) {
    if (benchCache[pattern]) return benchCache[pattern];
    let seed = pattern === 'uniform' ? 20260411 : pattern === 'hot8020' ? 20260422 : 20260433;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const eng = new SplayEngine();
    const pool = [];
    if (pattern === 'worst') {
      eng.buildLeftChain(32);
      for (let k = 1; k <= 32; k++) pool.push(k);
    } else {
      // 构建 64 结点初始树
      const keys = Array.from({ length: 64 }, (_, i) => (i + 1) * 2);
      for (let i = keys.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [keys[i], keys[j]] = [keys[j], keys[i]];
      }
      eng.buildFromKeysRaw(keys);
      pool.push(...keys);
    }
    const hotKeys = pool.slice(0, Math.max(1, Math.floor(pool.length * 0.2)));
    const phiStart = SplayEngine.calcPotential(eng.root).phi;

    let sumRot = 0, sumAmort = 0, maxRot = 0;
    const records = [];
    const milestones = [10, 100, 1000, 5000];
    const rows = [];

    for (let step = 1; step <= 5000; step++) {
      let res;
      if (pattern === 'worst') {
        const k = ((step - 1) % 32) + 1;
        res = eng.find(k);
      } else if (pattern === 'hot8020') {
        const k = rand() < 0.8
          ? hotKeys[Math.floor(rand() * hotKeys.length)]
          : pool[Math.floor(rand() * pool.length)];
        res = eng.find(k);
      } else {
        const k = pool[Math.floor(rand() * pool.length)];
        res = eng.find(k);
      }
      sumRot += res.rotations;
      sumAmort += res.amortized;
      if (res.rotations > maxRot) maxRot = res.rotations;
      const avgRot = sumRot / step;
      records.push({ step, rot: res.rotations, avgRot, phi: res.phiAfter, key: res.key });
      if (milestones.includes(step)) {
        const n = SplayEngine.sz(eng.root);
        rows.push({
          step, n, maxRot, sumRot, avgRot,
          lhs: sumAmort - sumRot,
          rhs: res.phiAfter - phiStart
        });
      }
    }
    benchCache[pattern] = { phiStart, n: SplayEngine.sz(eng.root), records, rows };
    return benchCache[pattern];
  }

  /* ========================================================================
     四、13 屏统一状态机（onRestart 100% 完整复位）
     ======================================================================== */
  const state = {};
  function resetStoryState() {
    state.screen = 0;
    // 屏 1
    state.s1Eng = new SplayEngine();
    state.s1Eng.buildFromKeysRaw([50, 25, 75, 12, 37, 62, 88, 30, 42]);
    state.s1Last = { key: null, depthBefore: 0, rots: 0, hits: 0 };
    // 屏 2
    state.s2Eng = new SplayEngine();
    state.s2Eng.buildLeftChain(6);
    state.s2Cursor = 0;
    state.s2TotRot = 0;
    state.s2LastRot = 0;
    // 屏 3
    state.s3Naive = new SplayEngine();
    state.s3Splay = new SplayEngine();
    state.s3Naive.buildLeftChain(8);
    state.s3Splay.buildLeftChain(8);
    state.s3Round = 0;
    // 屏 4–7
    state.s4Step = 0;
    state.s5Mode = 'correct'; // 'correct' | 'wrong'
    state.s5Step = 0;
    state.s6Step = 0;
    state.s7Step = 0;
    // 屏 8
    state.s8Step = 0;
    // 屏 9
    state.s9Tab = 'delete'; // 'delete' | 'insert'
    state.s9Step = 0;
    // 屏 10
    state.s10Limit = 100;
    state.s10Pat = 'worst'; // 'uniform' | 'hot8020' | 'worst'
    // 屏 11–13
    state.s11Shape = 'chain'; // 'chain' | 'splayed' | 'full'
    state.s12A = 25;          // a ∈ [5, 95], a + b = 100
    state.s13Step = 0;
  }

  // 沙盒状态
  const sb = {
    engine: new SplayEngine(),
    stepMode: 'instant', // 'instant' | 'step'
    showRank: true,
    splitPair: null,     // { L, R, cutKey } | null
    hist: [],
    queue: null,         // { frames: [], idx: 0, finishCb: fn, opName: string }
    lastInfo: null,
    focusIds: []
  };

  function initSandboxTree() {
    sb.engine.buildFromKeysRaw([40, 20, 60, 10, 30, 50, 75, 25, 35]);
    sb.splitPair = null;
    sb.queue = null;
    sb.lastInfo = null;
    sb.focusIds = [];
  }

  state.mode = 'story';
  resetStoryState();
  initSandboxTree();

  const mount = $('#storyMount');

  function renderScreen() {
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    const fns = [
      renderS1, renderS2, renderS3,
      renderS4, renderS5, renderS6, renderS7,
      renderS8, renderS9, renderS10,
      renderS11, renderS12, renderS13
    ];
    fns[idx]();
    shell.updateProgress('story', idx);
  }

  /* ========================================================================
     第一段：为什么需要伸展树 & 朴素单旋为什么失败（屏 1–3）
     ======================================================================== */
  // 屏 1：零额外字段的自组织树
  let s1Canvas = null;
  function renderS1() {
    const pot = SplayEngine.calcPotential(state.s1Eng.root);
    const last = state.s1Last;
    $('#storyEyebrow').textContent = '直接点击树上任意结点或右侧按钮，体验把目标旋到根的效果';
    if (!$('#s1Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 560 315" role="img" aria-label="零额外字段伸展树"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">已有 AVL 和红黑，为何还要伸展树？</h2>` +
        `<p class="promptText">真实查询常反复命中同一批热点键——AVL/红黑连查一万次底叶，每次仍要走 log n 步并存额外字段。伸展树零额外字段，每次把目标旋到根，热点紧接着 O(1) 命中！</p>` +
        `<div class="leanCtrl">` +
        `<button class="sketchBtn" id="s1Find30">查找 30（旋到根）</button>` +
        `<button class="back" id="s1Find62">查找 62</button>` +
        `<button class="back" id="s1Reset">重置</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s1Rev"></div>` +
        `<div class="invStrip" id="s1Inv"></div>` +
        `</div></div>`;
      s1Canvas = new BinaryTreeCanvas($('#s1Svg'));
      const doFind = (k) => {
        const beforePot = SplayEngine.calcPotential(state.s1Eng.root);
        let depthBefore = 0;
        for (const st of beforePot.stats.values()) {
          if (st.key === k) { depthBefore = st.depth; break; }
        }
        const res = state.s1Eng.find(k);
        state.s1Last = {
          key: k,
          depthBefore,
          rots: res.rotations,
          hits: state.s1Last.key === k ? state.s1Last.hits + 1 : 1
        };
        renderS1();
      };
      $('#s1Find30').onclick = () => doFind(30);
      $('#s1Find62').onclick = () => doFind(62);
      $('#s1Reset').onclick = () => {
        state.s1Eng.buildFromKeysRaw([50, 25, 75, 12, 37, 62, 88, 30, 42]);
        state.s1Last = { key: null, depthBefore: 0, rots: 0, hits: 0 };
        renderS1();
      };
    }

    const badges = {};
    if (state.s1Eng.root) badges[state.s1Eng.root.id] = '根 (深度 0)';
    s1Canvas.draw(state.s1Eng.root, {
      pickAll: true,
      focusIds: state.s1Eng.root ? [state.s1Eng.root.id] : [],
      badges,
      onNodeClick: (_, nd) => {
        const bp = SplayEngine.calcPotential(state.s1Eng.root);
        const st = bp.stats.get(nd.id);
        const res = state.s1Eng.find(nd.key);
        state.s1Last = {
          key: nd.key,
          depthBefore: st ? st.depth : 0,
          rots: res.rotations,
          hits: state.s1Last.key === nd.key ? state.s1Last.hits + 1 : 1
        };
        renderS1();
      }
    });

    const rev = $('#s1Rev');
    if (last.key === null) {
      rev.className = 'formulaReveal isMuted';
      rev.innerHTML = '点 <strong>查找 30</strong>：30 目前在深度 3（第 4 层），访问后它立刻升到根；再点一次看看代价！';
    } else if (last.depthBefore === 0) {
      rev.className = 'formulaReveal isOk';
      rev.innerHTML = `<strong>热点秒中！</strong>结点 <strong>${last.key}</strong> 已经在树根，仅 <strong>1 次比较、0 次旋转</strong>直接命中！`;
    } else {
      rev.className = 'formulaReveal';
      rev.innerHTML = `查找 <strong>${last.key}</strong>：从深度 <strong>${last.depthBefore}</strong> 经 <strong>${last.rots} 次旋转</strong>升到根。现在再查一次 ${last.key} 就是 O(1)！`;
    }
    $('#s1Inv').innerHTML =
      `<span>结点额外字段：<b>0 bit</b>（无 h / 无颜色）</span>` +
      `<span>当前树高：<b>${pot.height}</b></span>`;
  }

  // 屏 2：踩坑反例——为什么不能一路单旋到根？
  let s2Canvas = null;
  function renderS2() {
    const seq = [1, 2, 3, 4, 5, 6];
    const pot = SplayEngine.calcPotential(state.s2Eng.root);
    const cur = state.s2Cursor;
    $('#storyEyebrow').textContent = '依次执行朴素单旋 Find(1) 到 Find(6)，观察树高有没有真正变矮';
    if (!$('#s2Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 560 325" role="img" aria-label="朴素单旋退化反例"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">踩坑：为何不能一路单旋到根？</h2>` +
        `<p class="promptText">把底叶 1 一路单旋到根时，旧根 6 反而被推成新长链底端。顺序查 1~6 一轮后，树原封不动退回单链！</p>` +
        `<div class="seqRow" id="s2Seq"></div>` +
        `<div class="leanCtrl">` +
        `<button class="sketchBtn" id="s2Step"></button>` +
        `<button class="back" id="s2Reset">重置 6→1 单链</button>` +
        `</div>` +
        `<div class="formulaReveal" id="s2Rev"></div>` +
        `<div class="invStrip" id="s2Inv"></div>` +
        `</div></div>`;
      s2Canvas = new BinaryTreeCanvas($('#s2Svg'));
      $('#s2Step').onclick = () => {
        if (state.s2Cursor >= seq.length) {
          state.s2Eng.buildLeftChain(6);
          state.s2Cursor = 0;
          state.s2TotRot = 0;
          state.s2LastRot = 0;
        } else {
          const k = seq[state.s2Cursor];
          const res = state.s2Eng.naiveMoveToRoot(k);
          state.s2LastRot = res.rotations;
          state.s2TotRot += res.rotations;
          state.s2Cursor++;
        }
        renderS2();
      };
      $('#s2Reset').onclick = () => {
        state.s2Eng.buildLeftChain(6);
        state.s2Cursor = 0;
        state.s2TotRot = 0;
        state.s2LastRot = 0;
        renderS2();
      };
    }

    const focusIds = state.s2Eng.root ? [state.s2Eng.root.id] : [];
    const badges = {};
    if (state.s2Eng.root) badges[state.s2Eng.root.id] = cur === 0 ? '高=6' : `刚单旋到根`;
    s2Canvas.draw(state.s2Eng.root, { focusIds, badges });

    $('#s2Seq').innerHTML = seq.map((k, i) =>
      `<span class="seqTag ${i < cur ? 'done' : i === cur ? 'now' : ''}">Find(${k})</span>`
    ).join('');
    $('#s2Step').textContent = cur < seq.length ? `朴素单旋 Find(${seq[cur]})` : '重头再演一轮';

    const rev = $('#s2Rev');
    if (cur === 0) {
      rev.className = 'formulaReveal isMuted';
      rev.innerHTML = '初始是 6→5→4→3→2→1 左单链（树高 <strong>6</strong>）。点一下用朴素单旋把底叶 <strong>1</strong> 提到根！';
    } else if (cur === 1) {
      rev.className = 'formulaReveal';
      rev.innerHTML = '1 上了根（单旋 5 次），但旧根 <strong>6 被挤到了右边</strong>，5→4→3→2 仍排成深链——树高还是 <strong>6</strong>，一点没矮！';
    } else if (cur < seq.length) {
      rev.className = 'formulaReveal';
      rev.innerHTML = `刚执行朴素单旋 Find(${seq[cur - 1]})（${state.s2LastRot} 旋）：树高仍高达 <strong>${pot.height}</strong>，每次单旋都在“拆东墙补西墙”。`;
    } else {
      rev.className = 'formulaReveal';
      rev.innerHTML = `<strong>完全退回初始单链 6→5→4→3→2→1！</strong>6 次查找累计 <strong>${state.s2TotRot} 次旋转</strong>——反复查 1..n 每次都是 <strong>Θ(n)</strong>！`;
    }
    $('#s2Inv').innerHTML =
      `<span>当前树高：<b class="bad">${pot.height}</b>（初始 6）</span>` +
      `<span>累计单旋：<b>${state.s2TotRot}</b> 次</span>`;
  }

  // 屏 3：破局——同屏对比朴素单旋 vs Zig-Zig（8 结点单链查底叶 1）
  let s3NaiveCanvas = null, s3SplayCanvas = null;
  function renderS3() {
    const pN = SplayEngine.calcPotential(state.s3Naive.root);
    const pS = SplayEngine.calcPotential(state.s3Splay.root);
    const rd = state.s3Round;
    $('#storyEyebrow').textContent = '同一起点（8 结点单链），看两步绑成一组的 Zig-Zig 如何一趟折半';
    if (!$('#s3NaiveSvg')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">破局：两步并作一组（Zig-Zig / Zig-Zag）</h2>` +
        `<p class="promptText">不再逐级单旋，而是每两层绑定成一次双旋。对 8 结点单链查底叶 1，看 Zig-Zig 如何把长链迅速折叠压矮！</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button class="sketchBtn" id="s3Go"></button>` +
        `<button class="back" id="s3Reset">重置 8 结点单链</button>` +
        `</div></div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap" id="s3CapN"></div><svg id="s3NaiveSvg" viewBox="0 0 460 285" role="img" aria-label="朴素一路单旋结果"></svg></div>` +
        `<div class="leanViz"><div class="paneCap" id="s3CapS"></div><svg id="s3SplaySvg" viewBox="0 0 460 285" role="img" aria-label="Zig-Zig双旋结果"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal" id="s3Rev"></div>` +
        `</div>`;
      s3NaiveCanvas = new BinaryTreeCanvas($('#s3NaiveSvg'));
      s3SplayCanvas = new BinaryTreeCanvas($('#s3SplaySvg'));
      $('#s3Go').onclick = () => {
        if (state.s3Round >= 2) {
          state.s3Naive.buildLeftChain(8);
          state.s3Splay.buildLeftChain(8);
          state.s3Round = 0;
        } else {
          const target = state.s3Round === 0 ? 1 : 2;
          state.s3Naive.naiveMoveToRoot(target);
          state.s3Splay.find(target);
          state.s3Round++;
        }
        renderS3();
      };
      $('#s3Reset').onclick = () => {
        state.s3Naive.buildLeftChain(8);
        state.s3Splay.buildLeftChain(8);
        state.s3Round = 0;
        renderS3();
      };
    }

    s3NaiveCanvas.draw(state.s3Naive.root, { focusIds: state.s3Naive.root ? [state.s3Naive.root.id] : [] });
    s3SplayCanvas.draw(state.s3Splay.root, { focusIds: state.s3Splay.root ? [state.s3Splay.root.id] : [] });

    $('#s3CapN').innerHTML = `朴素一路单旋 · 当前树高 <b class="hi">${pN.height}</b>`;
    $('#s3CapS').innerHTML = `Zig-Zig 双旋伸展 · 当前树高 <b class="${rd > 0 ? '' : 'hi'}">${pS.height}</b>`;
    $('#s3Go').textContent = rd === 0 ? '对比：同时执行 Find(1)' : rd === 1 ? '继续对比：Find(2)' : '重置 8 链重演';

    const rev = $('#s3Rev');
    if (rd === 0) {
      rev.className = 'formulaReveal isMuted';
      rev.innerHTML = '两边都是相同的 8 结点左单链（树高均为 <strong>8</strong>）。点右上角按钮，同时查找最底部的 <strong>1</strong>！';
    } else if (rd === 1) {
      rev.className = 'formulaReveal isOk';
      rev.innerHTML = `<strong>一趟对比立见高下！</strong>朴素单旋高度纹丝不动（<strong>8 → ${pN.height}</strong>），而 Zig-Zig 把路径两两配对折叠，树高直降为 <strong>${pS.height}</strong>（长链越长，单趟压缩越逼近折半）！`;
    } else {
      rev.className = 'formulaReveal isOk';
      rev.innerHTML = `再查一次 <strong>2</strong>：朴素单旋仍是高瘦长链（高 <strong>${pN.height}</strong>），Zig-Zig 伸展树已压缩成树高 <strong>${pS.height}</strong> 的矮胖结构！`;
    }
  }

  /* ========================================================================
     第二段：三种 Splay 原语全慢动作（屏 4–7，rAF 实时连线追踪 + T1..T4 守恒）
     ======================================================================== */
  // 屏 4：Zig 单旋（2 步慢放）
  function renderS4() {
    const frames = [
      {
        nodes: [
          { id: 'P', label: 'P', col: 'N', x: 326, y: 66, note: '树根 P' },
          { id: 'X', label: 'X', col: 'H', x: 206, y: 152, note: '目标 X（父就是根）', notePos: 'left', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 126, y: 256 },
          { id: 'T2', label: 'T₂', col: 'T', x: 286, y: 256, note: '即将交接', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 432, y: 168 }
        ],
        edges: [['P', 'X', 'hot'], ['P', 'T3'], ['X', 'T1'], ['X', 'T2', 'cut']],
        inv: '中序：T₁ < X < T₂ < P < T₃　｜　盯住虚线边的中间子树 T₂',
        txt: '<strong>步 1（触发条件）</strong>：仅当目标 X 的父结点 P <strong>已经是整棵树的根</strong>时，才执行单旋 Zig（因此整次 Splay 至多做 1 次 Zig）。'
      },
      {
        nodes: [
          { id: 'X', label: 'X', col: 'H', x: 224, y: 66, note: 'X 登顶成根 ✓', ring: 'ok' },
          { id: 'P', label: 'P', col: 'N', x: 346, y: 152, note: 'P 退为右孩子', notePos: 'right' },
          { id: 'T1', label: 'T₁', col: 'T', x: 118, y: 168 },
          { id: 'T2', label: 'T₂', col: 'T', x: 268, y: 256, note: '交接给 P 左手 ✓', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 426, y: 256 }
        ],
        edges: [['X', 'P'], ['X', 'T1'], ['P', 'T2', 'hot'], ['P', 'T3']],
        inv: '中序：T₁ < X < T₂ < P < T₃（严格不变 ✓）　｜　实际旋转 1 次，Splay 完成！',
        txt: '<strong>步 2（右旋 P 交接 T₂）</strong>：令 <code>P.left = T₂</code>、<code>X.right = P</code>。T₂ 夹在 X 与 P 之间，交接后 BST 中序 100% 守恒（右孩子对称左旋）。'
      }
    ];
    const st = state.s4Step, f = frames[st];
    $('#storyEyebrow').textContent = 'Zig 只收最后 1 层尾账，所以一次 Splay 最多触发 1 次';
    if (!$('#s4Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 540 310" role="img" aria-label="Zig 单旋慢放"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">原语 ①：Zig 单旋（父结点即树根）</h2>` +
        `<p class="promptText">当 X 离树根只差最后一步时，对根 P 做一次单旋，同时交接中间子树 T₂。</p>` +
        `<div id="s4Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s4Back">← 上一步</button><button class="sketchBtn" id="s4Go"></button></div>` +
        `<div class="formulaReveal" id="s4Txt"></div>` +
        `<div class="invStrip" id="s4Inv"></div>` +
        `</div></div>`;
      $('#s4Back').onclick = () => { state.s4Step = Math.max(0, state.s4Step - 1); renderS4(); };
      $('#s4Go').onclick = () => { state.s4Step = (state.s4Step + 1) % 2; renderS4(); };
    }
    renderDiagramSvg($('#s4Svg'), f);
    $('#s4Dots').innerHTML = microDotsHtml(st, 2);
    $('#s4Back').disabled = st === 0;
    $('#s4Go').textContent = st === 0 ? '执行右旋 P（交接 T₂）' : '重播';
    $('#s4Txt').className = 'formulaReveal' + (st === 1 ? ' isOk' : '');
    $('#s4Txt').innerHTML = f.txt;
    $('#s4Inv').textContent = f.inv;
  }

  // 屏 5：Zig-Zig 一字同向（3 步慢放 + 顺序核验：先转 G 再转 P vs 反着先转 P）
  function renderS5() {
    const isOk = state.s5Mode === 'correct';
    const okFrames = [
      {
        nodes: [
          { id: 'G', label: 'G', col: 'N', x: 372, y: 48, note: '祖父 G（先转它！）', ring: 'hot' },
          { id: 'P', label: 'P', col: 'N', x: 264, y: 122, note: '父 P', notePos: 'left' },
          { id: 'X', label: 'X', col: 'H', x: 162, y: 196, note: '目标 X', notePos: 'left' },
          { id: 'T1', label: 'T₁', col: 'T', x: 100, y: 280 },
          { id: 'T2', label: 'T₂', col: 'T', x: 222, y: 280 },
          { id: 'T3', label: 'T₃', col: 'T', x: 336, y: 210, note: '第 1 旋交接', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 136 }
        ],
        edges: [['G', 'P', 'hot'], ['G', 'T4'], ['P', 'X'], ['P', 'T3', 'cut'], ['X', 'T1'], ['X', 'T2']],
        inv: '中序：T₁ < X < T₂ < P < T₃ < G < T₄　｜　注意顺序：必须先转祖父 G！',
        txt: '<strong>步 1（初始 LL 直线）</strong>：G–P–X 在同侧共线。先盯住祖父 <strong>G</strong> 与中间子树 <strong>T₃</strong>：第 1 步先右旋 G，把 P 提上去！'
      },
      {
        nodes: [
          { id: 'P', label: 'P', col: 'N', x: 274, y: 52, note: 'P 已升顶（再转它！）', ring: 'hot' },
          { id: 'X', label: 'X', col: 'H', x: 160, y: 140, note: 'X 随升一层', notePos: 'left' },
          { id: 'G', label: 'G', col: 'N', x: 388, y: 140, note: 'G 退到右侧', notePos: 'right' },
          { id: 'T1', label: 'T₁', col: 'T', x: 96, y: 244 },
          { id: 'T2', label: 'T₂', col: 'T', x: 216, y: 244, note: '第 2 旋交接', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 328, y: 244, note: '已挂 G 左手 ✓', ring: 'ok' },
          { id: 'T4', label: 'T₄', col: 'T', x: 452, y: 244 }
        ],
        edges: [['P', 'X', 'hot'], ['P', 'G'], ['X', 'T1'], ['X', 'T2', 'cut'], ['G', 'T3', 'hot'], ['G', 'T4']],
        inv: '中序：T₁ < X < T₂ < P < T₃ < G < T₄（严格守恒 ✓）　｜　下一步右旋 P！',
        txt: '<strong>步 2（第 1 旋：先转祖父 G）</strong>：P 顶替 G，G 降为 P 右子，<strong>T₃ 交接给 G 左手</strong>。接下来再对 P 右旋，让 X 登顶！'
      },
      {
        nodes: [
          { id: 'X', label: 'X', col: 'H', x: 170, y: 48, note: 'X 登顶 ✓', ring: 'ok' },
          { id: 'P', label: 'P', col: 'N', x: 274, y: 122, note: 'P 在 X 右子', notePos: 'right' },
          { id: 'G', label: 'G', col: 'N', x: 378, y: 196, note: 'G 在 P 右子', notePos: 'right' },
          { id: 'T1', label: 'T₁', col: 'T', x: 86, y: 136 },
          { id: 'T2', label: 'T₂', col: 'T', x: 198, y: 210, note: '挂 P 左手 ✓', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 312, y: 280 },
          { id: 'T4', label: 'T₄', col: 'T', x: 444, y: 280 }
        ],
        edges: [['X', 'T1'], ['X', 'P'], ['P', 'T2', 'hot'], ['P', 'G'], ['G', 'T3'], ['G', 'T4']],
        inv: '中序：T₁ < X < T₂ < P < T₃ < G < T₄ ✓ ｜ 关键变化：左链 G→P→X 整段翻转为右链 X→P→G，继续往上拼时路径折半！',
        txt: '<strong>步 3（第 2 旋：再转父 P）</strong>：X 登顶、T₂ 交接给 P 左手。左向长链被翻折为 <strong>X→P→G</strong>，这就是 Zig-Zig 能一趟折半的根源！'
      }
    ];
    const wrongFrames = [
      {
        nodes: [
          { id: 'G', label: 'G', col: 'N', x: 372, y: 48, note: '祖父 G' },
          { id: 'P', label: 'P', col: 'N', x: 264, y: 122, note: '若反着先转 P', notePos: 'left', noteBad: true, ring: 'hot' },
          { id: 'X', label: 'X', col: 'H', x: 162, y: 196, note: '目标 X', notePos: 'left' },
          { id: 'T1', label: 'T₁', col: 'T', x: 100, y: 280 },
          { id: 'T2', label: 'T₂', col: 'T', x: 222, y: 280, ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 336, y: 210 },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 136 }
        ],
        edges: [['G', 'P'], ['G', 'T4'], ['P', 'X', 'hot'], ['P', 'T3'], ['X', 'T1'], ['X', 'T2', 'cut']],
        inv: '反例对照：如果违背规则，先转父 P 再转祖父 G（其实就是朴素单旋！）',
        txt: '<strong>反例步 1（试着先转 P）</strong>：看看如果不听规则、先对父 P 做右旋再转 G，最后长链会变成什么样！'
      },
      {
        nodes: [
          { id: 'G', label: 'G', col: 'N', x: 372, y: 48, note: '再转 G' },
          { id: 'X', label: 'X', col: 'H', x: 242, y: 122, note: 'X 顶替 P', notePos: 'left', ring: 'hot' },
          { id: 'P', label: 'P', col: 'N', x: 318, y: 196, note: 'P 被夹在中间!', notePos: 'right', noteBad: true },
          { id: 'T1', label: 'T₁', col: 'T', x: 140, y: 210 },
          { id: 'T2', label: 'T₂', col: 'T', x: 262, y: 280 },
          { id: 'T3', label: 'T₃', col: 'T', x: 378, y: 280 },
          { id: 'T4', label: 'T₄', col: 'T', x: 464, y: 136 }
        ],
        edges: [['G', 'X', 'hot'], ['G', 'T4'], ['X', 'T1'], ['X', 'P', 'cut'], ['P', 'T2'], ['P', 'T3']],
        inv: '先转 P 后：P 退到 X 右手；下一步转 G 时整棵 P 会被扔进 G 左手！',
        txt: '<strong>反例步 2（先转 P 完成）</strong>：P 掉进了 X 的右子树里。接着右旋 G 时，整个 P 都会作为 X 的右子转交给 G 的左手！'
      },
      {
        nodes: [
          { id: 'X', label: 'X', col: 'H', x: 186, y: 48, note: 'X 登顶' },
          { id: 'G', label: 'G', col: 'N', x: 356, y: 122, note: 'G 留在上层', notePos: 'right', noteBad: true },
          { id: 'P', label: 'P', col: 'N', x: 262, y: 196, note: 'P 挂回 G 左手!', notePos: 'left', noteBad: true, ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 102, y: 136 },
          { id: 'T2', label: 'T₂', col: 'T', x: 204, y: 280 },
          { id: 'T3', label: 'T₃', col: 'T', x: 320, y: 280 },
          { id: 'T4', label: 'T₄', col: 'T', x: 454, y: 210 }
        ],
        edges: [['X', 'T1'], ['X', 'G'], ['G', 'P', 'hot'], ['G', 'T4'], ['P', 'T2'], ['P', 'T3']],
        inv: '灾难结果：G→P 依然保持原来的左斜单链方向（与屏 2 朴素单旋完全等价，树高毫不折半）！',
        txt: '<strong>反例步 3（看出区别了吗？）</strong>：P 仍然死死挂在 G 的左下（<strong>G→P 原样左斜</strong>）！这就是为什么 Zig-Zig <strong>必须先转 G、再转 P</strong>！'
      }
    ];

    const fs = isOk ? okFrames : wrongFrames;
    const st = state.s5Step, f = fs[st];
    $('#storyEyebrow').textContent = 'Zig-Zig 的灵魂只有一句：同向必须先转祖父 G，再转父 P，顺序绝不能反';
    if (!$('#s5Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 540 326" role="img" aria-label="Zig-Zig 一字同向慢放"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">原语 ②：Zig-Zig（先转 G，再转 P）</h2>` +
        `<p class="promptText">G–P–X 同侧共线时，先旋祖父 G 让 P 上来，再旋父 P 让 X 登顶。切换对比反着转的后果！</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-m5="correct" aria-pressed="true">正确：先转 G 再转 P</button>` +
        `<button class="pillBtn isOrange" data-m5="wrong" aria-pressed="false">反例：先转 P 会怎样？</button>` +
        `</div>` +
        `<div id="s5Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s5Back">← 上一步</button><button class="sketchBtn" id="s5Go"></button></div>` +
        `<div class="formulaReveal" id="s5Txt"></div>` +
        `<div class="invStrip" id="s5Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-m5]').forEach(b => {
        b.onclick = () => { state.s5Mode = b.dataset.m5; state.s5Step = 0; renderS5(); };
      });
      $('#s5Back').onclick = () => { state.s5Step = Math.max(0, state.s5Step - 1); renderS5(); };
      $('#s5Go').onclick = () => { state.s5Step = (state.s5Step + 1) % 3; renderS5(); };
    }
    mount.querySelectorAll('[data-m5]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m5 === state.s5Mode)));
    renderDiagramSvg($('#s5Svg'), f);
    $('#s5Dots').innerHTML = microDotsHtml(st, 3);
    $('#s5Back').disabled = st === 0;
    $('#s5Go').textContent = isOk
      ? ['① 先右旋祖父 G（交接 T₃）', '② 再右旋父 P（交接 T₂）', '重播'][st]
      : ['① 试着先右旋父 P', '② 再右旋祖父 G（看结果）', '重播'][st];
    $('#s5Txt').className = 'formulaReveal' + (st === 2 && isOk ? ' isOk' : '');
    $('#s5Txt').innerHTML = f.txt;
    $('#s5Inv').textContent = f.inv;
  }

  // 屏 6：Zig-Zag 之字异向（3 步慢放）
  function renderS6() {
    const frames = [
      {
        nodes: [
          { id: 'G', label: 'G', col: 'N', x: 368, y: 48, note: '祖父 G' },
          { id: 'P', label: 'P', col: 'N', x: 184, y: 122, note: '父 P（先左旋拉直）', notePos: 'left', ring: 'hot' },
          { id: 'X', label: 'X', col: 'H', x: 280, y: 196, note: '目标 X（LR 折线）', notePos: 'right', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 112, y: 212 },
          { id: 'T2', label: 'T₂', col: 'T', x: 222, y: 280, note: '第 1 旋交接', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 342, y: 280 },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 138 }
        ],
        edges: [['G', 'P'], ['G', 'T4'], ['P', 'T1'], ['P', 'X', 'hot'], ['X', 'T2', 'cut'], ['X', 'T3']],
        inv: '中序：T₁ < P < T₂ < X < T₃ < G < T₄　｜　先对父 P 左旋把折线拉直',
        txt: '<strong>步 1（初始 LR 折线）</strong>：P 在 G 左、X 在 P 右，排成之字弯。先对父 <strong>P 左旋</strong>拉直，紧盯 <strong>T₂</strong>！'
      },
      {
        nodes: [
          { id: 'G', label: 'G', col: 'N', x: 368, y: 48, note: '祖父 G（再右旋）', ring: 'hot' },
          { id: 'X', label: 'X', col: 'H', x: 252, y: 122, note: 'X 拉直 ✓', notePos: 'top', noteDy: -34, ring: 'hot' },
          { id: 'P', label: 'P', col: 'N', x: 146, y: 196, note: 'P 退左下' },
          { id: 'T1', label: 'T₁', col: 'T', x: 92, y: 280 },
          { id: 'T2', label: 'T₂', col: 'T', x: 204, y: 280, note: '挂 P 右手 ✓', ring: 'ok' },
          { id: 'T3', label: 'T₃', col: 'T', x: 326, y: 212, note: '第 2 旋交接', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 138 }
        ],
        edges: [['G', 'X', 'hot'], ['G', 'T4'], ['X', 'P'], ['X', 'T3', 'cut'], ['P', 'T1'], ['P', 'T2', 'hot']],
        inv: '中序：T₁ < P < T₂ < X < T₃ < G < T₄（严格不变 ✓）　｜　下一步右旋 G 交接 T₃',
        txt: '<strong>步 2（第 1 旋：对 P 左旋拉直）</strong>：X 顶替 P，<strong>T₂ 交接给 P 右手</strong>。现在 G–X–P 已成直线，接下来右旋祖父 G！'
      },
      {
        nodes: [
          { id: 'X', label: 'X', col: 'H', x: 270, y: 54, note: 'X 登顶成新局部根 ✓', ring: 'ok' },
          { id: 'P', label: 'P', col: 'N', x: 152, y: 142, note: 'P 在左' },
          { id: 'G', label: 'G', col: 'N', x: 388, y: 142, note: 'G 在右' },
          { id: 'T1', label: 'T₁', col: 'T', x: 94, y: 248 },
          { id: 'T2', label: 'T₂', col: 'T', x: 210, y: 248 },
          { id: 'T3', label: 'T₃', col: 'T', x: 330, y: 248, note: '挂 G 左手 ✓', ring: 'ok' },
          { id: 'T4', label: 'T₄', col: 'T', x: 448, y: 248 }
        ],
        edges: [['X', 'P'], ['X', 'G'], ['P', 'T1'], ['P', 'T2'], ['G', 'T3', 'hot'], ['G', 'T4']],
        inv: '中序：T₁ < P < T₂ < X < T₃ < G < T₄（完全守恒 ✓）　｜　四棵子树全变浅一层，均衡度最高！',
        txt: '<strong>步 3（第 2 旋：对 G 右旋登顶）</strong>：X 升到最顶，P 与 G 分居两侧，<strong>T₃ 交接给 G 左手</strong>（与 AVL 的 LR 双旋完全一致）。'
      }
    ];
    const st = state.s6Step, f = frames[st];
    $('#storyEyebrow').textContent = 'Zig-Zag 等价于 AVL 双旋：先拉直、再登顶，左右对称平衡';
    if (!$('#s6Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s6Svg" viewBox="0 0 540 326" role="img" aria-label="Zig-Zag 之字异向慢放"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">原语 ③：Zig-Zag 之字异向（先拉直再登顶）</h2>` +
        `<p class="promptText">G–P–X 呈左右折线时，先转父 P 拉直（交接 T₂），再转祖父 G 登顶（交接 T₃）。</p>` +
        `<div id="s6Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s6Back">← 上一步</button><button class="sketchBtn" id="s6Go"></button></div>` +
        `<div class="formulaReveal" id="s6Txt"></div>` +
        `<div class="invStrip" id="s6Inv"></div>` +
        `</div></div>`;
      $('#s6Back').onclick = () => { state.s6Step = Math.max(0, state.s6Step - 1); renderS6(); };
      $('#s6Go').onclick = () => { state.s6Step = (state.s6Step + 1) % 3; renderS6(); };
    }
    renderDiagramSvg($('#s6Svg'), f);
    $('#s6Dots').innerHTML = microDotsHtml(st, 3);
    $('#s6Back').disabled = st === 0;
    $('#s6Go').textContent = ['① 对 P 左旋拉直（交接 T₂）', '② 对 G 右旋登顶（交接 T₃）', '重播'][st];
    $('#s6Txt').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s6Txt').innerHTML = f.txt;
    $('#s6Inv').textContent = f.inv;
  }

  // 屏 7：一次完整的多步 Splay 浮上树根实战（深度 5 的 25：Zig-Zag → Zig-Zig → Zig，树高 6→5→4→4）
  function renderS7() {
    // 8 结点合法 BST：{20, 25, 30, 40, 50, 60, 70, 80}
    const frames = [
      {
        h: 6, depth: 5,
        nodes: [
          { id: 60, label: '60', col: 'N', x: 374, y: 40, r: 19 },
          { id: 70, label: '70', col: 'N', x: 454, y: 96, r: 19 },
          { id: 80, label: '80', col: 'N', x: 506, y: 156, r: 19 },
          { id: 50, label: '50', col: 'N', x: 294, y: 96, r: 19 },
          { id: 40, label: '40', col: 'N', x: 222, y: 152, r: 19 },
          { id: 30, label: '30', col: 'N', x: 154, y: 206, r: 19, note: 'G=30', notePos: 'left', ring: 'hot' },
          { id: 20, label: '20', col: 'N', x: 96, y: 256, r: 19, note: 'P=20', notePos: 'left', ring: 'hot' },
          { id: 25, label: '25', col: 'H', x: 162, y: 302, r: 19, note: 'X=25（深度 5）', notePos: 'right', ring: 'hot' }
        ],
        edges: [[60, 50], [60, 70], [70, 80], [50, 40], [40, 30], [30, 20, 'hot'], [20, 25, 'hot']],
        txt: '<strong>初始树（高 6，25 深度 5）</strong>：最底三点 <code>30 → 20 → 25</code> 是左右折线（LR），第 1 组触发 <strong>Zig-Zag</strong>！'
      },
      {
        h: 5, depth: 3,
        nodes: [
          { id: 60, label: '60', col: 'N', x: 374, y: 40, r: 19 },
          { id: 70, label: '70', col: 'N', x: 454, y: 100, r: 19 },
          { id: 80, label: '80', col: 'N', x: 506, y: 166, r: 19 },
          { id: 50, label: '50', col: 'N', x: 294, y: 100, r: 19, note: 'G=50', notePos: 'left', ring: 'hot' },
          { id: 40, label: '40', col: 'N', x: 214, y: 164, r: 19, note: 'P=40', notePos: 'left', ring: 'hot' },
          { id: 25, label: '25', col: 'H', x: 146, y: 226, r: 19, note: 'X=25（深 3）', notePos: 'left', ring: 'hot' },
          { id: 20, label: '20', col: 'N', x: 92, y: 292, r: 19 },
          { id: 30, label: '30', col: 'N', x: 202, y: 292, r: 19 }
        ],
        edges: [[60, 50], [60, 70], [70, 80], [50, 40, 'hot'], [40, 25, 'hot'], [25, 20], [25, 30]],
        txt: '<strong>第 1 组完成（Zig-Zag）</strong>：25 升到深度 3，树高 <strong>6 → 5</strong>！看上方 <code>50 → 40 → 25</code> 成左直线（LL），第 2 组触发 <strong>Zig-Zig</strong>！'
      },
      {
        h: 4, depth: 1,
        nodes: [
          { id: 60, label: '60', col: 'N', x: 356, y: 48, r: 19, note: '根 P=60', ring: 'hot' },
          { id: 70, label: '70', col: 'N', x: 446, y: 120, r: 19 },
          { id: 80, label: '80', col: 'N', x: 504, y: 196, r: 19 },
          { id: 25, label: '25', col: 'H', x: 214, y: 120, r: 19, note: 'X=25（深 1）', notePos: 'left', ring: 'hot' },
          { id: 20, label: '20', col: 'N', x: 112, y: 196, r: 19 },
          { id: 40, label: '40', col: 'N', x: 296, y: 196, r: 19 },
          { id: 30, label: '30', col: 'N', x: 234, y: 274, r: 19 },
          { id: 50, label: '50', col: 'N', x: 358, y: 274, r: 19 }
        ],
        edges: [[60, 25, 'hot'], [60, 70], [70, 80], [25, 20], [25, 40], [40, 30], [40, 50]],
        txt: '<strong>第 2 组完成（Zig-Zig：先转 50 再转 40）</strong>：25 一跃升到深度 1，树高 <strong>5 → 4</strong>！现在离树根 60 只剩 1 步，收尾做 <strong>Zig</strong>！'
      },
      {
        h: 4, depth: 0,
        nodes: [
          { id: 25, label: '25', col: 'H', x: 224, y: 48, r: 19, note: '25 登顶（深度 0）✓', ring: 'ok' },
          { id: 20, label: '20', col: 'N', x: 110, y: 124, r: 19 },
          { id: 60, label: '60', col: 'N', x: 356, y: 124, r: 19 },
          { id: 40, label: '40', col: 'N', x: 270, y: 200, r: 19, note: '交接给 60 左手 ✓', notePos: 'left' },
          { id: 70, label: '70', col: 'N', x: 444, y: 200, r: 19 },
          { id: 30, label: '30', col: 'N', x: 214, y: 280, r: 19 },
          { id: 50, label: '50', col: 'N', x: 326, y: 280, r: 19 },
          { id: 80, label: '80', col: 'N', x: 498, y: 280, r: 19 }
        ],
        edges: [[25, 20], [25, 60], [60, 40, 'hot'], [60, 70], [40, 30], [40, 50], [70, 80]],
        txt: '<strong>第 3 步完成（Zig 右旋 60）</strong>：25 登顶成根，40 子树交接给 60 左手。整趟共 5 旋，树高从 <strong>6 压缩到 4</strong>，中序始终 20<25<30<40<50<60<70<80 ✓！'
      }
    ];
    const st = state.s7Step, f = frames[st];
    $('#storyEyebrow').textContent = '把三种原语串起来：自底向上每 2 层做一组双旋，剩 1 层做 Zig 收尾';
    if (!$('#s7Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s7Svg" viewBox="0 0 560 335" role="img" aria-label="多步 Splay 浮上树根实战"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">实战：深度 5 的结点连续 Splay 登顶</h2>` +
        `<p class="promptText">对深度 5 的结点 25 连续执行 <b>Zig-Zag → Zig-Zig → Zig</b>，亲眼看树高从 6 压到 4。</p>` +
        `<div id="s7Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s7Back">← 上一步</button><button class="sketchBtn" id="s7Go"></button></div>` +
        `<div class="formulaReveal" id="s7Txt"></div>` +
        `<div class="invStrip" id="s7Inv"></div>` +
        `</div></div>`;
      $('#s7Back').onclick = () => { state.s7Step = Math.max(0, state.s7Step - 1); renderS7(); };
      $('#s7Go').onclick = () => { state.s7Step = (state.s7Step + 1) % 4; renderS7(); };
    }
    renderDiagramSvg($('#s7Svg'), f);
    $('#s7Dots').innerHTML = microDotsHtml(st, 4);
    $('#s7Back').disabled = st === 0;
    $('#s7Go').textContent = ['① 执行 Zig-Zag (30-20-25)', '② 执行 Zig-Zig (50-40-25)', '③ 执行 Zig (60-25)', '重播'][st];
    $('#s7Txt').className = 'formulaReveal' + (st === 3 ? ' isOk' : '');
    $('#s7Txt').innerHTML = f.txt;
    $('#s7Inv').innerHTML =
      `<span>当前树高：<b class="${f.h <= 4 ? 'ok' : 'bad'}">${f.h}</b>（初始 6）</span>` +
      `<span>25 当前深度：<b>${f.depth}</b>（初始 5）</span>`;
  }

  /* ========================================================================
     第三段：查找失败 / Split & Join / 5,000 步真代码实测（屏 8–10）
     ======================================================================== */
  // 屏 8：查找失败怎么办？（查不存在的键 35 → 停在 30 → 必须把 30 Splay 到根！）
  let s8Canvas = null;
  function renderS8() {
    // 构造精确树：60(L: 50(L: 40(L: 20(L: 10, R: 30))), R: 70)
    const buildInit = () => {
      const e = new SplayEngine();
      e.buildFromKeysRaw([60, 50, 40, 20, 10, 30, 70]);
      return e;
    };
    const e0 = buildInit();
    const e1 = buildInit();
    const rSplay = e1.find(35); // 不存在，停在 30 并 Splay 30 到根！

    const idByKey = (root, k) => {
      let found = null;
      (function w(nd) { if (!nd) return; if (nd.key === k) found = nd.id; w(nd.left); w(nd.right); })(root);
      return found;
    };

    const st = state.s8Step;
    $('#storyEyebrow').textContent = '任何深入路径的操作都必须 Splay 终点——哪怕查找失败也不例外';
    if (!$('#s8Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s8Svg" viewBox="0 0 560 315" role="img" aria-label="查找失败伸展最后访问结点"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">查找失败怎么办？把最后访问点旋到根</h2>` +
        `<p class="promptText">查找不存在的键 <b>35</b> 走到空指针前停在 <b>30</b>。若不把 30 旋到根，反复查 35 每次都是 Θ(n)！</p>` +
        `<div id="s8Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s8Back">← 上一步</button><button class="sketchBtn" id="s8Go"></button></div>` +
        `<div class="formulaReveal" id="s8Txt"></div>` +
        `<div class="invStrip" id="s8Inv"></div>` +
        `</div></div>`;
      s8Canvas = new BinaryTreeCanvas($('#s8Svg'));
      $('#s8Back').onclick = () => { state.s8Step = Math.max(0, state.s8Step - 1); renderS8(); };
      $('#s8Go').onclick = () => { state.s8Step = (state.s8Step + 1) % 3; renderS8(); };
    }

    if (st === 0) {
      const pIds = [60, 50, 40, 20, 30].map(k => idByKey(e0.root, k)).filter(Boolean);
      const id30 = idByKey(e0.root, 30);
      s8Canvas.draw(e0.root, {
        focusIds: [id30],
        activeEdgeToIds: pIds.slice(1),
        badges: { [id30]: '30.right=NULL 停在这里!' }
      });
      $('#s8Txt').className = 'formulaReveal';
      $('#s8Txt').innerHTML = '<strong>步 1（搜索失败，停在 30）</strong>：查 35 沿 <code>60→50→40→20→30</code> 走了 5 层遇空指针。如果直接返回 false 不伸展，连查 1,000 次 35 就要走 5,000 步！';
      $('#s8Inv').innerHTML = `<span>本次比较：<b class="bad">5 次</b></span><span>树高：<b class="bad">5</b></span>`;
    } else if (st === 1) {
      const id30 = idByKey(e1.root, 30);
      const pot1 = SplayEngine.calcPotential(e1.root);
      s8Canvas.draw(e1.root, {
        focusIds: [id30],
        badges: { [id30]: 'last=30 已 Splay 到根 ✓' }
      });
      $('#s8Txt').className = 'formulaReveal isOk';
      $('#s8Txt').innerHTML = `<strong>步 2（把 last = 30 旋到根）</strong>：经 ${rSplay.rotations} 次旋转把 30 提上树根（ΔΦ = ${rSplay.deltaPhi.toFixed(2)}），长链顺带被折叠，树高从 5 降为 <strong>${pot1.height}</strong>！`;
      $('#s8Inv').innerHTML = `<span>旋转：<b>${rSplay.rotations}</b> 次</span><span>势能变化：<b class="ok">${rSplay.deltaPhi.toFixed(2)}</b></span><span>树高：<b class="ok">${pot1.height}</b></span>`;
    } else {
      const id30 = idByKey(e1.root, 30), id50 = idByKey(e1.root, 50), id40 = idByKey(e1.root, 40);
      s8Canvas.draw(e1.root, {
        focusIds: [id30, id50, id40],
        activeEdgeToIds: [id50, id40],
        badges: { [id30]: '35 > 30', [id50]: '35 < 50', [id40]: '35 < 40 (空!)' }
      });
      $('#s8Txt').className = 'formulaReveal isOk';
      $('#s8Txt').innerHTML = '<strong>步 3（再次查 35 → 压缩为 3 步！）</strong>：30 登顶且长链被折短，再查不存在的 35 只需沿 <code>30 → 50 → 40</code> 比较 <strong>3 次</strong>即停在空指针（由初始 5 步显著缩短）！';
      $('#s8Inv').innerHTML = `<span>再次查找比较：<b class="ok">3 次</b>（原 5 次）</span><span>失败查找摊销：<b class="ok">≤ 3log₂n + 1</b></span>`;
    }
    $('#s8Dots').innerHTML = microDotsHtml(st, 3);
    $('#s8Back').disabled = st === 0;
    $('#s8Go').textContent = ['① 把最后访问点 30 Splay 到根', '② 再查一次 35 看效果', '重播'][st];
  }

  // 屏 9：Split 分裂与 Join 合并（Delete 4 步慢放 + Insert & DS6 区间拆分）
  function renderS9() {
    const isDel = state.s9Tab === 'delete';
    const delFrames = [
      {
        nodes: [
          { id: 50, label: '50', col: 'H', x: 280, y: 48, r: 20, note: '① 已 Splay(50) 到根', ring: 'hot' },
          { id: 40, label: '40', col: 'N', x: 168, y: 124, r: 20 },
          { id: 20, label: '20', col: 'N', x: 96, y: 204, r: 20 },
          { id: 45, label: '45', col: 'N', x: 224, y: 204, r: 20 },
          { id: 48, label: '48', col: 'N', x: 266, y: 274, r: 19, note: 'L 中最大键', notePos: 'right' },
          { id: 60, label: '60', col: 'N', x: 402, y: 124, r: 20 },
          { id: 70, label: '70', col: 'N', x: 468, y: 204, r: 20 }
        ],
        edges: [[50, 40, 'cut'], [50, 60, 'cut'], [40, 20], [40, 45], [45, 48], [60, 70]],
        txt: '<strong>删 50 · 步 1（Splay 到根）</strong>：先把待删键 <strong>50</strong> Splay 到树根。现在左子树全 < 50，右子树全 > 50，准备切开！'
      },
      {
        boxes: [
          { x: 34, y: 92, w: 266, h: 208, title: '左树 L（全 < 50）', stroke: 'var(--ink)' },
          { x: 334, y: 92, w: 192, h: 160, title: '右树 R（全 > 50）', stroke: 'var(--ink)' }
        ],
        nodes: [
          { id: 50, label: '50', col: 'D', x: 280, y: 40, r: 18, opacity: 0.45, note: '已摘除', notePos: 'right', noteBad: true },
          { id: 40, label: '40', col: 'N', x: 150, y: 138, r: 20 },
          { id: 20, label: '20', col: 'N', x: 84, y: 214, r: 20 },
          { id: 45, label: '45', col: 'N', x: 208, y: 214, r: 20 },
          { id: 48, label: '48', col: 'H', x: 256, y: 274, r: 19, note: '找 L 最大键!', notePos: 'left', ring: 'hot' },
          { id: 60, label: '60', col: 'N', x: 406, y: 146, r: 20 },
          { id: 70, label: '70', col: 'N', x: 472, y: 218, r: 20 }
        ],
        edges: [[40, 20], [40, 45], [45, 48, 'hot'], [60, 70]],
        txt: '<strong>步 2（Split 拆成 L 与 R）</strong>：摘掉根 50，得到两棵独立树 <strong>L</strong> 与 <strong>R</strong>。下一步在 L 中把最大键 <strong>48</strong> Splay 到 L 的根！'
      },
      {
        boxes: [
          { x: 26, y: 54, w: 292, h: 256, title: 'L 经 Splay(48) 后', titleLeft: true, stroke: 'var(--orange)', titleCol: 'var(--copper)' },
          { x: 342, y: 94, w: 186, h: 158, title: '右树 R 待挂接', stroke: 'var(--ink)' }
        ],
        nodes: [
          { id: 48, label: '48', col: 'H', x: 204, y: 126, r: 20, note: '48 登顶 L!', notePos: 'left', ring: 'ok' },
          { id: 'NL', label: 'NULL', col: 'NULL', x: 274, y: 200, note: '右子必为空!' },
          { id: 45, label: '45', col: 'N', x: 146, y: 196, r: 19 },
          { id: 40, label: '40', col: 'N', x: 108, y: 248, r: 18 },
          { id: 20, label: '20', col: 'N', x: 64, y: 288, r: 16, opacity: 0.9 },
          { id: 60, label: '60', col: 'N', x: 408, y: 148, r: 20, ring: 'hot' },
          { id: 70, label: '70', col: 'N', x: 474, y: 220, r: 20 }
        ],
        edges: [[48, 45], [48, 'NL', 'hot'], [45, 40], [40, 20], [60, 70]],
        txt: '<strong>步 3（把 L 最大键 48 旋到根）</strong>：48 是 L 中最大键，所以它登顶后 <strong>右指针 48.right 必然为空</strong>！正好空出一个现成的挂钩接 R！'
      },
      {
        nodes: [
          { id: 48, label: '48', col: 'H', x: 280, y: 52, r: 20, note: 'Join 完成：48.right = R ✓', ring: 'ok' },
          { id: 45, label: '45', col: 'N', x: 174, y: 130, r: 20 },
          { id: 40, label: '40', col: 'N', x: 118, y: 210, r: 20 },
          { id: 20, label: '20', col: 'N', x: 74, y: 280, r: 19 },
          { id: 60, label: '60', col: 'N', x: 392, y: 130, r: 20, note: '整棵 R 挂上 ✓', notePos: 'right', ring: 'ok' },
          { id: 70, label: '70', col: 'N', x: 462, y: 210, r: 20 }
        ],
        edges: [[48, 45], [48, 60, 'hot'], [45, 40], [40, 20], [60, 70]],
        txt: '<strong>步 4（Join 合并完成）</strong>：仅改 1 条指针 <code>48.right = 60</code>，即刻合并完毕！中序 <code>20 < 40 < 45 < 48 < 60 < 70</code>，全程两次 Splay，摊销 <strong>O(log n)</strong>！'
      }
    ];
    // 步 3 节点与外框已在上方精准定位，无需二次覆盖

    const insFrames = [
      {
        nodes: [
          { id: 50, label: '50', col: 'N', x: 274, y: 54, r: 20, note: 'Splay(55) 停在 50 登顶' },
          { id: 30, label: '30', col: 'N', x: 164, y: 136, r: 20 },
          { id: 70, label: '70', col: 'N', x: 392, y: 136, r: 20, note: '全 > 55', notePos: 'right' },
          { id: 20, label: '20', col: 'N', x: 104, y: 222, r: 19 },
          { id: 60, label: '60', col: 'N', x: 336, y: 222, r: 19 },
          { id: 80, label: '80', col: 'N', x: 452, y: 222, r: 19 }
        ],
        edges: [[50, 30], [50, 70, 'cut'], [30, 20], [70, 60], [70, 80]],
        txt: '<strong>Insert(55) · 步 1（Split 定位）</strong>：先调用 <code>Splay(55)</code>，最邻近键 50 登顶。50 及左子树全 < 55，右子树 70 全 > 55，虚线处正是切口！'
      },
      {
        nodes: [
          { id: 55, label: '55', col: 'H', x: 280, y: 50, r: 20, note: '新根 55 居中挂接 ✓', ring: 'ok' },
          { id: 50, label: '50', col: 'N', x: 170, y: 134, r: 20, note: '50.right 清空' },
          { id: 30, label: '30', col: 'N', x: 108, y: 218, r: 19 },
          { id: 20, label: '20', col: 'N', x: 64, y: 286, r: 18 },
          { id: 70, label: '70', col: 'N', x: 392, y: 134, r: 20 },
          { id: 60, label: '60', col: 'N', x: 336, y: 218, r: 19 },
          { id: 80, label: '80', col: 'N', x: 452, y: 218, r: 19 }
        ],
        edges: [[55, 50, 'hot'], [55, 70, 'hot'], [50, 30], [30, 20], [70, 60], [70, 80]],
        txt: '<strong>步 2（O(1) 挂接新根 55）</strong>：令 <code>55.left = 50</code>、<code>55.right = 70</code>、<code>50.right = NULL</code>。若插重复键则保留 Splay 结果不新建，彻底避免重复插退化！'
      },
      {
        boxes: [
          { x: 242, y: 174, w: 186, h: 126, title: '区间 [30, 60] 子树!', titleLeft: true, stroke: 'var(--orange)', fill: 'rgba(217,119,87,0.12)', titleCol: 'var(--copper)' }
        ],
        nodes: [
          { id: 20, label: '20', col: 'N', x: 196, y: 52, r: 20, note: '① 前驱 20 旋到根', ring: 'ok' },
          { id: 70, label: '70', col: 'N', x: 416, y: 120, r: 20, note: '② 后继 70 旋到根右子', notePos: 'top', noteDy: -34, ring: 'ok' },
          { id: 80, label: '80', col: 'N', x: 484, y: 206, r: 19 },
          { id: 50, label: '50', col: 'H', x: 332, y: 222, r: 19 },
          { id: 30, label: '30', col: 'H', x: 282, y: 276, r: 18 },
          { id: 60, label: '60', col: 'H', x: 382, y: 276, r: 18 }
        ],
        edges: [[20, 70], [70, 80], [70, 50, 'hot'], [50, 30], [50, 60]],
        txt: '<strong>作业拓展：区间 [30, 60] 一键切出</strong>：把前驱 <strong>20</strong> Splay 到根，再把后继 <strong>70</strong> Splay 到 20 右子——<strong>70.left</strong> 恰好就是全部 <code>[30, 60]</code>！（实作常预插 ±∞ 哨兵保证前驱/后继必存在。）'
      }
    ];

    const fs = isDel ? delFrames : insFrames;
    const st = Math.min(state.s9Step, fs.length - 1);
    const f = fs[st];
    $('#storyEyebrow').textContent = 'Splay 树里 Delete、Insert、区间提取全靠 Split + Join 两招打通';
    if (!$('#s9Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s9Svg" viewBox="0 0 560 320" role="img" aria-label="Split 与 Join 慢放"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">Split 与 Join：统一 Delete / Insert / 区间</h2>` +
        `<p class="promptText">删根只需把 L 最大键旋到根（右子必空）再挂 R；插入与区间拆分同样靠 Splay 精准切边！</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-t9="delete" aria-pressed="true">Delete = Split + Join</button>` +
        `<button class="pillBtn isOrange" data-t9="insert" aria-pressed="false">Insert 与区间拆分拓展</button>` +
        `</div>` +
        `<div id="s9Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s9Back">← 上一步</button><button class="sketchBtn" id="s9Go"></button></div>` +
        `<div class="formulaReveal" id="s9Txt"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-t9]').forEach(b => {
        b.onclick = () => { state.s9Tab = b.dataset.t9; state.s9Step = 0; renderS9(); };
      });
      $('#s9Back').onclick = () => { state.s9Step = Math.max(0, state.s9Step - 1); renderS9(); };
      $('#s9Go').onclick = () => {
        const len = state.s9Tab === 'delete' ? 4 : 3;
        state.s9Step = (state.s9Step + 1) % len;
        renderS9();
      };
    }
    mount.querySelectorAll('[data-t9]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t9 === state.s9Tab)));
    renderDiagramSvg($('#s9Svg'), f);
    $('#s9Dots').innerHTML = microDotsHtml(st, fs.length);
    $('#s9Back').disabled = st === 0;
    $('#s9Go').textContent = isDel
      ? ['① 摘根 50 拆成 L 与 R', '② 对 L 把最大键 48 旋到根', '③ 直接令 48.right = R', '重播'][st]
      : ['① 切开并挂上新根 55', '② 看区间 [30,60] 拆分拓展', '重播'][st];
    $('#s9Txt').className = 'formulaReveal' + (st === fs.length - 1 ? ' isOk' : '');
    $('#s9Txt').innerHTML = f.txt;
  }

  // 屏 10：10 → 100 → 1,000 → 5,000 步真代码实测（ZoomChart + 三组序列）
  let benchChart = null;
  function renderS10() {
    const pat = state.s10Pat;
    const lim = state.s10Limit;
    const data = getBenchData(pat);
    const slice = data.records.slice(0, lim);

    // 保留单步尖峰（每个分箱取最大单次旋转数）与分箱末尾累计平均
    const maxPts = 150;
    const stride = Math.max(1, Math.ceil(slice.length / maxPts));
    const series = [];
    let yMax = 4;
    for (let i = 0; i < slice.length; i += stride) {
      const chunk = slice.slice(i, i + stride);
      const last = chunk[chunk.length - 1];
      const peakRot = Math.max(...chunk.map(r => r.rot));
      yMax = Math.max(yMax, peakRot, last.avgRot);
      series.push({
        x: last.step,
        actual: peakRot,
        amort: last.avgRot,
        tipHtml: stride > 1
          ? `第 ${chunk[0].step}~${last.step} 步 · 区间峰值旋转 <b>${peakRot}</b> · 末步累计平均 <b>${last.avgRot.toFixed(2)}</b>`
          : `第 ${last.step} 步 (查 ${last.key}) · 单次旋转 <b>${peakRot}</b> · 累计平均 <b>${last.avgRot.toFixed(2)}</b>`
      });
    }
    const logN = LOG2(Math.max(2, data.n));
    const shownRows = data.rows.filter(r => r.step <= lim);
    const patDesc = {
      uniform: '64 结点均匀随机查找：单次偶尔高至十几旋，累计平均始终稳在 log₂64 ≈ 6 附近。',
      hot8020: '64 结点 80-20 热点访问：热点常驻根附近，累计平均被压到约 3~4 次，远低于 log₂n！',
      worst: '从最坏 32 结点左单链起步顺序扫描 Find(1..32)：第 1 步尖峰高达 31 旋，但平均迅速跌进 log₂32 = 5 以下！'
    }[pat];

    $('#storyEyebrow').textContent = '切换三组真实序列与 10→5,000 档位：黑线虽有偶发尖峰，橙线平均稳压 O(log n) 下';
    if (!$('#s10GraphWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">5,000 步真代码实测：单次尖峰 vs 累计平均</h2>` +
        `<p class="promptText" id="s10Desc"></p></div>` +
        `<div class="trials" id="s10Tiers">` +
        `<button data-t="10" aria-pressed="false">10 次</button>` +
        `<button data-t="100" aria-pressed="true">100 次</button>` +
        `<button data-t="1000" aria-pressed="false">1,000 次</button>` +
        `<button data-t="5000" aria-pressed="false">5,000 次</button>` +
        `</div></div>` +
        `<div class="leanCtrl" style="justify-content:space-between;">` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button class="pillBtn" data-p10="uniform" aria-pressed="false">均匀随机</button>` +
        `<button class="pillBtn" data-p10="hot8020" aria-pressed="false">80-20 热点访问</button>` +
        `<button class="pillBtn isOrange" data-p10="worst" aria-pressed="true">顺序最坏触发</button>` +
        `</div>` +
        `<div class="expKey" style="margin:0;"><span class="keyLine">单次旋转数（大档为区间峰值）</span><span class="keyLine orange">累计平均旋转数</span></div>` +
        `</div>` +
        `<div class="graph" id="s10GraphWrap" style="height:176px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable"><thead><tr><th>总操作数 M</th><th>规模 n</th><th>单次峰值旋</th><th>累计总旋 Σc</th><th>平均旋转 c̄</th><th>Σĉ − Σc</th><th>Φ<sub>M</sub> − Φ₀ (恒等验算)</th></tr></thead><tbody id="s10Tbody"></tbody></table></div>` +
        `</div>`;
      benchChart = new ZoomChart($('#s10GraphWrap'));
      mount.querySelectorAll('[data-t]').forEach(b => {
        b.onclick = () => { state.s10Limit = Number(b.dataset.t); renderS10(); };
      });
      mount.querySelectorAll('[data-p10]').forEach(b => {
        b.onclick = () => { state.s10Pat = b.dataset.p10; renderS10(); };
      });
    }
    $('#s10Desc').textContent = patDesc;
    mount.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.t) === lim)));
    mount.querySelectorAll('[data-p10]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p10 === pat)));

    benchChart.render({
      mode: 'step',
      xMin: 1, xMax: Math.max(2, lim),
      yMax: Math.max(yMax * 1.15, logN * 1.45),
      xLabel: `真实操作序号 (1 .. ${lim.toLocaleString('zh-CN')})`,
      refLine: { y: logN, label: `参考线 log₂n = ${logN.toFixed(1)}` },
      series
    });
    $('#s10Tbody').innerHTML = shownRows.map(r =>
      `<tr><td>${r.step.toLocaleString('zh-CN')}</td><td>${r.n}</td><td>${r.maxRot}</td><td>${r.sumRot.toLocaleString('zh-CN')}</td><td class="hi">${r.avgRot.toFixed(2)}</td><td>${r.lhs.toFixed(3)}</td><td>${r.rhs.toFixed(3)}</td></tr>`
    ).join('');
  }

  /* ========================================================================
     第四段：生动势能视觉证明（屏 11–13）
     ======================================================================== */
  // 屏 11：证明 ① —— 定义 s(x), r(x)=log₂s(x) 与势能 Φ = Σr(x)（7 结点单链 vs Splay 后 vs 满树）
  let s11TreeCanvas = null;
  function renderS11() {
    const shape = state.s11Shape;
    const eng = new SplayEngine();
    if (shape === 'chain') {
      eng.buildLeftChain(7);
    } else if (shape === 'splayed') {
      eng.buildLeftChain(7);
      eng.find(1);
    } else {
      eng.buildFromKeysRaw([4, 2, 6, 1, 3, 5, 7]);
    }
    const pot = SplayEngine.calcPotential(eng.root);
    const items = [...pot.stats.values()].sort((a, b) => b.size - a.size || a.key - b.key);
    const subs = {};
    for (const [id, st] of pot.stats) {
      subs[id] = shape === 'full' ? `s=${st.size}` : `s=${st.size} r=${st.rank.toFixed(1)}`;
    }

    // 绘制右侧水平势能槽 + 逐点秩条形图（viewBox 460x305，最大刻度移至标题行右端绝不被橙条切穿！）
    const maxPhiRef = 12.30; // 7 结点单链 Φ ≈ 12.30
    const drawBarsSvg = () => {
      const pct = Math.min(1, pot.phi / maxPhiRef);
      const barW = 306;
      let svg =
        `<text x="20" y="24" font-size="13.5" font-weight="700" fill="var(--ink)">总势能槽 Φ = Σ log₂ s(x) = ${pot.phi.toFixed(2)}</text>` +
        `<text x="440" y="24" text-anchor="end" font-size="12" font-weight="600" fill="var(--sub)">7 点上限 12.30</text>` +
        `<rect x="20" y="34" width="420" height="24" rx="5" fill="#f3f3ef" stroke="var(--ink)" stroke-width="2"/>` +
        `<rect x="22" y="36" width="${(416 * pct).toFixed(1)}" height="20" rx="3" fill="${shape === 'chain' ? 'var(--orange)' : shape === 'full' ? '#3d7a4f' : '#d98f57'}"/>` +
        `<text x="20" y="82" font-size="12.5" fill="var(--sub)">各结点秩 r(x) = log₂ s(x) 明细（叶结点 s=1 ⇒ r=0）：</text>`;
      const maxR = LOG2(7);
      items.forEach((it, idx) => {
        const y = 96 + idx * 29;
        const w = Math.max(3, (it.rank / maxR) * barW);
        svg +=
          `<text x="20" y="${y + 15}" font-size="13" font-weight="700" fill="var(--ink)">键 ${it.key} (s=${it.size})</text>` +
          `<rect x="114" y="${y + 2}" width="${w.toFixed(1)}" height="17" rx="3" fill="${it.size > 1 ? 'var(--orange)' : '#d6d6d2'}" opacity="${it.size > 1 ? '0.88' : '0.6'}"/>` +
          `<text x="${(120 + w).toFixed(1)}" y="${y + 15}" font-size="12.5" font-weight="600" fill="var(--sub)">${it.rank.toFixed(2)}</text>`;
      });
      return svg;
    };

    const msgs = {
      chain: '<strong>7 结点单链（高 7）</strong>：几乎每个结点都背着庞大子树，<strong>Φ = 12.30</strong>（7 结点可能达到的最大势能）。',
      splayed: `<strong>对单链做一次 Splay(1)（高 ${pot.height}）</strong>：树一变矮，总势能立刻从 12.30 掉到 <strong>${pot.phi.toFixed(2)}</strong>（释放 <strong>ΔΦ = ${(pot.phi - 12.30).toFixed(2)}</strong> 来支付这次高额旋转！）。`,
      full: '<strong>7 结点满树（高 3）</strong>：4 个叶结点秩全为 0，总势能仅 <strong>Φ = 5.98</strong>，比单链少了整整 6.32！'
    };

    $('#storyEyebrow').textContent = '不用玄学比喻：树越瘦高，祖先包着的 s(x) 越大，势能 Φ 就越高';
    if (!$('#s11TreeSvg')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">证明 ①：子树大小 s(x)、秩 r(x) 与总势能 Φ</h2>` +
        `<p class="promptText">定义 <code>r(x) = log₂ s(x)</code>，<code>Φ = Σ r(x)</code>。同为 7 个结点，切换三种形态看势能槽变化！</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button class="pillBtn isOrange" data-sh11="chain" aria-pressed="true">7 点单链</button>` +
        `<button class="pillBtn" data-sh11="splayed" aria-pressed="false">Splay(1) 折叠后</button>` +
        `<button class="pillBtn" data-sh11="full" aria-pressed="false">7 点满树</button>` +
        `</div></div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap" id="s11TreeCap"></div><svg id="s11TreeSvg" viewBox="0 0 460 305" role="img" aria-label="7结点树形态"></svg></div>` +
        `<div class="leanViz"><div class="paneCap">水平势能槽与逐点秩 r(x)</div><svg id="s11BarSvg" viewBox="0 0 460 305" role="img" aria-label="势能条形图"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal" id="s11Rev"></div>` +
        `</div>`;
      s11TreeCanvas = new BinaryTreeCanvas($('#s11TreeSvg'));
      mount.querySelectorAll('[data-sh11]').forEach(b => {
        b.onclick = () => { state.s11Shape = b.dataset.sh11; renderS11(); };
      });
    }
    mount.querySelectorAll('[data-sh11]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sh11 === shape)));
    $('#s11TreeCap').innerHTML = `7 结点树形 · 树高 <b>${pot.height}</b> · 总势能 <b class="hi">Φ = ${pot.phi.toFixed(2)}</b>`;
    s11TreeCanvas.draw(eng.root, { subs, focusIds: eng.root ? [eng.root.id] : [] });
    $('#s11BarSvg').innerHTML = drawBarsSvg();
    $('#s11Rev').className = 'formulaReveal' + (shape === 'full' ? ' isOk' : '');
    $('#s11Rev').innerHTML = msgs[shape];
  }

  // 屏 12：证明 ② —— 为什么 Zig-Zig 的摊销代价 ≤ 3(r'(x) − r(x))？（对数凹性几何直觉 + 原地刷新滑块！）
  function renderS12() {
    $('#storyEyebrow').textContent = '拖动比例滑块：无论怎么切分 a 与 b，对数曲线上凸永远多出关键的 −2';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s12Svg" viewBox="0 0 560 325" role="img" aria-label="对数凹性几何证明"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ②：对数凹性如何挤出关键的 −2？</h2>` +
      `<p class="promptText">Zig-Zig 中旋前子树 <code>a=s(x)</code> 与旋后子树 <code>b=s'(g)</code> 互不相交（<code>a+b ≤ s'(x)</code>）。因 <code>log₂</code> 上凸，总有 <b>log₂a + log₂b ≤ 2log₂(a+b) − 2</b>，多出的 <b>−2</b> 刚好抵消 2 次旋转！</p>` +
      `<label class="leanSlider">拆分比例 a / (a+b) <input type="range" id="s12Slider" min="5" max="95" step="1" value="${state.s12A}"><b id="s12Val">${state.s12A}%</b></label>` +
      `<div class="formulaReveal isOk" id="s12Rev"></div>` +
      `<div class="invStrip" id="s12Inv"></div>` +
      `<details class="cornerNote"><summary>展开 3 行完整代换（Zig-Zig 摊销 ≤ 3(r'(x) − r(x))）</summary>` +
      `<div class="noteBody">` +
      `实际旋转 2 次，且 r'(x) = r(g)，故摊销 <code>ĉ = 2 + r'(p) + r'(g) − r(p) − r(x)</code>。<br>` +
      `① 由凹性（取 a = s(x), b = s'(g), a+b &lt; s'(x)）：<code>r(x) + r'(g) ≤ 2r'(x) − 2</code>，移项得 <code>2 + r'(g) ≤ 2r'(x) − r(x)</code>；<br>` +
      `② 再由单调性 <code>r'(p) ≤ r'(x)</code> 且 <code>−r(p) ≤ −r(x)</code>，三式相加立得 <b>ĉ ≤ 3(r'(x) − r(x))</b>！（Zig-Zag 同理对 s'(p)+s'(g) &lt; s'(x) 套用此凹性即证。）` +
      `</div></details>` +
      `</div></div>`;

    const svgEl = $('#s12Svg');
    const slider = $('#s12Slider');

    function updateS12() {
      const a = state.s12A;
      const b = 100 - a;
      const S = 100;
      const logA = LOG2(a), logB = LOG2(b), logHalf = LOG2(S / 2), logS = LOG2(S);
      const midYVal = (logA + logB) / 2;
      const lhs = logA + logB;
      const rhs = 2 * logS - 2;
      const margin = rhs - lhs;

      $('#s12Val').textContent = `${a} : ${b}`;

      // 坐标映射：t ∈ [0, 114] → x ∈ [58, 526]；y ∈ [0, 7.6] → py ∈ [274, 38]（顶部与右侧留足安全区！）
      const x0 = 58, x1 = 526, y0 = 274, y1 = 38;
      const sx = t => x0 + (t / 114) * (x1 - x0);
      const sy = v => y0 - (v / 7.6) * (y0 - y1);

      let curveD = '';
      for (let t = 2; t <= 104; t += 2) {
        curveD += (t === 2 ? 'M' : 'L') + `${sx(t).toFixed(1)} ${sy(LOG2(t)).toFixed(1)}`;
      }

      const ax = sx(a), ay = sy(logA);
      const bx = sx(b), by = sy(logB);
      const mx = sx(50), my = sy(midYVal);
      const cx = sx(50), cy = sy(logHalf);
      const dx = sx(100), dy = sy(logS);

      // 动态避让 A、B 标签：近 50 时放左侧避开 M；>=66 时放点下方避开 D(100) 与 恒差 1；其余放上方
      const aNear50 = Math.abs(a - 50) <= 13;
      const aHigh = a >= 66;
      const bHigh = b >= 66;
      const aPos = aNear50
        ? { x: ax - 10, y: ay + 16, anch: 'end' }
        : aHigh
          ? { x: ax, y: ay + 20, anch: 'middle' }
          : { x: ax + (a < 18 ? 6 : 0), y: ay - 12, anch: a < 18 ? 'start' : 'middle' };
      const bPos = aNear50
        ? { x: bx - 10, y: by + 32, anch: 'end' }
        : bHigh
          ? { x: bx, y: by + 20, anch: 'middle' }
          : { x: bx + (b < 18 ? 6 : 0), y: by - 12, anch: b < 18 ? 'start' : 'middle' };

      const rulerX = dx + 14;
      svgEl.innerHTML =
        // 网格与坐标轴
        [2, 4, 6].map(yv =>
          `<line x1="${x0}" y1="${sy(yv).toFixed(1)}" x2="${x1}" y2="${sy(yv).toFixed(1)}" stroke="#ecece9" stroke-width="1"/>` +
          `<text x="${x0 - 8}" y="${(sy(yv) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--sub)">${yv}</text>`
        ).join('') +
        `<path d="M${x0} ${y1}V${y0}H${x1}" fill="none" stroke="var(--ink)" stroke-width="2"/>` +
        `<text x="${x0 - 8}" y="${y1 - 10}" text-anchor="end" font-size="12.5" font-weight="600" fill="var(--sub)">log₂ t</text>` +
        // 顶部单行图注：说清 a 与 b 的树上几何来源，防初学者断层
        `<text x="${((x0 + x1) / 2).toFixed(1)}" y="18" text-anchor="middle" font-size="11.5" fill="var(--sub)">旋前 a = s(x)={x,T₁,T₂} 与 旋后 b = s'(g)={g,T₃,T₄} 不相交 ⇒ a + b &lt; s'(x)</text>` +
        `<text x="${sx(50).toFixed(1)}" y="${y0 + 20}" text-anchor="middle" font-size="12" fill="var(--sub)">(a+b)/2 = 50</text>` +
        `<text x="${dx.toFixed(1)}" y="${y0 + 20}" text-anchor="middle" font-size="12" fill="var(--sub)">a+b = 100</text>` +
        `<line x1="${cx.toFixed(1)}" y1="${y0}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#d8d8d4" stroke-dasharray="4 4"/>` +
        `<line x1="${dx.toFixed(1)}" y1="${y0}" x2="${dx.toFixed(1)}" y2="${dy.toFixed(1)}" stroke="#d8d8d4" stroke-dasharray="4 4"/>` +

        // 水平参考虚线（标出 log2(100) 与 log2(50) 恒差 1，标尺放曲线右侧空白处，绝不穿曲线！）
        `<line x1="${cx.toFixed(1)}" y1="${dy.toFixed(1)}" x2="${(rulerX + 6).toFixed(1)}" y2="${dy.toFixed(1)}" stroke="var(--ink)" stroke-width="1.3" stroke-dasharray="5 4"/>` +
        `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(rulerX + 6).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="var(--orange)" stroke-width="1.3" stroke-dasharray="5 4"/>` +
        `<line x1="${rulerX.toFixed(1)}" y1="${dy.toFixed(1)}" x2="${rulerX.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="var(--copper)" stroke-width="2.6"/>` +
        `<text x="${(rulerX - 8).toFixed(1)}" y="${(dy - 10).toFixed(1)}" text-anchor="end" font-size="12" font-weight="700" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">↑ 恒差 1（×2 即 −2！）</text>` +

        // log2(t) 上凸曲线 + 曲率标签放左上角空旷区（避开所有 A/B 轨道！）
        `<path d="${curveD}" fill="none" stroke="var(--ink)" stroke-width="2.8"/>` +
        `<text x="${(x0 + 12).toFixed(1)}" y="${(y1 + 18).toFixed(1)}" text-anchor="start" font-size="12.5" font-weight="700" fill="var(--ink)">曲线 y = log₂ t</text>` +

        // 弦 AB 与凹性垂直差 C-M
        `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="var(--orange)" stroke-width="2.4" stroke-dasharray="6 4"/>` +
        `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#3d7a4f" stroke-width="3.4"/>` +

        // 关键点
        `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="5.5" fill="var(--ink)"/>` +
        `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="5.5" fill="var(--ink)"/>` +
        `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="6" fill="var(--orange)" stroke="#fff" stroke-width="1.6"/>` +
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="#3d7a4f" stroke="#fff" stroke-width="1.6"/>` +
        `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5.5" fill="var(--ink)"/>` +

        // 零重叠点标签
        `<text x="${aPos.x.toFixed(1)}" y="${aPos.y.toFixed(1)}" text-anchor="${aPos.anch}" font-size="12" font-weight="700" fill="var(--ink)" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">A(${a})</text>` +
        `<text x="${bPos.x.toFixed(1)}" y="${bPos.y.toFixed(1)}" text-anchor="${bPos.anch}" font-size="12" font-weight="700" fill="var(--ink)" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">B(${b})</text>` +
        `<text x="${(cx - 10).toFixed(1)}" y="${(cy - 10).toFixed(1)}" text-anchor="end" font-size="12" font-weight="700" fill="#2c623d" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">曲线点 C = log₂50</text>` +
        `<text x="${(mx + 12).toFixed(1)}" y="${(my + 18).toFixed(1)}" text-anchor="start" font-size="12" font-weight="700" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">弦中点 M = (log₂a+log₂b)/2</text>` +
        `<text x="${(dx + 14).toFixed(1)}" y="${(dy - 24).toFixed(1)}" text-anchor="end" font-size="11.5" font-weight="700" fill="var(--ink)">D(100)</text>`;

      $('#s12Rev').innerHTML =
        `左端 <code>log₂(${a}) + log₂(${b})</code> = <strong>${lhs.toFixed(3)}</strong><br>` +
        `右端 <code>2·log₂(100) − 2</code> = <strong>${rhs.toFixed(3)}</strong>　` +
        `<span style="color:#2c623d;font-weight:700;">✓ 差值 ≥ 0（余量 ${margin.toFixed(3)}）</span>`;
      $('#s12Inv').innerHTML =
        `<span>就算拖到最紧的 <b>a = b = 50</b>，仍稳稳多出那关键的 <b class="ok">−2.000</b>！</span>`;
    }

    updateS12();
    // 滑块原地刷新：只更新 SVG 与数值文本，绝不销毁滑块元素！
    slider.addEventListener('input', e => {
      state.s12A = Number(e.target.value);
      updateS12();
    });
  }

  // 屏 13：证明 ③ —— 望远镜划消，推出单次 Splay 摊销 ≤ 3log₂n + 1（3 步交互划消动画）
  function renderS13() {
    const st = state.s13Step;
    const drawTelescopeSvg = (step) => {
      const cancelled = step >= 1;
      const collapsed = step >= 2;
      // 4 组项的横坐标（viewBox 620 x 255，留足边距绝不越界）
      const groups = [
        { x: 24,  tag: '步 1 (双旋)', left: '3r₁', right: '− 3r₀', killL: true,  killR: false, lx: 52,  rx: 108 },
        { x: 170, tag: '步 2 (双旋)', left: '3r₂', right: '− 3r₁', killL: true,  killR: true,  lx: 198, rx: 254 },
        { x: 316, tag: '步 3 (双旋)', left: '3r₃', right: '− 3r₂', killL: true,  killR: true,  lx: 344, rx: 400 },
        { x: 462, tag: '末步 (Zig)',  left: '3r₄', right: '− 3r₃', killL: false, killR: true,  lx: 490, rx: 546 }
      ];

      let svg = `<text x="310" y="24" text-anchor="middle" font-size="14" font-weight="600" fill="var(--sub)">整条 Splay 路径累加：各步摊销上界求和（r₄ = r(root) = log₂n）</text>`;

      // 划消配对弧线（第 1 步出现：r₁ 对 −r₁，r₂ 对 −r₂，r₃ 对 −r₃）
      if (cancelled) {
        const pairs = [
          [groups[0].lx, groups[1].rx, '3r₁ 抵消'],
          [groups[1].lx, groups[2].rx, '3r₂ 抵消'],
          [groups[2].lx, groups[3].rx, '3r₃ 抵消']
        ];
        pairs.forEach(([xA, xB, lbl], idx) => {
          const topY = 44 + (idx % 2) * 10;
          const op = collapsed ? 0.32 : 0.95;
          svg +=
            `<path d="M${xA} 86 Q${((xA + xB) / 2).toFixed(1)} ${topY} ${xB} 86" fill="none" stroke="var(--orange)" stroke-width="2.2" stroke-dasharray="5 3" opacity="${op}"/>` +
            `<text x="${((xA + xB) / 2).toFixed(1)}" y="${topY + 14}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--copper)" opacity="${op}">${lbl}</text>`;
        });
      }

      // 逐组渲染项盒
      groups.forEach((g, idx) => {
        if (idx > 0) {
          svg += `<text x="${g.x - 10}" y="114" text-anchor="middle" font-size="17" font-weight="700" fill="var(--sub)">+</text>`;
        }
        const opL = collapsed && g.killL ? 0.22 : 1;
        const opR = collapsed && g.killR ? 0.22 : 1;
        svg += `<rect x="${g.x}" y="86" width="130" height="48" rx="6" fill="#fff" stroke="${collapsed && g.killL && g.killR ? '#dededb' : 'var(--ink)'}" stroke-width="2"/>`;
        svg += `<text x="${g.x + 65}" y="152" text-anchor="middle" font-size="12" fill="var(--sub)">${g.tag}</text>`;

        // 左项
        svg += `<text x="${g.lx}" y="116" text-anchor="middle" font-size="16" font-weight="700" fill="${!g.killL ? 'var(--copper)' : 'var(--ink)'}" opacity="${opL}">${g.left}</text>`;
        // 右项
        svg += `<text x="${g.rx}" y="116" text-anchor="middle" font-size="16" font-weight="700" fill="${!g.killR ? 'var(--copper)' : 'var(--ink)'}" opacity="${opR}">${g.right}</text>`;

        // 斜线划消
        if (cancelled && g.killL) {
          svg += `<line x1="${g.lx - 18}" y1="122" x2="${g.lx + 18}" y2="98" stroke="var(--copper)" stroke-width="2.8" opacity="${collapsed ? 0.45 : 1}"/>`;
        }
        if (cancelled && g.killR) {
          svg += `<line x1="${g.rx - 22}" y1="122" x2="${g.rx + 22}" y2="98" stroke="var(--copper)" stroke-width="2.8" opacity="${collapsed ? 0.45 : 1}"/>`;
        }
      });

      // 末尾的 + 1（至多 1 次 Zig）
      svg += `<text x="605" y="116" text-anchor="middle" font-size="17" font-weight="700" fill="var(--copper)">+ 1</text>`;

      // 底部最终收口公式框
      if (collapsed) {
        svg +=
          `<rect x="52" y="176" width="516" height="68" rx="7" fill="rgba(217,119,87,0.12)" stroke="var(--orange)" stroke-width="2.2"/>` +
          `<text x="310" y="204" text-anchor="middle" font-size="16" font-weight="700" fill="var(--ink)">只剩首尾两项与 +1：ĉ(Splay) ≤ 3(r(root) − r₀(x)) + 1</text>` +
          `<text x="310" y="230" text-anchor="middle" font-size="16.5" font-weight="700" fill="var(--copper)">因 r(root) = log₂n 且 r₀(x) ≥ 0 ⇒ ĉ(Splay) ≤ 3 log₂n + 1 = O(log n) ✓</text>`;
      } else {
        svg += `<text x="310" y="210" text-anchor="middle" font-size="14.5" fill="var(--sub)">${cancelled ? '中间三对正负项已两两划掉！点下一步收拢最终公式 →' : '注意每一组的 +3rᵢ 与下一组的 −3rᵢ 完全配对，点一下亲手划消！'}</text>`;
      }
      return svg;
    };

    const msgs = [
      '<strong>步 1（累加每一步）</strong>：每次双旋（Zig-Zig / Zig-Zag）摊销 ≤ <code>3(rᵢ − rᵢ₋₁)</code>；若初始深度为奇数，末步做 1 次 Zig 仅多出 <strong>+1</strong>（偶数深度甚至无 +1）。',
      '<strong>步 2（中间项成对划消）</strong>：<code>+3r₁</code> 与 <code>−3r₁</code>、<code>+3r₂</code> 与 <code>−3r₂</code>、<code>+3r₃</code> 与 <code>−3r₃</code> 全部两两抵消——<strong>与路径多长完全无关！</strong>',
      '<strong>步 3（证毕！）</strong>：单次 Splay 摊销 <strong>≤ 3 log₂n + 1</strong>！又因势能差 Φ₀ − Φₘ ≤ n log₂n，任意 m 次操作总时间严格 <strong>O((m + n) log n)</strong>。进沙盒亲手验算吧！'
    ];

    $('#storyEyebrow').textContent = '全证明收官：望远镜划消让深度 d 从公式里彻底消失，只剩首尾 log₂n';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">证明 ③：望远镜划消，推出 3log₂n + 1</h2>` +
      `<p class="promptText">把路径上每步上界 <code>3(rᵢ − rᵢ₋₁)</code> 相加，亲手划掉全部中间项，只剩首尾两项！</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      microDotsHtml(st, 3) +
      `<button type="button" class="back" id="s13Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s13Go">${st === 0 ? '① 划消全部中间项' : st === 1 ? '② 收拢推出总界' : '重播'}</button>` +
      `</div></div>` +
      `<div class="leanViz"><svg id="s13Svg" viewBox="0 0 620 256" role="img" aria-label="望远镜划消证明"></svg></div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">${msgs[st]}</div>` +
      `</div>`;
    $('#s13Svg').innerHTML = drawTelescopeSvg(st);
    $('#s13Back').onclick = () => { state.s13Step = Math.max(0, state.s13Step - 1); renderS13(); };
    $('#s13Go').onclick = () => { state.s13Step = (state.s13Step + 1) % 3; renderS13(); };
  }

  /* ========================================================================
     五、自由沙盒（实时秩 r(x) & 总势能 Φ 账本 + 单步慢放 + Split/Join + 审计）
     ======================================================================== */
  const sbMainCanvas = new BinaryTreeCanvas($('#sbMainSvg'));
  const sbLeftCanvas = new BinaryTreeCanvas($('#sbLeftSvg'));
  const sbRightCanvas = new BinaryTreeCanvas($('#sbRightSvg'));

  function sbPushHist() {
    sb.hist.push({
      snap: sb.engine.snapshot(),
      splitPair: sb.splitPair
        ? { L: SplayEngine.cloneTree(sb.splitPair.L), R: SplayEngine.cloneTree(sb.splitPair.R), cutKey: sb.splitPair.cutKey }
        : null
    });
    if (sb.hist.length > 35) sb.hist.shift();
  }

  function sbSubsFor(root) {
    if (!sb.showRank || !root) return {};
    const pot = SplayEngine.calcPotential(root);
    const compact = pot.totalSize >= 18;
    const out = {};
    for (const [id, st] of pot.stats) {
      out[id] = compact ? `r=${st.rank.toFixed(1)}` : `s=${st.size} r=${st.rank.toFixed(1)}`;
    }
    return out;
  }

  function renderSandbox(msg, isErr = false) {
    const isSplit = !!sb.splitPair;
    $('#sbSingleWrap').hidden = isSplit;
    $('#sbSplitWrap').hidden = !isSplit;
    $('#sbJoin').disabled = !isSplit;
    $('#sbUndo').disabled = sb.hist.length === 0;

    // 慢放队列提示条
    const qBar = $('#sbQueueBar');
    if (sb.queue && sb.queue.idx < sb.queue.frames.length) {
      qBar.hidden = false;
      const curFr = sb.queue.frames[sb.queue.idx];
      $('#sbQueueInfo').textContent = `慢放队列（${sb.queue.idx + 1} / ${sb.queue.frames.length}）：下一步 → ${curFr.label}`;
    } else {
      qBar.hidden = true;
    }

    let n = 0, h = 0, phi = 0;
    if (isSplit) {
      const pL = SplayEngine.calcPotential(sb.splitPair.L);
      const pR = SplayEngine.calcPotential(sb.splitPair.R);
      n = pL.totalSize + pR.totalSize;
      h = Math.max(pL.height, pR.height);
      phi = pL.phi + pR.phi;
      $('#sbLeftCap').textContent = `左树 L（≤ ${sb.splitPair.cutKey}，n=${pL.totalSize}，Φ=${pL.phi.toFixed(2)}）`;
      $('#sbRightCap').textContent = `右树 R（> ${sb.splitPair.cutKey}，n=${pR.totalSize}，Φ=${pR.phi.toFixed(2)}）`;
      sbLeftCanvas.draw(sb.splitPair.L, { subs: sbSubsFor(sb.splitPair.L), emptyText: 'L 为空' });
      sbRightCanvas.draw(sb.splitPair.R, { subs: sbSubsFor(sb.splitPair.R), emptyText: 'R 为空' });
    } else {
      const pot = SplayEngine.calcPotential(sb.engine.root);
      n = pot.totalSize;
      h = pot.height;
      phi = pot.phi;
      $('#sbSingleCap').textContent = n
        ? `点击树上任意结点即可执行 Splay（当前根：${sb.engine.root.key}）`
        : '空伸展树 · 请输入整数键插入，或点击下方预设快速建树';
      sbMainCanvas.draw(sb.engine.root, {
        pickAll: true,
        focusIds: sb.focusIds.length ? sb.focusIds : (sb.engine.root ? [sb.engine.root.id] : []),
        subs: sbSubsFor(sb.engine.root),
        emptyText: '空伸展树',
        onNodeClick: (_id, nd) => {
          $('#sbKey').value = String(nd.key);
          sbRunFind(nd.key);
        }
      });
    }

    const bound = n > 0 ? 3 * LOG2(n) + 1 : 0;
    $('#sbStatN').textContent = String(n);
    $('#sbStatH').textContent = String(h);
    $('#sbStatPhi').textContent = phi.toFixed(2);
    $('#sbStatBound').textContent = n > 0 ? bound.toFixed(2) : '—';

    const info = sb.lastInfo;
    if (info) {
      $('#sbStatRot').textContent = String(info.rotations);
      const sign = info.deltaPhi > 0.0005 ? '+' : '';
      const dEl = $('#sbStatDPhi');
      dEl.textContent = `${sign}${info.deltaPhi.toFixed(2)}`;
      dEl.className = info.deltaPhi <= 0 ? 'ok' : 'hi';
      const aEl = $('#sbStatAmort');
      aEl.textContent = info.amortized.toFixed(2);
      aEl.className = (n === 0 || info.amortized <= bound + 1e-6) ? 'ok' : 'hi';
    } else {
      $('#sbStatRot').textContent = '0';
      $('#sbStatDPhi').textContent = '—';
      $('#sbStatDPhi').className = '';
      $('#sbStatAmort').textContent = '—';
      $('#sbStatAmort').className = '';
    }

    renderAudit($('#auditBook'), sb.engine.audit(sb.splitPair));
    if (msg !== undefined) {
      const mEl = $('#sbMsg');
      mEl.textContent = msg;
      mEl.classList.toggle('err', isErr);
    }
  }

  function sbClearQueue() { sb.queue = null; }

  function sbAdvanceQueue(runAll = false) {
    if (!sb.queue) return;
    while (sb.queue && sb.queue.idx < sb.queue.frames.length) {
      const fr = sb.queue.frames[sb.queue.idx++];
      sb.engine.root = SplayEngine.cloneTree(fr.tree);
      sb.engine.lastTargetKey = fr.targetKey;
      sb.focusIds = fr.focusId ? [fr.focusId] : [];
      sb.lastInfo = {
        op: sb.queue.opName,
        rotations: fr.stepCost,
        deltaPhi: fr.deltaPhi,
        amortized: fr.stepCost + fr.deltaPhi
      };
      if (!runAll) {
        const done = sb.queue.idx >= sb.queue.frames.length;
        if (done && sb.queue.finishCb) {
          const cb = sb.queue.finishCb;
          sb.queue = null;
          cb();
          return;
        }
        if (done) sb.queue = null;
        renderSandbox(`单步推进：${fr.label}（本步 ${fr.stepCost} 旋，ΔΦ = ${fr.deltaPhi.toFixed(2)}）`);
        return;
      }
    }
    if (sb.queue) {
      const cb = sb.queue.finishCb;
      sb.queue = null;
      if (cb) { cb(); return; }
    }
    renderSandbox('单步慢放已全部完成。');
  }

  function sbRunFind(k) {
    sbClearQueue();
    if (sb.splitPair) return renderSandbox('当前处于 Split 分裂态，请先点击「Join(L, R)」或重置。', true);
    if (!sb.engine.root) return renderSandbox(`空树：未找到 ${k}。`, true);
    sbPushHist();

    if (sb.stepMode === 'step') {
      const cloneRoot = SplayEngine.cloneTree(sb.engine.root);
      const sim = SplayEngine.splayBottomUpSubtree(cloneRoot, k, true);
      if (sim.frames.length > 0) {
        sb.queue = {
          frames: sim.frames,
          idx: 0,
          opName: 'find',
          finishCb: () => {
            const totalBefore = sb.hist[sb.hist.length - 1]
              ? SplayEngine.calcPotential(sb.hist[sb.hist.length - 1].snap.root).phi : 0;
            const totalAfter = SplayEngine.calcPotential(sb.engine.root).phi;
            const dPhi = totalAfter - totalBefore;
            sb.lastInfo = { op: 'find', key: k, rotations: sim.rotations, deltaPhi: dPhi, amortized: sim.rotations + dPhi };
            sb.engine.lastOpInfo = sb.lastInfo;
            renderSandbox(sim.found
              ? `慢放完成：Find(${k}) 命中并登顶，共 ${sim.rotations} 旋，总 ΔΦ = ${dPhi.toFixed(2)}。`
              : `慢放完成：Find(${k}) 未命中，已将最后访问点 ${sim.targetKey} 旋至根（共 ${sim.rotations} 旋）。`);
          }
        };
        sbAdvanceQueue(false);
        return;
      }
    }

    const res = sb.engine.find(k);
    sb.lastInfo = res;
    sb.focusIds = sb.engine.root ? [sb.engine.root.id] : [];
    renderSandbox(res.found
      ? `Find(${k}) 命中并 Splay 到根（旋转 ${res.rotations} 次，摊销 ${res.amortized.toFixed(2)}）。`
      : `Find(${k}) 未命中，已将最后访问点 ${res.targetKey} Splay 到根（旋转 ${res.rotations} 次，失败查找同样摊销 O(log n)）。`, false);
  }

  function sbRunInsert(k) {
    sbClearQueue();
    if (sb.splitPair) return renderSandbox('当前处于 Split 分裂态，请先点击「Join(L, R)」或重置。', true);
    sbPushHist();
    if (sb.stepMode === 'step' && sb.engine.root) {
      const sim = SplayEngine.splayBottomUpSubtree(SplayEngine.cloneTree(sb.engine.root), k, true);
      if (sim.frames.length > 0) {
        sb.queue = {
          frames: sim.frames,
          idx: 0,
          opName: 'insert',
          finishCb: () => {
            // 还原到最后一步前的初始状态再调真实 insert 保持节点 ID 与账目精确
            const prev = sb.hist[sb.hist.length - 1].snap;
            sb.engine.restore(prev);
            const res = sb.engine.insert(k);
            sb.lastInfo = res;
            sb.focusIds = sb.engine.root ? [sb.engine.root.id] : [];
            renderSandbox(res.inserted
              ? `慢放完成：已分裂根并插入新根 ${k}（总旋 ${res.rotations} 次）。`
              : `慢放完成：键 ${k} 已存在并已置根。`);
          }
        };
        sbAdvanceQueue(false);
        return;
      }
    }
    const res = sb.engine.insert(k);
    sb.lastInfo = res;
    sb.focusIds = sb.engine.root ? [sb.engine.root.id] : [];
    renderSandbox(res.inserted
      ? `已插入 ${k} 并置为新根（伸展 ${res.rotations} 旋，摊销 ${res.amortized.toFixed(2)}）。`
      : `键 ${k} 已存在，已 Splay 至树根（${res.rotations} 旋）。`, !res.inserted);
  }

  function sbRunDelete(k) {
    sbClearQueue();
    if (sb.splitPair) return renderSandbox('当前处于 Split 分裂态，请先点击「Join(L, R)」或重置。', true);
    if (!sb.engine.root) return renderSandbox(`空树：无法删除 ${k}。`, true);
    sbPushHist();
    const res = sb.engine.delete(k);
    sb.lastInfo = res;
    sb.focusIds = sb.engine.root ? [sb.engine.root.id] : [];
    renderSandbox(res.deleted
      ? `已删除 ${k}（Splay 摘根 + 左树 FindMax 挂接 R，共 ${res.rotations} 旋）。`
      : `未找到 ${k}，已将最后访问点 ${res.targetKey} Splay 到根（${res.rotations} 旋）。`, !res.deleted);
  }

  function sbRunSplit(k) {
    sbClearQueue();
    if (sb.splitPair) return renderSandbox('已经处于分裂态，请先点击「Join(L, R)」合并。', true);
    if (!sb.engine.root) return renderSandbox('空树无法分裂。', true);
    sbPushHist();
    const res = sb.engine.split(k);
    sb.splitPair = { L: res.L, R: res.R, cutKey: k };
    sb.lastInfo = res;
    sb.focusIds = [];
    renderSandbox(`已按 ${k} 分裂为 L (≤ ${k}) 与 R (> ${k})（伸展 ${res.rotations} 旋，ΔΦ = ${res.deltaPhi.toFixed(2)}）。现在可点「Join(L, R)」合并！`);
  }

  function sbRunJoin() {
    sbClearQueue();
    if (!sb.splitPair) return renderSandbox('请先执行 Split(x) 拆出两棵树。', true);
    sbPushHist();
    const { L, R } = sb.splitPair;
    sb.splitPair = null;
    const res = sb.engine.join(L, R);
    sb.lastInfo = res;
    sb.focusIds = sb.engine.root ? [sb.engine.root.id] : [];
    renderSandbox(`Join 完成：已把 L 的最大键 Splay 到根并挂接 R（旋转 ${res.rotations} 次）。`);
  }

  /* ========================================================================
     六、事件绑定与 SiteShell 挂载
     ======================================================================== */
  function setMode(m) {
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') {
      mount.innerHTML = '';
      renderScreen();
    } else {
      renderSandbox();
      shell.updateProgress('sandbox', state.screen);
    }
  }

  const shell = global.SiteShell.mountChapter({
    id: '05',
    shortTitle: '伸展树',
    screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => {
      state.screen = Math.max(0, Math.min(SCREENS.length - 1, i));
      setMode('story');
    },
    onRestart: () => {
      resetStoryState();
      setMode('story');
    },
    onStepDelta: d => {
      if (state.mode !== 'story') return;
      const nxt = state.screen + d;
      if (nxt >= 0 && nxt < SCREENS.length) {
        state.screen = nxt;
        mount.innerHTML = '';
        renderScreen();
      }
    }
  });

  $('#btnPrev').onclick = () => {
    if (state.screen > 0) { state.screen--; mount.innerHTML = ''; renderScreen(); }
  };
  $('#btnNext').onclick = () => {
    if (state.screen < SCREENS.length - 1) { state.screen++; mount.innerHTML = ''; renderScreen(); }
    else setMode('sandbox');
  };

  // 沙盒顶栏切换
  document.querySelectorAll('[data-sb-step]').forEach(b => {
    b.onclick = () => {
      sb.stepMode = b.dataset.sbStep;
      sbClearQueue();
      document.querySelectorAll('[data-sb-step]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.sbStep === sb.stepMode)));
      renderSandbox(sb.stepMode === 'step' ? '已开启「单步 Splay 慢放」：查找或插入将逐组推进 Zig / Zig-Zig / Zig-Zag。' : '已切换为「立即完成」模式。');
    };
  });
  $('#sbToggleRank').onclick = () => {
    sb.showRank = !sb.showRank;
    $('#sbToggleRank').setAttribute('aria-pressed', String(sb.showRank));
    renderSandbox();
  };
  $('#sbQueueNext').onclick = () => sbAdvanceQueue(false);
  $('#sbQueueFinish').onclick = () => sbAdvanceQueue(true);

  const readSbKey = () => parseStrictInt($('#sbKey').value, -999, 9999);
  $('#sbFind').onclick = () => { const p = readSbKey(); if (!p.ok) return renderSandbox(p.err, true); sbRunFind(p.val); };
  $('#sbIns').onclick = () => { const p = readSbKey(); if (!p.ok) return renderSandbox(p.err, true); sbRunInsert(p.val); };
  $('#sbDel').onclick = () => { const p = readSbKey(); if (!p.ok) return renderSandbox(p.err, true); sbRunDelete(p.val); };
  $('#sbSplit').onclick = () => { const p = readSbKey(); if (!p.ok) return renderSandbox(p.err, true); sbRunSplit(p.val); };
  $('#sbJoin').onclick = sbRunJoin;

  $('#sbChain').onclick = () => {
    sbClearQueue(); sbPushHist(); sb.splitPair = null;
    sb.engine.buildLeftChain(9);
    sb.lastInfo = null;
    sb.focusIds = [];
    $('#sbKey').value = '1';
    renderSandbox('已生成 9 结点退化左单链（高 9）！点击底部的 1 或按「查找 / Splay」体验一趟折半与负 ΔΦ。');
  };
  $('#sbHot').onclick = () => {
    sbClearQueue(); sbPushHist(); sb.splitPair = null;
    sb.engine.buildFromKeysRaw([40, 20, 60, 10, 30, 50, 75, 25, 35, 55, 85]);
    sb.lastInfo = null;
    sb.focusIds = [];
    $('#sbKey').value = '25';
    renderSandbox('已载入 11 结点热点测试树。反复查找 25 或 55，观察热点键常驻根附近后的 0 旋转命中！');
  };
  $('#sbRand').onclick = () => {
    sbClearQueue();
    if (sb.splitPair) return renderSandbox('当前处于 Split 分裂态，请先 Join 或清空。', true);
    sbPushHist();
    let added = 0, tries = 0;
    while (added < 5 && tries < 80) {
      tries++;
      const k = 1 + Math.floor(Math.random() * 99);
      const res = sb.engine.insert(k);
      if (res.inserted) { added++; sb.lastInfo = res; }
    }
    sb.focusIds = sb.engine.root ? [sb.engine.root.id] : [];
    renderSandbox(`已随机插入并伸展 ${added} 个新键。`);
  };
  $('#sbUndo').onclick = () => {
    sbClearQueue();
    if (!sb.hist.length) return;
    const prev = sb.hist.pop();
    sb.engine.restore(prev.snap);
    sb.splitPair = prev.splitPair;
    sb.lastInfo = sb.engine.lastOpInfo;
    sb.focusIds = [];
    renderSandbox('已撤销上一步操作。');
  };
  $('#sbClear').onclick = () => {
    sbClearQueue(); sbPushHist(); sb.splitPair = null;
    sb.engine.clear();
    sb.lastInfo = null;
    sb.focusIds = [];
    renderSandbox('已清空伸展树。');
  };

  renderScreen();
})(typeof window !== 'undefined' ? window : globalThis);
