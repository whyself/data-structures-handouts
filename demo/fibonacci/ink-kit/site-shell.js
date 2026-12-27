/* ==========================================================================
   SiteShell — 全站 12 讲统一顺序注册表与共享横向轻壳
   修改顺序或章节元信息只需改此文件一处，全站首页、顶栏、底部前后导航同步生效。
   ========================================================================== */
(function (global) {
  'use strict';

  const CHAPTERS = [
    {
      id: '01',
      group: '渐进复杂性',
      title: '渐进复杂性与 Master 定理',
      shortTitle: '渐进复杂性',
      file: 'chapters/01-asymptotic.html',
      desc: 'O / Ω / Θ / o / ω 渐进表示与包络判定、最大子序列和四阶演进、递推方程求解，以及递归树与 Master 定理三种情形。',
      sources: '渐进复杂性初步（数据结构）.pptx (p1–p44)',
      ext: false
    },
    {
      id: '02',
      group: '二叉搜索树',
      title: '普通二叉搜索树与 AVL 树',
      shortTitle: 'BST 与 AVL 树',
      file: 'chapters/02-bst-avl.html',
      desc: '普通 BST 基本操作与有序退化、AVL 平衡因子与 LL/RR/LR/RL 旋转、插入与删除高度传播、自顶向下无回溯旋转与高度界。',
      sources: 'Chapter7-set-search-修正.ppt · AVL树的旋转.pptx · DS1/DS2/DS3',
      ext: false
    },
    {
      id: '03',
      group: 'B 树',
      title: 'B 树（含 4 路无回溯与批量/区间操作）',
      shortTitle: 'B 树',
      file: 'chapters/03-b-tree.html',
      desc: 'm 路搜索树与 m 阶 B 树定义及高度界、分裂回溯插入、借键与合并删除、4 路 B 树无回溯插删、隔 t 抽 1 批量构建与拉链法区间删除。',
      sources: 'B树.ppt · 红黑树和B-树.pptx · 红黑树.pptx (p48–p58) · 调研作业',
      ext: false
    },
    {
      id: '04',
      group: '二叉搜索树',
      title: '红黑树（含 4 阶 B 树视图与无回溯版）',
      shortTitle: '红黑树',
      file: 'chapters/04-red-black-tree.html',
      desc: '承接 4 阶 B 树用红黑边拆回二叉树、黑高性质与 2log(n+1) 高度界、Critical Cluster 插入与 5 种删除修复、自顶向下无回溯插删与区间迁移。',
      sources: '红黑树.pptx (p1–p65) · 红黑树和B-树.pptx · RedBlackTree.md',
      ext: false
    },
    {
      id: '05',
      group: '二叉搜索树',
      title: '伸展树（Splay Tree）',
      shortTitle: '伸展树',
      file: 'chapters/05-splay-tree.html',
      desc: '朴素单旋退化反例、Zig / Zig-Zig / Zig-Zag 旋转、无栈自顶向下拆分迭代、势能法 Φ = Σlog S(i) 摊销证明及其他操作伸展规则。',
      sources: '伸展树.pptx (p1–p27) · DS6 作业',
      ext: false
    },
    {
      id: '06',
      group: '二叉搜索树',
      title: '【拓展】替罪羊树与 DSW 完全平衡重建',
      shortTitle: '替罪羊树与 DSW',
      file: 'chapters/06-scapegoat-dsw.html',
      desc: '不靠局部旋转的 α-平衡、定位最深替罪羊子树重建、墓碑懒惰删除与全局重建、DSW 原地旋转将右单支树转为完全平衡 BST。',
      sources: 'ScapegoatTree.pdf · DS4 作业',
      ext: true
    },
    {
      id: '07',
      group: 'Hash',
      title: '经典 Hash 与布谷鸟 Hash',
      shortTitle: '经典与布谷鸟 Hash',
      file: 'chapters/07-hashing.html',
      desc: '拉链法期望分析、开放寻址聚簇与三态墓碑删除不变式、布谷鸟 Hash 最坏 O(1) 查找删除、踢出判环与布谷鸟图相变阈值 α < 0.5。',
      sources: '7、Hashing.pptx (p1–p20) · Cuckoo.pdf · Hash 与布谷鸟作业',
      ext: false
    },
    {
      id: '08',
      group: '堆',
      title: '基础二叉堆与左式堆',
      shortTitle: '二叉堆与左式堆',
      file: 'chapters/08-binary-leftist-heap.html',
      desc: '先讲基础二叉堆（数组完全二叉树、上浮下滤、Floyd 建堆、合并 O(n) 瓶颈），再过渡到左式堆（NPL、最右路径界、递归/无栈迭代合并与单次递归转迭代）。',
      sources: '左式堆.pptx (p1–p24)',
      ext: false
    },
    {
      id: '09',
      group: '堆',
      title: '斐波那契堆（剪一刀 · 实时迭代版）',
      shortTitle: '斐波那契堆',
      file: 'chapters/09-fibonacci-heap.html',
      desc: '直接衔接当前迭代中的斐波那契堆完整 19 屏推演、10 万步压缩实验、图解证明与双堆自由沙盒审计。',
      sources: '斐波那契堆.pptx (p1–p30) · 大作业/设计/demo',
      ext: false,
      isExternalDemo: true
    },
    {
      id: '10',
      group: '摊销分析',
      title: '摊销分析专题',
      shortTitle: '摊销分析',
      file: 'chapters/10-amortized-analysis.html',
      desc: '聚合/记账/势能三法统一框架、带缩容 Array Doubling 半满抖动与 1/4 缩容、MultiPop 栈、二进制计数器与全课程势能函数对照总表。',
      sources: '7、Hashing.pptx (p19–p26) · DS5 作业 · 跨章势能汇总',
      ext: false
    },
    {
      id: '11',
      group: '图与图遍历',
      title: '图与图遍历（BFS / DFS 性质）',
      shortTitle: '图与图遍历',
      file: 'chapters/11-graph-traversal.html',
      desc: '邻接表与邻接矩阵、BFS 队列与 DFS 递归栈、三色状态与连通分量、发现/完成时间戳、四类边、活动区间括号定理与白路径定理。',
      sources: '9、图遍历算法及其性质.pptx (p1–p39)',
      ext: false
    },
    {
      id: '12',
      group: '图与图遍历',
      title: 'DFS 的应用：DAG、关键路径与 SCC',
      shortTitle: 'DAG 与 SCC',
      file: 'chapters/12-dfs-dag-scc.html',
      desc: '有向无环图与拓扑排序（DFS 逆序 & 入度队列）、任务调度关键路径（est / eft / critDep）、转置图、Kosaraju 两遍 DFS 与 Tarjan 算法。',
      sources: '10、DFS的应用：DAG图和SCC.pptx (p1–p49)',
      ext: false
    }
  ];

  const FACE_KEY = 'ds_site_face_v1';

  function loadFace() {
    try {
      return localStorage.getItem(FACE_KEY) === 'marker' ? 'marker' : 'kai';
    } catch {
      return 'kai';
    }
  }

  function saveFace(face) {
    try {
      localStorage.setItem(FACE_KEY, face);
    } catch {}
  }

  function applyFace(appEl, face) {
    const normalized = face === 'marker' ? 'marker' : 'kai';
    appEl.classList.toggle('marker', normalized === 'marker');
    appEl.querySelectorAll('.typepick button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.face === normalized));
    });
  }

  function broadcastFaceToFrames(face) {
    document.querySelectorAll('iframe').forEach(frame => {
      try {
        if (frame.contentWindow) {
          frame.contentWindow.postMessage({ type: 'ds-site-face', face }, '*');
        }
      } catch {}
    });
  }

  function bindFontPicker(appEl) {
    const face = loadFace();
    applyFace(appEl, face);
    appEl.querySelectorAll('.typepick button').forEach(b => {
      b.addEventListener('click', () => {
        const f = b.dataset.face === 'marker' ? 'marker' : 'kai';
        saveFace(f);
        applyFace(appEl, f);
        broadcastFaceToFrames(f);
      });
    });

    if (!appEl._dsFaceSynced) {
      appEl._dsFaceSynced = true;
      window.addEventListener('storage', (e) => {
        if (e.key === FACE_KEY) {
          const f = e.newValue === 'marker' ? 'marker' : 'kai';
          applyFace(appEl, f);
          broadcastFaceToFrames(f);
        }
      });
      window.addEventListener('message', (e) => {
        const data = e.data;
        if (data && data.type === 'ds-site-face') {
          const f = data.face === 'marker' ? 'marker' : 'kai';
          saveFace(f);
          applyFace(appEl, f);
        }
      });
    }
  }

  function detectEmbedded(cfg) {
    if (typeof cfg.embedded === 'boolean') return cfg.embedded;
    try {
      if (new URLSearchParams(window.location.search).get('embed') === '1') return true;
    } catch {}
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }

  function normalizeSiteRoot(raw) {
    let base = typeof raw === 'string' && raw.length ? raw : '../';
    if ((!raw || raw === '../') && typeof window !== 'undefined' && /\/demo\/fibonacci\//i.test(window.location.pathname || '')) {
      base = '../../';
    }
    return base.endsWith('/') ? base : `${base}/`;
  }

  function enableEmbedHeightSync(appEl) {
    let lastH = 0;
    let rafId = 0;
    const sendHeight = () => {
      rafId = 0;
      const frameEl = appEl.querySelector('.frame') || appEl;
      const h = Math.max(720, Math.ceil(frameEl.getBoundingClientRect().height) + 18);
      if (Math.abs(h - lastH) >= 4) {
        lastH = h;
        try {
          window.parent.postMessage({ type: 'ds-embed-height', height: h }, '*');
        } catch {}
      }
    };
    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(sendHeight);
    };
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(schedule);
      ro.observe(appEl);
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    schedule();
    return schedule;
  }

  function defaultIconSvg() {
    return (
      `<svg viewBox="0 0 40 34" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true">` +
      `<path d="M17 12L9 22M23 12L31 22"/>` +
      `<path d="M19 2C12 2 12 14 20 14C28 14 28 1 19 2ZM7 20C-1 20 0 32 7 32C16 32 15 19 7 20ZM32 20C24 21 25 33 33 32C41 31 39 19 32 20Z"/>` +
      `</svg>`
    );
  }

  /**
   * 挂载章节统一顶部栏、进度条目录与底部前后讲导航
   */
  function mountChapter(cfg) {
    const appEl = document.querySelector('.ink-app');
    const frame = appEl && appEl.querySelector('.frame');
    if (!appEl || !frame) return null;

    const siteRoot = normalizeSiteRoot(cfg.siteRoot);
    const embedded = detectEmbedded(cfg);
    appEl.classList.toggle('isEmbedded', embedded);

    const idx = CHAPTERS.findIndex(c => c.id === cfg.id);
    const meta = CHAPTERS[idx] || { id: cfg.id, title: cfg.title || '', shortTitle: cfg.title || '' };
    const prev = idx > 0 ? CHAPTERS[idx - 1] : null;
    const next = idx >= 0 && idx < CHAPTERS.length - 1 ? CHAPTERS[idx + 1] : null;

    // 1. 顶部栏
    const header = document.createElement('div');
    header.className = 'top';
    header.innerHTML =
      `<div class="name">` +
      `<a class="homeLink" href="${siteRoot}index.html" title="返回全部 12 讲目录">← 目录</a>` +
      `${cfg.iconSvg || defaultIconSvg()}` +
      `<span class="chapterNoPill">${meta.id}</span>` +
      `<span>${cfg.shortTitle || meta.shortTitle}</span>` +
      `</div>` +
      (cfg.hasSandbox !== false
        ? `<div class="navInk">` +
          `<button class="start" aria-pressed="true">${cfg.storyLabel || '引导推演'}</button>` +
          `<button class="freeplay" aria-pressed="false">${cfg.sandboxLabel || '自由沙盒'}</button>` +
          `</div>`
        : '') +
      `<div class="typepick" role="group" aria-label="中文字体">` +
      `<button data-face="kai" aria-pressed="true">文楷</button>` +
      `<button data-face="marker" aria-pressed="false">漫黑</button>` +
      `</div>`;
    frame.prepend(header);

    // 2. 进度条与目录抽屉（当存在 screens 时）
    let journeyEl = null;
    const screens = cfg.screens || [];
    if (screens.length) {
      journeyEl = document.createElement('div');
      journeyEl.className = 'journey';
      const groups = [];
      screens.forEach((s, i) => {
        const gName = s.stage || '推演';
        let g = groups.find(x => x.name === gName);
        if (!g) {
          g = { name: gName, start: i, end: i, items: [] };
          groups.push(g);
        }
        g.end = i;
        g.items.push({ index: i, title: s.title });
      });
      const barsHtml = groups.map(() => '<i></i>').join('');
      const tocHtml = groups.map(g =>
        `<h4>${g.name}</h4><div class="tocGrid">` +
        g.items.map(it => `<button class="tocItem" data-goto="${it.index}"><span class="n">${it.index + 1}.</span><span>${it.title}</span></button>`).join('') +
        `</div>`
      ).join('');
      journeyEl.innerHTML =
        `<span class="chapterTag">${groups[0].name}</span>` +
        `<div class="lineTrack" aria-hidden="true">${barsHtml}</div>` +
        `<button class="stepNumBtn" title="点击展开本讲目录">1 / ${screens.length}</button>` +
        `<button class="restart">从头开始</button>` +
        `<div class="tocMenu" hidden>${tocHtml}</div>`;
      header.insertAdjacentElement('afterend', journeyEl);

      const tocMenu = journeyEl.querySelector('.tocMenu');
      const stepBtn = journeyEl.querySelector('.stepNumBtn');
      stepBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        tocMenu.hidden = !tocMenu.hidden;
      });
      document.addEventListener('click', (e) => {
        if (!tocMenu.hidden && !tocMenu.contains(e.target) && e.target !== stepBtn) {
          tocMenu.hidden = true;
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tocMenu.hidden) tocMenu.hidden = true;
      });
      tocMenu.querySelectorAll('.tocItem').forEach(btn => {
        btn.addEventListener('click', () => {
          tocMenu.hidden = true;
          if (cfg.onGoto) cfg.onGoto(Number(btn.dataset.goto));
        });
      });
      journeyEl.querySelector('.restart').addEventListener('click', () => {
        tocMenu.hidden = true;
        if (cfg.onRestart) cfg.onRestart();
        else if (cfg.onGoto) cfg.onGoto(0);
      });

      journeyEl._groups = groups;
    }

    // 3. 模式切换绑定
    if (cfg.hasSandbox !== false) {
      const btnStory = header.querySelector('.start');
      const btnFree = header.querySelector('.freeplay');
      btnStory.addEventListener('click', () => cfg.onModeChange && cfg.onModeChange('story'));
      btnFree.addEventListener('click', () => cfg.onModeChange && cfg.onModeChange('sandbox'));
    }

    // 4. 底部前后讲顺序阅读条（嵌入 iframe 时由外层章节壳承载，避免双底栏）
    if (!embedded) {
      const pager = document.createElement('nav');
      pager.className = 'chapterPager';
      pager.setAttribute('aria-label', '章节顺序阅读');
      pager.innerHTML =
        (prev
          ? `<a href="${siteRoot}${prev.file}">← <span class="pagerSub">${prev.id}</span> ${prev.shortTitle}</a>`
          : `<span class="pagerSub">已是第一讲</span>`) +
        `<a class="pagerMid" href="${siteRoot}index.html">全部 12 讲目录</a>` +
        (next
          ? `<a href="${siteRoot}${next.file}"><span class="pagerSub">${next.id}</span> ${next.shortTitle} →</a>`
          : `<span class="pagerSub">已完成前七大提纲全部 12 讲</span>`);
      frame.appendChild(pager);
    }

    // 5. 字体持久化（统一 localStorage['ds_site_face_v1'] 并支持跨标签/iframe 实时联动）
    bindFontPicker(appEl);

    const notifyHeight = embedded ? enableEmbedHeightSync(appEl) : null;

    // 6. 全局键盘翻屏支持（输入框内不拦截）
    if (cfg.onStepDelta) {
      document.addEventListener('keydown', (e) => {
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (e.key === 'ArrowRight') cfg.onStepDelta(1);
        else if (e.key === 'ArrowLeft') cfg.onStepDelta(-1);
      });
    }

    return {
      embedded,
      notifyHeight() {
        if (notifyHeight) notifyHeight();
      },
      updateProgress(mode, screenIndex) {
        if (cfg.hasSandbox !== false) {
          header.querySelector('.start').setAttribute('aria-pressed', String(mode === 'story'));
          header.querySelector('.freeplay').setAttribute('aria-pressed', String(mode === 'sandbox'));
        }
        if (journeyEl) {
          journeyEl.hidden = mode !== 'story';
          if (mode === 'story') {
            const groups = journeyEl._groups;
            const cur = screens[screenIndex] || screens[0];
            journeyEl.querySelector('.chapterTag').textContent = cur.stage || '推演';
            journeyEl.querySelector('.stepNumBtn').textContent = `${screenIndex + 1} / ${screens.length}`;
            const bars = journeyEl.querySelectorAll('.lineTrack i');
            groups.forEach((g, gi) => {
              const pct = screenIndex > g.end ? 100
                : screenIndex >= g.start ? ((screenIndex - g.start + 1) / (g.end - g.start + 1)) * 100 : 0;
              if (bars[gi]) bars[gi].style.setProperty('--width', `${pct.toFixed(1)}%`);
            });
            journeyEl.querySelectorAll('.tocItem').forEach(b => {
              b.classList.toggle('active', Number(b.dataset.goto) === screenIndex);
            });
          }
        }
        if (notifyHeight) notifyHeight();
      }
    };
  }

  /**
   * 渲染站点首页 12 讲顺序目录与分组筛选
   */
  function renderHome(appEl) {
    bindFontPicker(appEl);
    const filterEl = appEl.querySelector('#groupFilter');
    const gridEl = appEl.querySelector('#chapterGrid');
    if (!filterEl || !gridEl) return;

    const groups = ['全部', ...new Set(CHAPTERS.map(c => c.group))];
    let activeGroup = '全部';

    function paint() {
      filterEl.innerHTML = groups.map(g =>
        `<button data-g="${g}" aria-pressed="${g === activeGroup}">${g}</button>`
      ).join('');
      filterEl.querySelectorAll('button').forEach(b => {
        b.onclick = () => { activeGroup = b.dataset.g; paint(); };
      });

      const list = activeGroup === '全部' ? CHAPTERS : CHAPTERS.filter(c => c.group === activeGroup);
      gridEl.innerHTML = list.map(c =>
        `<a class="chapterCard" href="${c.file}">` +
        `<div class="cardMeta">` +
        `<span><span class="cardNum">${c.id}</span> · ${c.group}</span>` +
        `<span class="cardBadge ${c.ext ? 'isExt' : ''}">${c.ext ? '拓展介绍' : c.isExternalDemo ? '实时迭代版' : '核心必复习'}</span>` +
        `</div>` +
        `<h2 class="cardTitle">${c.title}</h2>` +
        `<p class="cardDesc">${c.desc}</p>` +
        `<div class="cardSources">来源：${c.sources}</div>` +
        `</a>`
      ).join('');
    }

    paint();
  }

  global.SiteShell = {
    CHAPTERS,
    FACE_KEY,
    getFace: loadFace,
    setFace(appEl, face) {
      const f = face === 'marker' ? 'marker' : 'kai';
      saveFace(f);
      if (appEl) applyFace(appEl, f);
      broadcastFaceToFrames(f);
    },
    mountChapter,
    renderHome,
    bindFontPicker
  };
})(window);
