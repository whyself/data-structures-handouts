/* ==========================================================================
   FibApp — 100% 沿用 Astra 极简无框手绘与丝滑飞移骨架，承载 19 屏定稿大纲与双堆沙盒
   ========================================================================== */
(function () {
  'use strict';

  const { fmt, setHidden, numerals, branchPath, computeForestCoords, InkCanvas, Vessel, ZoomChart, RINGS } = window.InkKit;
  const { FibonacciHeap, auditHeap, buildStoryTreeB3 } = window.FibCore;
  const { SCREENS, BINARY_HEAP_INIT, DIJKSTRA_GRAPH, COMPLEXITY_TABLE, createExperimentEngine } = window.FibData;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const paper = $('#inkFib');
  const mainStage = $('#mainStage');
  const mainDeskSvg = $('#mainDesk');
  const customDeskSvg = $('#customDesk');
  const mainBalance = $('#mainBalance');
  const mainMeters = $('#mainMeters');
  const storySteps = $('#storySteps');
  const sandboxLab = $('#sandboxLab');
  const mainLedger = $('#mainLedger');
  const auditBook = $('#auditBook');
  const exploreSection = $('#exploreSection');
  const expGraphs = $('#expGraphs');
  const proofSection = $('#proofSection');

  // 持久可复用画布与量杯实例（确保节点跨步丝滑飞移、量杯水波连续不闪烁！）
  const mainCanvas = new InkCanvas(mainDeskSvg);
  const expCanvas = new InkCanvas($('#expDesk'));
  const mainVessel = new Vessel($('#mainVessel'), { minCap: 6, onSpot: (k, t) => spotlight(k, t) });
  const expVessel = new Vessel($('#expVessel'), { minCap: 8 });
  const expChart = new ZoomChart($('#expGraphWrap'));

  /* ------------------------------------------------------------------------
     全局状态
     ------------------------------------------------------------------------ */
  const state = {
    mode: 'story',
    screen: 1,
    pinnedSpot: '',
    timers: [],

    // 屏 1：二叉堆持久节点（带稳定 id 使交换时真实滑移）
    s1Nodes: BINARY_HEAP_INIT.map((k, i) => ({ id: 100 + i, key: k })),
    s1Step: 0,      // 0:初始, 1:19→1, 2..4:逐层上浮

    // 屏 2：Dijkstra 慢动作微步状态（0..15）与自动播放开关
    s2Frame: 0,
    s2Playing: false,
    s2RafId: 0,

    // 屏 3：森林
    s3Phase: 0,

    // 屏 4：度数桶逐步合并
    s4Step: 0,
    s4Snaps: null,

    // 屏 5：剪一刀
    s5Cut: false,

    // 屏 6：放任剪秃
    s6Cuts: 0,

    // 屏 7：Mark 补丁
    s7Marked: false,

    // 屏 9：两步注水
    s9Phase: 0,

    // 屏 10：预测 + 级联剪切
    s10Guess: '',
    s10Done: false,

    // 屏 11：插 0 → 取 0 大合并
    s11Phase: 0,

    // 屏 12–15：一镜到底实验
    expEng: null,
    expCount: 0,
    expBet: '',
    expView: 'mean',
    expScope: 'dec',

    // 屏 16–18：可视化证明
    s16Done: false,
    s17Tab: 'dec',
    s17Done: { dec: false, pop: false },
    s18Child: 3,
    s18DpMax: 2,     // 已填到的 DP 下标 (2..6)
    s18DpFocus: 2,   // 当前聚焦查看的 DP 下标 (2..s18DpMax)
    s18Show20: false,

    // 故事快照 & 自由沙盒
    storySnap: null,
    sbH1: buildStoryTreeB3(),
    sbH2: null,
    sbActive: 'h1',
    sbSelected: null,
    sbHistory: [],
    sbLastCost: null,
    sbMsg: '点击图中任意结点选中，即可对其执行降键或删除。',
    sbMsgError: false,
    sbKeepInput: false
  };

  function makeDefaultH2() {
    const h = FibonacciHeap.makeHeap();
    h.insert(4, 501);
    h.insert(16, 502);
    h.insert(29, 503);
    return h;
  }
  state.sbH2 = makeDefaultH2();

  function clearTimers() {
    while (state.timers.length) clearTimeout(state.timers.pop());
    cancelAnimationFrame(state.s2RafId);
    state.s2Playing = false;
  }
  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    state.timers.push(id);
    return id;
  }

  /* ------------------------------------------------------------------------
     聚焦联动（悬停/点选量杯水层或右侧贡献项）
     ------------------------------------------------------------------------ */
  function spotlight(kind, toggle = false) {
    if (toggle) state.pinnedSpot = state.pinnedSpot === kind ? '' : kind;
    const active = toggle ? state.pinnedSpot : (kind || state.pinnedSpot);
    if (active) paper.dataset.spot = active;
    else delete paper.dataset.spot;
    $$('#mainBalance [data-part]').forEach(b => {
      b.setAttribute('aria-pressed', String(state.pinnedSpot === b.dataset.part));
    });
  }

  /* ------------------------------------------------------------------------
     挂载全站统一轻壳 SiteShell（顶部返回目录、09 徽标、19 屏三段进度条与目录、
     底部 08 / 总目录 / 10 顺序阅读条，以及 localStorage['ds_site_face_v1'] 字体同步）
     ------------------------------------------------------------------------ */
  let shell = null;

  function resetAllStoryState() {
    clearTimers();
    state.s1Nodes = BINARY_HEAP_INIT.map((k, i) => ({ id: 100 + i, key: k }));
    state.s1Step = 0; state.s2Frame = 0; state.s3Phase = 0; state.s4Step = 0;
    state.s5Cut = false; state.s6Cuts = 0; state.s7Marked = false;
    state.s9Phase = 0; state.s10Done = false; state.s10Guess = ''; state.s11Phase = 0;
    state.expCount = 0; state.expBet = '';
    state.s16Done = false; state.s17Done = { dec: false, pop: false };
    state.s18DpMax = 2; state.s18DpFocus = 2; state.s18Show20 = false;
    mainCanvas.clear();
    goScreen(1);
  }

  function initShell() {
    if (!window.SiteShell) return;
    shell = window.SiteShell.mountChapter({
      id: '09',
      shortTitle: '斐波那契堆',
      siteRoot: '../../../site/',
      storyLabel: '引导推演',
      sandboxLabel: '自由沙盒',
      screens: SCREENS.map(s => ({ stage: s.chName, title: s.short })),
      onModeChange: (mode) => {
        if (mode === 'sandbox') openSandbox();
        else goScreen(state.screen);
      },
      onGoto: (idx) => goScreen(idx + 1),
      onRestart: resetAllStoryState,
      onStepDelta: (delta) => {
        if (state.mode !== 'story') return;
        const target = state.screen + delta;
        if (target >= 1 && target <= SCREENS.length) goScreen(target);
      }
    });
  }

  function updateHeader() {
    if (shell) shell.updateProgress(state.mode, state.screen - 1);
  }

  /* ------------------------------------------------------------------------
     更新底部「计数与检查（5 项内部结构审计）」
     ------------------------------------------------------------------------ */
  function updateAuditLedger(report, costDetailText = '', visible = true) {
    setHidden(mainLedger, !visible);
    if (!visible || !report) return;
    const dot = $('#auditDot');
    dot.classList.toggle('fail', !report.ok);
    const okCount = report.checks.filter(c => c.ok).length;
    $('#auditSummaryLabel').textContent = report.ok
      ? `计数与检查 · ${okCount}/5 项内部结构审计通过`
      : `计数与检查 · 审计告警（${okCount}/5）`;
    $('#ledgerDetail').textContent = costDetailText || report.summary;
    $('#auditList').innerHTML = report.checks.map(c =>
      `<div class="auditLine ${c.ok ? '' : 'bad'}">` +
      `<span>${c.ok ? '✓' : '✕'}</span>` +
      `<div><b>${c.name}</b>：${c.detail}</div>` +
      `</div>`
    ).join('');
  }

  /* ------------------------------------------------------------------------
     更新右侧量杯与本次账目条
     ------------------------------------------------------------------------ */
  function updateBalanceUI(opts) {
    const { t, m, phi, showMarkRow = true, showFormula = true, showDelta = true, name = '势能', cost = null, animate = true } = opts;
    setHidden(mainBalance, false);
    $('.potentialName', mainBalance).textContent = name;
    $('.phi', mainBalance).textContent = phi;
    setHidden($('.formula', mainBalance), !showFormula);
    $('.formula', mainBalance).textContent = `Φ(H) = ${t} + 2×${m}`;
    $('.roots', mainBalance).textContent = t;
    $('.rootSum', mainBalance).textContent = t;
    $('.flags', mainBalance).textContent = m;
    $('.markSum', mainBalance).textContent = 2 * m;
    setHidden($('[data-part="mark"]', mainBalance), !showMarkRow);
    setHidden($('.deltaText', mainBalance), !showDelta);
    if (cost) {
      const d = cost.deltaPhi;
      $('.totalDiff', mainBalance).textContent = d === 0 ? '0（不变）' : `${d > 0 ? '+' : '−'}${Math.abs(d)} 格`;
      setHidden(mainMeters, false);
      $('.event', mainMeters).textContent = cost.label || cost.detail;
      $('.actual', mainMeters).textContent = cost.actual;
      $('.direction', mainMeters).textContent = d < 0 ? '势能释放 ΔΦ' : d > 0 ? '势能增加 ΔΦ' : '势能变化 ΔΦ';
      $('.change', mainMeters).textContent = d === 0 ? '0' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`;
      $('.amortized', mainMeters).textContent = cost.amortized;
    } else {
      $('.totalDiff', mainBalance).textContent = '—';
      setHidden(mainMeters, true);
    }
    mainVessel.setLevel(t, phi, animate);
  }

  /* ------------------------------------------------------------------------
     构建屏 4 度数桶逐步快照
     ------------------------------------------------------------------------ */
  function getScreen4Snaps() {
    if (state.s4Snaps) return state.s4Snaps;
    const h = FibonacciHeap.makeHeap();
    [3, 9, 12, 20, 14, 21, 26, 37].forEach((k, i) => h.insert(k, i + 2));
    const buckets = [null, null, null, null];
    const snaps = [{
      title: '拿走最小根 1，剩下 8 个散根',
      prompt: '按经典的 CONSOLIDATE 算法，依次把根放进对应度数桶 A[0..3]，撞桶就两两合并（大键挂小键下）。',
      buckets: [null, null, null, null],
      hitDeg: -1,
      forest: h.toForest(),
      audit: auditHeap(h)
    }];
    const roots = [];
    let cur = h.rootHead;
    do { roots.push(cur); cur = cur.right; } while (cur !== h.rootHead);

    for (const w of roots) {
      let x = w, d = x.degree;
      if (!buckets[d]) {
        buckets[d] = x;
        snaps.push({
          title: `把根 ${x.key} 放进空桶 A[${d}]`,
          prompt: `度数桶 A[${d}] 为空，先把度为 ${d} 的根 ${x.key} 放进去。`,
          buckets: buckets.map(b => b ? b.key : null),
          hitDeg: d,
          forest: h.toForest(),
          audit: auditHeap(h)
        });
      } else {
        while (buckets[d]) {
          let y = buckets[d];
          if (x.key > y.key) { const tmp = x; x = y; y = tmp; }
          const prevD = d;
          h._link(y, x);
          buckets[d] = null;
          d++;
          const nextHit = !!buckets[d];
          if (!nextHit) buckets[d] = x;
          snaps.push({
            title: `撞桶！${y.key} 挂到 ${x.key} 下，升为度 ${d}`,
            prompt: nextHit
              ? `两棵度 ${prevD} 树合出度 ${d} 树（规模翻倍至 ${Math.pow(2, d)}），发现 A[${d}] 已有 ${buckets[d].key}，继续进位！`
              : `两棵度 ${prevD} 树合出度 ${d} 树（规模翻倍至 ${Math.pow(2, d)}），落入 A[${d}]。`,
            buckets: buckets.map(b => b ? b.key : null),
            hitDeg: d,
            forest: h.toForest(),
            audit: auditHeap(h)
          });
          if (!nextHit) break;
        }
      }
    }
    h.min = buckets[3];
    const last = snaps[snaps.length - 1];
    last.done = true;
    last.title = '8 个散根合成了度 3 树（2³ = 8）';
    last.prompt = '每合一次规模翻倍，不剪枝时度数最多 ⌊log₂ n⌋。但先记下悬念 #1：如果之前攒了一万个散根，单次合并本身要扫很久，凭什么还能算 O(log n)？';
    last.audit = auditHeap(h, { checkDistinctDegrees: true });
    state.s4Snaps = snaps;
    return snaps;
  }

  /* ------------------------------------------------------------------------
     路由：切到任意屏 (1..19) 或自由沙盒
     ------------------------------------------------------------------------ */
  function goScreen(n) {
    clearTimers();
    state.pinnedSpot = '';
    spotlight('');
    // 每次切屏默认收起底部审计折页，防止跨屏剧透或撑出滚动条
    auditBook.open = false;

    // 每次切屏重置量杯刻度基线，防止沙盒高刻度(如 0..80)泄漏回引导故事
    const prevMode = state.mode;
    const prevScreen = state.screen;
    state.mode = 'story';
    state.screen = Math.max(1, Math.min(19, n));
    if (prevMode !== 'story' || prevScreen !== state.screen) {
      mainVessel.reset(0, 0);
    }
    updateHeader();

    const isStageScreen = state.screen <= 11;
    setHidden(mainStage, !isStageScreen);
    setHidden(exploreSection, isStageScreen);

    if (isStageScreen) {
      setHidden(sandboxLab, true);
      setHidden(storySteps, false);
      renderStageScreen(state.screen);
    } else if (state.screen <= 15) {
      setHidden(mainLedger, true);
      setHidden(expGraphs, false);
      setHidden(proofSection, true);
      renderExpScreen(state.screen);
    } else {
      setHidden(mainLedger, true);
      setHidden(expGraphs, true);
      setHidden(proofSection, false);
      renderProofScreen(state.screen);
    }
  }

  function openSandbox(preset = null) {
    clearTimers();
    state.pinnedSpot = '';
    spotlight('');
    auditBook.open = false;

    state.mode = 'sandbox';
    mainVessel.reset(0, 0);
    updateHeader();

    setHidden(exploreSection, true);
    setHidden(mainStage, false);
    mainStage.classList.remove('dry');
    mainStage.classList.add('wet');
    setHidden(mainDeskSvg, false);
    setHidden(customDeskSvg, true);
    setHidden(storySteps, true);
    setHidden(sandboxLab, false);
    setHidden($('.lead', mainStage), true);

    if (preset === 'story') {
      state.sbH1 = state.storySnap ? state.storySnap.clone() : buildStoryTreeB3();
      state.sbActive = 'h1';
      state.sbSelected = null;
      state.sbHistory = [];
      state.sbLastCost = null;
      state.sbMsg = '已带着故事里的堆进入沙盒。点击任意结点即可降键或删除。';
      state.sbMsgError = false;
    } else if (preset === 'empty') {
      state.sbH1 = FibonacciHeap.makeHeap();
      state.sbActive = 'h1';
      state.sbSelected = null;
      state.sbHistory = [];
      state.sbLastCost = null;
      state.sbMsg = '空堆已就绪。输入键值点击「插入」开始搭建。';
      state.sbMsgError = false;
    }
    renderSandbox();
  }

  /* ========================================================================
     第一段：屏 1 – 11 渲染（共用持久 .stage 与丝滑飞移画布）
     ======================================================================== */
  function setStageControls(opts) {
    const {
      wet = false,
      title = '',
      prompt = '',
      eyebrow = '',
      opSvg = '',
      prediction = false,
      choices = false,
      nextText = '继续',
      nextHide = false,
      nextDisabled = false,
      onNext = null,
      extraText = '',
      onExtra = null,
      extra2Text = '',
      onExtra2 = null,
      allocation = null,
      leadExtraHtml = '',
      showBack = state.screen > 1
    } = opts;

    mainStage.classList.toggle('dry', !wet);
    mainStage.classList.toggle('wet', wet);
    setHidden($('.lead', mainStage), false);
    $('.storyTitle', mainStage).innerHTML = title;
    $('.promptText', mainStage).innerHTML = prompt;

    const allocEl = $('.allocation', mainStage);
    if (allocation) {
      setHidden(allocEl, false);
      allocEl.classList.toggle('spent', !!allocation.spent);
      $('.pay', allocEl).textContent = allocation.pay;
      $('.keep', allocEl).textContent = allocation.keep;
    } else {
      setHidden(allocEl, true);
    }

    const extraEl = $('.leadExtra', mainStage);
    if (leadExtraHtml) {
      setHidden(extraEl, false);
      extraEl.innerHTML = leadExtraHtml;
    } else {
      setHidden(extraEl, true);
      extraEl.innerHTML = '';
    }

    setHidden(mainBalance, !wet);
    if (!wet) setHidden(mainMeters, true);

    $('.eyebrow', storySteps).textContent = eyebrow;
    const opEl = $('.operation', storySteps);
    if (opSvg) { setHidden(opEl, false); opEl.innerHTML = opSvg; }
    else { setHidden(opEl, true); opEl.innerHTML = ''; }

    setHidden($('.prediction', storySteps), !prediction);
    setHidden($('.choices', storySteps), !choices);
    setHidden($('.back', storySteps), !showBack);
    $('.back', storySteps).onclick = () => goScreen(state.screen - 1);

    const b1 = $('.extraAct', storySteps);
    if (extraText) { setHidden(b1, false); b1.textContent = extraText; b1.onclick = onExtra; }
    else { setHidden(b1, true); b1.onclick = null; }

    const b2 = $('.extraAct2', storySteps);
    if (extra2Text) { setHidden(b2, false); b2.textContent = extra2Text; b2.onclick = onExtra2; }
    else { setHidden(b2, true); b2.onclick = null; }

    const nextBtn = $('.next', storySteps);
    setHidden(nextBtn, nextHide);
    nextBtn.disabled = !!nextDisabled;
    $('span', nextBtn).textContent = nextText;
    nextBtn.onclick = onNext || (() => goScreen(state.screen + 1));
  }

  function opArrowSvg(fromVal, toVal) {
    return numerals(fromVal, 17, 15, 1.14) +
      '<path d="M43 16Q55 15 69 15M60 8L70 15L60 22" stroke="var(--ink)" stroke-width="2.4" fill="none"/>' +
      numerals(toVal, 91, 15, 1.14);
  }

  function drawForestOnMain(heap, opts = {}) {
    setHidden(mainDeskSvg, false);
    setHidden(customDeskSvg, true);
    const layout = computeForestCoords(heap.toForest(), 620, 405, opts.layoutOpts || {});
    mainCanvas.draw(layout.flat, layout.coords, {
      scale: layout.scale,
      rootIds: layout.rootIds,
      showRootLinks: opts.showRootLinks !== false,
      focusIds: opts.focusIds || [],
      pickIds: opts.pickIds || null,
      pickAll: !!opts.pickAll,
      cutEdgeToIds: opts.cutEdgeToIds || [],
      delayMap: opts.delayMap || {},
      hideMarks: !!opts.hideMarks,
      showDegree: !!opts.showDegree,
      showMinBadge: !!opts.showMinBadge,
      badges: opts.badges || {},
      popBadges: opts.popBadges || null,
      onNodeClick: opts.onNodeClick || null
    });
  }

  function renderStageScreen(id) {
    switch (id) {
      case 1: return screen1();
      case 2: return screen2();
      case 3: return screen3();
      case 4: return screen4();
      case 5: return screen5();
      case 6: return screen6();
      case 7: return screen7();
      case 8: return screen8();
      case 9: return screen9();
      case 10: return screen10();
      case 11: return screen11();
    }
  }

  /* ---------- 屏 1：普通二叉堆降键上浮 ---------- */
  function screen1() {
    setHidden(mainDeskSvg, false);
    setHidden(customDeskSvg, true);
    updateAuditLedger(null, '', false);

    const swaps = Math.max(0, state.s1Step - 1);
    const running = state.s1Step > 0 && state.s1Step < 4;
    const done = state.s1Step >= 4;
    const posArr = [
      [310, 56],
      [182, 152], [438, 152],
      [118, 250], [246, 250], [374, 250], [502, 250],
      [78, 348]
    ];
    const coords = new Map();
    const nodes = state.s1Nodes.map((nd, idx) => {
      coords.set(nd.id, posArr[idx]);
      return {
        id: nd.id,
        key: nd.key,
        parentId: idx === 0 ? null : state.s1Nodes[Math.floor((idx - 1) / 2)].id,
        isRoot: idx === 0
      };
    });

    const targetId = 107;
    const runUp = () => {
      if (state.s1Step > 0) return;
      state.s1Nodes = BINARY_HEAP_INIT.map((k, i) => ({ id: 100 + i, key: k }));
      state.s1Nodes[7].key = 1;
      state.s1Step = 1;
      screen1();
      [[7, 3], [3, 1], [1, 0]].forEach(([a, b], k) => {
        later(() => {
          const tmp = state.s1Nodes[a];
          state.s1Nodes[a] = state.s1Nodes[b];
          state.s1Nodes[b] = tmp;
          state.s1Step = k + 2;
          screen1();
        }, (k + 1) * 660);
      });
    };

    mainCanvas.draw(nodes, coords, {
      scale: 0.88,
      focusIds: [targetId],
      pickIds: state.s1Step === 0 ? [targetId] : [],
      activeEdgeToIds: running ? [targetId] : [],
      onNodeClick: runUp
    });

    setStageControls({
      wet: false,
      title: done ? '从最底层爬到根，整整搬了 3 次' : '改小一个数字，<span style="display:inline-block">为什么要搬这么多次？</span>',
      prompt: state.s1Step === 0
        ? '这是最常见的最小二叉堆。点击暖陶橘色的 19，把它降到 1，看着它一路往上爬。'
        : running
          ? `1 比父结点小，只能不断和父结点交换向上爬（第 ${swaps} / 3 次）……`
          : '最坏要沿树高交换 ⌊log₂ n⌋ 次。二叉堆降键慢，是因为它死守“整堆只能是一棵严格完全二叉树”，变小后无路可逃，只能一路硬爬。',
      eyebrow: `二叉最小堆 · 上浮 ${swaps} 次`,
      opSvg: opArrowSvg(19, 1),
      extraText: done ? '重看一次' : '',
      onExtra: () => {
        clearTimers();
        state.s1Nodes = BINARY_HEAP_INIT.map((k, i) => ({ id: 100 + i, key: k }));
        state.s1Step = 0;
        screen1();
      },
      nextText: state.s1Step === 0 ? '把 19 降到 1' : running ? `正在上浮 (${swaps}/3)…` : '放到 Dijkstra 里看看',
      nextDisabled: running,
      onNext: state.s1Step === 0 ? runUp : () => goScreen(2)
    });
  }

  /* ---------- 屏 2：Dijkstra 5 点图 + 下方持久 DOM 丝滑滑移最小二叉堆（慢动作微步演示） ---------- */
  function screen2() {
    setHidden(mainDeskSvg, true);
    setHidden(customDeskSvg, false);
    updateAuditLedger(null, '', false);

    const frames = DIJKSTRA_GRAPH.frames;
    const fIdx = Math.max(0, Math.min(frames.length - 1, state.s2Frame));
    const fr = frames[fIdx];
    const poppedSet = new Set(fr.popped);
    const focusHeapSet = new Set(fr.focusHeap || []);
    const activeEdge = fr.edge || null;

    // 首次进入屏 2 时搭建持久分层 SVG（上半静态图区实时刷新，下半堆节点持久复用以触发 620ms 真实滑移交换！）
    if (!customDeskSvg.querySelector('.dijGraphLayer')) {
      customDeskSvg.setAttribute('viewBox', '0 0 580 446');
      customDeskSvg.innerHTML =
        `<defs><marker id="dijArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="context-stroke" stroke-width="2.1"/></marker></defs>` +
        `<g class="dijGraphLayer"></g>` +
        `<line x1="16" y1="256" x2="564" y2="256" stroke="var(--line)" stroke-width="1.4" stroke-dasharray="5 5"/>` +
        `<text x="16" y="278" font-size="14" fill="var(--sub)">② 背后的最小二叉堆（优先队列）</text>` +
        `<text class="dijHeapHead" x="564" y="278" text-anchor="end" font-size="13.5" font-weight="600" fill="var(--copper)"></text>` +
        `<g class="dijHeapEdges branches"></g>` +
        `<g class="dijHeapKnots"></g>` +
        `<g class="dijHeapNotes" pointer-events="none"></g>`;
    }

    // 1) 更新上半 5 点有向带权图
    const graphCoords = {
      S: { x: 88,  y: 136 },
      A: { x: 280, y: 62  },
      B: { x: 280, y: 140 },
      C: { x: 280, y: 210 },
      T: { x: 482, y: 136 }
    };
    const graphEdges = [
      { from: 'S', to: 'A', w: 1  },
      { from: 'S', to: 'B', w: 3  },
      { from: 'S', to: 'C', w: 6  },
      { from: 'S', to: 'T', w: 20, curve: -248 },
      { from: 'A', to: 'T', w: 13 },
      { from: 'B', to: 'T', w: 7  },
      { from: 'C', to: 'T', w: 1  }
    ];

    let gHtml = '<text x="16" y="22" font-size="14" fill="var(--sub)">① 有向带权图（按最短路推进）</text>';
    graphEdges.forEach(e => {
      const a = graphCoords[e.from], b = graphCoords[e.to];
      const isRel = activeEdge && activeEdge.from === e.from && activeEdge.to === e.to;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const x1 = a.x + (dx / len) * 25, y1 = a.y + (dy / len) * 25;
      const x2 = b.x - (dx / len) * 29, y2 = b.y - (dy / len) * 29;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (e.curve || 0);
      const lx = (x1 + 2 * mx + x2) / 4, ly = (y1 + 2 * my + y2) / 4 - 7;
      gHtml += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${isRel ? 'var(--orange)' : 'var(--ink)'}" stroke-width="${isRel ? 3.4 : 2}" marker-end="url(#dijArr)" opacity="${isRel ? 1 : 0.65}"/>`;
      gHtml += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="600" fill="${isRel ? 'var(--copper)' : 'var(--sub)'}" style="paint-order:stroke;stroke:#fff;stroke-width:4px;">${e.w}</text>`;
    });
    ['S', 'A', 'B', 'C', 'T'].forEach((id, i) => {
      const nd = graphCoords[id];
      const d = fr.dist[id];
      const isPop = fr.popNow === id;
      const isRelT = activeEdge && activeEdge.to === id;
      const done = poppedSet.has(id);
      const dY = id === 'C' ? 38 : -29;
      gHtml +=
        `<g transform="translate(${nd.x} ${nd.y})">` +
        `<g transform="scale(0.62)"><path class="circle ${(isPop || isRelT) ? 'focusNode' : ''}" style="${done && !isPop ? 'fill:#efefea;stroke:#8b8a85;' : ''}" d="${RINGS[i % 3]}"/></g>` +
        `<text y="6" text-anchor="middle" font-size="17" font-weight="600" fill="var(--ink)">${id}</text>` +
        `<text y="${dY}" text-anchor="middle" font-size="14.5" font-weight="600" fill="${isRelT ? 'var(--copper)' : 'var(--sub)'}">${d === Infinity ? '∞' : d}</text>` +
        `</g>`;
    });
    $('.dijGraphLayer', customDeskSvg).innerHTML = gHtml;
    $('.dijHeapHead', customDeskSvg).textContent = fr.headline;

    // 2) 持久复用 DOM 更新下半最小二叉堆（节点像屏 1 一样 620ms 真实交叉滑移上浮/下沉，枝干逐帧追踪！）
    cancelAnimationFrame(state.s2RafId);
    const heapPos = [
      [290, 308],
      [182, 368], [398, 368],
      [124, 422], [240, 422]
    ];
    const knotsG = $('.dijHeapKnots', customDeskSvg);
    const edgesG = $('.dijHeapEdges', customDeskSvg);
    const notesG = $('.dijHeapNotes', customDeskSvg);
    const liveIds = new Set(fr.heap.map(item => item.id));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    [...knotsG.querySelectorAll('.part')].forEach(g => {
      if (!liveIds.has(g.dataset.hid)) g.remove();
    });
    edgesG.replaceChildren();
    notesG.innerHTML = '';

    if (fr.heap.length === 0) {
      notesG.innerHTML = '<text x="290" y="362" text-anchor="middle" font-size="16" fill="var(--sub)">最小二叉堆已清空（共 5 次 Extract-Min，7 次 Decrease-Key）</text>';
    } else {
      const domMap = new Map();
      const edgeItems = [];
      const SVG_NS = window.InkKit.SVG_NS;

      fr.heap.forEach((item, idx) => {
        const [x, y] = heapPos[idx];
        const isFocus = focusHeapSet.has(item.id);
        const dStr = item.d === Infinity ? '∞' : String(item.d);
        const badgeTxt = fr.heapBadge && fr.heapBadge[item.id];

        let g = knotsG.querySelector(`.part[data-hid="${item.id}"]`);
        if (!g) {
          g = document.createElementNS(SVG_NS, 'g');
          g.dataset.hid = item.id;
          g.setAttribute('class', 'part');
          g.style.transform = `translate(${x}px, ${y}px)`;
          knotsG.appendChild(g);
          void g.getBoundingClientRect();
        }
        domMap.set(item.id, g);
        g.style.transform = `translate(${x}px, ${y}px)`;
        g.innerHTML =
          `<rect x="-34" y="-20" width="68" height="40" rx="20" fill="${isFocus ? 'var(--orange)' : '#fff'}" stroke="var(--ink)" stroke-width="${idx === 0 || isFocus ? 2.8 : 2.1}"/>` +
          `<text y="6" text-anchor="middle" font-size="15.5" font-weight="600" fill="var(--ink)">${item.id}:${dStr}</text>` +
          (idx === 0 ? `<text x="-44" y="5" text-anchor="end" font-size="12.5" fill="var(--sub)">堆顶 min</text>` : '') +
          (badgeTxt ? `<text x="42" y="5" text-anchor="start" font-size="12.5" font-weight="600" fill="var(--copper)">${badgeTxt}</text>` : '');

        if (idx > 0) {
          const pItem = fr.heap[Math.floor((idx - 1) / 2)];
          const pPos = heapPos[Math.floor((idx - 1) / 2)];
          const edge = document.createElementNS(SVG_NS, 'path');
          if (fr.activeEdgeTo === item.id) edge.setAttribute('class', 'activeEdge');
          edge.style.strokeWidth = fr.activeEdgeTo === item.id ? '3.2' : '2.1';
          edge.setAttribute('d', branchPath(idx, x, y, pPos[0], pPos[1]));
          edgesG.appendChild(edge);
          edgeItems.push([edge, item.id, pItem.id, idx]);
        }
      });

      // 逐帧实时追踪 DOMMatrix，让二叉堆枝干随着节点滑移上浮/下沉丝滑跟随！
      if (!reduced && edgeItems.length) {
        const until = performance.now() + 740;
        const track = () => {
          const live = new Map();
          for (const [id, g] of domMap) {
            const mat = new DOMMatrix(getComputedStyle(g).transform);
            live.set(id, [mat.e, mat.f]);
          }
          for (const [edge, cid, pid, idx] of edgeItems) {
            const c = live.get(cid), p = live.get(pid);
            if (c && p) edge.setAttribute('d', branchPath(idx, c[0], c[1], p[0], p[1]));
          }
          if (performance.now() < until) state.s2RafId = requestAnimationFrame(track);
        };
        state.s2RafId = requestAnimationFrame(track);
      }
    }

    const togglePlay = () => {
      if (state.s2Playing) {
        clearTimers();
        screen2();
        return;
      }
      if (state.s2Frame >= frames.length - 1) state.s2Frame = 0;
      state.s2Playing = true;
      const tick = () => {
        if (!state.s2Playing) return;
        if (state.s2Frame < frames.length - 1) {
          state.s2Frame++;
          screen2();
          if (state.s2Frame < frames.length - 1 && state.s2Playing) {
            // 每帧留出 1450ms（620ms 节点滑移 + 830ms 从容阅读），上浮/下沉节奏清清楚楚
            later(tick, 1450);
          } else {
            state.s2Playing = false;
            screen2();
          }
        }
      };
      // 点开始后立即推进第 1 步，后续每 1.45 秒稳步推进
      later(tick, 160);
    };

    const finished = fIdx >= frames.length - 1;
    const metaHtml =
      `<div class="sideMeta">` +
      `<div class="kvRow"><span>堆顶取出 Extract-Min（至多 V 次）</span><strong>${fr.extCnt}</strong></div>` +
      `<div class="kvRow"><span>堆内改值 Decrease-Key（至多 E 次）</span><strong class="accent">${fr.decCnt}</strong></div>` +
      `<div>终点 T 距离：${fr.tHist.map((v, i) => i < fr.tHist.length - 1 ? `<span class="cutoff">${v}</span>` : `<b>${v}</b>`).join(' → ')}</div>` +
      (finished ? `<div style="color:var(--ink);">普通二叉堆总耗时：<b>V·O(log V) + E·O(log V)</b>，稠密图里 E 远大于 V，降键成了最大瓶颈！</div>` : '') +
      `</div>`;

    setStageControls({
      wet: false,
      title: '同一个终点，<span style="display:inline-block">为什么要改四次距离？</span>',
      prompt: fr.note,
      leadExtraHtml: metaHtml,
      eyebrow: `Dijkstra × 最小二叉堆 · 微步 ${fIdx} / ${frames.length - 1}`,
      extraText: !finished ? '下一步（单步）' : '从头重播',
      onExtra: () => {
        clearTimers();
        if (!finished) state.s2Frame++;
        else state.s2Frame = 0;
        screen2();
      },
      extra2Text: !finished && fIdx > 0 ? '跳过，直接看优化' : '',
      onExtra2: () => goScreen(3),
      nextText: state.s2Playing ? '暂停演示' : !finished ? (fIdx === 0 ? '慢速自动演示' : '继续慢速演示') : '怎么把降键压到 O(1)',
      onNext: !finished ? togglePlay : () => goScreen(3)
    });
  }

  /* ---------- 屏 3：为什么要松绑成森林 ---------- */
  function screen3() {
    const h = FibonacciHeap.makeHeap();
    const keys = state.s3Phase === 0 ? [3, 9, 12] : [1, 3, 9, 12, 20, 14, 21, 26, 37];
    keys.forEach((k, i) => h.insert(k, i + 1));

    drawForestOnMain(h, { showMinBadge: true, focusIds: state.s3Phase === 1 ? [1] : [] });
    updateAuditLedger(auditHeap(h), '插入与合并只需直接操作根表循环双向链表，时间均为 O(1)。', true);

    setStageControls({
      wet: false,
      title: state.s3Phase === 0 ? '想免掉一路上浮，<span style="display:inline-block">就得放弃只能有一棵树</span>' : '一直往根表放树，<span style="display:inline-block">取最小要扫遍整排散根</span>',
      prompt: state.s3Phase === 0
        ? '降键变小只破坏了它和父结点的一条边。最直接的想法：干脆砍断这条边，让子树直接移入根表！堆由此松绑成多棵树的森林（根表 + min 指针）——顺带让插入（Insert）与双堆合并（Union）也都只需拼接根表，达到 O(1)。'
        : '偷懒立刻带来第一个反噬：根表散落了一长排树。取出最小根 1 之后，为了找出新最小值，扫遍满地散根会退化成 O(n)——Dijkstra 要做 n 次取最小，这可不行！',
      eyebrow: state.s3Phase === 0 ? '松绑成森林 · Insert / Union 均为 O(1)' : '第一个反噬 · 散根太多',
      extraText: state.s3Phase === 1 ? '回到 3 根' : '',
      onExtra: () => { state.s3Phase = 0; screen3(); },
      nextText: state.s3Phase === 0 ? '多放几个根看看' : '拿走 1，顺手整理散根',
      onNext: state.s3Phase === 0
        ? () => { state.s3Phase = 1; screen3(); }
        : () => { state.s4Step = 0; goScreen(4); }
    });
  }

  /* ---------- 屏 4：度数桶同度合并 CONSOLIDATE ---------- */
  function screen4() {
    const snaps = getScreen4Snaps();
    const cur = snaps[state.s4Step];
    const done = state.s4Step >= snaps.length - 1;

    setHidden(mainDeskSvg, false);
    setHidden(customDeskSvg, true);
    const layout = computeForestCoords(cur.forest, 620, 400);
    mainCanvas.draw(layout.flat, layout.coords, {
      scale: layout.scale,
      rootIds: layout.rootIds,
      showRootLinks: true,
      showDegree: true,
      focusIds: cur.hitDeg >= 0 ? layout.flat.filter(n => n.isRoot && n.degree === cur.hitDeg).map(n => n.id) : []
    });
    updateAuditLedger(cur.audit, '每步用度数桶 A[0..D(n)] 检查同度根，撞桶则大键挂小键下。', true);

    const bucketHtml =
      `<div class="bucketRow">` +
      cur.buckets.map((v, d) =>
        `<div class="bucketCell ${cur.hitDeg === d ? 'hit' : ''}"><small>A[${d}] · 度 ${d}</small><b>${v !== null ? v : '—'}</b></div>`
      ).join('') +
      `</div>`;

    setStageControls({
      wet: false,
      title: cur.title,
      prompt: cur.prompt,
      leadExtraHtml: bucketHtml,
      eyebrow: `度数桶合并 · ${state.s4Step} / ${snaps.length - 1}`,
      extraText: done ? '重新合并' : '合并下一步',
      onExtra: () => {
        clearTimers();
        if (done) state.s4Step = 0;
        else state.s4Step++;
        screen4();
      },
      extra2Text: !done ? '自动合并完' : '',
      onExtra2: () => {
        clearTimers();
        const tick = () => {
          if (state.s4Step < snaps.length - 1) {
            state.s4Step++;
            screen4();
            if (state.s4Step < snaps.length - 1) later(tick, 540);
          }
        };
        tick();
      },
      nextText: done ? '在这棵树上剪一刀' : '跳过合并，直接看结果',
      onNext: done
        ? () => { state.s5Cut = false; goScreen(5); }
        : () => { clearTimers(); state.s4Step = snaps.length - 1; screen4(); }
    });
  }

  /* ---------- 屏 5：在刚合出的 8 结点树上剪一刀 (26→6) ---------- */
  function screen5() {
    const h = buildStoryTreeB3();
    if (state.s5Cut) h.decreaseKey(8, 6, { disableMark: true });
    drawForestOnMain(h, {
      hideMarks: true,
      focusIds: [8],
      pickIds: state.s5Cut ? [] : [8],
      cutEdgeToIds: state.s5Cut ? [] : [8],
      onNodeClick: () => { state.s5Cut = true; screen5(); }
    });
    updateAuditLedger(
      auditHeap(h),
      state.s5Cut
        ? '剪断 14—6 后，子树 6(37) 整体移入根表，依然满足最小堆序。'
        : '当前为 8 结点标准树，尚未执行剪切。点击 26 看看它的子树会怎样移动。',
      true
    );

    setStageControls({
      wet: false,
      title: state.s5Cut ? '37 跟着 6 一起飞到根表了' : '现在兑现设想：降键直接剪一刀',
      prompt: !state.s5Cut
        ? '这正是刚才亲手合出的 8 结点树。把 26 降到 6，它比父结点 14 小了——只需剪断这条虚线。你猜 37 会留在哪儿？'
        : '因为 6 ≤ 37 依然满足子树内部堆序，37 跟着 6 一起走了！无需一路上浮，O(1) 剪一刀就恢复了堆序。',
      eyebrow: '降键 · 剪一刀',
      opSvg: opArrowSvg(26, 6),
      extraText: state.s5Cut ? '撤回这刀' : '',
      onExtra: () => { state.s5Cut = false; screen5(); },
      nextText: state.s5Cut ? '如果随便继续剪会怎样' : '把 26 降到 6',
      onNext: state.s5Cut ? () => { state.s6Cuts = 0; goScreen(6); } : () => { state.s5Cut = true; screen5(); }
    });
  }

  /* ---------- 屏 6：放任乱剪把树剪秃（数值、改值与文案完全同步） ---------- */
  function screen6() {
    const h = buildStoryTreeB3();
    h.decreaseKey(8, 6, { disableMark: true });
    if (state.s6Cuts >= 1) h.decreaseKey(7, 5, { disableMark: true });
    if (state.s6Cuts >= 2) h.decreaseKey(5, 4, { disableMark: true });

    const subSize = 6 - state.s6Cuts;
    const targetId = state.s6Cuts === 0 ? 7 : state.s6Cuts === 1 ? 5 : null;
    const report = auditHeap(h, { allowUnbounded: true });
    if (state.s6Cuts >= 2) {
      report.checks[4].ok = false;
      report.checks[4].detail = '根 3 度数仍为 3，但子树只剩 4 个结点（2³=8 与斐波那契保底 5 全部失效）';
      report.ok = false;
    }

    drawForestOnMain(h, {
      hideMarks: true,
      showDegree: true,
      focusIds: targetId ? [targetId] : [2, 4, 6],
      pickIds: targetId ? [targetId] : [],
      cutEdgeToIds: targetId ? [targetId] : [],
      onNodeClick: () => { state.s6Cuts++; screen6(); }
    });
    updateAuditLedger(report, '演示无限制剪枝如何把高阶树掏空成光杆。', true);

    const metaHtml =
      `<div class="sideMeta">` +
      `<div class="kvRow"><span>屏 4 合并时（度 3 胖树）</span><strong>8 个点</strong></div>` +
      `<div class="kvRow"><span>现在根 3（度 3）</span><strong class="${state.s6Cuts >= 2 ? 'accent' : ''}">${subSize} 个点</strong></div>` +
      `</div>`;

    const promptMap = [
      '剪走 26 后，根 3 仍有 3 个孩子，子树缩到了 6 个点。试试把 21 降到 5 剪走，看看会怎样。',
      '把 21 降到 5 剪走后，14 成了光杆，根 3 子树只剩 5 个点！再把 20 降到 4 剪走看看。',
      '20 降到 4 也被剪走了！根 3 依然挂着 9、12、14 三个孩子（度数 = 3），可 12 和 14 全成了光杆，整棵树只剩 4 个点！2ᵏ 保底彻底失效，最大度数可能失控。'
    ];

    setStageControls({
      wet: false,
      title: state.s6Cuts < 2 ? '如果不加限制，再剪两刀会怎样？' : '度数还是 3，树却被剪秃了！',
      prompt: promptMap[state.s6Cuts],
      leadExtraHtml: metaHtml,
      eyebrow: '第二个反噬 · 乱剪毁掉度数上界',
      opSvg: state.s6Cuts === 0 ? opArrowSvg(21, 5) : state.s6Cuts === 1 ? opArrowSvg(20, 4) : '',
      extraText: state.s6Cuts > 0 ? '复原' : '',
      onExtra: () => { state.s6Cuts = 0; screen6(); },
      nextText: targetId === 7 ? '把 21 降到 5 剪走' : targetId === 5 ? '把 20 降到 4 剪走' : '撤回乱剪，打上补丁',
      onNext: targetId ? () => { state.s6Cuts++; screen6(); } : () => { state.s7Marked = false; goScreen(7); }
    });
  }

  /* ---------- 屏 7：打补丁 Mark + 级联剪切 ---------- */
  function screen7() {
    const h = buildStoryTreeB3();
    h.decreaseKey(8, 6, { disableMark: !state.s7Marked });
    drawForestOnMain(h, {
      focusIds: state.s7Marked ? [] : [6],
      pickIds: state.s7Marked ? [] : [6],
      onNodeClick: () => { state.s7Marked = true; screen7(); }
    });
    updateAuditLedger(auditHeap(h), '引入一次宽容规则：非根结点第一次丢孩子标橙点，第二次连自己剪走。', true);

    setStageControls({
      wet: false,
      title: state.s7Marked ? '标记记住了第一次失去孩子' : '给每个孩子一次宽容，第二次就带自己走',
      prompt: !state.s7Marked
        ? '回到刚剪走 26 之后。为了不让子树被掏空，立一条规矩：非根结点作为孩子时，最多只能失去 1 个孩子。先给刚丢孩子的 14 记上一笔。'
        : '14 亮起了暖陶橘色标记（Mark）。如果它以后再丢第二个孩子，就不再允许它继续留在 3 下面，必须把 14 自己也剪到根表，并向上连锁检查父结点（级联剪切），遇到根或未标记结点就停。',
      eyebrow: '补丁 · Mark 与级联剪切',
      nextText: state.s7Marked ? '打完补丁，度数保住了吗' : '给 14 记下这次剪切',
      onNext: state.s7Marked ? () => goScreen(8) : () => { state.s7Marked = true; screen7(); }
    });
  }

  /* ---------- 屏 8：补丁生效（5 棵最瘦合法树彻底修复显示！）→ 并排抛出两大悬念 ---------- */
  function screen8() {
    setHidden(mainDeskSvg, true);
    setHidden(customDeskSvg, false);
    updateAuditLedger(null, '', false);

    const drawMini = (rx, ry, edges, nodes, deg, cnt) => {
      let s = '<g>';
      edges.forEach(([a, b], i) => {
        s += `<path class="branches" style="stroke-width:2.5" d="${branchPath(i, rx + nodes[b][0], ry + nodes[b][1], rx + nodes[a][0], ry + nodes[a][1])}"/>`;
      });
      nodes.forEach(([nx, ny, m]) => {
        s += `<g transform="translate(${rx + nx} ${ry + ny})">` +
          `<circle r="11" fill="#fff" stroke="var(--ink)" stroke-width="2.6"/>` +
          (m ? `<circle cx="8" cy="-8" r="4.2" fill="var(--orange)" stroke="#fff" stroke-width="1.6"/>` : '') +
          `</g>`;
      });
      s += `<text x="${rx}" y="226" text-anchor="middle" font-size="15" fill="var(--sub)">度 ${deg}</text>`;
      s += `<text x="${rx}" y="255" text-anchor="middle" font-size="22" font-weight="600" fill="var(--copper)">${cnt}</text>`;
      return s + '</g>';
    };

    customDeskSvg.setAttribute('viewBox', '0 0 600 280');
    customDeskSvg.innerHTML =
      drawMini(44, 60, [], [[0, 0, false]], 0, 1) +
      drawMini(124, 60, [[0, 1]], [[0, 0, false], [0, 50, false]], 1, 2) +
      drawMini(225, 60, [[0, 1], [0, 2]], [[0, 0, false], [-22, 50, false], [22, 50, true]], 2, 3) +
      drawMini(356, 60, [[0, 1], [0, 2], [0, 3], [3, 4]], [[0, 0, false], [-36, 50, false], [0, 50, true], [36, 50, true], [36, 100, false]], 3, 5) +
      drawMini(512, 60, [[0, 1], [0, 2], [0, 3], [3, 4], [0, 5], [5, 6], [5, 7]],
        [[0, 0, false], [-54, 50, false], [-22, 50, true], [10, 50, true], [10, 100, false], [52, 50, true], [34, 100, false], [70, 100, true]], 4, 8);

    const suspHtml =
      `<div class="sideMeta">` +
      `<div><b>悬念 #1（合并耗时）</b>：攒了很多散根时，单次取最小可能要合并很多次。</div>` +
      `<div><b>悬念 #2（级联耗时）</b>：一串祖先都带标记时，单次降键可能连剪很多刀。</div>` +
      `</div>`;

    setStageControls({
      wet: false,
      title: '最瘦也按 1, 2, 3, 5, 8 长大，度数保住了！',
      prompt: '每个孩子最多丢 1 个儿子，剪到极限的最瘦合法树按斐波那契数列指数增长（这就是“斐波那契堆”名字的由来）。最大度数 D(n) 重新锁死在 O(log n)。地基稳了，现在只剩两个单次很贵的时间悬念：',
      leadExtraHtml: suspHtml,
      eyebrow: '度数保底 · 抛出两大时间悬念',
      nextText: '请出量杯，一对一化解'
    });
  }

  /* ---------- 屏 9：基于这棵树彻底讲清「实际代价」「水位」「均摊代价」三定义 ---------- */
  function screen9() {
    const h = buildStoryTreeB3();
    h.decreaseKey(8, 6);
    const p = state.s9Phase;

    const popBadges = p === 0
      ? [{ id: 8, text: '改键 +1 · 剪断 +1', dy: -46 }]
      : p === 3
        ? [{ id: 8, text: '实际干活 2', dy: -46 }, { id: 6, text: '新留橙点 +2', dx: 76, dy: -22, delay: 180 }]
        : null;

    drawForestOnMain(h, { focusIds: p === 0 ? [8] : [], popBadges });

    const showRoots = p >= 1;
    const showMarks = p >= 2;
    const showAmort = p >= 3;
    const tVal = showRoots ? 2 : 0;
    const mVal = showMarks ? 1 : 0;

    const titles = [
      '先定清楚：怎么数这棵树上干了多少活？',
      '水位：数一数树上留着多少以后要干的活',
      '每个橙点存 2 格，合起来就是势能 Φ = t + 2m',
      '均摊代价 ＝ 树上实际干的活 ＋ 树上新留下的活'
    ];
    const prompts = [
      '<b>实际代价</b>，就是这一步在树上真正动了几下手——每动一下记 1。回顾刚才把 26 降到 6：改键值 1 下、剪断父子边 1 下，所以实际代价是 <b>2</b>。',
      '右侧量杯里的<b>水位（势能）</b>，就是这棵树此刻挂着的“待清理工作量”。根表多留 1 个根，将来合并时最多多引发 1 次合并，所以 <b>1 个根存 1 格灰水</b>（当前 2 个根 → 2 格）。',
      '14 带了橙点：一旦以后再丢孩子触发级联剪切，它最多额外引发 1 次剪切动作 + 1 格留给自己当新根 = <b>2 格橙水</b>。合起来整棵树的水位 Φ = 2 + 2×1 = 4 格（点按右侧可单独高亮对应结点）。',
      '于是<b>均摊代价 ＝ 实际代价 ＋ 水位变化</b>。看刚才的 26 → 6：树上实际只动了 <b>2</b> 下，但多留下 1 个根（+1）和 1 个橙点（+2），水位从 1 涨到 4（新留给以后 <b>+3</b> 格活）。两项合记在这步头上：<b>均摊 ＝ 2 + 3 ＝ 5</b>！'
    ];
    const rulesHtml = p === 0
      ? `<div class="costRuleRow"><span>插/移根 <b>+1</b></span><span>改键值 <b>+1</b></span><span>剪断边 <b>+1</b></span><span>合并两树 <b>+1</b></span></div>`
      : '';
    const nextTexts = [
      '给 2 个根存灰水',
      '14 的橙点存几格？',
      '算第一笔均摊代价',
      '验证悬念 #2：级联剪切'
    ];

    setStageControls({
      wet: true,
      title: titles[p],
      prompt: prompts[p],
      leadExtraHtml: rulesHtml,
      allocation: p === 2 ? { spent: false, pay: '留给剪切 14', keep: '留给新根 14' } : null,
      eyebrow: ['定义 1 · 实际代价', '定义 2 · 根存灰水', '定义 2 · 标记存橙水', '定义 3 · 均摊代价'][p],
      extraText: p > 0 ? '退回上一步' : '',
      onExtra: () => { state.s9Phase = Math.max(0, state.s9Phase - 1); screen9(); },
      nextText: nextTexts[p],
      onNext: p < 3 ? () => { state.s9Phase++; screen9(); } : () => { state.s10Done = false; state.s10Guess = ''; goScreen(10); }
    });

    updateBalanceUI({
      t: tVal,
      m: mVal,
      phi: tVal + 2 * mVal,
      showMarkRow: showMarks,
      showFormula: showMarks,
      showDelta: showAmort,
      name: showMarks ? '水位势能' : '待清理水位',
      cost: showAmort
        ? { label: '刚才的操作　降键 26 → 6', actual: 2, deltaPhi: 3, amortized: 5, detail: '改键 1 + 剪断 1 = 实际 2；水位 1 → 4（新增 1 根 + 1 橙点 = +3）' }
        : null,
      animate: true
    });
    updateAuditLedger(
      auditHeap(h),
      showAmort
        ? '均摊代价 = 实际代价 (2) + 水位变化 (+3) = 5。悬停或点选右侧水层与贡献明细可聚焦对应结点。'
        : '本屏依次基于这棵树讲清“实际代价 → 水位势能 → 均摊代价”三个核心定义。',
      true
    );
  }

  /* ---------- 屏 10：级联剪切 × 水位纹丝不动（逐刀弹出树上 +1 气泡！） ---------- */
  function screen10() {
    const h = buildStoryTreeB3();
    h.decreaseKey(8, 6);
    let res = null;
    if (state.s10Done) res = h.decreaseKey(7, 5);

    drawForestOnMain(h, {
      focusIds: state.s10Done ? [] : [7],
      cutEdgeToIds: state.s10Done ? [] : [7],
      delayMap: state.s10Done ? { 6: 230 } : {},
      popBadges: state.s10Done
        ? [
            { id: 7, text: '改键+1 · 剪5 +1', dy: -46, delay: 40 },
            { id: 6, text: '级联剪14 +1', dy: -46, delay: 300 }
          ]
        : null
    });

    const st = h.stats();
    const reply = state.s10Done && state.s10Guess
      ? (state.s10Guess === '不变' ? '猜对了。' : `你选了“${state.s10Guess}”。`)
      : '';

    setStageControls({
      wet: true,
      title: state.s10Done ? '两刀过后，水位没动' : '现在把 21 降到 5，猜猜水位怎么变？',
      prompt: !state.s10Done
        ? '把 21 降到 5，会剪下 5，并让已有标记的 14 第二次失去孩子，触发级联剪切。先猜猜这棵树上的总水位会升高、不变，还是降低？'
        : `${reply}树上实际动了 3 下（改键 + 剪 5 + 级联剪 14）。但 14 原本挂在树上的 2 格橙水里，1 格抵掉了第二刀、1 格转灰水随新根 14 保留，新根 5 再补 1 格——总水位 4 → 4 分毫不差，均摊 ＝ 3 + 0 ＝ 3！`,
      allocation: state.s10Done ? { spent: true, pay: '已抵消第二刀', keep: '随新根 14 保留' } : null,
      eyebrow: state.s10Done ? '级联剪切 · 实际 3 / 均摊 3' : '再次降键',
      opSvg: opArrowSvg(21, 5),
      prediction: !state.s10Done,
      choices: !state.s10Done,
      nextHide: !state.s10Done,
      nextText: '验证悬念 #1：大合并势能释放',
      onNext: () => { state.s11Phase = 0; goScreen(11); }
    });

    updateBalanceUI({
      t: st.t,
      m: st.m,
      phi: st.phi,
      cost: res ? { ...res, label: '上次操作　降键 21 → 5' } : null,
      animate: true
    });
    updateAuditLedger(auditHeap(h), res ? `${res.detail}。实际代价 ${res.actual} + 水位变化 0 = 均摊代价 ${res.amortized}。` : '先选一个预测结果，立即看到级联剪切与水位同步变化。', true);
  }

  /* ---------- 屏 11：插 0 + 取 0 大合并放水（配树上动作气泡） ---------- */
  function screen11() {
    const h = buildStoryTreeB3();
    h.decreaseKey(8, 6);
    h.decreaseKey(7, 5);
    let res = null;
    if (state.s11Phase >= 1) res = h.insert(0, 10);
    if (state.s11Phase >= 2) {
      res = h.extractMin();
      state.storySnap = h.clone();
    }
    const st = h.stats();

    drawForestOnMain(h, {
      focusIds: state.s11Phase === 1 ? [10] : [],
      showMinBadge: true,
      popBadges: state.s11Phase === 1
        ? [{ id: 10, text: '插根 +1', dx: -6, dy: -56 }]
        : state.s11Phase === 2
          ? [{ id: 2, text: '移出1 + 合并3 + 查根1 = 5', dx: 158, dy: 4 }]
          : null
    });

    setStageControls({
      wet: true,
      title: state.s11Phase === 0 ? '先插入 0，再看同度合并怎样释放势能'
        : state.s11Phase === 1 ? '根表有 5 棵树了，现在取出最小的 0'
          : '这一次，根表积累的势能全部释放了',
      prompt: state.s11Phase === 0
        ? '现在根表有 4 棵树。先插入一个 0：直接放到根表不急着合并，更新 min 指针，树上根表树数 t(H) 增加 1，势能水位上升 1 格。'
        : state.s11Phase === 1
          ? '插入 0 实际只动 1 下，势能升到 5 格（均摊 1 + 1 = 2）。现在取出最小的 0，把剩下的 4 棵树经度数桶两两合并！'
          : '移走 0、连合三次、检查最后的根，树上实际忙活了 <b>5</b> 下，但根表树数 t(H) 从 5 骤降到 1——势能水位从 5 降到 1（ΔΦ = <b>−4</b>），均摊只记 <b>5 − 4 ＝ 1</b>！这棵小树先收好，接下来从空堆起步做一镜到底的逐步增量实验。',
      eyebrow: state.s11Phase === 0 ? '插入' : state.s11Phase === 1 ? '准备取最小' : '取最小值 · 势能集中释放',
      extraText: state.s11Phase > 0 ? '复原' : '',
      onExtra: () => { state.s11Phase = 0; screen11(); },
      nextText: state.s11Phase === 0 ? '插入一个 0' : state.s11Phase === 1 ? '取出最小值 0' : '开始有树单步增量实验',
      onNext: state.s11Phase < 2 ? () => { state.s11Phase++; screen11(); } : () => goScreen(12)
    });

    updateBalanceUI({
      t: st.t,
      m: st.m,
      phi: st.phi,
      cost: res ? { ...res, label: state.s11Phase === 1 ? '上次操作　插入 0' : '上次操作　取出最小值 0' } : null,
      animate: true
    });
    updateAuditLedger(auditHeap(h, { checkDistinctDegrees: state.s11Phase === 2 }), res ? `${res.detail}。实际代价 ${res.actual} + 水位变化 ${res.deltaPhi} = 均摊代价 ${res.amortized}。` : '点击右下角插入 0。', true);
  }

  /* ========================================================================
     第二段（屏 12–15）：同一张坐标系一镜到底压缩演化
     ======================================================================== */
  function renderExpScreen(screenId) {
    if (!state.expEng) state.expEng = createExperimentEngine();
    const eng = state.expEng;

    if (screenId === 13 && state.expCount < 10) state.expCount = 10;
    if (screenId === 14 && state.expCount < 100) state.expCount = 100;
    if (screenId === 15 && state.expCount < 100000) state.expCount = 100000;

    const hasTree = screenId === 12 || screenId === 13;
    setHidden($('#expTreeRow'), !hasTree);
    setHidden($('#expBetRow'), screenId !== 12);
    setHidden($('#expControlsBar'), screenId < 14);
    setHidden($('#expTrialBtns'), screenId !== 14);
    setHidden($('#expViewBtns'), screenId !== 14);
    setHidden($('#expTopicBtns'), screenId !== 15);
    setHidden($('#expTableWrap'), screenId !== 14);
    setHidden($('#expScaleTableWrap'), screenId !== 15);
    $('#expGraphWrap').classList.toggle('isMini', hasTree);

    if (screenId === 12) {
      $('.expTitle').textContent = '点一下，树动一下，底部折线落一点';
      $('.proofNo').textContent = `${state.expCount} / 10 次`;
      $('#expGuideNote').textContent = '另开一个空堆（初态势能 Φ₀ = 0，保证求和恒等式严格成立）。先猜哪类操作单步实际代价最高，再走完前 10 次，看着树上动作落进底部折线。';
    } else if (screenId === 13) {
      $('.expTitle').textContent = '树还在，加速滚到 100 次，看折线轴压缩';
      $('.proofNo').textContent = `${state.expCount} / 100 次`;
      $('#expGuideNote').textContent = state.expCount < 100
        ? '步长从 +5 提到 +10 再到 +40。同一张折线带留在原位，横纵轴实时平滑压缩——前 10 个点肉眼可见地挤向最左侧。'
        : '才跑了 100 次，树已经密得数不过来了。接下来把镜头拉远：收起具体的树，原位展开折线图和汇总表，一口气推到 10 万次。';
    } else if (screenId === 14) {
      $('.expTitle').textContent = '把同一串操作继续压缩到 10 万次';
      $('.proofNo').textContent = `已运行 ${fmt(state.expCount, 0)} 次`;
      $('#expGuideNote').textContent = '同一张图保持原位：每点下一档，旧曲线向左压成 1/10，下方汇总表自动长出新一行。注意看累计平均如何稳定，以及最大度数 max D 增长得多慢。';
    } else {
      $('.expTitle').textContent = '同一张图变形：按堆规模 n 看渐进复杂度';
      $('.proofNo').textContent = '同一批 10 万次操作';
      $('#expGuideNote').textContent = '把横轴从操作序号换成操作前的堆规模 n（对数刻度），分别看降键、取最小值和插入的组内峰值。';
    }

    $$('#expBetRow button').forEach(b => b.setAttribute('aria-pressed', String(state.expBet === b.dataset.bet)));
    if (screenId === 12 && state.expCount >= 10 && state.expBet) {
      const peak = eng.logs.slice(0, 10).reduce((a, b) => b.actual > a.actual ? b : a, eng.logs[0]);
      $('#expBetReply').textContent = peak.op === state.expBet
        ? `猜中了！前 10 步最贵正是「${peak.opName}」（实际 ${peak.actual}，均摊 ${peak.amort}）。`
        : `前 10 步最贵是第 ${peak.step} 步「${peak.opName}」（实际 ${peak.actual}，均摊 ${peak.amort}）。`;
    } else {
      $('#expBetReply').textContent = '';
    }

    if (hasTree) {
      const snap = eng.getTreeSnapshot(state.expCount);
      $('#expDesk').setAttribute('viewBox', '0 0 680 300');
      const layout = computeForestCoords(snap.forest, 680, 300, { usableW: 610, usableH: 210, centerY: 155, maxScale: state.expCount > 35 ? 0.68 : 0.86 });
      expCanvas.draw(layout.flat, layout.coords, {
        scale: layout.scale,
        rootIds: layout.rootIds,
        showRootLinks: true,
        emptyText: '空堆（点下方按钮落出第 1 个点）'
      });
      $('#expPhi').textContent = snap.stats.phi;
      $('#expTM').textContent = `${snap.stats.t} 根 · ${snap.stats.m} 标记`;
      $('#expNodeCount').textContent = `${snap.stats.n} 个`;
      expVessel.setLevel(snap.stats.t, snap.stats.phi, true);
    }

    if (screenId === 12 || screenId === 13) {
      const series = state.expCount > 0 ? eng.getTimeSeries(state.expCount, 'step') : [];
      const xMax = state.expCount <= 10 ? 10 : state.expCount <= 30 ? 30 : state.expCount <= 60 ? 60 : 100;
      const peakY = series.reduce((m, p) => Math.max(m, p.actual, p.amort), 6);
      $('#expAxisFocus').textContent = `单步代价（0–${xMax}）`;
      $('#expRightRead').textContent = state.expCount > 0 ? `第 ${state.expCount} 步` : '';
      expChart.render({
        mode: 'step',
        series,
        xMin: 0,
        xMax,
        yMax: Math.ceil((peakY + 1) / 2) * 2,
        xLabel: '操作序号',
        animate: true
      });
      if (state.expCount > 0) {
        const last = eng.logs[state.expCount - 1];
        $('#expLastLine').innerHTML = `第 <strong>${last.step}</strong> 步：${last.detail}（实际 <strong>${last.actual}</strong>，均摊 <strong>${last.amort}</strong>）`;
        $('#expAvgLine').innerHTML = `累计均值：实际 <strong>${last.meanActual.toFixed(2)}</strong> · 均摊 <strong>${last.meanAmort.toFixed(2)}</strong>`;
      } else {
        $('#expLastLine').textContent = '空堆就绪，等待第 1 步。';
        $('#expAvgLine').textContent = '';
      }
    } else if (screenId === 14) {
      const series = eng.getTimeSeries(state.expCount, state.expView);
      const peakY = series.reduce((m, p) => Math.max(m, p.actual, p.amort), 6);
      $('#expAxisFocus').textContent = state.expView === 'mean' ? '累计平均收敛' : '区间单步峰值';
      $('#expRightRead').textContent = `1 – ${fmt(state.expCount, 0)} 次`;
      expChart.render({
        mode: state.expView,
        series,
        xMin: 0,
        xMax: state.expCount,
        yMax: state.expView === 'mean' ? Math.max(6, Math.ceil(peakY + 1.5)) : Math.ceil(peakY * 1.12),
        xLabel: '操作序号',
        animate: true
      });
      const last = eng.logs[state.expCount - 1];
      $('#expLastLine').innerHTML = `当前结点 <strong>${fmt(last.sizeAfter, 0)}</strong>，最大度数 <strong>${last.maxDeg}</strong>`;
      $('#expAvgLine').innerHTML = `累计实际均值 <strong>${last.meanActual.toFixed(2)}</strong> ≤ 均摊均值 <strong>${last.meanAmort.toFixed(2)}</strong>`;

      $$('#expTrialBtns button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.run) === state.expCount)));
      $$('#expViewBtns button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.expView)));

      const ms = [10, 100, 1000, 10000, 100000].filter(m => m <= state.expCount);
      $('#expTableBody').innerHTML = ms.map(m => {
        const r = eng.getMilestoneRow(m);
        return `<tr><td>${fmt(m, 0)}</td><td>${fmt(r.sizeAfter, 0)}</td><td>${r.maxDeg}</td><td>${r.maxActual}</td><td>${r.meanActual.toFixed(2)}</td><td class="hi">${r.meanAmort.toFixed(2)}</td><td>${fmt(r.afterPhi, 0)}</td></tr>`;
      }).join('');
      const auditRes = eng.auditCurrent();
      $('#expLedgerNote').textContent = `势能恒等式核对：总均摊 (${fmt(last.cumAmort, 0)}) − 总实际 (${fmt(last.cumActual, 0)}) = 末态势能 Φ (${fmt(last.afterPhi, 0)})，且全堆 ${auditRes.summary}。`;
    } else {
      const res = eng.getScaleSeries(state.expScope, 100000);
      const peakY = res.series.reduce((m, p) => Math.max(m, p.actual, p.amort), 6);
      const labels = { dec: '降键', pop: '取最小值', ins: '插入' };
      $('#expAxisFocus').textContent = `按堆规模 n · ${labels[state.expScope]}`;
      $('#expRightRead').textContent = `共 ${fmt(res.opCount, 0)} 次`;
      expChart.render({
        mode: 'scale',
        series: res.series,
        xMin: 0,
        xMax: Math.max(14, Math.ceil(res.series[res.series.length - 1]?.x || 15)),
        yMax: Math.ceil(peakY * 1.18),
        xFormatter: v => fmt(Math.round(Math.pow(2, v)), 0),
        xLabel: '操作前堆规模 n（对数刻度）',
        animate: false,
        refLine: state.expScope === 'dec'
          ? { y: 5, label: '降键均摊天花板 ≤ 5' }
          : state.expScope === 'ins'
            ? { y: 2, label: '插入均摊恒为 2' }
            : null
      });
      $$('#expTopicBtns button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scope === state.expScope)));
      $('#expLastLine').innerHTML = `${labels[state.expScope]}：实际峰值 <strong>${res.peakA}</strong>，均摊峰值 <strong>${res.peakB}</strong>`;
      $('#expAvgLine').textContent = '移动指针查看具体规模区间';

      const dS = eng.getScaleSeries('dec', 100000), pS = eng.getScaleSeries('pop', 100000), iS = eng.getScaleSeries('ins', 100000);
      $('#expScaleTableBody').innerHTML = [
        ['降键 (Decrease-Key)', dS, '实际尖峰随级联起伏，均摊被水平常数 ≤ 5 压死'],
        ['取最小值 (Extract-Min)', pS, '实际峰值高，均摊沿对数横轴平缓上升'],
        ['插入 (Insert)', iS, '实际恒为 1，均摊恒为 2']
      ].map(([name, s, tr]) =>
        `<tr><td>${name}</td><td>${fmt(s.opCount, 0)}</td><td>${s.peakA}</td><td class="hi">${s.peakB}</td><td style="text-align:left;color:var(--sub);">${tr}</td></tr>`
      ).join('');
    }

    // 底部结论句（屏 14 动态同步当前样本量，绝不提前剧透 10 万次！）
    const footBtns = $('#expFootBtns');
    const prevHtml = `<button class="back" id="expBackBtn">← 上一屏</button>`;
    if (screenId === 12) {
      $('#expTakeaway').textContent = state.expCount < 10 ? '每次点击都会同步更新上方的堆和下方的折线。' : '前 10 个点落齐了，接下来逐步提速，看同一条折线如何压缩。';
      footBtns.innerHTML = prevHtml + (state.expCount < 10
        ? `<button class="sketchBtn" id="expAuto10">演完 10 步</button><button class="proofGo" id="expPlus1">执行下一步 (+1)</button>`
        : `<button class="proofGo" id="expGo13">开始提速压缩 (10 → 100) →</button>`);
      $('#expBackBtn').onclick = () => goScreen(11);
      if ($('#expPlus1')) $('#expPlus1').onclick = () => { state.expCount = Math.min(10, state.expCount + 1); renderExpScreen(12); };
      if ($('#expAuto10')) $('#expAuto10').onclick = () => {
        clearTimers();
        $('#expDesk').classList.add('fastMove');
        const tick = () => {
          if (state.expCount < 10) {
            state.expCount++;
            renderExpScreen(12);
            if (state.expCount < 10) later(tick, 320);
            else later(() => $('#expDesk').classList.remove('fastMove'), 260);
          }
        };
        tick();
      };
      if ($('#expGo13')) $('#expGo13').onclick = () => goScreen(13);
    } else if (screenId === 13) {
      $('#expTakeaway').textContent = state.expCount < 100 ? '注意底部坐标轴如何在原位平滑压缩，前 10 个点逐渐挤到最左侧。' : '树已经很密了，把镜头拉远到纯图表与汇总表。';
      const batchBtn = state.expCount < 30 ? ['连做 5 步 (+5)', 5, 30]
        : state.expCount < 60 ? ['连做 10 步 (+10)', 10, 60]
          : state.expCount < 100 ? ['一次推 40 步 (+40)', 40, 100] : null;
      footBtns.innerHTML = prevHtml + (batchBtn
        ? `<button class="proofGo" id="expBatchGo">${batchBtn[0]}</button>`
        : `<button class="proofGo" id="expGo14">拉远镜头，冲到 10 万次 →</button>`);
      $('#expBackBtn').onclick = () => goScreen(12);
      if (batchBtn) $('#expBatchGo').onclick = () => runExpBatch(batchBtn[1], batchBtn[2]);
      if ($('#expGo14')) $('#expGo14').onclick = () => goScreen(14);
    } else if (screenId === 14) {
      const last = eng.logs[state.expCount - 1];
      const nextT = state.expCount < 1000 ? 1000 : state.expCount < 10000 ? 10000 : state.expCount < 100000 ? 100000 : null;
      $('#expTakeaway').textContent = state.expCount < 1000
        ? `当前已跑 ${fmt(state.expCount, 0)} 次（最大度数 ${last.maxDeg}），继续推向 1 千、1 万、10 万次看看收敛趋势。`
        : state.expCount < 100000
          ? `推到 ${fmt(state.expCount, 0)} 次（${fmt(last.sizeAfter, 0)} 个结点），累计均值稳稳压在均摊之下，最大度数只爬到 ${last.maxDeg}。`
          : `样本放大到 10 万次（${fmt(last.sizeAfter, 0)} 个结点），实际均值始终压在均摊之下，最大度数只爬到 ${last.maxDeg}！`;
      footBtns.innerHTML = prevHtml +
        (nextT ? `<button class="proofGo" id="expNextT">推到 ${fmt(nextT, 0)} 次 →</button><button class="sketchBtn" id="expGo15">直接看规模 n</button>`
          : `<button class="proofGo" id="expGo15">换横轴看堆规模 n →</button>`);
      $('#expBackBtn').onclick = () => goScreen(13);
      if (nextT) $('#expNextT').onclick = () => { state.expCount = nextT; renderExpScreen(14); };
      $('#expGo15').onclick = () => goScreen(15);
    } else {
      $('#expTakeaway').textContent = '10 万次跑得很稳——但如果有人故意构造最刁钻的输入，还能守住吗？';
      footBtns.innerHTML = prevHtml + `<button class="proofGo" id="expGo16">进入简洁证明 →</button>`;
      $('#expBackBtn').onclick = () => goScreen(14);
      $('#expGo16').onclick = () => goScreen(16);
    }
  }

  function runExpBatch(delta, cap) {
    clearTimers();
    $('#expDesk').classList.add('fastMove');
    const target = Math.min(cap, state.expCount + delta);
    const steps = delta <= 5 ? delta : delta <= 10 ? 5 : 8;
    const stride = Math.ceil((target - state.expCount) / steps);
    const tick = () => {
      if (state.expCount < target) {
        state.expCount = Math.min(target, state.expCount + stride);
        renderExpScreen(13);
        if (state.expCount < target) later(tick, 180);
        else later(() => $('#expDesk').classList.remove('fastMove'), 260);
      }
    };
    tick();
  }

  /* ========================================================================
     第三段（屏 16–19）：可视化易懂简洁证明（纯白无框 + 主次按钮层级清晰）
     ======================================================================== */
  function renderProofScreen(screenId) {
    const body = $('#proofBody');
    const line = $('#proofStepsLine');

    if (screenId === 16) {
      $('.expTitle').textContent = '基于这棵树看：为什么“总均摊”一定兜得住“总实际”？';
      $('.proofNo').textContent = '简洁证明 · 1 / 3';
      const c = state.s16Done;

      const miniNode = (x, y, label, accent = false, struck = false) =>
        `<g transform="translate(${x} ${y})" style="opacity:${struck ? 0.35 : 1};">` +
        `<circle r="13.5" fill="${accent ? 'var(--orange)' : '#fff'}" stroke="var(--ink)" stroke-width="2.2"/>` +
        `<text y="5" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${label}</text>` +
        (struck ? `<line x1="-15" y1="11" x2="15" y2="-11" stroke="var(--copper)" stroke-width="2.4"/>` : '') +
        `</g>`;

      const svg0 = `<svg viewBox="0 0 180 112"><text x="90" y="56" text-anchor="middle" font-size="15" fill="var(--sub)">空树</text></svg>`;
      const svg1 = `<svg viewBox="0 0 180 112">` +
        `<line x1="28" y1="44" x2="152" y2="44" stroke="#bfbeb9" stroke-width="1.6" stroke-dasharray="4 4"/>` +
        miniNode(28, 44, '1', !c, c) + miniNode(69, 44, '3', false, false) +
        miniNode(111, 44, '9', !c, c) + miniNode(152, 44, '14', false, false) +
        `<text x="90" y="98" text-anchor="middle" font-size="12" fill="var(--sub)">新留 4 个根 (+4)</text></svg>`;
      const svg2 = `<svg viewBox="0 0 180 112">` +
        `<line x1="60" y1="26" x2="124" y2="26" stroke="#bfbeb9" stroke-width="1.6" stroke-dasharray="4 4"/>` +
        `<line x1="60" y1="26" x2="60" y2="62" stroke="var(--ink)" stroke-width="2.2"/>` +
        miniNode(60, 26, '3', false, false) + miniNode(60, 62, '9', false, false) + miniNode(124, 26, '14', false, false) +
        `<text x="90" y="98" text-anchor="middle" font-size="12" fill="var(--copper)">清掉 2 个根 (−2)</text></svg>`;
      const svg3 = `<svg viewBox="0 0 180 112">` +
        `<line x1="36" y1="44" x2="144" y2="44" stroke="#bfbeb9" stroke-width="1.6" stroke-dasharray="4 4"/>` +
        miniNode(36, 44, '3', true, false) + miniNode(90, 44, '14', true, false) + miniNode(144, 44, '2', true, false) +
        `<text x="90" y="98" text-anchor="middle" font-size="12" fill="var(--copper)">最后留着 3 个根</text></svg>`;

      body.innerHTML =
        `<p class="proofIntro">从一棵<b>空树（水位 0）</b>开始，连续做 3 步真实操作。注意看树上每一个散根“放上去 (+1)”和“被合并清掉 (−1)”怎样一一抵平：</p>` +
        `<div class="treeSeq">` +
        `<div class="treeStepCol"><div class="treeStepHead">起点 · 空树</div>${svg0}<div class="treeStepStat">0 根 · 水位 <b>0</b></div></div>` +
        `<div class="treeStepCol"><div class="treeStepHead">① 插入 1, 3, 9, 14</div>${svg1}<div class="treeStepStat">实际 <b>4</b> · 水位 0→4 (<span class="hi">+4</span>)<br>均摊 <b>8</b></div></div>` +
        `<div class="treeStepCol"><div class="treeStepHead">② 取出 1 并合并</div>${svg2}<div class="treeStepStat">实际 <b>4</b> · 水位 4→2 (<span class="hi">−2</span>)<br>均摊 <b>2</b></div></div>` +
        `<div class="treeStepCol isEnd"><div class="treeStepHead">③ 9 降到 2 剪下</div>${svg3}<div class="treeStepStat">实际 <b>2</b> · 水位 2→3 (<span class="hi">+1</span>)<br>均摊 <b>3</b></div></div>` +
        `</div>` +
        `<div class="treeMatchRow">` +
        `<span><b>总均摊 (13)</b> ＝</span>` +
        `<span class="treeToken">实际干的活 (4+4+2 = <b>10</b>)</span>` +
        `<span>＋</span>` +
        `<span class="treeToken isBirth ${c ? 'struck' : ''}">① 放上去的 2 根 (+2)</span>` +
        `<span class="treeToken isClear ${c ? 'struck' : ''}">② 合并清掉的 2 根 (−2)</span>` +
        `<span style="display:inline-flex;align-items:center;gap:8px;white-space:nowrap;"><span>＋</span><span class="treeToken isStay">最后还留在树上的 3 根 (+3)</span></span>` +
        `</div>` +
        (c
          ? `<div class="conclusion"><b>中途放上去、后来又被清掉的根（或橙点），一加一减正好抵平！</b>整串操作合起来只剩：<b>总均摊 (13) ＝ 树上实际干的总活 (10) ＋ 最后留在树上的根和橙点 (3)</b>。因为从空树（0）起步，最后树上留着的根和橙点绝不可能小于 0（末态水位 ≥ 0），所以对任意输入序列永远成立：<b>总实际 ≤ 总均摊</b>！</div>`
          : `<p class="proofIntro" style="text-align:center;">注意第 ① 步放上去的根 1 和 9，在第 ② 步就被合并清掉了。点右下角把它们成对划消，看最后剩下什么。</p>`) +
        `<details class="boundNote"><summary>查看严格代数式（望远镜求和）</summary><p><span class="mathExpr">∑<sub>i=1</sub><sup>k</sup> ĉ<sub>i</sub> = ∑<sub>i=1</sub><sup>k</sup> (c<sub>i</sub> + Φ<sub>i</sub> − Φ<sub>i−1</sub>) = ∑<sub>i=1</sub><sup>k</sup> c<sub>i</sub> + Φ<sub>k</sub> − Φ<sub>0</sub></span>由于空树初态 Φ<sub>0</sub> = 0，且末态树上根数和橙点数非负（Φ<sub>k</sub> = t<sub>k</sub> + 2m<sub>k</sub> ≥ 0），立得 ∑ c<sub>i</sub> ≤ ∑ ĉ<sub>i</sub>。</p></details>`;

      line.innerHTML =
        `<button class="readback" id="pBack">← 回到实验</button>` +
        `<div class="guideBtns">` +
        (!c
          ? `<button class="readback" id="pNext">跳过</button><button class="continue" id="pAct">成对划消看总和</button>`
          : `<button class="sketchBtn" id="pAct">还原步骤</button><button class="continue" id="pNext">下一步：单步均摊上界 →</button>`) +
        `</div>`;
      $('#pBack').onclick = () => goScreen(15);
      $('#pAct').onclick = () => { state.s16Done = !state.s16Done; renderProofScreen(16); };
      $('#pNext').onclick = () => goScreen(17);
      return;
    }

    if (screenId === 17) {
      $('.expTitle').textContent = '上下两排代数项一划，最耗时的项全抵消了';
      $('.proofNo').textContent = '简洁证明 · 2 / 3';
      const tab = state.s17Tab;
      const done = state.s17Done[tab];

      let inner = '';
      if (tab === 'dec') {
        inner =
          `<div class="pairGridWrap"><div class="pairGrid cols5">` +
          `<span class="chipLabel">实际干活</span>` +
          `<span class="chip">改键 1</span><span class="chip">首刀 1</span>` +
          `<span class="chip ${done ? 'struck' : ''}">级联 #1</span>` +
          `<span class="chip ${done ? 'struck' : ''}">级联 #2</span>` +
          `<span class="chip ${done ? 'struck' : ''}">… 级联 #(c−1)</span>` +
          `<span class="chipLabel">水位变化</span>` +
          `<span class="chip gray">新根 +1</span><span class="chip water">新标记 ≤ +2</span>` +
          `<span class="chip water ${done ? 'struck' : ''}">老标记净退 −1</span>` +
          `<span class="chip water ${done ? 'struck' : ''}">老标记净退 −1</span>` +
          `<span class="chip water ${done ? 'struck' : ''}">… 老标记 −1</span>` +
          `</div></div>` +
          `<div class="conclusion">${done ? '右侧每一刀级联剪切都被正下方老标记净退的 1 格水精准抵消，无论连剪多长，永远只剩左边两列常数块（≤ 5）→ <b>均摊 O(1)</b>。' : '每个触发级联的结点都是老标记：清 2 格水、留 1 格新根灰水 = 净退 1 格。点击右下角把上下列成对划消！'}</div>` +
          `<details class="boundNote"><summary>查看 Decrease-Key 代数式</summary><p>设共剪 c ≥ 1 刀：实际代价 1 + c，势能变化 ΔΦ ≤ c + 2(1 − (c − 1)) = 4 − c，相加得 ĉ ≤ 5 = O(1)。</p></details>`;
      } else if (tab === 'pop') {
        inner =
          `<div class="pairGridWrap"><div class="pairGrid cols3">` +
          `<span class="chipLabel">实际干活</span>` +
          `<span class="chip ${done ? 'struck' : ''}">原有 t 个散根 (+t)</span>` +
          `<span class="chip">最小根孩子 d ≤ D(n)</span>` +
          `<span class="chip">剩余根 r ≤ D(n)+1</span>` +
          `<span class="chipLabel">水位变化</span>` +
          `<span class="chip gray ${done ? 'struck' : ''}">旧根灰水倒空 (−t)</span>` +
          `<span class="chip water">标记数不增 (Δm ≤ 0)</span>` +
          `<span class="chip gray">剩余根存水 (+r)</span>` +
          `</div></div>` +
          `<div class="conclusion">${done ? '第一列原本最耗时的旧根数 +t 被旧根灰水 −t 一把划掉！剩下的全被最大度数 D(n) 锁住 → <b>Extract-Min（及 Delete）均摊 O(D(n))</b>。' : '点击右下角，看第一列旧根数 +t 怎样与旧根释放的 −t 成对划消！'}</div>` +
          `<details class="boundNote"><summary>查看 Extract-Min 与 Delete 代数式</summary><p>实际 O(t + D(n))，ΔΦ ≤ (D(n) + 1) − t，相加得均摊 O(D(n))。Delete(H, x) = 降键到 −∞（O(1)）+ 取最小（O(D(n))）= O(D(n))。</p></details>`;
      } else {
        inner =
          `<div class="pairGridWrap"><div class="pairGrid cols4">` +
          `<span class="chipLabel">操作</span><span class="chip">Insert（插入）</span><span class="chip">Union（合并）</span><span class="chip">Minimum（查最小）</span><span class="chip">Delete（删除）</span>` +
          `<span class="chipLabel">实际 + ΔΦ</span><span class="chip gray">1 + 1 = 2</span><span class="chip gray">O(1) + 0</span><span class="chip gray">O(1) + 0</span><span class="chip water">降键 + 取最小</span>` +
          `<span class="chipLabel">均摊结果</span><span class="chip water"><b>O(1)</b></span><span class="chip water"><b>O(1)</b></span><span class="chip water"><b>O(1)</b></span><span class="chip water"><b>O(D(n))</b></span>` +
          `</div></div>` +
          `<div class="conclusion">Insert、Union、Minimum 均只动常数指针且水位最多加 1，立得 <b>O(1)</b>；Delete 拆成降键到 −∞ 与取最小两步，立得 <b>O(D(n))</b>。</div>`;
      }

      body.innerHTML =
        `<div class="topicBtns" style="margin-bottom:12px;">` +
        `<button data-p17="dec" aria-pressed="${tab === 'dec'}">1. Decrease-Key（划掉 c）</button>` +
        `<button data-p17="pop" aria-pressed="${tab === 'pop'}">2. Extract-Min（划掉 t）</button>` +
        `<button data-p17="other" aria-pressed="${tab === 'other'}">3. Insert · Union · Delete</button>` +
        `</div>` + inner;

      $$('[data-p17]', body).forEach(b => b.onclick = () => { state.s17Tab = b.dataset.p17; renderProofScreen(17); });
      const needAct = tab !== 'other' && !done;
      line.innerHTML =
        `<button class="readback" id="pBack">← 上一步</button>` +
        `<div class="guideBtns">` +
        (needAct
          ? `<button class="readback" id="pNext">跳过</button><button class="continue" id="pAct">上下成对划消</button>`
          : (tab !== 'other' ? `<button class="sketchBtn" id="pAct">复原代数项</button>` : '') +
            `<button class="continue" id="pNext">${tab === 'dec' ? '看 Extract-Min 抵消 →' : '最后一步：封顶 D(n) = O(log n) →'}</button>`) +
        `</div>`;
      $('#pBack').onclick = () => goScreen(16);
      if ($('#pAct')) $('#pAct').onclick = () => { state.s17Done[tab] = !state.s17Done[tab]; renderProofScreen(17); };
      $('#pNext').onclick = () => {
        if (!needAct && tab === 'dec') { state.s17Tab = 'pop'; renderProofScreen(17); }
        else goScreen(18);
      };
      return;
    }

    if (screenId === 18) {
      $('.expTitle').innerHTML = '用一维 DP 数组看懂：为什么最大度数 ≤ ⌊log<sub>φ</sub> n⌋？';
      $('.proofNo').textContent = '简洁证明 · 3 / 3';
      const ci = state.s18Child;
      const dpMax = state.s18DpMax;      // 2..6
      const k = state.s18DpFocus;        // 当前聚焦查看的 k (2..dpMax)
      const dpVals = [1, 2, 3, 5, 8, 13, 21];

      // 递归构造度数为 deg 的标准最瘦合法树（精准包含 dp[deg] 个结点）
      let seqId = 1;
      function buildMinFibTree(deg) {
        const node = { id: seqId++, deg, children: [] };
        if (deg === 1) {
          node.children.push(buildMinFibTree(0));
        } else if (deg >= 2) {
          node.children.push(buildMinFibTree(0));
          for (let i = 2; i <= deg; i++) {
            node.children.push(buildMinFibTree(i - 2));
          }
        }
        return node;
      }

      // 绘制一维 DP 数组格子 dp[0..6] + 彻底分层的两条转移弧线（零压线零重叠）
      function renderDpArraySvg() {
        const cellW = 92, cellH = 48, gap = 14, startX = 24, boxY = 76;
        const totalW = startX * 2 + 7 * cellW + 6 * gap;
        const cx = idx => startX + idx * (cellW + gap) + cellW / 2;

        let s = `<svg viewBox="0 0 ${totalW} 144" role="group" aria-label="一维 DP 数组 dp[0..6]">`;
        // 上层高拱橙弧：dp[k-2] → dp[k]；下层低拱黑弧：dp[k-1] → dp[k]，两者垂直彻底错开！
        const x2 = cx(k - 2), x1 = cx(k - 1), xk = cx(k);
        s += `<path d="M${x2} ${boxY}Q${(x2 + xk) / 2} -4 ${xk - 10} ${boxY - 2}" fill="none" stroke="var(--orange)" stroke-width="2.4" stroke-dasharray="6 4"/>`;
        s += `<path d="M${x1} ${boxY}Q${(x1 + xk) / 2} 42 ${xk + 8} ${boxY - 2}" fill="none" stroke="var(--ink)" stroke-width="2.2"/>`;
        s += `<text x="${((x2 + xk) / 2).toFixed(1)}" y="18" text-anchor="middle" font-size="13" font-weight="600" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:6px;">+ 新孩子 dp[${k - 2}] = ${dpVals[k - 2]}</text>`;
        s += `<text x="${((x1 + xk) / 2).toFixed(1)}" y="53" text-anchor="middle" font-size="12.5" fill="var(--ink)" style="paint-order:stroke;stroke:#fff;stroke-width:6px;">+ dp[${k - 1}] = ${dpVals[k - 1]}</text>`;

        for (let i = 0; i <= 6; i++) {
          const x = startX + i * (cellW + gap);
          const known = i <= dpMax;
          const isCur = i === k;
          const isP1 = i === k - 1;
          const isP2 = i === k - 2;
          const clickable = i >= 2 && i <= dpMax;
          const fill = isCur ? 'var(--orange)' : '#fff';
          const stroke = isP2 ? 'var(--orange)' : 'var(--ink)';
          const sw = (isCur || isP1 || isP2) ? 2.8 : 1.7;
          const dash = known ? '' : 'stroke-dasharray="5 5"';

          s += `<g class="${clickable ? 'pick' : ''}" data-dp-idx="${i}" ${clickable ? 'tabindex="0" role="button" aria-label="查看 dp[' + i + ']"' : ''}>` +
            `<rect x="${x}" y="${boxY}" width="${cellW}" height="${cellH}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${dash} opacity="${known ? 1 : 0.45}"/>` +
            `<text x="${x + cellW / 2}" y="${boxY + 31}" text-anchor="middle" font-size="22" font-weight="600" fill="${isP2 ? 'var(--copper)' : 'var(--ink)'}">${known ? dpVals[i] : '?'}</text>` +
            `<text x="${x + cellW / 2}" y="${boxY + cellH + 18}" text-anchor="middle" font-size="13" fill="${isCur ? 'var(--copper)' : 'var(--sub)'}">dp[${i}]</text>` +
            `</g>`;
        }
        return s + '</svg>';
      }

      // 动态绘制度 k 最瘦树（左虚线框 = dp[k-1]，右虚线框 = 新挂的第 k 个孩子 dp[k-2]）
      function renderAssembledTreeSvg(deg) {
        seqId = 1;
        const root = buildMinFibTree(deg);
        const rightChild = root.children[root.children.length - 1];
        const rightSet = new Set();
        (function markRight(nd) {
          rightSet.add(nd.id);
          nd.children.forEach(markRight);
        })(rightChild);

        const layout = computeForestCoords([root], 360, 148, { usableW: 312, usableH: 96, centerY: 74, maxScale: 0.52 });
        const r = Math.max(5.2, Math.min(10.5, 22 * layout.scale));

        // 分别计算左半边（dp[k-1]）与右半边（dp[k-2]）的包围盒
        let lMinX = 999, lMaxX = -999, lMinY = 999, lMaxY = -999;
        let rMinX = 999, rMaxX = -999, rMinY = 999, rMaxY = -999;
        for (const [id, [x, y]] of layout.coords) {
          if (rightSet.has(id)) {
            rMinX = Math.min(rMinX, x); rMaxX = Math.max(rMaxX, x);
            rMinY = Math.min(rMinY, y); rMaxY = Math.max(rMaxY, y);
          } else {
            lMinX = Math.min(lMinX, x); lMaxX = Math.max(lMaxX, x);
            lMinY = Math.min(lMinY, y); lMaxY = Math.max(lMaxY, y);
          }
        }
        const pad = r + 7;
        let s = `<svg viewBox="0 0 360 164">`;
        // 左虚线框：dp[k-1]
        s += `<rect x="${(lMinX - pad).toFixed(1)}" y="${(lMinY - pad).toFixed(1)}" width="${(lMaxX - lMinX + pad * 2).toFixed(1)}" height="${(lMaxY - lMinY + pad * 2).toFixed(1)}" rx="6" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
        // 右虚线框：dp[k-2]
        s += `<rect x="${(rMinX - pad).toFixed(1)}" y="${(rMinY - pad).toFixed(1)}" width="${(rMaxX - rMinX + pad * 2).toFixed(1)}" height="${(rMaxY - rMinY + pad * 2).toFixed(1)}" rx="6" fill="none" stroke="var(--orange)" stroke-width="1.8" stroke-dasharray="5 4"/>`;

        for (const e of layout.edges) {
          const p = layout.coords.get(e.from), c = layout.coords.get(e.to);
          const isBridge = e.from === root.id && e.to === rightChild.id;
          s += `<path class="branches ${isBridge ? 'activeEdge' : ''}" style="stroke-width:${isBridge ? 2.5 : 1.8}" d="${branchPath(e.to, c[0], c[1], p[0], p[1])}"/>`;
        }
        for (const [id, [x, y]] of layout.coords) {
          const isRightRoot = id === rightChild.id;
          const inRight = rightSet.has(id);
          s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${isRightRoot ? 'var(--orange)' : '#fff'}" stroke="${inRight ? 'var(--copper)' : 'var(--ink)'}" stroke-width="2"/>`;
        }
        // 保证左框与右框底部标签始终保持充足间距（彻底消除 k=2 时粘连）
        const leftLblX = Math.min((lMinX + lMaxX) / 2, 118);
        const rightLblX = Math.max((rMinX + rMaxX) / 2, 248);
        s += `<text x="${leftLblX.toFixed(1)}" y="156" text-anchor="middle" font-size="12.5" fill="var(--sub)">左框 dp[${deg - 1}] = ${dpVals[deg - 1]} 点</text>`;
        s += `<text x="${rightLblX.toFixed(1)}" y="156" text-anchor="middle" font-size="12.5" fill="var(--copper)">右框 dp[${deg - 2}] = ${dpVals[deg - 2]} 点</text>`;
        return s + '</svg>';
      }

      body.innerHTML =
        `<div class="dpSection">` +
        `<div class="dpFormulaLine">` +
        `<span>定义 <b>dp[k]</b> ＝ 度数为 k 的合法子树，<b>最少</b>必须包含的结点数（边界 dp[0]=1，dp[1]=2）</span>` +
        `<span class="dpEq">dp[${k}] = <span class="prev1">dp[${k - 1}]</span> + <span class="prev2">dp[${k - 2}]</span> = ${dpVals[k - 1]} + ${dpVals[k - 2]} = <b>${dpVals[k]}</b></span>` +
        `</div>` +
        `<div class="dpArraySvgWrap" id="p18DpArr">${renderDpArraySvg()}</div>` +
        `</div>` +
        `<div class="twoFigs">` +
        `<div class="figBlock"><h4>① 为什么第 k 个孩子至少要 dp[k−2] 个点？<span style="white-space:nowrap;">（点选 y<sub>1</sub>..y<sub>4</sub>）</span></h4><svg id="p18Q" viewBox="0 0 340 156"></svg>` +
        `<p class="figNote">第 <b>${ci}</b> 个孩子 y<sub>${ci}</sub> 刚同度挂上时，x 已有 ${ci - 1} 个孩子，故当时度数 ≥ ${ci - 1}；标记规则最多丢 1 个儿子，现必有 <b>deg(y<sub>${ci}</sub>) ≥ ${Math.max(0, ci - 2)}</b>。</p></div>` +
        `<div class="figBlock"><h4>② 这棵树直接由两棵旧最瘦树拼出来（共 ${dpVals[k]} 个点）</h4>${renderAssembledTreeSvg(k)}` +
        `<p class="figNote"><b>dp[${k - 1}]</b> 已经凑好了“根 + 前 ${k - 1} 个孩子”；再挂上第 ${k} 个孩子（至少 <b>dp[${k - 2}]</b> 个点），就是 <b>dp[${k}] = dp[${k - 1}] + dp[${k - 2}]</b>！</p></div>` +
        `</div>` +
        (state.s18Show20
          ? `<div class="dpMilestoneStrip"><span>继续填表指数暴涨：</span><span>dp[6] = <b>21</b></span><span>→</span><span>dp[10] = <b>144</b></span><span>→</span><span>dp[15] = <b>1,597</b></span><span>→</span><span>dp[20] = <b>17,711</b>（≥ φ<sup>20</sup>）</span></div>`
          : '') +
        `<div class="conclusion">${state.s18Show20 ? '数组值 <b>dp[k] ≥ φ<sup>k</sup></b>（φ ≈ 1.618）随度数指数暴涨：度 20 就至少要 17,711 个点！反过来，整堆有 n 个结点时，数组下标 k 绝不会超过 <b>D(n) ≤ ⌊log<sub>φ</sub> n⌋ = O(log n)</b>——Extract-Min 和 Delete 彻底封顶为 <b>O(log n)</b>！' : `已填到 dp[${dpMax}] = ${dpVals[dpMax]}。继续往后填表，看数组值怎样按斐波那契数列指数暴涨！`}</div>` +
        `<details class="boundNote"><summary>展开完整教材证明（引理 19.1 – 19.3）</summary><p>按接入顺序设 x 的孩子为 y<sub>1</sub>,…,y<sub>k</sub>，则 y<sub>i</sub>.deg ≥ i−2（i ≥ 2）。令 dp[k] = s<sub>k</sub>（s<sub>0</sub>=1, s<sub>1</sub>=2），直接展开即 s<sub>k</sub> ≥ 2 + ∑<sub>i=2</sub><sup>k</sup> s<sub>i−2</sub>，相减等价于 dp[k] = dp[k−1] + dp[k−2] = F<sub>k+2</sub> ≥ φ<sup>k</sup>。故 n ≥ dp[D(n)] ≥ φ<sup>D(n)</sup> ⇒ D(n) ≤ ⌊log<sub>φ</sub> n⌋。</p></details>`;

      // 绑定一维 DP 数组已算格子点击回看
      $$('[data-dp-idx]', $('#p18DpArr')).forEach(g => {
        const idx = Number(g.dataset.dpIdx);
        if (idx >= 2 && idx <= dpMax) {
          const pick = () => { state.s18DpFocus = idx; renderProofScreen(18); };
          g.onclick = pick;
          g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
        }
      });

      // 绘制左图：孩子排队
      const xs = [52, 128, 204, 284];
      let qh = '';
      xs.forEach((x, idx) => {
        const i = idx + 1;
        qh += `<path class="branches ${i === ci ? 'activeEdge' : ''}" style="stroke-width:${i === ci ? 3.2 : 2.3}" d="${branchPath(i, x, 108, 168, 30)}"/>`;
      });
      qh += `<g transform="translate(168 30)"><circle r="18" fill="#fff" stroke="var(--ink)" stroke-width="2.8"/><text y="6" text-anchor="middle" font-size="17" font-weight="600">x</text></g>`;
      xs.forEach((x, idx) => {
        const i = idx + 1, f = i === ci;
        qh += `<g class="pick" data-ci="${i}" tabindex="0" role="button" aria-label="孩子 y${i}" transform="translate(${x} 108)">` +
          `<circle class="circle ${f ? 'focusNode' : ''}" style="stroke-width:2.8" r="20"/>` +
          `<text y="5" text-anchor="middle" font-size="16" font-weight="600">y<tspan dy="4" font-size="11.5">${i}</tspan></text>` +
          `<text y="36" text-anchor="middle" font-size="13" fill="${f ? 'var(--copper)' : 'var(--sub)'}">≥ ${Math.max(0, i - 2)}</text></g>`;
      });
      $('#p18Q').innerHTML = qh;
      $$('[data-ci]', $('#p18Q')).forEach(g => {
        const pick = () => { state.s18Child = Number(g.dataset.ci); renderProofScreen(18); };
        g.onclick = pick;
        g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
      });

      // 底部推进按钮：逐格填 dp[3..6] → 推到 dp[20] → 回到 Dijkstra
      const nextActLabel = dpMax < 6
        ? `算下一格 dp[${dpMax + 1}]`
        : !state.s18Show20
          ? '继续推到 dp[20] 看暴涨 →'
          : '';

      line.innerHTML =
        `<button class="readback" id="pBack">← 上一步</button>` +
        `<div class="guideBtns">` +
        (nextActLabel
          ? `<button class="readback" id="pNext">跳过</button><button class="continue" id="pDpStep">${nextActLabel}</button>`
          : `<button class="sketchBtn" id="pDpReset">重填一次</button><button class="continue" id="pNext">回到开篇的 Dijkstra →</button>`) +
        `</div>`;

      $('#pBack').onclick = () => goScreen(17);
      $('#pNext').onclick = () => goScreen(19);
      if ($('#pDpStep')) {
        $('#pDpStep').onclick = () => {
          if (state.s18DpMax < 6) {
            state.s18DpMax++;
            state.s18DpFocus = state.s18DpMax;
          } else {
            state.s18Show20 = true;
          }
          renderProofScreen(18);
        };
      }
      if ($('#pDpReset')) {
        $('#pDpReset').onclick = () => {
          state.s18DpMax = 2;
          state.s18DpFocus = 2;
          state.s18Show20 = false;
          renderProofScreen(18);
        };
      }
      return;
    }

    // 屏 19：回到 Dijkstra + 终局对照表
    $('.expTitle').textContent = '回到开篇的 Dijkstra：复杂度全部证明完毕';
    $('.proofNo').textContent = '完美闭环';
    body.innerHTML =
      `<p class="proofIntro">同样还是最多 V 次取最小、最多 E 次降键松弛，换上斐波那契堆后，高频降键的对数因子彻底消失了：</p>` +
      `<div class="conclusion">` +
      `二叉堆 Dijkstra：<span class="mathExpr" style="display:inline;">O((V + E) log V)</span><br>` +
      `斐波那契堆 Dijkstra：<span class="mathExpr" style="display:inline;color:var(--copper);font-weight:700;">O(E + V log V)</span>` +
      `</div>` +
      `<div class="cleanTableWrap"><table class="cleanTable">` +
      `<thead><tr><th>操作</th><th>二叉最小堆（最坏）</th><th>斐波那契堆（均摊）</th></tr></thead><tbody>` +
      COMPLEXITY_TABLE.map(r =>
        `<tr><td>${r.op}</td><td style="font-family:Georgia,serif;">${r.bin}</td><td class="${r.highlight ? 'hi' : ''}" style="font-family:Georgia,serif;">${r.fib}</td></tr>`
      ).join('') +
      `</tbody></table></div>` +
      `<p class="figNote" style="margin-top:12px;">工程实践注脚：斐波那契堆在理论上极优，特别适合 Extract-Min 与 Delete 远少于 Insert 与 Decrease-Key 的场景；但在常规工程应用中，由于多指针带来的较大常数系数和实现复杂度，往往仍优先考虑二叉堆或配对堆。</p>`;

    line.innerHTML =
      `<button class="readback" id="pBack">← 上一步</button>` +
      `<div class="guideBtns"><button class="sketchBtn" id="pSbEmpty">从空堆进沙盒</button><button class="continue" id="pSbStory">带着故事里的堆进沙盒 →</button></div>`;
    $('#pBack').onclick = () => goScreen(18);
    $('#pSbEmpty').onclick = () => openSandbox('empty');
    $('#pSbStory').onclick = () => openSandbox('story');
  }

  /* ========================================================================
     自由沙盒：完整 7 操作 + 双堆 Union + 撤销 + 5 项内部结构实时审计
     ======================================================================== */
  function curHeap() {
    return state.sbActive === 'h1' ? state.sbH1 : state.sbH2;
  }

  function pushUndo() {
    state.sbHistory.push({
      h1: state.sbH1.clone(),
      h2: state.sbH2.clone(),
      active: state.sbActive,
      selected: state.sbSelected,
      cost: state.sbLastCost ? { ...state.sbLastCost } : null,
      msg: state.sbMsg
    });
    if (state.sbHistory.length > 40) state.sbHistory.shift();
  }

  function renderSandbox() {
    const h = curHeap();
    const st = h.stats();
    const report = auditHeap(h);

    if (state.sbSelected !== null && !h.nodeMap.has(state.sbSelected)) state.sbSelected = null;
    const sel = state.sbSelected !== null ? h.nodeMap.get(state.sbSelected) : null;

    $('#sbH1N').textContent = state.sbH1.n;
    $('#sbH2N').textContent = state.sbH2.n;
    $('#sbSwitchH1').classList.toggle('activeTab', state.sbActive === 'h1');
    $('#sbSwitchH2').classList.toggle('activeTab', state.sbActive === 'h2');
    $('#sbUndo').disabled = !state.sbHistory.length;
    $('[data-act="lower"]', sandboxLab).disabled = !sel;
    $('[data-act="delete"]', sandboxLab).disabled = !sel;
    $('[data-act="min"]', sandboxLab).disabled = h.n === 0;
    $('[data-act="peek"]', sandboxLab).disabled = h.n === 0;

    // 切到 H2 时合并按钮动态切换文案为“并入主堆 H₁”
    const unionBtn = $('[data-act="union"]', sandboxLab);
    unionBtn.textContent = state.sbActive === 'h1' ? '合并 H₂' : '并入主堆 H₁';
    const otherEmpty = state.sbActive === 'h1' ? state.sbH2.n === 0 : state.sbH1.n === 0;
    unionBtn.disabled = state.sbH1.n === 0 && state.sbH2.n === 0 || otherEmpty;

    $('#sbSelection').textContent = sel
      ? `已选 ${state.sbActive === 'h1' ? 'H₁' : 'H₂'} 结点 ${sel.key}（度 ${sel.degree}，${sel.parent ? '父 ' + sel.parent.key : '根'}，${sel.mark ? '已标记' : '未标记'}）`
      : `当前编辑 ${state.sbActive === 'h1' ? '主堆 H₁' : '辅助堆 H₂'} · 点击图中任意结点即可降键或删除`;

    if (sel && !state.sbKeepInput) $('#sbVal').value = Math.max(-99, sel.key - 5);
    state.sbKeepInput = false;

    const fb = $('#sbFeedback');
    fb.textContent = state.sbMsg;
    fb.classList.toggle('isError', !!state.sbMsgError);

    drawForestOnMain(h, {
      pickAll: true,
      showMinBadge: true,
      focusIds: sel ? [sel.id] : [],
      onNodeClick: (id) => {
        state.sbSelected = state.sbSelected === id ? null : id;
        state.sbMsgError = false;
        renderSandbox();
      }
    });

    updateBalanceUI({
      t: st.t,
      m: st.m,
      phi: st.phi,
      cost: state.sbLastCost,
      animate: true
    });
    updateAuditLedger(report, state.sbLastCost ? `${state.sbLastCost.detail}（实际 ${state.sbLastCost.actual}，均摊 ${state.sbLastCost.amortized}）` : report.summary, true);
  }

  function applySandbox(act) {
    const h = curHeap();
    const sel = state.sbSelected !== null ? h.nodeMap.get(state.sbSelected) : null;
    const val = Number($('#sbVal').value);
    state.sbMsgError = false;

    if (act === 'insert') {
      if (!Number.isFinite(val)) {
        state.sbMsg = '请输入有效整数。';
        state.sbMsgError = true;
        state.sbKeepInput = true;
        return renderSandbox();
      }
      pushUndo();
      const res = h.insert(Math.round(val));
      state.sbSelected = res.node.id;
      state.sbLastCost = { ...res, label: `上次操作　插入 ${Math.round(val)}` };
      state.sbMsg = `已将 ${Math.round(val)} 直接放入根表（O(1)）。`;
      $('#sbVal').value = Math.floor(Math.random() * 88) + 2;
      state.sbKeepInput = true;
    } else if (act === 'lower') {
      if (!sel) return;
      if (!Number.isFinite(val) || val >= sel.key) {
        state.sbMsg = `降键失败：新值 ${val} 必须严格小于当前键值 ${sel.key}。`;
        state.sbMsgError = true;
        state.sbKeepInput = true; // 保留用户输入方便修改
        return renderSandbox();
      }
      pushUndo();
      const res = h.decreaseKey(sel, Math.round(val));
      state.sbLastCost = { ...res, label: `上次操作　降键 ${res.oldKey} → ${res.newKey}` };
      state.sbMsg = res.detail + '。';
    } else if (act === 'delete') {
      if (!sel) return;
      pushUndo();
      const res = h.deleteNode(sel);
      state.sbSelected = null;
      state.sbLastCost = { ...res, label: `上次操作　删除 ${res.removedKey}` };
      state.sbMsg = res.detail + '。';
    } else if (act === 'min') {
      if (h.n === 0) return;
      pushUndo();
      const res = h.extractMin();
      state.sbSelected = null;
      state.sbLastCost = { ...res, label: `上次操作　取出最小 ${res.removed.key}` };
      state.sbMsg = res.detail + '。';
    } else if (act === 'peek') {
      const m = h.minimum();
      if (!m) return;
      state.sbSelected = m.id;
      state.sbLastCost = { actual: 1, deltaPhi: 0, amortized: 1, detail: `查询 H.min = ${m.key}`, label: `上次操作　查最小 ${m.key}` };
      state.sbMsg = `直接读取 H.min 指针：最小值为 ${m.key}（O(1)）。`;
    } else if (act === 'union') {
      pushUndo();
      const res = FibonacciHeap.union(state.sbH1, state.sbH2);
      state.sbH1 = res.heap;
      state.sbH2 = FibonacciHeap.makeHeap();
      state.sbActive = 'h1';
      state.sbSelected = null;
      state.sbLastCost = { ...res, label: '上次操作　Union(H₁, H₂)' };
      state.sbMsg = '已 O(1) 拼接 H₁ 与 H₂ 的根表，结果留在主堆 H₁。';
    } else if (act === 'example') {
      pushUndo();
      if (state.sbActive === 'h1') state.sbH1 = buildStoryTreeB3();
      else state.sbH2 = makeDefaultH2();
      state.sbSelected = null;
      state.sbLastCost = null;
      state.sbMsg = '已载入经典教学示例。';
    } else if (act === 'random') {
      pushUndo();
      for (let i = 0; i < 5; i++) h.insert(Math.floor(Math.random() * 92) + 1);
      state.sbLastCost = { actual: 5, deltaPhi: 5, amortized: 10, detail: '插入 5 个随机结点', label: '上次操作　+5 随机点' };
      state.sbMsg = '连续插入 5 个随机结点进根表。';
    } else if (act === 'clear') {
      pushUndo();
      if (state.sbActive === 'h1') state.sbH1 = FibonacciHeap.makeHeap();
      else state.sbH2 = FibonacciHeap.makeHeap();
      state.sbSelected = null;
      state.sbLastCost = null;
      state.sbMsg = '已执行 Make-Heap，重建空堆。';
    }
    renderSandbox();
  }

  /* ------------------------------------------------------------------------
     全局事件绑定（顶栏/目录/字体切换由 SiteShell 统一接管并持久化 ds_site_face_v1）
     ------------------------------------------------------------------------ */
  function bindEvents() {
    $$('#storySteps .choices button').forEach(b => {
      b.onclick = () => { state.s10Guess = b.dataset.guess; state.s10Done = true; screen10(); };
    });

    $$('#mainBalance [data-part]').forEach(b => {
      const k = b.dataset.part;
      b.onpointerenter = e => { if (e.pointerType === 'mouse') spotlight(k, false); };
      b.onpointerleave = () => spotlight('', false);
      b.onclick = () => spotlight(k, true);
    });

    $$('#expBetRow button').forEach(b => {
      b.onclick = () => { state.expBet = b.dataset.bet; renderExpScreen(12); };
    });
    $$('#expTrialBtns button').forEach(b => {
      b.onclick = () => { state.expCount = Number(b.dataset.run); renderExpScreen(14); };
    });
    $$('#expViewBtns button').forEach(b => {
      b.onclick = () => { state.expView = b.dataset.view; renderExpScreen(14); };
    });
    $$('#expTopicBtns button').forEach(b => {
      b.onclick = () => { state.expScope = b.dataset.scope; renderExpScreen(15); };
    });

    $$('#sandboxLab [data-act]').forEach(b => b.onclick = () => applySandbox(b.dataset.act));
    $('#sbSwitchH1').onclick = () => { state.sbActive = 'h1'; state.sbSelected = null; state.sbMsg = '已切换到主堆 H₁。'; state.sbMsgError = false; renderSandbox(); };
    $('#sbSwitchH2').onclick = () => { state.sbActive = 'h2'; state.sbSelected = null; state.sbMsg = '已切换到辅助堆 H₂。'; state.sbMsgError = false; renderSandbox(); };
    $('#sbUndo').onclick = () => {
      if (!state.sbHistory.length) return;
      const snap = state.sbHistory.pop();
      state.sbH1 = snap.h1; state.sbH2 = snap.h2; state.sbActive = snap.active;
      state.sbSelected = snap.selected; state.sbLastCost = snap.cost; state.sbMsg = '已撤销上一步。';
      state.sbMsgError = false;
      renderSandbox();
    };
    $('#sbAgain').onclick = () => goScreen(1);

    paper.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        state.pinnedSpot = '';
        spotlight('');
        const m = $('.tocMenu');
        if (m) m.hidden = true;
      }
    });
  }

  initShell();
  bindEvents();
  goScreen(1);
})();
