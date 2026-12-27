/* ==========================================================================
   第 11 讲：图与图遍历（13 屏极简引导推演 + 4 预设自由沙盒 + 5 项定理审计）
   保留完整算法内核与 Node.js module.exports 出口
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     一、预设图定义（完整保留课件原例 4 套预设）
     ======================================================================== */
  const PRESETS = {
    slide7: {
      id: 'slide7',
      name: '课件原例：7 点有向图',
      directed: true,
      defaultStart: 'A',
      nodes: [
        { id: 'A', x: 88, y: 74, stampDx: -36, stampDy: -22 },
        { id: 'B', x: 244, y: 150, stampDx: 0, stampDy: -34 },
        { id: 'C', x: 244, y: 262, stampDx: 0, stampDy: 35 },
        { id: 'D', x: 410, y: 74, stampDx: 36, stampDy: -22 },
        { id: 'E', x: 410, y: 262, stampDx: 38, stampDy: 32 },
        { id: 'F', x: 88, y: 262, stampDx: -38, stampDy: 28 },
        { id: 'G', x: 512, y: 168, stampDx: 44, stampDy: 0 }
      ],
      // 严格对照课件 p22 & p31 的 13 条有向边
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'F'],
        ['B', 'C'], ['B', 'D'],
        ['D', 'A'], ['D', 'C'],
        ['E', 'C'], ['E', 'G'],
        ['F', 'A'], ['F', 'C'],
        ['G', 'D'], ['G', 'E']
      ]
    },
    undirCC: {
      id: 'undirCC',
      name: '多连通分量无向图（3 分量）',
      directed: false,
      defaultStart: 'A',
      nodes: [
        { id: 'A', x: 84, y: 86, stampDx: -34, stampDy: -22 },
        { id: 'B', x: 214, y: 74, stampDx: 0, stampDy: -34 },
        { id: 'C', x: 214, y: 216, stampDx: 0, stampDy: 35 },
        { id: 'D', x: 84, y: 238, stampDx: -34, stampDy: 26 },
        { id: 'E', x: 352, y: 98, stampDx: 0, stampDy: -34 },
        { id: 'F', x: 352, y: 234, stampDx: 0, stampDy: 35 },
        { id: 'G', x: 492, y: 98, stampDx: 34, stampDy: -22 },
        { id: 'H', x: 492, y: 234, stampDx: 34, stampDy: 28 }
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'], ['A', 'C'],
        ['E', 'F'],
        ['G', 'H']
      ]
    },
    multiBranch: {
      id: 'multiBranch',
      name: '含环与多分支有向图（8 点）',
      directed: true,
      defaultStart: 'A',
      nodes: [
        { id: 'A', x: 78, y: 168, stampDx: -36, stampDy: 0 },
        { id: 'B', x: 204, y: 76, stampDx: 0, stampDy: -34 },
        { id: 'C', x: 204, y: 258, stampDx: 0, stampDy: 35 },
        { id: 'D', x: 352, y: 76, stampDx: 0, stampDy: -34 },
        { id: 'E', x: 352, y: 170, stampDx: 34, stampDy: -24 },
        { id: 'F', x: 352, y: 262, stampDx: 0, stampDy: 35 },
        { id: 'G', x: 500, y: 108, stampDx: 38, stampDy: -18 },
        { id: 'H', x: 500, y: 234, stampDx: 38, stampDy: 22 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'E'],
        ['B', 'D'], ['B', 'E'],
        ['C', 'F'],
        ['D', 'B'], ['D', 'G'],
        ['E', 'F'], ['E', 'H'],
        ['F', 'C'],
        ['G', 'E'], ['G', 'H'],
        ['H', 'D']
      ]
    },
    storeUndir6: {
      id: 'storeUndir6',
      name: '6 点对称无向图',
      directed: false,
      defaultStart: 'A',
      nodes: [
        { id: 'A', x: 98, y: 86 },
        { id: 'B', x: 280, y: 66 },
        { id: 'C', x: 462, y: 92 },
        { id: 'D', x: 112, y: 240 },
        { id: 'E', x: 296, y: 248 },
        { id: 'F', x: 472, y: 232 }
      ],
      edges: [
        ['A', 'B'], ['A', 'D'], ['B', 'C'], ['B', 'D'],
        ['B', 'E'], ['C', 'F'], ['D', 'E'], ['E', 'F']
      ]
    }
  };

  /* 屏 1 专用 6 点导入图（左侧 {A,B,C,D} 含环，右侧 {E,F} 彼此不连通） */
  const INTRO_GRAPH = {
    id: 'intro6',
    name: '含环且不连通 6 点图',
    directed: false,
    defaultStart: 'A',
    nodes: [
      { id: 'A', x: 104, y: 94 },
      { id: 'B', x: 248, y: 78 },
      { id: 'C', x: 274, y: 218 },
      { id: 'D', x: 114, y: 224 },
      { id: 'E', x: 432, y: 98 },
      { id: 'F', x: 476, y: 218 }
    ],
    edges: [
      ['A', 'B'], ['B', 'D'], ['D', 'A'], ['B', 'C'], ['C', 'D'],
      ['E', 'F']
    ]
  };

  function cloneGraph(presetOrGraph) {
    return {
      id: presetOrGraph.id || 'custom',
      name: presetOrGraph.name || '自定义图',
      directed: !!presetOrGraph.directed,
      defaultStart: presetOrGraph.defaultStart || (presetOrGraph.nodes[0] && presetOrGraph.nodes[0].id) || 'A',
      nodes: presetOrGraph.nodes.map(n => ({ ...n })),
      edges: presetOrGraph.edges.map(e => [e[0], e[1]])
    };
  }

  function edgeKey(u, v, directed) {
    if (directed) return `${u}->${v}`;
    return u < v ? `${u}--${v}` : `${v}--${u}`;
  }

  function dirKey(u, v) {
    return `${u}->${v}`;
  }

  /* ========================================================================
     二、核心图算法引擎（完整保留，供页面与 Node 自测直接调用）
     ======================================================================== */
  function sortIds(ids, order = 'asc') {
    const arr = [...ids];
    arr.sort((a, b) => order === 'desc' ? b.localeCompare(a) : a.localeCompare(b));
    return arr;
  }

  function buildSweepOrder(graph, order = 'asc', startId = null) {
    const ids = sortIds(graph.nodes.map(n => n.id), order);
    if (startId && ids.includes(startId)) {
      return [startId, ...ids.filter(id => id !== startId)];
    }
    return ids;
  }

  function buildAdj(graph, order = 'asc') {
    const adj = {};
    for (const n of graph.nodes) adj[n.id] = [];
    for (const [u, v] of graph.edges) {
      if (!adj[u] || !adj[v]) continue;
      if (!adj[u].includes(v)) adj[u].push(v);
      if (!graph.directed && u !== v && !adj[v].includes(u)) {
        adj[v].push(u);
      }
    }
    for (const k of Object.keys(adj)) {
      adj[k] = sortIds(adj[k], order);
    }
    return adj;
  }

  function runDFSTrace(graph, opts = {}) {
    const order = opts.order || 'asc';
    const fullSweep = opts.fullSweep !== false;
    const startId = opts.startId || graph.defaultStart || (graph.nodes[0] && graph.nodes[0].id);
    const adj = buildAdj(graph, order);
    const sweepOrder = fullSweep ? buildSweepOrder(graph, order, startId) : (startId ? [startId] : []);

    const color = {};
    const d = {};
    const f = {};
    const parent = {};
    const treeId = {};
    const depth = {};
    for (const n of graph.nodes) {
      color[n.id] = 'white';
      d[n.id] = null;
      f[n.id] = null;
      parent[n.id] = null;
      treeId[n.id] = 0;
      depth[n.id] = 0;
    }

    const edgeClass = {};
    const dirEdgeClass = {};
    const edgeColorOnCheck = {}; // 记录每条边检查瞬间终点的颜色（便于屏 9 点击单边展示判据）
    const snapshotsBeforeDiscover = {};
    const discoverOrder = [];
    const finishOrder = [];
    const treeRoots = [];
    const frames = [];
    const stack = [];
    let time = 0;
    let edgeChecks = 0;
    let curTree = 0;

    function pushFrame(extra) {
      frames.push({
        step: frames.length,
        time,
        color: { ...color },
        d: { ...d },
        f: { ...f },
        parent: { ...parent },
        treeId: { ...treeId },
        stack: [...stack],
        edgeClass: { ...edgeClass },
        dirEdgeClass: { ...dirEdgeClass },
        edgeChecks,
        discoverOrder: [...discoverOrder],
        finishOrder: [...finishOrder],
        activeNode: null,
        activeEdge: null,
        activeEdgeType: null,
        traceLine: 0,
        note: '',
        ...extra
      });
    }

    pushFrame({
      action: 'init',
      traceLine: 1,
      note: `初始化：所有 ${graph.nodes.length} 个顶点置为 white，全局时钟 time = 0。`
    });

    function dfsVisit(v, dep) {
      snapshotsBeforeDiscover[v] = { ...color };

      color[v] = 'gray';
      time += 1;
      d[v] = time;
      treeId[v] = curTree;
      depth[v] = dep;
      discoverOrder.push(v);
      stack.push(v);

      pushFrame({
        action: 'discover',
        activeNode: v,
        traceLine: 2,
        note: `发现顶点 ${v}（Preorder）：置 gray，d[${v}] = ${time}，压入调用栈。`
      });

      const neighbors = adj[v] || [];
      for (const w of neighbors) {
        edgeChecks += 1;
        const dk = dirKey(v, w);
        const ek = edgeKey(v, w, graph.directed);
        edgeColorOnCheck[dk] = color[w];

        if (color[w] === 'white') {
          parent[w] = v;
          edgeClass[ek] = 'TE';
          dirEdgeClass[dk] = 'TE';
          pushFrame({
            action: 'check',
            activeNode: v,
            activeEdge: [v, w],
            activeEdgeType: 'TE',
            traceLine: 5,
            note: `检查 (${v}, ${w})：${w} 为 white → 树边 T.E，parent[${w}] = ${v}，递归进入 ${w}。`
          });
          dfsVisit(w, dep + 1);
        } else if (!graph.directed) {
          if (parent[v] === w && edgeClass[ek] === 'TE') {
            dirEdgeClass[dk] = 'TE_REV';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              activeEdgeType: 'TE_REV',
              traceLine: 8,
              note: `反向半边 (${v}, ${w})：${w} 是父结点（gray），跳过不递归。`
            });
          } else if (color[w] === 'gray') {
            edgeClass[ek] = 'BE';
            dirEdgeClass[dk] = 'BE';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              activeEdgeType: 'BE',
              traceLine: 8,
              note: `检查 (${v}, ${w})：${w} 为 gray 且非父结点 → 回边 B.E（发现无向环）。`
            });
          } else {
            dirEdgeClass[dk] = 'BE_REV';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              activeEdgeType: 'BE_REV',
              traceLine: 8,
              note: `反向半边 (${v}, ${w})：${w} 已完成（black），属回边 B.E 的对称反向半边。`
            });
          }
        } else {
          if (color[w] === 'gray') {
            edgeClass[ek] = 'BE';
            dirEdgeClass[dk] = 'BE';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              activeEdgeType: 'BE',
              traceLine: 8,
              note: `检查 (${v}, ${w})：${w} 仍为 gray（在栈中，是祖先）→ 回边 B.E（存在有向环）。`
            });
          } else if (d[v] < d[w]) {
            edgeClass[ek] = 'DE';
            dirEdgeClass[dk] = 'DE';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              activeEdgeType: 'DE',
              traceLine: 8,
              note: `检查 (${v}, ${w})：${w} 为 black 且 d[${v}]=${d[v]} < d[${w}]=${d[w]} → 前向边 D.E。`
            });
          } else {
            edgeClass[ek] = 'CE';
            dirEdgeClass[dk] = 'CE';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              activeEdgeType: 'CE',
              traceLine: 8,
              note: `检查 (${v}, ${w})：${w} 为 black 且 f[${w}]=${f[w]} < d[${v}]=${d[v]} → 横叉边 C.E。`
            });
          }
        }
      }

      time += 1;
      f[v] = time;
      color[v] = 'black';
      finishOrder.push(v);
      stack.pop();

      pushFrame({
        action: 'finish',
        activeNode: v,
        traceLine: 10,
        note: `完成顶点 ${v}（Postorder）：出边扫完，f[${v}] = ${time}，置 black 并出栈。`
      });
    }

    for (const v of sweepOrder) {
      if (color[v] === 'white') {
        curTree += 1;
        treeRoots.push(v);
        parent[v] = null;
        dfsVisit(v, 0);
      }
    }

    pushFrame({
      action: 'done',
      traceLine: 11,
      note: fullSweep
        ? `Sweep 结束：生成 ${curTree} 棵 DFS 树（根：${treeRoots.join('、')}），time = ${time}，检查边 ${edgeChecks} 次。`
        : `单源 DFS 结束：从 ${startId} 到达 ${discoverOrder.length}/${graph.nodes.length} 点，检查边 ${edgeChecks} 次。`
    });

    return {
      graph,
      order,
      startId,
      fullSweep,
      adj,
      sweepOrder,
      color,
      d,
      f,
      parent,
      treeId,
      depth,
      treeRoots,
      discoverOrder,
      finishOrder,
      edgeClass,
      dirEdgeClass,
      edgeColorOnCheck,
      snapshotsBeforeDiscover,
      edgeChecks,
      time,
      frames
    };
  }

  function runBFS(graph, opts = {}) {
    const order = opts.order || 'asc';
    const fullSweep = !!opts.fullSweep;
    const startId = opts.startId || graph.defaultStart || (graph.nodes[0] && graph.nodes[0].id);
    const adj = buildAdj(graph, order);
    const sweepOrder = fullSweep ? buildSweepOrder(graph, order, startId) : (startId ? [startId] : []);

    const color = {};
    const dist = {};
    const parent = {};
    for (const n of graph.nodes) {
      color[n.id] = 'white';
      dist[n.id] = Infinity;
      parent[n.id] = null;
    }

    const queue = [];
    const edgeClass = {};
    const processedOrder = [];
    const frames = [];
    let edgeChecks = 0;

    function pushFrame(extra) {
      frames.push({
        step: frames.length,
        color: { ...color },
        dist: { ...dist },
        parent: { ...parent },
        queue: [...queue],
        edgeClass: { ...edgeClass },
        processedOrder: [...processedOrder],
        edgeChecks,
        activeNode: null,
        activeEdge: null,
        note: '',
        ...extra
      });
    }

    pushFrame({
      action: 'init',
      note: `初始化 BFS：全图 white，队列 pending 为空，起点 ${startId}。`
    });

    for (const s of sweepOrder) {
      if (color[s] !== 'white') continue;
      color[s] = 'gray';
      dist[s] = 0;
      parent[s] = null;
      queue.push(s);
      pushFrame({
        action: 'enqueue',
        activeNode: s,
        note: `发现起点 ${s}：置 gray，dist[${s}] = 0，入队 pending。`
      });

      while (queue.length > 0) {
        const v = queue.shift();
        pushFrame({
          action: 'dequeue',
          activeNode: v,
          note: `出队顶点 ${v}（dist = ${dist[v]}），扫描其邻居并推进下一层。`
        });

        for (const w of adj[v] || []) {
          edgeChecks += 1;
          const ek = edgeKey(v, w, graph.directed);
          if (color[w] === 'white') {
            color[w] = 'gray';
            parent[w] = v;
            dist[w] = dist[v] + 1;
            queue.push(w);
            edgeClass[ek] = 'TE';
            pushFrame({
              action: 'discover',
              activeNode: v,
              activeEdge: [v, w],
              note: `扫描 (${v}, ${w})：${w} 为 white → 染 gray，dist[${w}] = ${dist[w]}，记录树边并入队。`
            });
          } else {
            if (!edgeClass[ek]) edgeClass[ek] = 'CE';
            pushFrame({
              action: 'check',
              activeNode: v,
              activeEdge: [v, w],
              note: `扫描 (${v}, ${w})：${w} 已为 ${color[w]}（dist=${dist[w]}），跳过不重入队。`
            });
          }
        }

        processedOrder.push(v);
        color[v] = 'black';
        pushFrame({
          action: 'finish',
          activeNode: v,
          note: `完成顶点 ${v} 的唯一一次出队处理，置 black。`
        });
      }
    }

    const unreachable = graph.nodes.map(n => n.id).filter(id => color[id] === 'white');
    pushFrame({
      action: 'done',
      note: unreachable.length
        ? `BFS 结束：处理 ${processedOrder.length} 点（${processedOrder.join(' → ')}），不可达 {${unreachable.join(', ')}}，检查边 ${edgeChecks} 次。`
        : `BFS 结束：全部 ${processedOrder.length} 点完成（${processedOrder.join(' → ')}），检查边 ${edgeChecks} 次。`
    });

    return {
      graph,
      startId,
      fullSweep,
      adj,
      color,
      dist,
      parent,
      edgeClass,
      processedOrder,
      edgeChecks,
      frames
    };
  }

  function runConnectedComponents(graph, order = 'asc') {
    const g = { ...cloneGraph(graph), directed: false };
    const adj = buildAdj(g, order);
    const ids = sortIds(g.nodes.map(n => n.id), order);
    const color = {};
    const cc = {};
    const parent = {};
    for (const id of ids) {
      color[id] = 'white';
      cc[id] = null;
      parent[id] = null;
    }

    const edgeClass = {};
    const stack = [];
    const frames = [];
    const components = [];
    let dfsCalls = 0;
    let edgeChecks = 0;

    function snap(extra) {
      frames.push({
        step: frames.length,
        color: { ...color },
        cc: { ...cc },
        parent: { ...parent },
        stack: [...stack],
        edgeClass: { ...edgeClass },
        dfsCalls,
        edgeChecks,
        activeNode: null,
        activeEdge: null,
        note: '',
        ...extra
      });
    }

    snap({
      action: 'init',
      note: `初始化：${ids.length} 个顶点置 white，${g.edges.length} 条无向边对应 ${2 * g.edges.length} 个邻接表项。`
    });

    function ccDFS(v, ccNum) {
      dfsCalls += 1;
      color[v] = 'gray';
      cc[v] = ccNum;
      stack.push(v);
      snap({
        action: 'enter',
        activeNode: v,
        note: `ccDFS(${v}, cc=${ccNum})：置 gray，标记 cc[${v}] = ${ccNum}（第 ${dfsCalls} 次调用）。`
      });

      for (const w of adj[v]) {
        edgeChecks += 1;
        const ek = edgeKey(v, w, false);
        if (color[w] === 'white') {
          parent[w] = v;
          edgeClass[ek] = 'TE';
          snap({
            action: 'check',
            activeNode: v,
            activeEdge: [v, w],
            note: `扫表项 ${v} → ${w}（white）：建树边并递归 ccDFS(${w}, ${ccNum})。`
          });
          ccDFS(w, ccNum);
        } else {
          if (!edgeClass[ek]) edgeClass[ek] = 'BE';
          snap({
            action: 'check',
            activeNode: v,
            activeEdge: [v, w],
            note: `扫表项 ${v} → ${w}（${color[w]}）：已访问跳过（累计扫描 ${edgeChecks} 次）。`
          });
        }
      }

      color[v] = 'black';
      stack.pop();
      snap({
        action: 'leave',
        activeNode: v,
        note: `${v} 邻居扫完：置 black，回溯出栈。`
      });
    }

    for (const v of ids) {
      if (color[v] === 'white') {
        components.push(v);
        ccDFS(v, v);
      }
    }

    snap({
      action: 'done',
      note: `完成：共 ${components.length} 个分量（${components.join('、')}）；ccDFS=${dfsCalls}=n，表项扫描=${edgeChecks}=2m ⇒ Θ(n+m)。`
    });

    return { graph: g, adj, cc, components, dfsCalls, edgeChecks, frames };
  }

  function computeWhitePathInfo(graph, dfsRes, v) {
    const colorSnap = dfsRes.snapshotsBeforeDiscover[v] || {};
    const adj = dfsRes.adj;

    const whiteReachable = new Set();
    const whitePathEdges = new Set();
    const blockedEdges = new Set();

    if (colorSnap[v] === 'white') {
      const q = [v];
      whiteReachable.add(v);
      while (q.length > 0) {
        const u = q.shift();
        for (const w of adj[u] || []) {
          if (colorSnap[w] === 'white') {
            whitePathEdges.add(dirKey(u, w));
            if (!whiteReachable.has(w)) {
              whiteReachable.add(w);
              q.push(w);
            }
          } else {
            blockedEdges.add(dirKey(u, w));
          }
        }
      }
    }

    const descendants = new Set();
    const dv = dfsRes.d[v];
    const fv = dfsRes.f[v];
    for (const n of graph.nodes) {
      const x = n.id;
      if (dfsRes.d[x] !== null && dfsRes.d[x] >= dv && dfsRes.f[x] <= fv) {
        descendants.add(x);
      }
    }

    const whiteArr = sortIds([...whiteReachable], 'asc');
    const descArr = sortIds([...descendants], 'asc');
    const equal = whiteArr.length === descArr.length && whiteArr.every((id, idx) => id === descArr[idx]);

    return {
      v,
      discoverTime: dv,
      finishTime: fv,
      colorSnap,
      whiteReachable: whiteArr,
      descendants: descArr,
      whitePathEdges,
      blockedEdges,
      equal
    };
  }

  function analyzePairInterval(dfsRes, u, v) {
    const du = dfsRes.d[u], fu = dfsRes.f[u];
    const dv = dfsRes.d[v], fv = dfsRes.f[v];
    if (u === v) {
      return { relation: 'same', mid: [], text: `同一顶点 ${u}，active(${u}) = [${du}, ${fu}]。` };
    }
    if (du < dv && fv < fu) {
      const mid = dfsRes.graph.nodes
        .map(n => n.id)
        .filter(x => x !== u && x !== v && du < dfsRes.d[x] && dfsRes.d[x] < dv && fv < dfsRes.f[x] && dfsRes.f[x] < fu);
      return {
        relation: 'u_contains_v',
        mid,
        text: `active(${v})=[${dv},${fv}] ⊂ active(${u})=[${du},${fu}] ⇒ ${v} 是 ${u} 的真后代` +
          (mid.length ? `（中间顶点 ${mid.join('、')} 满足严格嵌套）` : `（无中间顶点，${u} 是 ${v} 的直接父结点）`)
      };
    }
    if (dv < du && fu < fv) {
      const mid = dfsRes.graph.nodes
        .map(n => n.id)
        .filter(x => x !== u && x !== v && dv < dfsRes.d[x] && dfsRes.d[x] < du && fu < dfsRes.f[x] && dfsRes.f[x] < fv);
      return {
        relation: 'v_contains_u',
        mid,
        text: `active(${u})=[${du},${fu}] ⊂ active(${v})=[${dv},${fv}] ⇒ ${u} 是 ${v} 的真后代（${v} 是 ${u} 的祖先）`
      };
    }
    if (fv < du) {
      return {
        relation: 'v_before_u',
        mid: [],
        text: `active(${v})=[${dv},${fv}] 严格位于 active(${u})=[${du},${fu}] 之前（f[${v}]=${fv} < d[${u}]=${du}），两区间互斥`
      };
    }
    if (fu < dv) {
      return {
        relation: 'u_before_v',
        mid: [],
        text: `active(${u})=[${du},${fu}] 严格位于 active(${v})=[${dv},${fv}] 之前（f[${u}]=${fu} < d[${v}]=${dv}），两区间互斥`
      };
    }
    return { relation: 'overlap', mid: [], text: '检测到非法部分重叠！' };
  }

  function auditDFSProperties(graph, opts = {}) {
    const dfsRes = runDFSTrace(graph, {
      startId: opts.startId || graph.defaultStart,
      order: opts.order || 'asc',
      fullSweep: true
    });
    const ids = graph.nodes.map(n => n.id);
    const n = ids.length;
    const m = graph.edges.length;

    const seenTimes = new Set();
    let check1Ok = true;
    for (const v of ids) {
      const dv = dfsRes.d[v], fv = dfsRes.f[v];
      if (!Number.isInteger(dv) || !Number.isInteger(fv) || dv < 1 || fv > 2 * n || dv >= fv) {
        check1Ok = false;
      } else {
        seenTimes.add(dv);
        seenTimes.add(fv);
      }
    }
    if (seenTimes.size !== 2 * n) check1Ok = false;

    function isAncestor(anc, node) {
      let cur = node;
      while (cur !== null && cur !== undefined) {
        if (cur === anc) return true;
        cur = dfsRes.parent[cur];
      }
      return false;
    }
    let pairCount = 0;
    let nestedCount = 0;
    let disjointCount = 0;
    let check2Ok = true;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        pairCount += 1;
        const u = ids[i], v = ids[j];
        const info = analyzePairInterval(dfsRes, u, v);
        if (info.relation === 'overlap') {
          check2Ok = false;
        } else if (info.relation === 'u_contains_v') {
          nestedCount += 1;
          if (!isAncestor(u, v)) check2Ok = false;
        } else if (info.relation === 'v_contains_u') {
          nestedCount += 1;
          if (!isAncestor(v, u)) check2Ok = false;
        } else {
          disjointCount += 1;
          if (isAncestor(u, v) || isAncestor(v, u)) check2Ok = false;
        }
      }
    }

    let check3Ok = true;
    const typeCounts = { TE: 0, BE: 0, DE: 0, CE: 0 };
    const mismatchEdges = [];
    if (graph.directed) {
      for (const [v, w] of graph.edges) {
        const ek = edgeKey(v, w, true);
        const actualType = dfsRes.edgeClass[ek];
        if (actualType && typeCounts[actualType] !== undefined) typeCounts[actualType] += 1;
        let expectedType = null;
        if (v === w) {
          expectedType = 'BE';
        } else {
          const info = analyzePairInterval(dfsRes, v, w);
          if (info.relation === 'v_before_u') expectedType = 'CE';
          else if (info.relation === 'v_contains_u') expectedType = 'BE';
          else if (info.relation === 'u_contains_v') expectedType = info.mid.length > 0 ? 'DE' : 'TE';
          else expectedType = 'INVALID';
        }
        if (actualType !== expectedType) {
          check3Ok = false;
          mismatchEdges.push(`${v}→${w}(${actualType}≠${expectedType})`);
        }
      }
    } else {
      for (const [u, v] of graph.edges) {
        const ek = edgeKey(u, v, false);
        const actualType = dfsRes.edgeClass[ek];
        if (actualType && typeCounts[actualType] !== undefined) typeCounts[actualType] += 1;
        const info = analyzePairInterval(dfsRes, u, v);
        const validUndir = (actualType === 'TE' || actualType === 'BE') &&
          (info.relation === 'u_contains_v' || info.relation === 'v_contains_u');
        if (!validUndir) {
          check3Ok = false;
          mismatchEdges.push(`${u}—${v}`);
        }
      }
    }

    let wpPass = 0;
    const wpFail = [];
    for (const v of ids) {
      const wp = computeWhitePathInfo(graph, dfsRes, v);
      if (wp.equal) wpPass += 1;
      else wpFail.push(v);
    }
    const check4Ok = wpPass === n;

    const expectedChecks = graph.directed ? m : 2 * m;
    const check5Ok = dfsRes.edgeChecks === expectedChecks && dfsRes.discoverOrder.length === n;

    const checks = [
      {
        name: '1. 时间戳完备与唯一性',
        ok: check1Ok,
        detail: `${n} 点全覆盖，1 ≤ d[v] < f[v] ≤ ${2 * n}，${seenTimes.size}/${2 * n} 个时间戳互不重复。`
      },
      {
        name: '2. 活动区间括号定理',
        ok: check2Ok,
        detail: `检验全部 ${pairCount} 对顶点：嵌套 ${nestedCount} 对、互斥 ${disjointCount} 对、部分重叠 0 对。`
      },
      {
        name: '3. 四类边与区间充要一致性',
        ok: check3Ok,
        detail: graph.directed
          ? (check3Ok
            ? `${m} 条有向边 100% 吻合（T.E ${typeCounts.TE} · B.E ${typeCounts.BE} · D.E ${typeCounts.DE} · C.E ${typeCounts.CE}）。`
            : `不一致边：${mismatchEdges.join(', ')}`)
          : (check3Ok
            ? `无向图 ${m} 条边全为祖孙边（T.E ${typeCounts.TE} · B.E ${typeCounts.BE} · D.E 0 · C.E 0）。`
            : `异常边：${mismatchEdges.join(', ')}`)
      },
      {
        name: '4. 白路径定理逐顶点核验',
        ok: check4Ok,
        detail: check4Ok
          ? `${wpPass} / ${n} 点满足：发现时刻全白路径可达集 = 最终 DFS 后代集。`
          : `不匹配顶点：${wpFail.join(', ')}`
      },
      {
        name: '5. 边检查次数与 Θ(n+m) 统计',
        ok: check5Ok,
        detail: `${graph.directed ? '有向图' : '无向图'}共扫描表项 ${dfsRes.edgeChecks} 次（理论 ${graph.directed ? '|E|' : '2|E|'} = ${expectedChecks}），访问 ${dfsRes.discoverOrder.length} = n 点。`
      }
    ];

    return {
      allOk: checks.every(c => c.ok),
      checks,
      dfsRes
    };
  }

  /**
   * 屏 12 真实代码 DFS 扫描计步：真正构建邻接表与邻接矩阵数组，执行完整 Sweep DFS 并逐项统计
   */
  function measureGraphScanCost(n, targetEdges, densitySeed) {
    let seed = (densitySeed || 20261111) + n * 97 + targetEdges * 13;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const maxEdges = (n * (n - 1)) / 2;
    const mTarget = Math.min(maxEdges, Math.max(n - 1, targetEdges));

    // 构建真实邻接表与邻接矩阵（无向图）
    const adj = Array.from({ length: n }, () => []);
    const mat = Array.from({ length: n }, () => new Uint8Array(n));
    let m = 0;

    // 先铺一条随机生成树保证基础边
    for (let i = 1; i < n && m < mTarget; i++) {
      const p = Math.floor(rand() * i);
      mat[p][i] = 1;
      mat[i][p] = 1;
      adj[p].push(i);
      adj[i].push(p);
      m++;
    }
    // 补足到 mTarget
    if (mTarget > maxEdges * 0.4) {
      const cand = [];
      for (let u = 0; u < n; u++) {
        for (let v = u + 1; v < n; v++) {
          if (!mat[u][v]) cand.push([u, v]);
        }
      }
      for (let i = cand.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp;
      }
      for (let k = 0; k < cand.length && m < mTarget; k++) {
        const [u, v] = cand[k];
        mat[u][v] = 1;
        mat[v][u] = 1;
        adj[u].push(v);
        adj[v].push(u);
        m++;
      }
    } else {
      let guard = 0;
      while (m < mTarget && guard < mTarget * 12) {
        guard++;
        const u = Math.floor(rand() * n);
        const v = Math.floor(rand() * n);
        if (u === v || mat[u][v]) continue;
        mat[u][v] = 1;
        mat[v][u] = 1;
        adj[u].push(v);
        adj[v].push(u);
        m++;
      }
    }

    // 真实 DFS（邻接表）
    const visL = new Uint8Array(n);
    let listSteps = 0;
    const stk = [];
    for (let s = 0; s < n; s++) {
      if (visL[s]) continue;
      visL[s] = 1;
      stk.push(s);
      while (stk.length) {
        const u = stk.pop();
        listSteps++; // 顶点出栈访问
        const nbrs = adj[u];
        for (let i = 0; i < nbrs.length; i++) {
          listSteps++; // 真实扫描邻接表项
          const w = nbrs[i];
          if (!visL[w]) { visL[w] = 1; stk.push(w); }
        }
      }
    }

    // 真实 DFS（邻接矩阵）
    const visM = new Uint8Array(n);
    let matSteps = 0;
    for (let s = 0; s < n; s++) {
      if (visM[s]) continue;
      visM[s] = 1;
      stk.push(s);
      while (stk.length) {
        const u = stk.pop();
        matSteps++;
        const row = mat[u];
        for (let w = 0; w < n; w++) {
          matSteps++; // 必须检查整行每一格
          if (row[w] && !visM[w]) { visM[w] = 1; stk.push(w); }
        }
      }
    }

    return { n, m, listSteps, matSteps, ratio: matSteps / Math.max(1, listSteps) };
  }

  // 同时暴露浏览器全局与 Node.js module.exports
  const engineApi = {
    PRESETS,
    INTRO_GRAPH,
    cloneGraph,
    edgeKey,
    dirKey,
    buildAdj,
    buildSweepOrder,
    runDFSTrace,
    runBFS,
    runConnectedComponents,
    computeWhitePathInfo,
    analyzePairInterval,
    auditDFSProperties,
    measureGraphScanCost
  };
  global.Ch11GraphEngine = engineApi;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engineApi;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  /* ========================================================================
     三、公共 SVG 手绘渲染器（图画布 + 活动区间括号时间轴）
     ======================================================================== */
  const esc = (window.InkKit && window.InkKit.escapeHtml) || (s =>
    String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  );
  let svgUidCounter = 0;

  const EDGE_META = {
    TE: { cls: 'edgeTree', marker: 'tree', label: 'T.E', color: '#20201f', zh: '树边' },
    BE: { cls: 'edgeBack', marker: 'back', label: 'B.E', color: '#D97757', zh: '回边' },
    DE: { cls: 'edgeForward', marker: 'fwd', label: 'D.E', color: '#3d7a4f', zh: '前向/后代边' },
    CE: { cls: 'edgeCross', marker: 'cross', label: 'C.E', color: '#7a7a75', zh: '横叉边' }
  };

  function markerDefs(uid) {
    const mk = (id, fill) =>
      `<marker id="${uid}_${id}" viewBox="0 0 12 10" refX="10" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">` +
      `<path d="M1 1.4L10.5 5L1 8.6Q3.2 5 1 1.4Z" fill="${fill}"/></marker>`;
    return `<defs>` +
      mk('base', '#b5b5b0') +
      mk('tree', '#20201f') +
      mk('back', '#D97757') +
      mk('fwd', '#3d7a4f') +
      mk('cross', '#7a7a75') +
      mk('hot', '#B85D3E') +
      mk('wp', '#3d7a4f') +
      `</defs>`;
  }

  function computeEdgeGeom(p1, p2, curved, rNode = 21, bendAmount = 30) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;

    if (!curved) {
      const sx = p1.x + ux * (rNode + 2);
      const sy = p1.y + uy * (rNode + 2);
      const ex = p2.x - ux * (rNode + 4);
      const ey = p2.y - uy * (rNode + 4);
      const mx = (sx + ex) / 2;
      const my = (sy + ey) / 2;
      return {
        d: `M${sx.toFixed(1)} ${sy.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`,
        lx: mx + nx * 12,
        ly: my + ny * 12
      };
    }
    const cx = (p1.x + p2.x) / 2 + nx * bendAmount;
    const cy = (p1.y + p2.y) / 2 + ny * bendAmount;

    const sDx = cx - p1.x, sDy = cy - p1.y;
    const sLen = Math.hypot(sDx, sDy) || 1;
    const sx = p1.x + (sDx / sLen) * (rNode + 2);
    const sy = p1.y + (sDy / sLen) * (rNode + 2);

    const eDx = p2.x - cx, eDy = p2.y - cy;
    const eLen = Math.hypot(eDx, eDy) || 1;
    const ex = p2.x - (eDx / eLen) * (rNode + 4);
    const ey = p2.y - (eDy / eLen) * (rNode + 4);

    const mx = 0.25 * sx + 0.5 * cx + 0.25 * ex;
    const my = 0.25 * sy + 0.5 * cy + 0.25 * ey;
    return {
      d: `M${sx.toFixed(1)} ${sy.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      lx: mx + nx * 13,
      ly: my + ny * 13
    };
  }

  function renderGraphSvg(svgEl, graph, opts = {}) {
    if (!svgEl) return;
    if (!svgEl.dataset.uid) svgEl.dataset.uid = `g${++svgUidCounter}`;
    const uid = svgEl.dataset.uid;
    const nodeMap = new Map(graph.nodes.map(n => [n.id, n]));
    const colorMap = opts.color || {};
    const edgeClass = opts.edgeClass || {};
    const hotNodes = new Set(opts.hotNodes || []);
    const selectedNodes = new Set(opts.selectedNodes || []);
    const hotEdges = new Set(opts.hotEdges || []);
    const loopEdges = opts.loopEdges || null;
    const whitePathEdges = opts.whitePathEdges || null;
    const blockedEdges = opts.blockedEdges || null;
    const filterType = opts.filterType || null; // 'TE'|'BE'|'DE'|'CE'
    const showEdgeLabels = !!opts.showEdgeLabels;
    const stamps = opts.stamps || null;
    const metas = opts.metas || null;
    const dimNodes = opts.dimNodes ? new Set(opts.dimNodes) : null;
    const rNode = opts.rNode || 21;
    const forceMarkers = !!opts.forceMarkers;
    const isDirected = graph.directed || forceMarkers;

    const dirSet = new Set(graph.edges.map(([u, v]) => dirKey(u, v)));

    let edgeLayer = '';
    for (const [u, v] of graph.edges) {
      const p1 = nodeMap.get(u);
      const p2 = nodeMap.get(v);
      if (!p1 || !p2) continue;
      const ek = edgeKey(u, v, graph.directed);
      const dk = dirKey(u, v);
      const revDk = dirKey(v, u);
      const customBend = opts.curveEdges && opts.curveEdges[dk];
      const curved = customBend !== undefined || (isDirected && dirSet.has(revDk));
      const geom = computeEdgeGeom(p1, p2, curved, rNode, customBend !== undefined ? customBend : (opts.bendAmount || 30));

      const isHot = hotEdges.has(dk) || hotEdges.has(ek) || (!graph.directed && hotEdges.has(revDk));
      const isLoop = loopEdges && (loopEdges.has(dk) || loopEdges.has(ek) || (!graph.directed && loopEdges.has(revDk)));
      const isWp = whitePathEdges && (whitePathEdges.has(dk) || (!graph.directed && whitePathEdges.has(revDk)));
      const isBlk = blockedEdges && (blockedEdges.has(dk) || (!graph.directed && blockedEdges.has(revDk)));
      const clsType = edgeClass[ek] || edgeClass[dk] || null;

      let cls = 'edgeBase';
      let mk = 'base';
      let lblColor = '#656562';
      if (isLoop) {
        cls = 'gLoopEdge';
        mk = 'hot';
        lblColor = '#B85D3E';
      } else if (isHot) {
        cls = 'edgeHot';
        mk = 'hot';
        lblColor = '#B85D3E';
      } else if (isWp) {
        cls = 'gWhitePathEdge';
        mk = 'wp';
        lblColor = '#2f6440';
      } else if (isBlk) {
        cls = 'gBlockedEdge';
        mk = 'hot';
        lblColor = '#B85D3E';
      } else if (clsType && EDGE_META[clsType]) {
        cls = EDGE_META[clsType].cls;
        mk = EDGE_META[clsType].marker;
        lblColor = EDGE_META[clsType].color;
      }

      let dimEdge = false;
      if (filterType && clsType !== filterType) dimEdge = true;
      if (opts.dimUnselectedEdges && !isHot) dimEdge = true;
      const opacityStyle = dimEdge ? ' opacity="0.2"' : '';
      const markerAttr = isDirected ? ` marker-end="url(#${uid}_${mk})"` : '';

      edgeLayer += `<g class="gEdgeGroup" data-u="${esc(u)}" data-v="${esc(v)}">`;
      edgeLayer += `<path class="${cls}" d="${geom.d}"${markerAttr}${opacityStyle}/>`;
      if (opts.onEdgeClick || opts.onEdgeHover) {
        edgeLayer += `<path class="gEdgeHit" d="${geom.d}"/>`;
      }
      if (showEdgeLabels && clsType && EDGE_META[clsType]) {
        edgeLayer += `<text class="gEdgeLabel" x="${geom.lx.toFixed(1)}" y="${geom.ly.toFixed(1)}" fill="${lblColor}"${opacityStyle}>${esc(EDGE_META[clsType].label)}</text>`;
      }
      edgeLayer += `</g>`;
    }

    let nodeLayer = '';
    for (const n of graph.nodes) {
      const c = colorMap[n.id] || 'white';
      const circleCls = c === 'black' ? 'gBlack' : c === 'gray' ? 'gGray' : 'gWhite';
      const textFill = c === 'black' ? '#ffffff' : '#20201f';
      const isHot = hotNodes.has(n.id);
      const isSel = selectedNodes.has(n.id);
      const isDim = dimNodes && dimNodes.has(n.id);
      const op = isDim ? ' opacity="0.28"' : '';
      const sDx = n.stampDx !== undefined ? n.stampDx : 0;
      const sDy = n.stampDy !== undefined ? n.stampDy : -31;

      nodeLayer += `<g class="gNode" data-id="${esc(n.id)}" transform="translate(${n.x} ${n.y})"${op}>`;
      if (isHot || isSel) {
        nodeLayer += `<circle class="halo" r="${rNode + 5.5}"${isSel ? ' style="stroke:#20201f;stroke-dasharray:none;stroke-width:2.4"' : ''}/>`;
      }
      nodeLayer += `<circle class="${circleCls}" r="${rNode}"/>`;
      nodeLayer += `<text class="vLabel" fill="${textFill}">${esc(n.id)}</text>`;
      if (stamps && stamps[n.id]) {
        nodeLayer += `<text class="vStamp" x="${sDx}" y="${sDy}" text-anchor="middle">${esc(stamps[n.id])}</text>`;
      }
      if (metas && metas[n.id]) {
        const my = sDy > 0 ? -30 : 33;
        nodeLayer += `<text class="vMeta" x="0" y="${my}" text-anchor="middle">${esc(metas[n.id])}</text>`;
      }
      nodeLayer += `</g>`;
    }

    const bgHtml = opts.bgLayerHtml || '';
    svgEl.innerHTML = markerDefs(uid) + bgHtml + `<g class="edges">${edgeLayer}</g><g class="nodes">${nodeLayer}</g>`;

    if (opts.onNodeClick) {
      svgEl.querySelectorAll('.gNode').forEach(el => {
        el.addEventListener('click', () => opts.onNodeClick(el.dataset.id));
      });
    }
    if (opts.onEdgeClick || opts.onEdgeHover) {
      svgEl.querySelectorAll('.gEdgeGroup').forEach(el => {
        const u = el.dataset.u, v = el.dataset.v;
        if (opts.onEdgeClick) {
          el.addEventListener('click', (e) => { e.stopPropagation(); opts.onEdgeClick(u, v); });
        }
        if (opts.onEdgeHover) {
          el.addEventListener('pointerenter', () => opts.onEdgeHover(u, v));
          el.addEventListener('pointerleave', () => opts.onEdgeHover(null, null));
        }
      });
    }
  }

  function renderIntervalAxisSvg(containerEl, dfsState, opts = {}) {
    if (!containerEl) return;
    const nodes = dfsState.graph ? dfsState.graph.nodes : opts.nodes || [];
    const n = nodes.length;
    const maxT = Math.max(2, 2 * n);
    const d = dfsState.d || {};
    const f = dfsState.f || {};
    const color = dfsState.color || {};
    const depth = dfsState.depth || {};
    const curTime = opts.curTime !== undefined ? opts.curTime : maxT;
    const hiNodes = new Set(opts.highlightNodes || []);
    const primaryNode = opts.primaryNode || null;
    const secondaryNode = opts.secondaryNode || null;

    const discovered = nodes.map(x => x.id).filter(id => d[id] !== null && d[id] !== undefined);
    discovered.sort((a, b) => d[a] - d[b]);

    let maxRow = 0;
    const rowOf = {};
    if (opts.byDepth !== false && Object.keys(depth).length) {
      for (const id of discovered) {
        const r = depth[id] || 0;
        rowOf[id] = r;
        if (r > maxRow) maxRow = r;
      }
    } else {
      const rowEnds = [];
      for (const id of discovered) {
        const startT = d[id];
        const endT = f[id] !== null && f[id] !== undefined ? f[id] : Math.max(curTime, startT);
        let placed = -1;
        for (let r = 0; r < rowEnds.length; r++) {
          if (rowEnds[r] < startT) { placed = r; break; }
        }
        if (placed === -1) { placed = rowEnds.length; rowEnds.push(endT); }
        else rowEnds[placed] = endT;
        rowOf[id] = placed;
        if (placed > maxRow) maxRow = placed;
      }
    }

    const W = 760;
    const mL = 32, mR = 24, topY = 26, rowH = opts.rowH || 28;
    const numRows = Math.max(1, maxRow + 1);
    const H = topY + numRows * rowH + 14;
    const usableW = W - mL - mR;
    const tx = t => mL + ((t - 1) / Math.max(1, maxT - 1)) * usableW;

    let html = '';
    html += `<line x1="${mL - 6}" y1="${topY - 6}" x2="${W - mR + 6}" y2="${topY - 6}" stroke="var(--ink)" stroke-width="1.6"/>`;
    for (let t = 1; t <= maxT; t++) {
      const x = tx(t);
      html += `<line x1="${x.toFixed(1)}" y1="${topY - 6}" x2="${x.toFixed(1)}" y2="${H - 6}" stroke="#efefec" stroke-width="1"/>`;
      const isNowTick = opts.showCurTime && t === curTime;
      html += `<text x="${x.toFixed(1)}" y="${topY - 12}" text-anchor="middle" font-family="Consolas, monospace" font-size="11.5" font-weight="${isNowTick ? '700' : '400'}" fill="${isNowTick ? 'var(--copper)' : 'var(--sub)'}">${t}</text>`;
    }

    for (const id of hiNodes) {
      if (d[id] == null) continue;
      const x1 = tx(d[id]);
      const x2 = tx(f[id] != null ? f[id] : Math.max(curTime, d[id]));
      const col = id === secondaryNode ? '#3d7a4f' : 'var(--orange)';
      html += `<line x1="${x1.toFixed(1)}" y1="${topY - 6}" x2="${x1.toFixed(1)}" y2="${H - 6}" stroke="${col}" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.72"/>`;
      html += `<line x1="${x2.toFixed(1)}" y1="${topY - 6}" x2="${x2.toFixed(1)}" y2="${H - 6}" stroke="${col}" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.72"/>`;
    }

    for (const id of discovered) {
      const st = d[id];
      const closed = f[id] !== null && f[id] !== undefined;
      const en = closed ? f[id] : Math.max(curTime, st);
      const x1 = tx(st);
      const x2 = Math.max(x1 + 14, tx(en));
      const cy = topY + rowOf[id] * rowH + Math.round(rowH / 2);
      const midX = (x1 + x2) / 2;

      const isHi = hiNodes.has(id);
      const isSec = id === secondaryNode && primaryNode && secondaryNode !== primaryNode;
      const strokeCol = isSec ? '#3d7a4f' : isHi ? 'var(--orange)' : (color[id] === 'gray' ? 'var(--copper)' : 'var(--ink)');
      const strokeW = isHi ? 3 : 2;
      const dash = closed ? '' : ' stroke-dasharray="5 4"';
      const op = (hiNodes.size > 0 && !isHi) ? ' opacity="0.32"' : '';

      html += `<g class="ivBar" data-id="${esc(id)}"${op}>`;
      html += `<rect class="ivHit" x="${(x1 - 6).toFixed(1)}" y="${(cy - 11).toFixed(1)}" width="${(x2 - x1 + 12).toFixed(1)}" height="22" rx="3" fill="transparent"/>`;
      html += `<path d="M${(x1 + 5).toFixed(1)} ${(cy - 6).toFixed(1)}L${x1.toFixed(1)} ${(cy - 6).toFixed(1)}L${x1.toFixed(1)} ${(cy + 6).toFixed(1)}L${(x1 + 5).toFixed(1)} ${(cy + 6).toFixed(1)}" fill="none" stroke="${strokeCol}" stroke-width="${strokeW}"/>`;
      html += `<line x1="${x1.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${strokeCol}" stroke-width="${strokeW}"${dash}/>`;
      if (closed) {
        html += `<path d="M${(x2 - 5).toFixed(1)} ${(cy - 6).toFixed(1)}L${x2.toFixed(1)} ${(cy - 6).toFixed(1)}L${x2.toFixed(1)} ${(cy + 6).toFixed(1)}L${(x2 - 5).toFixed(1)} ${(cy + 6).toFixed(1)}" fill="none" stroke="${strokeCol}" stroke-width="${strokeW}"/>`;
      }
      const tagText = closed ? `${id} [${st},${en}]` : `${id} [${st},…]`;
      const compactText = (x2 - x1) < 58 ? id : tagText;
      html += `<text x="${midX.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${strokeCol}" stroke="var(--page)" stroke-width="5" paint-order="stroke">${esc(compactText)}</text>`;
      html += `</g>`;
    }

    if (!discovered.length) {
      html += `<text x="${W / 2}" y="${topY + 18}" text-anchor="middle" font-size="13" fill="var(--sub)">尚未发现顶点，点击“单步”或“自动播放”生成活动区间</text>`;
    }

    containerEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="活动区间括号时间轴">${html}</svg>`;

    if (opts.onBarClick) {
      containerEl.querySelectorAll('.ivBar').forEach(el => {
        el.addEventListener('click', () => opts.onBarClick(el.dataset.id));
      });
    }
  }

  /* ========================================================================
     四、13 屏极简引导推演配置与状态管理
     ======================================================================== */
  const $ = (s, r = document) => r.querySelector(s);

  const SCREENS = [
    { stage: '一、图的表示与 BFS', title: '树为何不够用？环与不连通' },
    { stage: '一、图的表示与 BFS', title: '怎么存图：邻接矩阵 vs 邻接表' },
    { stage: '一、图的表示与 BFS', title: 'BFS 按层扩张：队列与三色状态机' },
    { stage: '一、图的表示与 BFS', title: '视觉证明 ①：BFS 为何必得最短路' },
    { stage: '二、DFS 与时间戳', title: '无向图连通分量 ccDFS（Θ(n+m)）' },
    { stage: '二、DFS 与时间戳', title: 'DFS 深度探索与递归调用栈' },
    { stage: '二、DFS 与时间戳', title: '发现时间 d[v] 与完成时间 f[v]' },
    { stage: '二、DFS 与时间戳', title: '活动区间与括号定理（图轴联动）' },
    { stage: '二、DFS 与时间戳', title: '有向图四类边：T.E / B.E / D.E / C.E' },
    { stage: '三、特例、白路径与实测', title: '无向图为何只有树边与回边' },
    { stage: '三、特例、白路径与实测', title: '视觉证明 ②：白路径定理' },
    { stage: '三、特例、白路径与实测', title: '实测：邻接表 O(n+m) vs 矩阵 O(n²)' },
    { stage: '三、特例、白路径与实测', title: 'BFS 与 DFS 对照 + 承接第 12 讲' }
  ];

  // 全局缓存的确定性基准结果（避免重复计算）
  const SLIDE7_DFS = runDFSTrace(PRESETS.slide7, { startId: 'A', order: 'asc', fullSweep: true });
  const SLIDE7_BFS = runBFS(PRESETS.slide7, { startId: 'A', order: 'asc', fullSweep: false });
  const UNDIR6_BFS = runBFS(PRESETS.storeUndir6, { startId: 'A', order: 'asc', fullSweep: false });
  const UNDIR6_DFS = runDFSTrace(PRESETS.storeUndir6, { startId: 'A', order: 'asc', fullSweep: true });
  const UNDIR_CC_RUN = runConnectedComponents(PRESETS.undirCC, 'asc');

  // 屏 1：无标记死循环序列（A→B→D→A→B→D...）vs 三色防重+Sweep
  const NAIVE_WALK = ['A', 'B', 'D', 'A', 'B', 'D', 'A', 'B', 'D'];
  const SAFE_CC_RUN = runConnectedComponents(INTRO_GRAPH, 'asc');

  // 屏 12 实测缓存
  let benchCache = null;
  function getBenchData() {
    if (benchCache) return benchCache;
    const ns = [10, 20, 35, 50, 75, 100, 140, 200];
    const buildSeries = (key, fnEdges) => ns.map(n => measureGraphScanCost(n, fnEdges(n), key === 'sparse' ? 101 : key === 'medium' ? 202 : 303));
    benchCache = {
      sparse: buildSeries('sparse', n => Math.min((n * (n - 1)) / 2, 2 * n)),
      medium: buildSeries('medium', n => Math.round((n * (n - 1)) / 8)),
      dense: buildSeries('dense', n => Math.round((n * (n - 1)) / 4))
    };
    return benchCache;
  }

  let appMode = 'story';
  let curScreen = 0;
  let activeTimer = null;
  let activeChart = null;
  let state = null;

  function makeInitialState() {
    return {
      s1Mode: 'naive', s1Step: 0,
      s2Preset: 'storeUndir6', s2Sel: 'A',
      s3Preset: 'storeUndir6', s3Step: 0,
      s4Preset: 'storeUndir6', s4Pick: 'F',
      s5Step: 0,
      s6Step: 0,
      s7Step: 0,
      s8Pair: ['A', 'C'], s8Hover: null,
      s9Filter: 'ALL', s9Edge: ['D', 'A'],
      s10Edge: ['A', 'D'],
      s11Idx: 0,
      s12Density: 'sparse', s12Limit: 100
    };
  }
  state = makeInitialState();

  function stopTimer() {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  }

  function startAuto(stepFn, maxCheckFn, intervalMs = 620) {
    if (activeTimer) {
      stopTimer();
      return false;
    }
    activeTimer = setInterval(() => {
      if (maxCheckFn()) {
        stepFn();
      } else {
        stopTimer();
        renderStory();
      }
    }, intervalMs);
    return true;
  }

  function mount() {
    return $('#storyMount');
  }

  function updateFootNav() {
    const prev = $('#btnPrev');
    const nextLbl = $('#btnNextLabel');
    prev.hidden = curScreen === 0;
    nextLbl.textContent = curScreen === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
  }

  /* ------------------------------------------------------------------------
     屏 1：树为何不够用？环与不连通
     ------------------------------------------------------------------------ */
  function renderS1() {
    const isNaive = state.s1Mode === 'naive';
    const maxSt = isNaive ? NAIVE_WALK.length - 1 : SAFE_CC_RUN.frames.length - 1;
    state.s1Step = Math.min(state.s1Step, maxSt);

    $('#storyEyebrow').textContent = '树无环且单父；图既有环又可能不连通 → 必须靠三色防重 + 外层 Sweep';
    mount().innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">${isNaive ? '直接照搬树遍历：<b class="hi">无标记乱走（在环 A–B–D 里死循环）</b>' : '图遍历标准解：<b class="hi">三色标记防重访 + 外层 Sweep 扫全图</b>'}</div>` +
      `<svg id="s1Svg" class="graphSvg" viewBox="0 0 580 300" role="img" aria-label="树为何不够用演示图"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgDot"></i>未访问</span>` +
      `<span class="lgChip"><i class="lgDot isGray"></i>正在探索</span>` +
      `<span class="lgChip"><i class="lgDot isBlack"></i>已完成</span>` +
      `<span class="lgChip"><i class="lgLine isBack"></i>${isNaive ? '重复绕环边' : '遇到已访跳过'}</span>` +
      `</div>` +
      `</div>` +

      `<div class="leanCopy">` +
      `<h2 class="storyTitle">树为何不够用？环与不连通</h2>` +
      `<p class="promptText">树没有环，每个结点只有唯一父结点，递归绝不会回头。但道路网、依赖网、社交网既有<b>环</b>又可能<b>彼此不连通</b>——照搬树遍历会当场死循环，还会漏掉右侧的 E、F。</p>` +
      `<div class="leanCtrl" role="group" aria-label="对比模式">` +
      `<button class="pillBtn isOrange" id="s1Naive" aria-pressed="${isNaive}">无标记乱走</button>` +
      `<button class="pillBtn" id="s1Safe" aria-pressed="${!isNaive}">三色防重 + Sweep</button>` +
      `</div>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn isOrange" id="s1StepBtn" aria-pressed="false" ${state.s1Step >= maxSt ? 'disabled' : ''}>走一步 (${state.s1Step}/${maxSt})</button>` +
      `<button class="pillBtn" id="s1AutoBtn" aria-pressed="${!!activeTimer}">${activeTimer ? '暂停' : '自动演示'}</button>` +
      `<button class="back" id="s1ResetBtn">复位</button>` +
      `</div>` +
      `<div class="formulaReveal ${isNaive && state.s1Step >= 3 ? '' : 'isOk'}" id="s1Note"></div>` +
      `<div class="invStrip" id="s1Stats"></div>` +
      `</div>` +
      `</div>`;

    if (isNaive) {
      const path = NAIVE_WALK.slice(0, state.s1Step + 1);
      const cur = path[path.length - 1];
      const visited = new Set(path);
      const loopEdges = new Set();
      for (let i = 0; i < path.length - 1; i++) {
        loopEdges.add(edgeKey(path[i], path[i + 1], false));
      }
      const colors = {};
      const metas = {};
      for (const nd of INTRO_GRAPH.nodes) {
        colors[nd.id] = nd.id === cur ? 'gray' : visited.has(nd.id) ? 'black' : 'white';
        if (nd.id === 'E' || nd.id === 'F') metas[nd.id] = '漏访!';
      }
      renderGraphSvg($('#s1Svg'), INTRO_GRAPH, {
        color: colors,
        hotNodes: [cur],
        loopEdges,
        metas,
        forceMarkers: false
      });
      const repeats = Math.max(0, path.length - visited.size);
      $('#s1Note').innerHTML = state.s1Step >= 3
        ? `已经绕回 <b>${cur}</b>！路径：<code>${path.join(' → ')}</code>。没有颜色标记，程序会在 <b>A–B–D</b> 环里永不停止，右侧 E、F 永远进不去。`
        : `从 <b>A</b> 出发无标记往邻居走：<code>${path.join(' → ')}</code>。继续点「走一步」，看它怎么绕回 A。`;
      $('#s1Stats').innerHTML = `<span>已走步数 <b>${state.s1Step}</b></span><span>重复踩点 <b class="${repeats ? 'bad' : ''}">${repeats} 次</b></span><span>未触达分量 <b class="bad">{E, F}</b></span>`;
    } else {
      const fr = SAFE_CC_RUN.frames[state.s1Step];
      const hotEdges = fr.activeEdge ? [edgeKey(fr.activeEdge[0], fr.activeEdge[1], false)] : [];
      const metas = {};
      for (const nd of INTRO_GRAPH.nodes) {
        if (fr.cc[nd.id]) metas[nd.id] = `分量 ${fr.cc[nd.id]}`;
      }
      renderGraphSvg($('#s1Svg'), INTRO_GRAPH, {
        color: fr.color,
        edgeClass: fr.edgeClass,
        hotNodes: fr.activeNode ? [fr.activeNode] : [],
        hotEdges,
        metas
      });
      const doneCnt = INTRO_GRAPH.nodes.filter(n => fr.color[n.id] === 'black').length;
      $('#s1Note').innerHTML = esc(fr.note);
      $('#s1Stats').innerHTML = `<span>访问顶点 <b>${fr.dfsCalls} / 6</b></span><span>重复递归 <b class="ok">0 次</b></span><span>完成 <b>${doneCnt} / 6</b></span>`;
    }

    $('#s1Naive').onclick = () => { stopTimer(); state.s1Mode = 'naive'; state.s1Step = 0; renderS1(); };
    $('#s1Safe').onclick = () => { stopTimer(); state.s1Mode = 'safe'; state.s1Step = 0; renderS1(); };
    $('#s1StepBtn').onclick = () => {
      stopTimer();
      if (state.s1Step < maxSt) { state.s1Step++; renderS1(); }
    };
    $('#s1AutoBtn').onclick = () => {
      if (!activeTimer && state.s1Step >= maxSt) state.s1Step = 0;
      startAuto(() => { state.s1Step++; renderS1(); }, () => state.s1Step < maxSt, 600);
      renderS1();
    };
    $('#s1ResetBtn').onclick = () => { stopTimer(); state.s1Step = 0; renderS1(); };
  }

  /* ------------------------------------------------------------------------
     屏 2：怎么存图：邻接矩阵 vs 邻接表
     ------------------------------------------------------------------------ */
  function renderS2() {
    const isDir = state.s2Preset === 'slide7';
    const g = isDir ? PRESETS.slide7 : PRESETS.storeUndir6;
    if (!g.nodes.some(n => n.id === state.s2Sel)) state.s2Sel = 'A';
    const adj = buildAdj(g, 'asc');
    const ids = g.nodes.map(n => n.id);
    const sel = state.s2Sel;
    const nbrs = adj[sel] || [];
    const n = ids.length;
    const m = g.edges.length;

    $('#storyEyebrow').textContent = '点任意顶点、链表行或矩阵行，三处联动对比空间 O(n²) vs O(n+m) 与扫出边代价';
    mount().innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">怎么存图：邻接矩阵 vs 邻接表</h2>` +
      `<p class="promptText">选中顶点 <b>${esc(sel)}</b>（${g.directed ? '出度' : '度数'} = <b>${nbrs.length}</b>）：邻接表只扫 <b>${nbrs.length}</b> 项，矩阵必须扫整行 <b>${n}</b> 格。</p></div>` +
      `<div class="leanCtrl" style="width:auto;" role="group" aria-label="预设图切换">` +
      `<button class="pillBtn" id="s2Undir" aria-pressed="${!isDir}">6 点无向图（m=8）</button>` +
      `<button class="pillBtn isOrange" id="s2Dir" aria-pressed="${isDir}">课件 7 点有向图（m=13）</button>` +
      `</div></div>` +

      `<div class="dualCanvas" style="grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);">` +
      `<div class="leanViz">` +
      `<svg id="s2Svg" class="graphSvg" viewBox="0 0 580 300" role="img" aria-label="图存储联动示意图"></svg>` +
      `<div class="invStrip" style="justify-content:center;">` +
      `<span>邻接表空间 <b>O(n+m)</b>（${n} 头 + ${g.directed ? m : 2 * m} 边）</span>` +
      `<span>矩阵空间 <b>O(n²)</b>（${n}×${n}=${n * n} 格）</span>` +
      `<span>扫 ${esc(sel)} 邻居：表 <b class="ok">${nbrs.length} 步</b> vs 矩阵 <b class="bad">${n} 步</b></span>` +
      `</div>` +
      `</div>` +

      `<div style="display:flex;flex-direction:column;gap:8px;min-width:0;">` +
      `<div>` +
      `<div class="paneCap" style="text-align:left;">邻接表 <code>adj[v]</code>（${g.directed ? '每条有向边存 1 份' : '每条无向边存 2 份'}）</div>` +
      `<div class="adjListWrap" id="s2Adj"></div>` +
      `</div>` +
      `<div>` +
      `<div class="paneCap" style="text-align:left;">邻接矩阵 <code>M[u][v]</code>（${g.directed ? '一般不对称' : '对称矩阵，绿格为对称项'}）</div>` +
      `<div class="matScroll" id="s2Mat"></div>` +
      `</div>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const hotEdges = new Set(nbrs.map(w => edgeKey(sel, w, g.directed)));
    renderGraphSvg($('#s2Svg'), g, {
      hotNodes: [sel],
      hotEdges,
      onNodeClick: id => { state.s2Sel = id; renderS2(); }
    });

    const adjEl = $('#s2Adj');
    adjEl.innerHTML = ids.map(u => {
      const list = adj[u];
      const hot = u === sel;
      return `<div class="adjRow ${hot ? 'isHot' : ''}" data-u="${esc(u)}">` +
        `<span class="adjHead">${esc(u)}</span>` +
        `<span class="adjNodes">→ ${list.length ? list.map(w => `<span class="adjCell">${esc(w)}</span>`).join('') : '<span>nil</span>'}</span>` +
        `</div>`;
    }).join('');
    adjEl.querySelectorAll('.adjRow').forEach(el => {
      el.onclick = () => { state.s2Sel = el.dataset.u; renderS2(); };
    });

    const matEl = $('#s2Mat');
    let mHtml = `<table class="matTable"><thead><tr><th></th>${ids.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of ids) {
      const isRow = r === sel;
      mHtml += `<tr class="${isRow ? 'isRowHot' : ''}" data-r="${esc(r)}"><th>${esc(r)}</th>`;
      for (const c of ids) {
        const has = adj[r].includes(c);
        let tdCls = has ? 'isOne' : 'isZero';
        if (isRow && has) tdCls = 'isCellHot';
        else if (!g.directed && c === sel && has) tdCls = 'isSymHot';
        mHtml += `<td class="${tdCls}">${has ? 1 : 0}</td>`;
      }
      mHtml += `</tr>`;
    }
    mHtml += `</tbody></table>`;
    matEl.innerHTML = mHtml;
    matEl.querySelectorAll('tbody tr').forEach(tr => {
      tr.onclick = () => { state.s2Sel = tr.dataset.r; renderS2(); };
    });

    $('#s2Undir').onclick = () => { state.s2Preset = 'storeUndir6'; state.s2Sel = 'A'; renderS2(); };
    $('#s2Dir').onclick = () => { state.s2Preset = 'slide7'; state.s2Sel = 'A'; renderS2(); };
  }

  /* ------------------------------------------------------------------------
     屏 3：BFS 按层扩张：队列与三色状态机
     ------------------------------------------------------------------------ */
  function renderS3() {
    const isDir = state.s3Preset === 'slide7';
    const g = isDir ? PRESETS.slide7 : PRESETS.storeUndir6;
    const bfs = isDir ? SLIDE7_BFS : UNDIR6_BFS;
    state.s3Step = Math.min(state.s3Step, bfs.frames.length - 1);
    const fr = bfs.frames[state.s3Step];

    $('#storyEyebrow').textContent = 'FIFO 队列 + 三色状态机：白(未入队) → 灰(队中等待) → 黑(已出队完成)';
    mount().innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<svg id="s3Svg" class="graphSvg" viewBox="0 0 580 305" role="img" aria-label="BFS 队列与三色状态机"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgDot"></i>white 未发现</span>` +
      `<span class="lgChip"><i class="lgDot isGray"></i>gray 在队中</span>` +
      `<span class="lgChip"><i class="lgDot isBlack"></i>black 已处理</span>` +
      `<span class="lgChip"><i class="lgLine"></i>BFS 树边</span>` +
      `<span class="lgChip"><i class="lgLine isCross"></i>非树边</span>` +
      `</div>` +
      `</div>` +

      `<div class="leanCopy">` +
      `<h2 class="storyTitle">BFS 按层扩张：队列与三色状态机</h2>` +
      `<p class="promptText">新邻居一律<b>先染灰、写 dist[w] = dist[v]+1、再入队</b>，保证每个点最多入队 1 次、仅在出队时处理 1 次。</p>` +
      `<div class="leanCtrl" role="group" aria-label="BFS 图切换">` +
      `<button class="pillBtn" id="s3Undir" aria-pressed="${!isDir}">6 点无向图</button>` +
      `<button class="pillBtn isOrange" id="s3Dir" aria-pressed="${isDir}">课件 7 点有向图</button>` +
      `</div>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn isOrange" id="s3Step" aria-pressed="false" ${state.s3Step >= bfs.frames.length - 1 ? 'disabled' : ''}>单步 (${state.s3Step}/${bfs.frames.length - 1})</button>` +
      `<button class="pillBtn" id="s3Auto" aria-pressed="${!!activeTimer}">${activeTimer ? '暂停' : '自动播放'}</button>` +
      `<button class="pillBtn" id="s3End" aria-pressed="false">跳至结束</button>` +
      `<button class="back" id="s3Reset">复位</button>` +
      `</div>` +
      `<div class="formulaReveal">${esc(fr.note)}</div>` +
      `<div class="structStrip" style="margin-top:0;">` +
      `<span><b>队列 pending</b>：</span>` +
      (fr.queue.length
        ? fr.queue.map((id, idx) => `<span class="structItem ${idx === 0 ? 'isFocus' : ''}">${esc(id)}(${fr.dist[id]})</span>`).join('')
        : `<span>空</span>`) +
      `</div>` +
      `<div class="setBox">` +
      `<div class="setRow"><span class="setTag">出队处理序</span>${fr.processedOrder.length ? fr.processedOrder.map(id => `<span class="vPill isBlack">${esc(id)}:${fr.dist[id]}</span>`).join('') : '<span style="color:var(--sub)">—</span>'}</div>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const metas = {};
    for (const nd of g.nodes) {
      if (Number.isFinite(fr.dist[nd.id])) metas[nd.id] = `d=${fr.dist[nd.id]}`;
    }
    const hotEdges = fr.activeEdge ? [edgeKey(fr.activeEdge[0], fr.activeEdge[1], g.directed)] : [];
    renderGraphSvg($('#s3Svg'), g, {
      color: fr.color,
      edgeClass: fr.edgeClass,
      hotNodes: fr.activeNode ? [fr.activeNode] : [],
      hotEdges,
      metas
    });

    $('#s3Undir').onclick = () => { stopTimer(); state.s3Preset = 'storeUndir6'; state.s3Step = 0; renderS3(); };
    $('#s3Dir').onclick = () => { stopTimer(); state.s3Preset = 'slide7'; state.s3Step = 0; renderS3(); };
    $('#s3Step').onclick = () => { stopTimer(); if (state.s3Step < bfs.frames.length - 1) { state.s3Step++; renderS3(); } };
    $('#s3Auto').onclick = () => {
      if (!activeTimer && state.s3Step >= bfs.frames.length - 1) state.s3Step = 0;
      startAuto(() => { state.s3Step++; renderS3(); }, () => state.s3Step < bfs.frames.length - 1, 560);
      renderS3();
    };
    $('#s3End').onclick = () => { stopTimer(); state.s3Step = bfs.frames.length - 1; renderS3(); };
    $('#s3Reset').onclick = () => { stopTimer(); state.s3Step = 0; renderS3(); };
  }

  /* ------------------------------------------------------------------------
     屏 4：视觉证明 ①：为什么无权图 BFS 一定给出最短路？
     ------------------------------------------------------------------------ */
  function buildLayeredGraph(baseGraph, bfsRes) {
    const layers = new Map();
    let maxD = 0;
    const unreach = [];
    for (const nd of baseGraph.nodes) {
      const dv = bfsRes.dist[nd.id];
      if (!Number.isFinite(dv)) { unreach.push(nd.id); continue; }
      if (!layers.has(dv)) layers.set(dv, []);
      layers.get(dv).push(nd.id);
      if (dv > maxD) maxD = dv;
    }
    const cols = maxD + 1 + (unreach.length ? 1 : 0);
    const xStart = 76, xEnd = 504;
    const colGap = cols > 1 ? (xEnd - xStart) / (cols - 1) : 0;
    const pos = new Map();
    const bgCols = [];

    for (let d = 0; d <= maxD; d++) {
      const cx = xStart + d * colGap;
      const list = (layers.get(d) || []).sort();
      const stepY = Math.min(88, 220 / Math.max(1, list.length));
      const midY = 158;
      list.forEach((id, i) => {
        pos.set(id, { x: Math.round(cx), y: Math.round(midY + (i - (list.length - 1) / 2) * stepY) });
      });
      bgCols.push({ x: cx, label: `dist = ${d}`, unreach: false });
    }
    if (unreach.length) {
      const cx = xStart + (maxD + 1) * colGap;
      const stepY = Math.min(88, 220 / Math.max(1, unreach.length));
      unreach.sort().forEach((id, i) => {
        pos.set(id, { x: Math.round(cx), y: Math.round(158 + (i - (unreach.length - 1) / 2) * stepY) });
      });
      bgCols.push({ x: cx, label: '不可达 (∞)', unreach: true });
    }

    const layered = {
      ...cloneGraph(baseGraph),
      nodes: baseGraph.nodes.map(nd => ({ ...nd, x: pos.get(nd.id).x, y: pos.get(nd.id).y, stampDx: 0, stampDy: -30 }))
    };
    const bgLayerHtml = bgCols.map(c =>
      `<g class="bfsLayerBg">` +
      `<line x1="${c.x.toFixed(1)}" y1="34" x2="${c.x.toFixed(1)}" y2="286" stroke="${c.unreach ? '#e6c8bc' : '#ebebea'}" stroke-width="1.8" stroke-dasharray="5 5"/>` +
      `<text x="${c.x.toFixed(1)}" y="22" text-anchor="middle" font-family="Consolas, monospace" font-size="12" font-weight="700" fill="${c.unreach ? 'var(--copper)' : 'var(--sub)'}">${esc(c.label)}</text>` +
      `</g>`
    ).join('');
    return { layered, bgLayerHtml };
  }

  function renderS4() {
    const isDir = state.s4Preset === 'slide7';
    const baseG = isDir ? PRESETS.slide7 : PRESETS.storeUndir6;
    const bfs = isDir ? SLIDE7_BFS : UNDIR6_BFS;
    if (!baseG.nodes.some(n => n.id === state.s4Pick)) state.s4Pick = isDir ? 'D' : 'F';
    const pick = state.s4Pick;
    const { layered, bgLayerHtml } = buildLayeredGraph(baseG, bfs);

    // 找出队列刚出队 pick 之前的真实队列快照
    const deqFrame = bfs.frames.find(f => f.action === 'dequeue' && f.activeNode === pick);
    const snapQ = deqFrame ? [pick, ...deqFrame.queue] : [];
    const qDists = snapQ.map(id => bfs.dist[id]);
    const qMonoOk = qDists.every((v, i) => i === 0 || v >= qDists[i - 1]) &&
      (qDists.length <= 1 || qDists[qDists.length - 1] - qDists[0] <= 1);

    // 统计全部可达边的层差
    let maxJump = 0, edgeCountCheck = 0, badJump = false;
    const relatedEdges = new Set();
    const edgeDiffNotes = [];
    for (const [u, v] of baseG.edges) {
      const du = bfs.dist[u], dv = bfs.dist[v];
      if (!Number.isFinite(du) || !Number.isFinite(dv)) continue;
      edgeCountCheck++;
      const jump = baseG.directed ? (dv - du) : Math.abs(dv - du);
      if (jump > maxJump) maxJump = jump;
      if (jump > 1) badJump = true;
      if (u === pick || v === pick) {
        relatedEdges.add(edgeKey(u, v, baseG.directed));
        edgeDiffNotes.push(`${u}(${du})${baseG.directed ? '→' : '—'}${v}(${dv}) 差=${jump}`);
      }
    }

    // 构造从 A 到 pick 的最短树路径
    const pathNodes = [];
    if (Number.isFinite(bfs.dist[pick])) {
      let cur = pick;
      while (cur) { pathNodes.unshift(cur); cur = bfs.parent[cur]; }
    }

    $('#storyEyebrow').textContent = '视觉证明 ①：队内距离形如 [k,…,k+1] + 任意边绝不跨超过 1 层 ⇒ 最短路';
    mount().innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">按 <code>dist[v]</code> 分圈层排布（点击任意顶点检验两条不变式）</div>` +
      `<svg id="s4Svg" class="graphSvg" viewBox="0 0 580 300" role="img" aria-label="BFS 分层最短路视觉证明"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgLine"></i>BFS 最短树边</span>` +
      `<span class="lgChip"><i class="lgLine isCross"></i>非树边（绝不跨 ≥ 2 层）</span>` +
      `<span class="lgChip"><i class="lgLine isBack"></i>所选点邻接边</span>` +
      `</div>` +
      `</div>` +

      `<div class="leanCopy">` +
      `<h2 class="storyTitle">视觉证明 ①：BFS 为何必得最短路</h2>` +
      `<p class="promptText">把顶点按距离摆成一列列同心层：只要证明<b>队列非递减且首尾差 ≤ 1</b>，那么第 k 层先出完才轮到第 k+1 层，任意边向高层最多跨 <b>1</b> 层（可向左回退任意层）。</p>` +
      `<div class="leanCtrl" role="group" aria-label="证明图切换">` +
      `<button class="pillBtn" id="s4Undir" aria-pressed="${!isDir}">6 点无向图</button>` +
      `<button class="pillBtn isOrange" id="s4Dir" aria-pressed="${isDir}">课件 7 点有向图</button>` +
      `</div>` +
      `<div class="formulaReveal isOk" id="s4Verdict"></div>` +
      `<div class="setBox">` +
      `<div class="setRow"><span class="setTag">出队 ${esc(pick)} 时队内</span>${snapQ.length ? snapQ.map(id => `<span class="vPill isGray">${esc(id)}(${bfs.dist[id]})</span>`).join('') : '<span style="color:var(--sub)">该点不可达</span>'}</div>` +
      `<div class="setRow"><span class="setTag">最短树路径</span><span>${pathNodes.length ? `<b>${pathNodes.join(' → ')}</b>（共 ${pathNodes.length - 1} 条边）` : '不可达 (∞)'}</span></div>` +
      `</div>` +
      `<div class="invStrip">` +
      `<span>队列单调差≤1 <b class="${qMonoOk ? 'ok' : 'bad'}">${qMonoOk ? '✓ 成立' : '✗'}</b></span>` +
      `<span>检验边数 <b>${edgeCountCheck}</b></span>` +
      `<span>最大跨层 <b class="${!badJump ? 'ok' : 'bad'}">${maxJump} ≤ 1</b></span>` +
      `</div>` +
      `</div>` +
      `</div>`;

    $('#s4Verdict').innerHTML = Number.isFinite(bfs.dist[pick])
      ? `顶点 <b>${esc(pick)}</b>：<code>dist[${esc(pick)}] = ${bfs.dist[pick]}</code>。关联边：${esc(edgeDiffNotes.slice(0, 4).join('，'))}。不存在更短捷径！`
      : `顶点 <b>${esc(pick)}</b> 从起点 A 不可达，因此 <code>dist[${esc(pick)}] = ∞</code>。`;

    const colors = {};
    for (const nd of baseG.nodes) {
      colors[nd.id] = pathNodes.includes(nd.id) ? 'black' : (Number.isFinite(bfs.dist[nd.id]) ? 'white' : 'gray');
    }
    if (Number.isFinite(bfs.dist[pick])) colors[pick] = 'gray';

    renderGraphSvg($('#s4Svg'), layered, {
      color: colors,
      edgeClass: bfs.edgeClass,
      hotNodes: [pick],
      hotEdges: relatedEdges,
      curveEdges: isDir ? { 'D->A': -54, 'E->C': 34 } : null,
      bgLayerHtml,
      onNodeClick: id => { state.s4Pick = id; renderS4(); }
    });

    $('#s4Undir').onclick = () => { state.s4Preset = 'storeUndir6'; state.s4Pick = 'F'; renderS4(); };
    $('#s4Dir').onclick = () => { state.s4Preset = 'slide7'; state.s4Pick = 'D'; renderS4(); };
  }

  /* ------------------------------------------------------------------------
     屏 5：无向图连通分量 connectedComponents + ccDFS（课件 p17–20）
     ------------------------------------------------------------------------ */
  function renderS5() {
    state.s5Step = Math.min(state.s5Step, UNDIR_CC_RUN.frames.length - 1);
    const fr = UNDIR_CC_RUN.frames[state.s5Step];
    const n = UNDIR_CC_RUN.graph.nodes.length;
    const m = UNDIR_CC_RUN.graph.edges.length;

    $('#storyEyebrow').textContent = '外层 Sweep 每次挑一个 white 顶点开新分量 ⇒ ccDFS 恰 n 次、表项扫描恰 2m 次';
    mount().innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">课件 p17–20：3 分量 8 点无向图（A–D · E–F · G–H）</div>` +
      `<svg id="s5Svg" class="graphSvg" viewBox="0 0 580 300" role="img" aria-label="无向图连通分量演示图"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgDot"></i>white 未归类</span>` +
      `<span class="lgChip"><i class="lgDot isGray"></i>gray 探索中</span>` +
      `<span class="lgChip"><i class="lgDot isBlack"></i>black 已归类</span>` +
      `<span class="lgChip"><i class="lgLine"></i>树边</span>` +
      `<span class="lgChip"><i class="lgLine isBack"></i>回边/已访表项</span>` +
      `</div>` +
      `</div>` +

      `<div class="leanCopy">` +
      `<h2 class="storyTitle">无向图连通分量 ccDFS</h2>` +
      `<p class="promptText">一次 DFS 只能扫完当前分量；外层循环再扫一遍顶点表，每遇到新的 <b>white</b> 点就开启一个新分量编号。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn isOrange" id="s5Step" aria-pressed="false" ${state.s5Step >= UNDIR_CC_RUN.frames.length - 1 ? 'disabled' : ''}>单步 (${state.s5Step}/${UNDIR_CC_RUN.frames.length - 1})</button>` +
      `<button class="pillBtn" id="s5Auto" aria-pressed="${!!activeTimer}">${activeTimer ? '暂停' : '自动播放'}</button>` +
      `<button class="pillBtn" id="s5End" aria-pressed="false">跳至结束</button>` +
      `<button class="back" id="s5Reset">复位</button>` +
      `</div>` +
      `<div class="formulaReveal">${esc(fr.note)}</div>` +
      `<div class="structStrip" style="margin-top:0;">` +
      `<span><b>调用栈</b>：</span>` +
      (fr.stack.length ? fr.stack.map((id, i) => `<span class="structItem ${i === fr.stack.length - 1 ? 'isFocus' : ''}">${esc(id)}</span>`).join('') : '<span>空</span>') +
      `</div>` +
      `<div class="slotWrap" id="s5Slots" style="padding:2px 0;"></div>` +
      `<div class="invStrip">` +
      `<span>ccDFS 调用 <b class="ok">${fr.dfsCalls} / ${n}</b> (= n)</span>` +
      `<span>边表项扫描 <b class="ok">${fr.edgeChecks} / ${2 * m}</b> (= 2m)</span>` +
      `<span>总时间 <b>Θ(n+m)</b></span>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const metas = {};
    for (const nd of UNDIR_CC_RUN.graph.nodes) {
      if (fr.cc[nd.id]) metas[nd.id] = `cc=${fr.cc[nd.id]}`;
    }
    const hotEdges = fr.activeEdge ? [edgeKey(fr.activeEdge[0], fr.activeEdge[1], false)] : [];
    renderGraphSvg($('#s5Svg'), UNDIR_CC_RUN.graph, {
      color: fr.color,
      edgeClass: fr.edgeClass,
      hotNodes: fr.activeNode ? [fr.activeNode] : [],
      hotEdges,
      metas
    });

    if (window.InkKit && window.InkKit.renderSlots) {
      window.InkKit.renderSlots($('#s5Slots'), UNDIR_CC_RUN.graph.nodes.map(nd => ({
        idx: nd.id,
        state: fr.cc[nd.id] ? 'OCCUPIED' : 'EMPTY',
        val: fr.cc[nd.id] || '',
        tag: fr.color[nd.id],
        focus: fr.activeNode === nd.id
      })));
    }

    $('#s5Step').onclick = () => { stopTimer(); if (state.s5Step < UNDIR_CC_RUN.frames.length - 1) { state.s5Step++; renderS5(); } };
    $('#s5Auto').onclick = () => {
      if (!activeTimer && state.s5Step >= UNDIR_CC_RUN.frames.length - 1) state.s5Step = 0;
      startAuto(() => { state.s5Step++; renderS5(); }, () => state.s5Step < UNDIR_CC_RUN.frames.length - 1, 520);
      renderS5();
    };
    $('#s5End').onclick = () => { stopTimer(); state.s5Step = UNDIR_CC_RUN.frames.length - 1; renderS5(); };
    $('#s5Reset').onclick = () => { stopTimer(); state.s5Step = 0; renderS5(); };
  }

  /* ------------------------------------------------------------------------
     屏 6：DFS 的深度探索与递归调用栈
     ------------------------------------------------------------------------ */
  function renderS6() {
    state.s6Step = Math.min(state.s6Step, SLIDE7_DFS.frames.length - 1);
    const fr = SLIDE7_DFS.frames[state.s6Step];

    $('#storyEyebrow').textContent = '递归调用栈严格后进先出：灰 = 在栈中探索，黑 = 所有出边扫完并出栈回溯';
    mount().innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">课件原例 7 点有向图（邻接表升序，含外层 Sweep）</div>` +
      `<svg id="s6Svg" class="graphSvg" viewBox="0 0 580 305" role="img" aria-label="DFS 深度探索与递归调用栈"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgDot"></i>white 未发现</span>` +
      `<span class="lgChip"><i class="lgDot isGray"></i>gray 在调用栈中</span>` +
      `<span class="lgChip"><i class="lgDot isBlack"></i>black 已回溯出栈</span>` +
      `<span class="lgChip"><i class="lgLine"></i>DFS 树边</span>` +
      `</div>` +
      `</div>` +

      `<div class="leanCopy">` +
      `<h2 class="storyTitle">DFS 深度探索与递归调用栈</h2>` +
      `<p class="promptText">与 BFS 不同，DFS 发现白点立刻压栈下潜，直到走无可走才逐层弹栈回溯；<b>A 树扫完后，Sweep 会挑仍为白色的 E 开启第 2 棵树</b>。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn isOrange" id="s6Step" aria-pressed="false" ${state.s6Step >= SLIDE7_DFS.frames.length - 1 ? 'disabled' : ''}>单步 (${state.s6Step}/${SLIDE7_DFS.frames.length - 1})</button>` +
      `<button class="pillBtn" id="s6Back" aria-pressed="false" ${state.s6Step <= 0 ? 'disabled' : ''}>后退</button>` +
      `<button class="pillBtn" id="s6Auto" aria-pressed="${!!activeTimer}">${activeTimer ? '暂停' : '自动播放'}</button>` +
      `<button class="pillBtn" id="s6End" aria-pressed="false">全部完成</button>` +
      `<button class="back" id="s6Reset">复位</button>` +
      `</div>` +
      `<div class="formulaReveal">${esc(fr.note)}</div>` +
      `<div class="structStrip" style="margin-top:0;">` +
      `<span><b>递归栈</b>（底→顶）：</span>` +
      (fr.stack.length ? fr.stack.map((id, i) => `<span class="structItem ${i === fr.stack.length - 1 ? 'isFocus' : ''}">${esc(id)}</span>`).join('') : '<span>空</span>') +
      `</div>` +
      `<div class="setBox">` +
      `<div class="setRow"><span class="setTag">入栈序（灰）</span>${fr.discoverOrder.length ? fr.discoverOrder.map(id => `<span class="vPill isGray">${esc(id)}</span>`).join('') : '<span style="color:var(--sub)">—</span>'}</div>` +
      `<div class="setRow"><span class="setTag">出栈序（黑）</span>${fr.finishOrder.length ? fr.finishOrder.map(id => `<span class="vPill isBlack">${esc(id)}</span>`).join('') : '<span style="color:var(--sub)">—</span>'}</div>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const hotEdges = fr.activeEdge ? [dirKey(fr.activeEdge[0], fr.activeEdge[1])] : [];
    const treeOnly = {};
    for (const [k, v] of Object.entries(fr.edgeClass)) {
      if (v === 'TE') treeOnly[k] = 'TE';
    }
    renderGraphSvg($('#s6Svg'), PRESETS.slide7, {
      color: fr.color,
      edgeClass: treeOnly,
      hotNodes: fr.activeNode ? [fr.activeNode] : [],
      hotEdges
    });

    $('#s6Step').onclick = () => { stopTimer(); if (state.s6Step < SLIDE7_DFS.frames.length - 1) { state.s6Step++; renderS6(); } };
    $('#s6Back').onclick = () => { stopTimer(); if (state.s6Step > 0) { state.s6Step--; renderS6(); } };
    $('#s6Auto').onclick = () => {
      if (!activeTimer && state.s6Step >= SLIDE7_DFS.frames.length - 1) state.s6Step = 0;
      startAuto(() => { state.s6Step++; renderS6(); }, () => state.s6Step < SLIDE7_DFS.frames.length - 1, 560);
      renderS6();
    };
    $('#s6End').onclick = () => { stopTimer(); state.s6Step = SLIDE7_DFS.frames.length - 1; renderS6(); };
    $('#s6Reset').onclick = () => { stopTimer(); state.s6Step = 0; renderS6(); };
  }

  /* ------------------------------------------------------------------------
     屏 7：发现时间 d[v] 与完成时间 f[v]
     ------------------------------------------------------------------------ */
  const DFS_TRACE_LINES = [
    { ln: 2, code: 'color[v] = gray;  d[v] = ++time;  // Preorder 发现' },
    { ln: 5, code: 'if (color[w] == white) dfsVisit(w);' },
    { ln: 10, code: 'f[v] = ++time;  color[v] = black; // Postorder 完成' }
  ];

  function renderS7() {
    state.s7Step = Math.min(state.s7Step, SLIDE7_DFS.frames.length - 1);
    const fr = SLIDE7_DFS.frames[state.s7Step];

    $('#storyEyebrow').textContent = '每个点被“摸到”两次：入栈记 d[v]（Preorder），出栈记 f[v]（Postorder），时钟 1..2n';
    mount().innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">发现时间 d[v] 与完成时间 f[v]</h2>` +
      `<p class="promptText">全局时钟 <code>time = ${fr.time} / 14</code>：2n = 14 个时间戳互不重复，且处处满足 <b>1 ≤ d[v] &lt; f[v] ≤ 14</b>。</p></div>` +
      `<div class="leanCtrl" style="width:auto;">` +
      `<button class="pillBtn isOrange" id="s7Step" aria-pressed="false" ${state.s7Step >= SLIDE7_DFS.frames.length - 1 ? 'disabled' : ''}>单步 (${state.s7Step}/${SLIDE7_DFS.frames.length - 1})</button>` +
      `<button class="pillBtn" id="s7Back" aria-pressed="false" ${state.s7Step <= 0 ? 'disabled' : ''}>后退</button>` +
      `<button class="pillBtn" id="s7Auto" aria-pressed="${!!activeTimer}">${activeTimer ? '暂停' : '自动播放'}</button>` +
      `<button class="pillBtn" id="s7End" aria-pressed="false">time = 14</button>` +
      `<button class="back" id="s7Reset">复位</button>` +
      `</div></div>` +

      `<div class="dualCanvas" style="grid-template-columns:minmax(0,1.18fr) minmax(0,0.95fr);align-items:center;">` +
      `<div class="leanViz">` +
      `<svg id="s7Svg" class="graphSvg" viewBox="0 0 580 286" role="img" aria-label="DFS 双时间戳图"></svg>` +
      `</div>` +
      `<div class="leanCopy" style="gap:7px;">` +
      `<div class="formulaReveal">${esc(fr.note)}</div>` +
      `<div class="algoTrace isCompact">` +
      DFS_TRACE_LINES.map(item =>
        `<div class="tLine ${fr.traceLine === item.ln ? 'isNow' : ''}">${esc(item.code)}</div>`
      ).join('') +
      `</div>` +
      `<div class="setBox">` +
      `<div class="setRow"><span class="setTag">Preorder (d)</span>${fr.discoverOrder.length ? fr.discoverOrder.map(id => `<span class="vPill isGray">${esc(id)}:${fr.d[id]}</span>`).join('') : '<span style="color:var(--sub)">—</span>'}</div>` +
      `<div class="setRow"><span class="setTag">Postorder (f)</span>${fr.finishOrder.length ? fr.finishOrder.map(id => `<span class="vPill isBlack">${esc(id)}:${fr.f[id]}</span>`).join('') : '<span style="color:var(--sub)">—</span>'}</div>` +
      `</div>` +
      `</div>` +
      `</div>` +

      `<div class="axisCompact"><div id="s7Axis"></div></div>` +
      `</div>`;

    const stamps = {};
    for (const nd of PRESETS.slide7.nodes) {
      if (fr.d[nd.id] !== null) {
        stamps[nd.id] = `${fr.d[nd.id]}/${fr.f[nd.id] !== null ? fr.f[nd.id] : '…'}`;
      }
    }
    const hotEdges = fr.activeEdge ? [dirKey(fr.activeEdge[0], fr.activeEdge[1])] : [];
    renderGraphSvg($('#s7Svg'), PRESETS.slide7, {
      color: fr.color,
      edgeClass: fr.edgeClass,
      hotNodes: fr.activeNode ? [fr.activeNode] : [],
      hotEdges,
      stamps
    });

    renderIntervalAxisSvg($('#s7Axis'), {
      graph: PRESETS.slide7,
      d: fr.d,
      f: fr.f,
      color: fr.color,
      depth: SLIDE7_DFS.depth
    }, {
      curTime: fr.time,
      showCurTime: true,
      rowH: 23,
      highlightNodes: fr.activeNode ? [fr.activeNode] : []
    });

    $('#s7Step').onclick = () => { stopTimer(); if (state.s7Step < SLIDE7_DFS.frames.length - 1) { state.s7Step++; renderS7(); } };
    $('#s7Back').onclick = () => { stopTimer(); if (state.s7Step > 0) { state.s7Step--; renderS7(); } };
    $('#s7Auto').onclick = () => {
      if (!activeTimer && state.s7Step >= SLIDE7_DFS.frames.length - 1) state.s7Step = 0;
      startAuto(() => { state.s7Step++; renderS7(); }, () => state.s7Step < SLIDE7_DFS.frames.length - 1, 560);
      renderS7();
    };
    $('#s7End').onclick = () => { stopTimer(); state.s7Step = SLIDE7_DFS.frames.length - 1; renderS7(); };
    $('#s7Reset').onclick = () => { stopTimer(); state.s7Step = 0; renderS7(); };
  }

  /* ------------------------------------------------------------------------
     屏 8：活动区间与括号定理（图 + 时间轴双向联动）
     ------------------------------------------------------------------------ */
  function renderS8() {
    const res = SLIDE7_DFS;
    const g = PRESETS.slide7;
    const [su, sv] = state.s8Pair;
    const quickPairs = [
      ['A', 'C', 'A 与 C（嵌套·隔 B）'],
      ['B', 'C', 'B 与 C（紧邻嵌套）'],
      ['D', 'A', 'D 与 A（反向嵌套）'],
      ['E', 'C', 'E 与 C（互斥）'],
      ['B', 'F', 'B 与 F（互斥）']
    ];

    $('#storyEyebrow').textContent = 'LIFO 递归调用决定：任意两区间要么严格嵌套（祖孙），要么严格互斥（无祖孙），绝无交叉';
    mount().innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">活动区间与括号定理</h2>` +
      `<p class="promptText">点图上任意两点或下方时间轴两条区间，检验 <code>active(v) = [d[v], f[v]]</code> 的嵌套 / 互斥关系。</p></div>` +
      `<div class="leanCtrl" style="width:auto;" role="group" aria-label="快捷配对">` +
      quickPairs.map(([a, b, lbl]) =>
        `<button class="pillBtn ${su === a && sv === b ? 'isOrange' : ''}" data-s8q="${a},${b}" aria-pressed="${su === a && sv === b}">${lbl}</button>`
      ).join('') +
      `</div></div>` +

      `<div class="dualCanvas" style="grid-template-columns:minmax(0,1.15fr) minmax(0,0.95fr);align-items:center;">` +
      `<div class="leanViz">` +
      `<svg id="s8Svg" class="graphSvg" viewBox="0 0 580 308" role="img" aria-label="活动区间联动图"></svg>` +
      `</div>` +
      `<div class="leanCopy" style="gap:7px;">` +
      `<div class="formulaReveal" id="s8Msg"></div>` +
      `<div class="invStrip" id="s8Kv"></div>` +
      `<details class="cornerNote" style="width:100%;">` +
      `<summary>展开查看：活动区间嵌套/互斥定理的严格证明</summary>` +
      `<div class="noteBody">` +
      `<p><b>嵌套</b>：若 w 是 v 的真后代，dfsVisit(w) 完整运行于 dfsVisit(v) 内部，故 d[v] &lt; d[w] &lt; f[w] &lt; f[v]。</p>` +
      `<p><b>互斥</b>：若 v、w 无祖孙关系，二者要么在不同 DFS 树，要么位于最近公共祖先的不同子树下，两次递归严格串行，故区间交集为空。</p>` +
      `</div></details>` +
      `</div>` +
      `</div>` +

      `<div class="axisCompact"><div id="s8Axis"></div></div>` +
      `</div>`;

    const stamps = {};
    for (const nd of g.nodes) stamps[nd.id] = `${res.d[nd.id]}/${res.f[nd.id]}`;

    function paintS8Pair(pair) {
      const [u, v] = pair;
      const pInfo = analyzePairInterval(res, u, v);
      const isNest = pInfo.relation.includes('contains');
      $('#s8Msg').className = 'formulaReveal ' + (isNest ? 'isOk' : '');
      $('#s8Msg').innerHTML = `对比 <b>(${esc(u)}, ${esc(v)})</b>：${esc(pInfo.text)}。`;
      $('#s8Kv').innerHTML =
        `<span><b>${esc(u)}</b> = [${res.d[u]}, ${res.f[u]}]（树 ${res.treeId[u]}）</span>` +
        `<span><b style="color:#2f6440">${esc(v)}</b> = [${res.d[v]}, ${res.f[v]}]（树 ${res.treeId[v]}）</span>` +
        `<span>结论 <b class="${pInfo.relation !== 'overlap' ? 'ok' : 'bad'}">${isNest ? '严格嵌套 ⊂' : pInfo.relation === 'same' ? '同一顶点' : '严格互斥 ∩=∅'}</b></span>`;

      renderIntervalAxisSvg($('#s8Axis'), res, {
        rowH: 23,
        highlightNodes: [u, v, ...(pInfo.mid || [])],
        primaryNode: u,
        secondaryNode: v,
        onBarClick: id => {
          if (id === state.s8Pair[1]) return;
          state.s8Pair = [state.s8Pair[1], id];
          renderS8();
        }
      });
    }

    paintS8Pair(state.s8Pair);
    renderGraphSvg($('#s8Svg'), g, {
      color: Object.fromEntries(g.nodes.map(nd => [nd.id, 'white'])),
      edgeClass: res.edgeClass,
      hotNodes: [su, sv],
      stamps,
      onNodeClick: id => {
        if (id === state.s8Pair[1]) return;
        state.s8Pair = [state.s8Pair[1], id];
        renderS8();
      }
    });

    mount().querySelectorAll('[data-s8q]').forEach(btn => {
      btn.onclick = () => {
        const [a, b] = btn.dataset.s8q.split(',');
        state.s8Pair = [a, b];
        renderS8();
      };
    });
  }

  /* ------------------------------------------------------------------------
     屏 9：有向图四类边：T.E / B.E / D.E / C.E
     ------------------------------------------------------------------------ */
  function renderS9() {
    const res = SLIDE7_DFS;
    const g = PRESETS.slide7;
    const counts = { TE: 0, BE: 0, DE: 0, CE: 0 };
    Object.values(res.edgeClass).forEach(t => { if (counts[t] !== undefined) counts[t]++; });
    const [eu, ev] = state.s9Edge;
    const ek = dirKey(eu, ev);
    const et = res.edgeClass[ek] || 'BE';
    const seenCol = res.edgeColorOnCheck[ek] || 'gray';
    const pInfo = analyzePairInterval(res, eu, ev);

    const filterBtns = [
      ['ALL', `全部 (${g.edges.length})`],
      ['TE', `树边 T.E (${counts.TE})`],
      ['BE', `回边 B.E (${counts.BE})`],
      ['DE', `前向边 D.E (${counts.DE})`],
      ['CE', `横叉边 C.E (${counts.CE})`]
    ];

    let ruleNote = '';
    if (et === 'TE') ruleNote = `探到 <b>white</b> → <b>树边 T.E</b>：active(${ev}) ⊂ active(${eu}) 且无中间顶点。`;
    else if (et === 'BE') ruleNote = `探到 <b>gray</b> → <b>回边 B.E（成环！）</b>：${ev} 仍在调用栈中，active(${eu}) ⊂ active(${ev})。`;
    else if (et === 'DE') ruleNote = `探到 <b>black</b> 且 d[${eu}] &lt; d[${ev}] → <b>前向边 D.E</b>：active(${ev}) ⊂ active(${pInfo.mid[0] || '?'}) ⊂ active(${eu})。`;
    else ruleNote = `探到 <b>black</b> 且 f[${ev}] &lt; d[${eu}] → <b>横叉边 C.E</b>：active(${ev}) 严格在 active(${eu}) 之前。`;

    $('#storyEyebrow').textContent = '核心应用：有向图存在环 ⇔ DFS 森林出现至少一条回边 B.E';
    mount().innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">点击筛选边类别，或直接点击图上任意一条有向边</div>` +
      `<svg id="s9Svg" class="graphSvg" viewBox="0 0 580 305" role="img" aria-label="有向图四类边筛选与检视"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgLine"></i>T.E 树边</span>` +
      `<span class="lgChip"><i class="lgLine isBack"></i>B.E 回边（有环！）</span>` +
      `<span class="lgChip"><i class="lgLine isFwd"></i>D.E 前向边</span>` +
      `<span class="lgChip"><i class="lgLine isCross"></i>C.E 横叉边</span>` +
      `</div>` +
      `</div>` +

      `<div class="leanCopy">` +
      `<h2 class="storyTitle">有向图四类边分类</h2>` +
      `<p class="promptText">边 (v → w) 的类别只由<b>检查瞬间 w 的颜色</b>和 <b>d/f 时间戳</b>决定；双向边（如 A⇄F、E⇄G）已自动弯曲分开。</p>` +
      `<div class="leanCtrl" role="group" aria-label="四类边筛选">` +
      filterBtns.map(([code, lbl]) =>
        `<button class="pillBtn ${code === 'BE' ? 'isOrange' : code === 'DE' ? 'isGreen' : ''}" data-s9f="${code}" aria-pressed="${state.s9Filter === code}">${lbl}</button>`
      ).join('') +
      `</div>` +
      `<div class="formulaReveal ${et === 'BE' ? '' : 'isOk'}">` +
      `当前选中边 <b>${esc(eu)} → ${esc(ev)}</b>（检查时 ${esc(ev)} 为 <b>${esc(seenCol)}</b>）：<br>${ruleNote}` +
      `</div>` +
      `<div class="invStrip">` +
      `<span>${esc(eu)}: [${res.d[eu]}, ${res.f[eu]}]</span>` +
      `<span>${esc(ev)}: [${res.d[ev]}, ${res.f[ev]}]</span>` +
      `<span>判环结论 <b class="bad">有环（B.E = ${counts.BE}）</b></span>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const stamps = {};
    for (const nd of g.nodes) stamps[nd.id] = `${res.d[nd.id]}/${res.f[nd.id]}`;
    renderGraphSvg($('#s9Svg'), g, {
      color: Object.fromEntries(g.nodes.map(nd => [nd.id, 'white'])),
      edgeClass: res.edgeClass,
      filterType: state.s9Filter === 'ALL' ? null : state.s9Filter,
      hotEdges: [ek],
      hotNodes: [eu, ev],
      stamps,
      showEdgeLabels: true,
      onEdgeClick: (u, v) => {
        state.s9Edge = [u, v];
        renderS9();
      }
    });

    mount().querySelectorAll('[data-s9f]').forEach(btn => {
      btn.onclick = () => {
        state.s9Filter = btn.dataset.s9f;
        const firstMatch = g.edges.find(([u, v]) => state.s9Filter === 'ALL' || res.edgeClass[dirKey(u, v)] === state.s9Filter);
        if (firstMatch) state.s9Edge = [firstMatch[0], firstMatch[1]];
        renderS9();
      };
    });
  }

  /* ------------------------------------------------------------------------
     屏 10：无向图为什么只有树边和回边？
     ------------------------------------------------------------------------ */
  function renderS10() {
    const g = PRESETS.storeUndir6;
    const res = UNDIR6_DFS;
    const [u, v] = state.s10Edge;
    const ek = edgeKey(u, v, false);
    const et = res.edgeClass[ek] || 'TE';
    const first = res.d[u] < res.d[v] ? u : v;
    const second = first === u ? v : u;
    const counts = { TE: 0, BE: 0, DE: 0, CE: 0 };
    Object.values(res.edgeClass).forEach(t => { if (counts[t] !== undefined) counts[t]++; });

    $('#storyEyebrow').textContent = '对称边 (u,v) 保证先被发现者变黑前必先抵达另一端 ⇒ D.E = 0、C.E = 0';
    mount().innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">无向图为何只有树边与回边？</h2>` +
      `<p class="promptText">点击左侧任意无向边 (u, v)，看它两端活动区间为何<b>永远嵌套</b>，不可能出现横叉边 C.E 或前向边 D.E。</p></div>` +
      `<div class="invStrip" style="width:auto;border:0;padding:0;">` +
      `<span>T.E <b class="ok">${counts.TE}</b></span>` +
      `<span>B.E <b class="bad">${counts.BE}</b></span>` +
      `<span>D.E <b>0</b></span>` +
      `<span>C.E <b>0</b></span>` +
      `</div></div>` +

      `<div class="dualCanvas" style="grid-template-columns:minmax(0,1.15fr) minmax(0,0.95fr);align-items:center;">` +
      `<div class="leanViz">` +
      `<svg id="s10Svg" class="graphSvg" viewBox="0 0 580 282" role="img" aria-label="无向图只有树边与回边"></svg>` +
      `<div class="legendRow">` +
      `<span class="lgChip"><i class="lgLine"></i>T.E 树边</span>` +
      `<span class="lgChip"><i class="lgLine isBack"></i>B.E 回边</span>` +
      `</div>` +
      `</div>` +
      `<div class="leanCopy" style="gap:8px;">` +
      `<div class="formulaReveal ${et === 'BE' ? '' : 'isOk'}">` +
      `选中无向边 <b>(${esc(u)} — ${esc(v)})</b> ⇒ <b>${et === 'TE' ? '树边 T.E' : '回边 B.E'}</b><br>` +
      `① <b>${esc(first)}</b> 先被发现（d=${res.d[first]} &lt; d[${esc(second)}]=${res.d[second]}）。<br>` +
      `② 因为无向边双向互通，<b>${esc(first)}</b> 变黑前必先扫描到 (${esc(first)}→${esc(second)})，所以 <b>${esc(second)}</b> 绝不可能跑去另一棵子树变成横叉边。<br>` +
      `③ ${et === 'TE' ? `当时 ${esc(second)} 还是 white，直接挂成树边；反向 (${esc(second)}→${esc(first)}) 只是父边半边。` : `后来从 ${esc(second)} 看回 (${esc(second)}→${esc(first)}) 时，祖先 ${esc(first)} 仍为 gray，只能登记为回边 B.E！`}` +
      `</div>` +
      `<div class="axisCompact" style="border-top:0;margin-top:0;padding-top:0;"><div id="s10Axis"></div></div>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const stamps = {};
    for (const nd of g.nodes) stamps[nd.id] = `${res.d[nd.id]}/${res.f[nd.id]}`;
    renderGraphSvg($('#s10Svg'), g, {
      color: Object.fromEntries(g.nodes.map(nd => [nd.id, 'white'])),
      edgeClass: res.edgeClass,
      hotEdges: [ek],
      hotNodes: [u, v],
      stamps,
      showEdgeLabels: true,
      onEdgeClick: (a, b) => { state.s10Edge = [a, b]; renderS10(); }
    });

    renderIntervalAxisSvg($('#s10Axis'), res, {
      rowH: 24,
      highlightNodes: [first, second],
      primaryNode: first,
      secondaryNode: second
    });
  }

  /* ------------------------------------------------------------------------
     屏 11：视觉证明 ②：白路径定理（滑块原地更新 DOM，绝不重建 <input>）
     ------------------------------------------------------------------------ */
  function renderS11() {
    const res = SLIDE7_DFS;
    const g = PRESETS.slide7;
    const discOrder = res.discoverOrder;

    $('#storyEyebrow').textContent = '视觉证明 ②：定格在 v 刚被发现的瞬间，全白路径可达集与最终 DFS 子树 100% 重合';

    // 仅首次挂载骨架，滑块拖动时原地更新双图与集合
    if (!$('#s11Slider')) {
      mount().innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">视觉证明 ②：白路径定理</h2>` +
        `<p class="promptText">在 v 刚被发现、即将变灰前瞬间（t = d[v]⁻）：左图「全白路径可达集」 = 右图「最终 DFS 后代集」。</p></div>` +
        `<div class="leanCtrl" style="width:auto;" id="s11Btns" role="group" aria-label="选择定格顶点">` +
        discOrder.map((id, idx) =>
          `<button class="pillBtn" data-s11i="${idx}" aria-pressed="${idx === state.s11Idx}">${esc(id)}(${res.d[id]})</button>`
        ).join('') +
        `</div></div>` +

        `<div class="leanSlider">` +
        `<span>时间定格滑块：</span>` +
        `<input type="range" id="s11Slider" min="0" max="${discOrder.length - 1}" value="${state.s11Idx}" aria-label="白路径定格发现时刻滑块">` +
        `<b id="s11Label"></b>` +
        `<span id="s11EqBadge" class="verdictOk" style="margin-left:auto;"></span>` +
        `</div>` +

        `<div class="dualCanvas">` +
        `<div class="leanViz">` +
        `<div class="paneCap" id="s11LeftCap"></div>` +
        `<svg id="s11LeftSvg" class="graphSvg" viewBox="0 0 580 308" role="img" aria-label="t=d[v]全白路径可达集"></svg>` +
        `</div>` +
        `<div class="leanViz">` +
        `<div class="paneCap" id="s11RightCap"></div>` +
        `<svg id="s11RightSvg" class="graphSvg" viewBox="0 0 580 308" role="img" aria-label="最终DFS子树后代集"></svg>` +
        `</div>` +
        `</div>` +

        `<div class="setBox" style="flex-direction:row;flex-wrap:wrap;justify-content:space-between;gap:6px 18px;border-top:1px dashed var(--line);padding-top:6px;">` +
        `<div class="setRow" id="s11WhiteSet"></div>` +
        `<div class="setRow" id="s11DescSet"></div>` +
        `</div>` +

        `<details class="cornerNote">` +
        `<summary>展开查看：白路径定理正反双向归纳证明（课件 p38）</summary>` +
        `<div class="noteBody">` +
        `<p><b>（⇒ 必要性）</b>若 w 是 v 的 DFS 后代，树路径上每点 x 都满足 d[v] ≤ d[x]，在 v 变灰前全为白色。</p>` +
        `<p><b>（⇐ 充分性）</b>设 t = d[v]⁻（v 变灰前瞬间）存在全白路径 P = (v, x₁, …, xₖ = w)。对路径长度 k 归纳：在 active(v) 内取路径上最早被发现的点 xᵢ，则后缀 (xᵢ ⇝ w) 在 d[xᵢ]⁻ 时刻仍全白，由归纳假设 w 是 xᵢ 后代，又 xᵢ 是 v 后代，传递得 w 是 v 后代。</p>` +
        `</div></details>` +
        `</div>`;

      const slider = $('#s11Slider');
      slider.addEventListener('input', () => {
        state.s11Idx = Number(slider.value);
        updateS11InPlace();
      });
      mount().querySelectorAll('[data-s11i]').forEach(btn => {
        btn.onclick = () => {
          state.s11Idx = Number(btn.dataset.s11i);
          $('#s11Slider').value = String(state.s11Idx);
          updateS11InPlace();
        };
      });
    }

    updateS11InPlace();
  }

  function updateS11InPlace() {
    const res = SLIDE7_DFS;
    const g = PRESETS.slide7;
    const discOrder = res.discoverOrder;
    const v = discOrder[state.s11Idx] || 'A';
    const wp = computeWhitePathInfo(g, res, v);

    const slider = $('#s11Slider');
    if (slider && Number(slider.value) !== state.s11Idx) slider.value = String(state.s11Idx);
    mount().querySelectorAll('[data-s11i]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.s11i) === state.s11Idx));
    });

    $('#s11Label').textContent = `v = ${v} · t = d[${v}] = ${wp.discoverTime}`;
    $('#s11EqBadge').textContent = wp.equal ? `✓ 两集合 100% 重合（${wp.descendants.length} 点）` : '✗ 不一致';
    $('#s11LeftCap').innerHTML = `左：定格在 <b class="hi">t = ${wp.discoverTime}</b>，仅走 white 点的可达集（绿虚线）`;
    $('#s11RightCap').innerHTML = `右：最终 DFS 森林中 <b class="hi">${esc(v)}</b> 的子树后代集 [${wp.discoverTime}, ${wp.finishTime}]`;

    // 左图：全白可达集 + 截断边
    const leftStamps = {};
    for (const nd of g.nodes) {
      const c = wp.colorSnap[nd.id];
      leftStamps[nd.id] = c === 'white' ? 'W' : c === 'gray' ? 'G' : 'B';
    }
    renderGraphSvg($('#s11LeftSvg'), g, {
      color: wp.colorSnap,
      hotNodes: [v],
      whitePathEdges: wp.whitePathEdges,
      blockedEdges: wp.blockedEdges,
      stamps: leftStamps,
      onNodeClick: id => {
        const idx = discOrder.indexOf(id);
        if (idx >= 0) { state.s11Idx = idx; updateS11InPlace(); }
      }
    });

    // 右图：最终 DFS 子树（仅保留树边 + 高亮后代）
    const descSet = new Set(wp.descendants);
    const rightColor = {};
    const rightStamps = {};
    const treeEdges = {};
    const subTreeEdges = new Set();
    for (const [k, t] of Object.entries(res.edgeClass)) {
      if (t === 'TE') {
        treeEdges[k] = 'TE';
        const [a, b] = k.split('->');
        if (descSet.has(a) && descSet.has(b)) subTreeEdges.add(k);
      }
    }
    for (const nd of g.nodes) {
      rightColor[nd.id] = nd.id === v ? 'gray' : descSet.has(nd.id) ? 'black' : 'white';
      rightStamps[nd.id] = `${res.d[nd.id]}/${res.f[nd.id]}`;
    }
    renderGraphSvg($('#s11RightSvg'), g, {
      color: rightColor,
      edgeClass: treeEdges,
      hotNodes: [v],
      hotEdges: subTreeEdges,
      dimNodes: g.nodes.map(nd => nd.id).filter(id => !descSet.has(id)),
      stamps: rightStamps,
      onNodeClick: id => {
        const idx = discOrder.indexOf(id);
        if (idx >= 0) { state.s11Idx = idx; updateS11InPlace(); }
      }
    });

    $('#s11WhiteSet').innerHTML = `<span class="setTag">全白路径可达集：</span>` +
      wp.whiteReachable.map(id => `<span class="vPill isWhite">${esc(id)}</span>`).join('');
    $('#s11DescSet').innerHTML = `<span class="setTag">DFS 后代集：</span>` +
      wp.descendants.map(id => `<span class="vPill isBlack">${esc(id)}</span>`).join('');
  }

  /* ------------------------------------------------------------------------
     屏 12：真实代码实测：邻接表 O(n+m) vs 邻接矩阵 O(n²)
     ------------------------------------------------------------------------ */
  function renderS12() {
    const data = getBenchData();
    const denKey = state.s12Density;
    const lim = state.s12Limit;
    const pts = data[denKey].filter(p => p.n <= lim);
    const maxY = Math.max(20, ...pts.map(p => Math.max(p.matSteps, p.listSteps)));

    $('#storyEyebrow').textContent = '真代码构造邻接表与邻接矩阵执行 Sweep DFS：稀疏图差距高达数十倍';
    if (!$('#s12GraphWrap')) {
      mount().innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">实测：邻接表 O(n+m) vs 邻接矩阵 O(n²)</h2>` +
        `<p class="promptText">在真实生成图上执行 Sweep DFS，统计遍历全部顶点 + 扫描邻居的真实步数。</p></div>` +
        `<div class="leanCtrl" style="width:auto;">` +
        `<div class="trials" id="s12Dens" role="group" aria-label="图稀疏度">` +
        `<button data-d="sparse" aria-pressed="true">稀疏 m≈2n</button>` +
        `<button data-d="medium" aria-pressed="false">较密 m≈n²/8</button>` +
        `<button data-d="dense" aria-pressed="false">稠密 m≈n²/4</button>` +
        `</div>` +
        `<div class="trials" id="s12Lims" role="group" aria-label="顶点数上限">` +
        `<button data-l="20" aria-pressed="false">n=20</button>` +
        `<button data-l="50" aria-pressed="false">n=50</button>` +
        `<button data-l="100" aria-pressed="true">n=100</button>` +
        `<button data-l="200" aria-pressed="false">n=200</button>` +
        `</div>` +
        `</div></div>` +
        `<div class="expKey"><span class="keyLine">邻接矩阵扫描（Θ(n²)）</span><span class="keyLine orange">邻接表扫描（Θ(n+m)）</span></div>` +
        `<div class="graph" id="s12GraphWrap" style="height:132px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable" style="font-size:13.5px;"><thead><tr><th>顶点数 n</th><th>无向边数 m</th><th>邻接表步数 (n+2m)</th><th>邻接矩阵步数 (n+n²)</th><th>矩阵 / 链表比值</th></tr></thead><tbody id="s12Tbody"></tbody></table></div>` +
        `</div>`;
      activeChart = new global.InkKit.ZoomChart($('#s12GraphWrap'));
      mount().querySelectorAll('[data-d]').forEach(b => {
        b.onclick = () => { state.s12Density = b.dataset.d; renderS12(); };
      });
      mount().querySelectorAll('[data-l]').forEach(b => {
        b.onclick = () => { state.s12Limit = Number(b.dataset.l); renderS12(); };
      });
    }

    mount().querySelectorAll('[data-d]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === denKey)));
    mount().querySelectorAll('[data-l]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.l) === lim)));

    activeChart.render({
      mode: 'scale',
      xMin: 0,
      xMax: lim,
      yMax: maxY * 1.12,
      xLabel: `顶点数 n（当前：${denKey === 'sparse' ? '稀疏 m≈2n' : denKey === 'medium' ? '较密 m≈n²/8' : '稠密 m≈n²/4'}）`,
      series: pts.map(p => ({
        x: p.n,
        actual: p.matSteps,
        amort: p.listSteps,
        tipHtml: `n=${p.n}, m=${p.m} · 矩阵 <b>${p.matSteps.toLocaleString('zh-CN')}</b> 步 · 链表 <b>${p.listSteps.toLocaleString('zh-CN')}</b> 步`
      }))
    });

    const tablePts = pts.length <= 4 ? pts : [pts[0], pts[Math.floor(pts.length / 3)], pts[Math.floor((pts.length * 2) / 3)], pts[pts.length - 1]];
    $('#s12Tbody').innerHTML = tablePts.map(p =>
      `<tr><td style="padding:5px 8px;">${p.n}</td><td style="padding:5px 8px;">${p.m.toLocaleString('zh-CN')}</td><td class="hi" style="padding:5px 8px;">${p.listSteps.toLocaleString('zh-CN')}</td><td style="padding:5px 8px;">${p.matSteps.toLocaleString('zh-CN')}</td><td style="padding:5px 8px;"><b>${p.ratio.toFixed(1)}×</b></td></tr>`
    ).join('');
  }

  /* ------------------------------------------------------------------------
     屏 13：BFS 与 DFS 全景对照 + 承接第 12 讲
     ------------------------------------------------------------------------ */
  function renderS13() {
    $('#storyEyebrow').textContent = '下一讲直接复用 DFS 的 Postorder 完成序与回边判定，解拓扑排序、关键路径与 SCC';
    mount().innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">BFS 与 DFS 全景对照 · 承接第 12 讲</h2>` +
      `<p class="promptText">两者都只改了「待探集合」的取出顺序（队列 vs 栈），却各自撑起了半壁图论算法。</p></div>` +
      `</div>` +
      `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
      `<div class="cleanTableWrap"><table class="cleanTable">` +
      `<thead><tr><th>对比维度</th><th>BFS（广度优先搜索）</th><th>DFS（深度优先搜索）</th></tr></thead>` +
      `<tbody>` +
      `<tr><td>辅助结构</td><td>FIFO 队列 <code>pending</code></td><td>递归调用栈（LIFO）</td></tr>` +
      `<tr><td>处理时机</td><td>仅 1 次（顶点出队时）</td><td>2 次：Preorder(<code>d[v]</code>) / Postorder(<code>f[v]</code>)</td></tr>` +
      `<tr><td>时间复杂度</td><td>邻接表 <b>Θ(n+m)</b> · 矩阵 Θ(n²)</td><td>邻接表 <b>Θ(n+m)</b> · 矩阵 Θ(n²)</td></tr>` +
      `<tr><td>有向图边类型</td><td>树边 + 非树边（向高层跨 ≤ 1）</td><td>T.E / B.E / D.E / C.E 四类</td></tr>` +
      `<tr><td>无向图边类型</td><td>树边 + 同层/相邻层边</td><td>只有 T.E 与 B.E（无 D.E / C.E）</td></tr>` +
      `<tr><td>核心能力</td><td class="hi">无权图单源最短路、按层扩散</td><td class="hi">连通分量、判环（B.E）、活动区间与白路径</td></tr>` +
      `</tbody></table></div>` +
      `<div class="formulaReveal isOk">通往 <b>第 12 讲（有向图应用）</b>：只改 DFS 的两处输出——遇到回边 <b>B.E</b> 判环，把 <b>Postorder 完成序 f[v]</b> 逆序排列，就能直接解 <strong>拓扑排序</strong>、<strong>关键路径（CPM）</strong>，再用白路径定理证明 <strong>Kosaraju / Tarjan 强连通分量（SCC）</strong>！先进入自由沙盒动手练一遍吧。</div>` +
      `</div>`;
  }

  /* ========================================================================
     五、自由沙盒（4 套预设 + BFS/DFS 慢放 + 增删边 + 5 项实时定理审计）
     ======================================================================== */
  const sb = {
    presetKey: 'slide7',
    graph: cloneGraph(PRESETS.slide7),
    algo: 'dfs',
    order: 'asc',
    startId: 'A',
    editSource: null,
    step: 0,
    runData: null,
    audit: null,
    selectedEdge: null,
    selectedIvNode: null,
    feedback: '提示：点击图中两个顶点即可自动添加或删除它们之间的边；点击边可查看区间判据。'
  };

  function recomputeSandbox(jumpToEnd = false) {
    if (!sb.graph.nodes.some(n => n.id === sb.startId)) {
      sb.startId = sb.graph.nodes[0] ? sb.graph.nodes[0].id : 'A';
    }
    sb.audit = auditDFSProperties(sb.graph, { startId: sb.startId, order: sb.order });
    sb.runData = sb.algo === 'dfs'
      ? sb.audit.dfsRes
      : runBFS(sb.graph, { startId: sb.startId, order: sb.order, fullSweep: true });
    if (jumpToEnd) sb.step = sb.runData.frames.length - 1;
    else sb.step = Math.min(sb.step, sb.runData.frames.length - 1);
  }

  function loadSandboxPreset(key) {
    stopTimer();
    sb.presetKey = key;
    sb.graph = cloneGraph(PRESETS[key]);
    sb.startId = sb.graph.defaultStart || sb.graph.nodes[0].id;
    sb.editSource = null;
    sb.selectedEdge = null;
    sb.selectedIvNode = null;
    recomputeSandbox(true);
    sb.feedback = `已载入预设「${PRESETS[key].name}」（${sb.graph.nodes.length} 点，${sb.graph.edges.length} 条${sb.graph.directed ? '有向' : '无向'}边）。`;
    renderSandbox();
  }

  function toggleSandboxEdge(u, v) {
    if (u === v) return;
    const idx = sb.graph.edges.findIndex(([a, b]) =>
      sb.graph.directed ? (a === u && b === v) : ((a === u && b === v) || (a === v && b === u))
    );
    if (idx >= 0) {
      sb.graph.edges.splice(idx, 1);
      sb.feedback = `已删除边 (${u}${sb.graph.directed ? '→' : '—'}${v})，5 项定理审计已实时重算。`;
    } else {
      sb.graph.edges.push([u, v]);
      sb.feedback = `已添加边 (${u}${sb.graph.directed ? '→' : '—'}${v})，5 项定理审计已实时重算。`;
    }
    sb.editSource = null;
    sb.selectedEdge = null;
    recomputeSandbox(true);
    renderSandbox();
  }

  function addSandboxNode() {
    if (sb.graph.nodes.length >= 10) {
      sb.feedback = '沙盒最多支持 10 个顶点以保持画布与时间轴清晰。';
      renderSandbox();
      return;
    }
    const used = new Set(sb.graph.nodes.map(n => n.id));
    const nextId = 'ABCDEFGHIJ'.split('').find(ch => !used.has(ch));
    if (!nextId) return;
    const spots = [
      [168, 42], [336, 42], [534, 62], [534, 268], [182, 286], [344, 286]
    ];
    const pt = spots[sb.graph.nodes.length % spots.length];
    sb.graph.nodes.push({ id: nextId, x: pt[0], y: pt[1] });
    sb.feedback = `已添加顶点 ${nextId}；点击两顶点可为其连边。`;
    recomputeSandbox(true);
    renderSandbox();
  }

  function initSandboxControls() {
    const presetDefs = [
      ['slide7', '课件 7 点有向'],
      ['undirCC', '3 分量无向'],
      ['multiBranch', '8 点含环有向'],
      ['storeUndir6', '6 点无向']
    ];
    $('#sbPresets').innerHTML = presetDefs.map(([k, lbl]) =>
      `<button class="pillBtn" data-sbp="${k}" aria-pressed="${k === sb.presetKey}">${lbl}</button>`
    ).join('');
    $('#sbPresets').querySelectorAll('[data-sbp]').forEach(btn => {
      btn.onclick = () => loadSandboxPreset(btn.dataset.sbp);
    });
    $('#sbAlgoDfs').onclick = () => { stopTimer(); sb.algo = 'dfs'; recomputeSandbox(true); renderSandbox(); };
    $('#sbAlgoBfs').onclick = () => { stopTimer(); sb.algo = 'bfs'; recomputeSandbox(true); renderSandbox(); };
    $('#sbToggleDir').onclick = () => {
      stopTimer();
      sb.graph.directed = !sb.graph.directed;
      if (!sb.graph.directed) {
        const seen = new Set();
        sb.graph.edges = sb.graph.edges.filter(([u, v]) => {
          if (u === v) return false;
          const k = edgeKey(u, v, false);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }
      sb.selectedEdge = null;
      sb.editSource = null;
      sb.feedback = `已切换为${sb.graph.directed ? '有向图' : '无向图'}，并完成 5 项定理审计重算。`;
      recomputeSandbox(true);
      renderSandbox();
    };
    $('#sbAddNode').onclick = addSandboxNode;
    $('#sbStartSel').onchange = e => { stopTimer(); sb.startId = e.target.value; recomputeSandbox(true); renderSandbox(); };
    $('#sbOrderSel').onchange = e => { stopTimer(); sb.order = e.target.value; recomputeSandbox(true); renderSandbox(); };
    $('#sbStep').onclick = () => {
      stopTimer();
      if (sb.step < sb.runData.frames.length - 1) { sb.step++; renderSandbox(); }
    };
    $('#sbAuto').onclick = () => {
      if (!activeTimer && sb.step >= sb.runData.frames.length - 1) sb.step = 0;
      startAuto(() => { sb.step++; renderSandbox(); }, () => sb.step < sb.runData.frames.length - 1, 520);
      renderSandbox();
    };
    $('#sbInstant').onclick = () => { stopTimer(); sb.step = sb.runData.frames.length - 1; renderSandbox(); };
    $('#sbResetRun').onclick = () => { stopTimer(); sb.step = 0; renderSandbox(); };
    $('#sbRestorePreset').onclick = () => loadSandboxPreset(sb.presetKey);
  }

  function renderSandbox() {
    if (!sb.runData || !sb.audit) recomputeSandbox(true);
    const frame = sb.runData.frames[sb.step];
    const isDFS = sb.algo === 'dfs';
    const ids = sb.graph.nodes.map(n => n.id);
    const fullDfs = sb.audit.dfsRes;

    // 同步按钮 aria-pressed 与下拉项
    $('#sbPresets').querySelectorAll('[data-sbp]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.sbp === sb.presetKey));
    });
    $('#sbAlgoDfs').setAttribute('aria-pressed', String(isDFS));
    $('#sbAlgoBfs').setAttribute('aria-pressed', String(!isDFS));
    const dirBtn = $('#sbToggleDir');
    dirBtn.setAttribute('aria-pressed', String(sb.graph.directed));
    dirBtn.textContent = sb.graph.directed ? '有向图' : '无向图';
    const autoBtn = $('#sbAuto');
    autoBtn.setAttribute('aria-pressed', String(!!activeTimer));
    autoBtn.textContent = activeTimer ? '暂停' : '自动播放';
    const stepBtn = $('#sbStep');
    stepBtn.textContent = `单步 (${sb.step}/${sb.runData.frames.length - 1})`;
    stepBtn.disabled = sb.step >= sb.runData.frames.length - 1;

    const startSel = $('#sbStartSel');
    startSel.innerHTML = ids.map(id => `<option value="${esc(id)}" ${id === sb.startId ? 'selected' : ''}>${esc(id)}</option>`).join('');
    $('#sbOrderSel').value = sb.order;
    $('#sbMeta').innerHTML = `n = <b>${sb.graph.nodes.length}</b> · |E| = <b>${sb.graph.edges.length}</b>`;
    const legEl = $('#sbLegendRow');
    if (legEl) {
      legEl.innerHTML = isDFS
        ? `<span class="lgChip"><i class="lgDot"></i>white</span><span class="lgChip"><i class="lgDot isGray"></i>gray</span><span class="lgChip"><i class="lgDot isBlack"></i>black</span><span class="lgChip"><i class="lgLine"></i>T.E</span><span class="lgChip"><i class="lgLine isBack"></i>B.E</span><span class="lgChip"><i class="lgLine isFwd"></i>D.E</span><span class="lgChip"><i class="lgLine isCross"></i>C.E</span>`
        : `<span class="lgChip"><i class="lgDot"></i>white 未发现</span><span class="lgChip"><i class="lgDot isGray"></i>gray 在队列</span><span class="lgChip"><i class="lgDot isBlack"></i>black 已处理</span><span class="lgChip"><i class="lgLine"></i>BFS 树边</span><span class="lgChip"><i class="lgLine isCross"></i>非树边</span>`;
    }

    const msgEl = $('#sbMsg');
    msgEl.innerHTML = sb.editSource
      ? `<b style="color:var(--copper)">已选源点 ${esc(sb.editSource)}：请点击另一顶点增/删边（再点 ${esc(sb.editSource)} 取消）</b>`
      : esc(sb.feedback);

    $('#sbFrameNote').innerHTML = esc(frame.note);

    const hiSubtree = new Set();
    if (isDFS && sb.selectedIvNode && fullDfs.d[sb.selectedIvNode] != null) {
      const dv = fullDfs.d[sb.selectedIvNode];
      const fv = fullDfs.f[sb.selectedIvNode];
      for (const id of ids) {
        if (fullDfs.d[id] >= dv && fullDfs.f[id] <= fv) hiSubtree.add(id);
      }
    }

    const inspectEl = $('#sbInspectNote');
    if (sb.selectedEdge) {
      const [eu, ev] = sb.selectedEdge;
      const pInfo = analyzePairInterval(fullDfs, eu, ev);
      const ek = edgeKey(eu, ev, sb.graph.directed);
      const et = fullDfs.edgeClass[ek];
      inspectEl.hidden = false;
      inspectEl.innerHTML = `边 (${esc(eu)}${sb.graph.directed ? '→' : '—'}${esc(ev)}) [<b>${esc(et || '—')}</b>]：${esc(pInfo.text)}`;
    } else if (sb.selectedIvNode) {
      const wp = computeWhitePathInfo(sb.graph, fullDfs, sb.selectedIvNode);
      inspectEl.hidden = false;
      inspectEl.innerHTML = `顶点 <b>${esc(sb.selectedIvNode)}</b> [${wp.discoverTime}, ${wp.finishTime}]：DFS 后代集 = 白路径可达集 = {${esc(wp.descendants.join(', '))}}`;
    } else {
      inspectEl.hidden = true;
    }

    const auxList = isDFS ? frame.stack : frame.queue;
    $('#sbStructStrip').innerHTML =
      `<span><b>${isDFS ? '递归栈' : '队列 pending'}</b>：</span>` +
      (auxList.length
        ? auxList.map((id, i) => `<span class="structItem ${(isDFS ? i === auxList.length - 1 : i === 0) ? 'isFocus' : ''}">${esc(id)}</span>`).join('')
        : '<span>空</span>');

    const expectedChecks = sb.graph.directed ? sb.graph.edges.length : 2 * sb.graph.edges.length;
    $('#sbStats').innerHTML =
      `<span>${isDFS ? `时钟 <b>${frame.time}/${2 * sb.graph.nodes.length}</b>` : `已处理 <b>${frame.processedOrder.length}/${sb.graph.nodes.length}</b>`}</span>` +
      `<span>表项扫描 <b>${frame.edgeChecks}/${expectedChecks}</b></span>` +
      `<span>DFS 森林 <b>${fullDfs.treeRoots.length} 棵</b></span>`;

    const adj = buildAdj(sb.graph, sb.order);
    $('#sbAdjCap').textContent = `当前邻接表（${sb.order === 'asc' ? '升序' : '降序'}）`;
    $('#sbAdjPreview').innerHTML = ids.map(u =>
      `<div class="adjRow ${u === sb.editSource || u === frame.activeNode ? 'isHot' : ''}">` +
      `<span class="adjHead">${esc(u)}</span>` +
      `<span class="adjNodes">→ ${adj[u].length ? adj[u].map(w => `<span class="adjCell">${esc(w)}</span>`).join('') : 'nil'}</span>` +
      `</div>`
    ).join('');

    const stamps = {};
    const metas = {};
    if (isDFS) {
      for (const id of ids) {
        if (frame.d[id] !== null) stamps[id] = `${frame.d[id]}/${frame.f[id] !== null ? frame.f[id] : '…'}`;
      }
    } else {
      for (const id of ids) {
        if (Number.isFinite(frame.dist[id])) metas[id] = `d=${frame.dist[id]}`;
      }
    }
    const hotNodes = [];
    if (frame.activeNode) hotNodes.push(frame.activeNode);
    if (sb.editSource) hotNodes.push(sb.editSource);
    for (const id of hiSubtree) hotNodes.push(id);
    const hotEdges = new Set();
    if (frame.activeEdge) hotEdges.add(edgeKey(frame.activeEdge[0], frame.activeEdge[1], sb.graph.directed));
    if (sb.selectedEdge) hotEdges.add(edgeKey(sb.selectedEdge[0], sb.selectedEdge[1], sb.graph.directed));

    renderGraphSvg($('#sbSvg'), sb.graph, {
      color: frame.color,
      edgeClass: frame.edgeClass,
      hotNodes,
      selectedNodes: sb.editSource ? [sb.editSource] : [],
      hotEdges,
      stamps: isDFS ? stamps : null,
      metas: !isDFS ? metas : null,
      showEdgeLabels: isDFS,
      onNodeClick: id => {
        stopTimer();
        if (!sb.editSource) {
          sb.editSource = id;
          sb.selectedIvNode = null;
          renderSandbox();
        } else if (sb.editSource === id) {
          sb.editSource = null;
          sb.feedback = '已取消选点。';
          renderSandbox();
        } else {
          toggleSandboxEdge(sb.editSource, id);
        }
      },
      onEdgeClick: (eu, ev) => {
        sb.selectedEdge = [eu, ev];
        sb.selectedIvNode = null;
        renderSandbox();
      }
    });

    $('#sbAxisCap').textContent = isDFS
      ? '实时活动区间括号时间轴（点击任意区间高亮 DFS 子树与白路径集合）'
      : '同图 DFS 活动区间对照（切回 DFS Trace 可同步步进）';
    const axisState = isDFS
      ? { graph: sb.graph, d: frame.d, f: frame.f, color: frame.color, depth: fullDfs.depth }
      : fullDfs;
    const axisHi = [];
    if (sb.selectedEdge) axisHi.push(sb.selectedEdge[0], sb.selectedEdge[1]);
    else if (sb.selectedIvNode) axisHi.push(...hiSubtree);
    else if (isDFS && frame.activeNode) axisHi.push(frame.activeNode);

    renderIntervalAxisSvg($('#sbAxis'), axisState, {
      curTime: isDFS ? frame.time : fullDfs.time,
      showCurTime: isDFS,
      rowH: 23,
      highlightNodes: axisHi,
      primaryNode: sb.selectedEdge ? sb.selectedEdge[0] : sb.selectedIvNode,
      secondaryNode: sb.selectedEdge ? sb.selectedEdge[1] : null,
      onBarClick: id => {
        sb.selectedEdge = null;
        sb.selectedIvNode = sb.selectedIvNode === id ? null : id;
        renderSandbox();
      }
    });

    if (window.InkKit && window.InkKit.renderAudit) {
      window.InkKit.renderAudit($('#auditBook'), sb.audit.checks);
    }
  }

  /* ========================================================================
     六、章节调度与全状态复位
     ======================================================================== */
  const RENDERERS = [
    renderS1, renderS2, renderS3, renderS4,
    renderS5, renderS6, renderS7, renderS8, renderS9,
    renderS10, renderS11, renderS12, renderS13
  ];

  let shellCtrl = null;

  function renderStory() {
    if (curScreen !== 11) activeChart = null;
    updateFootNav();
    RENDERERS[curScreen]();
    if (shellCtrl) shellCtrl.updateProgress(appMode, curScreen);
  }

  function goScreen(idx) {
    stopTimer();
    curScreen = Math.max(0, Math.min(SCREENS.length - 1, idx));
    mount().innerHTML = '';
    activeChart = null;
    if (appMode !== 'story') {
      setMode('story');
      return;
    }
    renderStory();
  }

  function setMode(mode) {
    stopTimer();
    appMode = mode === 'sandbox' ? 'sandbox' : 'story';
    $('#storySection').hidden = appMode !== 'story';
    $('#sandboxSection').hidden = appMode !== 'sandbox';
    if (shellCtrl) shellCtrl.updateProgress(appMode, curScreen);
    if (appMode === 'story') {
      mount().innerHTML = '';
      activeChart = null;
      renderStory();
    } else {
      renderSandbox();
    }
  }

  function fullRestart() {
    stopTimer();
    if (activeChart && typeof activeChart.rafId === 'number') {
      cancelAnimationFrame(activeChart.rafId);
    }
    activeChart = null;
    state = makeInitialState();
    sb.presetKey = 'slide7';
    sb.graph = cloneGraph(PRESETS.slide7);
    sb.algo = 'dfs';
    sb.order = 'asc';
    sb.startId = 'A';
    sb.editSource = null;
    sb.selectedEdge = null;
    sb.selectedIvNode = null;
    sb.feedback = '提示：点击图中两个顶点即可自动添加或删除它们之间的边；点击边可查看区间判据。';
    recomputeSandbox(true);
    goScreen(0);
  }

  function init() {
    initSandboxControls();
    $('#btnPrev').onclick = () => { if (curScreen > 0) goScreen(curScreen - 1); };
    $('#btnNext').onclick = () => {
      if (curScreen < SCREENS.length - 1) goScreen(curScreen + 1);
      else setMode('sandbox');
    };

    shellCtrl = global.SiteShell.mountChapter({
      id: '11',
      shortTitle: '图与图遍历',
      screens: SCREENS,
      onModeChange: setMode,
      onGoto: goScreen,
      onRestart: fullRestart,
      onStepDelta: delta => {
        if (appMode !== 'story') return;
        const nxt = curScreen + delta;
        if (nxt >= 0 && nxt < SCREENS.length) goScreen(nxt);
      }
    });

    recomputeSandbox(true);
    setMode('story');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
