/* ==========================================================================
   InkKit Components — 100% 沿用 Astra 粗笔触手绘 + 节点飞移 + 边线实时追踪引擎
   零依赖原生 JS，挂载 window.InkKit，支持双击 file:// 离线运行，可跨算法复用。
   ========================================================================== */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const RINGS = [
    'M-3 -36C18 -37 35 -21 36 -1C37 21 21 36 0 36C-21 36 -36 21 -36 0C-36 -20 -23 -35 -3 -36Z',
    'M0 -36C21 -36 36 -21 36 0C36 21 20 37 -1 36C-23 35 -37 21 -36 -2C-35 -20 -20 -36 0 -36Z',
    'M-1 -36C20 -37 35 -22 36 -2C37 18 24 36 1 36C-21 37 -36 22 -36 0C-36 -19 -22 -35 -1 -36Z'
  ];

  const DIGIT_PATHS = {
    '0': 'M7 1C-.4 1 -1 20 6 20C13 20 14 1 7 1Z',
    '1': 'M1 6L7 1Q6.5 11 7 20',
    '2': 'M1 6C2 -1 12 -1 11 5C10 10 5 13 1 20Q6.5 19 12 19',
    '3': 'M1.2 2.3Q6 1 11 1L4.7 9C14.3 6 14.3 20 6.1 20Q2.6 20 1 17.5',
    '4': 'M7 1Q4 6 0 13L13 12.6M10 6L9.5 20',
    '5': 'M11.8 1L2.6 1.5L1.6 9.5C6 6 12 8 12 13C12 19 5 22 1 18',
    '6': 'M10 1C5 3 1 9 1 14C1 22 11 22 12 14.5C12.7 8 6 7 1.4 12.7',
    '7': 'M.5 2Q6 1 12 1L4.5 20',
    '8': 'M6 1C-2 1 .7 8 6.7 10.4C14.6 14.6 13 20 6.4 20C-.3 20 -1.7 14 6.6 10C14 5.8 12.6 1 6 1Z',
    '9': 'M11.2 7C11 -1.6 2 -1.2 1 6.2C.2 13 8.3 13 11.2 7Q11 14 5.8 20',
    '-': 'M1 10.5Q6 10 11 10.5',
    '∞': 'M6 10.5C2 5 -1 15 6 10.5C13 6 10 16 6 10.5Z'
  };

  function fmt(v, digits = 2) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    return Number(v).toLocaleString('zh-CN', { maximumFractionDigits: digits });
  }

  /** 安全设置任意 HTML 或 SVG 元素的显隐（解决 SVGElement 无 .hidden setter 问题） */
  function setHidden(el, flag) {
    if (!el) return;
    if (flag) el.setAttribute('hidden', '');
    else el.removeAttribute('hidden');
  }

  /** 手绘数字 */
  function numerals(key, x = 0, y = 0, s = 1.42) {
    const str = String(key);
    const chars = str.split('');
    if (!chars.every(c => DIGIT_PATHS[c])) {
      return `<text x="${x}" y="${y + 7}" text-anchor="middle" font-size="${(18 * s).toFixed(1)}" font-weight="600" fill="var(--ink)" stroke="none">${str}</text>`;
    }
    const autoS = chars.length >= 4
      ? Math.min(s * 0.62, (s * 2.55) / chars.length)
      : chars.length === 3 ? s * 0.78 : s;
    const step = 16.4;
    return (
      `<g class="digit" transform="translate(${x} ${y}) scale(${autoS.toFixed(3)}) translate(${(-6 - (chars.length - 1) * (step / 2)).toFixed(1)} -10.5)">` +
      chars.map((n, i) => `<path transform="translate(${(step * i).toFixed(1)} 0)" d="${DIGIT_PATHS[n]}"/>`).join('') +
      `</g>`
    );
  }

  /** 手绘节点内部图形：白底粗黑圈，焦点实心暖陶橘，度数角标放右上侧避开向下连线 */
  function figureMarkup(v, opts = {}) {
    const focus = !!opts.focus;
    const showMark = v.mark && !opts.hideMarks;
    const tag = showMark ? '<circle class="markDot" cx="26" cy="-26" r="9.5"/>' : '';
    const badge = opts.badge
      ? `<text x="0" y="-48" text-anchor="middle" font-size="18" font-weight="600" fill="var(--copper)" stroke="none">${opts.badge}</text>`
      : '';
    // 叶子结点(度0)正下方无连线，放正下方；非叶子按父边来向自适应放外侧（父在左上则放右上，否则放左上），几何零碰线
    let sub = '';
    if (opts.sub) {
      if (v.degree === 0) {
        sub = `<text class="degTag" x="0" y="54" text-anchor="middle">${opts.sub}</text>`;
      } else if (opts.subSide === 'right') {
        sub = `<text class="degTag" x="38" y="${showMark ? 16 : -22}" text-anchor="start">${opts.sub}</text>`;
      } else {
        sub = `<text class="degTag" x="-38" y="-22" text-anchor="end">${opts.sub}</text>`;
      }
    }
    return (
      `<path class="circle ${focus ? 'focusNode' : ''}" transform="rotate(${(Math.abs(v.id) * 51) % 360})" d="${RINGS[Math.abs(v.id) % 3]}"/>` +
      numerals(v.label !== undefined ? v.label : v.key, 0, 0, 1.42) +
      tag + badge + sub
    );
  }

  /** 微弯二次贝塞尔枝干 */
  function branchPath(id, x, y, a, b) {
    return `M${a.toFixed(1)} ${b.toFixed(1)}Q${((x + a) / 2 + (id % 2 ? 2.1 : -2.1)).toFixed(1)} ${((y + b) / 2).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }

  /** 森林自动无重叠排布（增加多树根间距保护，防止沙盒多根合并后圆环相碰） */
  function computeForestCoords(forest, width = 620, height = 410, opts = {}) {
    if (!forest || !forest.length) return { coords: new Map(), scale: 1, flat: [], edges: [], rootIds: [] };

    let cursor = 0;
    let maxDepth = 0;
    const raw = new Map();
    const flat = [];
    const edges = [];

    function walk(nd, depth, parentId) {
      if (depth > maxDepth) maxDepth = depth;
      flat.push({ ...nd, parentId });
      if (parentId !== null) edges.push({ from: parentId, to: nd.id });
      const ch = nd.children || [];
      if (!ch.length) {
        const x = cursor++;
        raw.set(nd.id, [x, depth]);
        return x;
      }
      const xs = ch.map(c => walk(c, depth + 1, nd.id));
      const x = (xs[0] + xs[xs.length - 1]) / 2;
      raw.set(nd.id, [x, depth]);
      return x;
    }

    const rootIds = forest.map(r => r.id);
    const usableW = opts.usableW || (width - 96);
    const usableH = opts.usableH || (height - 110);
    const centerY = opts.centerY || (height / 2 + 6);
    const coords = new Map();

    const singles = forest.filter(r => !r.children || !r.children.length);
    const multiTrees = forest.filter(r => r.children && r.children.length);

    // 情况 1：全部是单结点散根且数量 > 6，自动整齐排成多行（绝不挤成一团）
    if (multiTrees.length === 0 && forest.length > 6) {
      const flatSingles = forest.map(r => ({ ...r, parentId: null }));
      const perRow = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(forest.length * 1.9))));
      const rows = Math.ceil(forest.length / perRow);
      const stepX = Math.min(96, usableW / Math.max(1, perRow - 1));
      const stepY = rows === 1 ? 0 : Math.min(96, (height - 76) / Math.max(1, rows - 1));
      const startY = (height - (rows - 1) * stepY) / 2;
      forest.forEach((r, i) => {
        const row = Math.floor(i / perRow);
        const col = i % perRow;
        const rowCount = row === rows - 1 ? forest.length - row * perRow : perRow;
        coords.set(r.id, [
          width / 2 + (col - (rowCount - 1) / 2) * stepX,
          startY + row * stepY
        ]);
      });
      const sc = Math.max(0.36, Math.min(0.9, stepX / 92, rows > 1 ? stepY / 92 : 0.9));
      return { coords, scale: sc, flat: flatSingles, edges: [], rootIds };
    }

    // 情况 2：混合森林且散根很多（如沙盒狂插 40+ 点）：上区排布多叉树，下区整齐多行排布单结点散根
    if (forest.length > 10 && singles.length >= 6 && multiTrees.length >= 1) {
      const topH = Math.round(height * 0.54);
      const topLayout = computeForestCoords(multiTrees, width, topH, {
        usableW,
        usableH: Math.max(80, topH - 64),
        centerY: topH / 2 + 4,
        maxScale: 0.72
      });
      const botTop = topH + 14;
      const botH = height - botTop - 18;
      const perRow = Math.min(11, Math.max(7, Math.ceil(singles.length / 4)));
      const rows = Math.ceil(singles.length / perRow);
      const stepX = Math.min(68, usableW / Math.max(1, perRow - 1));
      const stepY = rows === 1 ? 0 : Math.min(50, botH / Math.max(1, rows - 1));
      const botStartY = botTop + (botH - (rows - 1) * stepY) / 2;
      const botScale = Math.max(0.32, Math.min(0.56, stepX / 88, rows > 1 ? stepY / 84 : 0.56));
      const finalScale = Math.min(topLayout.scale, botScale);

      for (const [id, pt] of topLayout.coords) coords.set(id, pt);
      singles.forEach((r, i) => {
        const row = Math.floor(i / perRow);
        const col = i % perRow;
        const rowCount = row === rows - 1 ? singles.length - row * perRow : perRow;
        coords.set(r.id, [
          width / 2 + (col - (rowCount - 1) / 2) * stepX,
          botStartY + row * stepY
        ]);
      });
      const mergedFlat = [...topLayout.flat, ...singles.map(r => ({ ...r, parentId: null }))];
      return { coords, scale: finalScale, flat: mergedFlat, edges: topLayout.edges, rootIds: [] };
    }

    // 常规单排森林排布
    const rootGap = forest.length > 1 ? 0.52 : 0;
    cursor = 0;
    raw.clear();
    flat.length = 0;
    edges.length = 0;
    maxDepth = 0;
    forest.forEach((r, idx) => {
      walk(r, 0, null);
      if (idx < forest.length - 1) cursor += rootGap;
    });
    const totalSpan = Math.max(0.01, cursor - 1);

    const dx = Math.min(118, usableW / Math.max(1, totalSpan));
    const dy = maxDepth === 0 ? 0 : Math.min(106, usableH / maxDepth);
    for (const [id, [gx, gd]] of raw) {
      coords.set(id, [
        width / 2 + (gx - totalSpan / 2) * dx,
        centerY + (gd - maxDepth / 2) * dy
      ]);
    }
    const scale = Math.max(0.34, Math.min(opts.maxScale || 0.94, dx / 96, maxDepth ? dy / 112 : 0.94));
    return { coords, scale, flat, edges, rootIds };
  }

  /* ------------------------------------------------------------------------
     1. 持久复用 DOM + 丝滑飞移 + 边线实时追踪画布 (InkKit.InkCanvas)
     ------------------------------------------------------------------------ */
  class InkCanvas {
    constructor(svgEl) {
      this.svg = svgEl;
      this.branchesG = svgEl.querySelector('.branches');
      this.knotsG = svgEl.querySelector('.knots');
      this.notesG = svgEl.querySelector('.notes');
      if (!this.branchesG) {
        svgEl.innerHTML = '<g class="branches"></g><g class="knots"></g><g class="notes" pointer-events="none"></g>';
        this.branchesG = svgEl.querySelector('.branches');
        this.knotsG = svgEl.querySelector('.knots');
        this.notesG = svgEl.querySelector('.notes');
      }
      this.rafId = 0;
      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    clear() {
      cancelAnimationFrame(this.rafId);
      this.branchesG.replaceChildren();
      this.knotsG.replaceChildren();
      this.notesG.innerHTML = '';
    }

    draw(nodes, coords, opts = {}) {
      cancelAnimationFrame(this.rafId);
      const scale = opts.scale ?? 0.92;
      const focusSet = new Set(opts.focusIds || []);
      const pickSet = opts.pickIds ? new Set(opts.pickIds) : null;
      const cutSet = new Set(opts.cutEdgeToIds || []);
      const activeEdgeSet = new Set(opts.activeEdgeToIds || []);
      const delayMap = opts.delayMap || {};
      const badges = opts.badges || {};
      const subs = opts.subs || {};
      const liveIds = new Set(nodes.map(n => n.id));

      [...this.knotsG.querySelectorAll('.part')].forEach(g => {
        if (!liveIds.has(Number(g.dataset.id))) g.remove();
      });

      this.branchesG.replaceChildren();
      this.notesG.innerHTML = '';

      if (!nodes.length) {
        this.notesG.innerHTML = `<text class="muted" text-anchor="middle" x="310" y="210">${opts.emptyText || '空堆'}</text>`;
        return;
      }

      const domMap = new Map();
      const edgeItems = [];

      // 根表虚线连接（含两行折回连接，清晰传达同属一条循环根表）
      if (opts.rootIds && opts.rootIds.length > 1 && opts.showRootLinks) {
        for (let i = 0; i < opts.rootIds.length - 1; i++) {
          const a = coords.get(opts.rootIds[i]);
          const b = coords.get(opts.rootIds[i + 1]);
          if (!a || !b) continue;
          const line = document.createElementNS(SVG_NS, 'path');
          line.setAttribute('class', 'rootLink');
          if (Math.abs(a[1] - b[1]) < 10) {
            line.setAttribute('d', `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`);
          } else {
            const midY = ((a[1] + b[1]) / 2).toFixed(1);
            line.setAttribute('d', `M${a[0].toFixed(1)} ${a[1].toFixed(1)}C${(a[0] + 45).toFixed(1)} ${midY} ${(b[0] - 45).toFixed(1)} ${midY} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`);
          }
          this.branchesG.appendChild(line);
        }
      }

      for (const v of nodes) {
        const pt = coords.get(v.id);
        if (!pt) continue;
        const [x, y] = pt;
        const isPick = opts.pickAll || (pickSet && pickSet.has(v.id));
        const isFocus = focusSet.has(v.id);

        let g = this.knotsG.querySelector(`.part[data-id="${v.id}"]`);
        const isNew = !g;
        if (!g) {
          g = document.createElementNS(SVG_NS, 'g');
          g.dataset.id = String(v.id);
          g.setAttribute('class', 'part isEntering');
          g.style.transform = `translate(${x.toFixed(1)}px, ${(y - 16).toFixed(1)}px) scale(${(scale * 0.85).toFixed(3)})`;
          this.knotsG.appendChild(g);
          void g.getBoundingClientRect();
        }
        domMap.set(v.id, g);

        // 绝不写行内 g.style.opacity，让 CSS [data-spot] 聚焦暗淡选择器完全接管！
        g.style.removeProperty('opacity');
        g.setAttribute('class',
          'part' +
          (isPick ? ' pick' : '') +
          (v.isRoot ? ' rootNode' : '') +
          (v.mark && !opts.hideMarks ? ' markNode' : '')
        );
        g.setAttribute('role', isPick ? 'button' : 'img');
        g.setAttribute('aria-label', `结点 ${v.label !== undefined ? v.label : v.key}`);
        if (isPick) g.setAttribute('tabindex', '0');
        else g.removeAttribute('tabindex');

        g.style.transitionDelay = delayMap[v.id] ? `${delayMap[v.id]}ms` : '0ms';
        g.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;

        const badge = badges[v.id] || (v.isMin && opts.showMinBadge ? 'min' : '');
        const sub = subs[v.id] || (opts.showDegree ? `度 ${v.degree}` : '');
        const pPtForSide = (v.parentId !== null && v.parentId !== undefined) ? coords.get(v.parentId) : null;
        const subSide = (pPtForSide && pPtForSide[0] < x - 8) ? 'right' : 'left';
        g.innerHTML = figureMarkup(v, { focus: isFocus, hideMarks: opts.hideMarks, badge, sub, subSide });

        g.onclick = isPick && opts.onNodeClick ? () => opts.onNodeClick(v.id) : null;
        g.onkeydown = isPick && opts.onNodeClick
          ? (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.onNodeClick(v.id); } })
          : null;

        if (v.parentId !== null && v.parentId !== undefined && coords.has(v.parentId)) {
          const edge = document.createElementNS(SVG_NS, 'path');
          if (cutSet.has(v.id)) edge.setAttribute('class', 'cutEdge');
          else if (activeEdgeSet.has(v.id)) edge.setAttribute('class', 'activeEdge');
          const pPt = coords.get(v.parentId);
          edge.setAttribute('d', branchPath(v.id, x, y, pPt[0], pPt[1]));
          this.branchesG.appendChild(edge);
          edgeItems.push([edge, v]);
        }
        if (isNew) g.style.transitionDelay = '0ms';
      }

      if (!this.reduced && edgeItems.length) {
        const until = performance.now() + 920;
        const track = () => {
          const livePos = new Map();
          for (const [id, g] of domMap) {
            const mat = new DOMMatrix(getComputedStyle(g).transform);
            livePos.set(id, [mat.e, mat.f]);
          }
          for (const [edge, v] of edgeItems) {
            const c = livePos.get(v.id);
            const p = livePos.get(v.parentId);
            if (c && p) edge.setAttribute('d', branchPath(v.id, c[0], c[1], p[0], p[1]));
          }
          if (performance.now() < until) this.rafId = requestAnimationFrame(track);
        };
        this.rafId = requestAnimationFrame(track);
      }

      // 在树上对应节点处弹出实时 "+1" 动作气泡（如 改键+1 / 剪断+1 / 级联剪+1）
      if (opts.popBadges && opts.popBadges.length) {
        for (const item of opts.popBadges) {
          const pt = item.id !== undefined ? coords.get(item.id) : [item.x, item.y];
          if (!pt) continue;
          const tx = pt[0] + (item.dx || 0);
          const ty = pt[1] + (item.dy ?? -44);
          const txt = document.createElementNS(SVG_NS, 'text');
          txt.setAttribute('class', 'popBadge');
          txt.setAttribute('x', tx.toFixed(1));
          txt.setAttribute('y', ty.toFixed(1));
          txt.setAttribute('text-anchor', 'middle');
          if (item.delay) txt.style.animationDelay = `${item.delay}ms`;
          txt.textContent = item.text;
          this.notesG.appendChild(txt);
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     2. 动画水波纹量杯组件（自动预留顶部余量，不再顶满杯口）
     ------------------------------------------------------------------------ */
  class InkVessel {
    constructor(containerEl, opts = {}) {
      this.el = containerEl;
      this.onSpot = opts.onSpot || null;
      this.minCap = opts.minCap || 6;
      this.cap = 0;
      this.levels = { gray: 0, sum: 0 };
      this.rafId = 0;
      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this._build(this.minCap);
    }

    _build(cap) {
      this.cap = cap;
      // 固定量杯物理高度（绝不越顶越高！），水位升高时动态缩放左侧刻度数轴
      const bottom = 202;
      const topY = 26;
      const usableH = bottom - topY;
      this.bottom = bottom;
      this.unitPx = usableH / cap;

      const tickStep = cap <= 6 ? 1 : cap <= 12 ? 2 : cap <= 25 ? 5 : cap <= 50 ? 10 : cap <= 100 ? 20 : Math.ceil(cap / 5 / 10) * 10;
      const ticks = [];
      for (let v = 0; v <= cap; v += tickStep) {
        const y = bottom - v * this.unitPx;
        ticks.push(`<path d="M44 ${y.toFixed(1)}h11" stroke-width="1.8"/>`);
        ticks.push(`<text x="33" y="${(y + 4.5).toFixed(1)}" fill="var(--sub)" stroke="none" font-size="13.5" text-anchor="end">${v}</text>`);
      }
      // 中间小刻度（美观精致）
      if (tickStep >= 2 && cap / tickStep <= 6) {
        const half = tickStep / 2;
        for (let v = half; v < cap; v += tickStep) {
          const y = bottom - v * this.unitPx;
          ticks.push(`<path d="M44 ${y.toFixed(1)}h6" stroke-width="1.5"/>`);
        }
      }

      const clipId = 'vesselClip_' + Math.random().toString(36).slice(2, 8);
      this.el.innerHTML =
        `<svg class="glass" viewBox="0 0 120 ${bottom + 14}" aria-hidden="true">` +
        `<defs><clipPath id="${clipId}"><path d="M43 10L44 ${bottom - 7}q0 7 7 7h47q8 0 8 -7L107 10Z"/></clipPath></defs>` +
        `<g clip-path="url(#${clipId})"><path class="baseWater"/><path class="topWater"/><path class="waterline" fill="none" stroke-width="2.4"/></g>` +
        `<g fill="none" stroke="var(--ink)" stroke-width="2.8" pointer-events="none">` +
        `<path d="M36 8Q43 7 43 15L44 ${bottom - 7}q0 7 7 7h47q8 0 8 -7L107 15Q107 7 114 8M36 8Q74 7 114 8"/>` +
        ticks.join('') +
        `</g></svg>`;

      this.baseEl = this.el.querySelector('.baseWater');
      this.topEl = this.el.querySelector('.topWater');
      this.lineEl = this.el.querySelector('.waterline');

      if (this.onSpot) {
        [[this.baseEl, 'root'], [this.topEl, 'mark']].forEach(([layer, kind]) => {
          layer.style.cursor = 'pointer';
          layer.onpointerenter = e => { if (e.pointerType === 'mouse') this.onSpot(kind, false); };
          layer.onpointerleave = () => this.onSpot('', false);
          layer.onclick = () => this.onSpot(kind, true);
        });
      }
    }

    _pickCap(peak) {
      const tiers = [6, 10, 20, 40, 80, 120, 200, 400, 800];
      const minNeeded = Math.max(this.minCap, Math.ceil(peak * 1.15) + 1);
      for (const t of tiers) {
        if (t >= minNeeded) return t;
      }
      return Math.ceil(minNeeded / 100) * 100;
    }

    /** 立即重置旧水位与刻度（跨模式或跨屏切换时调用，避免沙盒高刻度泄漏回故事屏） */
    reset(gray = 0, sum = 0) {
      cancelAnimationFrame(this.rafId);
      this.levels = { gray, sum };
      const needed = this._pickCap(sum);
      if (needed !== this.cap) this._build(needed);
      this.setLevel(gray, sum, false);
    }

    setLevel(gray, sum, animate = true) {
      cancelAnimationFrame(this.rafId);
      const peak = Math.max(this.levels.sum, sum);
      const needed = this._pickCap(peak);
      if (needed !== this.cap) this._build(needed);

      const from = { ...this.levels };
      const to = { gray, sum };
      const doAnim = animate && !this.reduced && (from.gray !== to.gray || from.sum !== to.sum);
      const start = performance.now();

      const frame = (now) => {
        const f = doAnim ? Math.max(0, Math.min(1, (now - start - 40) / 680)) : 1;
        const ease = f * f * (3 - 2 * f);
        const curG = from.gray + (to.gray - from.gray) * ease;
        const curS = from.sum + (to.sum - from.sum) * ease;
        this.levels = { gray: curG, sum: curS };

        const wave = 2.2 + (to.sum !== from.sum && f < 1 ? Math.sin(f * 12) * Math.sin(f * Math.PI) * 3 : 0);
        const b = this.bottom;
        const u = this.unitPx;
        const surface = h => `M39 ${(b - h * u).toFixed(1)}q9 ${(-wave).toFixed(2)} 18 0t18 0t18 0t18 0`;
        const fill = h => h < 0.001 ? '' : `${surface(h)}V${b + 4}H39Z`;

        this.baseEl.setAttribute('d', fill(curG));
        this.topEl.setAttribute('d', curS - curG < 0.001
          ? ''
          : `${surface(curS)}V${(b - curG * u).toFixed(1)}q-9 ${wave.toFixed(2)} -18 0t-18 0t-18 0t-18 0Z`);
        this.lineEl.setAttribute('d', curS > 0.001 ? surface(curS) : '');
        this.lineEl.setAttribute('stroke', curS - curG > 0.001 ? 'var(--copper)' : 'var(--ink)');

        if (f < 1) {
          this.rafId = requestAnimationFrame(frame);
        } else {
          const shrinkCap = this._pickCap(to.sum);
          if (shrinkCap < this.cap) {
            this.setLevel(to.gray, to.sum, false);
          }
        }
      };
      frame(start);
    }
  }

  /* ------------------------------------------------------------------------
     3. 一镜到底可压缩折线 / 收敛 / 渐进复杂度图（彻底分离轴标题与刻度，零重叠）
     ------------------------------------------------------------------------ */
  function pchipPath(pts) {
    if (!pts.length) return '';
    if (pts.length === 1) return `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    if (pts.length === 2) return `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}L${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
    const n = pts.length, h = [], d = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = Math.max(1e-4, pts[i + 1].x - pts[i].x);
      h.push(dx);
      d.push((pts[i + 1].y - pts[i].y) / dx);
    }
    const m = new Array(n).fill(0);
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] > 0) {
        const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
    }
    let out = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      out += `C${(pts[i].x + dx / 3).toFixed(1)} ${(pts[i].y + m[i] * dx / 3).toFixed(1)} ` +
             `${(pts[i + 1].x - dx / 3).toFixed(1)} ${(pts[i + 1].y - m[i + 1] * dx / 3).toFixed(1)} ` +
             `${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
    }
    return out;
  }

  function niceTicks(minVal, maxVal, count = 4) {
    if (maxVal <= minVal) return [minVal, minVal + 1];
    const span = maxVal - minVal;
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm <= 1.2 ? 1 : norm <= 2.4 ? 2 : norm <= 5.5 ? 5 : 10) * mag;
    const out = [];
    for (let v = Math.ceil(minVal / step) * step; v <= maxVal + step * 0.01; v += step) {
      out.push(Number(v.toFixed(6)));
    }
    return out;
  }

  class InkZoomChart {
    constructor(wrapEl) {
      this.wrap = wrapEl;
      this.svg = wrapEl.querySelector('svg');
      this.tip = wrapEl.querySelector('.graphTip');
      this.domain = { xMin: 0, xMax: 10, yMax: 8 };
      this.mode = 'step';
      this.rafId = 0;
      this.mapped = [];
      this.vbW = 760;
      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this._bind();
    }

    _bind() {
      if (!this.svg || !this.tip) return;
      const onMove = (clientX) => {
        if (!this.mapped.length) { this.tip.hidden = true; return; }
        const rect = this.svg.getBoundingClientRect();
        const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * this.vbW;
        let best = null, dist = Infinity;
        for (const p of this.mapped) {
          const d = Math.abs(p.px - relX);
          if (d < dist) { dist = d; best = p; }
        }
        if (!best || dist > 44) { this.tip.hidden = true; return; }
        this.tip.innerHTML = best.tipHtml;
        this.tip.hidden = false;
        const pct = (best.px / this.vbW) * 100;
        this.tip.style.left = `${Math.max(4, Math.min(64, pct - 8))}%`;
        this.tip.style.top = '6px';
      };
      this.svg.addEventListener('pointermove', e => onMove(e.clientX));
      this.svg.addEventListener('pointerdown', e => onMove(e.clientX));
      this.svg.addEventListener('pointerleave', () => { this.tip.hidden = true; });
    }

    render(cfg) {
      cancelAnimationFrame(this.rafId);
      const {
        mode = 'step',
        series = [],
        xMin = 0,
        xMax = 10,
        yMax = 8,
        xFormatter = v => fmt(v, 0),
        xLabel = '操作序号',
        animate = true,
        refLine = null
      } = cfg;

      const switched = this.mode !== mode;
      this.mode = mode;
      const from = switched ? { xMin, xMax, yMax } : { ...this.domain };
      const to = { xMin, xMax: Math.max(xMin + 0.05, xMax), yMax: Math.max(2, yMax) };
      const doAnim = animate && !this.reduced && !switched &&
        (Math.abs(from.xMax - to.xMax) > 0.01 || Math.abs(from.yMax - to.yMax) > 0.01);

      const start = performance.now();
      const paint = (now) => {
        const t = doAnim ? Math.max(0, Math.min(1, (now - start) / 520)) : 1;
        const ease = 1 - Math.pow(1 - t, 3);
        const cur = {
          xMin: from.xMin + (to.xMin - from.xMin) * ease,
          xMax: from.xMax + (to.xMax - from.xMax) * ease,
          yMax: from.yMax + (to.yMax - from.yMax) * ease
        };
        this.domain = cur;
        this._drawSvg(series, cur, { mode, xFormatter, xLabel, refLine });
        if (t < 1) this.rafId = requestAnimationFrame(paint);
      };
      paint(start);
    }

    _drawSvg(series, dom, opts) {
      const rect = this.wrap.getBoundingClientRect();
      const W = Math.max(360, Math.round(rect.width || 760));
      const H = Math.max(148, Math.round(rect.height || 240));
      this.vbW = W;
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

      // 加大底部边距至 48px，把刻度（+20）与横轴名称（+42 居中）彻底拉开零重叠
      const mL = 44, mR = 26, mT = 16, mB = 48;
      const pW = W - mL - mR, pH = H - mT - mB;
      const sx = x => mL + ((x - dom.xMin) / Math.max(1e-6, dom.xMax - dom.xMin)) * pW;
      const sy = y => mT + pH - (Math.max(0, y) / Math.max(1e-6, dom.yMax)) * pH;

      const yTicks = niceTicks(0, dom.yMax, H < 185 ? 3 : 4);
      const xTicks = niceTicks(dom.xMin, dom.xMax, W < 500 ? 3 : 5);

      const clipId = this._clipId || (this._clipId = 'inkZoomClip_' + Math.random().toString(36).slice(2, 9));
      let html = `<defs><clipPath id="${clipId}"><rect x="${mL}" y="${mT - 6}" width="${pW}" height="${pH + 12}"/></clipPath></defs>`;
      for (const yv of yTicks) {
        const y = sy(yv);
        if (y < mT - 4 || y > mT + pH + 2) continue;
        html += `<line x1="${mL}" y1="${y.toFixed(1)}" x2="${W - mR}" y2="${y.toFixed(1)}" stroke="#ecece9" stroke-width="1"/>`;
        html += `<text x="${mL - 8}" y="${(y + 4.5).toFixed(1)}" text-anchor="end">${fmt(yv, 1)}</text>`;
      }
      for (const xv of xTicks) {
        const x = sx(xv);
        if (x < mL - 2 || x > W - mR + 2) continue;
        html += `<line x1="${x.toFixed(1)}" y1="${mT + pH}" x2="${x.toFixed(1)}" y2="${mT + pH + 5}" stroke="var(--ink)" stroke-width="1.5"/>`;
        html += `<text x="${x.toFixed(1)}" y="${mT + pH + 20}" text-anchor="middle">${opts.xFormatter(xv)}</text>`;
      }
      html += `<path d="M${mL} ${mT}V${mT + pH}H${W - mR}" fill="none" stroke="var(--ink)" stroke-width="1.9"/>`;
      const xLblText = String(opts.xLabel || '');
      const xLblUnits = [...xLblText].reduce((a, ch) => a + (ch.charCodeAt(0) > 127 ? 1 : 0.56), 0);
      const xLblFz = Math.min(12.5, Math.max(9.5, (pW * 0.96) / Math.max(8, xLblUnits)));
      html += `<text x="${(mL + pW / 2).toFixed(1)}" y="${mT + pH + 41}" text-anchor="middle" font-size="${xLblFz.toFixed(1)}" fill="var(--sub)">${xLblText}</text>`;

      const actualPts = [], amortPts = [];
      this.mapped = [];
      for (const pt of series) {
        const px = sx(pt.x), pyA = sy(pt.actual), pyB = sy(pt.amort);
        actualPts.push({ x: px, y: pyA });
        amortPts.push({ x: px, y: pyB });
        this.mapped.push({ px, pyA, pyB, tipHtml: pt.tipHtml || '' });
      }

      if (opts.refLine && opts.refLine.y <= dom.yMax) {
        const ry = sy(opts.refLine.y);
        html += `<line x1="${mL}" y1="${ry.toFixed(1)}" x2="${W - mR}" y2="${ry.toFixed(1)}" stroke="var(--orange)" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.82"/>`;
      }

      html += `<g clip-path="url(#${clipId})">`;
      if (actualPts.length >= 2) {
        const dA = opts.mode === 'scale' ? pchipPath(actualPts) : 'M' + actualPts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');
        const dB = opts.mode === 'scale' ? pchipPath(amortPts) : 'M' + amortPts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');
        html += `<path d="${dA}" fill="none" stroke="var(--ink)" stroke-width="2.2"/>`;
        html += `<path d="${dB}" fill="none" stroke="var(--orange)" stroke-width="2.6"/>`;
      }

      if (series.length > 0 && (series.length <= 36 || opts.mode === 'scale')) {
        const r = series.length <= 14 ? 4.4 : 3.2;
        for (let i = 0; i < actualPts.length; i++) {
          html += `<circle cx="${actualPts[i].x.toFixed(1)}" cy="${actualPts[i].y.toFixed(1)}" r="${r}" fill="var(--ink)" stroke="#fff" stroke-width="1.3"/>`;
          html += `<circle cx="${amortPts[i].x.toFixed(1)}" cy="${amortPts[i].y.toFixed(1)}" r="${r}" fill="var(--orange)" stroke="#fff" stroke-width="1.3"/>`;
        }
      }
      html += `</g>`;
      if (opts.refLine && opts.refLine.y <= dom.yMax) {
        const ry = sy(opts.refLine.y);
        html += `<text x="${W - mR - 6}" y="${Math.max(mT + 12, ry - 7).toFixed(1)}" text-anchor="end" fill="var(--copper)" font-size="12" font-weight="600" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${opts.refLine.label}</text>`;
      }
      if (!series.length) {
        html += `<text x="${mL + pW / 2}" y="${mT + pH / 2}" text-anchor="middle">点击下方按钮，落出第 1 个点</text>`;
      }

      this.svg.innerHTML = html;
    }
  }

  global.InkKit = {
    SVG_NS,
    RINGS,
    DIGIT_PATHS,
    fmt,
    setHidden,
    numerals,
    figureMarkup,
    branchPath,
    computeForestCoords,
    InkCanvas,
    Vessel: InkVessel,
    ZoomChart: InkZoomChart
  };
})(window);
