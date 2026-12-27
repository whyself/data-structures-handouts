/* ==========================================================================
   第 04 讲：红黑树（18 屏慢动作精讲 + 10,000 步红黑 vs AVL 实测 + 三屏证明）
   完全对齐《剪一刀 · 斐波那契堆》深度与节奏：
     一、为什么要红黑树（屏 1–4）：AVL 删连转痛点 → 4 阶 B 树内存痛点 → 原位平滑编码变形 → 性质由来
     二、插入全慢动作（屏 5–9）：踩坑染黑 → 叔红 colorFlip+黑高账 → LL 单旋 T1..T4 守恒 → LR 双旋分步拉直 → 课件 70→85→90 实战
     三、删除全慢动作（屏 10–14）：双孩子转叶与免修情形 → 借键 Case3/Case1 分步算账 → 合并 Case2/Case5 → 红兄 Case4 两阶段 → 自顶向下无回溯
     四、实测与视觉证明（屏 15–18）：10→10000 步红黑 vs AVL 旋转/树高实测 → 抽红点证高度界 → 分流图证 O(1) 旋转 → O(n) 建树收口
   ========================================================================== */
(function () {
  'use strict';

  const { BinaryTreeCanvas, drawBTree, ZoomChart, renderAudit } = window.InkKit;
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    // 一、为什么要红黑树（1–4）
    { stage: '一、为什么要红黑树', title: '痛点 ①：AVL 删除为何连转一路' },
    { stage: '一、为什么要红黑树', title: '痛点 ②：4 阶 B 树为何难进内存' },
    { stage: '一、为什么要红黑树', title: '破局：用 1 bit 红黑编码 4 阶 B 树' },
    { stage: '一、为什么要红黑树', title: '五条性质不是背的：点结点查黑高' },
    // 二、插入详细慢动作（5–9）
    { stage: '二、插入慢动作拆解', title: '踩坑：新结点染黑会炸掉黑高' },
    { stage: '二、插入慢动作拆解', title: '情况 A（叔红）：colorFlip 与黑高账' },
    { stage: '二、插入慢动作拆解', title: '情况 B1（叔黑 LL）：单旋交接 T₃' },
    { stage: '二、插入慢动作拆解', title: '情况 B2（叔黑 LR）：先拉直再右旋' },
    { stage: '二、插入慢动作拆解', title: '完整演练：70 → 85 → 90 连环触发' },
    // 三、删除详细慢动作（10–14）
    { stage: '三、删除慢动作拆解', title: '删除前半段：转叶底与两种免修' },
    { stage: '三、删除慢动作拆解', title: '补缺 ①：向富裕兄弟借键（Case 3 / 1）' },
    { stage: '三、删除慢动作拆解', title: '补缺 ②：借不到只能合并（Case 2 / 5）' },
    { stage: '三、删除慢动作拆解', title: '补缺 ③：兄弟是红先换编码（Case 4）' },
    { stage: '三、删除慢动作拆解', title: '进阶：下降路上预拆预合（无回溯）' },
    // 四、实测与视觉证明（15–18）
    { stage: '四、实测与视觉证明', title: '1 万次实测：红黑树 vs AVL 旋转数' },
    { stage: '四、实测与视觉证明', title: '证明 ①：抽红点证 h ≤ 2 log₂(n+1)' },
    { stage: '四、实测与视觉证明', title: '证明 ②：分流图证插 ≤ 2 旋、删 ≤ 3 旋' },
    { stage: '四、实测与视觉证明', title: '证明 ③：有序 O(n) 零修复建树 → 沙盒' }
  ];

  /* ========================================================================
     一、真实红黑树 + 真实 AVL 树双引擎（用于屏 15 真实 10,000 步同序列对拍与沙盒）
     ======================================================================== */
  let nextUid = 1;
  function mkNode(key, rbColor = 'R', left = null, right = null, id = null, sub = '') {
    return { id: id || nextUid++, key, rbColor, left, right, sub };
  }
  function cloneTree(nd) {
    if (!nd) return null;
    return { id: nd.id, key: nd.key, rbColor: nd.rbColor, sub: nd.sub || '', left: cloneTree(nd.left), right: cloneTree(nd.right) };
  }
  function isRed(nd) { return !!(nd && nd.rbColor === 'R'); }
  function isBlack(nd) { return !nd || nd.rbColor === 'B'; }
  function rotL(x) { const y = x.right; x.right = y.left; y.left = x; return y; }
  function rotR(x) { const y = x.left; x.left = y.right; y.right = x; return y; }
  function flipColors(x) {
    x.rbColor = isRed(x) ? 'B' : 'R';
    if (x.left) x.left.rbColor = isRed(x.left) ? 'B' : 'R';
    if (x.right) x.right.rbColor = isRed(x.right) ? 'B' : 'R';
  }

  function rbInsertStd(root, key) {
    if (!Number.isFinite(key)) return { root, changed: false, rots: 0 };
    let inserted = false, rots = 0;
    function ins(h) {
      if (!h) { inserted = true; return mkNode(key, 'R'); }
      if (key < h.key) h.left = ins(h.left);
      else if (key > h.key) h.right = ins(h.right);
      else return h;
      if (isBlack(h)) {
        if (isRed(h.left) && (isRed(h.left.left) || isRed(h.left.right))) {
          if (isRed(h.right)) flipColors(h);
          else {
            if (isRed(h.left.right)) { h.left = rotL(h.left); rots++; }
            h = rotR(h); rots++; h.rbColor = 'B'; h.right.rbColor = 'R';
          }
        } else if (isRed(h.right) && (isRed(h.right.left) || isRed(h.right.right))) {
          if (isRed(h.left)) flipColors(h);
          else {
            if (isRed(h.right.left)) { h.right = rotR(h.right); rots++; }
            h = rotL(h); rots++; h.rbColor = 'B'; h.left.rbColor = 'R';
          }
        }
      }
      return h;
    }
    const res = ins(root);
    if (res) res.rbColor = 'B';
    return { root: res, changed: inserted, rots };
  }

  function rbDeleteStd(root, key) {
    if (!Number.isFinite(key)) return { root, changed: false, rots: 0 };
    let deleted = false, rots = 0;
    function fixLeftShort(p) {
      const s = p.right;
      if (isRed(s)) {
        const nr = rotL(p); rots++; nr.rbColor = 'B'; p.rbColor = 'R';
        const sub = fixLeftShort(p); nr.left = sub.node;
        return { node: nr, shorter: sub.shorter };
      }
      if (!s) return { node: p, shorter: true };
      const l = s.left, r = s.right;
      if (isBlack(l) && isBlack(r)) {
        s.rbColor = 'R';
        if (isRed(p)) { p.rbColor = 'B'; return { node: p, shorter: false }; }
        return { node: p, shorter: true };
      }
      const pCol = p.rbColor;
      if (isRed(r)) {
        const nr = rotL(p); rots++; nr.rbColor = pCol; p.rbColor = 'B'; nr.right.rbColor = 'B';
        return { node: nr, shorter: false };
      }
      p.right = rotR(s); rots++;
      const nr = rotL(p); rots++; nr.rbColor = pCol; p.rbColor = 'B'; nr.right.rbColor = 'B';
      return { node: nr, shorter: false };
    }
    function fixRightShort(p) {
      const s = p.left;
      if (isRed(s)) {
        const nr = rotR(p); rots++; nr.rbColor = 'B'; p.rbColor = 'R';
        const sub = fixRightShort(p); nr.right = sub.node;
        return { node: nr, shorter: sub.shorter };
      }
      if (!s) return { node: p, shorter: true };
      const l = s.left, r = s.right;
      if (isBlack(l) && isBlack(r)) {
        s.rbColor = 'R';
        if (isRed(p)) { p.rbColor = 'B'; return { node: p, shorter: false }; }
        return { node: p, shorter: true };
      }
      const pCol = p.rbColor;
      if (isRed(l)) {
        const nr = rotR(p); rots++; nr.rbColor = pCol; p.rbColor = 'B'; nr.left.rbColor = 'B';
        return { node: nr, shorter: false };
      }
      p.left = rotL(s); rots++;
      const nr = rotR(p); rots++; nr.rbColor = pCol; p.rbColor = 'B'; nr.left.rbColor = 'B';
      return { node: nr, shorter: false };
    }
    function del(h, target) {
      if (!h) return { node: null, shorter: false };
      if (target < h.key) {
        const sub = del(h.left, target); h.left = sub.node;
        return sub.shorter ? fixLeftShort(h) : { node: h, shorter: false };
      }
      if (target > h.key) {
        const sub = del(h.right, target); h.right = sub.node;
        return sub.shorter ? fixRightShort(h) : { node: h, shorter: false };
      }
      deleted = true;
      if (h.left && h.right) {
        let succ = h.right;
        while (succ.left) succ = succ.left;
        h.key = succ.key;
        const sub = del(h.right, succ.key); h.right = sub.node;
        return sub.shorter ? fixRightShort(h) : { node: h, shorter: false };
      }
      const child = h.left || h.right;
      if (isRed(h)) return { node: child, shorter: false };
      if (isRed(child)) { child.rbColor = 'B'; return { node: child, shorter: false }; }
      return { node: child, shorter: true };
    }
    const res = del(root, key);
    if (res.node) res.node.rbColor = 'B';
    return { root: res.node, changed: deleted, rots };
  }

  function rbInsertTD(root, key) {
    if (!Number.isFinite(key)) return { root, changed: false };
    if (!root) return { root: mkNode(key, 'B'), changed: true };
    const head = mkNode(-Infinity, 'B', null, root);
    let gg = null, g = head, p = head, cur = root, changed = false;
    function fixAfterRed(x) {
      if (!isRed(p)) return;
      const gIsR = gg && gg.right === g;
      let sub;
      if (g.left === p) { if (p.right === x) g.left = rotL(p); sub = rotR(g); }
      else { if (p.left === x) g.right = rotR(p); sub = rotL(g); }
      sub.rbColor = 'B';
      if (sub.left) sub.left.rbColor = 'R';
      if (sub.right) sub.right.rbColor = 'R';
      if (gg) { if (gIsR) gg.right = sub; else gg.left = sub; }
      g = sub;
    }
    while (true) {
      if (isBlack(cur) && isRed(cur.left) && isRed(cur.right)) { flipColors(cur); fixAfterRed(cur); }
      if (key === cur.key) break;
      gg = g; g = p; p = cur;
      const goL = key < cur.key;
      const nxt = goL ? cur.left : cur.right;
      if (!nxt) {
        const nd = mkNode(key, 'R');
        if (goL) cur.left = nd; else cur.right = nd;
        changed = true; fixAfterRed(nd); break;
      }
      cur = nxt;
    }
    const res = head.right; res.rbColor = 'B';
    return { root: res, changed };
  }

  // 轻量真实 AVL 引擎（专用于屏 15 同序列真实旋转次数与树高对比）
  function avlH(nd) { return nd ? nd.h : 0; }
  function avlUpd(nd) { nd.h = 1 + Math.max(avlH(nd.left), avlH(nd.right)); return nd; }
  function avlRotL(x) { const y = x.right; x.right = y.left; y.left = avlUpd(x); return avlUpd(y); }
  function avlRotR(x) { const y = x.left; x.left = y.right; y.right = avlUpd(x); return avlUpd(y); }
  function avlBal(nd, counter) {
    avlUpd(nd);
    const bf = avlH(nd.right) - avlH(nd.left);
    if (bf > 1) {
      if (avlH(nd.right.right) < avlH(nd.right.left)) { nd.right = avlRotR(nd.right); counter.rots++; }
      counter.rots++; return avlRotL(nd);
    }
    if (bf < -1) {
      if (avlH(nd.left.left) < avlH(nd.left.right)) { nd.left = avlRotL(nd.left); counter.rots++; }
      counter.rots++; return avlRotR(nd);
    }
    return nd;
  }
  function avlInsert(root, key) {
    const counter = { rots: 0 };
    function rec(nd) {
      if (!nd) return { key, h: 1, left: null, right: null };
      if (key < nd.key) nd.left = rec(nd.left);
      else if (key > nd.key) nd.right = rec(nd.right);
      else return nd;
      return avlBal(nd, counter);
    }
    return { root: rec(root), rots: counter.rots };
  }
  function avlDelete(root, key) {
    const counter = { rots: 0 };
    function rec(nd, k) {
      if (!nd) return null;
      if (k < nd.key) nd.left = rec(nd.left, k);
      else if (k > nd.key) nd.right = rec(nd.right, k);
      else {
        if (!nd.left || !nd.right) return nd.left || nd.right;
        let s = nd.right; while (s.left) s = s.left;
        nd.key = s.key; nd.right = rec(nd.right, s.key);
      }
      return avlBal(nd, counter);
    }
    return { root: rec(root, key), rots: counter.rots };
  }

  // 确定性 10,000 步红黑 vs AVL 同序列实测（惰性缓存）
  let benchCache = null;
  function getBenchData() {
    if (benchCache) return benchCache;
    let seed = 20261227;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let rb = null, avl = null;
    const present = [];
    let rbRotSum = 0, avlRotSum = 0, rbInsRotMax = 0, avlInsRotMax = 0, rbDelRotMax = 0, avlDelRotMax = 0;
    const milestones = [10, 100, 1000, 10000];
    const rows = [];
    const points = []; // 采样绘制折线

    for (let step = 1; step <= 10000; step++) {
      const doDel = present.length > 15 && rand() < 0.42;
      if (doDel) {
        const idx = Math.floor(rand() * present.length);
        const k = present[idx];
        present[idx] = present[present.length - 1];
        present.pop();
        const r1 = rbDeleteStd(rb, k); rb = r1.root; rbRotSum += r1.rots;
        if (r1.rots > rbDelRotMax) rbDelRotMax = r1.rots;
        const r2 = avlDelete(avl, k); avl = r2.root; avlRotSum += r2.rots;
        if (r2.rots > avlDelRotMax) avlDelRotMax = r2.rots;
      } else {
        let k = Math.floor(rand() * 200000);
        const r1 = rbInsertStd(rb, k);
        if (r1.changed) {
          rb = r1.root; rbRotSum += r1.rots; present.push(k);
          if (r1.rots > rbInsRotMax) rbInsRotMax = r1.rots;
          const r2 = avlInsert(avl, k); avl = r2.root; avlRotSum += r2.rots;
          if (r2.rots > avlInsRotMax) avlInsRotMax = r2.rots;
        }
      }
      const record = step <= 20 || (step <= 100 && step % 5 === 0) || (step <= 1000 && step % 25 === 0) || step % 200 === 0;
      if (record) {
        points.push({ x: step, avlRot: avlRotSum, rbRot: rbRotSum, n: present.length });
      }
      if (milestones.includes(step)) {
        const aud = auditRB(rb);
        rows.push({
          step, n: present.length,
          rbH: aud.maxH, avlH: avlH(avl),
          rbRots: rbRotSum, avlRots: avlRotSum,
          rbInsMax: rbInsRotMax, avlInsMax: avlInsRotMax,
          rbDelMax: rbDelRotMax, avlDelMax: avlDelRotMax
        });
      }
    }
    benchCache = { rows, points };
    return benchCache;
  }

  function buildBulkRB(sortedKeys) {
    const n = sortedKeys.length;
    if (!n) return null;
    const maxLevel = Math.floor(Math.log2(n + 1));
    function rec(lo, hi, depth) {
      if (lo > hi) return null;
      const mid = (lo + hi) >> 1;
      return mkNode(sortedKeys[mid], depth > maxLevel ? 'R' : 'B', rec(lo, mid - 1, depth + 1), rec(mid + 1, hi, depth + 1));
    }
    const r = rec(0, n - 1, 1);
    if (r) r.rbColor = 'B';
    return r;
  }

  function rbToB4(root) {
    if (!root) return null;
    function conv(b) {
      if (!b) return null;
      const keys = [], children = [];
      if (isRed(b.left)) {
        keys.push(b.left.key);
        if (b.left.left) children.push(conv(b.left.left));
        if (b.left.right) children.push(conv(b.left.right));
      } else if (b.left) children.push(conv(b.left));
      keys.push(b.key);
      if (isRed(b.right)) {
        keys.push(b.right.key);
        if (b.right.left) children.push(conv(b.right.left));
        if (b.right.right) children.push(conv(b.right.right));
      } else if (b.right) children.push(conv(b.right));
      return { id: b.id, keys, children };
    }
    return conv(root);
  }

  function auditRB(root) {
    const keys = [];
    let colorOk = true, noRedRed = true, bhOk = true, maxH = 0, count = 0;
    function walk(nd, depth) {
      if (!nd) return 1;
      count++; if (depth > maxH) maxH = depth;
      if (nd.rbColor !== 'R' && nd.rbColor !== 'B') colorOk = false;
      if (isRed(nd) && (isRed(nd.left) || isRed(nd.right))) noRedRed = false;
      const lh = walk(nd.left, depth + 1);
      keys.push(nd.key);
      const rh = walk(nd.right, depth + 1);
      if (lh !== rh) bhOk = false;
      return lh + (isBlack(nd) ? 1 : 0);
    }
    const totalBh = root ? walk(root, 1) - 1 : 0;
    let bstOk = true;
    for (let i = 1; i < keys.length; i++) if (keys[i] <= keys[i - 1]) bstOk = false;
    const rootBlack = !root || isBlack(root);
    const bound = count ? 2 * Math.log2(count + 1) : 0;
    return {
      count, maxH, bh: totalBh,
      checks: [
        { name: '1. BST 严格递增', ok: bstOk, detail: count ? `共 ${count} 个键，中序有序` : '空树' },
        { name: '2. 仅红黑两色', ok: colorOk, detail: '每个结点非红即黑' },
        { name: '3. 根结点为黑', ok: rootBlack, detail: root ? `根 ${root.key} 为${isBlack(root) ? '黑' : '红'}` : '空树合法' },
        { name: '4. 无红红相邻', ok: noRedRed, detail: noRedRed ? '所有红结点的孩子均为黑' : '发现连续红结点' },
        { name: '5. 黑高处处一致', ok: bhOk, detail: bhOk ? `全树统一黑高 bh = ${totalBh}` : '存在不同黑高路径' },
        { name: '6. 高度界 h ≤ 2log₂(n+1)', ok: maxH <= bound + 1e-9, detail: `当前 h = ${maxH} ≤ ${bound.toFixed(2)}` }
      ]
    };
  }

  function mkSpec(spec) {
    if (!spec) return null;
    return mkNode(spec[0], spec[1], mkSpec(spec[2]), mkSpec(spec[3]), spec[4], spec[5] || '');
  }

  function microDotsHtml(step, total) {
    let out = '<div class="microDots">';
    for (let i = 0; i < total; i++) {
      out += `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`;
    }
    out += `<span>步骤 ${step + 1} / ${total}</span></div>`;
    return out;
  }

  /* ========================================================================
     二、手绘通用结构动画器：带子树三角 T1..T4 一起丝滑飞移！（用于屏 6, 7, 8, 11, 12, 13）
     node: { id, label, col: 'B'|'R'|'T', x, y, note?, ring? }
     edge: [fromId, toId, style?: 'normal'|'hot'|'cut']
     ======================================================================== */
  function renderDiagramSvg(svgEl, frame) {
    if (!svgEl) return;
    if (svgEl._diagRaf) { cancelAnimationFrame(svgEl._diagRaf); svgEl._diagRaf = 0; }
    const byId = Object.fromEntries(frame.nodes.map(n => [n.id, n]));
    let edgeG = svgEl.querySelector('.dEdges');
    let nodeG = svgEl.querySelector('.dNodes');
    let noteG = svgEl.querySelector('.dNotes');
    if (!edgeG) {
      svgEl.innerHTML = '<g class="dEdges"></g><g class="dNodes"></g><g class="dNotes"></g>';
      edgeG = svgEl.querySelector('.dEdges');
      nodeG = svgEl.querySelector('.dNodes');
      noteG = svgEl.querySelector('.dNotes');
    }

    // 按稳定 data-did 复用节点，实现真正的 620ms 平滑飞移，并用 rAF 实时追踪连线端点绝不脱节！
    const liveIds = new Set(frame.nodes.map(n => String(n.id)));
    [...nodeG.querySelectorAll('.animNode')].forEach(g => {
      if (!liveIds.has(g.dataset.did)) g.remove();
    });

    const domMap = new Map();
    frame.nodes.forEach(n => {
      let g = nodeG.querySelector(`.animNode[data-did="${n.id}"]`);
      if (!g) {
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'animNode');
        g.dataset.did = String(n.id);
        g.style.transform = `translate(${n.x}px, ${n.y}px)`;
        nodeG.appendChild(g);
      }
      domMap.set(String(n.id), g);
      g.style.transform = `translate(${n.x}px, ${n.y}px)`;

      if (n.col === 'T') {
        const stroke = n.ring ? 'var(--orange)' : 'var(--ink)';
        const fill = n.ring ? 'rgba(217,119,87,0.16)' : '#f7f7f4';
        g.innerHTML =
          `<path d="M0 -18 L24 22 L-24 22 Z" fill="${fill}" stroke="${stroke}" stroke-width="${n.ring ? 2.6 : 2}"/>` +
          `<text x="0" y="13" text-anchor="middle" font-size="13.5" font-weight="700" fill="var(--ink)">${n.label}</text>` +
          (n.note ? `<text x="0" y="38" text-anchor="middle" font-size="11.5" font-weight="600" fill="${n.noteBad ? 'var(--copper)' : '#2c623d'}">${n.note}</text>` : '');
      } else {
        const isR = n.col === 'R';
        const isP = n.col === 'P';
        const fill = isR ? 'var(--orange)' : isP ? '#6d6d68' : 'var(--ink)';
        const stroke = isR ? 'var(--copper)' : 'var(--ink)';
        const ringSvg = n.ring
          ? `<circle cx="0" cy="0" r="28" fill="none" stroke="${n.ring === 'ok' ? '#3d7a4f' : 'var(--orange)'}" stroke-width="3" stroke-dasharray="6 4"/>`
          : '';
        let noteSvg = '';
        if (n.note) {
          const pos = n.notePos || 'top';
          const nx = pos === 'right' ? 30 : pos === 'left' ? -30 : (n.noteDx || 0);
          const ny = pos === 'bottom' ? 38 : (pos === 'left' || pos === 'right') ? 4 : (n.noteDy ?? -31);
          const anch = pos === 'right' ? 'start' : pos === 'left' ? 'end' : 'middle';
          noteSvg = `<text x="${nx}" y="${ny}" text-anchor="${anch}" font-size="12" font-weight="700" fill="${n.noteBad ? 'var(--copper)' : 'var(--ink)'}" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${n.note}</text>`;
        }
        g.innerHTML =
          ringSvg +
          `<circle cx="0" cy="0" r="22" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>` +
          `<text x="0" y="6" text-anchor="middle" font-size="15.5" font-weight="700" font-family="Arial,sans-serif" fill="#fff">${n.label}</text>` +
          noteSvg;
      }
    });

    edgeG.replaceChildren();
    const edgeObjs = [];
    (frame.edges || []).forEach(([u, v, st]) => {
      const a = byId[u], b = byId[v];
      if (!a || !b) return;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('stroke', st === 'hot' ? 'var(--orange)' : st === 'cut' ? 'var(--copper)' : 'var(--ink)');
      line.setAttribute('stroke-width', st === 'hot' ? '3.6' : '2.5');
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
      `<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor || 'middle'}" font-size="${l.size || 13.5}" font-weight="${l.bold ? 700 : 500}" fill="${l.color || 'var(--copper)'}">${l.text}</text>`
    ).join('');
  }

  /* ========================================================================
     三、专属静态/变形图：屏 2 内存槽位对比、屏 3 变形、屏 16 抽红点、屏 17 分流图
     ======================================================================== */
  function renderB4MemorySvg() {
    return (
      `<text x="280" y="22" text-anchor="middle" font-size="14" font-weight="600" fill="var(--sub)">内存里直接存 4 阶 B 树结点（每个必须预留 3 键 + 4 指针）</text>` +
      `<rect x="44" y="42" width="472" height="68" rx="6" fill="#fff" stroke="var(--ink)" stroke-width="2.4"/>` +
      `<rect x="58" y="54" width="68" height="44" rx="3" fill="rgba(217,119,87,0.16)" stroke="var(--orange)" stroke-width="2"/>` +
      `<text x="92" y="81" text-anchor="middle" font-size="16" font-weight="700">40</text>` +
      `<rect x="138" y="54" width="68" height="44" rx="3" fill="#f3f3f0" stroke="#bdbcb8" stroke-dasharray="4 3"/>` +
      `<text x="172" y="81" text-anchor="middle" font-size="13" fill="var(--sub)">空槽</text>` +
      `<rect x="218" y="54" width="68" height="44" rx="3" fill="#f3f3f0" stroke="#bdbcb8" stroke-dasharray="4 3"/>` +
      `<text x="252" y="81" text-anchor="middle" font-size="13" fill="var(--sub)">空槽</text>` +
      `<text x="398" y="72" text-anchor="middle" font-size="13" fill="var(--sub)">P0 · P1 · [空] · [空]</text>` +
      `<text x="398" y="94" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--copper)">1-Key 结点浪费 2/3 内存！</text>` +

      `<path d="M280 124 V162 M272 152 L280 164 L288 152" fill="none" stroke="var(--orange)" stroke-width="2.6"/>` +
      `<text x="294" y="148" font-size="12.8" font-weight="600" fill="var(--copper)">改用统一小结点（1键 + 2指针 + 1bit颜色）</text>` +

      // 三种等价编码
      `<g transform="translate(0 176)">` +
      `<rect x="22" y="4" width="152" height="104" rx="6" fill="#fff" stroke="var(--line)" stroke-width="1.6"/>` +
      `<text x="98" y="25" text-anchor="middle" font-size="13" fill="var(--sub)">1-Key 结点 [40]</text>` +
      `<circle cx="98" cy="68" r="20" fill="var(--ink)"/><text x="98" y="74" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">40</text>` +

      `<rect x="192" y="4" width="176" height="104" rx="6" fill="#fff" stroke="var(--line)" stroke-width="1.6"/>` +
      `<text x="280" y="25" text-anchor="middle" font-size="13" fill="var(--sub)">2-Key 结点 [20, 40]</text>` +
      `<line x1="296" y1="54" x2="254" y2="86" stroke="var(--orange)" stroke-width="3"/>` +
      `<circle cx="296" cy="54" r="18" fill="var(--ink)"/><text x="296" y="60" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">40</text>` +
      `<circle cx="254" cy="86" r="16" fill="var(--orange)"/><text x="254" y="91" text-anchor="middle" font-size="13.5" font-weight="700" fill="#fff">20</text>` +

      `<rect x="386" y="4" width="172" height="104" rx="6" fill="#fff" stroke="var(--orange)" stroke-width="2"/>` +
      `<text x="472" y="25" text-anchor="middle" font-size="13" font-weight="600" fill="var(--copper)">3-Key [20, 40, 60]</text>` +
      `<line x1="472" y1="52" x2="430" y2="86" stroke="var(--orange)" stroke-width="3"/>` +
      `<line x1="472" y1="52" x2="514" y2="86" stroke="var(--orange)" stroke-width="3"/>` +
      `<circle cx="472" cy="52" r="18" fill="var(--ink)"/><text x="472" y="58" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">40</text>` +
      `<circle cx="430" cy="86" r="16" fill="var(--orange)"/><text x="430" y="91" text-anchor="middle" font-size="13.5" font-weight="700" fill="#fff">20</text>` +
      `<circle cx="514" cy="86" r="16" fill="var(--orange)"/><text x="514" y="91" text-anchor="middle" font-size="13.5" font-weight="700" fill="#fff">60</text>` +
      `</g>`
    );
  }

  function renderMorphSvg(folded) {
    const nodes = [
      { id: 1, key: 40, col: 'B', rb: [280, 58],  b4: [280, 74] },
      { id: 2, key: 20, col: 'R', rb: [148, 138], b4: [224, 74] },
      { id: 3, key: 70, col: 'R', rb: [412, 138], b4: [336, 74] },
      { id: 4, key: 10, col: 'B', rb: [84, 224],  b4: [96, 206] },
      { id: 5, key: 30, col: 'B', rb: [204, 224], b4: [210, 206] },
      { id: 6, key: 60, col: 'B', rb: [356, 224], b4: [358, 206] },
      { id: 7, key: 50, col: 'R', rb: [302, 294], b4: [302, 206] },
      { id: 8, key: 80, col: 'B', rb: [476, 224], b4: [470, 206] }
    ];
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    let svg = '';
    svg += `<g class="morphEdge" opacity="${folded ? 1 : 0}">` +
      [[196, 98, 96, 182], [252, 98, 210, 182], [308, 98, 330, 182], [364, 98, 470, 182]]
        .map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="2.6"/>`).join('') + `</g>`;
    svg += `<g class="morphEdge" opacity="${folded ? 0 : 1}">` +
      [[1, 2], [1, 3], [2, 4], [2, 5], [3, 6], [6, 7], [3, 8]].map(([u, v]) => {
        const a = byId[u], b = byId[v];
        return `<line x1="${a.rb[0]}" y1="${a.rb[1]}" x2="${b.rb[0]}" y2="${b.rb[1]}" stroke="${b.col === 'R' ? 'var(--orange)' : 'var(--ink)'}" stroke-width="${b.col === 'R' ? 3.2 : 2.6}"/>`;
      }).join('') + `</g>`;
    svg += `<g class="morphGroupBox" opacity="${folded ? 1 : 0}">` +
      `<rect x="194" y="48" width="172" height="52" rx="8" fill="#fff" stroke="var(--ink)" stroke-width="2.8"/>` +
      `<text x="280" y="38" text-anchor="middle" font-size="13" font-weight="600" fill="var(--copper)">3-Key 结点（1 黑 + 2 红）</text>` +
      `<rect x="70" y="180" width="52" height="52" rx="8" fill="#fff" stroke="var(--ink)" stroke-width="2.6"/>` +
      `<rect x="184" y="180" width="52" height="52" rx="8" fill="#fff" stroke="var(--ink)" stroke-width="2.6"/>` +
      `<rect x="274" y="180" width="112" height="52" rx="8" fill="#fff" stroke="var(--ink)" stroke-width="2.8"/>` +
      `<text x="330" y="252" text-anchor="middle" font-size="13" font-weight="600" fill="var(--copper)">2-Key（1 黑 + 1 红）</text>` +
      `<rect x="444" y="180" width="52" height="52" rx="8" fill="#fff" stroke="var(--ink)" stroke-width="2.6"/>` +
      `<text x="280" y="294" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink)">所有叶结点同层 → 层数 2 = 红黑树黑高 bh = 2</text></g>`;
    nodes.forEach(n => {
      const [x, y] = folded ? n.b4 : n.rb;
      svg += `<g class="morphNode" data-mid="${n.id}" data-rb="${n.rb[0]},${n.rb[1]}" data-b4="${n.b4[0]},${n.b4[1]}" style="transform:translate(${x}px,${y}px)">`;
      svg += `<circle cx="0" cy="0" r="${folded ? 20 : 22}" fill="${n.col === 'R' ? 'var(--orange)' : 'var(--ink)'}" stroke="${n.col === 'R' ? 'var(--copper)' : 'var(--ink)'}" stroke-width="2.5"/>`;
      svg += `<text x="0" y="6" text-anchor="middle" font-size="16" font-weight="700" font-family="Arial,sans-serif" fill="#fff">${n.key}</text></g>`;
    });
    return svg;
  }

  function drawHeightProofSvg(step) {
    let svg = '';
    if (step === 0) {
      const pts = [
        { x: 240, y: 38, col: 'B', lbl: 'B' },
        { x: 130, y: 102, col: 'B', lbl: 'B' }, { x: 350, y: 92, col: 'R', lbl: 'R' },
        { x: 76, y: 168, col: 'B', lbl: 'B' }, { x: 184, y: 168, col: 'B', lbl: 'B' },
        { x: 288, y: 146, col: 'B', lbl: 'B' }, { x: 422, y: 146, col: 'B', lbl: 'B' },
        { x: 382, y: 200, col: 'B', lbl: 'B' }, { x: 468, y: 200, col: 'R', lbl: 'R' },
        { x: 432, y: 252, col: 'B', lbl: 'B' }, { x: 512, y: 252, col: 'B', lbl: 'B' },
        { x: 534, y: 292, col: 'R', lbl: 'R' }
      ];
      [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [6, 7], [6, 8], [8, 9], [8, 10], [10, 11]].forEach(([a, b]) => {
        const hot = (a === 0 && b === 2) || (a === 2 && b === 6) || (a === 6 && b === 8) || (a === 8 && b === 10) || (a === 10 && b === 11);
        svg += `<line x1="${pts[a].x}" y1="${pts[a].y}" x2="${pts[b].x}" y2="${pts[b].y}" stroke="${hot ? 'var(--orange)' : 'var(--ink)'}" stroke-width="${hot ? 3.2 : 2.2}"/>`;
      });
      pts.forEach(p => {
        svg += `<circle cx="${p.x}" cy="${p.y}" r="16" fill="${p.col === 'R' ? 'var(--orange)' : 'var(--ink)'}"/>`;
        svg += `<text x="${p.x}" y="${p.y + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${p.lbl}</text>`;
      });
      svg += `<text x="130" y="218" text-anchor="middle" font-size="13.5" fill="var(--sub)">左路：3 黑（路长 3）</text>`;
      svg += `<text x="355" y="294" text-anchor="end" font-size="13.5" font-weight="600" fill="var(--copper)">最右路：3 黑 + 3 红（路长 6）→</text>`;
    } else if (step === 1) {
      const rows = [
        [{ x: 290, y: 54 }],
        [{ x: 202, y: 128 }, { x: 378, y: 128 }],
        [{ x: 158, y: 202 }, { x: 246, y: 202 }, { x: 334, y: 202 }, { x: 422, y: 202 }]
      ];
      [[0, 0, 1, 0], [0, 0, 1, 1], [1, 0, 2, 0], [1, 0, 2, 1], [1, 1, 2, 2], [1, 1, 2, 3]].forEach(([r1, c1, r2, c2]) => {
        svg += `<line x1="${rows[r1][c1].x}" y1="${rows[r1][c1].y}" x2="${rows[r2][c2].x}" y2="${rows[r2][c2].y}" stroke="var(--ink)" stroke-width="2.6"/>`;
      });
      rows.forEach((row, r) => {
        svg += `<text x="110" y="${row[0].y + 5}" text-anchor="end" font-size="13" fill="var(--sub)">第 ${r + 1} 黑层</text>`;
        svg += `<text x="470" y="${row[0].y + 5}" text-anchor="start" font-size="13.5" font-weight="600" fill="var(--copper)">≥ ${Math.pow(2, r)} 个黑点</text>`;
        row.forEach(p => {
          svg += `<circle cx="${p.x}" cy="${p.y}" r="18" fill="var(--ink)"/>`;
          svg += `<text x="${p.x}" y="${p.y + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">B</text>`;
        });
      });
      svg += `<rect x="126" y="28" width="328" height="202" rx="8" fill="none" stroke="var(--orange)" stroke-width="2" stroke-dasharray="6 5"/>`;
      svg += `<text x="290" y="264" text-anchor="middle" font-size="15.5" font-weight="700" fill="var(--ink)">抽掉所有红点，仍至少铺满 bh 层满二叉树：</text>`;
      svg += `<text x="290" y="290" text-anchor="middle" font-size="16" font-weight="700" fill="var(--copper)">总结点数 n ≥ 2<tspan dy="-5" font-size="11.5" font-style="italic">bh</tspan><tspan dy="5"> − 1  ⇒  黑高 bh ≤ log₂(n + 1)</tspan></text>`;
    } else {
      const yB = 115;
      const xs = [68, 152, 236, 320, 404, 488];
      svg += `<line x1="68" y1="${yB}" x2="488" y2="${yB}" stroke="var(--ink)" stroke-width="3"/>`;
      xs.forEach((x, i) => {
        const isR = i % 2 === 1;
        svg += `<circle cx="${x}" cy="${yB}" r="22" fill="${isR ? 'var(--orange)' : 'var(--ink)'}"/>`;
        svg += `<text x="${x}" y="${yB + 6}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${isR ? 'R' : 'B'}</text>`;
        svg += `<text x="${x}" y="${yB - 32}" text-anchor="middle" font-size="12.5" fill="${isR ? 'var(--copper)' : 'var(--sub)'}">${isR ? '最多插 1 红' : '黑 #' + (i / 2 + 1)}</text>`;
      });
      svg += `<text x="278" y="182" text-anchor="middle" font-size="15" fill="var(--ink)">规则「红点不能相邻」⇒ 每 1 个黑点后面最多跟 1 个红点</text>`;
      svg += `<rect x="74" y="206" width="410" height="72" rx="6" fill="rgba(217,119,87,0.12)" stroke="var(--orange)" stroke-width="2.2"/>`;
      svg += `<text x="279" y="236" text-anchor="middle" font-size="15.5" font-weight="600" fill="var(--ink)">最长路径 ≤ 黑点数 × 2 = 2 · bh</text>`;
      svg += `<text x="279" y="264" text-anchor="middle" font-size="17" font-weight="700" fill="var(--copper)">代入上一步结论 ⇒  h ≤ 2 · log₂(n + 1) = O(log n)</text>`;
    }
    return svg;
  }

  function drawRotProofSvg(kind, simStep) {
    let svg = '';
    const activeLoop = simStep === 1;
    const activeEnd = simStep === 2;
    if (kind === 'ins') {
      svg += `<defs><marker id="arrI" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--ink)"/></marker><marker id="arrO" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--copper)"/></marker></defs>`;
      svg += `<rect x="26" y="114" width="132" height="58" rx="6" fill="#fff" stroke="var(--ink)" stroke-width="2.4"/>`;
      svg += `<text x="92" y="139" text-anchor="middle" font-size="14.5" font-weight="700">遇到红红冲突</text>`;
      svg += `<text x="92" y="160" text-anchor="middle" font-size="12.5" fill="var(--sub)">看叔叔的颜色</text>`;
      svg += `<path d="M158 130 C200 130 200 66 244 66" fill="none" stroke="${activeLoop ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeLoop ? 3.2 : 2.2}" marker-end="url(#${activeLoop ? 'arrO' : 'arrI'})"/>`;
      svg += `<rect x="248" y="34" width="176" height="64" rx="6" fill="${activeLoop ? 'rgba(217,119,87,0.16)' : '#fff'}" stroke="${activeLoop ? 'var(--orange)' : 'var(--ink)'}" stroke-width="2.4"/>`;
      svg += `<text x="336" y="60" text-anchor="middle" font-size="14.5" font-weight="700">叔叔是红（4-Key）</text>`;
      svg += `<text x="336" y="83" text-anchor="middle" font-size="13" font-weight="600" fill="var(--copper)">0 次旋转 · 仅翻转颜色</text>`;
      svg += `<path d="M336 34 C336 12 92 12 92 108" fill="none" stroke="${activeLoop ? 'var(--copper)' : 'var(--sub)'}" stroke-width="${activeLoop ? 3 : 2}" stroke-dasharray="6 4" marker-end="url(#${activeLoop ? 'arrO' : 'arrI'})"/>`;
      svg += `<text x="214" y="16" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:6px;">往上传一层（最多 O(log n) 步，全程 0 旋转）</text>`;
      svg += `<path d="M158 156 C200 156 200 218 244 218" fill="none" stroke="${activeEnd ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeEnd ? 3.2 : 2.2}" marker-end="url(#${activeEnd ? 'arrO' : 'arrI'})"/>`;
      svg += `<rect x="248" y="184" width="176" height="68" rx="6" fill="${activeEnd ? 'rgba(217,119,87,0.18)' : '#fff'}" stroke="${activeEnd ? 'var(--orange)' : 'var(--ink)'}" stroke-width="2.4"/>`;
      svg += `<text x="336" y="210" text-anchor="middle" font-size="14.5" font-weight="700">叔叔是黑（3-Key）</text>`;
      svg += `<text x="336" y="233" text-anchor="middle" font-size="13" font-weight="600" fill="var(--copper)">LL 转 1 次 / LR 转 2 次</text>`;
      svg += `<line x1="424" y1="218" x2="466" y2="218" stroke="${activeEnd ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeEnd ? 3.2 : 2.2}" marker-end="url(#${activeEnd ? 'arrO' : 'arrI'})"/>`;
      svg += `<rect x="470" y="190" width="90" height="56" rx="28" fill="${activeEnd ? '#3d7a4f' : 'var(--ink)'}"/>`;
      svg += `<text x="515" y="215" text-anchor="middle" font-size="14.5" font-weight="700" fill="#fff">立即结束</text>`;
      svg += `<text x="515" y="234" text-anchor="middle" font-size="11.5" fill="#fff">不再上传</text>`;
    } else {
      svg += `<defs><marker id="arrI2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--ink)"/></marker><marker id="arrO2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--copper)"/></marker></defs>`;
      svg += `<rect x="18" y="114" width="112" height="58" rx="6" fill="#fff" stroke="var(--ink)" stroke-width="2.4"/>`;
      svg += `<text x="74" y="139" text-anchor="middle" font-size="14" font-weight="700">bh − 1 缺口</text>`;
      svg += `<text x="74" y="160" text-anchor="middle" font-size="12" fill="var(--sub)">看兄弟与侄子</text>`;
      svg += `<path d="M130 128 C166 128 166 64 202 64" fill="none" stroke="${activeLoop ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeLoop ? 3.2 : 2.2}" marker-end="url(#${activeLoop ? 'arrO2' : 'arrI2'})"/>`;
      svg += `<rect x="206" y="34" width="174" height="60" rx="6" fill="${activeLoop ? 'rgba(217,119,87,0.16)' : '#fff'}" stroke="${activeLoop ? 'var(--orange)' : 'var(--ink)'}" stroke-width="2.4"/>`;
      svg += `<text x="293" y="59" text-anchor="middle" font-size="14" font-weight="700">父兄侄全黑（Case 5）</text>`;
      svg += `<text x="293" y="81" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--copper)">0 次旋转 · 兄弟染红</text>`;
      svg += `<path d="M293 34 C293 12 74 12 74 108" fill="none" stroke="${activeLoop ? 'var(--copper)' : 'var(--sub)'}" stroke-width="${activeLoop ? 3 : 2}" stroke-dasharray="6 4" marker-end="url(#${activeLoop ? 'arrO2' : 'arrI2'})"/>`;
      svg += `<text x="184" y="16" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:6px;">缺口上传（最多 O(log n) 层，0 旋转）</text>`;
      svg += `<path d="M130 156 C158 156 158 214 186 214" fill="none" stroke="${activeEnd ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeEnd ? 3.2 : 2.2}" marker-end="url(#${activeEnd ? 'arrO2' : 'arrI2'})"/>`;
      svg += `<rect x="190" y="184" width="112" height="60" rx="6" fill="${activeEnd ? 'rgba(217,119,87,0.16)' : '#fff'}" stroke="${activeEnd ? 'var(--orange)' : 'var(--ink)'}" stroke-width="2.4"/>`;
      svg += `<text x="246" y="209" text-anchor="middle" font-size="13.5" font-weight="700">红兄（Case 4）</text>`;
      svg += `<text x="246" y="230" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--copper)">最多 +1 旋</text>`;
      svg += `<line x1="302" y1="214" x2="328" y2="214" stroke="${activeEnd ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeEnd ? 3.2 : 2.2}" marker-end="url(#${activeEnd ? 'arrO2' : 'arrI2'})"/>`;
      svg += `<rect x="332" y="184" width="124" height="60" rx="6" fill="${activeEnd ? 'rgba(217,119,87,0.18)' : '#fff'}" stroke="${activeEnd ? 'var(--orange)' : 'var(--ink)'}" stroke-width="2.4"/>`;
      svg += `<text x="394" y="209" text-anchor="middle" font-size="13.5" font-weight="700">借键 / 父红吸收</text>`;
      svg += `<text x="394" y="230" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--copper)">最多 +2 旋</text>`;
      svg += `<line x1="456" y1="214" x2="480" y2="214" stroke="${activeEnd ? 'var(--copper)' : 'var(--ink)'}" stroke-width="${activeEnd ? 3.2 : 2.2}" marker-end="url(#${activeEnd ? 'arrO2' : 'arrI2'})"/>`;
      svg += `<rect x="484" y="188" width="82" height="52" rx="26" fill="${activeEnd ? '#3d7a4f' : 'var(--ink)'}"/>`;
      svg += `<text x="525" y="218" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">结束!</text>`;
    }
    return svg;
  }

  /* ========================================================================
     四、18 屏状态机与渲染
     ======================================================================== */
  const state = {
    mode: 'story',
    screen: 0,
    s1Step: 0,      // AVL 删除连环 2 次旋转：0 初始 -> 1 删 15 -> 2 在 17 左旋 -> 3 在根 13 右旋
    s3Folded: false,
    s4Pick: 30,
    s5Color: 'none',
    s6Step: 0,      // colorFlip 3 步
    s7Step: 0,      // LL 单旋 3 步
    s8Step: 0,      // LR 双旋 4 步
    s9Step: 0,      // 70 -> 85 -> 90 实战 6 步
    s10Case: 'twoChild', // 'twoChild' | 'redLeaf' | 'blackRed' | 'blackLeaf'
    s10Step: 0,
    s11Case: 'case3', // 'case3' (远侄红 3 步) | 'case1' (近侄红 4 步)
    s11Step: 0,
    s12Case: 'case2', // 'case2' (父红吸收 3 步) | 'case5' (全黑上传 3 步)
    s12Step: 0,
    s13Step: 0,     // Case 4 红兄 4 步
    s14Mode: 'ins',
    s14Step: 0,
    s15Limit: 100,  // 实测档位 10 / 100 / 1000 / 10000
    s16Step: 0,
    s17Kind: 'ins',
    s17Sim: 0,
    s18N: 10,
    // 沙盒
    sbRoot: null, sbHist: [], sbView: 'dual', sbEng: 'std', sbSel: null, sbFocus: []
  };

  function makeSlideTree() {
    let r = null;
    [40, 20, 60, 30, 50, 80].forEach(k => { r = rbInsertStd(r, k).root; });
    return r;
  }
  state.sbRoot = makeSlideTree();
  const mount = $('#storyMount');

  function renderScreen() {
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';

    const fns = [
      renderS1, renderS2, renderS3, renderS4,
      renderS5, renderS6, renderS7, renderS8, renderS9,
      renderS10, renderS11, renderS12, renderS13, renderS14,
      renderS15, renderS16, renderS17, renderS18
    ];
    fns[idx]();
    shell.updateProgress('story', idx);
  }

  /* ------------------------------------------------------------------------
     第一段：为什么要红黑树（屏 1–4）
     ------------------------------------------------------------------------ */
  // 屏 1：AVL 删除连转痛点
  function renderS1() {
    const frames = [
      {
        tree: mkSpec([13, '', [8, '', [5, '', [3, '', [1, '', null, null, 1], null, 3], [6, '', null, null, 6], 5], [10, '', [9, '', null, null, 9], [11, '', null, null, 11], 10], 8], [17, '', [15, '', null, null, 15], [20, '', null, [22, '', null, null, 22], 20], 17], 13]),
        focus: [15], badges: { 15: '待删叶', 17: 'BF=+1', 13: 'BF=−1' },
        txt: '这是一棵合法的 12 结点 AVL 树。点下面删掉叶结点 <b>15</b>，看它引发几次旋转。'
      },
      {
        tree: mkSpec([13, '', [8, '', [5, '', [3, '', [1, '', null, null, 1], null, 3], [6, '', null, null, 6], 5], [10, '', [9, '', null, null, 9], [11, '', null, null, 11], 10], 8], [17, '', null, [20, '', null, [22, '', null, null, 22], 20], 17], 13]),
        focus: [17], badges: { 17: 'BF=+2 失衡!' },
        txt: '删掉 15 后，<b>17</b> 的右子树比左子树高 2（BF=+2），必须先对 17 做第 1 次左旋。'
      },
      {
        tree: mkSpec([13, '', [8, '', [5, '', [3, '', [1, '', null, null, 1], null, 3], [6, '', null, null, 6], 5], [10, '', [9, '', null, null, 9], [11, '', null, null, 11], 10], 8], [20, '', [17, '', null, null, 17], [22, '', null, null, 22], 20], 13]),
        focus: [13], badges: { 20: '高度 3→2!', 13: 'BF=−2 连环失衡!' },
        txt: '第 1 旋刚把 17 修好，但这棵子树高度从 3 跌到了 2——立刻把根 <b>13</b> 拖进 BF=−2，还得再转！'
      },
      {
        tree: mkSpec([8, '', [5, '', [3, '', [1, '', null, null, 1], null, 3], [6, '', null, null, 6], 5], [13, '', [10, '', [9, '', null, null, 9], [11, '', null, null, 11], 10], [20, '', [17, '', null, null, 17], [22, '', null, null, 22], 20], 13], 8]),
        focus: [8], badges: { 8: '第 2 旋完成' },
        txt: '删一个点连转 2 次；树高 h 时最多连转 <strong>O(log n)</strong> 次！能否放宽一点平衡，把旋转压成常数？'
      }
    ];
    const st = state.s1Step, f = frames[st];
    $('#storyEyebrow').textContent = '先看清 AVL 的代价：严格高度差 ≤ 1 让删除可能一路连锁旋转';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 580 315" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">痛点 ①：AVL 删除为何可能连转一路？</h2>` +
      `<p class="promptText">频繁插入删除的场景（如 std::map、内核调度）里，我们想要一棵高度仍是 O(log n)、但旋转极少的树。</p>` +
      microDotsHtml(st, frames.length) +
      `<div class="leanCtrl"><button type="button" class="back" id="s1Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button class="sketchBtn" id="s1Go">${st < frames.length - 1 ? ['① 删掉叶 15', '② 对 17 左旋', '③ 对根 13 右旋'][st] : '重播'}</button></div>` +
      `<div class="formulaReveal">${f.txt}</div>` +
      `</div></div>`;

    const c = new BinaryTreeCanvas($('#s1Svg'));
    c.draw(f.tree, { focusIds: f.focus, badges: f.badges });
    $('#s1Back').onclick = () => { state.s1Step = Math.max(0, state.s1Step - 1); renderS1(); };
    $('#s1Go').onclick = () => { state.s1Step = (state.s1Step + 1) % frames.length; renderS1(); };
  }

  // 屏 2：为什么不直接把 4 阶 B 树放内存？
  function renderS2() {
    $('#storyEyebrow').textContent = '红黑树不是凭空发明的，而是为了把 4 阶 B 树高效塞进内存';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 560 300" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">痛点 ②：4 阶 B 树天然平衡，为何不直接用？</h2>` +
      `<p class="promptText">4 阶 B 树所有叶子同层、长歪不了。但在内存里给每个结点配定长数组和 4 个指针，大量 1-Key 结点白白浪费 2/3 空间，插删还要挪数组。</p>` +
      `<div class="formulaReveal">破局思路：只用普通二叉树（<strong>left, right + 1 bit 红黑颜色</strong>），把 1/2/3-Key 无损编码出来！</div>` +
      `</div></div>`;
    $('#s2Svg').innerHTML = renderB4MemorySvg();
  }

  // 屏 3：平滑变形（红点飞进黑父变成 4 阶 B 树）
  function renderS3() {
    const f = state.s3Folded;
    $('#storyEyebrow').textContent = '亲眼看着 8 个结点原地合体，彻底打通红黑树与 4 阶 B 树';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s3Svg" viewBox="0 0 560 330" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">破局：红点收进黑父 = 4 阶 B 树</h2>` +
      `<p class="promptText">点击按钮：每个红色孩子其实是“挂在黑父旁边的同层键”。收进去，它就是一棵标准 4 阶 B 树。</p>` +
      `<div class="leanCtrl"><button class="sketchBtn" id="s3Tog">${f ? '展开回红黑树' : '收进黑父 → 变成 4 阶 B 树'}</button></div>` +
      `<div class="formulaReveal ${f ? '' : 'isMuted'}" id="s3Rev">${f ? '<strong>黑点 = B 树骨架</strong>；<strong>红点 = 多键结点的附挂键</strong>。后面所有插删规则，全是对它的直接翻译！' : '点一下，看红结点原地飞进黑父结点。'}</div>` +
      `</div></div>`;
    $('#s3Svg').innerHTML = renderMorphSvg(f);
    $('#s3Tog').onclick = () => {
      state.s3Folded = !state.s3Folded;
      const nf = state.s3Folded, svg = $('#s3Svg');
      const es = svg.querySelectorAll('.morphEdge');
      if (es[0]) es[0].setAttribute('opacity', nf ? '1' : '0');
      if (es[1]) es[1].setAttribute('opacity', nf ? '0' : '1');
      const bx = svg.querySelector('.morphGroupBox');
      if (bx) bx.setAttribute('opacity', nf ? '1' : '0');
      svg.querySelectorAll('.morphNode').forEach(g => {
        const [tx, ty] = (nf ? g.dataset.b4 : g.dataset.rb).split(',');
        g.style.transform = `translate(${tx}px,${ty}px)`;
        const c = g.querySelector('circle'); if (c) c.setAttribute('r', nf ? '20' : '22');
      });
      $('#s3Tog').textContent = nf ? '展开回红黑树' : '收进黑父 → 变成 4 阶 B 树';
      const rev = $('#s3Rev'); rev.classList.toggle('isMuted', !nf);
      rev.innerHTML = nf ? '<strong>黑点 = B 树骨架</strong>；<strong>红点 = 多键结点的附挂键</strong>。后面所有插删规则，全是对它的直接翻译！' : '点一下，看红结点原地飞进黑父结点。';
    };
  }

  // 屏 4：点结点验证五条性质的 B 树来源
  function renderS4() {
    const t = mkSpec([30, 'B', [20, 'B', null, null, 12], [60, 'R', [40, 'B', null, [50, 'R', null, null, 15], 11], [80, 'B', null, null, 16], 14], 13]);
    const map = {
      30: { id: 13, bh: 2, txt: '左路 30→20 长 2，右路 30→60→40→50 长 4（2 倍），但所有路黑点数全是 2。' },
      20: { id: 12, bh: 1, txt: '到左右黑 NIL 各经 1 个黑点。' },
      60: { id: 14, bh: 1, txt: '60 是红点（附挂在 30 下），往左右两支各经 1 个黑点（40 或 80）。' },
      40: { id: 11, bh: 1, txt: '40 黑、50 红，到所有 NIL 均经 1 个黑点。' },
      50: { id: 15, bh: 0, txt: '红叶 50 往下直接到黑 NIL（0 个内部黑点）。' },
      80: { id: 16, bh: 1, txt: '80 是黑点，到左右黑 NIL 各经 1 个黑点。' }
    };
    const cur = map[state.s4Pick] || map[30];
    $('#storyEyebrow').textContent = '随便点树上任何结点，确认每条路径黑点数完全一致';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 560 305" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">五条性质全是 4 阶 B 树的翻译</h2>` +
      `<p class="promptText">① 每结点非红即黑；② 根为黑；③ <b>无红红相邻</b>（B 树最多 3-Key）；④ <b>任意结点黑高 bh 相同</b>（B 树叶子同层）；⑤ <b>所有空叶 NIL 视为黑</b>。</p>` +
      `<div class="formulaReveal">选中 <b>${state.s4Pick}</b>（bh = <strong>${cur.bh}</strong>）：${cur.txt}</div>` +
      `</div></div>`;
    const c = new BinaryTreeCanvas($('#s4Svg'));
    c.draw(t, { pickAll: true, focusIds: [cur.id], activeEdgeToIds: [14, 11, 15], badges: { [cur.id]: `bh=${cur.bh}` }, onNodeClick: (_id, nd) => { state.s4Pick = nd.key; renderS4(); } });
  }

  /* ------------------------------------------------------------------------
     第二段：插入全慢动作（屏 5–9，含 4 棵子树 T1..T4 守恒实时核对）
     ------------------------------------------------------------------------ */
  // 屏 5：踩坑——新结点为什么不能染黑？
  function renderS5() {
    const col = state.s5Color;
    const t = mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 53], 52], [60, 'B', [50, 'R', null, null, 55], [80, 'R', null, null, 56], 54], 51]);
    if (col === 'black') t.right.right.left = mkNode(70, 'B', null, null, 57);
    if (col === 'red') t.right.right.left = mkNode(70, 'R', null, null, 57);
    const msgs = {
      none: '点下面两种颜色试插 70，看哪一种把整棵树破坏得更轻。',
      black: '染黑插入：70 所在路径黑高变成 <strong>3</strong>，其他路径还是 2——<strong>全局黑高性质立刻崩溃</strong>，极难修！',
      red: '染红插入：<strong>全局黑高完全没破</strong>！如果父是黑的直接结束；只有父也是红的才在局部出现“红红冲突”。'
    };
    $('#storyEyebrow').textContent = '插入第一步永远是按 BST 落位并染红，因为这样绝不破坏黑高';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 560 305" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">踩坑：新结点能不能染成黑色？</h2>` +
      `<p class="promptText">把 70 按普通 BST 插在 80 左下。先试染黑，再试染红。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-c5="black" aria-pressed="${col === 'black'}">① 试试染黑插 70</button>` +
      `<button class="pillBtn isOrange" data-c5="red" aria-pressed="${col === 'red'}">② 改为染红插 70</button>` +
      `</div>` +
      `<div class="formulaReveal ${col === 'none' ? 'isMuted' : col === 'red' ? 'isOk' : ''}">${msgs[col]}</div>` +
      `</div></div>`;
    const c = new BinaryTreeCanvas($('#s5Svg'));
    c.draw(t, { focusIds: col !== 'none' ? [57] : [], activeEdgeToIds: col === 'red' ? [57] : [], badges: col === 'black' ? { 57: 'bh=3 违例!' } : col === 'red' ? { 57: 'bh=2 正常 · 红红冲突' } : { 56: '落在这里左下' } });
    mount.querySelectorAll('[data-c5]').forEach(b => { b.onclick = () => { state.s5Color = b.dataset.c5; renderS5(); }; });
  }

  // 屏 6：情况 A（叔叔是红 · 4-Key 溢出）→ colorFlip 3 步慢动作 + 黑高账验证！
  function renderS6() {
    const frames = [
      {
        nodes: [
          { id: 'G', label: '60', col: 'B', x: 280, y: 54, note: '黑祖父 (+1黑)' },
          { id: 'U', label: '50', col: 'R', x: 160, y: 136, note: '红叔叔' },
          { id: 'P', label: '80', col: 'R', x: 400, y: 136, note: '红父亲', ring: 'hot' },
          { id: 'X', label: '70', col: 'R', x: 342, y: 214, note: '新插红点!', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 112, y: 236, note: '经过 1 黑' },
          { id: 'T2', label: 'T₂', col: 'T', x: 208, y: 236, note: '经过 1 黑' },
          { id: 'T4', label: 'T₄', col: 'T', x: 454, y: 236, note: '经过 1 黑' }
        ],
        edges: [['G', 'U'], ['G', 'P'], ['U', 'T1'], ['U', 'T2'], ['P', 'X', 'hot'], ['P', 'T4']],
        b4: { id: 1, keys: [50, 60, 70, 80], children: [] },
        txt: '<strong>第 1 步（清点黑高）</strong>：80 与 70 红红冲突，且叔叔 50 也是红的（右图 4-Key 满溢）。此时每条穿过 60 的路都经过 <strong>1 个黑点（60）</strong>。'
      },
      {
        nodes: [
          { id: 'G', label: '60', col: 'R', x: 280, y: 54, note: '黑→红 (上送!)', ring: 'hot' },
          { id: 'U', label: '50', col: 'B', x: 160, y: 136, note: '红→黑', ring: 'ok' },
          { id: 'P', label: '80', col: 'B', x: 400, y: 136, note: '红→黑', ring: 'ok' },
          { id: 'X', label: '70', col: 'R', x: 342, y: 214 },
          { id: 'T1', label: 'T₁', col: 'T', x: 112, y: 236, note: '仍 1 黑 ✓' },
          { id: 'T2', label: 'T₂', col: 'T', x: 208, y: 236, note: '仍 1 黑 ✓' },
          { id: 'T4', label: 'T₄', col: 'T', x: 454, y: 236, note: '仍 1 黑 ✓' }
        ],
        edges: [['G', 'U'], ['G', 'P'], ['U', 'T1'], ['U', 'T2'], ['P', 'X'], ['P', 'T4']],
        b4: { id: 1, keys: [60], children: [{ id: 2, keys: [50], children: [] }, { id: 3, keys: [70, 80], children: [] }] },
        txt: '<strong>第 2 步（颜色翻转）</strong>：不旋转！把 60 的黑色“往下分给 50 和 80”，自己变红。核对黑高：每条路从「经黑 60」变成「经黑 50 或黑 80」，<strong>全树黑高精确不变</strong>！'
      },
      {
        nodes: [
          { id: 'G', label: '60', col: 'R', x: 280, y: 54, note: '交由上层检查', ring: 'hot' },
          { id: 'U', label: '50', col: 'B', x: 160, y: 136 },
          { id: 'P', label: '80', col: 'B', x: 400, y: 136 },
          { id: 'X', label: '70', col: 'R', x: 342, y: 214, note: '冲突已消 ✓' },
          { id: 'T1', label: 'T₁', col: 'T', x: 112, y: 236, note: 'bh 不变 ✓' },
          { id: 'T2', label: 'T₂', col: 'T', x: 208, y: 236, note: 'bh 不变 ✓' },
          { id: 'T4', label: 'T₄', col: 'T', x: 454, y: 236, note: 'bh 不变 ✓' }
        ],
        edges: [['G', 'U'], ['G', 'P'], ['U', 'T1'], ['U', 'T2'], ['P', 'X'], ['P', 'T4']],
        b4: { id: 1, keys: [60], children: [{ id: 2, keys: [50], children: [] }, { id: 3, keys: [70, 80], children: [] }] },
        txt: '<strong>第 3 步（收尾 / 向上传递）</strong>：局部红红消失了！若 60 是整树根就直接染黑（整树黑高 +1）；若 60 的父结点也是红的，就把 60 当作“新红点”往上传一层继续查。'
      }
    ];
    const st = state.s6Step, f = frames[st];
    $('#storyEyebrow').textContent = '为什么 colorFlip 一定正确？因为黑高从上往下平分，中序与指针一动没动';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">情况 A（叔叔是红 · 4-Key 溢出）：colorFlip 慢动作</h2>` +
      `<p class="promptText">把黑祖父的黑色下分给两个红孩子，零旋转完成 4 阶 B 树分裂。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">${microDotsHtml(st, 3)}<button type="button" class="back" id="s6Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button class="sketchBtn" id="s6Go">${st < 2 ? '下一步' : '重播'}</button></div>` +
      `</div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz"><div class="paneCap">红黑树（注意 4 条路径黑高核验）</div><svg id="s6Rb" viewBox="0 0 540 280" role="img"></svg></div>` +
      `<div class="leanViz"><div class="paneCap">同步 4 阶 B 树分裂</div><svg id="s6B4" viewBox="0 0 420 220" role="img"></svg></div>` +
      `</div>` +
      `<div class="formulaReveal ${st > 0 ? 'isOk' : ''}">${f.txt}</div>` +
      `</div>`;

    renderDiagramSvg($('#s6Rb'), f);
    drawBTree($('#s6B4'), f.b4);
    $('#s6Back').onclick = () => { state.s6Step = Math.max(0, state.s6Step - 1); renderS6(); };
    $('#s6Go').onclick = () => { state.s6Step = (state.s6Step + 1) % 3; renderS6(); };
  }

  // 屏 7：情况 B1（叔叔是黑 · 直线型 LL）→ 单旋 + T3 交接 + 中序/黑高全核验！
  function renderS7() {
    const frames = [
      {
        nodes: [
          { id: 'G', label: '60', col: 'B', x: 356, y: 46, note: '黑祖父 G' },
          { id: 'P', label: '40', col: 'R', x: 242, y: 118, note: '红父 P', ring: 'hot' },
          { id: 'X', label: '20', col: 'R', x: 138, y: 192, note: '红子 X (直线 LL)', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 84, y: 268, note: 'bh=h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 192, y: 268, note: 'bh=h' },
          { id: 'T3', label: 'T₃', col: 'T', x: 318, y: 204, note: 'bh=h', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 454, y: 132, note: '黑叔 (bh=h)' }
        ],
        edges: [['G', 'P'], ['G', 'T4'], ['P', 'X', 'hot'], ['P', 'T3', 'cut'], ['X', 'T1'], ['X', 'T2']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄　｜　过 G 全部 4 路黑高：h + 1',
        txt: '<strong>第 1 步（定位）</strong>：20、40、60 排成左直线，且叔叔 T₄ 是黑的（不溢出）。盯住 <strong>T₃</strong>（夹在 40 与 60 之间），下一步看它转交给谁！'
      },
      {
        nodes: [
          { id: 'P', label: '40', col: 'R', x: 280, y: 46, note: 'P 升上顶点' },
          { id: 'X', label: '20', col: 'R', x: 158, y: 132, note: '保持在左' },
          { id: 'G', label: '60', col: 'B', x: 402, y: 132, note: 'G 降到右侧' },
          { id: 'T1', label: 'T₁', col: 'T', x: 100, y: 230, note: 'bh=h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 214, y: 230, note: 'bh=h' },
          { id: 'T3', label: 'T₃', col: 'T', x: 344, y: 230, note: '转挂 60 左手!', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 460, y: 230, note: 'bh=h' }
        ],
        edges: [['P', 'X'], ['P', 'G'], ['X', 'T1'], ['X', 'T2'], ['G', 'T3', 'hot'], ['G', 'T4']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄（完全未变 ✓）　｜　注意颜色还未改！',
        txt: '<strong>第 2 步（对 60 右旋）</strong>：40 提上来当新根，60 降到 40 右边；原本挂在 40 右手的 <strong>T₃ 顺理成章交接给 60 的左手</strong>（40 < T₃ < 60），BST 有序性 100% 守恒！'
      },
      {
        nodes: [
          { id: 'P', label: '40', col: 'B', x: 280, y: 46, note: '染黑 (顶根)', ring: 'ok' },
          { id: 'X', label: '20', col: 'R', x: 158, y: 132, note: '红子' },
          { id: 'G', label: '60', col: 'R', x: 402, y: 132, note: '染红', ring: 'ok' },
          { id: 'T1', label: 'T₁', col: 'T', x: 100, y: 230, note: '总 bh=h+1 ✓' },
          { id: 'T2', label: 'T₂', col: 'T', x: 214, y: 230, note: '总 bh=h+1 ✓' },
          { id: 'T3', label: 'T₃', col: 'T', x: 344, y: 230, note: '总 bh=h+1 ✓' },
          { id: 'T4', label: 'T₄', col: 'T', x: 460, y: 230, note: '总 bh=h+1 ✓' }
        ],
        edges: [['P', 'X'], ['P', 'G'], ['X', 'T1'], ['X', 'T2'], ['G', 'T3'], ['G', 'T4']],
        inv: '中序完全守恒 ✓　｜　4 路黑高全为 h+1 ✓　｜　新根 40 是黑的 ⇒ 不会撞上父结点，彻底结束！',
        txt: '<strong>第 3 步（改色收工）</strong>：新根 40 染黑、旧祖父 60 染红。看 4 棵子树：每路都只经过 1 个黑点（40），黑高还是 h+1，<strong>绝不向上传递，仅 1 次旋转收工</strong>！'
      }
    ];
    const st = state.s7Step, f = frames[st];
    $('#storyEyebrow').textContent = '慢步看清两件事：旋转时 T₃ 怎么交接，改色后为何 4 路黑高依然全等';
    if (!$('#s7Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s7Svg" viewBox="0 0 540 310" role="img"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">情况 B1（叔黑 · LL 直线）：单旋交接 T₃</h2>` +
        `<p class="promptText">点击逐步慢放，紧盯 <b>T₃</b> 的移动与 4 棵黑根子树的黑高计数。</p>` +
        `<div id="s7Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s7Back">← 上一步</button><button class="sketchBtn" id="s7Go"></button></div>` +
        `<div class="formulaReveal" id="s7Txt"></div>` +
        `<div class="invStrip" id="s7Inv"></div>` +
        `</div></div>`;
      $('#s7Back').onclick = () => { state.s7Step = Math.max(0, state.s7Step - 1); renderS7(); };
      $('#s7Go').onclick = () => { state.s7Step = (state.s7Step + 1) % 3; renderS7(); };
    }
    renderDiagramSvg($('#s7Svg'), f);
    $('#s7Dots').innerHTML = microDotsHtml(st, 3);
    $('#s7Back').disabled = st === 0;
    $('#s7Go').textContent = st === 0 ? '① 对 60 执行右旋' : st === 1 ? '② 改色（40黑 · 60红）' : '重播';
    $('#s7Txt').className = 'formulaReveal' + (st === 2 ? ' isOk' : '');
    $('#s7Txt').innerHTML = f.txt;
    $('#s7Inv').textContent = f.inv;
  }

  // 屏 8：情况 B2（叔叔是黑 · 折线型 LR）→ 4 步慢动作拆解（绝不瞬移！）
  function renderS8() {
    const frames = [
      {
        nodes: [
          { id: 'G', label: '60', col: 'B', x: 364, y: 44, note: '黑祖父 G' },
          { id: 'P', label: '20', col: 'R', x: 186, y: 116, note: '红父 P (左拐)', ring: 'hot' },
          { id: 'X', label: '40', col: 'R', x: 278, y: 192, note: '红子 X (右拐)', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 116, y: 202, note: 'bh=h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 224, y: 272, note: 'bh=h', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 332, y: 272, note: 'bh=h' },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 130, note: '黑叔 (bh=h)' }
        ],
        edges: [['G', 'P'], ['G', 'T4'], ['P', 'T1'], ['P', 'X', 'hot'], ['X', 'T2', 'cut'], ['X', 'T3']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄',
        txt: '<strong>第 1 步（看折线）</strong>：60→20→40 拐了个“之”字弯，直接右旋 60 会把 40 留在 20 右下、无法把中键 40 提到根并消除冲突！必须先对 <strong>20 左旋</strong>拉成直线，盯住 <strong>T₂</strong>。'
      },
      {
        nodes: [
          { id: 'G', label: '60', col: 'B', x: 364, y: 44, note: '黑祖父 G' },
          { id: 'X', label: '40', col: 'R', x: 248, y: 118, note: '40 上来拉直!', ring: 'hot' },
          { id: 'P', label: '20', col: 'R', x: 142, y: 192, note: '20 退到左下', ring: 'hot' },
          { id: 'T1', label: 'T₁', col: 'T', x: 86, y: 270, note: 'bh=h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 198, y: 270, note: '交接给 20 右手!', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 320, y: 204, note: 'bh=h' },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 130, note: '黑叔 (bh=h)' }
        ],
        edges: [['G', 'X'], ['G', 'T4'], ['X', 'P', 'hot'], ['X', 'T3', 'cut'], ['P', 'T1'], ['P', 'T2', 'hot']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄（丝毫不乱 ✓）｜已变成上一屏的 LL 直线！',
        txt: '<strong>第 2 步（第 1 旋：对 20 左旋）</strong>：40 顶替 20 的位置，20 退成 40 左子，<strong>T₂ 交接给 20 右手</strong>。现在 20−40−60 已经是完全标准的 LL 直线！'
      },
      {
        nodes: [
          { id: 'X', label: '40', col: 'R', x: 280, y: 46, note: '中键 40 登顶' },
          { id: 'P', label: '20', col: 'R', x: 158, y: 132 },
          { id: 'G', label: '60', col: 'B', x: 402, y: 132, note: '60 退到右侧' },
          { id: 'T1', label: 'T₁', col: 'T', x: 100, y: 230, note: 'bh=h' },
          { id: 'T2', label: 'T₂', col: 'T', x: 214, y: 230, note: 'bh=h' },
          { id: 'T3', label: 'T₃', col: 'T', x: 344, y: 230, note: '交接给 60 左手!', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 460, y: 230, note: 'bh=h' }
        ],
        edges: [['X', 'P'], ['X', 'G'], ['P', 'T1'], ['P', 'T2'], ['G', 'T3', 'hot'], ['G', 'T4']],
        inv: '中序：T₁ < 20 < T₂ < 40 < T₃ < 60 < T₄ ✓ ｜ 只差最后一步改色！',
        txt: '<strong>第 3 步（第 2 旋：对 60 右旋）</strong>：与上一屏完全一样，40 升顶、60 下沉，<strong>T₃ 交接给 60 左手</strong>。'
      },
      {
        nodes: [
          { id: 'X', label: '40', col: 'B', x: 280, y: 46, note: '染黑 (新根)', ring: 'ok' },
          { id: 'P', label: '20', col: 'R', x: 158, y: 132, note: '红子' },
          { id: 'G', label: '60', col: 'R', x: 402, y: 132, note: '染红', ring: 'ok' },
          { id: 'T1', label: 'T₁', col: 'T', x: 100, y: 230, note: 'bh=h+1 ✓' },
          { id: 'T2', label: 'T₂', col: 'T', x: 214, y: 230, note: 'bh=h+1 ✓' },
          { id: 'T3', label: 'T₃', col: 'T', x: 344, y: 230, note: 'bh=h+1 ✓' },
          { id: 'T4', label: 'T₄', col: 'T', x: 460, y: 230, note: 'bh=h+1 ✓' }
        ],
        edges: [['X', 'P'], ['X', 'G'], ['P', 'T1'], ['P', 'T2'], ['G', 'T3'], ['G', 'T4']],
        inv: '中序守恒 ✓ ｜ 4 路黑高全为 h+1 ✓ ｜ 共 2 次旋转当场终结！',
        txt: '<strong>第 4 步（改色终结）</strong>：中键 40 染黑、60 染红。2 次旋转化为完美对称的 3-Key 组，黑高恢复且不再往上传！'
      }
    ];
    const st = state.s8Step, f = frames[st];
    $('#storyEyebrow').textContent = '拒绝一键瞬移：每点一步只转一次，亲眼盯住 T₂ 与 T₃ 如何交接';
    if (!$('#s8Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s8Svg" viewBox="0 0 540 326" role="img"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">情况 B2（叔黑 · LR 折线）：两步旋转慢放</h2>` +
        `<p class="promptText">把双旋拆成两步单旋：先对父左旋拉直成 LL，再对祖父右旋。</p>` +
        `<div id="s8Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s8Back">← 上一步</button><button class="sketchBtn" id="s8Go"></button></div>` +
        `<div class="formulaReveal" id="s8Txt"></div>` +
        `<div class="invStrip" id="s8Inv"></div>` +
        `</div></div>`;
      $('#s8Back').onclick = () => { state.s8Step = Math.max(0, state.s8Step - 1); renderS8(); };
      $('#s8Go').onclick = () => { state.s8Step = (state.s8Step + 1) % 4; renderS8(); };
    }
    renderDiagramSvg($('#s8Svg'), f);
    $('#s8Dots').innerHTML = microDotsHtml(st, 4);
    $('#s8Back').disabled = st === 0;
    $('#s8Go').textContent = ['① 对 20 左旋拉直', '② 对 60 右旋', '③ 改色（40黑·60红）', '重播'][st];
    $('#s8Txt').className = 'formulaReveal' + (st === 3 ? ' isOk' : '');
    $('#s8Txt').innerHTML = f.txt;
    $('#s8Inv').textContent = f.inv;
  }

  // 屏 9：课件原序列连环演练 70 → 85 → 90（colorFlip 上传撞上 RR 旋转收工！）
  function renderS9() {
    const frames = [
      { rb: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 93], 92], [60, 'B', [50, 'R', null, null, 95], [80, 'R', null, null, 96], 94], 91]), focus: [], badge: { 91: '课件初始 6 点' }, txt: '课件原树（{40,20,60,30,50,80}）。我们按顺序插入 <b>70 → 85 → 90</b>，看翻转和旋转怎么接力配合。' },
      { rb: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 93], 92], [60, 'B', [50, 'R', null, null, 95], [80, 'R', [70, 'R', null, null, 97], null, 96], 94], 91]), focus: [97], badge: { 94: '叔 50 红 → 翻转' }, txt: '<strong>插 70</strong>：挂在 80 左下出现红红，叔叔 50 是红的（情况 A）。' },
      { rb: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 93], 92], [60, 'R', [50, 'B', null, null, 95], [80, 'B', [70, 'R', null, null, 97], null, 96], 94], 91]), focus: [94], badge: { 94: '60 变红, 40 是黑 ✓' }, txt: '<strong>colorFlip(60)</strong>：60 变红、50 与 80 变黑；60 的父亲 40 是黑的，本次插入结束！' },
      { rb: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 93], 92], [60, 'R', [50, 'B', null, null, 95], [80, 'B', [70, 'R', null, null, 97], [85, 'R', null, null, 98], 96], 94], 91]), focus: [98], badge: { 98: '父 80 是黑 ✓' }, txt: '<strong>插 85</strong>：挂在黑结点 80 右下，毫无冲突，0 次调整直接结束！' },
      { rb: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 93], 92], [60, 'R', [50, 'B', null, null, 95], [80, 'R', [70, 'B', null, null, 97], [85, 'B', null, [90, 'R', null, null, 99], 98], 96], 94], 91]), focus: [94, 96], badge: { 96: '翻转上送撞红 60!', 91: 'RR 直线!' }, txt: '<strong>插 90 + colorFlip(80)</strong>：90 让 80 满 4-Key 翻转变红，但 80 立刻撞上红父 60！且 60 的叔叔 20 是黑的（RR 直线）！' },
      { rb: mkSpec([60, 'B', [40, 'R', [20, 'B', null, [30, 'R', null, null, 93], 92], [50, 'B', null, null, 95], 91], [80, 'R', [70, 'B', null, null, 97], [85, 'B', null, [90, 'R', null, null, 99], 98], 96], 94]), focus: [94], badge: { 94: '对 40 左旋+改色 ✓' }, txt: '<strong>RR 左旋收工</strong>：60 升黑根、40 降左染红、50 交接给 40 右手！右图 4 阶 B 树完全合法，全流程结束！' }
    ];
    const st = state.s9Step, f = frames[st];
    $('#storyEyebrow').textContent = '这就是红黑树插入的全貌：先一路 0 旋翻转上传，遇到黑叔一次旋转终结';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">插入实战：课件原例连插 70 → 85 → 90</h2>` +
      `<p class="promptText">一帧一个动作，亲眼看“翻转上传 → 撞黑叔 → RR 单旋终结”的完整接力。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">${microDotsHtml(st, frames.length)}<button type="button" class="back" id="s9Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button class="sketchBtn" id="s9Go">${st < frames.length - 1 ? '下一步' : '重播'}</button></div>` +
      `</div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz"><div class="paneCap">红黑树</div><svg id="s9Rb" viewBox="0 0 500 225" role="img"></svg></div>` +
      `<div class="leanViz"><div class="paneCap">同步 4 阶 B 树</div><svg id="s9B4" viewBox="0 0 460 225" role="img"></svg></div>` +
      `</div>` +
      `<div class="formulaReveal ${st === frames.length - 1 ? 'isOk' : ''}">${f.txt}</div>` +
      `</div>`;
    const c = new BinaryTreeCanvas($('#s9Rb'));
    c.draw(f.rb, { focusIds: f.focus, badges: f.badge });
    drawBTree($('#s9B4'), rbToB4(f.rb));
    $('#s9Back').onclick = () => { state.s9Step = Math.max(0, state.s9Step - 1); renderS9(); };
    $('#s9Go').onclick = () => { state.s9Step = (state.s9Step + 1) % frames.length; renderS9(); };
  }

  /* ------------------------------------------------------------------------
     第三段：删除详细慢动作（屏 10–14，逐个 Case 分微步拆指针 + 算黑高账）
     ------------------------------------------------------------------------ */
  // 屏 10：删除前半段（双孩子转后继 + 删红叶 + 删带红子黑点 + 删纯黑叶）
  function renderS10() {
    const cs = state.s10Case, st = state.s10Step;
    const base = mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 103], 102], [60, 'B', [50, 'B', null, null, 105], [80, 'B', null, null, 106], 104], 101]);
    const scenarios = {
      twoChild: [
        { t: cloneTree(base), focus: [101], badge: { 101: '待删 (双孩子)', 105: '右子树最小后继' }, txt: '<strong>删双孩子 40</strong>：不能直接摘掉！先在右子树找中序后继 <b>50</b>。' },
        { t: mkSpec([50, 'B', [20, 'B', null, [30, 'R', null, null, 103], 102], [60, 'B', [50, 'B', null, null, 105], [80, 'B', null, null, 106], 104], 101]), focus: [101, 105], badge: { 101: '拷值不改色!', 105: '转而摘这个叶' }, txt: '把 <b>50</b> 的值覆写进 40（<strong>原颜色不动</strong>），问题立刻降维成“摘除至多 1 个孩子的底层结点 50”！' }
      ],
      redLeaf: [
        { t: cloneTree(base), focus: [103], badge: { 103: '红叶' }, txt: '<strong>删红叶 30</strong>：红色不贡献任何黑高。' },
        { t: mkSpec([40, 'B', [20, 'B', null, null, 102], [60, 'B', [50, 'B', null, null, 105], [80, 'B', null, null, 106], 104], 101]), focus: [], badge: { 102: '黑高不变 ✓' }, txt: '直接摘掉 30：<strong>全树黑高与红黑约束毫发无损</strong>，直接结束！' }
      ],
      blackRed: [
        { t: cloneTree(base), focus: [102], badge: { 102: '黑点 + 唯一红子 30' }, txt: '<strong>删黑点 20（有红孩子 30）</strong>：删掉黑 20 会少 1 黑，但脚下正好有个红孩子！' },
        { t: mkSpec([40, 'B', [30, 'B', null, null, 103], [60, 'B', [50, 'B', null, null, 105], [80, 'B', null, null, 106], 104], 101]), focus: [103], badge: { 103: '顶替并涂黑 ✓' }, txt: '让红孩子 30 顶上 20 的位置并<strong>涂成黑色</strong>：正好补回失去的那 1 个黑，黑高丝毫不变，结束！' }
      ],
      blackLeaf: [
        { t: cloneTree(base), focus: [105], badge: { 105: '纯黑叶 (无红子)' }, txt: '<strong>删纯黑叶 50</strong>：既不是红的，也没有红孩子可以顶上来涂黑。' },
        { t: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 103], 102], [60, 'B', null, [80, 'B', null, null, 106], 104], 101]), focus: [104], badge: { 104: '左空路 bh−1!' }, txt: '摘掉 50 后，60 的左路<strong>永久少 1 个黑（bh − 1）</strong>！后面 3 屏专门逐个拆解如何补平这个缺口。' }
      ]
    };
    const fs = scenarios[cs], f = fs[Math.min(st, fs.length - 1)];
    $('#storyEyebrow').textContent = '先消除 90% 的恐惧：双孩子转叶底，只有“删纯黑叶”才需要后续修复';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s10Svg" viewBox="0 0 560 305" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">删除前半段：真正麻烦的只有一种</h2>` +
      `<p class="promptText">把删除拆成四类，前三类一步搞定，唯独“删纯黑叶”留下 <b>bh − 1</b> 缺口。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-c10="twoChild" aria-pressed="${cs === 'twoChild'}">① 删双孩子</button>` +
      `<button class="pillBtn" data-c10="redLeaf" aria-pressed="${cs === 'redLeaf'}">② 删红叶</button>` +
      `<button class="pillBtn" data-c10="blackRed" aria-pressed="${cs === 'blackRed'}">③ 黑+红子</button>` +
      `<button class="pillBtn isOrange" data-c10="blackLeaf" aria-pressed="${cs === 'blackLeaf'}">④ 纯黑叶!</button>` +
      `<button type="button" class="back" id="s10Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s10Go">${st === 0 ? '执行这一步' : '还原'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${st === 1 && cs !== 'blackLeaf' ? 'isOk' : ''}">${f.txt}</div>` +
      `</div></div>`;
    const c = new BinaryTreeCanvas($('#s10Svg'));
    c.draw(f.t, { focusIds: f.focus, badges: f.badge });
    mount.querySelectorAll('[data-c10]').forEach(b => { b.onclick = () => { state.s10Case = b.dataset.c10; state.s10Step = 0; renderS10(); }; });
    $('#s10Back').onclick = () => { state.s10Step = Math.max(0, state.s10Step - 1); renderS10(); };
    $('#s10Go').onclick = () => { state.s10Step = (state.s10Step + 1) % 2; renderS10(); };
  }

  // 屏 11：补缺 ① —— 借键慢动作（Case 3 远侄红 3 步 + Case 1 近侄红 4 步，实时算黑高账！）
  function renderS11() {
    const isC3 = state.s11Case === 'case3';
    const c3Frames = [
      {
        nodes: [
          { id: 'P', label: '40', col: 'P', x: 210, y: 48, note: '父 P (色 c)' },
          { id: 'G', label: 'T₁', col: 'T', x: 112, y: 152, note: '缺 1 黑 (h−1)!', noteBad: true, ring: 'hot' },
          { id: 'S', label: '60', col: 'B', x: 334, y: 126, note: '黑兄 S' },
          { id: 'L', label: 'T₂', col: 'T', x: 256, y: 224, note: 'bh=h', ring: 'hot' },
          { id: 'R', label: '80', col: 'R', x: 422, y: 204, note: '远侄红 (可借)', notePos: 'right', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 382, y: 280, note: 'bh=h' },
          { id: 'T4', label: 'T₄', col: 'T', x: 468, y: 280, note: 'bh=h' }
        ],
        edges: [['P', 'G', 'hot'], ['P', 'S'], ['S', 'L', 'cut'], ['S', 'R'], ['R', 'T3'], ['R', 'T4']],
        inv: '出发账：左路 T₁ 少 1 黑；右路有红远侄 80 可涂黑补账。盯住 T₂！',
        txt: '<strong>Case 3 · 步 1（远侄红）</strong>：左支 T₁ 缺 1 黑，兄弟 60 的远侧红侄 80 就像 4 阶 B 树里的多余键。准备对父 40 左旋！'
      },
      {
        nodes: [
          { id: 'S', label: '60', col: 'B', x: 290, y: 48, note: '兄 60 升顶' },
          { id: 'P', label: '40', col: 'P', x: 174, y: 130, note: '父 40 降左' },
          { id: 'R', label: '80', col: 'R', x: 416, y: 130, note: '80 随升' },
          { id: 'G', label: 'T₁', col: 'T', x: 108, y: 230, note: 'bh=h−1' },
          { id: 'L', label: 'T₂', col: 'T', x: 236, y: 230, note: '交接给 40 右手!', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 368, y: 230, note: 'bh=h' },
          { id: 'T4', label: 'T₄', col: 'T', x: 466, y: 230, note: 'bh=h' }
        ],
        edges: [['S', 'P'], ['S', 'R'], ['P', 'G'], ['P', 'L', 'hot'], ['R', 'T3'], ['R', 'T4']],
        inv: '中序：T₁ < 40 < T₂ < 60 < T₃ < 80 < T₄（丝毫不乱 ✓）',
        txt: '<strong>Case 3 · 步 2（对 40 左旋）</strong>：60 顶上来，40 落到左边给 T₁ 补位，<strong>T₂ 交接给 40 右手</strong>。下一步改色恢复黑高平衡！'
      },
      {
        nodes: [
          { id: 'S', label: '60', col: 'P', x: 290, y: 48, note: '承父原色 c', ring: 'ok' },
          { id: 'P', label: '40', col: 'B', x: 174, y: 130, note: '染黑 (+1 黑!)', ring: 'ok' },
          { id: 'R', label: '80', col: 'B', x: 416, y: 130, note: '染黑 (补回右路)', ring: 'ok' },
          { id: 'G', label: 'T₁', col: 'T', x: 108, y: 230, note: '补齐 ✓' },
          { id: 'L', label: 'T₂', col: 'T', x: 236, y: 230, note: '平账 ✓' },
          { id: 'T3', label: 'T₃', col: 'T', x: 368, y: 230, note: '平账 ✓' },
          { id: 'T4', label: 'T₄', col: 'T', x: 466, y: 230, note: '平账 ✓' }
        ],
        edges: [['S', 'P'], ['S', 'R'], ['P', 'G'], ['P', 'L'], ['R', 'T3'], ['R', 'T4']],
        inv: '核账：左路多出黑 40 (+1 补齐) ✓ ｜ 右路少黑 60 但 80 变黑 (−1+1=0) ✓ ｜ 整棵子树外黑高不变 ⇒ 彻底结束！',
        txt: '<strong>Case 3 · 步 3（改色恢复黑高）</strong>：60 继承原父颜色 c，40 与 80 双双涂黑！左路增加 1 黑补齐缺口，右路 80 涂黑抵消失去的黑 60，<strong>1 旋收工</strong>！'
      }
    ];
    const c1Frames = [
      {
        nodes: [
          { id: 'P', label: '40', col: 'P', x: 200, y: 46, note: '父 P (色 c)' },
          { id: 'G', label: 'T₁', col: 'T', x: 104, y: 152, note: '缺 1 黑!', noteBad: true, ring: 'hot' },
          { id: 'S', label: '60', col: 'B', x: 356, y: 122, note: '黑兄 S' },
          { id: 'L', label: '50', col: 'R', x: 274, y: 196, note: '近侄红 (内侧)', notePos: 'left', ring: 'hot' },
          { id: 'T2', label: 'T₂', col: 'T', x: 228, y: 276, note: 'bh=h' },
          { id: 'T3', label: 'T₃', col: 'T', x: 320, y: 276, note: 'bh=h', ring: 'hot' },
          { id: 'T4', label: 'T₄', col: 'T', x: 444, y: 204, note: '黑远侄' }
        ],
        edges: [['P', 'G', 'hot'], ['P', 'S'], ['S', 'L', 'hot'], ['S', 'T4'], ['L', 'T2'], ['L', 'T3', 'cut']],
        inv: '问题：红侄 50 在内侧，直接左旋 40 会把 50 交接给 40 右手，仍无法补平黑高！需先对 60 右旋转到外侧。',
        txt: '<strong>Case 1 · 步 1（近侄红）</strong>：只有内侧近侄 50 是红的。先对兄弟 <strong>60 右旋</strong>并互换 50/60 颜色，把它化归成 Case 3！'
      },
      {
        nodes: [
          { id: 'P', label: '40', col: 'P', x: 200, y: 46, note: '父 P (色 c)' },
          { id: 'G', label: 'T₁', col: 'T', x: 104, y: 152, note: '仍缺 1 黑', noteBad: true },
          { id: 'L', label: '50', col: 'B', x: 328, y: 122, note: '50 升黑兄!', ring: 'ok' },
          { id: 'T2', label: 'T₂', col: 'T', x: 254, y: 222, note: 'bh=h' },
          { id: 'S', label: '60', col: 'R', x: 416, y: 198, note: '60 变红远侄!', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 374, y: 278, note: '交接给 60 左手!' },
          { id: 'T4', label: 'T₄', col: 'T', x: 462, y: 278, note: 'bh=h' }
        ],
        edges: [['P', 'G'], ['P', 'L'], ['L', 'T2'], ['L', 'S', 'hot'], ['S', 'T3', 'hot'], ['S', 'T4']],
        inv: '右侧黑高丝毫未变 ✓ ｜ 看现在的 50 和 60：已经 100% 变成了 Case 3（远侄红）！',
        txt: '<strong>Case 1 · 步 2（第 1 旋：对 60 右旋+换色）</strong>：50 变黑接替兄弟位，60 变红退到外侧当远侄，T₃ 交接给 60 左手。接下来直接套 Case 3！'
      },
      {
        nodes: [
          { id: 'L', label: '50', col: 'B', x: 290, y: 48, note: '50 升顶' },
          { id: 'P', label: '40', col: 'P', x: 174, y: 130, note: '40 降左' },
          { id: 'S', label: '60', col: 'R', x: 416, y: 130, note: '60 在右' },
          { id: 'G', label: 'T₁', col: 'T', x: 108, y: 230, note: 'bh=h−1' },
          { id: 'T2', label: 'T₂', col: 'T', x: 236, y: 230, note: '交接给 40 右手!', ring: 'hot' },
          { id: 'T3', label: 'T₃', col: 'T', x: 368, y: 230, note: 'bh=h' },
          { id: 'T4', label: 'T₄', col: 'T', x: 466, y: 230, note: 'bh=h' }
        ],
        edges: [['L', 'P'], ['L', 'S'], ['P', 'G'], ['P', 'T2', 'hot'], ['S', 'T3'], ['S', 'T4']],
        inv: '中序：T₁ < 40 < T₂ < 50 < T₃ < 60 < T₄ ✓',
        txt: '<strong>Case 1 · 步 3（第 2 旋：对 40 左旋）</strong>：50 升顶、40 下沉护住 T₁，T₂ 交接给 40 右手。'
      },
      {
        nodes: [
          { id: 'L', label: '50', col: 'P', x: 290, y: 48, note: '承父原色 c', ring: 'ok' },
          { id: 'P', label: '40', col: 'B', x: 174, y: 130, note: '染黑 (+1 黑)', ring: 'ok' },
          { id: 'S', label: '60', col: 'B', x: 416, y: 130, note: '染黑 (平账)', ring: 'ok' },
          { id: 'G', label: 'T₁', col: 'T', x: 108, y: 230, note: '补齐 ✓' },
          { id: 'T2', label: 'T₂', col: 'T', x: 236, y: 230, note: '平账 ✓' },
          { id: 'T3', label: 'T₃', col: 'T', x: 368, y: 230, note: '平账 ✓' },
          { id: 'T4', label: 'T₄', col: 'T', x: 466, y: 230, note: '平账 ✓' }
        ],
        edges: [['L', 'P'], ['L', 'S'], ['P', 'G'], ['P', 'T2'], ['S', 'T3'], ['S', 'T4']],
        inv: '四路黑高全部还原 ✓ ｜ 中序完全守恒 ✓ ｜ 共 2 次旋转彻底终结！',
        txt: '<strong>Case 1 · 步 4（改色平账）</strong>：50 承父色 c，40 与 60 双双染黑，缺口彻底填平，绝不向上传递！'
      }
    ];
    const fs = isC3 ? c3Frames : c1Frames;
    const st = Math.min(state.s11Step, fs.length - 1);
    const f = fs[st];
    $('#storyEyebrow').textContent = '父节点涂黑补左路、红侄涂黑补右路——这就是借键一定平账的秘密';
    if (!$('#s11Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s11Svg" viewBox="0 0 540 332" role="img"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">补缺 ①：兄弟有红侄（向富裕兄弟借键）</h2>` +
        `<p class="promptText">灰色圆点表示父结点 P 保持原本颜色 c（可红可黑）。切换两种红侄位置，慢步核对每一路黑高。</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-c11="case3" aria-pressed="${state.s11Case === 'case3'}">远侄红 (Case 3 · 1 旋)</button>` +
        `<button class="pillBtn isOrange" data-c11="case1" aria-pressed="${state.s11Case === 'case1'}">近侄红 (Case 1 · 2 旋)</button>` +
        `</div>` +
        `<div id="s11Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s11Back">← 上一步</button><button class="sketchBtn" id="s11Go"></button></div>` +
        `<div class="formulaReveal" id="s11Txt"></div>` +
        `<div class="invStrip" id="s11Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-c11]').forEach(b => {
        b.onclick = () => { state.s11Case = b.dataset.c11; state.s11Step = 0; renderS11(); };
      });
      $('#s11Back').onclick = () => { state.s11Step = Math.max(0, state.s11Step - 1); renderS11(); };
      $('#s11Go').onclick = () => {
        const len = state.s11Case === 'case3' ? 3 : 4;
        state.s11Step = (state.s11Step + 1) % len;
        renderS11();
      };
    }
    mount.querySelectorAll('[data-c11]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c11 === state.s11Case)));
    renderDiagramSvg($('#s11Svg'), f);
    $('#s11Dots').innerHTML = microDotsHtml(st, fs.length);
    $('#s11Back').disabled = st === 0;
    $('#s11Go').textContent = st < fs.length - 1 ? '下一步慢放' : '重播';
    $('#s11Txt').className = 'formulaReveal' + (st === fs.length - 1 ? ' isOk' : '');
    $('#s11Txt').innerHTML = f.txt;
    $('#s11Inv').textContent = f.inv;
  }

  // 屏 12：补缺 ② —— 兄弟两侄全黑（借不到只能合并：Case 2 父红吸收 vs Case 5 全黑上传）
  function renderS12() {
    const isC2 = state.s12Case === 'case2';
    const c2Frames = [
      {
        nodes: [
          { id: 'P', label: '40', col: 'R', x: 260, y: 54, note: '红父 P (有退路!)', ring: 'ok' },
          { id: 'G', label: 'T₁', col: 'T', x: 146, y: 162, note: '缺 1 黑 (h−1)!', noteBad: true, ring: 'hot' },
          { id: 'S', label: '60', col: 'B', x: 374, y: 142, note: '黑兄 (两侄皆黑)' },
          { id: 'L', label: 'T₂', col: 'T', x: 312, y: 244, note: 'bh=h' },
          { id: 'R', label: 'T₃', col: 'T', x: 436, y: 244, note: 'bh=h' }
        ],
        edges: [['P', 'G', 'hot'], ['P', 'S'], ['S', 'L'], ['S', 'R']],
        inv: '左路总黑 = h−1；右路总黑 = h+1（相差 1 黑，且兄弟 60 无红侄可借）',
        txt: '<strong>Case 2 · 步 1（借不到）</strong>：兄弟 60 两个孩子都是黑的（B 树里的 1-Key 兄弟），借不出键！只能让左右两路先拉平。'
      },
      {
        nodes: [
          { id: 'P', label: '40', col: 'R', x: 260, y: 54, note: '红父 P' },
          { id: 'G', label: 'T₁', col: 'T', x: 146, y: 162, note: 'bh=h−1' },
          { id: 'S', label: '60', col: 'R', x: 374, y: 142, note: '兄染红 (−1 黑!)', ring: 'hot' },
          { id: 'L', label: 'T₂', col: 'T', x: 312, y: 244, note: 'bh=h' },
          { id: 'R', label: 'T₃', col: 'T', x: 436, y: 244, note: 'bh=h' }
        ],
        edges: [['P', 'G'], ['P', 'S', 'hot'], ['S', 'L'], ['S', 'R']],
        inv: '先把兄弟 60 染红：左路和右路现在在 P 下面都少 1 黑（内部已拉平！）',
        txt: '<strong>Case 2 · 步 2（兄弟染红拉平）</strong>：把兄弟 60 涂红，让右路也主动少 1 黑——两兄弟重新齐平了，但整棵 P 子树对外少 1 黑（且 P-S 暂时红红）。'
      },
      {
        nodes: [
          { id: 'P', label: '40', col: 'B', x: 260, y: 54, note: '父染黑 (+1 补齐!)', ring: 'ok' },
          { id: 'G', label: 'T₁', col: 'T', x: 146, y: 162, note: '总黑恢复 ✓' },
          { id: 'S', label: '60', col: 'R', x: 374, y: 142, note: '合并进 P 组 ✓' },
          { id: 'L', label: 'T₂', col: 'T', x: 312, y: 244, note: '总黑恢复 ✓' },
          { id: 'R', label: 'T₃', col: 'T', x: 436, y: 244, note: '总黑恢复 ✓' }
        ],
        edges: [['P', 'G'], ['P', 'S'], ['S', 'L'], ['S', 'R']],
        inv: '父 40 涂黑：左路 +1 黑、右路 +1 黑，红红冲突一并消除，0 次旋转彻底收工 ✓',
        txt: '<strong>Case 2 · 步 3（红父涂黑吸收）</strong>：因为父 40 本来是红的，把它涂黑就同时给左右两路都 <strong>+1 黑</strong>！0 次旋转直接结束！'
      }
    ];
    const c5Frames = [
      {
        nodes: [
          { id: 'P', label: '40', col: 'B', x: 260, y: 54, note: '黑父 P (没法再黑!)', ring: 'hot' },
          { id: 'G', label: 'T₁', col: 'T', x: 146, y: 162, note: '缺 1 黑 (h−1)!', noteBad: true, ring: 'hot' },
          { id: 'S', label: '60', col: 'B', x: 374, y: 142, note: '黑兄 (两侄皆黑)' },
          { id: 'L', label: 'T₂', col: 'T', x: 312, y: 244, note: 'bh=h' },
          { id: 'R', label: 'T₃', col: 'T', x: 436, y: 244, note: 'bh=h' }
        ],
        edges: [['P', 'G', 'hot'], ['P', 'S'], ['S', 'L'], ['S', 'R']],
        inv: '父 40、兄 60、两侄全是黑的（B 树里父与兄均只有 1-Key）',
        txt: '<strong>Case 5 · 步 1（全黑局面）</strong>：兄弟 60 无红侄可借，而且父亲 40 自己已经是黑的，没法像 Case 2 那样靠“涂黑父”来吸收！'
      },
      {
        nodes: [
          { id: 'P', label: '40', col: 'B', x: 260, y: 54, note: '整棵 P 缺 1 黑 ↑', noteBad: true, ring: 'hot' },
          { id: 'G', label: 'T₁', col: 'T', x: 146, y: 162, note: '内部齐平 ✓' },
          { id: 'S', label: '60', col: 'R', x: 374, y: 142, note: '兄染红 (−1 黑)', ring: 'ok' },
          { id: 'L', label: 'T₂', col: 'T', x: 312, y: 244, note: '内部齐平 ✓' },
          { id: 'R', label: 'T₃', col: 'T', x: 436, y: 244, note: '内部齐平 ✓' }
        ],
        edges: [['P', 'G'], ['P', 'S'], ['S', 'L'], ['S', 'R']],
        inv: '内部左右都等于 h（已拉平 ✓），但整棵以 40 为根的子树比原来少了 1 黑 → 交给 40 的父结点继续修！',
        txt: '<strong>Case 5 · 步 2（0 旋上传）</strong>：还是把兄弟 60 染红，先保证 40 内部合法；然后把“缺 1 黑”记在 40 头上往上传一层（如果传到整树根就直接结束，整树黑高减 1）。<strong>全程 0 次旋转！</strong>'
      }
    ];
    const fs = isC2 ? c2Frames : c5Frames;
    const st = Math.min(state.s12Step, fs.length - 1);
    const f = fs[st];
    $('#storyEyebrow').textContent = '兄弟染红 = 主动让右路降 1 黑来对齐左路；父红就当场吸收，父黑就 0 旋上传';
    if (!$('#s12Svg')) {
      mount.innerHTML =
        `<div class="leanStage">` +
        `<div class="leanViz"><svg id="s12Svg" viewBox="0 0 540 295" role="img"></svg></div>` +
        `<div class="leanCopy">` +
        `<h2 class="storyTitle">补缺 ②：兄弟两侄全黑（合并：0 旋转）</h2>` +
        `<p class="promptText">借不到键就只能把兄弟染红对齐黑高。唯一区别看父亲是不是红的。</p>` +
        `<div class="leanCtrl">` +
        `<button class="pillBtn" data-c12="case2">父是红 (Case 2 · 吸收结束)</button>` +
        `<button class="pillBtn isOrange" data-c12="case5">父也黑 (Case 5 · 0 旋上传)</button>` +
        `</div>` +
        `<div id="s12Dots"></div>` +
        `<div class="leanCtrl"><button type="button" class="back" id="s12Back">← 上一步</button><button class="sketchBtn" id="s12Go"></button></div>` +
        `<div class="formulaReveal" id="s12Txt"></div>` +
        `<div class="invStrip" id="s12Inv"></div>` +
        `</div></div>`;
      mount.querySelectorAll('[data-c12]').forEach(b => {
        b.onclick = () => { state.s12Case = b.dataset.c12; state.s12Step = 0; renderS12(); };
      });
      $('#s12Back').onclick = () => { state.s12Step = Math.max(0, state.s12Step - 1); renderS12(); };
      $('#s12Go').onclick = () => {
        const len = state.s12Case === 'case2' ? 3 : 2;
        state.s12Step = (state.s12Step + 1) % len;
        renderS12();
      };
    }
    mount.querySelectorAll('[data-c12]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c12 === state.s12Case)));
    renderDiagramSvg($('#s12Svg'), f);
    $('#s12Dots').innerHTML = microDotsHtml(st, fs.length);
    $('#s12Back').disabled = st === 0;
    $('#s12Go').textContent = st < fs.length - 1 ? '下一步慢放' : '重播';
    $('#s12Txt').className = 'formulaReveal' + (st === fs.length - 1 && isC2 ? ' isOk' : '');
    $('#s12Txt').innerHTML = f.txt;
    $('#s12Inv').textContent = f.inv;
  }

  // 屏 13：补缺 ③ —— 兄弟自己是红（Case 4 两阶段 4 步慢放 + 同步 B 树揭秘）
  function renderS13() {
    const frames = [
      {
        nodes: [
          { id: 'P', label: '40', col: 'B', x: 196, y: 50, note: '黑父 40' },
          { id: 'G', label: 'T₁', col: 'T', x: 104, y: 158, note: '缺 1 黑!', noteBad: true, ring: 'hot' },
          { id: 'S', label: '60', col: 'R', x: 344, y: 128, note: '兄弟 60 是红的!', ring: 'hot' },
          { id: 'L', label: '50', col: 'B', x: 266, y: 214, note: '真正相邻黑兄', ring: 'hot' },
          { id: 'R', label: '80', col: 'B', x: 422, y: 214, note: 'bh=h' }
        ],
        edges: [['P', 'G', 'hot'], ['P', 'S', 'hot'], ['S', 'L', 'cut'], ['S', 'R']],
        b4: { id: 1, keys: [40, 60], children: [{ id: 2, keys: ['T₁(缺)'], children: [] }, { id: 3, keys: [50], children: [] }, { id: 4, keys: [80], children: [] }] },
        txt: '<strong>Case 4 · 步 1（为何不能直接借/合）</strong>：看右图 B 树！红点 60 跟父 40 原本就在同一个 B 树结点里，T₁ 真正紧挨着的兄弟是 <strong>50</strong>！'
      },
      {
        nodes: [
          { id: 'S', label: '60', col: 'R', x: 300, y: 50, note: '60 升顶' },
          { id: 'P', label: '40', col: 'B', x: 184, y: 132, note: '40 降左' },
          { id: 'R', label: '80', col: 'B', x: 420, y: 132 },
          { id: 'G', label: 'T₁', col: 'T', x: 112, y: 228, note: '缺 1 黑', noteBad: true },
          { id: 'L', label: '50', col: 'B', x: 256, y: 228, note: '50 挂到 40 右手!', ring: 'hot' }
        ],
        edges: [['S', 'P'], ['S', 'R'], ['P', 'G'], ['P', 'L', 'hot']],
        b4: { id: 1, keys: [40, 60], children: [{ id: 2, keys: ['T₁(缺)'], children: [] }, { id: 3, keys: [50], children: [] }, { id: 4, keys: [80], children: [] }] },
        txt: '<strong>Case 4 · 步 2（对 40 左旋）</strong>：让 60 上去、40 下来，原本在 60 左手的 <strong>50 顺理成章变成 T₁ 的直接右兄弟</strong>！'
      },
      {
        nodes: [
          { id: 'S', label: '60', col: 'B', x: 300, y: 50, note: '60 染黑', ring: 'ok' },
          { id: 'P', label: '40', col: 'R', x: 184, y: 132, note: '40 染红 (父变红)', ring: 'ok' },
          { id: 'R', label: '80', col: 'B', x: 420, y: 132 },
          { id: 'G', label: 'T₁', col: 'T', x: 112, y: 228, note: '缺 1 黑', noteBad: true },
          { id: 'L', label: '50', col: 'B', x: 256, y: 228, note: '新黑兄 50!' }
        ],
        edges: [['S', 'P'], ['S', 'R'], ['P', 'G'], ['P', 'L']],
        b4: { id: 1, keys: [40, 60], children: [{ id: 2, keys: ['T₁(缺)'], children: [] }, { id: 3, keys: [50], children: [] }, { id: 4, keys: [80], children: [] }] },
        txt: '<strong>Case 4 · 步 3（互换颜色 → B 树纹丝未动）</strong>：60 染黑、40 染红——看右图 B 树，<strong>一点没变！</strong>只是换了倾斜编码，而且新父 40 变成了<strong>红色</strong>！'
      },
      {
        nodes: [
          { id: 'S', label: '60', col: 'B', x: 300, y: 50, note: '黑高完好 ✓' },
          { id: 'P', label: '40', col: 'B', x: 184, y: 132, note: 'Case 2 吸收 ✓', ring: 'ok' },
          { id: 'R', label: '80', col: 'B', x: 420, y: 132 },
          { id: 'G', label: 'T₁', col: 'T', x: 112, y: 228, note: '补齐 ✓' },
          { id: 'L', label: '50', col: 'R', x: 256, y: 228, note: '50 染红合并 ✓', notePos: 'right', ring: 'ok' }
        ],
        edges: [['S', 'P'], ['S', 'R'], ['P', 'G'], ['P', 'L']],
        b4: { id: 1, keys: [60], children: [{ id: 2, keys: [40, 50], children: [{ id: 5, keys: ['T₁✓'], children: [] }] }, { id: 4, keys: [80], children: [] }] },
        txt: '<strong>Case 4 · 步 4（立刻收尾！）</strong>：在红父 40 下面对黑兄 50：若 50 有红侄则借键（+1~2 旋结束），若无红侄则按 Case 2 吸收（+0 旋结束）→ <strong>绝不会再往上传递</strong>！'
      }
    ];
    const st = state.s13Step, f = frames[st];
    $('#storyEyebrow').textContent = 'Case 4 不是多余动作：它把“同组红兄”旋开，逼出真正的黑兄并送你一个红父';
    if (!$('#s13Rb')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">补缺 ③：兄弟是红的（Case 4 两阶段慢放）</h2>` +
        `<p class="promptText">对照右侧 4 阶 B 树，看明白为什么前 3 步其实只是在换编码、第 4 步一举收工。</p></div>` +
        `<div class="leanCtrl" style="width:auto;"><div id="s13Dots"></div><button type="button" class="back" id="s13Back">← 上一步</button><button class="sketchBtn" id="s13Go"></button></div>` +
        `</div>` +
        `<div class="dualCanvas">` +
        `<div class="leanViz"><div class="paneCap">红黑树慢动作</div><svg id="s13Rb" viewBox="0 0 500 284" role="img"></svg></div>` +
        `<div class="leanViz"><div class="paneCap">同步 4 阶 B 树（注意前 3 步完全不动！）</div><svg id="s13B4" viewBox="0 0 440 220" role="img"></svg></div>` +
        `</div>` +
        `<div class="formulaReveal" id="s13Txt"></div>` +
        `</div>`;
      $('#s13Back').onclick = () => { state.s13Step = Math.max(0, state.s13Step - 1); renderS13(); };
      $('#s13Go').onclick = () => { state.s13Step = (state.s13Step + 1) % 4; renderS13(); };
    }
    renderDiagramSvg($('#s13Rb'), f);
    drawBTree($('#s13B4'), f.b4);
    $('#s13Dots').innerHTML = microDotsHtml(st, 4);
    $('#s13Back').disabled = st === 0;
    $('#s13Go').textContent = ['① 对 40 左旋', '② 换色（60黑·40红）', '③ 红父下一次收工', '重播'][st];
    $('#s13Txt').className = 'formulaReveal' + (st === 3 ? ' isOk' : '');
    $('#s13Txt').innerHTML = f.txt;
  }

  // 屏 14：自顶向下无回溯版（预分裂 / 预合并慢步）
  function renderS14() {
    const isIns = state.s14Mode === 'ins';
    const insF = [
      { rb: mkSpec([40, 'B', [20, 'B', null, null, 141], [60, 'B', [50, 'R', null, null, 143], [80, 'R', null, null, 144], 142], 140]), focus: [142], badge: { 142: '路过满 3-Key' }, txt: '<strong>插 90（步 1）</strong>：还没走到叶，路过 60 发现它带两个红子（满 3-Key），等会儿往上返怕麻烦——现在就拆！' },
      { rb: mkSpec([40, 'B', [20, 'B', null, null, 141], [60, 'R', [50, 'B', null, null, 143], [80, 'B', null, null, 144], 142], 140]), focus: [142], badge: { 142: '顺路预分裂' }, txt: '<strong>步 2（预翻转）</strong>：原地 colorFlip！这样头顶的父结点永远不满，如果刚好撞上红父，就地转一次立刻平掉。' },
      { rb: mkSpec([40, 'B', [20, 'B', null, null, 141], [60, 'R', [50, 'B', null, null, 143], [80, 'B', null, [90, 'R', null, null, 145], 144], 142], 140]), focus: [145], badge: { 145: '直达落叶 ✓' }, txt: '<strong>步 3（零回溯收工）</strong>：落到 80 右下时，80 已经是黑的，单趟向下完成，连父指针都不用存！' }
    ];
    const delF = [
      { rb: mkSpec([40, 'B', [20, 'B', [10, 'B', null, null, 146], [30, 'B', null, null, 147], 141], [60, 'B', [50, 'B', null, null, 143], [80, 'B', null, null, 144], 142], 140]), focus: [140], badge: { 140: '根与两子全 1-Key' }, txt: '<strong>删 10（步 1）</strong>：如果一路经过单薄 1-Key，删完又要回溯。规矩：下降时确保脚下总踩着红点（多 Key）！' },
      { rb: mkSpec([40, 'B', [20, 'R', [10, 'B', null, null, 146], [30, 'B', null, null, 147], 141], [60, 'R', [50, 'B', null, null, 143], [80, 'B', null, null, 144], 142], 140]), focus: [141, 142], badge: { 141: '两子染红预合并' }, txt: '<strong>步 2（预合并）</strong>：把 40、20、60 合成大 3-Key；往下每走一步，遇 1-Key 就预先向兄弟借或合并。' },
      { rb: mkSpec([40, 'B', [20, 'B', null, [30, 'R', null, null, 147], 141], [60, 'R', [50, 'B', null, null, 143], [80, 'B', null, null, 144], 142], 140]), focus: [147], badge: { 141: '10 摘除, 零回溯 ✓' }, txt: '<strong>步 3（单趟摘叶）</strong>：走到 10 时合并 20 与 30 并顺手摘掉 10，黑高天然合法，无需回溯！' }
    ];
    const fs = isIns ? insF : delF, st = Math.min(state.s14Step, fs.length - 1), f = fs[st];
    $('#storyEyebrow').textContent = '对应课件 p48–p65：把回溯拆成下降路上的提前预案';
    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">进阶：不想回溯？下降路上提前拆、提前合</h2>` +
      `<p class="promptText">插入遇 3-Key 提前分裂，删除遇 1-Key 提前借/合并，单趟到达叶结点。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      `<button class="pillBtn" data-m14="ins" aria-pressed="${isIns}">无回溯插入</button>` +
      `<button class="pillBtn" data-m14="del" aria-pressed="${!isIns}">无回溯删除</button>` +
      `<button type="button" class="back" id="s14Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s14Go">${st < fs.length - 1 ? `下一步 (${st + 1}/${fs.length})` : '重播'}</button>` +
      `</div></div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz"><div class="paneCap">红黑树</div><svg id="s14Rb" viewBox="0 0 500 220" role="img"></svg></div>` +
      `<div class="leanViz"><div class="paneCap">同步 4 阶 B 树</div><svg id="s14B4" viewBox="0 0 460 220" role="img"></svg></div>` +
      `</div>` +
      `<div class="formulaReveal ${st === fs.length - 1 ? 'isOk' : ''}">${f.txt}</div>` +
      `</div>`;
    const c = new BinaryTreeCanvas($('#s14Rb'));
    c.draw(f.rb, { focusIds: f.focus, badges: f.badge });
    drawBTree($('#s14B4'), rbToB4(f.rb));
    mount.querySelectorAll('[data-m14]').forEach(b => { b.onclick = () => { state.s14Mode = b.dataset.m14; state.s14Step = 0; renderS14(); }; });
    $('#s14Back').onclick = () => { state.s14Step = Math.max(0, state.s14Step - 1); renderS14(); };
    $('#s14Go').onclick = () => { state.s14Step = (state.s14Step + 1) % fs.length; renderS14(); };
  }

  /* ------------------------------------------------------------------------
     第四段：10,000 步实测 + 三屏生动视觉证明（屏 15–18）
     ------------------------------------------------------------------------ */
  // 屏 15：真实同序列 10 → 100 → 1,000 → 10,000 次插删（红黑树 vs AVL 树一镜压缩实测！）
  let benchChart = null;
  function renderS15() {
    const data = getBenchData();
    const lim = state.s15Limit;
    const pts = data.points.filter(p => p.x <= lim);
    const maxY = Math.max(4, ...pts.map(p => Math.max(p.avlRot, p.rbRot)));
    const shownRows = data.rows.filter(r => r.step <= lim);

    $('#storyEyebrow').textContent = '真代码同序列实测：点右上方档位把操作拉到 10,000 次，看黑线与橙线越拉越开';
    if (!$('#s15GraphWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">10,000 次同序列实测：红黑树真的转得更少吗？</h2>` +
        `<p class="promptText">同一条随机混合插删序列，实时运行真实 AVL 树（黑线）与真实红黑树（橙线），比累计旋转总数。</p></div>` +
        `<div class="trials" id="s15Tiers">` +
        `<button data-t="10">10 次</button><button data-t="100">100 次</button><button data-t="1000">1,000 次</button><button data-t="10000">10,000 次</button>` +
        `</div></div>` +
        `<div class="expKey"><span class="keyLine">AVL 累计旋转数</span><span class="keyLine orange">红黑树累计旋转数</span></div>` +
        `<div class="graph" id="s15GraphWrap" style="height:172px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;" title="小屏可左右滑动查看完整数据"><table class="cleanTable"><thead><tr><th>总操作数</th><th>结点 n</th><th>AVL / 红黑高</th><th>AVL 累计旋</th><th>红黑累计旋</th><th>单次插入峰值</th><th>单次删除峰值</th></tr></thead><tbody id="s15Tbody"></tbody></table></div>` +
        `</div>`;
      benchChart = new ZoomChart($('#s15GraphWrap'));
      mount.querySelectorAll('[data-t]').forEach(b => {
        b.onclick = () => { state.s15Limit = Number(b.dataset.t); renderS15(); };
      });
    }
    mount.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.t) === lim)));
    benchChart.render({
      mode: 'step',
      xMin: 0, xMax: lim, yMax: maxY * 1.12,
      xLabel: '混合插删操作次数',
      series: pts.map(p => ({
        x: p.x, actual: p.avlRot, amort: p.rbRot,
        tipHtml: `第 ${p.x} 步 (n=${p.n}) · AVL 旋转 <b>${p.avlRot}</b> 次 · 红黑旋转 <b>${p.rbRot}</b> 次`
      }))
    });
    $('#s15Tbody').innerHTML = shownRows.map(r =>
      `<tr><td>${r.step.toLocaleString('zh-CN')}</td><td>${r.n.toLocaleString('zh-CN')}</td><td>${r.avlH} / ${r.rbH}</td><td>${r.avlRots.toLocaleString('zh-CN')}</td><td class="hi">${r.rbRots.toLocaleString('zh-CN')}</td><td>${r.avlInsMax} / <b style="color:var(--copper)">${r.rbInsMax}</b></td><td>${r.avlDelMax} / <b style="color:var(--copper)">${r.rbDelMax}</b></td></tr>`
    ).join('');
  }

  // 屏 16：视觉证明 ① —— 抽红点证 h ≤ 2 log₂(n + 1)
  function renderS16() {
    const st = state.s16Step;
    const msgs = [
      '这棵树每条路都有 3 个黑点（bh = 3），右路红黑交替拉到了 6 层。点一下开始两步视觉证明！',
      '<strong>第 1 步（抽掉红点）</strong>：因为每条路都至少有 bh 个黑点，剩下的黑树必然铺满前 bh 层满二叉树 → <strong>n ≥ 2<sup>bh</sup> − 1 ⇒ bh ≤ log<sub>2</sub>(n+1)</strong>。',
      '<strong>第 2 步（插回红点）</strong>：红点不能相邻，每 1 个黑点后最多跟 1 个红点 → <strong>总高 h ≤ 2·bh ≤ 2 log₂(n+1)</strong>，最坏严格 O(log n)！'
    ];
    $('#storyEyebrow').textContent = '两步画图证明红黑树高度必为 O(log n)，不用死背归纳式';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s16Svg" viewBox="0 0 580 310" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ①：高度为何必 ≤ 2 log₂(n + 1)？</h2>` +
      `<p class="promptText">把任意红黑树分两步拆开：先抽掉红点数满黑树，再把红点塞回间隔。</p>` +
      microDotsHtml(st, 3) +
      `<div class="leanCtrl"><button type="button" class="back" id="s16Back"${st === 0 ? ' disabled' : ''}>← 上一步</button><button class="sketchBtn" id="s16Btn">${st === 0 ? '① 抽掉红点，数满黑树' : st === 1 ? '② 把红点插回间隔' : '重播'}</button></div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">${msgs[st]}</div>` +
      `</div></div>`;
    $('#s16Svg').innerHTML = drawHeightProofSvg(st);
    $('#s16Back').onclick = () => { state.s16Step = Math.max(0, state.s16Step - 1); renderS16(); };
    $('#s16Btn').onclick = () => { state.s16Step = (state.s16Step + 1) % 3; renderS16(); };
  }

  // 屏 17：视觉证明 ② —— 状态分流终结图证「插 ≤ 2 旋、删 ≤ 3 旋」
  function renderS17() {
    const isIns = state.s17Kind === 'ins', sim = state.s17Sim;
    const msgs = isIns
      ? [
          '看左边分流图：向上循环的那条路旋转数是 0；凡是旋转的分支全直通绿色「结束」。',
          '<strong>循环环（仅改色，0 旋）</strong>：叔叔红时翻转颜色并上传——哪怕传到根，旋转次数仍是 <strong>0</strong>！',
          '<strong>终结支（转完即停）</strong>：一旦撞上黑叔，最多转 2 次（LR）根变黑立即结束 → <strong>插入旋转严格 ≤ 2 次</strong>！'
        ]
      : [
          '删除同理：上传循环全程 0 旋转，真正动指针的分支走完立刻退出，印证屏 15 实测的「单次删除峰值 ≤ 3 旋」！',
          '<strong>循环环（Case 5 全黑，0 旋）</strong>：仅把兄弟染红上传缺口，哪怕传 O(log n) 层，旋转仍是 <strong>0</strong>！',
          '<strong>终结支（最多 1 + 2 = 3 旋）</strong>：遇红兄先转 1 次化归父红，再借键最多转 2 次当场补平 → <strong>删除旋转严格 ≤ 3 次</strong>！'
        ];
    $('#storyEyebrow').textContent = '回扣屏 15 实测数据：这就是为什么 1 万次插删里红黑树旋转比 AVL 少得多';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s17Svg" viewBox="0 0 580 290" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ②：为何旋转永远是 O(1) 次？</h2>` +
      `<p class="promptText">把前面所有 Case 画成一张状态分流图，一眼看穿“改色可传一路，旋转封死常数”。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-k17="ins" aria-pressed="${isIns}">插入（≤ 2 旋）</button>` +
      `<button class="pillBtn isOrange" data-k17="del" aria-pressed="${!isIns}">删除（≤ 3 旋）</button>` +
      `<button class="sketchBtn" id="s17Step">${sim === 0 ? '① 看 0 旋上传环' : sim === 1 ? '② 看旋转终结支' : '重置'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${sim === 2 ? 'isOk' : ''}">${msgs[sim]}</div>` +
      `</div></div>`;
    $('#s17Svg').innerHTML = drawRotProofSvg(state.s17Kind, sim);
    mount.querySelectorAll('[data-k17]').forEach(b => { b.onclick = () => { state.s17Kind = b.dataset.k17; state.s17Sim = 0; renderS17(); }; });
    $('#s17Step').onclick = () => { state.s17Sim = (state.s17Sim + 1) % 3; renderS17(); };
  }

  // 屏 18：证明 ③ —— 升序 O(n) 零修复建树（丝滑拖动 n 原地刷新！）
  function renderS18() {
    $('#storyEyebrow').textContent = '连续拖动 n，观察为什么只把最底残缺层染红就天然合法，随后进自由沙盒实操';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s18Svg" viewBox="0 0 560 300" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ③：有序数组 O(n) 零修复建树</h2>` +
      `<p class="promptText">把有序序列二分建满树：<b>上层全满涂黑，最底残缺层全涂红</b>，不用任何旋转，天然满足全部 5 条性质！</p>` +
      `<label class="leanSlider">有序元素 n <input type="range" id="s18N" min="3" max="15" step="1" value="${state.s18N}"><b id="s18Val">${state.s18N}</b></label>` +
      `<div class="formulaReveal isOk" id="s18Rev"></div>` +
      `<details class="cornerNote"><summary>区间删除 [L, R] 如何从 B 树迁移到红黑树？</summary><div class="noteBody">沿 L 与 R 两条边界路径建拉链：夹在中间的黑根子树整棵 O(1) 摘除，再对边界残缺 2-3-4 组做局部 O(1) 旋转染色修复，理论结构操作 O(log n) 与删数 k 无关。（注：下一屏沙盒采用中序过滤 + O(n) 批量重编码演示删除后的合法结果，便于实时观察结构。）</div></details>` +
      `</div></div>`;

    const c = new BinaryTreeCanvas($('#s18Svg'));
    function updateS18() {
      const n = state.s18N;
      $('#s18Val').textContent = n;
      const keys = Array.from({ length: n }, (_, i) => (i + 1) * 10);
      const t = buildBulkRB(keys);
      const aud = auditRB(t);
      const fullL = Math.floor(Math.log2(n + 1));
      const extra = n - (Math.pow(2, fullL) - 1);
      c.draw(t);
      $('#s18Rev').innerHTML = extra === 0
        ? `n = ${n} 刚好铺满前 ${fullL} 层全黑（0 红点），<strong>bh = ${aud.bh}，5 条红黑性质 + BST 有序（6/6 审计全通过）</strong>！`
        : `前 ${fullL} 层铺满黑点（bh = ${aud.bh}），多出的 <strong>${extra}</strong> 个底叶全染红且互不相邻 → <strong>0 旋转 O(n) 建树完成（6/6 审计全通过）</strong>！`;
    }
    updateS18();
    $('#s18N').addEventListener('input', e => { state.s18N = Number(e.target.value); updateS18(); });
  }

  /* ========================================================================
     五、自由沙盒与 6 项审计
     ======================================================================== */
  const sbRbCanvas = new BinaryTreeCanvas($('#sbRbSvg'));
  function pushHist() {
    state.sbHist.push(cloneTree(state.sbRoot));
    if (state.sbHist.length > 30) state.sbHist.shift();
  }

  function renderSandbox(msg, isErr = false) {
    $('#sbRbWrap').hidden = state.sbView === 'b4';
    $('#sbB4Wrap').hidden = state.sbView === 'rb';
    $('#sbCanvasArea').style.gridTemplateColumns = state.sbView === 'dual' ? '' : 'minmax(0, 1fr)';

    const aud = auditRB(state.sbRoot);
    $('#sbRbCap').textContent = `红黑树（n = ${aud.count}，树高 h = ${aud.maxH}，黑高 bh = ${aud.bh}）`;
    sbRbCanvas.draw(state.sbRoot, {
      pickAll: true, focusIds: state.sbFocus,
      onNodeClick: (id, nd) => {
        state.sbSel = nd.key; state.sbFocus = [id]; $('#sbKey').value = nd.key;
        renderSandbox(`已选中结点 ${nd.key}（${nd.rbColor === 'R' ? '红' : '黑'}）`);
      }
    });
    drawBTree($('#sbB4Svg'), rbToB4(state.sbRoot), { focusKeys: state.sbSel !== null ? [state.sbSel] : [] });
    renderAudit($('#auditBook'), aud.checks);
    $('#sbUndo').disabled = state.sbHist.length === 0;
    if (msg !== undefined) {
      const mEl = $('#sbMsg'); mEl.textContent = msg; mEl.classList.toggle('err', isErr);
    }
  }

  function setMode(m) {
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') { mount.innerHTML = ''; renderScreen(); }
    else { renderSandbox(); shell.updateProgress('sandbox', state.screen); }
  }

  const shell = window.SiteShell.mountChapter({
    id: '04', shortTitle: '红黑树', screens: SCREENS, onModeChange: setMode,
    onGoto: i => { state.screen = Math.max(0, Math.min(SCREENS.length - 1, i)); setMode('story'); },
    onRestart: () => {
      state.screen = 0; state.s1Step = 0; state.s3Folded = false;
      state.s4Pick = 30; state.s5Color = 'none'; state.s6Step = 0;
      state.s7Step = 0; state.s8Step = 0; state.s9Step = 0;
      state.s10Case = 'twoChild'; state.s10Step = 0;
      state.s11Case = 'case3'; state.s11Step = 0;
      state.s12Case = 'case2'; state.s12Step = 0;
      state.s13Step = 0; state.s14Mode = 'ins'; state.s14Step = 0;
      state.s15Limit = 100; state.s16Step = 0;
      state.s17Kind = 'ins'; state.s17Sim = 0; state.s18N = 10;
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

  document.querySelectorAll('[data-view]').forEach(b => {
    b.onclick = () => {
      state.sbView = b.dataset.view;
      document.querySelectorAll('[data-view]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.view === state.sbView)));
      renderSandbox();
    };
  });
  document.querySelectorAll('[data-eng]').forEach(b => {
    b.onclick = () => {
      state.sbEng = b.dataset.eng;
      document.querySelectorAll('[data-eng]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.eng === state.sbEng)));
      renderSandbox(`已切换为「${state.sbEng === 'std' ? '标准自底向上' : '自顶向下无回溯'}」引擎。`);
    };
  });
  function parseStrictInt(rawStr, min = -999, max = 9999) {
    const s = String(rawStr ?? '').trim();
    if (!/^-?\d+$/.test(s)) return { ok: false, err: '请输入有效整数（不支持小数或科学计数法）。' };
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      return { ok: false, err: `请输入 ${min} 到 ${max} 之间的整数。` };
    }
    return { ok: true, val: n };
  }

  $('#sbIns').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    pushHist();
    const res = state.sbEng === 'td' ? rbInsertTD(state.sbRoot, k) : rbInsertStd(state.sbRoot, k);
    state.sbRoot = res.root; state.sbSel = k; state.sbFocus = [];
    renderSandbox(res.changed ? `已插入 ${k}，6 项红黑性质已自动恢复。` : `${k} 已存在。`, !res.changed);
  };
  $('#sbDel').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    pushHist();
    const res = rbDeleteStd(state.sbRoot, k);
    state.sbRoot = res.root; state.sbSel = null; state.sbFocus = [];
    renderSandbox(res.changed ? `已删除 ${k} 并修复黑高（旋转 ${res.rots} 次）。` : `未找到键值 ${k}。`, !res.changed);
  };
  $('#sbFind').onclick = () => {
    const p = parseStrictInt($('#sbKey').value);
    if (!p.ok) return renderSandbox(p.err, true);
    const k = p.val;
    let cur = state.sbRoot, hit = false; const path = [];
    while (cur) { path.push(cur.id); if (k === cur.key) { hit = true; break; } cur = k < cur.key ? cur.left : cur.right; }
    state.sbFocus = path; state.sbSel = hit ? k : null;
    renderSandbox(hit ? `命中 ${k}，沿路径比较 ${path.length} 次。` : `未找到 ${k}，比较 ${path.length} 次停于 NIL。`, !hit);
  };
  $('#sbRangeDel').onclick = () => {
    const pL = parseStrictInt($('#sbL').value), pR = parseStrictInt($('#sbR').value);
    if (!pL.ok || !pR.ok || pL.val > pR.val) return renderSandbox('请输入合法整数区间 L ≤ R（-999 ~ 9999）。', true);
    const l = pL.val, r = pR.val;
    pushHist();
    const kept = [];
    (function io(nd) { if (!nd) return; io(nd.left); if (nd.key < l || nd.key > r) kept.push(nd.key); io(nd.right); })(state.sbRoot);
    const beforeN = auditRB(state.sbRoot).count;
    state.sbRoot = buildBulkRB(kept); state.sbSel = null; state.sbFocus = [];
    renderSandbox(`已删除 [${l}, ${r}] 内 ${beforeN - kept.length} 个键，剩余 ${kept.length} 个键重编码为合法红黑树。`);
  };
  $('#sbSlide').onclick = () => { pushHist(); state.sbRoot = makeSlideTree(); state.sbFocus = []; renderSandbox('已载入课件例树 {40, 20, 60, 30, 50, 80}。'); };
  $('#sbBulk').onclick = () => { pushHist(); state.sbRoot = buildBulkRB([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]); state.sbFocus = []; renderSandbox('已用升序序列 O(n) 直接建树（零插入修复）。'); };
  $('#sbRand').onclick = () => {
    pushHist();
    let added = 0, tries = 0;
    while (added < 5 && tries < 60) {
      tries++;
      const k = 1 + Math.floor(Math.random() * 99);
      const res = state.sbEng === 'td' ? rbInsertTD(state.sbRoot, k) : rbInsertStd(state.sbRoot, k);
      if (res.changed) { state.sbRoot = res.root; added++; }
    }
    state.sbFocus = []; renderSandbox(`已随机插入 ${added} 个新键。`);
  };
  $('#sbUndo').onclick = () => { if (state.sbHist.length) { state.sbRoot = state.sbHist.pop(); state.sbFocus = []; renderSandbox('已撤销。'); } };
  $('#sbClear').onclick = () => { pushHist(); state.sbRoot = null; state.sbFocus = []; renderSandbox('已清空。'); };

  renderScreen();
})();
