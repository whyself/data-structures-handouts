/* ==========================================================================
   InkKit Extensions — 跨章节通用二叉树 / B 树 / 槽位数组 / 审计面板扩展
   不修改原 ink-components.js，仅安全追加方法到 window.InkKit。
   ========================================================================== */
(function (global) {
  'use strict';

  const InkKit = global.InkKit;
  if (!InkKit) return;
  const { SVG_NS, RINGS, numerals, branchPath } = InkKit;

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 严格区分左/右孩子的二叉树布局器（BST / AVL / 红黑树 / 伸展树 / 替罪羊树 / 二叉堆 / 左式堆）
   * 使用中序槽位（含单孩子方向偏置），保证左孩子始终严格位于父结点左侧、右孩子严格位于右侧。
   */
  function computeBinaryTreeCoords(root, width = 620, height = 400, opts = {}) {
    if (!root) return { coords: new Map(), scale: 0.9, flat: [], edges: [] };
    const flat = [];
    const edges = [];
    const raw = new Map();
    let slot = 0;
    let maxDepth = 0;

    function inorder(nd, depth, parentId, side) {
      if (!nd) return;
      if (depth > maxDepth) maxDepth = depth;
      if (nd.left) inorder(nd.left, depth + 1, nd.id, 'L');
      else if (nd.right) slot += 0.36; // 仅有右孩子时左侧留出方向间距

      const x = slot++;
      raw.set(nd.id, [x, depth]);
      flat.push({ ...nd, parentId, side });
      if (parentId !== null) edges.push({ from: parentId, to: nd.id, side });

      if (nd.right) inorder(nd.right, depth + 1, nd.id, 'R');
      else if (nd.left) slot += 0.36; // 仅有左孩子时右侧留出方向间距
    }

    inorder(root, 0, null, 'root');
    const xs = [...raw.values()].map(p => p[0]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const spanX = Math.max(1, maxX - minX);
    const usableW = opts.usableW || (width - 96);
    const usableH = opts.usableH || (height - 104);
    const dx = Math.min(opts.maxDx || 92, usableW / spanX);
    const dy = maxDepth === 0 ? 0 : Math.min(opts.maxDy || 88, usableH / maxDepth);
    const midX = (minX + maxX) / 2;
    const centerY = opts.centerY || (height / 2 + 4);

    const coords = new Map();
    for (const [id, [gx, gd]] of raw) {
      coords.set(id, [
        width / 2 + (gx - midX) * dx,
        centerY + (gd - maxDepth / 2) * dy
      ]);
    }
    const scale = Math.max(
      opts.minScale || 0.2,
      Math.min(opts.maxScale || 0.9, (dx * 0.88) / 72, maxDepth ? dy / 92 : 0.9)
    );
    return { coords, scale, flat, edges };
  }

  /**
   * 二叉树手绘 SVG 渲染器（复用稳定 data-id 节点实现飞移 + 边线跟随，支持红黑着色与多角标）
   */
  class BinaryTreeCanvas {
    constructor(svgEl) {
      this.svg = svgEl;
      if (!svgEl.querySelector('.branches')) {
        svgEl.innerHTML = '<g class="branches"></g><g class="knots"></g><g class="notes" pointer-events="none"></g>';
      }
      this.branchesG = svgEl.querySelector('.branches');
      this.knotsG = svgEl.querySelector('.knots');
      this.notesG = svgEl.querySelector('.notes');
      this.rafId = 0;
      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    clear() {
      cancelAnimationFrame(this.rafId);
      this.branchesG.replaceChildren();
      this.knotsG.replaceChildren();
      this.notesG.innerHTML = '';
    }

    draw(root, opts = {}) {
      cancelAnimationFrame(this.rafId);
      const vb = (this.svg.getAttribute('viewBox') || '0 0 620 400').split(/\s+/).map(Number);
      const W = vb[2] || 620;
      const H = vb[3] || 400;
      const layout = computeBinaryTreeCoords(root, W, H, opts);
      const { coords, scale, flat } = layout;

      const focusSet = new Set(opts.focusIds || []);
      const activeEdgeTo = new Set(opts.activeEdgeToIds || []);
      const cutEdgeTo = new Set(opts.cutEdgeToIds || []);
      const pickSet = opts.pickIds ? new Set(opts.pickIds) : null;
      const badges = opts.badges || {};
      const subs = opts.subs || {};
      const liveIds = new Set(flat.map(n => n.id));

      [...this.knotsG.querySelectorAll('.part')].forEach(g => {
        if (!liveIds.has(Number(g.dataset.id))) g.remove();
      });
      this.branchesG.replaceChildren();
      this.notesG.innerHTML = '';

      if (!flat.length) {
        this.notesG.innerHTML = `<text class="muted" text-anchor="middle" x="${W / 2}" y="${H / 2}">${escapeHtml(opts.emptyText || '空树')}</text>`;
        return layout;
      }

      const domMap = new Map();
      const edgeItems = [];

      for (const v of flat) {
        const pt = coords.get(v.id);
        if (!pt) continue;
        const [x, y] = pt;
        const isPick = opts.pickAll || (pickSet && pickSet.has(v.id));
        const isFocus = focusSet.has(v.id);

        let g = this.knotsG.querySelector(`.part[data-id="${v.id}"]`);
        if (!g) {
          g = document.createElementNS(SVG_NS, 'g');
          g.dataset.id = String(v.id);
          g.setAttribute('class', 'part isEntering');
          g.style.transform = `translate(${x.toFixed(1)}px, ${(y - 14).toFixed(1)}px) scale(${(scale * 0.85).toFixed(3)})`;
          this.knotsG.appendChild(g);
          void g.getBoundingClientRect();
        }
        domMap.set(v.id, g);

        g.setAttribute('class', 'part' + (isPick ? ' pick' : ''));
        g.setAttribute('role', isPick ? 'button' : 'img');
        g.setAttribute('aria-label', `结点 ${v.label !== undefined ? v.label : v.key}`);
        if (isPick) g.setAttribute('tabindex', '0');
        else g.removeAttribute('tabindex');
        g.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;

        // 决定圆环样式：支持红黑树红/黑着色，否则沿用默认白底墨圈 + 暖陶橘焦点
        const ringPath = RINGS[Math.abs(v.id) % 3];
        const rot = (Math.abs(v.id) * 51) % 360;
        let circleCls = 'circle';
        let darkFill = false;
        if (v.rbColor === 'B') {
          circleCls = 'circle rbBlack';
          darkFill = true;
        } else if (v.rbColor === 'R') {
          circleCls = 'circle rbRed';
          darkFill = true;
        } else if (isFocus) {
          circleCls = 'circle focusNode';
        }
        const focusRing = (v.rbColor && isFocus)
          ? `<circle cx="0" cy="0" r="44" fill="none" stroke="var(--orange)" stroke-width="3.6" stroke-dasharray="6 5"/>`
          : '';
        const label = v.label !== undefined ? v.label : v.key;
        const digitMarkup = darkFill
          ? `<g class="rbDigitLight">${numerals(label, 0, 0, 1.38)}</g>`
          : numerals(label, 0, 0, 1.38);

        const badge = badges[v.id] || v.badge || '';
        const sub = subs[v.id] || v.sub || '';
        const badgeSvg = badge
          ? `<text x="0" y="-47" text-anchor="middle" font-size="16.5" font-weight="600" fill="var(--copper)" stroke="var(--page)" stroke-width="4" paint-order="stroke">${escapeHtml(badge)}</text>`
          : '';
        let subSvg = '';
        if (sub) {
          const isLeaf = !v.left && !v.right;
          if (isLeaf) {
            subSvg = `<text class="degTag" x="0" y="54" text-anchor="middle">${escapeHtml(sub)}</text>`;
          } else if (v.side === 'R') {
            subSvg = `<text class="degTag" x="40" y="-18" text-anchor="start">${escapeHtml(sub)}</text>`;
          } else {
            subSvg = `<text class="degTag" x="-40" y="-18" text-anchor="end">${escapeHtml(sub)}</text>`;
          }
        }
        const deletedSlash = v.deleted
          ? `<path d="M-28 28L28 -28" stroke="var(--copper)" stroke-width="3.6"/>`
          : '';

        g.innerHTML =
          focusRing +
          `<path class="${circleCls}" transform="rotate(${rot})" d="${ringPath}"/>` +
          digitMarkup +
          deletedSlash +
          badgeSvg +
          subSvg;

        g.onclick = isPick && opts.onNodeClick ? () => opts.onNodeClick(v.id, v) : null;
        g.onkeydown = isPick && opts.onNodeClick
          ? (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.onNodeClick(v.id, v); } })
          : null;

        if (v.parentId !== null && coords.has(v.parentId)) {
          const edge = document.createElementNS(SVG_NS, 'path');
          if (cutEdgeTo.has(v.id)) edge.setAttribute('class', 'cutEdge');
          else if (activeEdgeTo.has(v.id)) edge.setAttribute('class', 'activeEdge');
          const pPt = coords.get(v.parentId);
          edge.setAttribute('d', branchPath(v.id, x, y, pPt[0], pPt[1]));
          this.branchesG.appendChild(edge);
          edgeItems.push([edge, v]);
        }
      }

      if (!this.reduced && edgeItems.length) {
        const until = performance.now() + 760;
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

      if (opts.popBadges && opts.popBadges.length) {
        for (const item of opts.popBadges) {
          const pt = item.id !== undefined ? coords.get(item.id) : [item.x, item.y];
          if (!pt) continue;
          const txt = document.createElementNS(SVG_NS, 'text');
          txt.setAttribute('class', 'popBadge');
          txt.setAttribute('x', (pt[0] + (item.dx || 0)).toFixed(1));
          txt.setAttribute('y', (pt[1] + (item.dy ?? -44)).toFixed(1));
          txt.setAttribute('text-anchor', 'middle');
          txt.textContent = item.text;
          this.notesG.appendChild(txt);
        }
      }

      return layout;
    }
  }

  /**
   * 通用 m 阶 B 树多键盒渲染器
   * 结点格式：{ id, keys: number[], children: Node[] }
   */
  function drawBTree(svgEl, root, opts = {}) {
    const vb = (svgEl.getAttribute('viewBox') || '0 0 760 360').split(/\s+/).map(Number);
    const W = vb[2] || 760;
    const H = vb[3] || 360;
    if (!root || !root.keys || !root.keys.length) {
      svgEl.innerHTML = `<text class="muted" text-anchor="middle" x="${W / 2}" y="${H / 2}">${escapeHtml(opts.emptyText || '空 B 树')}</text>`;
      return;
    }

    // 估算全树最长键文本宽度，避免超长键（如 T₁(缺) 或 6 位极值）撑爆 B 树方格
    let maxKeyUnits = 2;
    (function scanKeys(nd) {
      if (!nd) return;
      for (const k of (nd.keys || [])) {
        const u = [...String(k)].reduce((a, ch) => a + (ch.charCodeAt(0) > 127 ? 1.35 : 0.72), 0);
        if (u > maxKeyUnits) maxKeyUnits = u;
      }
      for (const c of (nd.children || [])) scanKeys(c);
    })(root);

    const keyW = opts.keyW || Math.max(38, Math.min(78, Math.ceil(maxKeyUnits * 11 + 14)));
    const boxH = opts.boxH || 34;
    const gapX = opts.gapX || 18;
    const levelH = opts.levelH || 84;
    const focusNodes = new Set(opts.focusNodeIds || []);
    const focusKeys = new Set(opts.focusKeys || []);
    const annotations = opts.annotations || {};

    const widths = new Map();
    let maxDepth = 0;

    function measure(nd, depth) {
      if (depth > maxDepth) maxDepth = depth;
      const ownW = Math.max(keyW, nd.keys.length * keyW);
      if (!nd.children || !nd.children.length) {
        widths.set(nd, ownW);
        return ownW;
      }
      let sum = 0;
      nd.children.forEach((c, i) => {
        if (i > 0) sum += gapX;
        sum += measure(c, depth + 1);
      });
      const w = Math.max(ownW, sum);
      widths.set(nd, w);
      return w;
    }

    const totalW = measure(root, 0);
    const totalH = (maxDepth + 1) * boxH + maxDepth * (levelH - boxH) + 34;
    const scale = Math.min(1, (W - 44) / Math.max(1, totalW), (H - 40) / Math.max(1, totalH));
    const offsetX = (W - totalW * scale) / 2;
    const offsetY = (H - totalH * scale) / 2 + 12;

    let edgeHtml = '';
    let boxHtml = '';

    function place(nd, xLeft, depth) {
      const subW = widths.get(nd);
      const ownW = Math.max(keyW, nd.keys.length * keyW);
      const cx = xLeft + subW / 2;
      const bx = cx - ownW / 2;
      const by = depth * levelH;

      const isNFocus = focusNodes.has(nd.id);
      boxHtml += `<g class="btGroup" data-id="${nd.id}" ${opts.onNodeClick ? 'style="cursor:pointer"' : ''}>`;
      boxHtml += `<rect class="btBox ${isNFocus ? 'isFocus' : ''}" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${ownW.toFixed(1)}" height="${boxH}" rx="4"/>`;
      nd.keys.forEach((k, i) => {
        const kx = bx + i * keyW;
        if (focusKeys.has(k)) {
          boxHtml += `<rect class="btKeyCell isFocus" x="${(kx + 1.5).toFixed(1)}" y="${(by + 1.5).toFixed(1)}" width="${(keyW - 3).toFixed(1)}" height="${boxH - 3}" rx="2"/>`;
        }
        if (i > 0) {
          boxHtml += `<line x1="${kx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${kx.toFixed(1)}" y2="${(by + boxH).toFixed(1)}" stroke="var(--ink)" stroke-width="1.6"/>`;
        }
        const kStr = String(k);
        const kUnits = [...kStr].reduce((a, ch) => a + (ch.charCodeAt(0) > 127 ? 1.1 : 0.62), 0);
        const fz = Math.min(16, Math.max(10.5, ((keyW - 8) / Math.max(1.5, kUnits))));
        boxHtml += `<text class="btKeyText" x="${(kx + keyW / 2).toFixed(1)}" y="${(by + boxH / 2 + fz * 0.37).toFixed(1)}" font-size="${fz.toFixed(1)}">${escapeHtml(kStr)}</text>`;
      });
      if (annotations[nd.id]) {
        boxHtml += `<text x="${cx.toFixed(1)}" y="${(by - 8).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--copper)" stroke="var(--page)" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${escapeHtml(annotations[nd.id])}</text>`;
      }
      boxHtml += `</g>`;

      if (nd.children && nd.children.length) {
        let curX = xLeft + (subW - nd.children.reduce((a, c, idx) => a + widths.get(c) + (idx ? gapX : 0), 0)) / 2;
        nd.children.forEach((c, idx) => {
          const cw = widths.get(c);
          const childCx = curX + cw / 2;
          const childTopY = (depth + 1) * levelH;
          const anchorX = bx + idx * keyW;
          const hot = focusNodes.has(c.id);
          edgeHtml += `<path d="M${anchorX.toFixed(1)} ${(by + boxH).toFixed(1)}L${childCx.toFixed(1)} ${childTopY.toFixed(1)}" stroke="${hot ? 'var(--orange)' : 'var(--ink)'}" stroke-width="${hot ? 2.8 : 2}" fill="none"/>`;
          place(c, curX, depth + 1);
          curX += cw + gapX;
        });
      }
    }

    place(root, 0, 0);
    svgEl.innerHTML = `<g transform="translate(${offsetX.toFixed(1)} ${offsetY.toFixed(1)}) scale(${scale.toFixed(3)})">${edgeHtml}${boxHtml}</g>`;

    if (opts.onNodeClick) {
      svgEl.querySelectorAll('.btGroup').forEach(el => {
        el.onclick = () => opts.onNodeClick(Number(el.dataset.id));
      });
    }
  }

  /**
   * 数组 / 哈希槽位渲染器
   * items: [{ idx, state: 'EMPTY'|'OCCUPIED'|'TOMBSTONE', val, tag, focus, probe }]
   */
  function renderSlots(containerEl, items, opts = {}) {
    if (!containerEl) return;
    containerEl.innerHTML = '<div class="slotGrid">' + items.map((it, i) => {
      const cls = [
        'slotCell',
        it.state === 'EMPTY' ? 'isEmpty' : '',
        it.state === 'TOMBSTONE' ? 'isTomb' : '',
        it.focus ? 'isFocus' : '',
        it.probe ? 'isProbe' : ''
      ].filter(Boolean).join(' ');
      const displayVal = it.state === 'EMPTY' ? '—' : it.state === 'TOMBSTONE' ? '×' : escapeHtml(it.val);
      return (
        `<div class="${cls}" data-slot="${i}" ${opts.onSlotClick ? 'style="cursor:pointer"' : ''}>` +
        `<span class="slotIdx">${it.idx !== undefined ? it.idx : i}</span>` +
        `<span class="slotVal">${displayVal}</span>` +
        `<span class="slotTag">${it.tag ? escapeHtml(it.tag) : ''}</span>` +
        `</div>`
      );
    }).join('') + '</div>';

    if (opts.onSlotClick) {
      containerEl.querySelectorAll('.slotCell').forEach(cell => {
        cell.onclick = () => opts.onSlotClick(Number(cell.dataset.slot));
      });
    }
  }

  /**
   * 统一内部结构不变式审计渲染器
   * checks: [{ name, ok, detail }]
   */
  function renderAudit(bookEl, checks) {
    if (!bookEl) return;
    const allOk = checks.every(c => c.ok);
    const dot = bookEl.querySelector('.auditDot');
    const summaryText = bookEl.querySelector('.auditSummaryText');
    const list = bookEl.querySelector('.auditList');
    if (dot) dot.classList.toggle('fail', !allOk);
    if (summaryText) {
      const passed = checks.filter(c => c.ok).length;
      summaryText.textContent = allOk
        ? `内部结构审计：${passed} / ${checks.length} 项不变式全部通过`
        : `内部结构审计：发现 ${checks.length - passed} 项违反不变式`;
    }
    if (list) {
      list.innerHTML = checks.map(c =>
        `<div class="auditLine ${c.ok ? '' : 'bad'}">` +
        `<span class="nowrap">${c.ok ? '✓' : '✗'}</span>` +
        `<div><b>${escapeHtml(c.name)}</b>：${escapeHtml(c.detail)}</div>` +
        `</div>`
      ).join('');
    }
  }

  Object.assign(InkKit, {
    escapeHtml,
    computeBinaryTreeCoords,
    BinaryTreeCanvas,
    drawBTree,
    renderSlots,
    renderAudit
  });
})(window);
