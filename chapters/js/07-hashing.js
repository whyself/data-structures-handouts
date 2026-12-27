/* ==========================================================================
   第 07 讲：经典 Hash 与布谷鸟 Hash（14 屏引导推演 + 三模式自由沙盒）
   覆盖：
   - 7、Hashing.pptx (5x mod 8 冲突序列、拉链法、开放寻址、乘法散列周期)
   - Hash表的插入删除的实现.pdf（三态 EMPTY / OCCUPIED / DELETED 墓碑与两条不变式）
   - Cuckoo.pdf（双表 O(1) 查找删除、踢出链、布谷鸟图树/单环/双环判环、α<0.5 相变）
   ========================================================================== */
(function (global) {
  'use strict';

  const PHI_A = (Math.sqrt(5) - 1) / 2;

  function isValidKey(k) {
    return typeof k === 'number' && Number.isFinite(k) && Number.isInteger(k);
  }

  function mod(a, m) {
    return ((a % m) + m) % m;
  }

  function gcd(a, b) {
    let x = Math.abs(a), y = Math.abs(b);
    while (y !== 0) { const t = x % y; x = y; y = t; }
    return x;
  }

  function hashDiv(k, m) {
    return mod(k, m);
  }

  function hashMul(k, m) {
    const frac = (Math.abs(k) * PHI_A) % 1;
    return Math.floor(m * frac);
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

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ========================================================================
     一、核心数据结构引擎（兼容浏览器与 Node 单元测试，严拒 NaN / Infinity）
     ======================================================================== */

  /** 拉链法哈希表（头插法） */
  class ChainingTable {
    constructor(m = 7, hashMode = 'div') {
      this.m = m;
      this.hashMode = hashMode;
      this.buckets = Array.from({ length: m }, () => []);
      this.n = 0;
    }

    hash(k) {
      return this.hashMode === 'mul' ? hashMul(k, this.m) : hashDiv(k, this.m);
    }

    find(k) {
      if (!isValidKey(k)) return { found: false, bucket: -1, index: -1, comparisons: 0, visited: [], status: 'INVALID' };
      const b = this.hash(k);
      const list = this.buckets[b];
      const visited = [];
      for (let i = 0; i < list.length; i++) {
        visited.push(list[i]);
        if (list[i] === k) {
          return { found: true, bucket: b, index: i, comparisons: i + 1, visited };
        }
      }
      return { found: false, bucket: b, index: -1, comparisons: list.length, visited };
    }

    insert(k) {
      if (!isValidKey(k)) return { status: 'INVALID', bucket: -1, comparisons: 0 };
      const res = this.find(k);
      if (res.found) return { status: 'EXISTS', bucket: res.bucket, comparisons: res.comparisons };
      this.buckets[res.bucket].unshift(k);
      this.n++;
      return { status: 'OK', bucket: res.bucket, comparisons: res.comparisons };
    }

    delete(k) {
      if (!isValidKey(k)) return { status: 'INVALID', bucket: -1, comparisons: 0 };
      const b = this.hash(k);
      const list = this.buckets[b];
      const idx = list.indexOf(k);
      if (idx === -1) return { status: 'NOT_FOUND', bucket: b, comparisons: list.length };
      list.splice(idx, 1);
      this.n--;
      return { status: 'OK', bucket: b, index: idx, comparisons: idx + 1 };
    }

    allKeys() {
      return this.buckets.flat();
    }

    stats() {
      const alpha = this.n / this.m;
      let maxLen = 0, nonEmpty = 0, succSum = 0;
      for (const list of this.buckets) {
        if (list.length > 0) nonEmpty++;
        if (list.length > maxLen) maxLen = list.length;
        for (let i = 0; i < list.length; i++) succSum += i + 1;
      }
      const empSucc = this.n ? succSum / this.n : 0;
      const theorySucc = this.n ? 1 + alpha / 2 - alpha / (2 * this.n) : 1;
      return {
        n: this.n, m: this.m, alpha, maxLen, nonEmpty,
        empFail: alpha, theoryFail: 1 + alpha, empSucc, theorySucc
      };
    }

    audit() {
      const seen = new Set();
      let dup = false, badMap = false, badVal = false, total = 0, missCount = 0;
      for (let b = 0; b < this.m; b++) {
        for (const k of this.buckets[b]) {
          total++;
          if (!isValidKey(k)) badVal = true;
          if (seen.has(k)) dup = true;
          seen.add(k);
          if (this.hash(k) !== b) badMap = true;
          if (!this.find(k).found) missCount++;
        }
      }
      const st = this.stats();
      return [
        { name: '1. 装载因子监控', ok: Number.isFinite(st.alpha), detail: `α = ${st.n} / ${st.m} = ${st.alpha.toFixed(2)}，最长链 ${st.maxLen}，非空桶 ${st.nonEmpty}/${st.m}` },
        { name: '2. 无重复键与计数一致', ok: !dup && total === this.n, detail: dup ? '检测到重复键' : `桶元素之和 ${total} = n (${this.n})，互异` },
        { name: '3. 所有已存键可正确查回', ok: missCount === 0, detail: missCount === 0 ? `逐键实查 ${total}/${total} 全部命中` : `有 ${missCount} 个键查回失败` },
        { name: '4. 哈希桶映射合法', ok: !badMap, detail: badMap ? '存在键落错桶位' : `全部键严格落于 h(k) 对应桶` },
        { name: '5. 零孤立脏态', ok: !badVal && this.buckets.length === this.m, detail: badVal ? '发现非整数/NaN 脏值' : '全桶为合法整数，零脏指针' }
      ];
    }
  }

  /** 开放寻址法哈希表（三态 EMPTY / OCCUPIED / DELETED，支持反例清空模式） */
  class OpenAddressTable {
    constructor(m = 8, probeType = 'linear', opts = {}) {
      this.m = m;
      this.probeType = probeType; // 'linear' | 'quad' | 'double'
      this.hashFn = opts.hashFn || (k => mod(k, m));
      this.brokenDelete = !!opts.brokenDelete;
      this.reserveEmpty = opts.reserveEmpty !== false;
      this.slots = Array.from({ length: m }, () => ({ state: 'EMPTY', key: null }));
      this.n = 0;
      this.deletedCount = 0;
    }

    probe(k, i) {
      const h1 = mod(this.hashFn(k, this.m), this.m);
      if (this.probeType === 'linear') return mod(h1 + i, this.m);
      if (this.probeType === 'quad') {
        const isPow2 = (this.m & (this.m - 1)) === 0;
        const offset = isPow2 ? (i * (i + 1)) / 2 : i * i;
        return mod(h1 + offset, this.m);
      }
      const isPow2 = (this.m & (this.m - 1)) === 0;
      const step = isPow2
        ? 1 + 2 * mod(Math.abs(k), Math.max(1, this.m >> 1))
        : 1 + mod(Math.abs(k), Math.max(1, this.m - 1));
      return mod(h1 + i * step, this.m);
    }

    emptyCount() {
      return this.m - this.n - this.deletedCount;
    }

    find(k) {
      if (!isValidKey(k)) return { found: false, idx: -1, probes: 0, path: [], reason: 'INVALID' };
      const path = [];
      for (let i = 0; i < this.m; i++) {
        const j = this.probe(k, i);
        const s = this.slots[j];
        path.push({ i, idx: j, state: s.state, key: s.key });
        if (s.state === 'EMPTY') {
          return { found: false, idx: -1, probes: i + 1, path, reason: 'EMPTY' };
        }
        if (s.state === 'OCCUPIED' && s.key === k) {
          return { found: true, idx: j, probes: i + 1, path, reason: 'HIT' };
        }
      }
      return { found: false, idx: -1, probes: this.m, path, reason: 'EXHAUSTED' };
    }

    insert(k) {
      if (!isValidKey(k)) return { status: 'INVALID', idx: -1, probes: 0, path: [], reusedDeleted: false };
      let firstDel = -1;
      const path = [];
      for (let i = 0; i < this.m; i++) {
        const j = this.probe(k, i);
        const s = this.slots[j];
        path.push({ i, idx: j, state: s.state, key: s.key });
        if (s.state === 'EMPTY') {
          if (firstDel === -1 && this.reserveEmpty && this.emptyCount() <= 1) {
            return { status: 'NEED_REHASH', idx: -1, probes: i + 1, path, reusedDeleted: false };
          }
          const target = firstDel !== -1 ? firstDel : j;
          const reusedDeleted = firstDel !== -1;
          if (reusedDeleted) this.deletedCount--;
          this.slots[target] = { state: 'OCCUPIED', key: k };
          this.n++;
          return { status: 'OK', idx: target, probes: i + 1, path, reusedDeleted, stopEmptyIdx: j };
        }
        if (s.state === 'OCCUPIED' && s.key === k) {
          return { status: 'EXISTS', idx: j, probes: i + 1, path, reusedDeleted: false, firstDel };
        }
        if (s.state === 'DELETED' && firstDel === -1) {
          firstDel = j;
        }
      }
      if (firstDel !== -1 && !this.reserveEmpty) {
        this.deletedCount--;
        this.slots[firstDel] = { state: 'OCCUPIED', key: k };
        this.n++;
        return { status: 'OK', idx: firstDel, probes: this.m, path, reusedDeleted: true };
      }
      return { status: 'FULL', idx: -1, probes: this.m, path, reusedDeleted: false };
    }

    delete(k) {
      if (!isValidKey(k)) return { status: 'INVALID', idx: -1, probes: 0, path: [] };
      const res = this.find(k);
      if (!res.found) return { status: 'NOT_FOUND', idx: -1, probes: res.probes, path: res.path };
      if (this.brokenDelete) {
        this.slots[res.idx] = { state: 'EMPTY', key: null };
        this.n--;
        return { status: 'OK_BROKEN', idx: res.idx, probes: res.probes, path: res.path };
      }
      this.slots[res.idx] = { state: 'DELETED', key: null };
      this.n--;
      this.deletedCount++;
      return { status: 'OK', idx: res.idx, probes: res.probes, path: res.path };
    }

    compact(newM = this.m) {
      const keys = this.slots.filter(s => s.state === 'OCCUPIED').map(s => s.key);
      this.m = newM;
      this.slots = Array.from({ length: newM }, () => ({ state: 'EMPTY', key: null }));
      this.n = 0;
      this.deletedCount = 0;
      for (const k of keys) this.insert(k);
      return keys.length;
    }

    allKeys() {
      return this.slots.filter(s => s.state === 'OCCUPIED').map(s => s.key);
    }

    maxClusterLen() {
      let maxRun = 0;
      for (let start = 0; start < this.m; start++) {
        let run = 0;
        for (let step = 0; step < this.m; step++) {
          if (this.slots[(start + step) % this.m].state === 'OCCUPIED') run++;
          else break;
        }
        if (run > maxRun) maxRun = run;
      }
      return maxRun;
    }

    audit() {
      let occ = 0, del = 0, emp = 0, dup = false, badState = false;
      const seen = new Set();
      for (const s of this.slots) {
        if (s.state === 'OCCUPIED') {
          occ++;
          if (!isValidKey(s.key)) badState = true;
          if (seen.has(s.key)) dup = true;
          seen.add(s.key);
        } else if (s.state === 'DELETED') {
          del++;
          if (s.key !== null) badState = true;
        } else if (s.state === 'EMPTY') {
          emp++;
          if (s.key !== null) badState = true;
        } else {
          badState = true;
        }
      }

      const brokenKeys = [];
      for (let idx = 0; idx < this.m; idx++) {
        const s = this.slots[idx];
        if (s.state !== 'OCCUPIED') continue;
        const r = this.find(s.key);
        if (!r.found || r.idx !== idx) brokenKeys.push(s.key);
      }

      const isPow2 = (this.m & (this.m - 1)) === 0;
      const fullPerm = this.probeType !== 'quad' || isPow2;
      const alpha = occ / this.m;
      const hasSentinel = !this.reserveEmpty || emp >= 1;

      return [
        { name: '1. 装载因子监控', ok: Number.isFinite(alpha) && alpha < 1, detail: `有效 α = ${occ}/${this.m} = ${alpha.toFixed(3)}，含墓碑占用率 ${((occ + del) / this.m).toFixed(3)}` },
        { name: '2. 无重复键与计数一致', ok: !dup && occ === this.n && del === this.deletedCount, detail: `OCCUPIED=${occ}，DELETED=${del}，EMPTY=${emp}${dup ? '（存在重复键!）' : '，无重复键'}` },
        { name: '3. 所有已存键可正确查回', ok: brokenKeys.length === 0, detail: brokenKeys.length === 0 ? `逐键实查 ${occ}/${occ} 探测链完整` : `键 ${brokenKeys.join(', ')} 被 EMPTY 截断，Find 误报不存在！` },
        { name: '4. 探测排列覆盖性质', ok: fullPerm, detail: fullPerm ? `m=${this.m} 下 ${this.probeType} 覆盖全表 ${this.m} 槽` : `m=${this.m} 非 2 的幂，二次探测 i² 仅覆盖 ${Math.floor(this.m / 2) + 1} 槽` },
        { name: '5. 零孤立脏态与哨兵', ok: !badState && hasSentinel, detail: badState ? '检测到非法状态或残留键值' : (hasSentinel ? `状态标记干净，保底留有 ${emp} 个 EMPTY 哨兵` : '全表无 EMPTY 哨兵槽，需压缩或扩容') }
      ];
    }
  }

  /* 布谷鸟 Hash 引擎 */
  const CUCKOO_PRIMES = [
    [1, 0, 7, 3],
    [17, 5, 31, 11],
    [29, 13, 43, 19],
    [53, 7, 71, 23],
    [89, 17, 101, 29],
    [127, 31, 149, 37],
    [167, 41, 191, 47],
    [211, 53, 239, 59]
  ];

  function makeCuckooPair(seed, mt) {
    const p = CUCKOO_PRIMES[mod(seed, CUCKOO_PRIMES.length)];
    const salt = Math.floor(seed / CUCKOO_PRIMES.length);
    const a1 = p[0] + salt * 14, b1 = p[1] + salt * 5;
    const a2 = p[2] + salt * 18, b2 = p[3] + salt * 9;
    return {
      h1: k => mod((Math.imul(k | 0, a1) + b1) ^ (k >>> 3), mt),
      h2: k => mod((Math.imul(k | 0, a2) + b2) ^ (k >>> 5), mt)
    };
  }

  function analyzeCuckooComponents(mt, edges) {
    const V = 2 * mt;
    const adj = Array.from({ length: V }, () => []);
    edges.forEach((e, idx) => {
      const u = e.i1, v = mt + e.i2;
      adj[u].push({ to: v, edgeIdx: idx });
      adj[v].push({ to: u, edgeIdx: idx });
    });
    const visV = new Array(V).fill(false);
    const components = [];
    for (let s = 0; s < V; s++) {
      if (visV[s] || adj[s].length === 0) continue;
      const q = [s];
      visV[s] = true;
      const verts = [];
      const edgeSet = new Set();
      while (q.length) {
        const u = q.shift();
        verts.push(u);
        for (const nb of adj[u]) {
          edgeSet.add(nb.edgeIdx);
          if (!visV[nb.to]) { visV[nb.to] = true; q.push(nb.to); }
        }
      }
      const vc = verts.length, ec = edgeSet.size;
      const kind = ec < vc ? 'tree' : ec === vc ? 'unicyclic' : 'complex';
      components.push({ verts, edgeIndices: [...edgeSet], vc, ec, kind });
    }
    return components;
  }

  class CuckooTable {
    constructor(mt = 6, opts = {}) {
      this.mt = mt;
      this.seed = opts.seed || 0;
      this.customH1 = opts.h1 || null;
      this.customH2 = opts.h2 || null;
      this.T1 = new Array(mt).fill(null);
      this.T2 = new Array(mt).fill(null);
      this.n = 0;
      this.rehashCount = 0;
      this.resizeCount = 0;
      this._syncHashes();
    }

    _syncHashes() {
      if (this.customH1 && this.customH2) {
        this._h1 = this.customH1;
        this._h2 = this.customH2;
      } else {
        const pair = makeCuckooPair(this.seed, this.mt);
        this._h1 = pair.h1;
        this._h2 = pair.h2;
      }
    }

    h1(k) { return mod(this._h1(k, this.mt), this.mt); }
    h2(k) { return mod(this._h2(k, this.mt), this.mt); }

    find(k) {
      if (!isValidKey(k)) return { found: false, table: 0, idx: -1, i1: -1, i2: -1, checks: 0, status: 'INVALID' };
      const i1 = this.h1(k), i2 = this.h2(k);
      if (this.T1[i1] === k) return { found: true, table: 1, idx: i1, i1, i2, checks: 1 };
      if (this.T2[i2] === k) return { found: true, table: 2, idx: i2, i1, i2, checks: 2 };
      return { found: false, table: 0, idx: -1, i1, i2, checks: 2 };
    }

    delete(k) {
      if (!isValidKey(k)) return { status: 'INVALID', table: 0, idx: -1, i1: -1, i2: -1, checks: 0 };
      const i1 = this.h1(k), i2 = this.h2(k);
      if (this.T1[i1] === k) { this.T1[i1] = null; this.n--; return { status: 'OK', table: 1, idx: i1, i1, i2, checks: 1 }; }
      if (this.T2[i2] === k) { this.T2[i2] = null; this.n--; return { status: 'OK', table: 2, idx: i2, i1, i2, checks: 2 }; }
      return { status: 'NOT_FOUND', table: 0, idx: -1, i1, i2, checks: 2 };
    }

    insertNoRehash(k, opts = {}) {
      if (!isValidKey(k)) return { status: 'INVALID', kicks: 0, trace: [], i1: -1, i2: -1 };
      const i1 = this.h1(k), i2 = this.h2(k);
      if (this.T1[i1] === k || this.T2[i2] === k) return { status: 'EXISTS', kicks: 0, trace: [], i1, i2 };
      if (this.T1[i1] === null) {
        this.T1[i1] = k; this.n++;
        return { status: 'OK', kicks: 0, trace: [{ action: 'place', key: k, table: 1, idx: i1 }], i1, i2 };
      }
      if (this.T2[i2] === null) {
        this.T2[i2] = k; this.n++;
        return { status: 'OK', kicks: 0, trace: [{ action: 'place', key: k, table: 2, idx: i2 }], i1, i2 };
      }
      const total = this.n + 1;
      const limit = opts.maxKicks !== undefined ? opts.maxKicks : total;
      let cur = k, t = opts.startTable || 1, kicks = 0;
      const trace = [];
      while (true) {
        if (t === 1) {
          const idx = this.h1(cur), evicted = this.T1[idx];
          this.T1[idx] = cur;
          trace.push({ action: 'kick', placed: cur, evicted, table: 1, idx, step: kicks + 1 });
          cur = evicted; t = 2;
        } else {
          const idx = this.h2(cur), evicted = this.T2[idx];
          this.T2[idx] = cur;
          trace.push({ action: 'kick', placed: cur, evicted, table: 2, idx, step: kicks + 1 });
          cur = evicted; t = 1;
        }
        kicks++;
        const nextIdx = t === 1 ? this.h1(cur) : this.h2(cur);
        const nextArr = t === 1 ? this.T1 : this.T2;
        if (nextArr[nextIdx] === null) {
          nextArr[nextIdx] = cur; this.n++;
          trace.push({ action: 'settle', key: cur, table: t, idx: nextIdx, step: kicks });
          return { status: 'OK', kicks, limit, trace, i1, i2 };
        }
        if (kicks > limit) return { status: 'FAIL', pendingKey: cur, kicks, limit, trace, i1, i2 };
      }
    }

    insert(k) {
      if (!isValidKey(k)) return { status: 'INVALID', kicks: 0, trace: [], rehashed: false, resized: false };
      const res = this.insertNoRehash(k);
      if (res.status === 'OK' || res.status === 'EXISTS') return { ...res, rehashed: false, resized: false };
      const allKeys = this.allKeys();
      if (res.pendingKey !== undefined && !allKeys.includes(res.pendingKey)) allKeys.push(res.pendingKey);
      this.customH1 = null; this.customH2 = null;
      let rehashed = false, resized = false;
      for (let round = 0; round < 3; round++) {
        for (let t = 0; t < 12; t++) {
          this.seed++; this.rehashCount++; rehashed = true;
          this._syncHashes();
          this.T1 = new Array(this.mt).fill(null);
          this.T2 = new Array(this.mt).fill(null);
          this.n = 0;
          let allOk = true;
          for (const key of allKeys) {
            if (this.insertNoRehash(key).status === 'FAIL') { allOk = false; break; }
          }
          if (allOk) return { status: 'OK', kicks: res.kicks, trace: res.trace, rehashed, resized, newSeed: this.seed, newMt: this.mt };
        }
        this.mt = Math.min(24, Math.max(this.mt + 2, Math.ceil(this.mt * 1.5)));
        this.resizeCount++; resized = true;
      }
      return { status: 'FAIL', kicks: res.kicks, trace: res.trace, rehashed, resized };
    }

    allKeys() {
      const keys = [];
      for (const k of this.T1) if (k !== null) keys.push(k);
      for (const k of this.T2) if (k !== null) keys.push(k);
      return keys;
    }

    edges() {
      const out = [];
      for (let i = 0; i < this.mt; i++) if (this.T1[i] !== null) out.push({ key: this.T1[i], i1: this.h1(this.T1[i]), i2: this.h2(this.T1[i]), at: 1 });
      for (let i = 0; i < this.mt; i++) if (this.T2[i] !== null) out.push({ key: this.T2[i], i1: this.h1(this.T2[i]), i2: this.h2(this.T2[i]), at: 2 });
      return out;
    }

    audit() {
      const seen = new Set();
      let dup = false, badSlot = false, badVal = false, cnt1 = 0, cnt2 = 0, miss = 0;
      for (let i = 0; i < this.mt; i++) {
        const k = this.T1[i];
        if (k !== null) {
          cnt1++;
          if (!isValidKey(k)) badVal = true;
          if (seen.has(k)) dup = true;
          seen.add(k);
          if (this.h1(k) !== i) badSlot = true;
          if (!this.find(k).found) miss++;
        }
      }
      for (let i = 0; i < this.mt; i++) {
        const k = this.T2[i];
        if (k !== null) {
          cnt2++;
          if (!isValidKey(k)) badVal = true;
          if (seen.has(k)) dup = true;
          seen.add(k);
          if (this.h2(k) !== i) badSlot = true;
          if (!this.find(k).found) miss++;
        }
      }
      const comps = analyzeCuckooComponents(this.mt, this.edges());
      const complexCount = comps.filter(c => c.kind === 'complex').length;
      const alpha = this.n / (2 * this.mt);
      return [
        { name: '1. 装载因子监控', ok: Number.isFinite(alpha), detail: `α = ${this.n} / ${2 * this.mt} = ${alpha.toFixed(3)}（临界 0.500），累计 Rehash ${this.rehashCount} 次` },
        { name: '2. 无重复键与计数一致', ok: !dup && cnt1 + cnt2 === this.n, detail: `T₁ 占 ${cnt1} + T₂ 占 ${cnt2} = ${cnt1 + cnt2}${dup ? '（存在重复键!）' : '，无重复键'}` },
        { name: '3. 所有已存键可正确查回', ok: !badSlot && miss === 0, detail: (!badSlot && miss === 0) ? `全部 ${this.n} 键严格位于 h₁(k) 或 h₂(k)，最坏 2 槽命中` : '发现槽位错配或查找丢失' },
        { name: '4. 布谷鸟图分量满足 e ≤ v', ok: complexCount === 0, detail: complexCount === 0 ? `${comps.length} 个连通分量均满足 e ≤ v（树或单环）` : `存在 ${complexCount} 个超密双环分量（e > v）` },
        { name: '5. 零孤立脏态', ok: !badVal && this.T1.length === this.mt && this.T2.length === this.mt, detail: badVal ? '发现非整数脏值' : '双表槽位长度一致，无墓碑无游离键' }
      ];
    }
  }

  const exportedEngine = { ChainingTable, OpenAddressTable, CuckooTable, analyzeCuckooComponents, hashDiv, hashMul, parseStrictInt };
  global.Hashing07Engine = exportedEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = exportedEngine;
  if (typeof document === 'undefined') return;

  /* ========================================================================
     二、浏览器端 14 屏引导推演 + 三模式自由沙盒
     ======================================================================== */
  const { escapeHtml, renderSlots, renderAudit, ZoomChart } = global.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    // 一、经典 Hash 与冲突本质（1–5）
    { stage: '一、经典 Hash 与冲突本质', title: '从 O(log n) 到期望 O(1)：直接按地址落槽' },
    { stage: '一、经典 Hash 与冲突本质', title: '冲突解决 ①：拉链法（Separate Chaining）' },
    { stage: '一、经典 Hash 与冲突本质', title: '冲突解决 ②：开放寻址与一次聚集' },
    { stage: '一、经典 Hash 与冲突本质', title: '踩坑必考：删除为何必须留墓碑 DELETED' },
    { stage: '一、经典 Hash 与冲突本质', title: '乘法散列与全表周期（课件 5x mod 8）' },
    // 二、布谷鸟 Hash（6–10）
    { stage: '二、布谷鸟 Hash', title: '核心目标：查找与删除压成严格最坏 O(1)' },
    { stage: '二、布谷鸟 Hash', title: '插入慢动作：踢出链一步一动' },
    { stage: '二、布谷鸟 Hash', title: '布谷鸟图：把双表画成二分图' },
    { stage: '二、布谷鸟 Hash', title: '何时触发 Rehash：单环合法 vs 双环必炸' },
    { stage: '二、布谷鸟 Hash', title: 'd-ary 与多槽桶如何抬高装载上限' },
    // 三、真实统计实验与生动视觉证明（11–14）
    { stage: '三、实验与视觉证明', title: '开放寻址探测次数随 α 爆炸曲线' },
    { stage: '三、实验与视觉证明', title: '布谷鸟 Hash α = 0.5 相变实测' },
    { stage: '三、实验与视觉证明', title: '证明 ①：α < 1/2 时平均踢出仍为 O(1)' },
    { stage: '三、实验与视觉证明', title: '证明 ②：鸽巢原理看穿双环必死循环' }
  ];

  // 全局定时器与 rAF 清理表（保证 onRestart / 切屏 100% 干净）
  const activeTimers = new Set();
  function safeTimeout(fn, ms) {
    const id = setTimeout(() => { activeTimers.delete(id); fn(); }, ms);
    activeTimers.add(id);
    return id;
  }
  function clearAllTimers() {
    activeTimers.forEach(id => clearTimeout(id));
    activeTimers.clear();
  }

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    return out + `<span>步骤 ${step + 1} / ${total}</span></div>`;
  }

  function toSlotState(st) {
    return st === 'DELETED' ? 'TOMBSTONE' : st;
  }

  /* 全局状态机 */
  const state = {
    mode: 'story',
    screen: 0,
    // 屏 1
    s1Step: 0, s1BpM: 23, s1BpN: 6,
    // 屏 2
    s2Count: 8, s2PickKey: 8,
    // 屏 3
    s3Probe: 'linear', s3Count: 6,
    // 屏 4
    s4Step: 0, s4Reused34: false,
    // 屏 5
    s5Mul: 5,
    // 屏 6
    s6Action: 'find28',
    // 屏 7
    s7Step: 0,
    // 屏 8
    s8SelKey: 11,
    // 屏 9
    s9Case: 'tree', s9T1: [], s9T2: [], s9Cur: null, s9Target: 1, s9Kicks: 0, s9Status: 'READY', s9Seed: 1, s9UseRand: false, s9Trace: [], s9HotK: [], s9HotL: [], s9HotR: [],
    // 屏 10
    s10Filter: 'all', s10Pick: 0,
    // 屏 11
    s11Alpha: 0.70, s11ShowEmp: true,
    // 屏 12
    s12M: 512, s12Seed: 202607, s12Cache: null,
    // 屏 13
    s13Step: 0, s13Alpha: 0.35,
    // 屏 14
    s14V: 5, s14E: 5,
    // 沙盒
    sbMode: 'cuckoo',
    sbChain: null, sbOpen: null, sbCuckoo: null,
    sbHi: null, sbMsg: '输入整数键（-999 ~ 9999），或点击槽位 / 图边联动高亮。', sbErr: false
  };

  function seedSandbox() {
    state.sbChain = new ChainingTable(7, 'div');
    [15, 22, 8, 31, 4, 19, 29, 11].forEach(k => state.sbChain.insert(k));
    state.sbOpen = new OpenAddressTable(8, 'linear', { hashFn: (k, m) => mod(k, m), reserveEmpty: true });
    [10, 18, 26, 5].forEach(k => state.sbOpen.insert(k));
    state.sbCuckoo = new CuckooTable(6, { seed: 1 });
    [12, 25, 37, 44, 51].forEach(k => state.sbCuckoo.insert(k));
  }
  seedSandbox();

  /* 通用布谷鸟图 SVG 渲染器（支持点击边/标签与节点双向联动） */
  function renderCuckooGraphSvg(svgEl, mt, edges, opts = {}) {
    const W = 460, H = Math.max(252, mt * 50 + 48);
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const lx = 86, rx = W - 86, topY = 48;
    const stepY = (H - 80) / Math.max(1, mt - 1);
    const lPos = i => [lx, mt === 1 ? H / 2 : topY + i * stepY];
    const rPos = i => [rx, mt === 1 ? H / 2 : topY + i * stepY];

    const hotKeys = new Set(opts.hotKeys || []);
    const hotL = new Set(opts.hotL || []);
    const hotR = new Set(opts.hotR || []);
    const pendingEdge = opts.pendingEdge || null;
    const allEdges = pendingEdge ? [...edges, { ...pendingEdge, at: 0, isPending: true }] : edges;
    const comps = analyzeCuckooComponents(mt, allEdges);
    const complexV = new Set(), complexE = new Set();
    comps.forEach(c => {
      if (c.kind === 'complex') {
        c.verts.forEach(v => complexV.add(v));
        c.edgeIndices.forEach(ei => complexE.add(ei));
      }
    });

    const pairBuckets = new Map();
    allEdges.forEach((e, idx) => {
      const sig = `${e.i1}-${e.i2}`;
      if (!pairBuckets.has(sig)) pairBuckets.set(sig, []);
      pairBuckets.get(sig).push(idx);
    });
    const occL = new Set(edges.filter(e => e.at === 1).map(e => e.i1));
    const occR = new Set(edges.filter(e => e.at === 2).map(e => e.i2));

    let html =
      `<text x="${lx}" y="20" text-anchor="middle" font-size="13" font-weight="600" fill="var(--sub)">T₁ 槽位（顶点）</text>` +
      `<text x="${rx}" y="20" text-anchor="middle" font-size="13" font-weight="600" fill="var(--sub)">T₂ 槽位（顶点）</text>`;

    const placedLabels = [];
    allEdges.forEach((e, idx) => {
      const [x1, y1] = lPos(e.i1), [x2, y2] = rPos(e.i2);
      const list = pairBuckets.get(`${e.i1}-${e.i2}`);
      const rank = list.indexOf(idx);
      const bend = list.length === 1 ? 0 : (rank - (list.length - 1) / 2) * 32;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + bend;
      const isHot = hotKeys.has(e.key) || e.isPending;
      const isComplex = complexE.has(idx);
      const cls = ['cgEdge', isHot ? 'isHot' : '', isComplex ? 'isCycle' : '', e.isPending ? 'isPending' : ''].filter(Boolean).join(' ');
      html += `<path class="${cls}" data-ekey="${escapeHtml(e.key)}" d="M${(x1 + 19).toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${(x2 - 19).toFixed(1)} ${y2.toFixed(1)}"/>`;
      // 交叉斜边大幅错开标签位置，并做碰撞退避彻底防重叠
      const prefT = e.i1 < e.i2 ? [0.27, 0.73, 0.36, 0.64, 0.20, 0.80]
        : e.i1 > e.i2 ? [0.73, 0.27, 0.64, 0.36, 0.80, 0.20]
        : [0.50, 0.34, 0.66, 0.24, 0.76];
      const evalPt = t => [
        (1 - t) * (1 - t) * (x1 + 19) + 2 * (1 - t) * t * mx + t * t * (x2 - 19),
        (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2 - 6
      ];
      let [tx, ty] = evalPt(prefT[0]);
      for (const tc of prefT) {
        const [cx, cy] = evalPt(tc);
        if (!placedLabels.some(p => Math.abs(p[0] - cx) < 30 && Math.abs(p[1] - cy) < 16)) {
          tx = cx; ty = cy; break;
        }
      }
      placedLabels.push([tx, ty]);
      html += `<text class="cgLabel ${isHot ? 'isHot' : ''}" data-ekey="${escapeHtml(e.key)}" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" stroke="var(--page)" stroke-width="4.5" paint-order="stroke" stroke-linejoin="round">${escapeHtml(e.key)}${e.isPending ? '(待)' : ''}</text>`;
      if (e.at === 1 || e.at === 2) {
        const dt = e.at === 1 ? 0.09 : 0.91;
        const dx = (1 - dt) * (1 - dt) * (x1 + 19) + 2 * (1 - dt) * dt * mx + dt * dt * (x2 - 19);
        const dy = (1 - dt) * (1 - dt) * y1 + 2 * (1 - dt) * dt * my + dt * dt * y2;
        html += `<circle class="cgDot ${isHot ? 'isHot' : ''}" cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5.5"/>`;
      }
    });

    for (let i = 0; i < mt; i++) {
      const [x1, y1] = lPos(i);
      const cls1 = ['cgNode', occL.has(i) ? 'isOcc' : '', hotL.has(i) ? 'isHot' : '', complexV.has(i) ? 'isComplex' : ''].filter(Boolean).join(' ');
      html += `<circle class="${cls1}" data-vl="${i}" cx="${x1}" cy="${y1}" r="18"/><text x="${x1}" y="${y1 + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)" pointer-events="none">L${i}</text>`;
      const [x2, y2] = rPos(i);
      const cls2 = ['cgNode', occR.has(i) ? 'isOcc' : '', hotR.has(i) ? 'isHot' : '', complexV.has(mt + i) ? 'isComplex' : ''].filter(Boolean).join(' ');
      html += `<circle class="${cls2}" data-vr="${i}" cx="${x2}" cy="${y2}" r="18"/><text x="${x2}" y="${y2 + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)" pointer-events="none">R${i}</text>`;
    }
    svgEl.innerHTML = html;

    if (opts.onEdgeClick) {
      svgEl.querySelectorAll('[data-ekey]').forEach(el => {
        el.onclick = () => opts.onEdgeClick(Number(el.dataset.ekey));
      });
    }
    return comps;
  }

  /* ========================================================================
     三、14 屏渲染器
     ======================================================================== */
  const mount = $('#storyMount');

  function renderScreen() {
    clearAllTimers();
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    const fns = [
      renderS1, renderS2, renderS3, renderS4, renderS5,
      renderS6, renderS7, renderS8, renderS9, renderS10,
      renderS11, renderS12, renderS13, renderS14
    ];
    fns[idx]();
    shell.updateProgress('story', idx);
  }

  /* --- 屏 1：直接按地址落槽 + 生日悖论直观滑块 --- */
  function birthdayCollisionProb(n, m) {
    if (n <= 1) return 0;
    if (n > m) return 1;
    let noCol = 1;
    for (let i = 0; i < n; i++) noCol *= (m - i) / m;
    return 1 - noCol;
  }

  function renderS1() {
    const seq = [15, 23, 10, 22]; // mod 7 -> 1, 2, 3, 1 (冲突!)
    const st = state.s1Step;
    $('#storyEyebrow').textContent = '哈希用一次取模替代 O(log n) 逐层比较，但不同键落进同一槽无法避免';
    if (!$('#s1BpRange')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 560 278" role="img" aria-label="哈希落槽与冲突示意"></svg>` +
        `<div class="invStrip" id="s1BpStrip"></div></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">不靠比大小，直接算地址：哈希表</h2>` +
        `<p class="promptText">平衡树查找再快也躲不开 O(log n) 次比较；若不要求有序、只查“在不在”，用 <b>h(k) = k mod 7</b> 一步直达槽位即可逼近 O(1)——代价是不同键可能撞进同一槽（<b>冲突</b>）。</p>` +
        microDotsHtml(st, 5) +
        `<div class="leanCtrl"><button type="button" class="back" id="s1Back">← 上一步</button><button class="sketchBtn" id="s1StepBtn"></button></div>` +
        `<div class="formulaReveal" id="s1Msg"></div>` +
        `<label class="leanSlider">生日悖论 n <input id="s1BpRange" type="range" min="1" max="15" step="1" value="${state.s1BpN}"><b id="s1BpNVal">${state.s1BpN}</b></label>` +
        `<div class="leanCtrl" style="gap:6px;">` +
        `<span style="font-size:13.2px;color:var(--sub);">槽数 m：</span>` +
        [7, 12, 23].map(mv => `<button class="pillBtn" data-bpm="${mv}" aria-pressed="${state.s1BpM === mv}">${mv}</button>`).join('') +
        `</div>` +
        `<div class="miniSlots" id="s1MiniSlots"></div>` +
        `</div></div>`;
      $('#s1Back').onclick = () => { if (state.s1Step > 0) { state.s1Step--; renderS1Visual(); } };
      $('#s1StepBtn').onclick = () => { state.s1Step = (state.s1Step + 1) % 5; renderS1Visual(); };
      $('#s1BpRange').addEventListener('input', e => { state.s1BpN = Number(e.target.value); updateS1Birthday(); });
      mount.querySelectorAll('[data-bpm]').forEach(b => {
        b.onclick = () => {
          state.s1BpM = Number(b.dataset.bpm);
          mount.querySelectorAll('[data-bpm]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.bpm) === state.s1BpM)));
          updateS1Birthday();
        };
      });
    }

    function renderS1Visual() {
      const cur = state.s1Step;
      const dotsEl = mount.querySelector('.microDots');
      if (dotsEl) dotsEl.outerHTML = microDotsHtml(cur, 5);
      const activeSeq = seq.slice(0, cur);
      const placed = new Array(7).fill(null).map(() => []);
      activeSeq.forEach(k => placed[mod(k, 7)].push(k));
      const lastK = cur > 0 ? seq[cur - 1] : null;
      const lastH = lastK !== null ? mod(lastK, 7) : -1;
      const isConflict = lastH >= 0 && placed[lastH].length > 1;

      let svg = `<defs><marker id="s1Arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--ink)"/></marker>` +
        `<marker id="s1ArrO" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--copper)"/></marker></defs>`;
      svg += `<text x="280" y="18" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">待插入序列：15 → 23 → 10 → 22（规则 h(k) = k mod 7）</text>`;

      // 顶部键（mod 7 标注放在方块上方，下方留给虚线不穿透）
      seq.forEach((k, i) => {
        const x = 96 + i * 122, y = 70;
        const done = i < cur, now = i === cur - 1;
        const fill = now ? (isConflict ? 'rgba(217,119,87,0.22)' : 'rgba(32,32,31,0.1)') : done ? '#f2f2ee' : '#fff';
        const stroke = now ? 'var(--orange)' : done ? 'var(--ink)' : '#c7c7c2';
        if (done) svg += `<text x="${x}" y="${y - 26}" text-anchor="middle" font-size="11.5" font-weight="${now ? 700 : 500}" fill="${now && isConflict ? 'var(--copper)' : 'var(--sub)'}">mod 7 = ${mod(k, 7)}</text>`;
        svg += `<rect x="${x - 32}" y="${y - 20}" width="64" height="40" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${now ? 3 : 2}"/>`;
        svg += `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="16.5" font-weight="700" font-family="Arial,sans-serif" fill="var(--ink)">${k}</text>`;
      });

      // 中间函数框
      svg += `<rect x="190" y="122" width="180" height="36" rx="18" fill="#fff" stroke="var(--ink)" stroke-width="2"/>`;
      svg += `<text x="280" y="145" text-anchor="middle" font-size="14" font-weight="700" font-family="Arial,sans-serif" fill="var(--ink)">${lastK !== null ? `${lastK} mod 7 = ${lastH}` : 'h(k) = k mod 7'}</text>`;

      // 底部槽位 0..6
      for (let i = 0; i < 7; i++) {
        const x = 44 + i * 70, y = 200;
        const items = placed[i];
        const hot = i === lastH;
        const col = items.length > 1;
        svg += `<rect x="${x}" y="${y}" width="60" height="50" rx="5" fill="${col ? 'rgba(217,119,87,0.18)' : hot ? '#f4f3ef' : '#fff'}" stroke="${col ? 'var(--copper)' : hot ? 'var(--orange)' : 'var(--ink)'}" stroke-width="${hot || col ? 2.8 : 2}"/>`;
        svg += `<text x="${x + 30}" y="${y + 15}" text-anchor="middle" font-size="11.5" fill="var(--sub)">槽 ${i}</text>`;
        svg += `<text x="${x + 30}" y="${y + 36}" text-anchor="middle" font-size="${col ? 13 : 15.5}" font-weight="700" font-family="Arial,sans-serif" fill="${col ? 'var(--copper)' : 'var(--ink)'}">${items.length ? items.join('/') : '—'}</text>`;
        if (col) svg += `<text x="${x + 30}" y="${y + 66}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)">冲突!</text>`;
      }

      if (lastK !== null) {
        const fromX = 96 + (cur - 1) * 122;
        const toX = 44 + lastH * 70 + 30;
        svg += `<path d="M${fromX} 92 Q${(fromX + 280) / 2} 112 280 120" fill="none" stroke="${isConflict ? 'var(--copper)' : 'var(--ink)'}" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#${isConflict ? 's1ArrO' : 's1Arr'})"/>`;
        svg += `<path d="M280 159 Q${(280 + toX) / 2} 180 ${toX} 197" fill="none" stroke="${isConflict ? 'var(--copper)' : 'var(--ink)'}" stroke-width="2.8" marker-end="url(#${isConflict ? 's1ArrO' : 's1Arr'})"/>`;
      }

      $('#s1Svg').innerHTML = svg;
      $('#s1Back').disabled = (cur === 0);
      $('#s1StepBtn').textContent = cur < 4 ? `落入下一个键 (${seq[cur]})` : '重播演示';
      $('#s1Msg').className = 'formulaReveal' + (isConflict ? '' : cur === 0 ? ' isMuted' : ' isOk');
      $('#s1Msg').innerHTML = cur === 0
        ? '点击按钮依次落槽，看第 4 个键 <strong>22</strong> 怎么和 <strong>15</strong> 撞车。'
        : isConflict
          ? `<strong>冲突发生！</strong>22 mod 7 = 1，和已存的 15 落进同一槽位 1。必须设计冲突解决方案！`
          : `键 <strong>${lastK}</strong> 直接落入槽 <strong>${lastH}</strong>，只需 1 次算址。`;
    }

    function updateS1Birthday() {
      const m = state.s1BpM, n = state.s1BpN;
      $('#s1BpNVal').textContent = n;
      const p = birthdayCollisionProb(n, m);
      $('#s1BpStrip').innerHTML =
        `<span>槽数 m = <b>${m}</b></span>` +
        `<span>插入键数 n = <b>${n}</b></span>` +
        `<span>至少冲突概率：<b class="${p >= 0.5 ? 'bad' : 'ok'}">${(p * 100).toFixed(1)}%</b></span>` +
        `<span>α = n/m = <b>${(n / m).toFixed(2)}</b></span>`;
      // 用固定伪随机散列可视化这 n 个键落槽碰撞点阵
      const rnd = mulberry32(m * 97 + 13);
      const cnt = new Array(m).fill(0);
      for (let i = 0; i < n; i++) cnt[Math.floor(rnd() * m)]++;
      $('#s1MiniSlots').innerHTML = cnt.map((c, idx) =>
        `<span class="miniDot ${c > 1 ? 'col' : c === 1 ? 'occ' : ''}" title="槽 ${idx}: ${c} 个键">${c > 0 ? c : ''}</span>`
      ).join('');
    }

    renderS1Visual();
    updateS1Birthday();
  }

  /* --- 屏 2：拉链法（Separate Chaining） --- */
  const S2_CHAIN_KEYS = [15, 22, 8, 19, 26, 33, 11, 3]; // m=7: 1,1,1,5,5,5,4,3
  function renderS2() {
    const tbl = new ChainingTable(7, 'div');
    S2_CHAIN_KEYS.slice(0, state.s2Count).forEach(k => tbl.insert(k));
    const st = tbl.stats();
    const fr = state.s2PickKey !== null ? tbl.find(state.s2PickKey) : null;
    const vis = new Set(fr ? fr.visited : []);

    $('#storyEyebrow').textContent = '拉链法允许装载因子 α > 1，代价是查找时间随期望链长 α 线性增长';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="chainList" id="s2ChainBox"></div>` +
      `<div class="invStrip" style="margin-top:10px;">` +
      `<span>m = <b>7</b></span><span>n = <b>${st.n}</b></span>` +
      `<span>α = n/m = <b class="${st.alpha >= 1 ? 'bad' : 'ok'}">${st.alpha.toFixed(2)}</b></span>` +
      `<span>不成功查找期望 1+α = <b>${st.theoryFail.toFixed(2)}</b></span>` +
      `<span>最长链 = <b>${st.maxLen}</b></span>` +
      `</div></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">冲突解决 ①：拉链法（挂冲突链表）</h2>` +
      `<p class="promptText">同槽位冲突键用<b>头插链表</b>串在该桶后面。点左侧任意结点，高亮从桶头开始的查找比较路径。</p>` +
      `<div class="keyQueue">` + S2_CHAIN_KEYS.map((k, i) =>
        `<span class="keyPill ${i < state.s2Count - 1 ? 'isDone' : i === state.s2Count - 1 ? 'isNow' : ''}">${k}(${mod(k, 7)})</span>`
      ).join('') + `</div>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s2Next">${state.s2Count < S2_CHAIN_KEYS.length ? `头插下一个键 (${S2_CHAIN_KEYS[state.s2Count]})` : '全部已插 · 重播'}</button>` +
      `<button class="back" id="s2AllBtn" ${state.s2Count >= S2_CHAIN_KEYS.length ? 'disabled' : ''}>${state.s2Count >= S2_CHAIN_KEYS.length ? '已满 8 键' : '一键填满 8 键'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${fr && fr.comparisons <= 2 ? 'isOk' : ''}" id="s2Msg">${
        fr && fr.found
          ? `查 <strong>${state.s2PickKey}</strong>：先落桶 E[${fr.bucket}]，沿链比较 [${fr.visited.join(' → ')}]，共 <strong>${fr.comparisons}</strong> 次命中。`
          : `点击任意链表结点查看比较路径；保持 <strong>α = O(1)</strong>，期望查询仍为 <strong>O(1 + α)</strong>。`
      }</div>` +
      `</div></div>`;

    $('#s2ChainBox').innerHTML = tbl.buckets.map((list, b) => {
      const bHot = fr && fr.found && fr.bucket === b;
      const nodes = list.length ? list.map((k, idx) => {
        const hit = bHot && k === state.s2PickKey;
        const v = bHot && vis.has(k) && !hit;
        return (idx > 0 ? '<span class="chainArrow">→</span>' : '') +
          `<button class="chainNode ${hit ? 'isFocus' : v ? 'isVisited' : ''}" data-ck="${k}">${k}</button>`;
      }).join('') : '<span class="chainNil">NIL</span>';
      return `<div class="chainRow"><span class="chainBucket ${bHot ? 'isFocus' : ''}">E[${b}]</span><span class="chainArrow">→</span><div class="chainNodes">${nodes}</div></div>`;
    }).join('');

    mount.querySelectorAll('[data-ck]').forEach(btn => {
      btn.onclick = () => { state.s2PickKey = Number(btn.dataset.ck); renderS2(); };
    });
    $('#s2Next').onclick = () => {
      if (state.s2Count < S2_CHAIN_KEYS.length) {
        state.s2Count++;
        state.s2PickKey = S2_CHAIN_KEYS[state.s2Count - 1];
      } else {
        state.s2Count = 1;
        state.s2PickKey = S2_CHAIN_KEYS[0];
      }
      renderS2();
    };
    $('#s2AllBtn').onclick = () => { state.s2Count = S2_CHAIN_KEYS.length; state.s2PickKey = 15; renderS2(); };
  }

  /* --- 屏 3：开放寻址与一次聚集（课件 5x mod 8 原例） --- */
  const S3_SLIDE_KEYS = [1055, 1492, 1776, 1918, 1812, 1945];
  function renderS3() {
    const tbl = new OpenAddressTable(8, state.s3Probe, { hashFn: (x, m) => mod(5 * x, m), reserveEmpty: false });
    let lastRes = null, totalProbes = 0;
    for (let i = 0; i < state.s3Count; i++) {
      lastRes = tbl.insert(S3_SLIDE_KEYS[i]);
      totalProbes += lastRes.probes;
    }
    const lastK = state.s3Count > 0 ? S3_SLIDE_KEYS[state.s3Count - 1] : null;
    const probeSet = new Set(lastRes ? lastRes.path.map(p => p.idx) : []);
    const finalIdx = lastRes ? lastRes.idx : -1;
    const maxRun = tbl.maxClusterLen();

    // 标出最长的连续占用聚集块（仅在线性探测下长度 ≥ 3 时突出标注）
    const clusterSlots = new Set();
    if (maxRun >= 3) {
      for (let s = 0; s < 8; s++) {
        let run = 0;
        for (let k = 0; k < 8; k++) { if (tbl.slots[(s + k) % 8].state === 'OCCUPIED') run++; else break; }
        if (run === maxRun) { for (let k = 0; k < run; k++) clusterSlots.add((s + k) % 8); break; }
      }
    }

    const modeName = state.s3Probe === 'linear' ? '线性探测 +i' : state.s3Probe === 'quad' ? '二次探测 +i(i+1)/2' : '双散列 +i·(1+2(|x| mod 4))';
    $('#storyEyebrow').textContent = '复现课件原例 h\'(x) = 5x mod 8：线性探测把冲突连成雪球，二次与双散列负责跳开';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">冲突解决 ②：开放寻址与一次聚集</h2>` +
      `<p class="promptText">全部键直接存在数组 <b>T[0..7]</b> 中；对比 <b>${modeName}</b> 下冲突键如何占坑。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      `<button class="pillBtn" data-p3="linear" aria-pressed="${state.s3Probe === 'linear'}">线性探测</button>` +
      `<button class="pillBtn" data-p3="quad" aria-pressed="${state.s3Probe === 'quad'}">二次探测</button>` +
      `<button class="pillBtn" data-p3="double" aria-pressed="${state.s3Probe === 'double'}">双散列</button>` +
      `<button class="sketchBtn" id="s3Next">${state.s3Count < S3_SLIDE_KEYS.length ? `插入 ${S3_SLIDE_KEYS[state.s3Count]}` : '重播'}</button>` +
      `</div></div>` +
      `<div class="keyQueue">` + S3_SLIDE_KEYS.map((k, i) =>
        `<span class="keyPill ${i < state.s3Count - 1 ? 'isDone' : i === state.s3Count - 1 ? 'isNow' : ''}">${k}(h'=${mod(5 * k, 8)})</span>`
      ).join('') + `</div>` +
      `<div id="s3Slots" class="slotWrap"></div>` +
      `<div class="probeTrail" id="s3Trail"></div>` +
      `<div class="invStrip">` +
      `<span>装载因子 α = <b>${state.s3Count}/8 = ${(state.s3Count / 8).toFixed(2)}</b></span>` +
      `<span>累计探测 = <b>${totalProbes} 次</b></span>` +
      `<span>最长连续占用块 = <b class="${maxRun >= 4 ? 'bad' : 'ok'}">${maxRun} 槽</b></span>` +
      `</div>` +
      `<div class="formulaReveal ${state.s3Probe === 'linear' && maxRun >= 5 ? '' : 'isOk'}">${
        lastRes
          ? (state.s3Probe === 'linear' && state.s3Count === 6
              ? `<strong>一次聚集成形！</strong>槽 [3..7, 0] 环形连成 <b>${maxRun}</b> 槽占用块；后续落入其中任意位置都要顺延扫到底。切上方「二次探测 / 双散列」对比跳开效果！`
              : `<strong>${modeName}</strong> 插入 <b>${lastK}</b>（h'=${mod(5 * lastK, 8)}），经 <strong>${lastRes.probes}</strong> 次探测落入槽 <b>[${finalIdx}]</b>。`)
          : '点右上角按钮逐个插入课件键序列。'
      }</div></div>`;

    renderSlots($('#s3Slots'), tbl.slots.map((s, idx) => ({
      idx, state: toSlotState(s.state), val: s.key,
      tag: s.state === 'OCCUPIED' ? `h'=${mod(5 * s.key, 8)}` : '',
      focus: idx === finalIdx,
      probe: probeSet.has(idx) && idx !== finalIdx
    })));
    clusterSlots.forEach(idx => {
      const el = $(`#s3Slots .slotCell[data-slot="${idx}"]`);
      if (el && idx !== finalIdx) el.classList.add('isCluster');
    });

    if (lastRes) {
      $('#s3Trail').innerHTML = '<span>最近探测轨迹：</span>' + lastRes.path.map((p, i) =>
        (i > 0 ? '<span>→</span>' : '') +
        `<span class="probeChip ${p.idx === finalIdx ? 'isHit' : ''}">i=${p.i} 槽[${p.idx}]${p.idx === finalIdx ? ' 落位' : ` 撞${p.key}`}</span>`
      ).join('');
    }
    mount.querySelectorAll('[data-p3]').forEach(b => { b.onclick = () => { state.s3Probe = b.dataset.p3; renderS3(); }; });
    $('#s3Next').onclick = () => { state.s3Count = state.s3Count < S3_SLIDE_KEYS.length ? state.s3Count + 1 : 1; renderS3(); };
  }

  /* --- 屏 4：踩坑必考：开放寻址删除为何必须留墓碑（DELETED） --- */
  function renderS4() {
    const st = state.s4Step;
    const tbl = new OpenAddressTable(8, 'linear', {
      hashFn: (k, m) => mod(k, m),
      brokenDelete: st === 1,
      reserveEmpty: true
    });
    tbl.insert(10); tbl.insert(18); tbl.insert(26);
    let trail = [], focusIdx = -1, brokenSlot = -1, msg = '', isErr = false;

    if (st === 0) {
      trail = [{ idx: 2, label: '槽2:10' }, { idx: 3, label: '槽3:18' }, { idx: 4, label: '槽4:26' }, { idx: 5, label: '槽5:EMPTY' }];
      msg = '<strong>步 1（初始冲突链）</strong>：10、18、26 取模 8 全得 2，线性探测挨个落在槽 [2, 3, 4]。';
    } else if (st === 1) {
      tbl.delete(18);
      brokenSlot = 3;
      const f = tbl.find(26);
      trail = f.path.map(p => ({ idx: p.idx, label: `槽${p.idx}:${p.state === 'EMPTY' ? 'EMPTY(停!)' : p.key}`, hit: p.state === 'EMPTY' }));
      focusIdx = 3; isErr = true;
      msg = '<strong>步 2（反例：直接置 EMPTY）</strong>：删 18 清空槽 3 → 查找 26 在槽 3 撞到 <strong>EMPTY</strong> 立刻断链，误报「不存在」，其实 26 就在槽 4！';
    } else {
      tbl.delete(18);
      if (state.s4Reused34) {
        const ins = tbl.insert(34);
        trail = ins.path.map(p => ({ idx: p.idx, label: `槽${p.idx}:${p.state === 'DELETED' ? 'DELETED(记)' : p.state === 'EMPTY' ? 'EMPTY(查完)' : p.key}`, tomb: p.state === 'DELETED', hit: p.idx === ins.stopEmptyIdx }));
        focusIdx = ins.idx;
        msg = `<strong>已复用墓碑！</strong>插 34（mod 8 = 2）：先记 first=槽3，继续探至槽 5 遇 EMPTY 确认无重复键，再写回槽 3 缩短探测链！`;
      } else {
        const f = tbl.find(26);
        trail = f.path.map(p => ({ idx: p.idx, label: `槽${p.idx}:${p.state === 'DELETED' ? 'DELETED(过)' : p.key}`, tomb: p.state === 'DELETED', hit: p.idx === f.idx }));
        focusIdx = f.idx;
        msg = '<strong>步 3（正解：标 DELETED 墓碑）</strong>：槽 3 标为 <strong>DELETED</strong>，查找 26 越过墓碑准确命中槽 4；插入新键还可复用该墓碑槽！';
      }
    }

    const probeSet = new Set(trail.map(t => t.idx));
    $('#storyEyebrow').textContent = '三态标记 EMPTY / OCCUPIED / DELETED 守住一条铁律：Find 遇墓碑继续，遇 EMPTY 才停';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">踩坑必考：删除为何必须留“墓碑（DELETED）”？</h2>` +
      `<p class="promptText">3 步对照实验：直接清空会截断后续冲突链，标 DELETED 既不误报又可复用。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">${microDotsHtml(st, 3)}` +
      `<button type="button" class="back" id="s4Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s4Next">${st === 0 ? '① 反例：删 18 置 EMPTY' : st === 1 ? '② 正解：改标 DELETED' : '重播实验'}</button>` +
      (st === 2 ? `<button class="pillBtn isOrange" id="s4Ins34" aria-pressed="${state.s4Reused34}">${state.s4Reused34 ? '恢复查看 Find(26)' : '试插 34 复用墓碑'}</button>` : '') +
      `</div></div>` +
      `<div id="s4Slots" class="slotWrap"></div>` +
      `<div class="probeTrail"><span>探测轨迹：</span>${trail.map((t, i) =>
        (i > 0 ? '<span>→</span>' : '') + `<span class="probeChip ${t.tomb ? 'isTomb' : t.hit ? 'isHit' : ''}">${escapeHtml(t.label)}</span>`
      ).join('')}</div>` +
      `<div class="invStrip">` +
      `<span>表内实存 26？<b class="ok">是（槽 4）</b></span>` +
      `<span>Find(26) 结果：<b class="${st === 1 ? 'bad' : 'ok'}">${st === 1 ? '误报 NOT_FOUND ✗' : '命中槽 4 ✓'}</b></span>` +
      `<span>槽 3 状态：<b class="${st === 1 ? 'bad' : ''}">${st === 0 ? 'OCCUPIED(18)' : st === 1 ? 'EMPTY (断链!)' : state.s4Reused34 ? 'OCCUPIED(34 复用)' : 'DELETED (墓碑)'}</b></span>` +
      `</div>` +
      `<div class="formulaReveal ${isErr ? '' : 'isOk'}">${msg}</div></div>`;

    renderSlots($('#s4Slots'), tbl.slots.map((s, idx) => ({
      idx, state: toSlotState(s.state), val: s.key,
      tag: s.state === 'OCCUPIED' ? `h=${mod(s.key, 8)}` : s.state === 'DELETED' ? 'DELETED' : (idx === brokenSlot ? '错置空!' : 'EMPTY'),
      focus: idx === focusIdx,
      probe: probeSet.has(idx) && idx !== focusIdx
    })));
    if (brokenSlot >= 0) {
      const cell = $(`#s4Slots .slotCell[data-slot="${brokenSlot}"]`);
      if (cell) cell.classList.add('isBroken');
    }
    $('#s4Back').onclick = () => {
      if (state.s4Step > 0) {
        state.s4Step--;
        state.s4Reused34 = false;
        renderS4();
      }
    };
    $('#s4Next').onclick = () => {
      state.s4Step = (state.s4Step + 1) % 3;
      state.s4Reused34 = false;
      renderS4();
    };
    const btn34 = $('#s4Ins34');
    if (btn34) btn34.onclick = () => { state.s4Reused34 = !state.s4Reused34; renderS4(); };
  }

  /* --- 屏 5：乘法散列与全表周期（课件 5x mod 8） --- */
  function renderS5() {
    const a = state.s5Mul, m = 8;
    const g = gcd(a, m);
    const hitSlots = new Set();
    const seq = [];
    for (let x = 0; x < m; x++) {
      const h = mod(a * x, m);
      hitSlots.add(h);
      seq.push({ x, h });
    }
    const cx = 190, cy = 148, R = 100;
    const pos = i => {
      const ang = -Math.PI / 2 + (i / m) * Math.PI * 2;
      return [cx + R * Math.cos(ang), cy + R * Math.sin(ang)];
    };

    let svg = `<defs><marker id="s5Arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--copper)"/></marker></defs>`;
    svg += `<text x="190" y="22" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">f(x) = (${a}x) mod 8 环上跳转轨迹</text>`;
    // 环底圈
    svg += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#ecece8" stroke-width="2" stroke-dasharray="4 4"/>`;
    // 按顺序画 x -> x+1 的输出槽位连线
    for (let i = 0; i < m - 1; i++) {
      const u = seq[i].h, v = seq[i + 1].h;
      const [x1, y1] = pos(u), [x2, y2] = pos(v);
      const dx = x2 - x1, dy = y2 - y1, len = Math.max(1, Math.hypot(dx, dy));
      const sx = x1 + (dx / len) * 20, sy = y1 + (dy / len) * 20;
      const ex = x2 - (dx / len) * 22, ey = y2 - (dy / len) * 22;
      svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${g === 1 ? 'var(--orange)' : 'var(--copper)'}" stroke-width="${g === 1 ? 2 : 2.8}" opacity="0.72" marker-end="url(#s5Arr)"/>`;
    }
    for (let i = 0; i < m; i++) {
      const [x, y] = pos(i);
      const hit = hitSlots.has(i);
      svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="19" fill="${hit ? 'var(--ink)' : '#fff'}" stroke="${hit ? 'var(--ink)' : '#c7c7c2'}" stroke-width="2.4" ${hit ? '' : 'stroke-dasharray="4 3"'}/>`;
      svg += `<text x="${x.toFixed(1)}" y="${(y + 5.5).toFixed(1)}" text-anchor="middle" font-size="15" font-weight="700" font-family="Arial,sans-serif" fill="${hit ? '#fff' : '#b2b2ac'}">${i}</text>`;
    }
    // 右侧输出表
    svg += `<text x="455" y="34" text-anchor="middle" font-size="13" font-weight="600" fill="var(--sub)">x = 0..7 命中分布</text>`;
    for (let i = 0; i < m; i++) {
      const y = 50 + i * 28;
      const hit = hitSlots.has(i);
      svg += `<rect x="372" y="${y}" width="166" height="22" rx="4" fill="${hit ? 'rgba(217,119,87,0.16)' : '#f7f7f4'}" stroke="${hit ? 'var(--orange)' : '#d6d6d2'}" stroke-width="1.5"/>`;
      const xs = seq.filter(s => s.h === i).map(s => s.x);
      svg += `<text x="384" y="${y + 15}" font-size="12.5" font-weight="700" fill="${hit ? 'var(--ink)' : '#a9a9a3'}">槽 ${i}</text>`;
      svg += `<text x="528" y="${y + 15}" text-anchor="end" font-size="12" fill="${hit ? 'var(--copper)' : '#b4b4ae'}">${hit ? `x ∈ {${xs.join(',')}}` : '永远打不到'}</text>`;
    }

    $('#storyEyebrow').textContent = '只有乘数 a 与表长 m 互质（gcd(a,m)=1），线性乘法映射才能无损遍访全表';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg viewBox="0 0 560 286" role="img" aria-label="乘法散列周期环图">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">模乘周期与全表覆盖：5x mod 8</h2>` +
      `<p class="promptText">切换乘数 <b>a</b>，看它把 <code>x = 0..7</code> 映射到了几个槽位。偶数和 8 不互质，立刻丢掉一半甚至四分之三！</p>` +
      `<div class="leanCtrl">` +
      [5, 3, 6, 4].map(av => `<button class="pillBtn ${av % 2 === 0 ? 'isOrange' : ''}" data-a5="${av}" aria-pressed="${a === av}">a = ${av}${av % 2 ? ' (奇数)' : ' (偶数)'}</button>`).join('') +
      `</div>` +
      `<div class="invStrip">` +
      `<span>gcd(${a}, 8) = <b class="${g === 1 ? 'ok' : 'bad'}">${g}</b></span>` +
      `<span>覆盖槽数 = <b class="${hitSlots.size === 8 ? 'ok' : 'bad'}">${hitSlots.size} / 8</b></span>` +
      `</div>` +
      `<div class="formulaReveal ${g === 1 ? 'isOk' : ''}">${
        g === 1
          ? `<strong>互质（满周期）！</strong>a = ${a} 与 8 互质，槽位 0..7 每个恰好被打中 1 次，零浪费槽位。`
          : `<strong>不互质（退化）！</strong>gcd(${a}, 8) = ${g}，只打中 8/${g} = ${8 / g} 个槽位，冲突瞬间放大 ${g} 倍！`
      }</div>` +
      `<details class="cornerNote"><summary>拓展：乘法散列常数与全域哈希直觉</summary><div class="noteBody">工程常用 ⌊m(kA mod 1)⌋（黄金比例 A=(√5−1)/2）避开键的规律周期；若要对抗恶意构造冲突输入，则从哈希族中随机选一对参数（全域哈希），让任意两键碰撞概率 ≤ 1/m。</div></details>` +
      `</div></div>`;
    mount.querySelectorAll('[data-a5]').forEach(b => { b.onclick = () => { state.s5Mul = Number(b.dataset.a5); renderS5(); }; });
  }

  /* --- 屏 6：布谷鸟核心目标：最坏 O(1) 查找与删除 --- */
  function renderS6() {
    const t = new CuckooTable(6, { h1: x => mod(x, 6), h2: x => mod(Math.floor(x / 6), 6) });
    // 合法稳定态：20@(T1,2), 8@(T2,1), 10@(T1,4), 19@(T2,3), 28@(T2,4)
    t.T1[2] = 20; t.T2[1] = 8; t.T1[4] = 10; t.T2[3] = 19; t.T2[4] = 28; t.n = 5;
    const act = state.s6Action;
    if (act === 'del10') t.delete(10);
    const target = act === 'find99' ? 99 : act === 'del10' ? 10 : 28;
    const i1 = t.h1(target), i2 = t.h2(target);
    const foundT = act === 'find28' ? 2 : 0;

    let svg = `<defs><marker id="s6Arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--copper)"/></marker></defs>`;
    // 顶部目标键
    svg += `<rect x="210" y="16" width="140" height="40" rx="20" fill="#fff" stroke="var(--orange)" stroke-width="2.6"/>`;
    svg += `<text x="280" y="41" text-anchor="middle" font-size="14.5" font-weight="700" fill="var(--ink)">${act === 'del10' ? 'Delete(10)' : `Find(${target})`}</text>`;
    // 双弧线直指两个固定候选槽（h₂ 绕外侧走廊进入 T₁/T₂ 缝隙，绝不压过 T₁ 槽位）
    const t1x = 80 + i1 * 68 + 28, t2x = 80 + i2 * 68 + 28;
    svg += `<path d="M236 56 Q160 88 ${t1x} 118" fill="none" stroke="var(--copper)" stroke-width="2.6" stroke-dasharray="6 4" marker-end="url(#s6Arr)"/>`;
    if (i2 >= 3) {
      svg += `<path d="M350 38 C524 44 528 184 ${t2x} 186 L${t2x} 200" fill="none" stroke="var(--copper)" stroke-width="2.6" stroke-dasharray="6 4" marker-end="url(#s6Arr)"/>`;
      svg += `<text x="480" y="96" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)" stroke="#fff" stroke-width="4.5" paint-order="stroke">再查 h₂=${i2}</text>`;
    } else {
      svg += `<path d="M210 38 C52 44 52 184 ${t2x} 186 L${t2x} 200" fill="none" stroke="var(--copper)" stroke-width="2.6" stroke-dasharray="6 4" marker-end="url(#s6Arr)"/>`;
      svg += `<text x="96" y="96" text-anchor="middle" font-size="12" font-weight="700" fill="var(--copper)" stroke="#fff" stroke-width="4.5" paint-order="stroke">再查 h₂=${i2}</text>`;
    }
    svg += `<text x="166" y="84" font-size="12" font-weight="700" fill="var(--copper)" stroke="#fff" stroke-width="4.5" paint-order="stroke">只查 h₁=${i1}</text>`;

    // T1
    svg += `<text x="40" y="148" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">T₁</text>`;
    for (let i = 0; i < 6; i++) {
      const x = 80 + i * 68, v = t.T1[i];
      const hot = i === i1;
      svg += `<rect x="${x}" y="122" width="56" height="44" rx="5" fill="${hot ? 'rgba(217,119,87,0.18)' : '#fff'}" stroke="${hot ? 'var(--orange)' : v !== null ? 'var(--ink)' : '#c7c7c2'}" stroke-width="${hot ? 3 : 2}"/>`;
      svg += `<text x="${x + 28}" y="136" text-anchor="middle" font-size="10.5" fill="var(--sub)">${i}</text>`;
      svg += `<text x="${x + 28}" y="156" text-anchor="middle" font-size="15.5" font-weight="700" font-family="Arial,sans-serif" fill="${v !== null ? 'var(--ink)' : '#b4b4ae'}">${v !== null ? v : '—'}</text>`;
      if (act === 'del10' && i === i1) svg += `<text x="${x + 28}" y="182" text-anchor="middle" font-size="11.5" font-weight="700" fill="#2c623d">直接清空!</text>`;
    }
    // T2
    svg += `<text x="40" y="232" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">T₂</text>`;
    for (let i = 0; i < 6; i++) {
      const x = 80 + i * 68, v = t.T2[i];
      const hot = i === i2;
      const hit = foundT === 2 && hot;
      svg += `<rect x="${x}" y="204" width="56" height="44" rx="5" fill="${hit ? 'rgba(61,122,79,0.18)' : hot ? 'rgba(217,119,87,0.18)' : '#fff'}" stroke="${hit ? '#3d7a4f' : hot ? 'var(--orange)' : v !== null ? 'var(--ink)' : '#c7c7c2'}" stroke-width="${hot ? 3 : 2}"/>`;
      svg += `<text x="${x + 28}" y="218" text-anchor="middle" font-size="10.5" fill="var(--sub)">${i}</text>`;
      svg += `<text x="${x + 28}" y="238" text-anchor="middle" font-size="15.5" font-weight="700" font-family="Arial,sans-serif" fill="${v !== null ? 'var(--ink)' : '#b4b4ae'}">${v !== null ? v : '—'}</text>`;
      if (hit) svg += `<text x="${x + 28}" y="264" text-anchor="middle" font-size="11.5" font-weight="700" fill="#2c623d">命中 ✓</text>`;
    }

    $('#storyEyebrow').textContent = '不变式：每个键 x 永远只可能在 T₁[h₁(x)] 或 T₂[h₂(x)]，查找与删除无需探测链、无需墓碑';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg viewBox="0 0 560 278" role="img" aria-label="布谷鸟双表定位示意">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">核心目标：查找与删除严格最坏 O(1)</h2>` +
      `<p class="promptText">准备两张表 <b>T₁、T₂</b> 和两个哈希函数 <b>h₁、h₂</b>。每个键<b>只可能</b>住在那两个槽之一。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-a6="find28" aria-pressed="${act === 'find28'}">查找 28 (命中)</button>` +
      `<button class="pillBtn" data-a6="find99" aria-pressed="${act === 'find99'}">查找 99 (不存在)</button>` +
      `<button class="pillBtn isOrange" data-a6="del10" aria-pressed="${act === 'del10'}">删除 10 (无墓碑)</button>` +
      `</div>` +
      `<div class="invStrip">` +
      `<span>最多检查槽数：<b>2</b></span>` +
      `<span>探测链：<b>0</b></span>` +
      `<span>墓碑 DELETED：<b>不需要</b></span>` +
      `</div>` +
      `<div class="formulaReveal isOk">${
        act === 'find28' ? `<strong>命中！</strong>查 T₁[4]=10 不对，再查 T₂[4]=28 命中，至多 2 次访存。`
        : act === 'find99' ? `<strong>确认不存在！</strong>查 T₁[${i1}] 与 T₂[${i2}] 都不是 99，立刻返回 false，零多余探查。`
        : `<strong>直接置空！</strong>删掉 T₁[4]=10 不留墓碑，因为其它任何键都不靠它继续探测。`
      }</div></div></div>`;
    mount.querySelectorAll('[data-a6]').forEach(b => { b.onclick = () => { state.s6Action = b.dataset.a6; renderS6(); }; });
  }

  /* --- 屏 7：插入慢动作：踢出链（Kick-out Chain）一步一动 --- */
  const S7_FRAMES = [
    { T1: [null, null, 8, null, 28, null], T2: [null, 10, null, 19, null, null], fly: { val: 20, x: 280, y: 36, note: '新键 20(h₁=2,h₂=3)', dy: 28 }, arrow: null, txt: '<strong>步 1（双槽皆满）</strong>：要插入 20，它的两个候选位 <b>T₁[2]=8</b> 与 <b>T₂[3]=19</b> 都占满了，准备踢出 T₁[2]！' },
    { T1: [null, null, 20, null, 28, null], T2: [null, 10, null, 19, null, null], fly: { val: 8, x: 196, y: 175, note: '踢出 8 → T₂[1]', dy: 0, dx: -24 }, arrow: [2, 1, 1, 2], txt: '<strong>步 2（第 1 踢）</strong>：<b>20</b> 写入 T₁[2]，把旧键 <b>8</b> 挤出 → 8 必须迁往备选位 <b>T₂[h₂(8)=1]</b>。' },
    { T1: [null, null, 20, null, 28, null], T2: [null, 8, null, 19, null, null], fly: { val: 10, x: 280, y: 175, note: '踢出 10 → T₁[4]', dy: 0, dx: 0 }, arrow: [1, 2, 4, 1], txt: '<strong>步 3（第 2 踢）</strong>：<b>8</b> 落入 T₂[1]，把 <b>10</b> 挤出 → 10 迁往 <b>T₁[h₁(10)=4]</b>。' },
    { T1: [null, null, 20, null, 10, null], T2: [null, 8, null, 19, null, null], fly: { val: 28, x: 386, y: 175, note: '踢出 28 → T₂[4]', dy: 0, dx: 24 }, arrow: [4, 1, 4, 2], txt: '<strong>步 4（第 3 踢）</strong>：<b>10</b> 落入 T₁[4]，把 <b>28</b> 挤出 → 28 迁往 <b>T₂[h₂(28)=4]</b>（空槽！）。' },
    { T1: [null, null, 20, null, 10, null], T2: [null, 8, null, 19, 28, null], fly: null, arrow: null, txt: '<strong>步 5（落空槽终结 ✓）</strong>：<b>28</b> 住进 T₂[4] 空槽！共踢出 3 次，5 个键全部满足二选一不变式。' }
  ];

  function renderS7() {
    const st = state.s7Step, f = S7_FRAMES[st];
    const slotX = i => 78 + i * 70 + 28;
    const t1Y = 86, t2Y = 214;

    let svg = `<defs><marker id="s7Arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--copper)"/></marker></defs>`;
    svg += `<text x="40" y="${t1Y + 26}" text-anchor="middle" font-size="14" font-weight="700">T₁</text>`;
    svg += `<text x="40" y="${t2Y + 26}" text-anchor="middle" font-size="14" font-weight="700">T₂</text>`;

    for (let i = 0; i < 6; i++) {
      const x = 78 + i * 70, v1 = f.T1[i], v2 = f.T2[i];
      const hot1 = (st === 0 && i === 2) || (st === 1 && i === 2) || (st === 3 && i === 4);
      const hot2 = (st === 0 && i === 3) || (st === 2 && i === 1) || (st === 4 && i === 4);
      svg += `<rect x="${x}" y="${t1Y}" width="56" height="44" rx="5" fill="${hot1 ? 'rgba(217,119,87,0.2)' : '#fff'}" stroke="${hot1 ? 'var(--orange)' : v1 !== null ? 'var(--ink)' : '#c7c7c2'}" stroke-width="${hot1 ? 3 : 2}"/>`;
      svg += `<text x="${x + 28}" y="${t1Y + 14}" text-anchor="middle" font-size="10.5" fill="var(--sub)">${i}</text>`;
      svg += `<text x="${x + 28}" y="${t1Y + 34}" text-anchor="middle" font-size="15.5" font-weight="700" font-family="Arial,sans-serif">${v1 !== null ? v1 : '—'}</text>`;

      svg += `<rect x="${x}" y="${t2Y}" width="56" height="44" rx="5" fill="${hot2 ? (st === 4 ? 'rgba(61,122,79,0.2)' : 'rgba(217,119,87,0.2)') : '#fff'}" stroke="${hot2 ? (st === 4 ? '#3d7a4f' : 'var(--orange)') : v2 !== null ? 'var(--ink)' : '#c7c7c2'}" stroke-width="${hot2 ? 3 : 2}"/>`;
      svg += `<text x="${x + 28}" y="${t2Y + 14}" text-anchor="middle" font-size="10.5" fill="var(--sub)">${i}</text>`;
      svg += `<text x="${x + 28}" y="${t2Y + 34}" text-anchor="middle" font-size="15.5" font-weight="700" font-family="Arial,sans-serif">${v2 !== null ? v2 : '—'}</text>`;
    }

    if (f.arrow) {
      const [fi, ft, ti, tt] = f.arrow;
      const x1 = slotX(fi), y1 = ft === 1 ? t1Y + 46 : t2Y - 2;
      const x2 = slotX(ti), y2 = tt === 1 ? t1Y + 46 : t2Y - 2;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      svg += `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="var(--copper)" stroke-width="2.8" marker-end="url(#s7Arr)"/>`;
    }
    if (f.fly) {
      const ly = st === 0 ? 34 : -24;
      const lx = f.fly.dx ? f.fly.dx : 0;
      const lbl = `<text x="${lx}" y="${ly}" text-anchor="${f.fly.dx ? (f.fly.dx < 0 ? 'end' : 'start') : 'middle'}" font-size="11.5" font-weight="700" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${f.fly.note}</text>`;
      svg += `<g class="flyDisk" style="transform:translate(${f.fly.x}px,${f.fly.y}px)">` +
        `<circle cx="0" cy="0" r="18" fill="var(--orange)" stroke="var(--copper)" stroke-width="2.5"/>` +
        `<text x="0" y="5.5" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">${f.fly.val}</text>` +
        lbl + `</g>`;
    }

    $('#storyEyebrow').textContent = '每次踢出都严格在 h₁ 与 h₂ 之间交替切换，不改变任何其它键的合法候选位';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg viewBox="0 0 540 278" role="img" aria-label="布谷鸟踢出链动画">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">插入慢动作：踢出链一步一动</h2>` +
      `<p class="promptText">固定 h₁(x)=x mod 6，h₂(x)=⌊x/6⌋ mod 6。逐步把 <b>20</b> 插进已占 4 槽的双表，看 3 次连续踢出。</p>` +
      microDotsHtml(st, 5) +
      `<div class="leanCtrl">` +
      `<button type="button" class="back" id="s7Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s7StepBtn">${st < 4 ? ['① 20 踢出 8', '② 8 踢出 10', '③ 10 踢出 28', '④ 28 落空槽'][st] : '重播'}</button>` +
      `<button class="back" id="s7Auto">自动连播</button>` +
      `</div>` +
      `<div class="formulaReveal ${st === 4 ? 'isOk' : ''}">${f.txt}</div>` +
      `</div></div>`;

    $('#s7Back').onclick = () => {
      clearAllTimers();
      if (state.s7Step > 0) { state.s7Step--; renderS7(); }
    };
    $('#s7StepBtn').onclick = () => { state.s7Step = (state.s7Step + 1) % 5; renderS7(); };
    $('#s7Auto').onclick = () => {
      clearAllTimers();
      state.s7Step = 0; renderS7();
      let step = 0;
      const tick = () => {
        if (state.screen !== 6 || state.mode !== 'story') return;
        step++;
        if (step <= 4) { state.s7Step = step; renderS7(); safeTimeout(tick, 950); }
      };
      safeTimeout(tick, 850);
    };
  }

  /* --- 屏 8：布谷鸟图：把双表画成二分图（同屏双向联动） --- */
  const S8_ITEMS = [
    { key: 11, i1: 0, i2: 0, at: 1 },
    { key: 22, i1: 1, i2: 0, at: 2 },
    { key: 33, i1: 1, i2: 1, at: 1 },
    { key: 44, i1: 0, i2: 1, at: 2 },
    { key: 55, i1: 3, i2: 3, at: 1 },
    { key: 66, i1: 4, i2: 3, at: 2 }
  ];
  function renderS8() {
    const t1 = new Array(5).fill(null), t2 = new Array(5).fill(null);
    S8_ITEMS.forEach(it => { if (it.at === 1) t1[it.i1] = it.key; else t2[it.i2] = it.key; });
    const sel = S8_ITEMS.find(x => x.key === state.s8SelKey) || S8_ITEMS[0];

    $('#storyEyebrow').textContent = '把双表看成二分图后，每个键就是一条边，实心圆点指向它当前落座的槽位';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">布谷鸟图：把双表画成二分图！</h2>` +
      `<p class="promptText">点任意<b>键槽</b>或右图任意<b>边/标签</b>，两侧同步高亮该键的两个端点与当前占槽端。</p></div>` +
      `<div class="invStrip" style="width:auto;border:0;padding:0;">` +
      `<span>已选键：<b>${sel.key}</b></span>` +
      `<span>边：<b>L${sel.i1} — R${sel.i2}</b></span>` +
      `<span>实际在：<b class="ok">${sel.at === 1 ? `T₁[${sel.i1}]` : `T₂[${sel.i2}]`}</b></span>` +
      `</div></div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz">` +
      `<div class="slotRowLabel"><b>T₁[0..4]</b><span>左列顶点 L0..L4</span></div><div id="s8T1" class="slotWrap"></div>` +
      `<div class="slotRowLabel"><b>T₂[0..4]</b><span>右列顶点 R0..R4</span></div><div id="s8T2" class="slotWrap"></div>` +
      `<div class="formulaReveal isOk" style="margin-top:8px;">键 <strong>${sel.key}</strong> 是连接 <strong>L${sel.i1}</strong> 与 <strong>R${sel.i2}</strong> 的无向边；实心圆点在 ${sel.at === 1 ? `<b>L${sel.i1}</b>` : `<b>R${sel.i2}</b>`}，踢出动作就是把圆点翻到另一端！</div>` +
      `</div>` +
      `<div class="leanViz"><div class="paneCap">同步二分图（实心点 = 当前占槽位置）</div><svg id="s8Svg" viewBox="0 0 460 298" role="img" aria-label="布谷鸟二分图"></svg></div>` +
      `</div></div>`;

    renderSlots($('#s8T1'), t1.map((k, idx) => ({
      idx: `L${idx}`, state: k === null ? 'EMPTY' : 'OCCUPIED', val: k,
      tag: k !== null ? `R${S8_ITEMS.find(x => x.key === k).i2}` : '',
      focus: sel.i1 === idx && sel.at === 1
    })), { onSlotClick: i => { if (t1[i] !== null) { state.s8SelKey = t1[i]; renderS8(); } } });

    renderSlots($('#s8T2'), t2.map((k, idx) => ({
      idx: `R${idx}`, state: k === null ? 'EMPTY' : 'OCCUPIED', val: k,
      tag: k !== null ? `L${S8_ITEMS.find(x => x.key === k).i1}` : '',
      focus: sel.i2 === idx && sel.at === 2
    })), { onSlotClick: i => { if (t2[i] !== null) { state.s8SelKey = t2[i]; renderS8(); } } });

    // 给备选槽也加边框暗示
    const altEl = sel.at === 1 ? $(`#s8T2 .slotCell[data-slot="${sel.i2}"]`) : $(`#s8T1 .slotCell[data-slot="${sel.i1}"]`);
    if (altEl) altEl.classList.add('isAlt');

    renderCuckooGraphSvg($('#s8Svg'), 5, S8_ITEMS, {
      hotKeys: [sel.key], hotL: [sel.i1], hotR: [sel.i2],
      onEdgeClick: k => { state.s8SelKey = k; renderS8(); }
    });
  }

  /* --- 屏 9：单环合法 vs 双环必炸（Rehash 判环） --- */
  const S9_CASES = {
    tree: {
      map: { 11: [0, 0], 22: [1, 0], 33: [1, 2], 44: [0, 1] },
      initT1: { 0: 11, 1: 33 }, initT2: { 0: 22 }, newKey: 44,
      desc: '树分量（5 点 4 边，e < v）：踢出链必然终止于空闲叶槽 R2。'
    },
    uni: {
      map: { 11: [0, 0], 22: [1, 0], 33: [1, 1], 55: [2, 1], 44: [0, 1] },
      initT1: { 0: 11, 1: 33 }, initT2: { 0: 22, 1: 55 }, newKey: 44,
      desc: '单环分量（5 点 5 边，e = v）：虽闭合 4-环，顺推后 55 落入空槽 L2，完全合法！'
    },
    complex: {
      map: { 11: [0, 0], 22: [1, 0], 33: [1, 1], 44: [0, 1], 55: [2, 1], 66: [2, 0] },
      initT1: { 0: 11, 1: 33, 2: 55 }, initT2: { 0: 22, 1: 44 }, newKey: 66,
      desc: '双环分量（5 点 6 边，e > v）：全 5 槽已满，kicks > 6 必死循环，触发 Rehash！'
    }
  };
  function s9H1(k) { return !state.s9UseRand && S9_CASES[state.s9Case].map[k] ? S9_CASES[state.s9Case].map[k][0] : makeCuckooPair(state.s9Seed, 5).h1(k); }
  function s9H2(k) { return !state.s9UseRand && S9_CASES[state.s9Case].map[k] ? S9_CASES[state.s9Case].map[k][1] : makeCuckooPair(state.s9Seed, 5).h2(k); }
  function loadS9(cKey) {
    const cfg = S9_CASES[cKey];
    state.s9Case = cKey; state.s9UseRand = false; state.s9Seed = 1;
    state.s9T1 = new Array(5).fill(null); state.s9T2 = new Array(5).fill(null);
    Object.entries(cfg.initT1).forEach(([i, k]) => { state.s9T1[Number(i)] = k; });
    Object.entries(cfg.initT2).forEach(([i, k]) => { state.s9T2[Number(i)] = k; });
    state.s9Cur = cfg.newKey; state.s9Target = 1; state.s9Kicks = 0; state.s9Status = 'READY';
    state.s9Trace = []; state.s9HotK = [cfg.newKey]; state.s9HotL = [s9H1(cfg.newKey)]; state.s9HotR = [s9H2(cfg.newKey)];
  }
  loadS9('tree');

  function stepS9() {
    if (state.s9Status === 'OK' || state.s9Status === 'FAIL' || state.s9Status === 'REHASHED') return false;
    state.s9Status = 'RUNNING';
    const total = Object.keys(S9_CASES[state.s9Case].initT1).length + Object.keys(S9_CASES[state.s9Case].initT2).length + 1;
    const cur = state.s9Cur, t = state.s9Target;
    const idx = t === 1 ? s9H1(cur) : s9H2(cur);
    const arr = t === 1 ? state.s9T1 : state.s9T2;
    if (arr[idx] === null) {
      arr[idx] = cur; state.s9Cur = null; state.s9Status = 'OK';
      state.s9HotK = [cur]; state.s9HotL = t === 1 ? [idx] : []; state.s9HotR = t === 2 ? [idx] : [];
      return false;
    }
    const ev = arr[idx]; arr[idx] = cur; state.s9Kicks++;
    const nt = t === 1 ? 2 : 1, ni = nt === 1 ? s9H1(ev) : s9H2(ev), na = nt === 1 ? state.s9T1 : state.s9T2;
    state.s9Trace.push(`#${state.s9Kicks} ${cur}踢${ev}`);
    state.s9HotK = [cur, ev]; state.s9HotL = t === 1 ? [idx] : [ni]; state.s9HotR = t === 2 ? [idx] : [ni];
    if (na[ni] === null) { na[ni] = ev; state.s9Cur = null; state.s9Status = 'OK'; state.s9Trace.push(`${ev}落空`); return false; }
    state.s9Cur = ev; state.s9Target = nt;
    if (state.s9Kicks > total) { state.s9Status = 'FAIL'; return false; }
    return true;
  }

  function renderS9() {
    const total = Object.keys(S9_CASES[state.s9Case].initT1).length + Object.keys(S9_CASES[state.s9Case].initT2).length + 1;
    const edges = [];
    for (let i = 0; i < 5; i++) {
      if (state.s9T1[i] !== null) edges.push({ key: state.s9T1[i], i1: s9H1(state.s9T1[i]), i2: s9H2(state.s9T1[i]), at: 1 });
      if (state.s9T2[i] !== null) edges.push({ key: state.s9T2[i], i1: s9H1(state.s9T2[i]), i2: s9H2(state.s9T2[i]), at: 2 });
    }
    const pendingEdge = state.s9Cur !== null ? { key: state.s9Cur, i1: s9H1(state.s9Cur), i2: s9H2(state.s9Cur) } : null;

    $('#storyEyebrow').textContent = '判环准则：树与单环分量都有解（e ≤ v）；双环超密分量（e > v）必死循环并触发 Rehash';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">何时触发 Rehash？单环合法 vs 双环必炸</h2>` +
      `<p class="promptText">${escapeHtml(S9_CASES[state.s9Case].desc)}</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      `<button class="pillBtn" data-c9="tree" aria-pressed="${state.s9Case === 'tree'}">树 (e=4&lt;5)</button>` +
      `<button class="pillBtn" data-c9="uni" aria-pressed="${state.s9Case === 'uni'}">单环 (e=5=v)</button>` +
      `<button class="pillBtn isOrange" data-c9="complex" aria-pressed="${state.s9Case === 'complex'}">双环 (e=6&gt;5)</button>` +
      `</div></div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz">` +
      `<div class="leanCtrl" style="margin-bottom:6px;">` +
      `<button class="sketchBtn" id="s9Step">单步踢出</button>` +
      `<button class="sketchBtn" id="s9Run">自动跑完</button>` +
      (state.s9Status === 'FAIL' ? `<button class="pillBtn isOrange" id="s9Rehash" aria-pressed="true">触发换哈希 Rehash</button>` : '') +
      `<button class="back" id="s9Reset">重置</button>` +
      `</div>` +
      `<div class="slotRowLabel"><b>T₁[0..4]</b><span>kicks = ${state.s9Kicks} / 上限 ${total}</span></div><div id="s9T1" class="slotWrap"></div>` +
      `<div class="slotRowLabel"><b>T₂[0..4]</b><span>${state.s9Status === 'FAIL' ? '死循环确认！' : state.s9Status === 'REHASHED' ? 'Rehash 成功！' : state.s9Status === 'OK' ? '已稳定！' : '待落位'}</span></div><div id="s9T2" class="slotWrap"></div>` +
      `<div class="probeTrail">${state.s9Trace.slice(-6).map((x, i) => (i ? '<span>→</span>' : '') + `<span class="probeChip ${i === Math.min(state.s9Trace.length, 6) - 1 ? 'isHit' : ''}">${escapeHtml(x)}</span>`).join('')}</div>` +
      `<div class="formulaReveal ${state.s9Status === 'FAIL' ? '' : 'isOk'}" style="margin-top:8px;">${
        state.s9Status === 'FAIL' ? `<strong>触发 FAIL！</strong>kicks = ${state.s9Kicks} &gt; n+1 (${total})，必有键重复被踢。点击上方「触发换哈希 Rehash」打散重排！`
        : state.s9Status === 'REHASHED' ? `<strong>Rehash 成功！</strong>更换哈希种子 seed=${state.s9Seed}，双环被打散为合法树/单环！`
        : state.s9Status === 'OK' ? `<strong>稳定收敛！</strong>${state.s9Case === 'uni' ? '单环顺推后刚好找到空槽，无需 Rehash！' : '无环树分量必然顺利终止！'}`
        : `点「单步踢出」或「自动跑完」观察圆点在二分图上的翻转。`
      }</div>` +
      `</div>` +
      `<div class="leanViz"><div class="paneCap">布谷鸟图（虚线红边 = 双环超密分量）</div><svg id="s9Svg" viewBox="0 0 460 298" role="img" aria-label="布谷鸟判环二分图"></svg></div>` +
      `</div></div>`;

    const hl = new Set(state.s9HotL), hr = new Set(state.s9HotR);
    renderSlots($('#s9T1'), state.s9T1.map((k, i) => ({ idx: `L${i}`, state: k === null ? 'EMPTY' : 'OCCUPIED', val: k, tag: k !== null ? `R${s9H2(k)}` : '', focus: hl.has(i) })));
    renderSlots($('#s9T2'), state.s9T2.map((k, i) => ({ idx: `R${i}`, state: k === null ? 'EMPTY' : 'OCCUPIED', val: k, tag: k !== null ? `L${s9H1(k)}` : '', focus: hr.has(i) })));
    renderCuckooGraphSvg($('#s9Svg'), 5, edges, { hotKeys: state.s9HotK, hotL: state.s9HotL, hotR: state.s9HotR, pendingEdge });

    mount.querySelectorAll('[data-c9]').forEach(b => { b.onclick = () => { loadS9(b.dataset.c9); renderS9(); }; });
    $('#s9Step').onclick = () => { stepS9(); renderS9(); };
    $('#s9Run').onclick = () => { let g = 0; while (stepS9() && g++ < 25) {} renderS9(); };
    $('#s9Reset').onclick = () => { loadS9(state.s9Case); renderS9(); };
    const rh = $('#s9Rehash');
    if (rh) rh.onclick = () => {
      const keys = [];
      state.s9T1.forEach(k => { if (k !== null) keys.push(k); });
      state.s9T2.forEach(k => { if (k !== null) keys.push(k); });
      if (state.s9Cur !== null && !keys.includes(state.s9Cur)) keys.push(state.s9Cur);
      state.s9UseRand = true;
      for (let sd = 2; sd <= 45; sd++) {
        const tmp = new CuckooTable(5, { seed: sd });
        if (keys.every(k => tmp.insertNoRehash(k).status !== 'FAIL')) {
          state.s9Seed = sd; state.s9T1 = tmp.T1.slice(); state.s9T2 = tmp.T2.slice();
          state.s9Cur = null; state.s9Status = 'REHASHED'; state.s9HotK = []; state.s9HotL = []; state.s9HotR = [];
          break;
        }
      }
      renderS9();
    };
  }

  /* --- 屏 10：d-ary 与多槽桶装载上限 --- */
  const S10_DATA = [
    { label: '2 表 · 1 槽', kind: 'base', pct: 50.0, lookups: '2 次访存', note: '标准布谷鸟：最坏 O(1) 仅 2 槽，但理论上限仅 50%。' },
    { label: '2 表 · 2 槽桶', kind: 'bucket', pct: 89.7, lookups: '2 次缓存行', note: '每桶 2 槽并排放在同条缓存行，上限直接跳到 89.7%。' },
    { label: '3 表 · 1 槽', kind: 'dary', pct: 91.7, lookups: '3 次访存', note: '增加第 3 个哈希函数，随机 3-超图阈值飙升至 91.7%。' },
    { label: '2 表 · 3 槽桶', kind: 'bucket', pct: 95.9, lookups: '2 次缓存行', note: '仍仅需 2 个哈希函数与 2 次随机访存，利用率 95.9%。' },
    { label: '4 表 · 1 槽', kind: 'dary', pct: 97.6, lookups: '4 次访存', note: '4 处离散内存访问换来 97.6% 理论装载上限。' },
    { label: '2 表 · 4 槽桶', kind: 'bucket', pct: 98.0, lookups: '2 次缓存行', note: '工业界甜点：2 次缓存行读取兼得 ~98% 空间利用率！' }
  ];
  function renderS10() {
    const f = state.s10Filter;
    const rows = S10_DATA.filter(d => f === 'all' || d.kind === 'base' || d.kind === f);
    const pick = rows[Math.min(state.s10Pick, rows.length - 1)] || rows[0];
    const barW = 330;
    let svg = `<text x="290" y="24" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">不同布谷鸟结构的理论最大装载因子（上限对比）</text>`;
    // 50% / 90% / 100% 参考竖线
    [50, 90, 100].forEach(pv => {
      const gx = 148 + (pv / 100) * barW;
      svg += `<line x1="${gx}" y1="42" x2="${gx}" y2="254" stroke="#e4e4e0" stroke-width="1.3" stroke-dasharray="4 4"/>`;
      svg += `<text x="${gx}" y="272" text-anchor="middle" font-size="11.5" fill="var(--sub)">${pv}%</text>`;
    });
    rows.forEach((d, idx) => {
      const y = 52 + idx * (196 / rows.length);
      const h = Math.min(24, (196 / rows.length) - 8);
      const w = (d.pct / 100) * barW;
      const isPick = d === pick;
      const fill = d.kind === 'bucket' ? 'var(--orange)' : d.kind === 'dary' ? '#5e6268' : 'var(--ink)';
      svg += `<g data-s10i="${idx}" style="cursor:pointer;">`;
      svg += `<text x="138" y="${(y + h / 2 + 5).toFixed(1)}" text-anchor="end" font-size="13" font-weight="${isPick ? 700 : 500}" fill="var(--ink)">${d.label}</text>`;
      svg += `<rect x="148" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${fill}" opacity="${isPick ? 1 : 0.72}" stroke="${isPick ? 'var(--ink)' : 'none'}" stroke-width="2"/>`;
      svg += `<text x="${(156 + w).toFixed(1)}" y="${(y + h / 2 + 5).toFixed(1)}" font-size="12.8" font-weight="700" font-family="Arial,sans-serif" fill="${isPick ? 'var(--copper)' : 'var(--ink)'}">${d.pct.toFixed(1)}%</text>`;
      svg += `</g>`;
    });

    $('#storyEyebrow').textContent = '工程常用「2 表 4 槽桶」：把 4 个槽塞进一条缓存行，兼顾最坏 O(1) 与 ~98% 内存利用率';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s10Svg" viewBox="0 0 560 286" role="img" aria-label="布谷鸟变体装载上限柱图">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">d-ary 与多槽桶：突破 50% 上限</h2>` +
      `<p class="promptText">点击柱条查看访存代价：多槽桶保持 <b>2 个哈希</b>，通常比 d-ary 对 CPU 缓存更友好。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-f10="all" aria-pressed="${f === 'all'}">全部对照</button>` +
      `<button class="pillBtn" data-f10="dary" aria-pressed="${f === 'dary'}">加表数 d-ary</button>` +
      `<button class="pillBtn isOrange" data-f10="bucket" aria-pressed="${f === 'bucket'}">加桶槽 Blocked</button>` +
      `</div>` +
      `<div class="invStrip"><span>当前：<b>${pick.label}</b></span><span>理论上限：<b class="ok">${pick.pct.toFixed(1)}%</b></span><span>代价：<b>${pick.lookups}</b></span></div>` +
      `<div class="formulaReveal isOk">${pick.note}</div>` +
      `</div></div>`;
    mount.querySelectorAll('[data-f10]').forEach(b => { b.onclick = () => { state.s10Filter = b.dataset.f10; state.s10Pick = 0; renderS10(); }; });
    mount.querySelectorAll('[data-s10i]').forEach(g => { g.onclick = () => { state.s10Pick = Number(g.dataset.s10i); renderS10(); }; });
  }

  /* --- 屏 11：开放寻址探测次数随 α 爆炸曲线（实测 + 理论，滑块原地刷新） --- */
  let s11EmpCache = null;
  function getS11Empirical() {
    if (s11EmpCache) return s11EmpCache;
    const m = 199, repeats = 5;
    const rnd = mulberry32(19907);
    const alphas = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95];
    s11EmpCache = alphas.map(a => {
      const n = Math.round(m * a);
      let lf = 0, ls = 0, df = 0, lsCnt = 0;
      const samples = 60;
      for (let r = 0; r < repeats; r++) {
        const lin = new OpenAddressTable(m, 'linear', { reserveEmpty: false });
        const dbl = new OpenAddressTable(m, 'double', { reserveEmpty: false });
        const used = new Set();
        while (used.size < n) used.add(Math.floor(rnd() * 50000));
        used.forEach(k => { lin.insert(k); dbl.insert(k); });
        for (let i = 0; i < samples; i++) {
          const missK = 60000 + r * 3001 + i * 17 + Math.floor(a * 100);
          lf += lin.find(missK).probes;
          df += dbl.find(missK).probes;
        }
        const keysArr = [...used];
        const take = Math.min(samples, keysArr.length);
        for (let i = 0; i < take; i++) ls += lin.find(keysArr[i]).probes;
        lsCnt += take;
      }
      return { a, linFail: lf / (repeats * samples), linSucc: ls / Math.max(1, lsCnt), dblFail: df / (repeats * samples) };
    });
    return s11EmpCache;
  }

  function renderS11() {
    $('#storyEyebrow').textContent = '拖动 α 滑块观察曲线分叉：开放寻址在 α ≈ 0.7 后线性探测急剧恶化，因此工程常在 0.7 扩容';
    if (!$('#s11AlphaRange')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">探测次数随 α 爆炸：理论与实测同屏</h2>` +
        `<p class="promptText">经典拉链 1+α 平缓上升；线性探测失败 ½(1+1/(1−α)²) 在 α &gt; 0.7 后断崖飙升。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<label class="leanSlider" style="width:auto;">α <input id="s11AlphaRange" type="range" min="10" max="95" step="5" value="${Math.round(state.s11Alpha * 100)}" style="width:140px;"><b id="s11AlphaVal">${state.s11Alpha.toFixed(2)}</b></label>` +
        `<button class="pillBtn" id="s11EmpToggle" aria-pressed="${state.s11ShowEmp}">叠加实测点</button>` +
        `</div></div>` +
        `<div class="lineKeyRow">` +
        `<span><i style="background:var(--copper);"></i>线性失败 ½(1+1/(1−α)²)</span>` +
        `<span><i style="background:var(--orange);"></i>线性成功 ½(1+1/(1−α))</span>` +
        `<span><i style="background:var(--ink);"></i>双散列失败 1/(1−α)</span>` +
        `<span><i style="background:#3d7a4f;"></i>拉链法 1+α</span>` +
        `</div>` +
        `<div class="leanViz"><svg id="s11Svg" viewBox="0 0 760 226" role="img" aria-label="开放寻址探测次数曲线"></svg></div>` +
        `<div class="invStrip" id="s11Strip"></div>` +
        `</div>`;
      $('#s11AlphaRange').addEventListener('input', e => {
        state.s11Alpha = Number(e.target.value) / 100;
        drawS11();
      });
      $('#s11EmpToggle').onclick = () => {
        state.s11ShowEmp = !state.s11ShowEmp;
        $('#s11EmpToggle').setAttribute('aria-pressed', String(state.s11ShowEmp));
        drawS11();
      };
    }

    function drawS11() {
      const a = state.s11Alpha;
      $('#s11AlphaVal').textContent = a.toFixed(2);
      const W = 760, H = 226, mL = 48, mR = 26, mT = 16, mB = 38;
      const pW = W - mL - mR, pH = H - mT - mB, yMax = 30;
      const sx = av => mL + ((av - 0.1) / 0.85) * pW;
      const sy = y => mT + pH - (Math.min(yMax, y) / yMax) * pH;

      const fLinF = av => 0.5 * (1 + 1 / Math.pow(1 - av, 2));
      const fLinS = av => 0.5 * (1 + 1 / (1 - av));
      const fDblF = av => 1 / (1 - av);
      const fChn = av => 1 + av;

      const makePath = fn => {
        let d = '';
        for (let k = 0; k <= 85; k++) {
          const av = 0.1 + k * 0.01;
          d += (k === 0 ? 'M' : 'L') + `${sx(av).toFixed(1)} ${sy(fn(av)).toFixed(1)} `;
        }
        return d;
      };

      let svg = `<defs><clipPath id="s11Clip"><rect x="${mL}" y="${mT - 2}" width="${pW}" height="${pH + 4}"/></clipPath></defs>`;
      [0, 10, 20, 30].forEach(yv => {
        svg += `<line x1="${mL}" y1="${sy(yv).toFixed(1)}" x2="${W - mR}" y2="${sy(yv).toFixed(1)}" stroke="#ecece8" stroke-width="1"/>`;
        svg += `<text x="${mL - 8}" y="${(sy(yv) + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="var(--sub)">${yv === 30 ? '30+' : yv}</text>`;
      });
      [0.1, 0.3, 0.5, 0.7, 0.9].forEach(av => {
        svg += `<text x="${sx(av).toFixed(1)}" y="${mT + pH + 18}" text-anchor="middle" font-size="11.5" fill="var(--sub)">${av.toFixed(1)}</text>`;
      });
      svg += `<line x1="${sx(0.7).toFixed(1)}" y1="${mT}" x2="${sx(0.7).toFixed(1)}" y2="${mT + pH}" stroke="#b85d3e" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.5"/>`;
      svg += `<text x="${sx(0.7).toFixed(1)}" y="${mT + 12}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--copper)" stroke="#fff" stroke-width="4" paint-order="stroke">α=0.7 扩容线</text>`;
      svg += `<path d="M${mL} ${mT}V${mT + pH}H${W - mR}" fill="none" stroke="var(--ink)" stroke-width="1.8"/>`;
      svg += `<text x="${mL + pW / 2}" y="${H - 6}" text-anchor="middle" font-size="12" fill="var(--sub)">装载因子 α = n / m</text>`;

      svg += `<g clip-path="url(#s11Clip)">`;
      svg += `<path d="${makePath(fLinF)}" fill="none" stroke="var(--copper)" stroke-width="2.8"/>`;
      svg += `<path d="${makePath(fLinS)}" fill="none" stroke="var(--orange)" stroke-width="2.4" stroke-dasharray="6 4"/>`;
      svg += `<path d="${makePath(fDblF)}" fill="none" stroke="var(--ink)" stroke-width="2.4"/>`;
      svg += `<path d="${makePath(fChn)}" fill="none" stroke="#3d7a4f" stroke-width="2.3"/>`;

      if (state.s11ShowEmp) {
        getS11Empirical().forEach(p => {
          svg += `<circle cx="${sx(p.a).toFixed(1)}" cy="${sy(p.linFail).toFixed(1)}" r="3.4" fill="var(--copper)" stroke="#fff" stroke-width="1.1"/>`;
          svg += `<circle cx="${sx(p.a).toFixed(1)}" cy="${sy(p.dblFail).toFixed(1)}" r="3.1" fill="var(--ink)" stroke="#fff" stroke-width="1.1"/>`;
        });
      }
      svg += `</g>`;

      // 当前滑块竖线光标
      const cx = sx(a);
      svg += `<line x1="${cx.toFixed(1)}" y1="${mT}" x2="${cx.toFixed(1)}" y2="${mT + pH}" stroke="var(--orange)" stroke-width="1.8"/>`;
      [
        [fLinF(a), 'var(--copper)'], [fLinS(a), 'var(--orange)'],
        [fDblF(a), 'var(--ink)'], [fChn(a), '#3d7a4f']
      ].forEach(([yv, col]) => {
        svg += `<circle cx="${cx.toFixed(1)}" cy="${sy(yv).toFixed(1)}" r="5" fill="${col}" stroke="#fff" stroke-width="1.6"/>`;
      });

      $('#s11Svg').innerHTML = svg;
      $('#s11Strip').innerHTML =
        `<span>α = <b>${a.toFixed(2)}</b></span>` +
        `<span>线性失败：<b class="bad">${fLinF(a).toFixed(1)} 次</b>${fLinF(a) > 30 ? ' (已爆表!)' : ''}</span>` +
        `<span>线性成功：<b>${fLinS(a).toFixed(2)} 次</b></span>` +
        `<span>双散列失败：<b>${fDblF(a).toFixed(2)} 次</b></span>` +
        `<span>拉链法：<b class="ok">${fChn(a).toFixed(2)} 次</b></span>`;
    }
    drawS11();
  }

  /* --- 屏 12：布谷鸟 Hash α = 0.5 相变实测（ZoomChart + 数据表） --- */
  let s12Chart = null;
  function runSingleCuckooTrial(mt, nKeys, rng) {
    const T1 = new Int32Array(mt).fill(-1), T2 = new Int32Array(mt).fill(-1);
    const H1 = new Int32Array(nKeys), H2 = new Int32Array(nKeys);
    for (let k = 0; k < nKeys; k++) { H1[k] = Math.floor(rng() * mt); H2[k] = Math.floor(rng() * mt); }
    let totalKicks = 0;
    const maxLoop = Math.max(12, Math.ceil(6 * Math.log2(2 * mt)));
    for (let k = 0; k < nKeys; k++) {
      if (T1[H1[k]] === -1) { T1[H1[k]] = k; continue; }
      if (T2[H2[k]] === -1) { T2[H2[k]] = k; continue; }
      let cur = k, t = 1, kicks = 0, placed = false;
      while (kicks <= Math.min(k + 1, maxLoop)) {
        if (t === 1) { const idx = H1[cur], ev = T1[idx]; T1[idx] = cur; cur = ev; t = 2; }
        else { const idx = H2[cur], ev = T2[idx]; T2[idx] = cur; cur = ev; t = 1; }
        kicks++; totalKicks++;
        if (t === 1 && T1[H1[cur]] === -1) { T1[H1[cur]] = cur; placed = true; break; }
        if (t === 2 && T2[H2[cur]] === -1) { T2[H2[cur]] = cur; placed = true; break; }
      }
      if (!placed) return { ok: false, kicks: totalKicks };
    }
    return { ok: true, kicks: totalKicks };
  }

  function computeS12Data() {
    const m = state.s12M, mt = m >> 1, trials = 50;
    const rng = mulberry32(state.s12Seed + m);
    const alphas = [0.10, 0.20, 0.30, 0.40, 0.45, 0.48, 0.50, 0.52, 0.55, 0.60, 0.65];
    const rows = alphas.map(a => {
      const nKeys = Math.max(1, Math.round(m * a));
      let succ = 0, kicksSum = 0;
      for (let t = 0; t < trials; t++) {
        const r = runSingleCuckooTrial(mt, nKeys, rng);
        if (r.ok) { succ++; kicksSum += r.kicks; }
      }
      const succPct = (succ / trials) * 100;
      const avgKick = succ > 0 ? kicksSum / (succ * nKeys) : null;
      return { a, nKeys, succPct, rehashPct: 100 - succPct, avgKick };
    });
    state.s12Cache = { m, rows };
    return state.s12Cache;
  }

  function renderS12() {
    if (!state.s12Cache || state.s12Cache.m !== state.s12M) computeS12Data();
    const { m, rows } = state.s12Cache;
    $('#storyEyebrow').textContent = '跨过 α = 0.50 瞬间从 ~100% 成功崩塌为大量触发 Rehash，这就是经典双表相变';
    if (!$('#s12ChartWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">布谷鸟 Hash α = 0.5 相变实测</h2>` +
        `<p class="promptText">每档 50 次独立随机建表，黑线 = 单轮成功率 (%)，橙线 = 触发 Rehash 率 (%)。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<button class="pillBtn" data-m12="64" aria-pressed="${state.s12M === 64}">m=64</button>` +
        `<button class="pillBtn" data-m12="128" aria-pressed="${state.s12M === 128}">m=128</button>` +
        `<button class="pillBtn" data-m12="512" aria-pressed="${state.s12M === 512}">m=512</button>` +
        `<button class="sketchBtn" id="s12Rerun">重跑随机试验</button>` +
        `</div></div>` +
        `<div class="expKey"><span class="keyLine">单轮建表成功率 (%)</span><span class="keyLine orange">触发 Rehash 比例 (%)</span></div>` +
        `<div class="graph" id="s12ChartWrap" style="height:178px;"><svg role="img" aria-label="布谷鸟相变曲线"></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整数据 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable"><thead><tr><th>α</th><th>0.10</th><th>0.20</th><th>0.30</th><th>0.40</th><th>0.45</th><th>0.48</th><th>0.50</th><th>0.52</th><th>0.55</th><th>0.60</th><th>0.65</th></tr></thead><tbody id="s12Tbody"></tbody></table></div>` +
        `</div>`;
      s12Chart = new ZoomChart($('#s12ChartWrap'));
      mount.querySelectorAll('[data-m12]').forEach(b => {
        b.onclick = () => {
          state.s12M = Number(b.dataset.m12); state.s12Cache = null;
          mount.querySelectorAll('[data-m12]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.m12) === state.s12M)));
          renderS12();
        };
      });
      $('#s12Rerun').onclick = () => { state.s12Seed += 37; state.s12Cache = null; renderS12(); };
    }
    const draw = () => {
      if (!$('#s12ChartWrap')) return;
      s12Chart.render({
        mode: 'scale', xMin: 0.10, xMax: 0.65, yMax: 100,
        xFormatter: v => v.toFixed(2),
        xLabel: `装载因子 α = n / m（m = ${m}，每档 50 次）`,
        refLine: { y: 50, label: '50% 相变交叉线' },
        series: rows.map(r => ({
          x: r.a, actual: r.succPct, amort: r.rehashPct,
          tipHtml: `<b>α = ${r.a.toFixed(2)}</b> (n=${r.nKeys}/${m})<br>成功率 <b>${r.succPct.toFixed(0)}%</b> · Rehash <b>${r.rehashPct.toFixed(0)}%</b>` +
            (r.avgKick !== null ? `<br>平均踢出 ${r.avgKick.toFixed(2)} 步/键` : '')
        }))
      });
    };
    requestAnimationFrame(draw);
    $('#s12Tbody').innerHTML =
      `<tr><td><b>成功率 %</b></td>${rows.map(r => `<td class="${r.succPct < 50 ? 'hi' : ''}">${r.succPct.toFixed(0)}%</td>`).join('')}</tr>` +
      `<tr><td><b>平均踢出</b></td>${rows.map(r => `<td>${r.avgKick !== null ? r.avgKick.toFixed(2) : '崩'}</td>`).join('')}</tr>`;
  }

  /* --- 屏 13：证明 ①：α < 1/2 时平均踢出长度仍是 O(1) --- */
  function renderS13() {
    $('#storyEyebrow').textContent = '把每一步踢出看作抛硬币撞满槽位：只要 p = 2α < 1，几何级数总和必收敛为常数';
    if (!$('#s13Range')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s13Svg" viewBox="0 0 560 280" role="img" aria-label="等比级数衰减视觉证明"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">证明 ①：平均踢出步数为何仍是 O(1)？</h2>` +
        `<p class="promptText">每张表至多含全部 n 个键，故单步撞满的概率上界为 <b>p = n / mₜ = 2α</b>。只要 <b>α &lt; 0.5</b> 便有 <b>p &lt; 1</b>，长踢出链按等比急剧衰减。</p>` +
        `<div id="s13Dots">${microDotsHtml(state.s13Step, 3)}</div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s13Back">← 上一步</button><button class="sketchBtn" id="s13Next"></button></div>` +
        `<label class="leanSlider">装载因子 α <input id="s13Range" type="range" min="15" max="48" step="1" value="${Math.round(state.s13Alpha * 100)}"><b id="s13Val">${state.s13Alpha.toFixed(2)}</b></label>` +
        `<div class="formulaReveal" id="s13Rev"></div>` +
        `</div></div>`;
      $('#s13Back').onclick = () => { if (state.s13Step > 0) { state.s13Step--; drawS13(); } };
      $('#s13Next').onclick = () => { state.s13Step = (state.s13Step + 1) % 3; drawS13(); };
      $('#s13Range').addEventListener('input', e => { state.s13Alpha = Number(e.target.value) / 100; drawS13(); });
    }

    function drawS13() {
      const a = state.s13Alpha, p = 2 * a, st = state.s13Step, exp = 1 / (1 - p);
      $('#s13Val').textContent = a.toFixed(2);
      $('#s13Dots').innerHTML = microDotsHtml(st, 3);
      $('#s13Back').disabled = (st === 0);
      $('#s13Next').textContent = ['① 看长度 L 几何衰减', '② 等比求和封死常数', '重播'][st];

      const maxH = 165, baseY = 222;
      let svg = `<text x="280" y="24" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">踢出路径至少走 L 步的概率上界 ≤ pᴸ（当前 p = 2α = ${p.toFixed(2)}）</text>`;
      svg += `<line x1="48" y1="${baseY}" x2="520" y2="${baseY}" stroke="var(--ink)" stroke-width="2"/>`;
      for (let L = 0; L <= 6; L++) {
        const val = Math.pow(p, L);
        const h = val * maxH;
        const x = 66 + L * 64;
        const show = st >= 1 || L === 0 || L === 1;
        svg += `<rect x="${x}" y="${(baseY - h).toFixed(1)}" width="42" height="${h.toFixed(1)}" rx="3" fill="${L === 0 ? 'var(--ink)' : 'var(--orange)'}" opacity="${show ? (L === 0 ? 0.92 : Math.max(0.32, 1 - L * 0.1)) : 0.18}"/>`;
        if (show) svg += `<text x="${x + 21}" y="${(baseY - h - 7).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--ink)">${val.toFixed(2)}</text>`;
        svg += `<text x="${x + 21}" y="${baseY + 18}" text-anchor="middle" font-size="12" fill="var(--sub)">L=${L}</text>`;
      }
      if (st === 2) {
        svg += `<rect x="64" y="248" width="432" height="26" rx="4" fill="rgba(61,122,79,0.12)" stroke="#3d7a4f" stroke-width="1.6"/>`;
        svg += `<text x="280" y="265" text-anchor="middle" font-size="13" font-weight="700" fill="#2c623d">总面积 ∑ pᴸ = 1 / (1 − ${p.toFixed(2)}) = ${exp.toFixed(2)} = O(1) !</text>`;
      }
      $('#s13Svg').innerHTML = svg;
      $('#s13Rev').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
      $('#s13Rev').innerHTML = st === 0
        ? `<strong>步 1（单步撞满）</strong>：每张表至多 n 键 / mₜ 槽，单次落位撞满概率上界 <b>p = 2α = ${p.toFixed(2)} &lt; 1</b>。`
        : st === 1
          ? `<strong>步 2（连续 L 步衰减）</strong>：要连续踢出 L 步就得连撞 L 次满槽，概率按 <b>p<sup>L</sup></b> 几何缩水（α 越小尾巴越短）。`
          : `<strong>步 3（收敛成常数）</strong>：期望步数上界 <b>≤ ∑ p<sup>L</sup> = 1/(1−p) = ${exp.toFixed(2)}</b>，所以 α &lt; 0.5 时均摊踢出仍是 <strong>O(1)</strong>！（另证路径自交环概率仅 O(1/m)。）`;
    }
    drawS13();
  }

  /* --- 屏 14：证明 ②：鸽巢原理看穿双环必死循环 --- */
  function renderS14() {
    const v = state.s14V, e = state.s14E;
    const isOk = e <= v;
    const kind = e < v ? '树 / 森林（至少空 1 槽）' : e === v ? '单环分量（刚好一槽一键）' : '双环 / 超密分量（鸽巢必炸！）';

    let svg = `<text x="270" y="26" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">一个连通分量：e = ${e} 个键（鸽子）必须坐进 v = ${v} 个槽位（鸽巢）</text>`;
    // 左列：e 个键
    svg += `<text x="98" y="54" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--ink)">键 / 边（e = ${e}）</text>`;
    const eStep = Math.min(34, 196 / Math.max(1, e));
    for (let i = 0; i < e; i++) {
      const y = 70 + i * eStep, overflow = i >= v;
      svg += `<rect x="46" y="${y}" width="104" height="${Math.max(20, eStep - 6)}" rx="4" fill="${overflow ? 'rgba(184,93,62,0.24)' : '#fff'}" stroke="${overflow ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${overflow ? 2.6 : 1.8}"/>`;
      svg += `<text x="98" y="${y + Math.max(20, eStep - 6) / 2 + 4.5}" text-anchor="middle" font-size="12.2" font-weight="700" fill="${overflow ? 'var(--copper)' : 'var(--ink)'}">${overflow ? `键 #${i + 1} (无位!)` : `键 #${i + 1}`}</text>`;
    }
    // 右列：v 个槽
    svg += `<text x="444" y="54" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--ink)">槽位 / 顶点（v = ${v}）</text>`;
    const vStep = Math.min(34, 196 / Math.max(1, v));
    for (let j = 0; j < v; j++) {
      const y = 70 + j * vStep, filled = j < e;
      svg += `<rect x="392" y="${y}" width="104" height="${Math.max(20, vStep - 6)}" rx="4" fill="${filled ? 'rgba(61,122,79,0.14)' : '#f5f5f2'}" stroke="${filled ? '#3d7a4f' : '#c7c7c2'}" stroke-width="1.8" ${filled ? '' : 'stroke-dasharray="4 3"'}/>`;
      svg += `<text x="444" y="${y + Math.max(20, vStep - 6) / 2 + 4.5}" text-anchor="middle" font-size="12" font-weight="600" fill="${filled ? '#2c623d' : 'var(--sub)'}">${filled ? `槽 ${j + 1} (已坐)` : `槽 ${j + 1} (空)`}</text>`;
    }
    // 连线
    for (let i = 0; i < Math.min(e, v); i++) {
      const y1 = 70 + i * eStep + Math.max(20, eStep - 6) / 2;
      const y2 = 70 + i * vStep + Math.max(20, vStep - 6) / 2;
      svg += `<line x1="150" y1="${y1.toFixed(1)}" x2="389" y2="${y2.toFixed(1)}" stroke="#3d7a4f" stroke-width="1.8" opacity="0.72"/>`;
    }
    if (e > v) {
      for (let i = v; i < e; i++) {
        const y1 = 70 + i * eStep + Math.max(20, eStep - 6) / 2;
        svg += `<line x1="150" y1="${y1.toFixed(1)}" x2="232" y2="${y1.toFixed(1)}" stroke="var(--copper)" stroke-width="2.4" stroke-dasharray="5 4"/>`;
        svg += `<text x="242" y="${(y1 + 4.5).toFixed(1)}" font-size="12.5" font-weight="700" fill="var(--copper)">✗ 无槽可坐!</text>`;
      }
    }

    $('#storyEyebrow').textContent = '10 秒鸽巢证明：双环分量必有 e ≥ v+1，任何哈希重排策略都救不了，只能换哈希函数 Rehash';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg viewBox="0 0 540 282" role="img" aria-label="鸽巢原理配对证明">${svg}</svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ②：鸽巢原理看穿双环必死循环</h2>` +
      `<p class="promptText">每个键只能坐它的两个端点槽之一。若一个连通分量有 <b>v</b> 个槽，至多只能安放 <b>v</b> 个键。</p>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s14AddE">+1 键（边 e）</button>` +
      `<button class="sketchBtn" id="s14AddV">+1 槽（点 v）</button>` +
      `</div>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-p14="4" aria-pressed="${e === 4 && v === 5}">树 (4≤5)</button>` +
      `<button class="pillBtn" data-p14="5" aria-pressed="${e === 5 && v === 5}">单环 (5=5)</button>` +
      `<button class="pillBtn isOrange" data-p14="6" aria-pressed="${e === 6 && v === 5}">双环 (6&gt;5)</button>` +
      `</div>` +
      `<div class="invStrip"><span>v = <b>${v}</b></span><span>e = <b class="${isOk ? 'ok' : 'bad'}">${e}</b></span><span>结论：<b class="${isOk ? 'ok' : 'bad'}">${kind}</b></span></div>` +
      `<div class="formulaReveal ${isOk ? 'isOk' : ''}">${
        isOk
          ? `<strong>满足 e ≤ v（有解）</strong>：${v} 个槽足够容纳 ${e} 个键${e < v ? `，还富裕 ${v - e} 个空槽` : '，恰好一一配满'}。`
          : `<strong>违反 e ≤ v（绝无解）！</strong>一旦长出第二条闭合环必有 <b>e ≥ v+1</b>，多出的 <b>${e - v}</b> 个键无槽可坐 → 死循环，必须 Rehash！`
      }</div></div></div>`;

    $('#s14AddE').onclick = () => { if (state.s14E < 9) { state.s14E++; renderS14(); } };
    $('#s14AddV').onclick = () => { if (state.s14V < 9) { state.s14V++; renderS14(); } };
    mount.querySelectorAll('[data-p14]').forEach(b => {
      b.onclick = () => { state.s14V = 5; state.s14E = Number(b.dataset.p14); renderS14(); };
    });
  }

  /* ========================================================================
     四、三模式自由沙盒与 5 项结构审计
     ======================================================================== */
  function syncSandboxControls() {
    document.querySelectorAll('[data-sbmode]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.sbmode === state.sbMode));
    });
    const probeWrap = $('#sbProbeWrap'), delWrap = $('#sbDelModeWrap'), sizeSel = $('#sbSize'), maintBtn = $('#sbMaint');
    probeWrap.hidden = state.sbMode !== 'open';
    delWrap.hidden = state.sbMode !== 'open';
    maintBtn.hidden = state.sbMode === 'chain';

    if (state.sbMode === 'chain') {
      sizeSel.innerHTML = [7, 11, 13].map(v => `<option value="${v}" ${state.sbChain.m === v ? 'selected' : ''}>m = ${v} 桶</option>`).join('');
    } else if (state.sbMode === 'open') {
      $('#sbProbe').value = state.sbOpen.probeType;
      $('#sbDelMode').value = state.sbOpen.brokenDelete ? 'broken' : 'tomb';
      sizeSel.innerHTML = [8, 11, 16].map(v => `<option value="${v}" ${state.sbOpen.m === v ? 'selected' : ''}>m = ${v} 槽</option>`).join('');
      maintBtn.textContent = '压缩墓碑重建';
    } else {
      sizeSel.innerHTML = [5, 6, 8, 10].map(v => `<option value="${v}" ${state.sbCuckoo.mt === v ? 'selected' : ''}>2×${v} 槽 (m=${v * 2})</option>`).join('');
      maintBtn.textContent = '手动 Rehash';
    }
  }

  function setSbMsg(msg, isErr = false) {
    state.sbMsg = msg; state.sbErr = isErr;
    const el = $('#sbMsg'); el.textContent = msg; el.classList.toggle('err', isErr);
  }

  function renderSandbox() {
    syncSandboxControls();
    setSbMsg(state.sbMsg, state.sbErr);
    const wrap = $('#sbVisualWrap'), book = $('#auditBook');

    if (state.sbMode === 'chain') {
      const tbl = state.sbChain, st = tbl.stats(), hi = state.sbHi || {};
      const vis = new Set(hi.visited || []);
      wrap.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><div class="chainList" id="sbChainBox"></div></div>` +
        `<div class="leanCopy">` +
        `<div class="invStrip" style="border-top:0;"><span>m = <b>${tbl.m}</b></span><span>n = <b>${tbl.n}</b></span><span>α = <b>${st.alpha.toFixed(2)}</b></span><span>最长链 = <b>${st.maxLen}</b></span></div>` +
        `<div class="formulaReveal isOk">拉链法 h(k) = k mod ${tbl.m}；期望失败链长 1+α = <strong>${st.theoryFail.toFixed(2)}</strong>，实测成功均比 <strong>${st.n ? st.empSucc.toFixed(2) : '—'}</strong>。</div>` +
        `</div></div>`;
      $('#sbChainBox').innerHTML = tbl.buckets.map((list, b) => {
        const bHot = hi.bucket === b;
        const nodes = list.length ? list.map((k, idx) =>
          (idx > 0 ? '<span class="chainArrow">→</span>' : '') +
          `<button class="chainNode ${bHot && hi.key === k ? 'isFocus' : bHot && vis.has(k) ? 'isVisited' : ''}" data-sbk="${k}">${k}</button>`
        ).join('') : '<span class="chainNil">NIL</span>';
        return `<div class="chainRow"><span class="chainBucket ${bHot ? 'isFocus' : ''}">E[${b}]</span><span class="chainArrow">→</span><div class="chainNodes">${nodes}</div></div>`;
      }).join('');
      wrap.querySelectorAll('[data-sbk]').forEach(btn => { btn.onclick = () => { $('#sbKey').value = btn.dataset.sbk; }; });
      renderAudit(book, tbl.audit());
      return;
    }

    if (state.sbMode === 'open') {
      const tbl = state.sbOpen, hi = state.sbHi || {}, path = hi.path || [];
      const probeSet = new Set(path.map(p => p.idx)), focusIdx = hi.focusIdx ?? -1;
      wrap.innerHTML =
        `<div class="leanViz">` +
        `<div id="sbOpenSlots" class="slotWrap"></div>` +
        `<div class="probeTrail" id="sbOpenTrail"></div>` +
        `<div class="invStrip" style="margin-top:8px;">` +
        `<span>模式：<b>${tbl.probeType}</b></span><span>有效 α = <b>${(tbl.n / tbl.m).toFixed(2)}</b></span>` +
        `<span>有效/墓碑/空：<b>${tbl.n} / ${tbl.deletedCount} / ${tbl.emptyCount()}</b></span>` +
        `<span>删除策略：<b class="${tbl.brokenDelete ? 'bad' : 'ok'}">${tbl.brokenDelete ? '直接清空(反例!)' : '标 DELETED 墓碑'}</b></span>` +
        `</div></div>`;
      renderSlots($('#sbOpenSlots'), tbl.slots.map((s, idx) => ({
        idx, state: toSlotState(s.state), val: s.key,
        tag: s.state === 'OCCUPIED' ? `h=${mod(s.key, tbl.m)}` : s.state === 'DELETED' ? 'DELETED' : 'EMPTY',
        focus: idx === focusIdx, probe: probeSet.has(idx) && idx !== focusIdx
      })), { onSlotClick: i => { if (tbl.slots[i].state === 'OCCUPIED') $('#sbKey').value = String(tbl.slots[i].key); } });
      $('#sbOpenTrail').innerHTML = path.length
        ? '<span>探测路径：</span>' + path.map((p, i) =>
            (i ? '<span>→</span>' : '') +
            `<span class="probeChip ${p.idx === focusIdx ? 'isHit' : p.state === 'DELETED' ? 'isTomb' : ''}">[${p.idx}]:${p.state === 'EMPTY' ? 'EMPTY' : p.state === 'DELETED' ? 'DEL' : p.key}</span>`
          ).join('') : '';
      renderAudit(book, tbl.audit());
      return;
    }

    // 布谷鸟沙盒（双表 + 同步二分图联动）
    const tbl = state.sbCuckoo, hi = state.sbHi || {}, alpha = tbl.n / (2 * tbl.mt);
    wrap.innerHTML =
      `<div class="dualCanvas">` +
      `<div class="leanViz">` +
      `<div class="slotRowLabel"><b>T₁[0..${tbl.mt - 1}]（seed=${tbl.seed}）</b><span>α = ${alpha.toFixed(3)} / Rehash ${tbl.rehashCount}</span></div><div id="sbCkT1" class="slotWrap"></div>` +
      `<div class="slotRowLabel"><b>T₂[0..${tbl.mt - 1}]</b><span>点任意占槽键与右图联动高亮</span></div><div id="sbCkT2" class="slotWrap"></div>` +
      `<div class="probeTrail">${(hi.trace || []).slice(-6).map((x, i, a) => (i ? '<span>→</span>' : '') + `<span class="probeChip ${i === a.length - 1 ? 'isHit' : ''}">${escapeHtml(x)}</span>`).join('')}</div>` +
      `</div>` +
      `<div class="leanViz"><div class="paneCap">同步布谷鸟图（边 = 键，圆点 = 当前占槽端）</div><svg id="sbCkSvg" viewBox="0 0 460 298" role="img" aria-label="布谷鸟沙盒二分图"></svg></div>` +
      `</div>`;
    const hl = new Set(hi.hotL || []), hr = new Set(hi.hotR || []);
    const focusKey = k => {
      const f = tbl.find(k);
      $('#sbKey').value = String(k);
      state.sbHi = { hotKeys: [k], hotL: [f.i1], hotR: [f.i2], trace: [`选中 ${k}: L${f.i1}—R${f.i2} 在 T${f.table === 1 ? '₁' : '₂'}`] };
      renderSandbox();
    };
    renderSlots($('#sbCkT1'), tbl.T1.map((k, idx) => ({ idx: `L${idx}`, state: k === null ? 'EMPTY' : 'OCCUPIED', val: k, tag: k !== null ? `R${tbl.h2(k)}` : '', focus: hl.has(idx) })), { onSlotClick: i => { if (tbl.T1[i] !== null) focusKey(tbl.T1[i]); } });
    renderSlots($('#sbCkT2'), tbl.T2.map((k, idx) => ({ idx: `R${idx}`, state: k === null ? 'EMPTY' : 'OCCUPIED', val: k, tag: k !== null ? `L${tbl.h1(k)}` : '', focus: hr.has(idx) })), { onSlotClick: i => { if (tbl.T2[i] !== null) focusKey(tbl.T2[i]); } });
    renderCuckooGraphSvg($('#sbCkSvg'), tbl.mt, tbl.edges(), { hotKeys: hi.hotKeys || [], hotL: hi.hotL || [], hotR: hi.hotR || [], onEdgeClick: focusKey });
    renderAudit(book, tbl.audit());
  }

  /* 绑定沙盒事件 */
  document.querySelectorAll('[data-sbmode]').forEach(b => {
    b.onclick = () => {
      state.sbMode = b.dataset.sbmode; state.sbHi = null;
      state.sbMsg = `已切换至「${b.textContent}」。`; state.sbErr = false;
      renderSandbox();
    };
  });
  $('#sbProbe').onchange = e => {
    const keys = state.sbOpen.allKeys();
    const broken = state.sbOpen.brokenDelete;
    state.sbOpen = new OpenAddressTable(state.sbOpen.m, e.target.value, { hashFn: (k, m) => mod(k, m), brokenDelete: broken, reserveEmpty: true });
    keys.forEach(k => state.sbOpen.insert(k));
    state.sbHi = null; setSbMsg(`已切换探测方式为 ${e.target.value}，重插 ${keys.length} 键。`); renderSandbox();
  };
  $('#sbDelMode').onchange = e => {
    state.sbOpen.brokenDelete = e.target.value === 'broken';
    setSbMsg(state.sbOpen.brokenDelete ? '已切至反例：删除直接置 EMPTY（可复现断链审计失败！）' : '已切回正解：删除标 DELETED 墓碑。', state.sbOpen.brokenDelete);
    renderSandbox();
  };
  $('#sbSize').onchange = e => {
    const v = Number(e.target.value); state.sbHi = null;
    if (state.sbMode === 'chain') {
      const ks = state.sbChain.allKeys();
      state.sbChain = new ChainingTable(v, 'div'); ks.forEach(k => state.sbChain.insert(k));
      setSbMsg(`拉链法表长改为 m=${v}，已迁移 ${ks.length} 键。`);
    } else if (state.sbMode === 'open') {
      const ks = state.sbOpen.allKeys();
      state.sbOpen = new OpenAddressTable(v, state.sbOpen.probeType, { hashFn: (k, m) => mod(k, m), brokenDelete: state.sbOpen.brokenDelete, reserveEmpty: true });
      let ok = 0; ks.forEach(k => { if (state.sbOpen.insert(k).status === 'OK') ok++; });
      setSbMsg(`开放寻址表长改为 m=${v}，迁入 ${ok} 键。`);
    } else {
      const ks = state.sbCuckoo.allKeys();
      state.sbCuckoo = new CuckooTable(v, { seed: 1 }); ks.forEach(k => state.sbCuckoo.insert(k));
      setSbMsg(`布谷鸟双表改为各 ${v} 槽（总 m=${v * 2}），迁移 ${ks.length} 键。`);
    }
    renderSandbox();
  };
  $('#sbIns').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return setSbMsg(p.err, true);
    const k = p.val;
    if (state.sbMode === 'chain') {
      const r = state.sbChain.insert(k);
      state.sbHi = { bucket: r.bucket, key: k };
      setSbMsg(r.status === 'EXISTS' ? `${k} 已存在。` : `已头插 ${k} 到桶 E[${r.bucket}]。`, r.status !== 'OK');
    } else if (state.sbMode === 'open') {
      const r = state.sbOpen.insert(k);
      state.sbHi = { path: r.path, focusIdx: r.idx };
      setSbMsg(r.status === 'OK' ? `插入 ${k} 至槽 [${r.idx}]（探测 ${r.probes} 步${r.reusedDeleted ? '，复用 DELETED 墓碑' : ''}）。` : r.status === 'EXISTS' ? `${k} 已存在。` : r.status === 'FULL' ? '哈希表已满，无法继续插入，请删除或扩表。' : '触及 EMPTY 哨兵上限，请压缩墓碑或扩表。', r.status !== 'OK');
    } else {
      const r = state.sbCuckoo.insert(k), f = state.sbCuckoo.find(k);
      const tr = (r.trace || []).map(x => x.action === 'place' ? `${x.key}→T${x.table === 1 ? '₁' : '₂'}[${x.idx}]` : x.action === 'kick' ? `${x.placed}踢${x.evicted}` : `${x.key}落空`);
      if (r.rehashed) tr.push(`Rehash(seed=${r.newSeed})`);
      state.sbHi = { hotKeys: [k], hotL: [f.i1], hotR: [f.i2], trace: tr };
      setSbMsg(r.status === 'EXISTS' ? `${k} 已存在。` : r.rehashed ? `插入 ${k} 触发判环，已自动 Rehash(seed=${r.newSeed}${r.resized ? `,扩容至2×${r.newMt}` : ''})！` : `插入 ${k} 成功（踢出 ${r.kicks} 次）。`, r.status === 'EXISTS' || r.status === 'FAIL');
    }
    $('#sbKey').value = String((k + 13) % 97 + 1);
    renderSandbox();
  };
  $('#sbFind').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return setSbMsg(p.err, true);
    const k = p.val;
    if (state.sbMode === 'chain') {
      const r = state.sbChain.find(k);
      state.sbHi = { bucket: r.bucket, key: r.found ? k : -1, visited: r.visited };
      setSbMsg(r.found ? `桶 E[${r.bucket}] 命中 ${k}（比较 ${r.comparisons} 次）。` : `桶 E[${r.bucket}] 未找到 ${k}。`, !r.found);
    } else if (state.sbMode === 'open') {
      const r = state.sbOpen.find(k);
      const stopIdx = r.found ? r.idx : (r.path.length ? r.path[r.path.length - 1].idx : -1);
      state.sbHi = { path: r.path, focusIdx: stopIdx };
      setSbMsg(r.found ? `经 ${r.probes} 步命中 ${k} 于槽 [${r.idx}]。` : `经 ${r.probes} 步遇 EMPTY 未找到 ${k}（可看审计检查是否被误删断链！）。`, !r.found);
    } else {
      const r = state.sbCuckoo.find(k);
      state.sbHi = { hotKeys: r.found ? [k] : [], hotL: [r.i1], hotR: [r.i2], trace: [`查 T₁[${r.i1}]`, `查 T₂[${r.i2}]`] };
      setSbMsg(r.found ? `命中 T${r.table === 1 ? '₁' : '₂'}[${r.idx}]（最坏 2 槽检查）。` : `检查 T₁[${r.i1}] 与 T₂[${r.i2}] 均无 ${k}。`, !r.found);
    }
    renderSandbox();
  };
  $('#sbDel').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return setSbMsg(p.err, true);
    const k = p.val;
    if (state.sbMode === 'chain') {
      const r = state.sbChain.delete(k); state.sbHi = { bucket: r.bucket, key: -1 };
      setSbMsg(r.status === 'OK' ? `已摘除 ${k}。` : `未找到 ${k}。`, r.status !== 'OK');
    } else if (state.sbMode === 'open') {
      const r = state.sbOpen.delete(k); state.sbHi = { path: r.path, focusIdx: r.idx };
      setSbMsg(r.status === 'OK' ? `已将槽 [${r.idx}] 标为 DELETED 墓碑。` : r.status === 'OK_BROKEN' ? `反例：已将槽 [${r.idx}] 直接置 EMPTY，请看审计结果！` : `未找到 ${k}。`, r.status !== 'OK');
    } else {
      const r = state.sbCuckoo.delete(k); state.sbHi = { hotKeys: [], hotL: [r.i1], hotR: [r.i2], trace: [r.status === 'OK' ? `清空 T${r.table === 1 ? '₁' : '₂'}[${r.idx}]` : '无此键'] };
      setSbMsg(r.status === 'OK' ? `直接清空 T${r.table === 1 ? '₁' : '₂'}[${r.idx}]，无需墓碑！` : `未找到 ${k}。`, r.status !== 'OK');
    }
    renderSandbox();
  };
  $('#sbRand').onclick = () => {
    let added = 0, rehashes = 0;
    for (let t = 0; t < 5; t++) {
      const k = 10 + Math.floor(Math.random() * 190);
      if (state.sbMode === 'chain') { if (state.sbChain.insert(k).status === 'OK') added++; }
      else if (state.sbMode === 'open') { const r = state.sbOpen.insert(k); if (r.status === 'OK') added++; else if (r.status === 'NEED_REHASH' || r.status === 'FULL') break; }
      else { const prev = state.sbCuckoo.rehashCount; if (state.sbCuckoo.insert(k).status === 'OK') added++; rehashes += state.sbCuckoo.rehashCount - prev; }
    }
    state.sbHi = null;
    setSbMsg(state.sbMode === 'cuckoo' ? `随机填充 ${added} 键，触发 ${rehashes} 次自动 Rehash。` : `随机填充 ${added} 键。`);
    renderSandbox();
  };
  $('#sbMaint').onclick = () => {
    state.sbHi = null;
    if (state.sbMode === 'open') {
      const del = state.sbOpen.deletedCount, cnt = state.sbOpen.compact(state.sbOpen.m);
      setSbMsg(`压缩重建完成：清除 ${del} 个墓碑，重排 ${cnt} 键。`);
    } else if (state.sbMode === 'cuckoo') {
      const ks = state.sbCuckoo.allKeys();
      const fresh = new CuckooTable(state.sbCuckoo.mt, { seed: state.sbCuckoo.seed + 1 });
      fresh.rehashCount = state.sbCuckoo.rehashCount + 1; fresh.resizeCount = state.sbCuckoo.resizeCount;
      ks.forEach(k => fresh.insert(k)); state.sbCuckoo = fresh;
      setSbMsg(`手动 Rehash 完成，新种子 seed=${fresh.seed}。`);
    }
    renderSandbox();
  };
  $('#sbClear').onclick = () => {
    state.sbHi = null;
    if (state.sbMode === 'chain') state.sbChain = new ChainingTable(state.sbChain.m, 'div');
    else if (state.sbMode === 'open') state.sbOpen = new OpenAddressTable(state.sbOpen.m, state.sbOpen.probeType, { hashFn: (k, m) => mod(k, m), brokenDelete: state.sbOpen.brokenDelete, reserveEmpty: true });
    else state.sbCuckoo = new CuckooTable(state.sbCuckoo.mt, { seed: 1 });
    setSbMsg('已清空。'); renderSandbox();
  };

  /* 章节壳挂载 */
  function setMode(m) {
    clearAllTimers();
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') { mount.innerHTML = ''; renderScreen(); }
    else { renderSandbox(); shell.updateProgress('sandbox', state.screen); }
  }

  const shell = global.SiteShell.mountChapter({
    id: '07', shortTitle: 'Hash 与布谷鸟', screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => { state.screen = Math.max(0, Math.min(SCREENS.length - 1, i)); setMode('story'); },
    onRestart: () => {
      clearAllTimers();
      state.screen = 0; state.s1Step = 0; state.s1BpM = 23; state.s1BpN = 6;
      state.s2Count = 8; state.s2PickKey = 8; state.s3Probe = 'linear'; state.s3Count = 6;
      state.s4Step = 0; state.s4Reused34 = false; state.s5Mul = 5; state.s6Action = 'find28';
      state.s7Step = 0; state.s8SelKey = 11; loadS9('tree');
      state.s10Filter = 'all'; state.s10Pick = 0; state.s11Alpha = 0.70; state.s11ShowEmp = true;
      state.s12M = 512; state.s12Seed = 202607; state.s12Cache = null;
      state.s13Step = 0; state.s13Alpha = 0.35; state.s14V = 5; state.s14E = 5;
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
