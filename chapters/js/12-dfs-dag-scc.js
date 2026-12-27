/* ==========================================================================
   第 12 讲：DFS 的应用：DAG、关键路径与强连通分量 SCC（14 屏标杆精讲 + 三模式自由沙盒）
   阶段一（屏 1–4）：三个直白问题 → DAG 回边判环 → DFS 后序逆拓扑 → Kahn 入度队列
   阶段二（屏 5–7）：est/eft 正向递推(16.0) → lst/lft 与 slack 窗口 → 原地滑块压测关键路径转移
   阶段三（屏 8–14）：SCC 与缩点 G↓ → Kosaraju① → Kosaraju②(Gᵀ) → 视觉证明①
                      → Tarjan 单遍 DFS → 视觉证明② → O(V+E) 实测与全章收口
   保留完整纯函数内核与 module.exports，兼供浏览器渲染与 Node 自动化对拍测试。
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     一、课件原例数据与纯算法内核（Node.js 可直接 require 测试）
     ======================================================================== */

  /** 课件 p2–p4 / p16–p28 经典 9 点早晨准备 DAG */
  const MORNING_TASKS = [
    { id: 1, name: 'choose', zh: '选衣服', duration: 3, x: 105, y: 185 },
    { id: 2, name: 'dress', zh: '穿衣服', duration: 6.5, x: 175, y: 106 },
    { id: 3, name: 'eat', zh: '吃早饭', duration: 6, x: 315, y: 62 },
    { id: 4, name: 'leave', zh: '出门', duration: 1, x: 472, y: 98 },
    { id: 5, name: 'coffee', zh: '煮咖啡', duration: 4.5, x: 540, y: 185 },
    { id: 6, name: 'toast', zh: '烤吐司', duration: 2, x: 105, y: 282 },
    { id: 7, name: 'juice', zh: '倒果汁', duration: 0.5, x: 245, y: 318 },
    { id: 8, name: 'shower', zh: '洗澡', duration: 8.5, x: 392, y: 318 },
    { id: 9, name: 'wake', zh: '起床', duration: 0, x: 540, y: 274 }
  ];

  // 正向先后边 u → v（u 先于 v 完成）
  const DAG_EXEC_EDGES = [
    [9, 1], [9, 5], [9, 6], [9, 7], [9, 8],
    [1, 2], [8, 2],
    [5, 3], [6, 3], [7, 3],
    [2, 4], [3, 4]
  ];

  // 课件 p16–p26 依赖边 v → w（任务 v 依赖任务 w）
  const DAG_DEP_EDGES = [
    [1, 9],
    [2, 1], [2, 8],
    [3, 5], [3, 6], [3, 7],
    [4, 2], [4, 3],
    [5, 9],
    [6, 9],
    [7, 9],
    [8, 9]
  ];

  // 关键路径交错分层坐标（中间并行任务左右两列交错排布，同列竖距 ≥ 144px，彻底杜绝上下文字叠压）
  const CRIT_LAYOUT = {
    9: [62, 190],
    1: [182, 48],
    8: [254, 120],
    5: [182, 192],
    6: [254, 264],
    7: [182, 336],
    2: [394, 108],
    3: [394, 272],
    4: [518, 190]
  };

  // 课件 p29–p33 / p47–p48 经典 7 点 13 边有向图 G（3 个 SCC：{A,B,D,F}、{C}、{E,G}）
  const SCC_NODES = [
    { id: 'A', x: 112, y: 78 },
    { id: 'B', x: 270, y: 156 },
    { id: 'C', x: 270, y: 288 },
    { id: 'D', x: 432, y: 78 },
    { id: 'E', x: 432, y: 288 },
    { id: 'F', x: 112, y: 288 },
    { id: 'G', x: 526, y: 184 }
  ];

  // 原图 G 的 13 条有向边
  const SCC_EDGES_G = [
    ['A', 'B'], ['A', 'C'], ['A', 'F'],
    ['B', 'C'], ['B', 'D'],
    ['D', 'A'], ['D', 'C'],
    ['F', 'A'], ['F', 'C'],
    ['G', 'D'], ['G', 'E'],
    ['E', 'G'], ['E', 'C']
  ];

  // 课件 p47 Tarjan 图（Gᵀ 方向，先根序 ADBGEF, C）
  const SCC_EDGES_TARJAN_SLIDE = [
    ['A', 'D'], ['A', 'F'],
    ['D', 'B'], ['D', 'G'],
    ['B', 'A'],
    ['F', 'A'],
    ['G', 'E'],
    ['E', 'G'],
    ['C', 'A'], ['C', 'B'], ['C', 'D'], ['C', 'E'], ['C', 'F']
  ];

  const SCC_PALETTE = [
    { fill: '#D97757', stroke: '#B85D3E', text: '#8c3f26' },
    { fill: '#3d7a4f', stroke: '#2d6a43', text: '#205232' },
    { fill: '#3b6d9c', stroke: '#28527a', text: '#1d3f5e' },
    { fill: '#8a6d3b', stroke: '#6c5228', text: '#56401e' },
    { fill: '#7c4d7a', stroke: '#5d345b', text: '#4a2648' },
    { fill: '#5d6d7e', stroke: '#3f4f5f', text: '#2e3a46' }
  ];

  function buildAdj(nodeIds, edges) {
    const adj = new Map();
    for (const id of nodeIds) adj.set(id, []);
    for (const [u, v] of edges) {
      if (adj.has(u) && adj.has(v)) adj.get(u).push(v);
    }
    return adj;
  }

  function transposeEdges(edges) {
    return edges.map(([u, v]) => [v, u]);
  }

  function fmtNum(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return Number.isInteger(n) ? `${n}` : String(Number(n.toFixed(2)));
  }

  function fmtOneDec(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    return n.toFixed(1);
  }

  /** 严格有限实数校验（拒绝空串、非数字字符、NaN、Infinity、负值与超界值） */
  function parseStrictNumber(rawStr, min = 0, max = 20) {
    const s = String(rawStr ?? '').trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) {
      return { ok: false, err: '请输入标准数字（不支持字母、空值、NaN、Infinity 或科学计数法）。' };
    }
    const n = Number(s);
    if (!Number.isFinite(n) || n < min || n > max) {
      return { ok: false, err: `请输入 ${min} 到 ${max} 之间的合法数值。` };
    }
    return { ok: true, val: Number(n.toFixed(2)) };
  }

  /** 严格有向边校验 */
  function validateEdge(u, v, validIds, existingEdges) {
    const idSet = new Set(validIds.map(String));
    if (!idSet.has(String(u)) || !idSet.has(String(v))) {
      return { ok: false, err: `非法顶点编号：只允许 ${validIds.join(', ')}。` };
    }
    if (String(u) === String(v)) {
      return { ok: false, err: `不允许添加自环 ${u} → ${v}。` };
    }
    if (existingEdges.some(([a, b]) => String(a) === String(u) && String(b) === String(v))) {
      return { ok: false, err: `有向边 ${u} → ${v} 已存在。` };
    }
    return { ok: true };
  }

  /** 1. 基于 DFS Postorder 的逆拓扑排序与回边判环 */
  function runDfsTopoTrace(nodeIds, edges, startOrder) {
    const order = startOrder && startOrder.length ? startOrder : [...nodeIds];
    const adj = buildAdj(nodeIds, edges);
    const color = new Map(nodeIds.map(id => [id, 'white']));
    const topo = new Map();
    const discover = new Map();
    const finish = new Map();
    const edgeKinds = new Map();
    let time = 0;
    let topoNum = 0;
    const callStack = [];
    const finishOrder = [];
    const steps = [];
    let cycleEdge = null;
    let cycleNodes = [];

    function snap(msg, extra = {}) {
      steps.push({
        msg,
        color: new Map(color),
        topo: new Map(topo),
        discover: new Map(discover),
        finish: new Map(finish),
        edgeKinds: new Map(edgeKinds),
        callStack: [...callStack],
        finishOrder: [...finishOrder],
        topoNum,
        activeNode: extra.activeNode ?? null,
        activeEdge: extra.activeEdge ?? null,
        traceLine: extra.traceLine ?? 0,
        hasCycle: !!cycleEdge,
        cycleEdge,
        cycleNodes: [...cycleNodes]
      });
    }

    snap('初始化：所有顶点置为白（未访问），topoNum = 0。', { traceLine: 1 });

    function dfs(v) {
      color.set(v, 'gray');
      discover.set(v, ++time);
      callStack.push(v);
      snap(`发现 ${v}：染灰（d=${time}），压入递归栈。`, { activeNode: v, traceLine: 2 });

      for (const w of adj.get(v)) {
        const key = `${v}->${w}`;
        const cw = color.get(w);
        if (cw === 'white') {
          edgeKinds.set(key, 'tree');
          snap(`树边 ${v} → ${w}：${w} 未访问，递归进入。`, { activeNode: v, activeEdge: key, traceLine: 4 });
          dfs(w);
          if (cycleEdge) return;
        } else if (cw === 'gray') {
          edgeKinds.set(key, 'back');
          cycleEdge = [v, w];
          const idx = callStack.indexOf(w);
          cycleNodes = idx >= 0 ? [...callStack.slice(idx), w] : [v, w];
          snap(`撞上回边 ${v} → ${w}！${w} 仍在递归栈（灰），成环：${cycleNodes.join(' → ')}，无拓扑序！`, {
            activeNode: v, activeEdge: key, traceLine: 5
          });
          return;
        } else {
          const kind = discover.get(v) < discover.get(w) ? 'forward' : 'cross';
          edgeKinds.set(key, kind);
          snap(`${v} → ${w}：${w} 已变黑（${kind === 'forward' ? '前向边' : '横叉边'}），topo[${w}]=${topo.get(w)} 已定，跳过。`, {
            activeNode: v, activeEdge: key, traceLine: 3
          });
        }
      }

      topoNum++;
      topo.set(v, topoNum);
      finish.set(v, ++time);
      color.set(v, 'black');
      finishOrder.push(v);
      callStack.pop();
      snap(`完成 ${v}：后继全变黑！赋逆拓扑号 topo[${v}]=${topoNum}（f=${time}），染黑回溯。`, {
        activeNode: v, traceLine: 6
      });
    }

    for (const v of order) {
      if (cycleEdge) break;
      if (color.get(v) === 'white') dfs(v);
    }

    const reverseTopo = [...finishOrder];
    const topoOrder = cycleEdge ? [] : [...finishOrder].reverse();
    if (!cycleEdge) {
      snap(`完成！逆拓扑序 [${reverseTopo.join(', ')}] 倒过来即合法拓扑序 [${topoOrder.join(', ')}]。`, { traceLine: 7 });
    }

    return {
      hasCycle: !!cycleEdge,
      cycleEdge,
      cycleNodes,
      topo,
      reverseTopo,
      topoOrder,
      discover,
      finish,
      steps
    };
  }

  /** 2. 基于入度队列的拓扑排序（Kahn 算法） */
  function runKahnTopoTrace(nodeIds, edges) {
    const adj = buildAdj(nodeIds, edges);
    const inDeg = new Map(nodeIds.map(id => [id, 0]));
    for (const [u, v] of edges) {
      if (inDeg.has(u) && inDeg.has(v)) inDeg.set(v, inDeg.get(v) + 1);
    }

    const queue = [];
    for (const id of nodeIds) {
      if (inDeg.get(id) === 0) queue.push(id);
    }
    const topoList = [];
    const removedNodes = new Set();
    const removedEdges = new Set();
    const steps = [];

    function snap(msg, extra = {}) {
      steps.push({
        msg,
        inDeg: new Map(inDeg),
        queue: [...queue],
        topoList: [...topoList],
        removedNodes: new Set(removedNodes),
        removedEdges: new Set(removedEdges),
        activeNode: extra.activeNode ?? null,
        activeEdge: extra.activeEdge ?? null,
        traceLine: extra.traceLine ?? 0,
        done: !!extra.done,
        hasCycle: !!extra.hasCycle
      });
    }

    snap(`初始化入度：把所有入度为 0 的点 [${queue.join(', ') || '空'}] 入队。`, { traceLine: 1 });

    while (queue.length > 0) {
      const v = queue.shift();
      topoList.push(v);
      removedNodes.add(v);
      snap(`出队 ${v}，追加进 topoList（${topoList.length}/${nodeIds.length}），剥离其出边。`, {
        activeNode: v, traceLine: 2
      });

      for (const w of adj.get(v)) {
        const key = `${v}->${w}`;
        removedEdges.add(key);
        const nextDeg = inDeg.get(w) - 1;
        inDeg.set(w, nextDeg);
        if (nextDeg === 0) {
          queue.push(w);
          snap(`剥离 ${v} → ${w}：inDeg[${w}] 降为 0，立刻入队！`, {
            activeNode: w, activeEdge: key, traceLine: 4
          });
        } else {
          snap(`剥离 ${v} → ${w}：inDeg[${w}] 降为 ${nextDeg}，等待其他前驱完成。`, {
            activeNode: w, activeEdge: key, traceLine: 3
          });
        }
      }
    }

    const hasCycle = topoList.length < nodeIds.length;
    const stuckNodes = nodeIds.filter(id => !removedNodes.has(id));
    snap(
      hasCycle
        ? `队列提前空！仅输出 ${topoList.length}/${nodeIds.length} 点，剩余 [${stuckNodes.join(', ')}] 入度全 ≥ 1，必有有向环！`
        : `队列为空，全部 ${nodeIds.length} 点已输出：拓扑序 [${topoList.join(', ')}]。`,
      { traceLine: 5, done: true, hasCycle }
    );

    return {
      hasCycle,
      stuckNodes,
      topoOrder: hasCycle ? [] : topoList,
      partialOrder: topoList,
      steps
    };
  }

  /** 3. DAG 关键路径（est / eft 正向递推 + lst / lft / slack 反向递推） */
  function runCriticalPath(tasks, depEdges, startOrder) {
    const taskMap = new Map(tasks.map(t => [t.id, t]));
    const ids = tasks.map(t => t.id);
    const order = startOrder && startOrder.length ? startOrder : [...ids];
    const depAdj = buildAdj(ids, depEdges);
    const succAdj = buildAdj(ids, depEdges.map(([v, w]) => [w, v]));

    const color = new Map(ids.map(id => [id, 'white']));
    const est = new Map(ids.map(id => [id, 0]));
    const eft = new Map(ids.map(id => [id, null]));
    const critDep = new Map(ids.map(id => [id, -1]));
    const steps = [];

    function snap(msg, extra = {}) {
      steps.push({
        msg,
        color: new Map(color),
        est: new Map(est),
        eft: new Map(eft),
        critDep: new Map(critDep),
        activeNode: extra.activeNode ?? null,
        activeEdge: extra.activeEdge ?? null,
        caseTag: extra.caseTag || '',
        traceLine: extra.traceLine ?? 0
      });
    }

    snap('初始化：所有任务置白，边 v → w 表示“v 依赖 w”，从外层顺序扫描。', { traceLine: 1 });

    function dfsCrit(v) {
      color.set(v, 'gray');
      let curEst = 0;
      critDep.set(v, -1);
      est.set(v, 0);
      snap(`进入 ${v}(${taskMap.get(v).name}, 耗时 ${fmtNum(taskMap.get(v).duration)})，初值 est=0。`, {
        activeNode: v, traceLine: 2
      });

      for (const w of depAdj.get(v)) {
        const key = `${v}->${w}`;
        if (color.get(w) === 'white') {
          snap(`依赖边 ${v} → ${w}：${w} 未算，递归先求 eft[${w}]。`, {
            activeNode: v, activeEdge: key, traceLine: 3
          });
          dfsCrit(w);
          const ew = eft.get(w);
          if (ew >= curEst) {
            curEst = ew;
            est.set(v, curEst);
            critDep.set(v, w);
            snap(`Case 1 树边回溯：eft[${w}]=${fmtNum(ew)} ≥ 原 est，更新 est[${v}]=${fmtNum(ew)}，critDep[${v}]=${w}。`, {
              activeNode: v, activeEdge: key, caseTag: 'Case 1 · 树边回溯', traceLine: 4
            });
          } else {
            snap(`Case 1 树边回溯：eft[${w}]=${fmtNum(ew)} < est(${fmtNum(curEst)})，不更新。`, {
              activeNode: v, activeEdge: key, caseTag: 'Case 1 · 树边回溯', traceLine: 4
            });
          }
        } else {
          const ew = eft.get(w);
          if (ew >= curEst) {
            curEst = ew;
            est.set(v, curEst);
            critDep.set(v, w);
            snap(`Case 2 复用黑点：${w} 已完成，直接取 eft[${w}]=${fmtNum(ew)}，更新 est[${v}]=${fmtNum(ew)}，critDep[${v}]=${w}。`, {
              activeNode: v, activeEdge: key, caseTag: 'Case 2 · 已完成黑点', traceLine: 5
            });
          } else {
            snap(`Case 2 复用黑点：eft[${w}]=${fmtNum(ew)} < est(${fmtNum(curEst)})，无需更新。`, {
              activeNode: v, activeEdge: key, caseTag: 'Case 2 · 已完成黑点', traceLine: 5
            });
          }
        }
      }

      const fin = Number((curEst + taskMap.get(v).duration).toFixed(4));
      eft.set(v, fin);
      color.set(v, 'black');
      snap(`完成 ${v}：eft[${v}] = ${fmtNum(curEst)} + ${fmtNum(taskMap.get(v).duration)} = ${fmtNum(fin)}，染黑。`, {
        activeNode: v, traceLine: 6
      });
    }

    for (const v of order) {
      if (color.get(v) === 'white') dfsCrit(v);
    }

    let projectDuration = 0;
    let endTask = ids[0];
    for (const id of ids) {
      if (eft.get(id) > projectDuration) {
        projectDuration = eft.get(id);
        endTask = id;
      }
    }
    projectDuration = Number(projectDuration.toFixed(4));

    const topoExec = runKahnTopoTrace(ids, depEdges.map(([v, w]) => [w, v])).topoOrder;
    const lst = new Map();
    const lft = new Map();
    const slack = new Map();
    for (let i = topoExec.length - 1; i >= 0; i--) {
      const w = topoExec[i];
      const succs = succAdj.get(w);
      let latestFinish = projectDuration;
      if (succs.length > 0) {
        latestFinish = Math.min(...succs.map(v => lst.get(v)));
      }
      latestFinish = Number(latestFinish.toFixed(4));
      const latestStart = Number((latestFinish - taskMap.get(w).duration).toFixed(4));
      lft.set(w, latestFinish);
      lst.set(w, latestStart);
      slack.set(w, Number((latestStart - est.get(w)).toFixed(4)));
    }

    const primaryPath = [];
    let cur = endTask;
    const guard = new Set();
    while (cur !== -1 && cur !== undefined && !guard.has(cur)) {
      guard.add(cur);
      primaryPath.push(cur);
      cur = critDep.get(cur);
    }
    primaryPath.reverse();

    const criticalNodes = new Set(ids.filter(id => Math.abs(slack.get(id)) < 1e-6));
    const criticalEdges = new Set();
    for (const [v, w] of depEdges) {
      if (criticalNodes.has(v) && criticalNodes.has(w) && Math.abs(est.get(v) - eft.get(w)) < 1e-6) {
        criticalEdges.add(`${v}->${w}`);
      }
    }
    const subCriticalEdges = new Set();
    for (const id of ids) {
      const cd = critDep.get(id);
      if (cd !== -1 && !criticalEdges.has(`${id}->${cd}`)) {
        subCriticalEdges.add(`${id}->${cd}`);
      }
    }

    snap(`全部完成！最短总工期 = ${fmtOneDec(projectDuration)}，主关键路径：${primaryPath.map(id => `${id}(${taskMap.get(id).name})`).join(' → ')}。`, {
      traceLine: 7
    });

    return {
      est,
      eft,
      lst,
      lft,
      slack,
      critDep,
      projectDuration,
      endTask,
      primaryPath,
      criticalNodes,
      criticalEdges,
      subCriticalEdges,
      steps
    };
  }

  /** 4. Kosaraju 两遍 DFS 求强连通分量 SCC */
  function runKosarajuTrace(nodeIds, edges, startOrder) {
    const order = startOrder && startOrder.length ? startOrder : [...nodeIds];
    const adjG = buildAdj(nodeIds, edges);
    const edgesT = transposeEdges(edges);
    const adjT = buildAdj(nodeIds, edgesT);

    const steps = [];
    const color1 = new Map(nodeIds.map(id => [id, 'white']));
    const disc1 = new Map();
    const fin1 = new Map();
    const finishStack = [];
    let t1 = 0;

    function snapPhase1(msg, extra = {}) {
      steps.push({
        phase: 1,
        graphMode: 'G',
        msg,
        color: new Map(color1),
        disc: new Map(disc1),
        fin: new Map(fin1),
        finishStack: [...finishStack],
        sccMap: new Map(),
        sccs: [],
        activeNode: extra.activeNode ?? null,
        activeEdge: extra.activeEdge ?? null,
        traceLine: extra.traceLine ?? 0
      });
    }

    snapPhase1('第一遍开始：在原图 G 上执行 DFS，完成一个点就压入 finishStack。', { traceLine: 1 });

    function dfs1(v) {
      color1.set(v, 'gray');
      disc1.set(v, ++t1);
      snapPhase1(`发现 ${v}（d=${t1}），沿原图 G 的出边继续搜索。`, { activeNode: v, traceLine: 2 });
      for (const w of adjG.get(v)) {
        if (color1.get(w) === 'white') {
          snapPhase1(`沿原图边 ${v} → ${w} 递归进入 ${w}。`, { activeNode: v, activeEdge: `${v}->${w}`, traceLine: 2 });
          dfs1(w);
        }
      }
      color1.set(v, 'black');
      fin1.set(v, ++t1);
      finishStack.push(v);
      snapPhase1(`完成 ${v}（f=${t1}），压入 finishStack：[${finishStack.join(', ')}]。`, {
        activeNode: v, traceLine: 3
      });
    }

    for (const v of order) {
      if (color1.get(v) === 'white') dfs1(v);
    }

    const phase1SnapshotStack = [...finishStack];
    snapPhase1(`第一遍结束！finishStack（底→顶）= [${finishStack.join(', ')}]。准备反转所有边得到转置图 Gᵀ。`, {
      traceLine: 4
    });

    const color2 = new Map(nodeIds.map(id => [id, 'white']));
    const sccMap = new Map();
    const sccs = [];
    const stackWork = [...finishStack];

    function snapPhase2(msg, extra = {}) {
      steps.push({
        phase: 2,
        graphMode: 'GT',
        msg,
        color: new Map(color2),
        disc: new Map(disc1),
        fin: new Map(fin1),
        finishStack: [...stackWork],
        sccMap: new Map(sccMap),
        sccs: sccs.map(c => [...c]),
        activeNode: extra.activeNode ?? null,
        activeEdge: extra.activeEdge ?? null,
        currentLeader: extra.currentLeader ?? null,
        traceLine: extra.traceLine ?? 5
      });
    }

    snapPhase2('第二遍开始：全部边已反转为转置图 Gᵀ，从 finishStack 栈顶逐个弹出提取 SCC。', { traceLine: 5 });

    function dfs2(v, compIdx, leader) {
      color2.set(v, 'gray');
      sccMap.set(v, compIdx);
      sccs[compIdx].push(v);
      snapPhase2(`Leader=${leader}：在 Gᵀ 中访问 ${v}，归入 SCC #${compIdx + 1} = {${sccs[compIdx].join(',')}}。`, {
        activeNode: v, currentLeader: leader, traceLine: 6
      });
      for (const w of adjT.get(v)) {
        if (color2.get(w) === 'white') {
          snapPhase2(`沿转置边 ${v} → ${w} 扩展同分量点 ${w}。`, {
            activeNode: v, activeEdge: `${v}->${w}`, currentLeader: leader, traceLine: 6
          });
          dfs2(w, compIdx, leader);
        }
      }
      color2.set(v, 'black');
    }

    while (stackWork.length > 0) {
      const v = stackWork.pop();
      if (color2.get(v) === 'white') {
        const compIdx = sccs.length;
        sccs.push([]);
        snapPhase2(`弹出栈顶 ${v}（未访问）：它是本 SCC 的 Leader！在 Gᵀ 中开启新 DFS 树。`, {
          activeNode: v, currentLeader: v, traceLine: 5
        });
        dfs2(v, compIdx, v);
        snapPhase2(`SCC #${compIdx + 1} = {${sccs[compIdx].join(', ')}} 提取完成，未跨出本分量！`, {
          activeNode: v, currentLeader: v, traceLine: 7
        });
      } else {
        snapPhase2(`弹出栈顶 ${v}：已归属 SCC #${sccMap.get(v) + 1}，跳过。`, {
          activeNode: v, traceLine: 5
        });
      }
    }

    snapPhase2(`Kosaraju 完成！共识别 ${sccs.length} 个 SCC：${sccs.map(c => `{${c.join(',')}}`).join('、')}。`, {
      traceLine: 7
    });

    return {
      sccs,
      sccMap,
      finishStack: phase1SnapshotStack,
      disc1,
      fin1,
      steps
    };
  }

  /** 5. Tarjan 单遍 DFS 求强连通分量 SCC */
  function runTarjanTrace(nodeIds, edges, startOrder) {
    const order = startOrder && startOrder.length ? startOrder : [...nodeIds];
    const adj = buildAdj(nodeIds, edges);
    let nextIdx = 1;
    const indexMap = new Map();
    const lowlinkMap = new Map();
    const onStack = new Set();
    const stack = [];
    const sccMap = new Map();
    const sccs = [];
    const edgeKinds = new Map();
    const steps = [];

    function snap(msg, extra = {}) {
      steps.push({
        msg,
        indexMap: new Map(indexMap),
        lowlinkMap: new Map(lowlinkMap),
        onStack: new Set(onStack),
        stack: [...stack],
        sccMap: new Map(sccMap),
        sccs: sccs.map(c => [...c]),
        edgeKinds: new Map(edgeKinds),
        activeNode: extra.activeNode ?? null,
        activeEdge: extra.activeEdge ?? null,
        poppedComp: extra.poppedComp ? [...extra.poppedComp] : null,
        ignoredCross: !!extra.ignoredCross,
        traceLine: extra.traceLine ?? 0
      });
    }

    snap('初始化 Tarjan：index = 1，栈 S 为空。', { traceLine: 1 });

    function strongconnect(v) {
      indexMap.set(v, nextIdx);
      lowlinkMap.set(v, nextIdx);
      nextIdx++;
      stack.push(v);
      onStack.add(v);
      snap(`发现 ${v}：index = lowlink = ${indexMap.get(v)}，压栈并标 onStack=true。`, {
        activeNode: v, traceLine: 2
      });

      for (const w of adj.get(v)) {
        const key = `${v}->${w}`;
        if (!indexMap.has(w)) {
          edgeKinds.set(key, 'tree');
          snap(`树边 ${v} → ${w}：递归 strongconnect(${w})。`, {
            activeNode: v, activeEdge: key, traceLine: 3
          });
          strongconnect(w);
          const before = lowlinkMap.get(v);
          const nextLow = Math.min(before, lowlinkMap.get(w));
          lowlinkMap.set(v, nextLow);
          snap(`回溯至 ${v}：lowlink[${v}] = min(${before}, lowlink[${w}]=${lowlinkMap.get(w)}) = ${nextLow}。`, {
            activeNode: v, activeEdge: key, traceLine: 4
          });
        } else if (onStack.has(w)) {
          edgeKinds.set(key, 'back');
          const before = lowlinkMap.get(v);
          const nextLow = Math.min(before, indexMap.get(w));
          lowlinkMap.set(v, nextLow);
          snap(`同分量边 ${v} → ${w}（onStack=true）：lowlink[${v}] = min(${before}, index[${w}]=${indexMap.get(w)}) = ${nextLow}！`, {
            activeNode: v, activeEdge: key, traceLine: 5
          });
        } else {
          edgeKinds.set(key, 'cross');
          snap(`忽略跨分量横叉边 ${v} → ${w}：${w} 已出栈（onStack=false，属 SCC #${sccMap.get(w) + 1}），绝不能更新 lowlink[${v}]！`, {
            activeNode: v, activeEdge: key, ignoredCross: true, traceLine: 6
          });
        }
      }

      if (lowlinkMap.get(v) === indexMap.get(v)) {
        const compIdx = sccs.length;
        const comp = [];
        while (true) {
          const w = stack.pop();
          onStack.delete(w);
          sccMap.set(w, compIdx);
          comp.push(w);
          if (w === v) break;
        }
        sccs.push(comp);
        snap(`发现 Leader ${v}：lowlink == index == ${indexMap.get(v)}！连续弹栈至 ${v}，成团 SCC #${compIdx + 1} = {${comp.join(', ')}}。`, {
          activeNode: v, poppedComp: comp, traceLine: 7
        });
      } else {
        snap(`检查 ${v}：lowlink(${lowlinkMap.get(v)}) < index(${indexMap.get(v)})，非 Leader，留在栈中等根点回溯弹栈。`, {
          activeNode: v, traceLine: 7
        });
      }
    }

    for (const v of order) {
      if (!indexMap.has(v)) strongconnect(v);
    }

    snap(`Tarjan 单遍完成！共识别 ${sccs.length} 个 SCC：${sccs.map(c => `{${c.join(',')}}`).join('、')}。`, {
      traceLine: 8
    });

    return {
      sccs,
      sccMap,
      indexMap,
      lowlinkMap,
      steps
    };
  }

  /** 6. 构造缩点 DAG G↓ */
  function buildCondensation(nodeIds, edges, sccs, sccMap) {
    const condNodes = sccs.map((comp, idx) => ({
      id: idx,
      label: [...comp].sort().join(''),
      members: [...comp].sort()
    }));
    const edgeSet = new Set();
    const condEdges = [];
    for (const [u, v] of edges) {
      const cu = sccMap.get(u);
      const cv = sccMap.get(v);
      if (cu !== undefined && cv !== undefined && cu !== cv) {
        const k = `${cu}->${cv}`;
        if (!edgeSet.has(k)) {
          edgeSet.add(k);
          condEdges.push([cu, cv]);
        }
      }
    }
    return { condNodes, condEdges };
  }

  /** 7. 规范化 SCC 划分 */
  function normalizePartition(sccs) {
    return sccs
      .map(c => [...c].map(String).sort())
      .sort((a, b) => a.join(',').localeCompare(b.join(',')));
  }

  /** 8. 用 BFS 严格验证 SCC 划分的数学完备性与缩点图无环性 */
  function verifySccPartition(nodeIds, edges, sccs) {
    const adj = buildAdj(nodeIds, edges);
    const reach = new Map();
    for (const s of nodeIds) {
      const vis = new Set([s]);
      const q = [s];
      while (q.length) {
        const u = q.shift();
        for (const w of adj.get(u)) {
          if (!vis.has(w)) {
            vis.add(w);
            q.push(w);
          }
        }
      }
      reach.set(s, vis);
    }

    const compOf = new Map();
    let totalCount = 0;
    for (let i = 0; i < sccs.length; i++) {
      for (const v of sccs[i]) {
        if (compOf.has(v)) return { ok: false, reason: `顶点 ${v} 重复出现在多个分量` };
        compOf.set(v, i);
        totalCount++;
      }
    }
    if (totalCount !== nodeIds.length) {
      return { ok: false, reason: `分划顶点数 ${totalCount} ≠ 图顶点数 ${nodeIds.length}` };
    }

    for (const u of nodeIds) {
      for (const v of nodeIds) {
        const mutual = reach.get(u).has(v) && reach.get(v).has(u);
        const same = compOf.get(u) === compOf.get(v);
        if (mutual !== same) {
          return { ok: false, reason: `顶点 (${u}, ${v}) 双向可达=${mutual}，但同分量=${same}` };
        }
      }
    }

    const cond = buildCondensation(nodeIds, edges, sccs, compOf);
    const kahnCond = runKahnTopoTrace(cond.condNodes.map(c => c.id), cond.condEdges);
    if (kahnCond.hasCycle) {
      return { ok: false, reason: '缩点图 G↓ 出现有向环，违反 SCC 极大性' };
    }
    return {
      ok: true,
      reason: `${sccs.length} 个分量满足双向可达充要条件，缩点图 G↓ 含 ${cond.condEdges.length} 条边且严格无环`
    };
  }

  /** BFS 查找单向最短路径（供屏 8 双向可达验证器） */
  function findShortestPath(nodeIds, edges, src, dst) {
    if (src === dst) return [src];
    const adj = buildAdj(nodeIds, edges);
    const prev = new Map([[src, null]]);
    const q = [src];
    while (q.length) {
      const u = q.shift();
      for (const w of adj.get(u)) {
        if (!prev.has(w)) {
          prev.set(w, u);
          if (w === dst) {
            const path = [dst];
            let cur = u;
            while (cur !== null) { path.push(cur); cur = prev.get(cur); }
            return path.reverse();
          }
          q.push(w);
        }
      }
    }
    return null;
  }

  // Node.js 导出接口（供无浏览器 CLI 自动测试）
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      MORNING_TASKS,
      DAG_EXEC_EDGES,
      DAG_DEP_EDGES,
      SCC_NODES,
      SCC_EDGES_G,
      SCC_EDGES_TARJAN_SLIDE,
      runDfsTopoTrace,
      runKahnTopoTrace,
      runCriticalPath,
      runKosarajuTrace,
      runTarjanTrace,
      buildCondensation,
      normalizePartition,
      verifySccPartition,
      transposeEdges
    };
    if (typeof window === 'undefined') return;
  }

  /* ========================================================================
     二、通用手绘风有向图 SVG 渲染器 & 工具函数
     ======================================================================== */
  const $ = sel => document.querySelector(sel);
  const esc = s => (global.InkKit && global.InkKit.escapeHtml)
    ? global.InkKit.escapeHtml(String(s ?? ''))
    : String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  let autoTimer = null;
  let activeChart = null;
  function stopAuto() {
    if (autoTimer !== null) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
  }
  function cancelChartRaf() {
    if (activeChart && activeChart.rafId) {
      cancelAnimationFrame(activeChart.rafId);
      activeChart.rafId = 0;
    }
    activeChart = null;
  }

  function microDotsHtml(cur, total) {
    let out = '<div class="microDots"><span>推演步骤</span>';
    for (let i = 0; i < total; i++) {
      out += `<i class="${i < cur ? 'done' : i === cur ? 'now' : ''}"></i>`;
    }
    return out + `<span>${cur + 1}/${total}</span></div>`;
  }

  function renderStripHtml(label, items, focusIdx = -1, emptyText = '空') {
    const body = items.length
      ? items.map((it, i) => `<span class="miniChip ${i === focusIdx ? 'isFocus' : ''}">${esc(it)}</span>`).join('')
      : `<span style="color:#9a9a95;">（${esc(emptyText)}）</span>`;
    return `<div class="miniStrip"><span class="msLbl">${esc(label)}</span>${body}</div>`;
  }

  function renderAlgoTrace(lines, activeLine) {
    return '<div class="algoTrace isLean">' + lines.map((txt, idx) =>
      `<div class="tLine ${idx + 1 === activeLine ? 'isNow' : ''}">${esc(txt)}</div>`
    ).join('') + '</div>';
  }

  function markerDefs(prefix) {
    const colors = [
      ['base', '#8e8e89'],
      ['tree', '#20201f'],
      ['hot', '#B85D3E'],
      ['active', '#D97757'],
      ['green', '#2d6a43'],
      ['cross', '#6f6f6a'],
      ['ghost', '#cfcfca']
    ];
    return '<defs>' + colors.map(([id, col]) =>
      `<marker id="${prefix}_arr_${id}" viewBox="0 0 10 10" refX="8.2" refY="5" markerWidth="6.2" markerHeight="6.2" orient="auto-start-reverse">` +
      `<path d="M1 1.6L8.8 5L1 8.4z" fill="${col}"/></marker>`
    ).join('') + '</defs>';
  }

  function calcEdgePath(a, b, r, curveOffset) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;

    if (Math.abs(curveOffset) < 0.5) {
      const x1 = a[0] + ux * (r + 1.5);
      const y1 = a[1] + uy * (r + 1.5);
      const x2 = b[0] - ux * (r + 5.2);
      const y2 = b[1] - uy * (r + 5.2);
      return {
        d: `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`,
        mx: (x1 + x2) / 2 + nx * 10,
        my: (y1 + y2) / 2 + ny * 10
      };
    }

    const cx = (a[0] + b[0]) / 2 + nx * curveOffset;
    const cy = (a[1] + b[1]) / 2 + ny * curveOffset;
    const d1x = cx - a[0], d1y = cy - a[1];
    const l1 = Math.hypot(d1x, d1y) || 1;
    const x1 = a[0] + (d1x / l1) * (r + 1.5);
    const y1 = a[1] + (d1y / l1) * (r + 1.5);

    const d2x = b[0] - cx, d2y = b[1] - cy;
    const l2 = Math.hypot(d2x, d2y) || 1;
    const x2 = b[0] - (d2x / l2) * (r + 5.2);
    const y2 = b[1] - (d2y / l2) * (r + 5.2);

    const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
    const my = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    return {
      d: `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      mx: mx + nx * 6,
      my: my + ny * 6
    };
  }

  function drawDirectedGraph(svgEl, nodes, edges, opts = {}) {
    if (!svgEl) return;
    const vb = (svgEl.getAttribute('viewBox') || '0 0 620 350').split(/\s+/).map(Number);
    const W = vb[2] || 620;
    const H = vb[3] || 350;
    const prefix = opts.markerPrefix || ('m_' + (svgEl.id || 'g'));
    const r = opts.nodeRadius || 21;
    const pos = new Map(nodes.map(n => [n.id, [n.x, n.y]]));
    const edgeSet = new Set(edges.map(([u, v]) => `${u}->${v}`));

    let html = markerDefs(prefix);

    if (opts.hulls && opts.hulls.length) {
      for (const h of opts.hulls) {
        html += `<path class="sccHull" d="${h.d}" fill="${h.fill}" stroke="${h.stroke}"/>`;
      }
    }

    if (opts.ghostEdges && opts.ghostEdges.length) {
      for (const [u, v] of opts.ghostEdges) {
        const a = pos.get(u), b = pos.get(v);
        if (!a || !b) continue;
        const hasBoth = opts.ghostEdges.some(([x, y]) => x === v && y === u);
        const pathInfo = calcEdgePath(a, b, r, hasBoth ? 24 : 12);
        html += `<path class="dirEdge isGhost" d="${pathInfo.d}" marker-end="url(#${prefix}_arr_ghost)"/>`;
      }
    }

    for (const [u, v] of edges) {
      const a = pos.get(u), b = pos.get(v);
      if (!a || !b) continue;
      const key = `${u}->${v}`;
      const hasRev = edgeSet.has(`${v}->${u}`);
      const customCurve = opts.edgeCurves && opts.edgeCurves[key];
      const curve = customCurve !== undefined ? customCurve : (hasRev ? 28 : 0);
      const pathInfo = calcEdgePath(a, b, r, curve);

      const style = (opts.edgeStyles && opts.edgeStyles[key]) || 'base';
      let cls = 'dirEdge';
      let arr = 'base';
      if (style === 'tree') { cls += ' isTree'; arr = 'tree'; }
      else if (style === 'back') { cls += ' isBack'; arr = 'hot'; }
      else if (style === 'forward') { cls += ' isForward'; arr = 'green'; }
      else if (style === 'cross') { cls += ' isCross'; arr = 'cross'; }
      else if (style === 'crit') { cls += ' isCrit'; arr = 'hot'; }
      else if (style === 'subcrit') { cls += ' isSubCrit'; arr = 'green'; }
      else if (style === 'active') { cls += ' isActive'; arr = 'active'; }
      else if (style === 'removed') { cls += ' isRemoved'; arr = 'ghost'; }

      html += `<path class="${cls}" data-ek="${esc(key)}" d="${pathInfo.d}" marker-end="url(#${prefix}_arr_${arr})"/>`;

      if (opts.edgeLabels && opts.edgeLabels[key] !== undefined) {
        const lblCls = style === 'crit' || style === 'back' || style === 'active'
          ? 'edgeLabel isHot'
          : style === 'subcrit' || style === 'forward'
            ? 'edgeLabel isGreen'
            : 'edgeLabel';
        html += `<text class="${lblCls}" data-elk="${esc(key)}" x="${pathInfo.mx.toFixed(1)}" y="${(pathInfo.my + 3).toFixed(1)}" text-anchor="middle">${esc(opts.edgeLabels[key])}</text>`;
      }
    }

    if (opts.extraSvg) html += opts.extraSvg;

    for (const n of nodes) {
      const st = (opts.nodeStates && opts.nodeStates[n.id]) || {};
      let cCls = 'dirNodeCircle';
      let lCls = 'dirNodeLabel';
      let inlineStyle = '';
      if (st.fillColor) {
        inlineStyle = `style="fill:${st.fillColor};stroke:${st.strokeColor || '#20201f'};stroke-width:${st.focus ? 4.6 : 3.2};"`;
        if (st.lightText) lCls += ' isLight';
      } else if (st.color === 'gray') {
        cCls += ' isGray';
      } else if (st.color === 'black') {
        cCls += ' isBlack';
        lCls += ' isLight';
      } else if (st.crit) {
        cCls += ' isCrit';
      }
      if (st.focus) cCls += ' isFocus';

      const haloRing = st.focus
        ? `<circle cx="0" cy="0" r="${r + 5.5}" fill="none" stroke="var(--orange)" stroke-width="2.4" stroke-dasharray="5 3"/>`
        : '';

      const topTag = st.topTag
        ? `<text class="nodeHaloText ${st.topHot ? 'isHot' : st.topBlue ? 'isBlue' : st.topGreen ? 'isGreen' : ''}" data-ntop="${esc(n.id)}" x="0" y="${-(r + 8)}" text-anchor="middle">${esc(st.topTag)}</text>`
        : '';
      const botTag = st.botTag
        ? `<text class="nodeHaloText ${st.botHot ? 'isHot' : st.botBlue ? 'isBlue' : st.botGreen ? 'isGreen' : ''}" data-nbot="${esc(n.id)}" x="0" y="${r + 14}" text-anchor="middle">${esc(st.botTag)}</text>`
        : '';

      html +=
        `<g class="dirNodeGroup" data-nid="${esc(n.id)}" transform="translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})">` +
        haloRing +
        `<circle class="${cCls}" r="${r}" ${inlineStyle}/>` +
        `<text class="${lCls}" x="0" y="0">${esc(n.label !== undefined ? n.label : n.id)}</text>` +
        topTag + botTag +
        `</g>`;
    }

    if (opts.caption) {
      html += `<text x="${W / 2}" y="${H - 7}" text-anchor="middle" font-size="12.2" fill="var(--sub)" stroke="var(--page)" stroke-width="4" paint-order="stroke">${esc(opts.caption)}</text>`;
    }

    svgEl.innerHTML = html;

    if (opts.onNodeClick) {
      svgEl.querySelectorAll('.dirNodeGroup').forEach(g => {
        g.addEventListener('click', () => {
          const raw = g.dataset.nid;
          const match = nodes.find(x => String(x.id) === raw);
          opts.onNodeClick(match ? match.id : raw, match);
        });
      });
    }
  }

  /** 绘制缩点 DAG G↓ */
  function drawCondensationSvg(svgEl, condNodes, condEdges, opts = {}) {
    if (!svgEl) return;
    const W = opts.width || 520;
    const H = opts.height || 140;
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const prefix = opts.markerPrefix || 'cond';
    if (!condNodes.length) {
      svgEl.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--sub)">无分量</text>`;
      return;
    }

    const ids = condNodes.map(c => c.id);
    const kahn = runKahnTopoTrace(ids, condEdges);
    const topo = kahn.topoOrder.length === ids.length ? kahn.topoOrder : ids;
    const depth = new Map(ids.map(id => [id, 0]));
    for (const u of topo) {
      for (const [a, b] of condEdges) {
        if (a === u) depth.set(b, Math.max(depth.get(b), depth.get(u) + 1));
      }
    }
    const maxLayer = Math.max(0, ...depth.values());
    const layers = Array.from({ length: maxLayer + 1 }, () => []);
    for (const id of topo) layers[depth.get(id)].push(id);

    const coords = new Map();
    const padX = 78;
    const stepX = maxLayer === 0 ? 0 : (W - padX * 2) / maxLayer;
    layers.forEach((arr, li) => {
      const x = maxLayer === 0 ? W / 2 : padX + li * stepX;
      const stepY = H / (arr.length + 1);
      arr.forEach((cid, idx) => coords.set(cid, [x, stepY * (idx + 1)]));
    });

    const maxMem = Math.max(1, ...condNodes.map(c => c.members.length));
    const boxW = Math.max(92, maxMem * 16 + 26);
    const boxH = 34;
    let html = markerDefs(prefix);

    for (const [u, v] of condEdges) {
      const a = coords.get(u), b = coords.get(v);
      if (!a || !b) continue;
      const du = depth.get(u) ?? 0, dv = depth.get(v) ?? 0;
      const sameRowSkip = Math.abs(dv - du) > 1 && Math.abs(a[1] - b[1]) < 24;
      const key = `${u}->${v}`;
      const isHot = opts.hotEdges && opts.hotEdges.has(key);
      const isWarn = opts.warnEdges && opts.warnEdges.has(key);
      const cls = isWarn ? 'isBack' : isHot ? 'isActive' : 'isTree';
      const arr = isWarn ? 'hot' : isHot ? 'active' : 'tree';

      if (sameRowSkip) {
        // 跨层直边改走上方大弧线完全绕开中间超点方框
        const dir = b[0] >= a[0] ? 1 : -1;
        const x1 = a[0] + dir * (boxW * 0.28);
        const y1 = a[1] - boxH / 2 - 2;
        const x2 = b[0] - dir * (boxW * 0.28);
        const y2 = b[1] - boxH / 2 - 5;
        const mx = (x1 + x2) / 2;
        const my = Math.max(12, Math.min(y1, y2) - Math.min(54, H * 0.38));
        html += `<path class="dirEdge ${cls}" d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" marker-end="url(#${prefix}_arr_${arr})"/>`;
        if (opts.edgeLabels && opts.edgeLabels[key]) {
          const ly = 0.25 * y1 + 0.5 * my + 0.25 * y2 - 5;
          html += `<text class="edgeLabel ${isHot || isWarn ? 'isHot' : ''}" x="${mx.toFixed(1)}" y="${Math.max(14, ly).toFixed(1)}" text-anchor="middle">${esc(opts.edgeLabels[key])}</text>`;
        }
      } else {
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist, uy = dy / dist;
        const x1 = a[0] + ux * (boxW / 2 + 2);
        const y1 = a[1] + uy * (boxH / 2 + 2);
        const x2 = b[0] - ux * (boxW / 2 + 6);
        const y2 = b[1] - uy * (boxH / 2 + 6);
        html += `<path class="dirEdge ${cls}" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" marker-end="url(#${prefix}_arr_${arr})"/>`;
        if (opts.edgeLabels && opts.edgeLabels[key]) {
          html += `<text class="edgeLabel ${isHot || isWarn ? 'isHot' : ''}" x="${((x1 + x2) / 2).toFixed(1)}" y="${((y1 + y2) / 2 - 6).toFixed(1)}" text-anchor="middle">${esc(opts.edgeLabels[key])}</text>`;
        }
      }
    }

    for (const cn of condNodes) {
      const pt = coords.get(cn.id);
      const pal = opts.paletteOf ? opts.paletteOf(cn) : SCC_PALETTE[cn.id % SCC_PALETTE.length];
      const isHot = opts.hotNodes && opts.hotNodes.has(cn.id);
      const sub = opts.nodeSubs && opts.nodeSubs[cn.id];
      html +=
        `<g transform="translate(${pt[0].toFixed(1)} ${pt[1].toFixed(1)})">` +
        `<rect class="condBox ${isHot ? 'isHot' : ''}" x="${-boxW / 2}" y="${-boxH / 2}" width="${boxW}" height="${boxH}" rx="5" style="stroke:${pal.stroke};fill:${pal.fill}24;"/>` +
        `<text x="0" y="5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="13.5" fill="${pal.text}">{${esc(cn.members.join(','))}}</text>` +
        (sub ? `<text class="nodeHaloText ${isHot ? 'isHot' : ''}" x="0" y="${-boxH / 2 - 6}" text-anchor="middle">${esc(sub)}</text>` : '') +
        `</g>`;
    }

    svgEl.innerHTML = html;
  }

  /* ========================================================================
     三、14 屏结构与交互状态
     ======================================================================== */
  const SCREENS = [
    { stage: '一 · DAG 判环与拓扑排序', title: '三个直白问题：排顺序、算工期、拆循环' },
    { stage: '一 · DAG 判环与拓扑排序', title: 'DAG 与回边判环（无回边 ⇔ DAG）' },
    { stage: '一 · DAG 判环与拓扑排序', title: '拓扑排序 ①：DFS 完成时间逆序' },
    { stage: '一 · DAG 判环与拓扑排序', title: '拓扑排序 ②：Kahn 入度队列法' },
    { stage: '二 · AOE 关键路径', title: '并行最短总工期：est 与 eft 递推' },
    { stage: '二 · AOE 关键路径', title: '可拖延窗口：lst、lft 与松弛量 slack' },
    { stage: '二 · AOE 关键路径', title: '交互压测：拖滑块看关键路径转移' },
    { stage: '三 · 强连通分量 SCC', title: '强连通分量与缩点 DAG G↓' },
    { stage: '三 · 强连通分量 SCC', title: 'Kosaraju ①：第一遍 DFS 与 finishStack' },
    { stage: '三 · 强连通分量 SCC', title: 'Kosaraju ②：转置图 Gᵀ 与按栈提取 SCC' },
    { stage: '三 · 强连通分量 SCC', title: '视觉证明 ①：为何绝不会跨出当前 SCC' },
    { stage: '三 · 强连通分量 SCC', title: 'Tarjan 慢动作：index、lowlink 与栈 S' },
    { stage: '三 · 强连通分量 SCC', title: '视觉证明 ②：为何 lowlink == index 是根' },
    { stage: '三 · 强连通分量 SCC', title: '全景收口与真实规模 O(V+E) 实测' }
  ];

  function makeInitialState() {
    return {
      mode: 'story',
      screen: 0,
      // 屏 1
      s1Tab: 'topo', // 'topo' | 'crit' | 'scc'
      // 屏 2
      s2Inject: 'none', // 'none' | '4->9' | '2->9'
      s2AltOrder: false,
      // 屏 3
      s3WithCycle: false,
      s3Step: 0,
      s3Trace: null,
      // 屏 4
      s4WithCycle: false,
      s4Step: 0,
      s4Trace: null,
      // 屏 5
      s5Step: -1, // -1 表示初始直达全解 16.0
      s5Trace: null,
      // 屏 6
      s6TaskId: 3, // 默认 eat(3) 看 slack=4.5
      // 屏 7（原地滑块）
      s7Durs: new Map(MORNING_TASKS.map(t => [t.id, t.duration])),
      // 屏 8
      s8View: 'G', // 'G' | 'cond'
      s8PickA: 'A',
      s8PickB: 'F',
      s8ClickPhase: 0,
      // 屏 9 & 10
      s9Start: 'A',
      s9Step: 0,
      s9Trace: null,
      s10Start: 'A',
      s10Step: 0,
      s10Trace: null,
      // 屏 11 视觉证明 ①
      s11Step: 0,
      // 屏 12 Tarjan
      s12Mode: 'slide48', // 'slide48' | 'slide47'
      s12Step: 0,
      s12Trace: null,
      // 屏 13 视觉证明 ②
      s13Step: 0,
      // 屏 14 实测
      s14Limit: 200
    };
  }

  let state = makeInitialState();

  function makeInitialSandbox() {
    return {
      tab: 'topo',
      topoPreset: 'morning', // 'morning' | 'small6'
      topoEdges: DAG_EXEC_EDGES.map(e => [...e]),
      topoNodes: MORNING_TASKS.map(t => ({ id: t.id, x: t.x, y: t.y, label: String(t.id) })),
      topoFrom: 4,
      topoTo: 9,
      topoMsg: '',
      topoErr: false,

      critDurs: new Map(MORNING_TASKS.map(t => [t.id, t.duration])),
      critMsg: '',
      critErr: false,

      sccEdges: SCC_EDGES_G.map(e => [...e]),
      sccFrom: 'C',
      sccTo: 'G',
      sccView: 'both', // 'both' | 'kosaraju' | 'tarjan'
      sccStep: 0,
      sccMsg: '',
      sccErr: false
    };
  }

  let sb = makeInitialSandbox();

  const mount = $('#storyMount');
  const SMALL6_NODES = [
    { id: 1, x: 96, y: 165, label: '1' },
    { id: 2, x: 220, y: 80, label: '2' },
    { id: 3, x: 220, y: 250, label: '3' },
    { id: 4, x: 375, y: 80, label: '4' },
    { id: 5, x: 375, y: 250, label: '5' },
    { id: 6, x: 515, y: 165, label: '6' }
  ];
  const SMALL6_EDGES = [[1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6], [5, 6]];

  /* ========================================================================
     四、14 屏渲染器
     ======================================================================== */

  // 屏 1：三个直白问题
  function renderS1() {
    $('#storyEyebrow').textContent = '阶段一 · 三个工程问题看似不同，底层都在 DFS 上改两行代码';
    const tab = state.s1Tab;
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap" id="s1Cap"></div>` +
      `<svg id="s1Svg" class="storyMainSvg" viewBox="0 0 600 315" role="img" aria-label="三个 DFS 应用迷你预览图"></svg>` +
      `<div class="legendRow" id="s1Legend"></div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">DFS 改两行代码，能解哪三个问题？</h2>` +
      `<p class="promptText">点击任意一个问题，在左侧迷你图上即时看结果：</p>` +
      `<div class="qList">` +
      `<button class="qBtn" data-s1="topo" aria-pressed="${tab === 'topo'}"><span class="qNum">①</span><span>事情有先后依赖，怎样排成不违背依赖的一条直线顺序？（<b>拓扑排序</b>）</span></button>` +
      `<button class="qBtn" data-s1="crit" aria-pressed="${tab === 'crit'}"><span class="qNum">②</span><span>任务可以并行，到底哪一条依赖链卡死了最短总工期？（<b>关键路径</b>）</span></button>` +
      `<button class="qBtn" data-s1="scc" aria-pressed="${tab === 'scc'}"><span class="qNum">③</span><span>依赖里真的出现死循环互相咬死，怎么把互可达的团缩成一个点还原成 DAG？（<b>强连通分量 SCC</b>）</span></button>` +
      `</div>` +
      `<div class="formulaReveal" id="s1Rev"></div>` +
      `</div>` +
      `</div>`;

    mount.querySelectorAll('[data-s1]').forEach(btn => {
      btn.onclick = () => {
        state.s1Tab = btn.dataset.s1;
        renderS1();
      };
    });

    const svg = $('#s1Svg');
    if (tab === 'topo') {
      const nodes = [
        { id: '起床', x: 85, y: 155, label: '起' },
        { id: '洗澡', x: 220, y: 80, label: '洗' },
        { id: '煮咖啡', x: 220, y: 230, label: '咖' },
        { id: '穿衣', x: 375, y: 80, label: '穿' },
        { id: '吃早饭', x: 375, y: 230, label: '饭' },
        { id: '出门', x: 515, y: 155, label: '出' }
      ];
      const edges = [['起床', '洗澡'], ['起床', '煮咖啡'], ['洗澡', '穿衣'], ['煮咖啡', '吃早饭'], ['穿衣', '出门'], ['吃早饭', '出门']];
      drawDirectedGraph(svg, nodes, edges, {
        markerPrefix: 's1t',
        nodeRadius: 23,
        edgeStyles: { '起床->洗澡': 'tree', '洗澡->穿衣': 'tree', '穿衣->出门': 'tree' },
        nodeStates: {
          '起床': { topTag: '#1', topHot: true, color: 'black' },
          '洗澡': { topTag: '#2', topHot: true },
          '穿衣': { topTag: '#3', topHot: true },
          '煮咖啡': { botTag: '#4', botHot: true },
          '吃早饭': { botTag: '#5', botHot: true },
          '出门': { topTag: '#6', topHot: true, color: 'gray' }
        },
        caption: '每条边 u → v 都满足序号 #u < #v，直接按 #1..#6 线性执行'
      });
      $('#s1Cap').innerHTML = '预览 ①：<b>拓扑排序</b> —— 把有向无环依赖拉直成一条顺序线';
      $('#s1Legend').innerHTML = '<span>DFS 完成越晚，越靠前；只需记录 Postorder 完成顺序。</span>';
      $('#s1Rev').innerHTML = '共同底层：只在 DFS 的 <b>Postorder</b>（点变黑那一刻）记下编号，时间复杂度 <strong>O(V + E)</strong>。';
    } else if (tab === 'crit') {
      const nodes = [
        { id: '起', x: 85, y: 155, label: '起' },
        { id: '洗', x: 225, y: 80, label: '洗' },
        { id: '咖', x: 225, y: 230, label: '咖' },
        { id: '穿', x: 380, y: 80, label: '穿' },
        { id: '饭', x: 380, y: 230, label: '饭' },
        { id: '出', x: 515, y: 155, label: '出' }
      ];
      const edges = [['起', '洗'], ['起', '咖'], ['洗', '穿'], ['咖', '饭'], ['穿', '出'], ['饭', '出']];
      drawDirectedGraph(svg, nodes, edges, {
        markerPrefix: 's1c',
        nodeRadius: 23,
        edgeStyles: { '起->洗': 'crit', '洗->穿': 'crit', '穿->出': 'crit' },
        edgeLabels: { '起->洗': '8.5', '洗->穿': '6.5', '穿->出': '1', '起->咖': '4.5', '咖->饭': '6', '饭->出': '1' },
        nodeStates: {
          '起': { crit: true, topTag: '0' },
          '洗': { crit: true, topTag: '8.5', topHot: true },
          '穿': { crit: true, topTag: '15.0', topHot: true },
          '出': { crit: true, topTag: '16.0', topHot: true },
          '咖': { botTag: '4.5 (能等)' },
          '饭': { botTag: '10.5 (能等)' }
        },
        caption: '上链总耗时 8.5 + 6.5 + 1 = 16.0，下链仅 11.5 → 卡死工期的是橘色主链'
      });
      $('#s1Cap').innerHTML = '预览 ②：<b>关键路径</b> —— 找出拖一秒就会延误全工程的最长依赖链';
      $('#s1Legend').innerHTML = '<span>DFS 顺着依赖边回溯取 <b>max</b>，即可同时得出每个任务的最早完成时间。</span>';
      $('#s1Rev').innerHTML = '共同底层：把 DFS 后序动作换成 <code>est[v] = max eft[w]</code>，总时间依然 <strong>O(V + E)</strong>。';
    } else {
      const nodes = [
        { id: 'A', x: 100, y: 95, label: 'A' },
        { id: 'B', x: 100, y: 225, label: 'B' },
        { id: 'C', x: 245, y: 160, label: 'C' },
        { id: 'D', x: 400, y: 160, label: 'D' },
        { id: 'E', x: 520, y: 160, label: 'E' }
      ];
      const edges = [['A', 'C'], ['C', 'B'], ['B', 'A'], ['C', 'D'], ['D', 'E']];
      drawDirectedGraph(svg, nodes, edges, {
        markerPrefix: 's1s',
        nodeRadius: 22,
        hulls: [
          { d: 'M55 75C55 30 295 30 295 160C295 290 55 290 55 245Z', fill: '#D97757', stroke: '#B85D3E' },
          { d: 'M368 160A32 32 0 1 0 432 160A32 32 0 1 0 368 160Z', fill: '#3d7a4f', stroke: '#2d6a43' },
          { d: 'M488 160A32 32 0 1 0 552 160A32 32 0 1 0 488 160Z', fill: '#3b6d9c', stroke: '#28527a' }
        ],
        edgeStyles: { 'A->C': 'back', 'C->B': 'back', 'B->A': 'back', 'C->D': 'tree', 'D->E': 'tree' },
        nodeStates: {
          'A': { crit: true },
          'B': { crit: true },
          'C': { crit: true },
          'D': { fillColor: '#3d7a4f26', strokeColor: '#2d6a43' },
          'E': { fillColor: '#3b6d9c26', strokeColor: '#28527a' }
        },
        caption: '死循环 {A, B, C} 缩成一个超点后，整个图瞬间还原成无环 DAG：{ABC} → {D} → {E}'
      });
      $('#s1Cap').innerHTML = '预览 ③：<b>强连通分量 SCC</b> —— 把互可达的环团缩成一个超点';
      $('#s1Legend').innerHTML = '<span>Kosaraju 两遍 DFS 与 Tarjan 单遍 DFS，都只靠 DFS 完成序或回溯值实现。</span>';
      $('#s1Rev').innerHTML = '共同底层：识别出全部极大互可达团后缩点成 <strong>G↓（必为 DAG）</strong>，时间复杂度 <strong>O(V + E)</strong>。';
    }
  }

  // 屏 2：DAG 与回边判环
  function renderS2() {
    $('#storyEyebrow').textContent = '阶段一 · 定理：有向图无环（DAG） ⇔ DFS 不遇到灰色祖先回边 ⇔ 存在拓扑序';
    const inj = state.s2Inject;
    const edges = inj === 'none'
      ? DAG_EXEC_EDGES
      : [...DAG_EXEC_EDGES, inj === '4->9' ? [4, 9] : [2, 9]];
    const ids = MORNING_TASKS.map(t => t.id);
    const tr = runDfsTopoTrace(ids, edges, [9, 1, 5, 6, 7, 8, 2, 3, 4]);
    const topoA = { 9: 1, 1: 2, 5: 3, 6: 4, 7: 5, 8: 6, 2: 7, 3: 8, 4: 9 };
    const topoB = { 9: 1, 8: 2, 1: 3, 2: 4, 7: 5, 6: 6, 5: 7, 3: 8, 4: 9 };
    const curTopo = state.s2AltOrder ? topoB : topoA;

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">${tr.hasCycle ? `<b class="hi">已注入反例边 ${esc(inj.replace('->', ' → '))}：DFS 撞上灰色祖先成环！</b>` : '早晨准备任务图（无环 DAG · 每条边 u → v 均满足 #u < #v）'}</div>` +
      `<svg id="s2Svg" class="storyMainSvg" viewBox="0 0 620 355" role="img" aria-label="DAG 与回边判环图"></svg>` +
      `<div class="legendRow">` +
      `<span><i class="dot" style="background:rgba(217,119,87,0.28);border-color:var(--orange);"></i>递归栈上祖先（灰）</span>` +
      `<span><i style="border-top:2.5px dashed var(--copper);"></i>回边（成环证据）</span>` +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">DAG 与回边判环：为什么一碰灰点就有环？</h2>` +
      `<p class="promptText">在 DFS 中，<b>灰色</b>顶点正是“还没退出递归、当前站在你头顶的祖先”。如果从 <code>v</code> 出发看见邻居 <code>w</code> 是灰色，那就说明 <code>w ↝ v</code> 与边 <code>v → w</code> 拼成了一圈死循环。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-inj="none" aria-pressed="${inj === 'none'}">无环 DAG</button>` +
      `<button class="pillBtn isOrange" data-inj="4->9" aria-pressed="${inj === '4->9'}">注入反例 4 → 9</button>` +
      `<button class="pillBtn isOrange" data-inj="2->9" aria-pressed="${inj === '2->9'}">注入反例 2 → 9</button>` +
      `<button class="pillBtn" id="s2Alt" aria-pressed="${state.s2AltOrder}" ${tr.hasCycle ? 'disabled' : ''}>换一组拓扑序</button>` +
      `</div>` +
      `<div class="formulaReveal ${tr.hasCycle ? 'isWarn' : 'isOk'}">` +
      (tr.hasCycle
        ? `DFS 捕获回边 <strong>${tr.cycleEdge[0]} → ${tr.cycleEdge[1]}</strong>！成环路径：<strong>${tr.cycleNodes.join(' → ')}</strong>。若强行给它排顺序，会得出矛盾：topo(${tr.cycleNodes[0]}) &lt; … &lt; topo(${tr.cycleNodes[0]})！`
        : `无回边，必为 DAG！当前合法序列：<strong>${Object.entries(curTopo).sort((a, b) => a[1] - b[1]).map(([id]) => id).join(' → ')}</strong>（同一张 DAG 可有多个合法顺序）。`) +
      `</div>` +
      `<div class="invStrip"><span>边数 <b>${edges.length}</b></span><span>有环？ <b class="${tr.hasCycle ? 'bad' : 'ok'}">${tr.hasCycle ? '是（回边）' : '否（DAG）'}</b></span></div>` +
      `</div>` +
      `</div>`;

    const last = tr.steps[tr.steps.length - 1];
    const edgeStyles = {};
    for (const [u, v] of edges) {
      const k = `${u}->${v}`;
      if (tr.hasCycle && tr.cycleEdge && tr.cycleEdge[0] === u && tr.cycleEdge[1] === v) edgeStyles[k] = 'back';
      else if (tr.hasCycle && last.edgeKinds.get(k) === 'tree') {
        const idxU = tr.cycleNodes.indexOf(u);
        if (idxU >= 0 && tr.cycleNodes[idxU + 1] === v) edgeStyles[k] = 'active';
      }
    }
    const nodeStates = {};
    const taskName = new Map(MORNING_TASKS.map(t => [t.id, t.zh]));
    for (const t of MORNING_TASKS) {
      if (tr.hasCycle) {
        const inC = tr.cycleNodes.includes(t.id);
        nodeStates[t.id] = {
          color: inC ? 'gray' : 'white',
          focus: t.id === tr.cycleEdge[0] || t.id === tr.cycleEdge[1],
          topTag: inC && t.id !== tr.cycleEdge[1] ? taskName.get(t.id) : '',
          botTag: inC && t.id === tr.cycleEdge[1] ? '灰祖先' : '',
          topHot: inC,
          botHot: inC
        };
      } else {
        nodeStates[t.id] = {
          topTag: `#${curTopo[t.id]} ${taskName.get(t.id)}`,
          topHot: true
        };
      }
    }
    drawDirectedGraph($('#s2Svg'), MORNING_TASKS.map(t => ({ id: t.id, x: t.x, y: t.y, label: String(t.id) })), edges, {
      markerPrefix: 's2',
      edgeStyles,
      nodeStates,
      edgeCurves: { '4->9': 74, '2->9': -46 }
    });

    mount.querySelectorAll('[data-inj]').forEach(btn => {
      btn.onclick = () => { state.s2Inject = btn.dataset.inj; renderS2(); };
    });
    const altBtn = $('#s2Alt');
    if (altBtn) altBtn.onclick = () => { state.s2AltOrder = !state.s2AltOrder; renderS2(); };
  }

  // 屏 3：拓扑排序 ①：DFS 完成时间逆序（Postorder）
  function ensureS3() {
    const edges = state.s3WithCycle ? [...DAG_EXEC_EDGES, [4, 9]] : DAG_EXEC_EDGES;
    state.s3Trace = runDfsTopoTrace(MORNING_TASKS.map(t => t.id), edges, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    state.s3Step = Math.max(0, Math.min(state.s3Step, state.s3Trace.steps.length - 1));
  }
  function renderS3() {
    if (!state.s3Trace) ensureS3();
    const tr = state.s3Trace;
    const sp = tr.steps[state.s3Step];
    const edges = state.s3WithCycle ? [...DAG_EXEC_EDGES, [4, 9]] : DAG_EXEC_EDGES;
    $('#storyEyebrow').textContent = `阶段一 · 单步 ${state.s3Step + 1}/${tr.steps.length} · 完成越晚说明依赖越多前驱，倒过来排就合法`;

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">DFS 完成时间逆序（Postorder）· 白=未访问 / 灰=栈上 / 黑=已拿 topoNum</div>` +
      `<svg id="s3Svg" class="storyMainSvg" viewBox="0 0 620 382" role="img" aria-label="DFS 逆拓扑排序单步图"></svg>` +
      `<div class="miniStripRow">` +
      renderStripHtml('递归栈（灰）：', sp.callStack, sp.callStack.length - 1, '空') +
      renderStripHtml('逆拓扑 finishOrder：', sp.finishOrder.map((v, i) => `${v}(#${i + 1})`), sp.finishOrder.length - 1, '空') +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">拓扑排序 ①：DFS 完成时间逆序</h2>` +
      `<p class="promptText">为什么倒过来排一定不违背依赖？因为<b>“依赖我的后继都先变黑了，我才变黑拿编号”</b>。每条边 <code>u → v</code> 必然满足 <code>finish(u) &gt; finish(v)</code>。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s3Prev" aria-pressed="false" ${state.s3Step === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn" id="s3Next" aria-pressed="false" ${state.s3Step >= tr.steps.length - 1 ? 'disabled' : ''}>下一步</button>` +
      `<button class="pillBtn" id="s3Auto" aria-pressed="${autoTimer !== null}">${autoTimer !== null ? '暂停' : '自动慢放'}</button>` +
      `<button class="pillBtn" id="s3End" aria-pressed="false" ${state.s3Step >= tr.steps.length - 1 ? 'disabled' : ''}>直达终点</button>` +
      `<button class="pillBtn isOrange" id="s3Cyc" aria-pressed="${state.s3WithCycle}">${state.s3WithCycle ? '切回无环 DAG' : '加环边 4→9'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${sp.hasCycle ? 'isWarn' : state.s3Step === tr.steps.length - 1 ? 'isOk' : ''}">${esc(sp.msg)}</div>` +
      renderAlgoTrace([
        '1. color[1..n] = white, topoNum = 0',
        '2. 发现 v：color[v] = gray，压入递归栈',
        '3. 邻接点 w 为黑：已赋完编号，跳过',
        '4. 邻接点 w 为白：递归 dfsTopo(w)',
        '5. 邻接点 w 为灰：遇到回边，必有环！',
        '6. 后继全完：topo[v] = ++topoNum; 染黑',
        '7. 倒转 finishOrder 即合法拓扑序'
      ], sp.traceLine) +
      `</div>` +
      `</div>`;

    const edgeStyles = {};
    for (const [u, v] of edges) {
      const k = `${u}->${v}`;
      if (sp.activeEdge === k) edgeStyles[k] = sp.hasCycle && sp.edgeKinds.get(k) === 'back' ? 'back' : 'active';
      else if (sp.edgeKinds.has(k)) edgeStyles[k] = sp.edgeKinds.get(k);
    }
    const nodeStates = {};
    for (const t of MORNING_TASKS) {
      const tVal = sp.topo.get(t.id);
      const d = sp.discover.get(t.id);
      nodeStates[t.id] = {
        color: sp.color.get(t.id),
        focus: sp.activeNode === t.id,
        topTag: tVal ? `topo=${tVal}` : (d ? `d=${d}` : ''),
        topHot: !!tVal
      };
    }
    drawDirectedGraph($('#s3Svg'), MORNING_TASKS.map(t => ({ id: t.id, x: t.x, y: t.y, label: String(t.id) })), edges, {
      markerPrefix: 's3',
      edgeStyles,
      nodeStates,
      edgeCurves: { '4->9': -56 },
      caption: (!sp.hasCycle && state.s3Step === tr.steps.length - 1)
        ? `逆序输出拓扑序：${tr.topoOrder.join(' → ')}`
        : ''
    });

    $('#s3Prev').onclick = () => { stopAuto(); if (state.s3Step > 0) state.s3Step--; renderS3(); };
    $('#s3Next').onclick = () => { stopAuto(); if (state.s3Step < tr.steps.length - 1) state.s3Step++; renderS3(); };
    $('#s3End').onclick = () => { stopAuto(); state.s3Step = tr.steps.length - 1; renderS3(); };
    $('#s3Cyc').onclick = () => { stopAuto(); state.s3WithCycle = !state.s3WithCycle; state.s3Step = 0; ensureS3(); renderS3(); };
    $('#s3Auto').onclick = () => {
      if (autoTimer !== null) { stopAuto(); renderS3(); return; }
      if (state.s3Step >= tr.steps.length - 1) state.s3Step = 0;
      autoTimer = setInterval(() => {
        if (state.s3Step < state.s3Trace.steps.length - 1) { state.s3Step++; renderS3(); }
        else { stopAuto(); renderS3(); }
      }, 480);
      renderS3();
    };
  }

  // 屏 4：拓扑排序 ②：Kahn 入度队列法
  function ensureS4() {
    const edges = state.s4WithCycle ? [...DAG_EXEC_EDGES, [4, 2]] : DAG_EXEC_EDGES;
    state.s4Trace = runKahnTopoTrace(MORNING_TASKS.map(t => t.id), edges);
    state.s4Step = Math.max(0, Math.min(state.s4Step, state.s4Trace.steps.length - 1));
  }
  function renderS4() {
    if (!state.s4Trace) ensureS4();
    const tr = state.s4Trace;
    const sp = tr.steps[state.s4Step];
    const edges = state.s4WithCycle ? [...DAG_EXEC_EDGES, [4, 2]] : DAG_EXEC_EDGES;
    $('#storyEyebrow').textContent = `阶段一 · 单步 ${state.s4Step + 1}/${tr.steps.length} · 队列提前空且有剩点 ⇔ 必含环`;

    const nonZero = MORNING_TASKS.map(t => t.id).filter(id => !sp.removedNodes.has(id) && !sp.queue.includes(id));

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">Kahn 入度队列法 · 白=入度&gt;0 / 灰=在队列中 / 黑=已剥离输出</div>` +
      `<svg id="s4Svg" class="storyMainSvg" viewBox="0 0 620 350" role="img" aria-label="Kahn 入度队列拓扑排序图"></svg>` +
      `<div class="miniStripRow">` +
      renderStripHtml('① 入度>0：', nonZero.map(id => `${id}(in=${sp.inDeg.get(id)})`), -1, '空') +
      renderStripHtml('② 队列 queue：', sp.queue, 0, '空') +
      renderStripHtml('③ 输出 topoList：', sp.topoList, sp.topoList.length - 1, '空') +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">拓扑排序 ②：Kahn 入度队列法</h2>` +
      `<p class="promptText">不写递归，只剥洋葱：把没有未完成前驱（<b>入度 = 0</b>）的点放进队列，弹出一个就把它的出边擦掉、邻居入度减 1；若队列提前空却还有剩点，说明剩下这批点互相咬死了，必有环。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s4Prev" aria-pressed="false" ${state.s4Step === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn" id="s4Next" aria-pressed="false" ${state.s4Step >= tr.steps.length - 1 ? 'disabled' : ''}>下一步</button>` +
      `<button class="pillBtn" id="s4Auto" aria-pressed="${autoTimer !== null}">${autoTimer !== null ? '暂停' : '自动慢放'}</button>` +
      `<button class="pillBtn" id="s4End" aria-pressed="false" ${state.s4Step >= tr.steps.length - 1 ? 'disabled' : ''}>直达终点</button>` +
      `<button class="pillBtn isOrange" id="s4Cyc" aria-pressed="${state.s4WithCycle}">${state.s4WithCycle ? '切回无环 DAG' : '加环边 4→2'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${sp.hasCycle ? 'isWarn' : sp.done ? 'isOk' : ''}">${esc(sp.msg)}</div>` +
      `<div class="invStrip"><span>一句话对照：<b>DFS 法</b>靠后序逆序、顺带找回边；<b>Kahn 法</b>靠剥离入度 0、可改用最小堆求字典序最小拓扑序，两者均 <b>O(V + E)</b>。</span></div>` +
      `</div>` +
      `</div>`;

    const edgeStyles = {};
    for (const [u, v] of edges) {
      const k = `${u}->${v}`;
      if (sp.activeEdge === k) edgeStyles[k] = 'active';
      else if (sp.removedEdges.has(k)) edgeStyles[k] = 'removed';
      else if (state.s4WithCycle && k === '4->2') edgeStyles[k] = 'back';
    }
    const nodeStates = {};
    for (const t of MORNING_TASKS) {
      const rm = sp.removedNodes.has(t.id);
      const inQ = sp.queue.includes(t.id);
      const deg = sp.inDeg.get(t.id);
      nodeStates[t.id] = {
        color: rm ? 'black' : inQ ? 'gray' : 'white',
        focus: sp.activeNode === t.id,
        topTag: rm ? '已出' : `in=${deg}`,
        topHot: inQ || (sp.done && sp.hasCycle && !rm)
      };
    }
    drawDirectedGraph($('#s4Svg'), MORNING_TASKS.map(t => ({ id: t.id, x: t.x, y: t.y, label: String(t.id) })), edges, {
      markerPrefix: 's4',
      edgeStyles,
      nodeStates,
      edgeCurves: { '4->2': 38 }
    });

    $('#s4Prev').onclick = () => { stopAuto(); if (state.s4Step > 0) state.s4Step--; renderS4(); };
    $('#s4Next').onclick = () => { stopAuto(); if (state.s4Step < tr.steps.length - 1) state.s4Step++; renderS4(); };
    $('#s4End').onclick = () => { stopAuto(); state.s4Step = tr.steps.length - 1; renderS4(); };
    $('#s4Cyc').onclick = () => { stopAuto(); state.s4WithCycle = !state.s4WithCycle; state.s4Step = 0; ensureS4(); renderS4(); };
    $('#s4Auto').onclick = () => {
      if (autoTimer !== null) { stopAuto(); renderS4(); return; }
      if (state.s4Step >= tr.steps.length - 1) state.s4Step = 0;
      autoTimer = setInterval(() => {
        if (state.s4Step < state.s4Trace.steps.length - 1) { state.s4Step++; renderS4(); }
        else { stopAuto(); renderS4(); }
      }, 480);
      renderS4();
    };
  }

  // 屏 5：并行任务的最短总工期 est 与 eft 正向递推
  function ensureS5() {
    state.s5Trace = runCriticalPath(MORNING_TASKS, DAG_DEP_EDGES, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    if (state.s5Step < 0 || state.s5Step >= state.s5Trace.steps.length) {
      state.s5Step = state.s5Trace.steps.length - 1;
    }
  }
  function renderS5() {
    if (!state.s5Trace) ensureS5();
    const res = state.s5Trace;
    const sp = res.steps[state.s5Step];
    const isEnd = state.s5Step === res.steps.length - 1;
    const taskMap = new Map(MORNING_TASKS.map(t => [t.id, t]));
    $('#storyEyebrow').textContent = `阶段二 · 课件 p16–p26 依赖图 v → w · 最短总工期严格等于 ${fmtOneDec(res.projectDuration)}`;

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">本屏起改画课件反向依赖边 <b>v → w</b>（表示 v 依赖 w，边权 = 被依赖方 w 的耗时）</div>` +
      `<svg id="s5Svg" class="storyMainSvg" viewBox="0 0 640 382" role="img" aria-label="关键路径正向递推图"></svg>` +
      `<div class="legendRow">` +
      `<span><i style="background:var(--copper);height:3.5px;"></i>关键路径（9 → 8 → 2 → 4）</span>` +
      `<span><i style="background:#2d6a43;"></i>非关键任务的局部 critDep</span>` +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">并行最短总工期：est 与 eft 递推</h2>` +
      `<p class="promptText">所有先决依赖做完，当前任务才能开工：<br><code>est[v] = max<sub>v→w</sub> eft[w]</code>，<code>eft[v] = est[v] + dur[v]</code>。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s5Prev" aria-pressed="false" ${state.s5Step === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn" id="s5Next" aria-pressed="false" ${isEnd ? 'disabled' : ''}>下一步</button>` +
      `<button class="pillBtn" id="s5Restart" aria-pressed="false">从头慢放</button>` +
      `<button class="pillBtn isOrange" id="s5End" aria-pressed="${isEnd}">直达全解 16.0</button>` +
      `</div>` +
      `<div class="formulaReveal ${isEnd ? 'isOk' : ''}">${sp.caseTag ? `<strong>[${esc(sp.caseTag)}]</strong> ` : ''}${esc(sp.msg)}</div>` +
      `<div class="invStrip">` +
      `<span>主关键路径：<b>${res.primaryPath.map(id => `${id}(${taskMap.get(id).name})`).join(' → ')}</b></span>` +
      `<span>总工期：<b class="ok">${fmtOneDec(res.projectDuration)}</b></span>` +
      `</div>` +
      `</div>` +
      `</div>`;

    const edgeStyles = {};
    const edgeLabels = {};
    for (const [v, w] of DAG_DEP_EDGES) {
      const k = `${v}->${w}`;
      edgeLabels[k] = fmtNum(taskMap.get(w).duration);
      if (sp.activeEdge === k) edgeStyles[k] = 'active';
      else if (isEnd && res.criticalEdges.has(k)) edgeStyles[k] = 'crit';
      else if (isEnd && res.subCriticalEdges.has(k)) edgeStyles[k] = 'subcrit';
      else if (sp.critDep.get(v) === w) edgeStyles[k] = 'subcrit';
    }
    const nodeStates = {};
    for (const t of MORNING_TASKS) {
      const c = sp.color.get(t.id);
      const isCrit = isEnd && res.criticalNodes.has(t.id);
      const eftVal = sp.eft.get(t.id);
      const estVal = sp.est.get(t.id);
      nodeStates[t.id] = {
        color: isCrit ? 'white' : c,
        crit: isCrit,
        focus: sp.activeNode === t.id,
        topTag: `${t.name}(${fmtNum(t.duration)})`,
        topHot: isCrit,
        botTag: eftVal !== null ? `${fmtNum(estVal)}/${fmtNum(eftVal)}` : (c === 'gray' ? `est=${fmtNum(estVal)}` : '')
      };
    }
    const extraSvg =
      `<path class="dirEdge ${isEnd ? 'isCrit' : 'isTree'}" d="M578 190L542 190" marker-end="url(#s5_arr_${isEnd ? 'hot' : 'tree'})"/>` +
      `<text class="edgeLabel isHot" x="560" y="180" text-anchor="middle">1</text>` +
      `<rect x="578" y="173" width="48" height="34" rx="4" fill="#fff" stroke="${isEnd ? '#B85D3E' : '#20201f'}" stroke-width="2.6"/>` +
      `<text x="602" y="195" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="13.5" fill="#B85D3E">done</text>`;

    drawDirectedGraph($('#s5Svg'), MORNING_TASKS.map(t => ({ id: t.id, x: CRIT_LAYOUT[t.id][0], y: CRIT_LAYOUT[t.id][1], label: String(t.id) })), DAG_DEP_EDGES, {
      markerPrefix: 's5',
      nodeRadius: 19,
      edgeStyles,
      edgeLabels,
      nodeStates,
      extraSvg
    });

    $('#s5Prev').onclick = () => { if (state.s5Step > 0) state.s5Step--; renderS5(); };
    $('#s5Next').onclick = () => { if (state.s5Step < res.steps.length - 1) state.s5Step++; renderS5(); };
    $('#s5Restart').onclick = () => { state.s5Step = 0; renderS5(); };
    $('#s5End').onclick = () => { state.s5Step = res.steps.length - 1; renderS5(); };
  }

  // 屏 6：反向 lst / lft 与松弛量 slack 时间窗口
  function renderS6() {
    const res = runCriticalPath(MORNING_TASKS, DAG_DEP_EDGES, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const taskMap = new Map(MORNING_TASKS.map(t => [t.id, t]));
    const sel = taskMap.get(state.s6TaskId) || MORNING_TASKS[2];
    const sEst = res.est.get(sel.id), sEft = res.eft.get(sel.id);
    const sLst = res.lst.get(sel.id), sLft = res.lft.get(sel.id);
    const sSlack = res.slack.get(sel.id);
    const isCritSel = Math.abs(sSlack) < 1e-6;
    $('#storyEyebrow').textContent = '阶段二 · 点击图上任意任务，看它能向右推迟多少时间而不延误总工期 16.0';

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">点击任务结点查看最早 / 最晚窗口（当前选中：<b>${sel.id} ${sel.name} / ${sel.zh}</b>）</div>` +
      `<svg id="s6Svg" class="compactSvg" viewBox="0 0 640 382" role="img" aria-label="可点击关键路径松弛量图"></svg>` +
      `<svg id="s6WinSvg" viewBox="0 0 620 74" role="img" aria-label="任务最早与最晚时间窗口条" style="margin-top:4px;"></svg>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">哪些任务能拖延？松弛量 slack</h2>` +
      `<p class="promptText">反向从终点 <b>${fmtOneDec(res.projectDuration)}</b> 倒推：<code>lft[w] = min<sub>v→w</sub> lst[v]</code>，<code>lst[w] = lft[w] − dur[w]</code>，允许拖延量 <b><code>slack = lst − est</code></b>。</p>` +
      `<div class="leanCtrl">` +
      [3, 5, 1, 6, 7, 8].map(id => {
        const t = taskMap.get(id);
        return `<button class="pillBtn ${Math.abs(res.slack.get(id)) < 1e-6 ? 'isOrange' : ''}" data-s6id="${id}" aria-pressed="${id === sel.id}">${t.name}</button>`;
      }).join('') +
      `</div>` +
      `<div class="formulaReveal ${isCritSel ? 'isWarn' : 'isOk'}">` +
      `任务 <b>${sel.id} ${sel.name}（${sel.zh}，耗时 ${fmtNum(sel.duration)}）</b>：<br>` +
      `最早 [${fmtNum(sEst)}, ${fmtNum(sEft)}] · 最晚 [${fmtNum(sLst)}, ${fmtNum(sLft)}]<br>` +
      `<b>slack = ${fmtNum(sSlack)}</b> —— ` +
      (isCritSel ? '关键任务！拖延任何一秒都会推迟总工期！' : `非关键任务，最多可推迟 ${fmtNum(sSlack)} 而不影响总工期。`) +
      `</div>` +
      `<div class="invStrip"><span>判定规则：<b>slack = 0</b> 的任务连成关键路径；全工程共 <b>${res.criticalNodes.size}</b> 个关键任务。</span></div>` +
      `</div>` +
      `</div>`;

    const edgeStyles = {};
    for (const [v, w] of DAG_DEP_EDGES) {
      const k = `${v}->${w}`;
      if (res.criticalEdges.has(k)) edgeStyles[k] = 'crit';
    }
    const nodeStates = {};
    for (const t of MORNING_TASKS) {
      const isC = res.criticalNodes.has(t.id);
      nodeStates[t.id] = {
        crit: isC,
        focus: t.id === sel.id,
        topTag: `${t.name}`,
        topHot: isC,
        botTag: `s=${fmtNum(res.slack.get(t.id))}`,
        botHot: isC
      };
    }
    drawDirectedGraph($('#s6Svg'), MORNING_TASKS.map(t => ({ id: t.id, x: CRIT_LAYOUT[t.id][0], y: CRIT_LAYOUT[t.id][1], label: String(t.id) })), DAG_DEP_EDGES, {
      markerPrefix: 's6',
      nodeRadius: 19,
      edgeStyles,
      nodeStates,
      onNodeClick: id => { state.s6TaskId = id; renderS6(); }
    });

    // 绘制选中任务的 [0..16] 横向窗口条
    const total = res.projectDuration || 16;
    const xL = 32, xR = 592, barW = xR - xL;
    const xOf = v => xL + (v / total) * barW;
    const e1 = xOf(sEst), e2 = xOf(sEft), l2 = xOf(sLft);
    let ticks = '';
    for (let t = 0; t <= total; t += 2) {
      const x = xOf(t);
      ticks += `<line x1="${x.toFixed(1)}" y1="50" x2="${x.toFixed(1)}" y2="55" stroke="var(--ink)" stroke-width="1.2"/>` +
        `<text x="${x.toFixed(1)}" y="68" text-anchor="middle" font-size="11" fill="var(--sub)">${t}</text>`;
    }
    $('#s6WinSvg').innerHTML =
      `<line x1="${xL}" y1="50" x2="${xR}" y2="50" stroke="var(--ink)" stroke-width="1.5"/>` +
      ticks +
      // 允许滑移的松弛区间 [eft, lft]
      (sSlack > 0
        ? `<rect x="${e2.toFixed(1)}" y="20" width="${Math.max(2, l2 - e2).toFixed(1)}" height="22" rx="3" fill="rgba(217,119,87,0.16)" stroke="var(--orange)" stroke-width="1.8" stroke-dasharray="4 3"/>` +
          `<text x="${((e2 + l2) / 2).toFixed(1)}" y="14" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--copper)" stroke="var(--page)" stroke-width="4" paint-order="stroke">slack = ${fmtNum(sSlack)}</text>`
        : '') +
      // 最早执行窗口 [est, eft]
      `<rect x="${e1.toFixed(1)}" y="20" width="${Math.max(4, e2 - e1).toFixed(1)}" height="22" rx="3" fill="${isCritSel ? 'var(--copper)' : 'var(--ink)'}"/>` +
      `<text x="${((e1 + e2) / 2).toFixed(1)}" y="35" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff">${sel.duration > 0 ? fmtNum(sel.duration) : '0'}</text>`;

    mount.querySelectorAll('[data-s6id]').forEach(btn => {
      btn.onclick = () => { state.s6TaskId = Number(btn.dataset.s6id); renderS6(); };
    });
  }

  // 屏 7：交互压测关键路径转移（原地更新 DOM 绝不重建 <input>！）
  function renderS7() {
    $('#storyEyebrow').textContent = '阶段二 · 拖动任意滑块原地重算关键路径：把 coffee(5) 拖到 9 看双关键路径，拖到 10 看主链切换！';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap" id="s7Cap"></div>` +
      `<svg id="s7Svg" class="storyMainSvg" viewBox="0 0 640 382" role="img" aria-label="关键路径实时转移压测图"></svg>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">交互压测：关键路径会随时转移</h2>` +
      `<p class="promptText">把非关键任务拖慢，一旦它的路径长度追平或超过 <b>16.0</b>，它就从“有闲余”变成“卡死工期”的新关键路径。</p>` +
      `<div class="leanSlider"><span class="sName">5 coffee (煮咖啡)</span><input type="range" id="s7Sl5" min="0" max="15" step="0.5" value="${state.s7Durs.get(5)}"><b id="s7Val5">${fmtNum(state.s7Durs.get(5))}</b></div>` +
      `<div class="leanSlider"><span class="sName">3 eat (吃早饭)</span><input type="range" id="s7Sl3" min="0" max="15" step="0.5" value="${state.s7Durs.get(3)}"><b id="s7Val3">${fmtNum(state.s7Durs.get(3))}</b></div>` +
      `<div class="leanSlider"><span class="sName">1 choose (选衣服)</span><input type="range" id="s7Sl1" min="0" max="15" step="0.5" value="${state.s7Durs.get(1)}"><b id="s7Val1">${fmtNum(state.s7Durs.get(1))}</b></div>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s7Reset" aria-pressed="false">恢复默认 16.0</button>` +
      `<button class="pillBtn" id="s7Tie" aria-pressed="false">双关键路径(coffee=9)</button>` +
      `<button class="pillBtn isOrange" id="s7Shift" aria-pressed="false">切换主链(coffee=10)</button>` +
      `</div>` +
      `<div class="formulaReveal" id="s7Rev"></div>` +
      `<div class="invStrip" id="s7Inv"></div>` +
      `</div>` +
      `</div>`;

    const applyS7 = () => {
      const tasks = MORNING_TASKS.map(t => ({ ...t, duration: state.s7Durs.get(t.id) ?? t.duration }));
      const taskMap = new Map(tasks.map(t => [t.id, t]));
      const res = runCriticalPath(tasks, DAG_DEP_EDGES, [1, 2, 3, 4, 5, 6, 7, 8, 9]);

      $('#s7Val5').textContent = fmtNum(state.s7Durs.get(5));
      $('#s7Val3').textContent = fmtNum(state.s7Durs.get(3));
      $('#s7Val1').textContent = fmtNum(state.s7Durs.get(1));

      const pathStr = res.primaryPath.map(id => `${id}(${taskMap.get(id).name})`).join(' → ');
      const critNames = [...res.criticalNodes].sort((a, b) => a - b).map(id => taskMap.get(id).name).join('、');
      const isMulti = res.criticalNodes.size > res.primaryPath.length;

      $('#s7Cap').innerHTML = `实时最短总工期：<b class="hi">${fmtOneDec(res.projectDuration)}</b> · ${isMulti ? '出现并列关键路径！' : `主链 ${esc(pathStr)}`}`;
      $('#s7Rev').className = 'formulaReveal ' + (isMulti ? 'isWarn' : 'isOk');
      $('#s7Rev').innerHTML = isMulti
        ? `<strong>双关键路径并列！</strong>9→8→2→4 与 9→5→3→4 等关键链同为 <b>${fmtOneDec(res.projectDuration)}</b>，任一关键任务（${esc(critNames)}）拖延都会立刻拉长全工程！`
        : `主关键路径：<strong>${esc(pathStr)}</strong>（总工期 <b>${fmtOneDec(res.projectDuration)}</b>）。<br>coffee 支路当前余量 slack = <b>${fmtNum(res.slack.get(5))}</b>。`;
      $('#s7Inv').innerHTML = `<span>关键任务数 <b>${res.criticalNodes.size}</b></span><span>eat slack <b>${fmtNum(res.slack.get(3))}</b></span><span>choose slack <b>${fmtNum(res.slack.get(1))}</b></span>`;

      const edgeStyles = {};
      const edgeLabels = {};
      for (const [v, w] of DAG_DEP_EDGES) {
        const k = `${v}->${w}`;
        edgeLabels[k] = fmtNum(taskMap.get(w).duration);
        if (res.criticalEdges.has(k)) edgeStyles[k] = 'crit';
        else if (res.subCriticalEdges.has(k)) edgeStyles[k] = 'subcrit';
      }
      const nodeStates = {};
      for (const t of tasks) {
        const isC = res.criticalNodes.has(t.id);
        nodeStates[t.id] = {
          crit: isC,
          topTag: `${t.name}:${fmtNum(t.duration)}`,
          topHot: isC,
          botTag: `s=${fmtNum(res.slack.get(t.id))}`,
          botHot: isC
        };
      }
      const extraSvg =
        `<path class="dirEdge isCrit" d="M578 190L542 190" marker-end="url(#s7_arr_hot)"/>` +
        `<text class="edgeLabel isHot" x="560" y="180" text-anchor="middle">${fmtNum(taskMap.get(4).duration)}</text>` +
        `<rect x="578" y="173" width="48" height="34" rx="4" fill="#fff" stroke="#B85D3E" stroke-width="2.6"/>` +
        `<text x="602" y="195" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="13.5" fill="#B85D3E">done</text>`;
      drawDirectedGraph($('#s7Svg'), tasks.map(t => ({ id: t.id, x: CRIT_LAYOUT[t.id][0], y: CRIT_LAYOUT[t.id][1], label: String(t.id) })), DAG_DEP_EDGES, {
        markerPrefix: 's7',
        nodeRadius: 19,
        edgeStyles,
        edgeLabels,
        nodeStates,
        extraSvg
      });

      // 同步快捷按钮 aria-pressed
      $('#s7Reset').setAttribute('aria-pressed', String(state.s7Durs.get(5) === 4.5 && state.s7Durs.get(3) === 6 && state.s7Durs.get(1) === 3));
      $('#s7Tie').setAttribute('aria-pressed', String(state.s7Durs.get(5) === 9 && state.s7Durs.get(3) === 6 && state.s7Durs.get(1) === 3));
      $('#s7Shift').setAttribute('aria-pressed', String(state.s7Durs.get(5) === 10 && state.s7Durs.get(3) === 6 && state.s7Durs.get(1) === 3));
    };

    // 仅绑定一次 oninput，原地更新绝不重建滑块
    [5, 3, 1].forEach(id => {
      const inp = $(`#s7Sl${id}`);
      inp.addEventListener('input', () => {
        const parsed = parseStrictNumber(inp.value, 0, 15);
        if (!parsed.ok) return;
        state.s7Durs.set(id, parsed.val);
        applyS7();
      });
    });
    const setPreset = (c, e, ch) => {
      state.s7Durs = new Map(MORNING_TASKS.map(t => [t.id, t.duration]));
      state.s7Durs.set(5, c);
      state.s7Durs.set(3, e);
      state.s7Durs.set(1, ch);
      $('#s7Sl5').value = String(c);
      $('#s7Sl3').value = String(e);
      $('#s7Sl1').value = String(ch);
      applyS7();
    };
    $('#s7Reset').onclick = () => setPreset(4.5, 6, 3);
    $('#s7Tie').onclick = () => setPreset(9, 6, 3);
    $('#s7Shift').onclick = () => setPreset(10, 6, 3);

    applyS7();
  }

  // 屏 8：什么是强连通分量与缩点 DAG G↓
  function renderS8() {
    const ids = SCC_NODES.map(n => n.id);
    const kRes = runKosarajuTrace(ids, SCC_EDGES_G, ids);
    const compOf = id => (['A', 'B', 'D', 'F'].includes(id) ? 0 : id === 'C' ? 1 : 2);
    const u = state.s8PickA, v = state.s8PickB;
    const p1 = findShortestPath(ids, SCC_EDGES_G, u, v);
    const p2 = findShortestPath(ids, SCC_EDGES_G, v, u);
    const mutual = !!(p1 && p2);
    const isCond = state.s8View === 'cond';
    $('#storyEyebrow').textContent = '阶段三 · 课件 p29–p32 原图 G（7 点 13 边）· 任意有向图缩点后必为无环 DAG G↓';

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">${isCond ? '已缩成 3 点无环缩点图 <b>G↓</b>（{E,G} → {A,B,D,F} → {C}，{E,G} → {C}）' : `点击图中任意两点验证双向可达（当前选中：<b>${esc(u)}</b> 与 <b>${esc(v)}</b>）`}</div>` +
      `<svg id="s8Svg" class="storyMainSvg" viewBox="0 0 600 340" role="img" aria-label="强连通分量与缩点图"></svg>` +
      `<div class="legendRow">` +
      `<span><i style="background:${SCC_PALETTE[0].stroke};"></i>{A,B,D,F}</span>` +
      `<span><i style="background:${SCC_PALETTE[1].stroke};"></i>{C}</span>` +
      `<span><i style="background:${SCC_PALETTE[2].stroke};"></i>{E,G}</span>` +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">什么是强连通分量与缩点 DAG G<sup>↓</sup>？</h2>` +
      `<p class="promptText">两点 <code>u, v</code> <b>双向可达</b>（既有 <code>u ↝ v</code> 又有 <code>v ↝ u</code>）就属于同一个强连通分量（SCC）。把每个极大互可达团缩成一个超点，得到的 <b>G<sup>↓</sup> 必然无环</b>！</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s8ViewG" aria-pressed="${!isCond}">展开 7 点图 G</button>` +
      `<button class="pillBtn isOrange" id="s8ViewC" aria-pressed="${isCond}">缩成 3 点 G↓</button>` +
      `<button class="pillBtn" data-pair="A,F" aria-pressed="${u === 'A' && v === 'F'}">测 A ↔ F</button>` +
      `<button class="pillBtn" data-pair="A,C" aria-pressed="${u === 'A' && v === 'C'}">测 A / C</button>` +
      `<button class="pillBtn" data-pair="E,B" aria-pressed="${u === 'E' && v === 'B'}">测 E / B</button>` +
      `</div>` +
      `<div class="formulaReveal ${mutual ? 'isOk' : 'isWarn'}">` +
      `<b>${esc(u)} → ${esc(v)}：</b>${p1 ? esc(p1.join(' → ')) : '不可达'}<br>` +
      `<b>${esc(v)} → ${esc(u)}：</b>${p2 ? esc(p2.join(' → ')) : '不可达'}<br>` +
      (mutual ? `结论：双向可达！<strong>同属一个 SCC</strong>。` : `结论：只有单向通路，<strong>不在同一 SCC</strong>。`) +
      `</div>` +
      `<div class="invStrip"><span>为什么 G<sup>↓</sup> 无环？若存在跨团大环，那几个团就会互相可达并合成一个更大的 SCC，矛盾！</span></div>` +
      `</div>` +
      `</div>`;

    if (isCond) {
      const condNodes = [
        { id: 2, members: ['E', 'G'] },
        { id: 0, members: ['A', 'B', 'D', 'F'] },
        { id: 1, members: ['C'] }
      ];
      const condEdges = [[2, 0], [0, 1], [2, 1]];
      drawCondensationSvg($('#s8Svg'), condNodes, condEdges, {
        markerPrefix: 's8c',
        width: 560,
        height: 220,
        paletteOf: cn => SCC_PALETTE[cn.id],
        edgeLabels: { '2->0': 'G→D', '0->1': 'A/B/D/F→C', '2->1': 'E→C' },
        hotNodes: new Set([compOf(u), compOf(v)])
      });
    } else {
      const hulls = [
        { d: 'M62 58C62 20 478 20 478 78C478 138 330 202 238 206C166 210 168 334 110 334C58 334 62 135 62 58Z', fill: SCC_PALETTE[0].fill, stroke: SCC_PALETTE[0].stroke },
        { d: 'M224 288A46 42 0 1 0 316 288A46 42 0 1 0 224 288Z', fill: SCC_PALETTE[1].fill, stroke: SCC_PALETTE[1].stroke },
        { d: 'M394 300C378 258 474 134 536 144C586 156 544 268 472 324C436 344 406 326 394 300Z', fill: SCC_PALETTE[2].fill, stroke: SCC_PALETTE[2].stroke }
      ];
      const pathEdges1 = new Set();
      const pathEdges2 = new Set();
      if (p1) for (let i = 0; i < p1.length - 1; i++) pathEdges1.add(`${p1[i]}->${p1[i + 1]}`);
      if (p2) for (let i = 0; i < p2.length - 1; i++) pathEdges2.add(`${p2[i]}->${p2[i + 1]}`);
      const edgeStyles = {};
      for (const [a, b] of SCC_EDGES_G) {
        const k = `${a}->${b}`;
        if (pathEdges1.has(k)) edgeStyles[k] = 'active';
        else if (pathEdges2.has(k)) edgeStyles[k] = 'forward';
        else if (compOf(a) !== compOf(b)) edgeStyles[k] = 'cross';
      }
      const nodeStates = {};
      for (const n of SCC_NODES) {
        const pal = SCC_PALETTE[compOf(n.id)];
        nodeStates[n.id] = {
          fillColor: pal.fill + '28',
          strokeColor: pal.stroke,
          focus: n.id === u || n.id === v,
          topTag: n.id === u ? 'u' : (n.id === v ? 'v' : ''),
          topHot: true
        };
      }
      drawDirectedGraph($('#s8Svg'), SCC_NODES, SCC_EDGES_G, {
        markerPrefix: 's8g',
        hulls,
        edgeStyles,
        nodeStates,
        edgeCurves: { 'A->F': 28, 'F->A': 28, 'E->G': 28, 'G->E': 28, 'A->C': -18, 'D->C': 18 },
        onNodeClick: id => {
          if (state.s8ClickPhase === 0) { state.s8PickA = id; state.s8ClickPhase = 1; }
          else { state.s8PickB = id; state.s8ClickPhase = 0; }
          renderS8();
        }
      });
    }

    $('#s8ViewG').onclick = () => { state.s8View = 'G'; renderS8(); };
    $('#s8ViewC').onclick = () => { state.s8View = 'cond'; renderS8(); };
    mount.querySelectorAll('[data-pair]').forEach(btn => {
      btn.onclick = () => {
        const [a, b] = btn.dataset.pair.split(',');
        state.s8PickA = a; state.s8PickB = b; state.s8View = 'G';
        renderS8();
      };
    });
  }

  // 屏 9：Kosaraju 慢动作 ①：第一遍原图 DFS 与 finishStack
  function ensureS9() {
    const order = state.s9Start === 'A'
      ? ['A', 'B', 'C', 'D', 'E', 'F', 'G']
      : ['E', 'G', 'A', 'B', 'C', 'D', 'F'];
    const full = runKosarajuTrace(SCC_NODES.map(n => n.id), SCC_EDGES_G, order);
    state.s9Trace = {
      full,
      steps: full.steps.filter(s => s.phase === 1)
    };
    state.s9Step = Math.max(0, Math.min(state.s9Step, state.s9Trace.steps.length - 1));
  }
  function renderS9() {
    if (!state.s9Trace) ensureS9();
    const tr = state.s9Trace;
    const sp = tr.steps[state.s9Step];
    const isEnd = state.s9Step === tr.steps.length - 1;
    $('#storyEyebrow').textContent = `阶段三 · Kosaraju 第一遍（原图 G，起点 ${state.s9Start}）· 单步 ${state.s9Step + 1}/${tr.steps.length}`;

    // 计算第一遍每个 SCC 的 Leader（完成时间 f 最大者）
    const leaders = new Set();
    if (isEnd) {
      for (const comp of tr.full.sccs) {
        let best = comp[0];
        for (const v of comp) if (tr.full.fin1.get(v) > tr.full.fin1.get(best)) best = v;
        leaders.add(best);
      }
    }

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">第一遍原图 G（起点 <b>${state.s9Start}</b>）· 标出每个点的发现/完成时间 d/f</div>` +
      `<svg id="s9Svg" class="storyMainSvg" viewBox="0 0 600 340" role="img" aria-label="Kosaraju 第一遍 DFS 图"></svg>` +
      `<div class="miniStripRow">` +
      renderStripHtml('finishStack（右为栈顶）：', sp.finishStack.map(v => `${v}(f=${sp.fin.get(v)})`), sp.finishStack.length - 1, '空') +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">Kosaraju ①：记录完成时间与栈</h2>` +
      `<p class="promptText">在原图 <b>G</b> 上跑一遍标准 DFS，哪个点变黑完成，就压进 <code>finishStack</code>。每个 SCC 里<b>最后完成、最靠栈顶</b>的那个点，就是该团的 <b>Leader</b>。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s9Prev" aria-pressed="false" ${state.s9Step === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn" id="s9Next" aria-pressed="false" ${isEnd ? 'disabled' : ''}>下一步</button>` +
      `<button class="pillBtn" id="s9Auto" aria-pressed="${autoTimer !== null}">${autoTimer !== null ? '暂停' : '自动慢放'}</button>` +
      `<button class="pillBtn" id="s9End" aria-pressed="${isEnd}">直达栈顶结果</button>` +
      `<button class="pillBtn isOrange" id="s9StartBtn" aria-pressed="${state.s9Start === 'E'}">起点：${state.s9Start}（点换 ${state.s9Start === 'A' ? 'E' : 'A'}）</button>` +
      `</div>` +
      `<div class="formulaReveal ${isEnd ? 'isOk' : ''}">${esc(sp.msg)}</div>` +
      (isEnd
        ? `<div class="invStrip"><span>注意：无论从 A 还是 E 出发，源分量 <b>{E,G}</b> 的最高完成时间永远大于 <b>{A,B,D,F}</b>，更大于汇分量 <b>{C}</b>！</span></div>`
        : `<div class="invStrip"><span>点击「起点」切换从 A 或 E 开始（对照课件 p37），验证源分量 Leader 总更靠栈顶。</span></div>`) +
      `</div>` +
      `</div>`;

    const nodeStates = {};
    for (const n of SCC_NODES) {
      const d = sp.disc.get(n.id);
      const f = sp.fin.get(n.id);
      nodeStates[n.id] = {
        color: sp.color.get(n.id),
        focus: sp.activeNode === n.id || leaders.has(n.id),
        topTag: d ? (f ? `${d}/${f}` : `d=${d}`) : '',
        topHot: leaders.has(n.id),
        botTag: leaders.has(n.id) ? 'Leader' : '',
        botHot: leaders.has(n.id)
      };
    }
    drawDirectedGraph($('#s9Svg'), SCC_NODES, SCC_EDGES_G, {
      markerPrefix: 's9',
      edgeStyles: sp.activeEdge ? { [sp.activeEdge]: 'active' } : {},
      nodeStates,
      edgeCurves: { 'A->F': 28, 'F->A': 28, 'E->G': 28, 'G->E': 28, 'A->C': -18, 'D->C': 18 }
    });

    $('#s9Prev').onclick = () => { stopAuto(); if (state.s9Step > 0) state.s9Step--; renderS9(); };
    $('#s9Next').onclick = () => { stopAuto(); if (state.s9Step < tr.steps.length - 1) state.s9Step++; renderS9(); };
    $('#s9End').onclick = () => { stopAuto(); state.s9Step = tr.steps.length - 1; renderS9(); };
    $('#s9StartBtn').onclick = () => {
      stopAuto();
      state.s9Start = state.s9Start === 'A' ? 'E' : 'A';
      state.s9Step = 0;
      ensureS9();
      renderS9();
    };
    $('#s9Auto').onclick = () => {
      if (autoTimer !== null) { stopAuto(); renderS9(); return; }
      if (state.s9Step >= tr.steps.length - 1) state.s9Step = 0;
      autoTimer = setInterval(() => {
        if (state.s9Step < state.s9Trace.steps.length - 1) { state.s9Step++; renderS9(); }
        else { stopAuto(); renderS9(); }
      }, 460);
      renderS9();
    };
  }

  // 屏 10：Kosaraju 慢动作 ②：反转成转置图 Gᵀ 与按栈顶弹出提取 SCC
  function ensureS10() {
    const order = state.s10Start === 'A'
      ? ['A', 'B', 'C', 'D', 'E', 'F', 'G']
      : ['E', 'G', 'A', 'B', 'C', 'D', 'F'];
    const full = runKosarajuTrace(SCC_NODES.map(n => n.id), SCC_EDGES_G, order);
    state.s10Trace = {
      full,
      steps: full.steps.filter(s => s.phase === 2)
    };
    state.s10Step = Math.max(0, Math.min(state.s10Step, state.s10Trace.steps.length - 1));
  }
  function renderS10() {
    if (!state.s10Trace) ensureS10();
    const tr = state.s10Trace;
    const sp = tr.steps[state.s10Step];
    const isEnd = state.s10Step === tr.steps.length - 1;
    const edgesT = transposeEdges(SCC_EDGES_G);
    $('#storyEyebrow').textContent = `阶段三 · Kosaraju 第二遍（转置图 Gᵀ）· 单步 ${state.s10Step + 1}/${tr.steps.length}`;

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">所有边已反转 → 转置图 <b>Gᵀ</b>（灰虚线保留原边方向供对照）</div>` +
      `<svg id="s10Svg" class="storyMainSvg" viewBox="0 0 600 340" role="img" aria-label="Kosaraju 第二遍转置图 Gᵀ"></svg>` +
      `<div class="miniStripRow">` +
      renderStripHtml('待弹 finishStack：', sp.finishStack, sp.finishStack.length - 1, '已全部弹空') +
      renderStripHtml('已提取 SCC：', sp.sccs.map((c, i) => `#${i + 1} {${c.join(',')}}`), sp.sccs.length - 1, '尚未提取') +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">Kosaraju ②：边反转成 G<sup>T</sup>，弹栈成团</h2>` +
      `<p class="promptText">把原图每条边掉个头变成 <b>G<sup>T</sup></b>，再按 <code>finishStack</code> 栈顶顺序弹出：每遇到一个未访问点，在 G<sup>T</sup> 中跑出的整棵 DFS 树，<b>恰好就是一个完整 SCC</b>！</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s10Prev" aria-pressed="false" ${state.s10Step === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn" id="s10Next" aria-pressed="false" ${isEnd ? 'disabled' : ''}>下一步</button>` +
      `<button class="pillBtn" id="s10Auto" aria-pressed="${autoTimer !== null}">${autoTimer !== null ? '暂停' : '自动慢放'}</button>` +
      `<button class="pillBtn" id="s10End" aria-pressed="${isEnd}">直达终点</button>` +
      `<button class="pillBtn isOrange" id="s10StartBtn" aria-pressed="${state.s10Start === 'E'}">起点：${state.s10Start}（换 ${state.s10Start === 'A' ? 'E' : 'A'}）</button>` +
      `</div>` +
      `<div class="formulaReveal ${isEnd ? 'isOk' : ''}">${esc(sp.msg)}</div>` +
      `<div class="invStrip"><span>关键观察：原图跨团边全反指了，所以第二遍从栈顶弹出源分量后，根本走不出本团。</span></div>` +
      `</div>` +
      `</div>`;

    const edgeStyles = {};
    for (const [u, v] of edgesT) {
      const k = `${u}->${v}`;
      if (sp.activeEdge === k) edgeStyles[k] = 'active';
      else if (sp.sccMap.has(u) && sp.sccMap.get(u) === sp.sccMap.get(v)) edgeStyles[k] = 'tree';
    }
    const nodeStates = {};
    for (const n of SCC_NODES) {
      const sccIdx = sp.sccMap.get(n.id);
      const f = sp.fin.get(n.id);
      if (sccIdx !== undefined) {
        const pal = SCC_PALETTE[sccIdx % SCC_PALETTE.length];
        nodeStates[n.id] = {
          fillColor: sp.color.get(n.id) === 'black' ? pal.fill : pal.fill + '45',
          strokeColor: pal.stroke,
          lightText: sp.color.get(n.id) === 'black',
          focus: sp.activeNode === n.id,
          topTag: `SCC#${sccIdx + 1}`,
          botTag: `f=${f}`
        };
      } else {
        nodeStates[n.id] = {
          color: 'white',
          focus: sp.activeNode === n.id,
          topTag: `f=${f}`
        };
      }
    }
    drawDirectedGraph($('#s10Svg'), SCC_NODES, edgesT, {
      markerPrefix: 's10',
      ghostEdges: SCC_EDGES_G,
      edgeStyles,
      nodeStates,
      edgeCurves: { 'A->F': 28, 'F->A': 28, 'E->G': 28, 'G->E': 28, 'C->A': -18, 'C->D': 18 }
    });

    $('#s10Prev').onclick = () => { stopAuto(); if (state.s10Step > 0) state.s10Step--; renderS10(); };
    $('#s10Next').onclick = () => { stopAuto(); if (state.s10Step < tr.steps.length - 1) state.s10Step++; renderS10(); };
    $('#s10End').onclick = () => { stopAuto(); state.s10Step = tr.steps.length - 1; renderS10(); };
    $('#s10StartBtn').onclick = () => {
      stopAuto();
      state.s10Start = state.s10Start === 'A' ? 'E' : 'A';
      state.s10Step = 0;
      ensureS10();
      renderS10();
    };
    $('#s10Auto').onclick = () => {
      if (autoTimer !== null) { stopAuto(); renderS10(); return; }
      if (state.s10Step >= tr.steps.length - 1) state.s10Step = 0;
      autoTimer = setInterval(() => {
        if (state.s10Step < state.s10Trace.steps.length - 1) { state.s10Step++; renderS10(); }
        else { stopAuto(); renderS10(); }
      }, 460);
      renderS10();
    };
  }

  // 屏 11：视觉证明 ①：为什么 Kosaraju 第二遍绝不会跨出当前 SCC？
  function renderS11() {
    const st = state.s11Step;
    $('#storyEyebrow').textContent = '阶段三 · 视觉证明 ①：max f(C₁) > max f(C₂) + 转置边反指 ⇒ 绝不越界！';
    const kRes = runKosarajuTrace(SCC_NODES.map(n => n.id), SCC_EDGES_G, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    const maxF = comp => Math.max(...comp.map(v => kRes.fin1.get(v)));

    const cNodes = [
      { id: 2, members: ['E', 'G'] },
      { id: 0, members: ['A', 'B', 'D', 'F'] },
      { id: 1, members: ['C'] }
    ];
    const fEG = maxF(['E', 'G']);
    const fABDF = maxF(['A', 'B', 'D', 'F']);
    const fC = maxF(['C']);

    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">视觉证明 ①：Kosaraju 第二遍为什么绝不会跨出当前 SCC？</h2>` +
      `<p class="promptText">把原图与转置图都缩点成 DAG，跨团边的方向反转一目了然。</p></div>` +
      `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">` +
      microDotsHtml(st, 3) +
      `<button class="pillBtn" id="s11Prev" aria-pressed="false" ${st === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn isOrange" id="s11Next" aria-pressed="false" ${st === 2 ? 'disabled' : ''}>下一步</button>` +
      `</div>` +
      `</div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz">` +
      `<div class="paneCap">原缩点图 <b>G↓</b>（第一遍 DFS 完成时间对比）</div>` +
      `<svg id="s11Left" viewBox="0 0 460 155" role="img" aria-label="原缩点图 G↓"></svg>` +
      `<svg id="s11Bar" viewBox="0 0 460 95" role="img" aria-label="各分量 Leader 活动区间"></svg>` +
      `</div>` +
      `<div class="leanViz">` +
      `<div class="paneCap">转置缩点图 <b>(G↓)ᵀ</b>（第二遍弹栈顺序：${st >= 1 ? '{E,G} → {A,B,D,F} → {C}' : '边全部反向'}）</div>` +
      `<svg id="s11Right" viewBox="0 0 460 155" role="img" aria-label="转置缩点图"></svg>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}" style="margin-top:8px;">` +
      (st === 0
        ? '<b>① 跨分量完成序定理：</b>原图存在边 <code>C<sub>1</sub> → C<sub>2</sub></code> 时，无论第一遍从谁先进入，源分量 <code>C<sub>1</sub></code> 的最高完成时间必满足 <strong>max f(C<sub>1</sub>) &gt; max f(C<sub>2</sub>)</strong>（本例 {E,G} 的 f=' + fEG + ' &gt; {A,B,D,F} 的 f=' + fABDF + ' &gt; {C} 的 f=' + fC + '）。'
        : st === 1
          ? '<b>② 弹栈先后顺序：</b>因为 finishStack 顶部是完成时间最大的点，所以第二遍必然<strong>先弹出源分量 {E,G}</strong>，再弹中间分量 {A,B,D,F}，最后才弹汇分量 {C}！'
          : '<b>③ 转置图锁死出口：</b>看右图 (G↓)ᵀ——所有跨团边全部反指！从最先弹出的 <code>{E,G}</code> 出发，根本<strong>没有出边</strong>通向未访问的 {A,B,D,F} 或 {C}；而等弹到 <code>{A,B,D,F}</code> 时，{E,G} 早就被标黑提完了！所以每一棵 DFS 树绝不越界！') +
      `</div>` +
      `</div>` +
      `</div>` +
      `</div>`;

    drawCondensationSvg($('#s11Left'), cNodes, [[2, 0], [0, 1], [2, 1]], {
      markerPrefix: 's11l',
      width: 460,
      height: 155,
      paletteOf: cn => SCC_PALETTE[cn.id],
      nodeSubs: { 2: `max f=${fEG}`, 0: `max f=${fABDF}`, 1: `max f=${fC}` },
      hotEdges: st === 0 ? new Set(['2->0', '0->1']) : new Set(),
      hotNodes: st === 1 ? new Set([2]) : new Set()
    });

    drawCondensationSvg($('#s11Right'), cNodes, [[0, 2], [1, 0], [1, 2]], {
      markerPrefix: 's11r',
      width: 460,
      height: 155,
      paletteOf: cn => SCC_PALETTE[cn.id],
      nodeSubs: {
        2: st === 2 ? '① 最先弹 · 无出边!' : '① 最先弹出',
        0: st === 2 ? '② 后弹 · E,G已黑' : '② 次先弹出',
        1: st === 2 ? '③ 最后弹 · 全已黑' : '③ 最后弹出'
      },
      warnEdges: st === 2 ? new Set(['0->2', '1->0', '1->2']) : new Set(),
      hotNodes: st === 2 ? new Set([2]) : new Set()
    });

    // 绘制真实 Phase 1 Leader 区间 [d, f]
    const maxT = Math.max(14, ...kRes.fin1.values());
    const xOf = t => 104 + ((t - 1) / (maxT - 1)) * 316;
    const rows = [
      { label: '{E,G} (Leader E)', pal: SCC_PALETTE[2], comp: ['E', 'G'] },
      { label: '{A,B,D,F} (A)', pal: SCC_PALETTE[0], comp: ['A', 'B', 'D', 'F'] },
      { label: '{C} (C)', pal: SCC_PALETTE[1], comp: ['C'] }
    ];
    let barSvg = `<text x="6" y="13" font-size="11.5" fill="var(--sub)">原图第一遍各 SCC 的活动时间区间 [min d, max f]：</text>`;
    rows.forEach((rw, i) => {
      const d = Math.min(...rw.comp.map(v => kRes.disc1.get(v)));
      const f = Math.max(...rw.comp.map(v => kRes.fin1.get(v)));
      const y = 26 + i * 22;
      const x1 = xOf(d), x2 = xOf(f);
      barSvg += `<text x="6" y="${y + 10}" font-size="11.2" font-family="Consolas,sans-serif" font-weight="700" fill="${rw.pal.text}">${rw.label}</text>` +
        `<line x1="${x1.toFixed(1)}" y1="${y + 6}" x2="${x2.toFixed(1)}" y2="${y + 6}" stroke="${rw.pal.stroke}" stroke-width="5.5" stroke-linecap="round"/>` +
        `<text x="${(x2 + 6).toFixed(1)}" y="${y + 10}" font-size="11" fill="var(--sub)">[${d},${f}]</text>`;
    });
    $('#s11Bar').innerHTML = barSvg;

    $('#s11Prev').onclick = () => { if (state.s11Step > 0) state.s11Step--; renderS11(); };
    $('#s11Next').onclick = () => { if (state.s11Step < 2) state.s11Step++; renderS11(); };
  }

  // 屏 12：Tarjan 慢动作：单遍 DFS 的 index、lowlink 与栈 S
  function ensureS12() {
    const ids = SCC_NODES.map(n => n.id);
    if (state.s12Mode === 'slide48') {
      state.s12Trace = runTarjanTrace(ids, SCC_EDGES_G, ['A', 'B', 'C', 'D', 'F', 'E', 'G']);
    } else {
      state.s12Trace = runTarjanTrace(ids, SCC_EDGES_TARJAN_SLIDE, ['A', 'D', 'B', 'G', 'E', 'F', 'C']);
    }
    state.s12Step = Math.max(0, Math.min(state.s12Step, state.s12Trace.steps.length - 1));
  }
  function renderS12() {
    if (!state.s12Trace) ensureS12();
    const tr = state.s12Trace;
    const sp = tr.steps[state.s12Step];
    const isEnd = state.s12Step === tr.steps.length - 1;
    const edges = state.s12Mode === 'slide48' ? SCC_EDGES_G : SCC_EDGES_TARJAN_SLIDE;
    const firstCrossIdx = tr.steps.findIndex(s => s.ignoredCross);
    $('#storyEyebrow').textContent = `阶段三 · Tarjan 单遍 DFS（${state.s12Mode === 'slide48' ? 'p48 原图 G · 含横叉边忽略' : 'p47 课件图 · 序 ADBGEF, C'}）· 单步 ${state.s12Step + 1}/${tr.steps.length}`;

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz">` +
      `<div class="paneCap">顶点标注 <b>idx / low</b> · 灰圈=在栈中(onStack=true) · 实色=已弹栈成团</div>` +
      `<svg id="s12Svg" class="storyMainSvg" viewBox="0 0 600 340" role="img" aria-label="Tarjan 单遍 DFS 图"></svg>` +
      `<div class="miniStripRow">` +
      renderStripHtml('Tarjan 栈 S：', sp.stack.map(v => `${v}(${sp.indexMap.get(v)}/${sp.lowlinkMap.get(v)})`), sp.stack.length - 1, '空') +
      renderStripHtml('已弹出 SCC：', sp.sccs.map((c, i) => `#${i + 1} {${c.join(',')}}`), sp.sccs.length - 1, '尚未弹出') +
      `</div>` +
      `</div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">Tarjan 慢动作：单遍 DFS 抓 SCC</h2>` +
      `<p class="promptText">不用建转置图，一遍 DFS 就能同时搞定。<b>头号易错点</b>：碰到邻接点 <code>w</code> 已经出栈（<code>onStack=false</code>），说明它属于别的已完成团，<b>必须忽略</b>，不能拉低 <code>lowlink</code>！</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" id="s12Prev" aria-pressed="false" ${state.s12Step === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn" id="s12Next" aria-pressed="false" ${isEnd ? 'disabled' : ''}>下一步</button>` +
      `<button class="pillBtn" id="s12Auto" aria-pressed="${autoTimer !== null}">${autoTimer !== null ? '暂停' : '自动慢放'}</button>` +
      (firstCrossIdx >= 0 ? `<button class="pillBtn isOrange" id="s12Cross" aria-pressed="${state.s12Step === firstCrossIdx}">跳至横叉忽略</button>` : '') +
      `<button class="pillBtn" id="s12End" aria-pressed="${isEnd}">终点</button>` +
      `<button class="pillBtn" id="s12ModeBtn" aria-pressed="${state.s12Mode === 'slide47'}">${state.s12Mode === 'slide48' ? '切 p47 图' : '切 p48 图'}</button>` +
      `</div>` +
      `<div class="formulaReveal ${sp.ignoredCross ? 'isWarn' : sp.poppedComp ? 'isOk' : ''}">${esc(sp.msg)}</div>` +
      renderAlgoTrace([
        '1. index = 1; S = []',
        '2. v.index = v.lowlink = index++; 压栈; onStack[v]=true',
        '3. w 未访问：递归 strongconnect(w)',
        '4.   v.lowlink = min(v.lowlink, w.lowlink)',
        '5. else if (onStack[w]): v.lowlink = min(v.lowlink, w.index)',
        '6. else: /* w 已出栈，跨团横叉边，忽略！ */',
        '7. 若 v.lowlink == v.index：弹栈至 v 成一个 SCC'
      ], sp.traceLine) +
      `</div>` +
      `</div>`;

    const edgeStyles = {};
    const edgeLabels = {};
    for (const [u, v] of edges) {
      const k = `${u}->${v}`;
      if (sp.activeEdge === k) edgeStyles[k] = sp.ignoredCross ? 'cross' : 'active';
      else if (sp.edgeKinds.has(k)) edgeStyles[k] = sp.edgeKinds.get(k);
      if (sp.edgeKinds.get(k) === 'back') edgeLabels[k] = '回';
      else if (sp.edgeKinds.get(k) === 'cross') edgeLabels[k] = '忽略';
    }
    const nodeStates = {};
    for (const n of SCC_NODES) {
      const idx = sp.indexMap.get(n.id);
      const low = sp.lowlinkMap.get(n.id);
      const sccIdx = sp.sccMap.get(n.id);
      if (sccIdx !== undefined) {
        const pal = SCC_PALETTE[sccIdx % SCC_PALETTE.length];
        nodeStates[n.id] = {
          fillColor: pal.fill,
          strokeColor: pal.stroke,
          lightText: true,
          focus: sp.activeNode === n.id,
          topTag: `${idx}/${low}`,
          botTag: `SCC#${sccIdx + 1}`
        };
      } else {
        nodeStates[n.id] = {
          color: sp.onStack.has(n.id) ? 'gray' : 'white',
          focus: sp.activeNode === n.id,
          topTag: idx !== undefined ? `${idx}/${low}` : '',
          topHot: idx !== undefined && low < idx
        };
      }
    }
    drawDirectedGraph($('#s12Svg'), SCC_NODES, edges, {
      markerPrefix: 's12',
      edgeStyles,
      edgeLabels,
      nodeStates,
      edgeCurves: { 'A->F': 28, 'F->A': 28, 'E->G': 28, 'G->E': 28, 'A->C': -18, 'D->C': 18, 'C->A': -18, 'C->D': 18 }
    });

    $('#s12Prev').onclick = () => { stopAuto(); if (state.s12Step > 0) state.s12Step--; renderS12(); };
    $('#s12Next').onclick = () => { stopAuto(); if (state.s12Step < tr.steps.length - 1) state.s12Step++; renderS12(); };
    $('#s12End').onclick = () => { stopAuto(); state.s12Step = tr.steps.length - 1; renderS12(); };
    const crossBtn = $('#s12Cross');
    if (crossBtn) crossBtn.onclick = () => { stopAuto(); state.s12Step = firstCrossIdx; renderS12(); };
    $('#s12ModeBtn').onclick = () => {
      stopAuto();
      state.s12Mode = state.s12Mode === 'slide48' ? 'slide47' : 'slide48';
      state.s12Step = 0;
      ensureS12();
      renderS12();
    };
    $('#s12Auto').onclick = () => {
      if (autoTimer !== null) { stopAuto(); renderS12(); return; }
      if (state.s12Step >= tr.steps.length - 1) state.s12Step = 0;
      autoTimer = setInterval(() => {
        if (state.s12Step < state.s12Trace.steps.length - 1) { state.s12Step++; renderS12(); }
        else { stopAuto(); renderS12(); }
      }, 460);
      renderS12();
    };
  }

  // 屏 13：视觉证明 ②：为什么 lowlink == index 恰是 SCC 的根（Leader）？
  function renderS13() {
    const st = state.s13Step;
    $('#storyEyebrow').textContent = '阶段三 · 视觉证明 ②：非根点必能借栈内回边把 lowlink 拉小，只有根点封顶弹栈';

    mount.innerHTML =
      `<div class="leanStage isDual">` +
      `<div class="dualHead">` +
      `<div><h2 class="storyTitle">视觉证明 ②：为什么 lowlink == index 恰是 SCC 的根？</h2>` +
      `<p class="promptText">把一个 SCC 放进 DFS 树里看：最先被进入的那个点是唯一的根（Leader）。</p></div>` +
      `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">` +
      microDotsHtml(st, 3) +
      `<button class="pillBtn" id="s13Prev" aria-pressed="false" ${st === 0 ? 'disabled' : ''}>上一步</button>` +
      `<button class="pillBtn isOrange" id="s13Next" aria-pressed="false" ${st === 2 ? 'disabled' : ''}>下一步</button>` +
      `</div>` +
      `</div>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz">` +
      `<div class="paneCap">非根点 <b>B / D / F</b>：必有路径绕回更早祖先</div>` +
      `<svg id="s13Left" viewBox="0 0 420 225" role="img" aria-label="非根点 lowlink 小于 index 示意"></svg>` +
      `</div>` +
      `<div class="leanViz">` +
      `<div class="paneCap">根点（Leader）<b>A</b>：无路跳到比自己更早的点</div>` +
      `<svg id="s13Right" viewBox="0 0 420 225" role="img" aria-label="根点 lowlink 等于 index 弹栈示意"></svg>` +
      `</div>` +
      `</div>` +
      `<div class="formulaReveal ${st === 2 ? 'isOk' : ''}">` +
      (st === 0
        ? '<b>① lowlink 的直白含义：</b>站在点 <code>u</code>，从自己整棵 DFS 子树出发，最多借用一条<b>仍在栈中</b>的回边或同团横叉边，能摸到的最小发现号 <code>index</code>。'
        : st === 1
          ? '<b>② 非根点绝不会提前弹栈：</b>若 <code>u</code> 不是本团最先进入的点（如 B, D, F），因为 <code>u</code> 与根 <code>A</code> 双向可达，<code>u</code> 的子树里必然有边连回仍在栈中、编号比 <code>u</code> 更小的祖先！回溯后必有 <strong>u.lowlink &lt; u.index</strong>，乖乖留在栈里。'
          : '<b>③ 唯独根点封顶成团：</b>若根点 <code>A</code> 也能跳到更早且还在栈中的点 <code>X</code>，那 <code>X</code> 与 <code>A</code> 就双向可达，它们本该合为同一个 SCC！所以只有 <code>A</code> 满足 <strong>A.lowlink == A.index</strong>；此时栈顶直到 <code>A</code> 恰好就是整个 SCC 全部成员！') +
      `</div>` +
      `</div>`;

    const nodesL = [
      { id: 'A', x: 210, y: 50, label: 'A' },
      { id: 'B', x: 130, y: 122, label: 'B' },
      { id: 'D', x: 210, y: 185, label: 'D' },
      { id: 'F', x: 300, y: 122, label: 'F' }
    ];
    const edgesL = [['A', 'B'], ['B', 'D'], ['D', 'A'], ['A', 'F'], ['F', 'A']];
    drawDirectedGraph($('#s13Left'), nodesL, edgesL, {
      markerPrefix: 's13l',
      nodeRadius: 21,
      edgeStyles: {
        'A->B': 'tree', 'B->D': 'tree', 'A->F': 'tree',
        'D->A': st >= 1 ? 'back' : 'base',
        'F->A': st >= 1 ? 'back' : 'base'
      },
      edgeCurves: { 'D->A': 26, 'F->A': -54, 'A->F': -18 },
      edgeLabels: st >= 1 ? { 'D->A': 'D 回 A (low=1)', 'F->A': 'F 回 A (low=1)' } : {},
      nodeStates: {
        'A': { color: 'gray', topTag: 'idx=1 low=1' },
        'B': { color: 'gray', focus: st === 1, topTag: st >= 1 ? 'idx=2 low=1' : 'idx=2 low=2', topHot: st >= 1 },
        'D': { color: 'gray', focus: st === 1, botTag: st >= 1 ? 'idx=3 low=1' : 'idx=3 low=3', botHot: st >= 1 },
        'F': { color: 'gray', focus: st === 1, botTag: st >= 1 ? 'idx=4 low=1' : 'idx=4 low=4', botHot: st >= 1 }
      }
    });

    const nodesR = [
      { id: 'X', x: 96, y: 54, label: 'X' },
      { id: 'A', x: 248, y: 106, label: 'A' },
      { id: 'B', x: 192, y: 180, label: 'B' },
      { id: 'D', x: 306, y: 180, label: 'D' }
    ];
    const edgesR = [['X', 'A'], ['A', 'B'], ['B', 'D'], ['D', 'A']];
    drawDirectedGraph($('#s13Right'), nodesR, edgesR, {
      markerPrefix: 's13r',
      nodeRadius: 21,
      hulls: st === 2 ? [{ d: 'M144 96C144 26 356 26 356 196C356 232 144 232 144 196Z', fill: '#D97757', stroke: '#B85D3E' }] : [],
      edgeStyles: { 'X->A': 'cross', 'A->B': 'tree', 'B->D': 'tree', 'D->A': 'back' },
      edgeLabels: { 'X->A': '单向' },
      nodeStates: {
        'X': { color: 'white', topTag: '更早点 (无回边)' },
        'A': { crit: st === 2, focus: st === 2, topTag: st === 2 ? 'low=idx=2 弹栈!' : 'idx=2 low=2', topHot: st === 2 },
        'B': { fillColor: st === 2 ? '#D97757' : '', strokeColor: '#B85D3E', lightText: st === 2, botTag: st === 2 ? '随 A 弹栈' : 'idx=3 low=2' },
        'D': { fillColor: st === 2 ? '#D97757' : '', strokeColor: '#B85D3E', lightText: st === 2, botTag: st === 2 ? '随 A 弹栈' : 'idx=4 low=2' }
      }
    });

    $('#s13Prev').onclick = () => { if (state.s13Step > 0) state.s13Step--; renderS13(); };
    $('#s13Next').onclick = () => { if (state.s13Step < 2) state.s13Step++; renderS13(); };
  }

  // 屏 14：全景收口 + 真实规模 O(V+E) 实测（InkKit.ZoomChart）
  let benchCache = null;
  function getBenchData() {
    if (benchCache) return benchCache;
    // 可复现伪随机数生成器（确定性结果）
    let seed = 20261227;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    const sizes = [20, 40, 60, 100, 140, 200, 280, 340, 400];
    const points = [];
    for (const V of sizes) {
      const ids = Array.from({ length: V }, (_, i) => i);
      const edges = [];
      const seen = new Set();
      // 先造几条小环保证有非平凡 SCC，再加稀疏随机边使 E ≈ 2.5 V
      for (let i = 0; i < V; i++) {
        const nxt = (i + 1) % Math.max(2, (i % 7 === 6 ? i - 3 : i + 2));
        if (nxt !== i && nxt >= 0 && nxt < V) {
          const k = `${i}->${nxt}`;
          if (!seen.has(k)) { seen.add(k); edges.push([i, nxt]); }
        }
      }
      const targetE = Math.round(V * 2.5);
      let guard = 0;
      while (edges.length < targetE && guard < targetE * 5) {
        guard++;
        const u = Math.floor(rand() * V);
        const v = Math.floor(rand() * V);
        if (u === v) continue;
        const k = `${u}->${v}`;
        if (!seen.has(k)) { seen.add(k); edges.push([u, v]); }
      }
      const E = edges.length;

      // 真实执行三种算法统计点访问 + 边检查操作步数
      const adj = buildAdj(ids, edges);
      // 1) Kahn 拓扑步数（出队 + 扫出边）
      let kahnOps = 0;
      const inD = new Int32Array(V);
      for (const [, v] of edges) { inD[v]++; kahnOps++; }
      const q = [];
      for (let i = 0; i < V; i++) { kahnOps++; if (inD[i] === 0) q.push(i); }
      let qi = 0;
      while (qi < q.length) {
        const u = q[qi++];
        for (const w of adj.get(u)) { kahnOps++; if (--inD[w] === 0) q.push(w); }
      }

      // 2) Kosaraju 两遍 DFS 实测步数（不含 trace 对象开销）
      let kosaOps = 0;
      const vis1 = new Uint8Array(V);
      const st1 = [];
      const dfs1 = u => {
        vis1[u] = 1; kosaOps++;
        for (const w of adj.get(u)) { kosaOps++; if (!vis1[w]) dfs1(w); }
        st1.push(u);
      };
      for (let i = 0; i < V; i++) if (!vis1[i]) dfs1(i);
      const adjT = buildAdj(ids, transposeEdges(edges));
      const vis2 = new Uint8Array(V);
      const dfs2 = u => {
        vis2[u] = 1; kosaOps++;
        for (const w of adjT.get(u)) { kosaOps++; if (!vis2[w]) dfs2(w); }
      };
      for (let i = st1.length - 1; i >= 0; i--) if (!vis2[st1[i]]) dfs2(st1[i]);

      // 3) Tarjan 单遍 DFS 实测步数
      let tarjOps = 0, idx = 1;
      const d = new Int32Array(V), low = new Int32Array(V), onS = new Uint8Array(V), stk = [];
      const sc = u => {
        d[u] = low[u] = idx++; stk.push(u); onS[u] = 1; tarjOps++;
        for (const w of adj.get(u)) {
          tarjOps++;
          if (!d[w]) { sc(w); if (low[w] < low[u]) low[u] = low[w]; }
          else if (onS[w] && d[w] < low[u]) low[u] = d[w];
        }
        if (low[u] === d[u]) { while (true) { const x = stk.pop(); onS[x] = 0; if (x === u) break; } }
      };
      for (let i = 0; i < V; i++) if (!d[i]) sc(i);

      points.push({
        V, E,
        theory: 2 * (V + E),
        kahnOps,
        kosaOps,
        tarjOps
      });
    }
    benchCache = points;
    return points;
  }

  function renderS14() {
    const allPts = getBenchData();
    const lim = state.s14Limit;
    const pts = allPts.filter(p => p.V <= lim);
    const maxY = Math.max(20, ...pts.map(p => Math.max(p.kosaOps, p.theory, p.tarjOps)));
    $('#storyEyebrow').textContent = '全站 12 讲收官！切档位至 V=400，看 Kosaraju（2(V+E)）与 Tarjan（V+E）两条严格直线展开';

    if (!$('#s14ChartWrap')) {
      mount.innerHTML =
        `<div class="leanStage isDual">` +
        `<div class="dualHead">` +
        `<div><h2 class="storyTitle">三大 DFS 应用全景收口 + 真实规模 O(V+E) 实测</h2>` +
        `<p class="promptText">在随机稀疏有向图（E ≈ 2.5V）上实测点+边访问步数：Kosaraju 两遍（黑线 = 2(V+E)）与 Tarjan 单遍（橘线 = V+E）均严格线性，单遍常数正好减半。</p></div>` +
        `<div class="trials" id="s14Tiers">` +
        `<button data-v="100" aria-pressed="false">V=100</button>` +
        `<button data-v="200" aria-pressed="true">V=200</button>` +
        `<button data-v="400" aria-pressed="false">V=400</button>` +
        `</div></div>` +
        `<div class="expKey"><span class="keyLine">Kosaraju 实测（两遍 DFS ≈ 2(V+E)）</span><span class="keyLine orange">Tarjan 实测（单遍 DFS ≈ V+E）</span></div>` +
        `<div class="graph" id="s14ChartWrap" style="height:118px;"><svg></svg><div class="graphTip" hidden></div></div>` +
        `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
        `<div class="cleanTableWrap" style="margin:2px 0;"><table class="cleanTable" style="font-size:13.4px;">` +
        `<thead><tr><th style="padding:5px 8px;">算法应用</th><th style="padding:5px 8px;">核心改动</th><th style="padding:5px 8px;">遍数</th><th style="padding:5px 8px;">时间 / 空间</th><th style="padding:5px 8px;">典型用途</th></tr></thead>` +
        `<tbody>` +
        `<tr><td style="padding:4px 8px;"><b>DFS 逆拓扑</b></td><td style="padding:4px 8px;">Postorder 记完成序 + 灰点判环</td><td style="padding:4px 8px;">1</td><td style="padding:4px 8px;">O(V+E) / O(V)</td><td style="padding:4px 8px;">依赖排序、判环</td></tr>` +
        `<tr><td style="padding:4px 8px;"><b>Kahn 拓扑</b></td><td style="padding:4px 8px;">入度 0 入队剥边 + 计数判环</td><td style="padding:4px 8px;">1</td><td style="padding:4px 8px;">O(V+E) / O(V)</td><td style="padding:4px 8px;">字典序拓扑、任务调度</td></tr>` +
        `<tr><td style="padding:4px 8px;"><b>AOE 关键路径</b></td><td style="padding:4px 8px;">est=max eft 正推 + lst/slack 反推</td><td style="padding:4px 8px;">2</td><td style="padding:4px 8px;">O(V+E) / O(V)</td><td style="padding:4px 8px;">最短工期、找瓶颈任务</td></tr>` +
        `<tr><td style="padding:4px 8px;"><b>Kosaraju SCC</b></td><td style="padding:4px 8px;">原图 finishStack → Gᵀ 弹栈提取</td><td style="padding:4px 8px;">2</td><td class="hi" style="padding:4px 8px;">O(V+E) / O(V+E)</td><td style="padding:4px 8px;">直观好证明、缩点 DAG</td></tr>` +
        `<tr><td style="padding:4px 8px;"><b>Tarjan SCC</b></td><td style="padding:4px 8px;">idx/lowlink + onStack 栈顶弹团</td><td class="hi" style="padding:4px 8px;">1</td><td class="hi" style="padding:4px 8px;">O(V+E) / O(V)</td><td style="padding:4px 8px;">工程首选、2-SAT 求解</td></tr>` +
        `</tbody></table></div>` +
        `</div>`;
      activeChart = new global.InkKit.ZoomChart($('#s14ChartWrap'));
      mount.querySelectorAll('[data-v]').forEach(b => {
        b.onclick = () => { state.s14Limit = Number(b.dataset.v); renderS14(); };
      });
    }

    mount.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === lim)));
    activeChart.render({
      mode: 'scale',
      xMin: 0, xMax: lim, yMax: maxY * 1.12,
      xLabel: '有向图顶点数 V（稀疏随机图，E ≈ 2.5V）',
      series: pts.map(p => ({
        x: p.V,
        actual: p.kosaOps,
        amort: p.tarjOps,
        tipHtml: `V=${p.V}, E=${p.E} · 理论 2(V+E)=<b>${p.theory}</b> · Kosaraju <b>${p.kosaOps}</b> · Tarjan <b>${p.tarjOps}</b> · Kahn <b>${p.kahnOps}</b>`
      }))
    });
  }

  const SCREEN_RENDERERS = [
    renderS1, renderS2, renderS3, renderS4,
    renderS5, renderS6, renderS7,
    renderS8, renderS9, renderS10, renderS11, renderS12, renderS13, renderS14
  ];

  /* ========================================================================
     五、三模式自由沙盒 + 5 项严格图论审计
     ======================================================================== */
  function renderSandbox() {
    $('#sbModeTabs').querySelectorAll('button').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.sb === sb.tab));
    });
    if (sb.tab === 'topo') renderSbTopo();
    else if (sb.tab === 'crit') renderSbCrit();
    else renderSbScc();
  }

  /* ---- 模式 ①：拓扑排序实验室 ---- */
  function renderSbTopo() {
    const ids = sb.topoNodes.map(n => n.id);
    const dfsRes = runDfsTopoTrace(ids, sb.topoEdges, ids);
    const kahnRes = runKahnTopoTrace(ids, sb.topoEdges);
    const optHtml = ids.map(id => `<option value="${id}">${id}</option>`).join('');

    $('#sbRightMeta').textContent = `当前图：${ids.length} 点 · ${sb.topoEdges.length} 边 · ${dfsRes.hasCycle ? '有环' : '无环 DAG'}`;

    $('#sbWorkspace').innerHTML =
      `<div class="sbTools">` +
      `<button class="pillBtn" id="sbTopoMorning" aria-pressed="${sb.topoPreset === 'morning'}">早晨任务图(9点)</button>` +
      `<button class="pillBtn" id="sbTopoSmall" aria-pressed="${sb.topoPreset === 'small6'}">6点示例图</button>` +
      `<span style="color:var(--line)">|</span>` +
      `<label>起点 <select id="sbTopoU">${optHtml}</select></label>` +
      `<label>终点 <select id="sbTopoV">${optHtml}</select></label>` +
      `<button class="sketchBtn" id="sbTopoAdd">添加有向边</button>` +
      `<button class="sketchBtn" id="sbTopoAddCycle">加环边</button>` +
      `<button class="back" id="sbTopoReset">重置</button>` +
      `</div>` +
      `<p class="sbMsg ${sb.topoErr ? 'err' : ''}">${esc(sb.topoMsg || '增删任意有向边，对照 DFS 后序逆拓扑与 Kahn 入度队列法。')}</p>` +
      `<div class="dualCanvas">` +
      `<div class="leanViz"><div class="paneCap"><b>DFS 后序逆拓扑</b> · ${dfsRes.hasCycle ? '<b class="hi">撞上回边成环</b>' : '合法 DAG'}</div>` +
      `<svg id="sbTopoDfsSvg" viewBox="0 0 620 340"></svg>` +
      `<div class="formulaReveal ${dfsRes.hasCycle ? 'isWarn' : 'isOk'}">${dfsRes.hasCycle ? `环路径：${esc(dfsRes.cycleNodes.join(' → '))}` : `拓扑序：[${esc(dfsRes.topoOrder.join(', '))}]`}</div></div>` +
      `<div class="leanViz"><div class="paneCap"><b>Kahn 入度队列</b> · ${kahnRes.hasCycle ? `<b class="hi">卡死剩 ${kahnRes.stuckNodes.length} 点</b>` : '全部出队'}</div>` +
      `<svg id="sbTopoKahnSvg" viewBox="0 0 620 340"></svg>` +
      `<div class="formulaReveal ${kahnRes.hasCycle ? 'isWarn' : 'isOk'}">${kahnRes.hasCycle ? `未输出点：[${esc(kahnRes.stuckNodes.join(', '))}]（入度全 ≥ 1）` : `拓扑序：[${esc(kahnRes.topoOrder.join(', '))}]`}</div></div>` +
      `</div>` +
      `<div class="edgeChipList">${sb.topoEdges.map(([u, v], i) => `<span class="edgeChip">${u}→${v}<button data-del-topo="${i}" title="删除">×</button></span>`).join('') || '<span style="color:var(--sub);">无边</span>'}</div>`;

    if (ids.includes(sb.topoFrom)) $('#sbTopoU').value = String(sb.topoFrom);
    if (ids.includes(sb.topoTo)) $('#sbTopoV').value = String(sb.topoTo);

    const last = dfsRes.steps[dfsRes.steps.length - 1];
    const dfsES = {}, dfsNS = {}, kahnES = {}, kahnNS = {};
    for (const [u, v] of sb.topoEdges) {
      const k = `${u}->${v}`;
      if (dfsRes.cycleEdge && dfsRes.cycleEdge[0] === u && dfsRes.cycleEdge[1] === v) dfsES[k] = 'back';
      else if (last.edgeKinds.has(k)) dfsES[k] = last.edgeKinds.get(k);
      kahnES[k] = (kahnRes.hasCycle && kahnRes.stuckNodes.includes(u) && kahnRes.stuckNodes.includes(v)) ? 'back' : 'tree';
    }
    for (const id of ids) {
      const pD = dfsRes.topoOrder.indexOf(id);
      dfsNS[id] = {
        color: dfsRes.cycleNodes.includes(id) ? 'gray' : 'white',
        topTag: dfsRes.hasCycle ? (dfsRes.cycleNodes.includes(id) ? '环上' : '') : `#${pD + 1}`,
        topHot: true
      };
      const pK = kahnRes.topoOrder.indexOf(id);
      const stuck = kahnRes.stuckNodes.includes(id);
      kahnNS[id] = { color: stuck ? 'gray' : 'white', topTag: stuck ? '入度≥1' : `#${pK + 1}`, topHot: stuck };
    }
    drawDirectedGraph($('#sbTopoDfsSvg'), sb.topoNodes, sb.topoEdges, { markerPrefix: 'sbt1', nodeRadius: 19, edgeStyles: dfsES, nodeStates: dfsNS, edgeCurves: { '4->9': -56, '6->1': -48 } });
    drawDirectedGraph($('#sbTopoKahnSvg'), sb.topoNodes, sb.topoEdges, { markerPrefix: 'sbt2', nodeRadius: 19, edgeStyles: kahnES, nodeStates: kahnNS, edgeCurves: { '4->9': -56, '6->1': -48 } });

    $('#sbTopoMorning').onclick = () => {
      sb.topoPreset = 'morning';
      sb.topoNodes = MORNING_TASKS.map(t => ({ id: t.id, x: t.x, y: t.y, label: String(t.id) }));
      sb.topoEdges = DAG_EXEC_EDGES.map(e => [...e]);
      sb.topoFrom = 4; sb.topoTo = 9; sb.topoMsg = '已载入 9 点早晨任务图。'; sb.topoErr = false;
      renderSbTopo();
    };
    $('#sbTopoSmall').onclick = () => {
      sb.topoPreset = 'small6';
      sb.topoNodes = SMALL6_NODES.map(n => ({ ...n }));
      sb.topoEdges = SMALL6_EDGES.map(e => [...e]);
      sb.topoFrom = 6; sb.topoTo = 1; sb.topoMsg = '已载入 6 点示例图。'; sb.topoErr = false;
      renderSbTopo();
    };
    $('#sbTopoAdd').onclick = () => {
      const u = Number($('#sbTopoU').value);
      const v = Number($('#sbTopoV').value);
      sb.topoFrom = u; sb.topoTo = v;
      const chk = validateEdge(u, v, ids, sb.topoEdges);
      if (!chk.ok) { sb.topoMsg = chk.err; sb.topoErr = true; renderSbTopo(); return; }
      sb.topoEdges.push([u, v]);
      sb.topoMsg = `已添加边 ${u} → ${v}。`; sb.topoErr = false;
      renderSbTopo();
    };
    $('#sbTopoAddCycle').onclick = () => {
      const ce = sb.topoPreset === 'morning' ? [4, 9] : [6, 1];
      if (!sb.topoEdges.some(([a, b]) => a === ce[0] && b === ce[1])) sb.topoEdges.push(ce);
      sb.topoMsg = `已注入环边 ${ce[0]} → ${ce[1]}，两种算法同步报有环！`; sb.topoErr = false;
      renderSbTopo();
    };
    $('#sbTopoReset').onclick = () => {
      sb.topoEdges = (sb.topoPreset === 'morning' ? DAG_EXEC_EDGES : SMALL6_EDGES).map(e => [...e]);
      sb.topoMsg = '已恢复当前预设图默认边集。'; sb.topoErr = false;
      renderSbTopo();
    };
    $('#sbWorkspace').querySelectorAll('[data-del-topo]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.delTopo);
        const [u, v] = sb.topoEdges[idx];
        sb.topoEdges.splice(idx, 1);
        sb.topoMsg = `已删除边 ${u} → ${v}。`; sb.topoErr = false;
        renderSbTopo();
      };
    });

    // 5 项拓扑排序审计
    const agree = dfsRes.hasCycle === kahnRes.hasCycle;
    const noSelfOrDup = sb.topoEdges.every(([u, v], i) => u !== v && sb.topoEdges.findIndex(([a, b]) => a === u && b === v) === i);
    let dfsValid = false, kahnValid = false;
    if (!dfsRes.hasCycle) {
      const posD = new Map(dfsRes.topoOrder.map((v, i) => [v, i]));
      const posK = new Map(kahnRes.topoOrder.map((v, i) => [v, i]));
      dfsValid = sb.topoEdges.every(([u, v]) => posD.get(u) < posD.get(v));
      kahnValid = sb.topoEdges.every(([u, v]) => posK.get(u) < posK.get(v));
    } else {
      const c = dfsRes.cycleNodes;
      dfsValid = c.length >= 2 && c[0] === c[c.length - 1] && c.slice(0, -1).every((x, i) => sb.topoEdges.some(([a, b]) => a === x && b === c[i + 1]));
      const stuckSet = new Set(kahnRes.stuckNodes);
      kahnValid = kahnRes.stuckNodes.length > 0 && kahnRes.stuckNodes.every(v => sb.topoEdges.some(([a, b]) => b === v && stuckSet.has(a)));
    }
    $('#auditNote').textContent = '当前审计对象：沙盒 ① 拓扑排序实验室（DFS 逆拓扑 vs Kahn 入度队列）。';
    global.InkKit.renderAudit($('#auditBook'), [
      { name: '1. 双算法判环结论一致', ok: agree, detail: agree ? (dfsRes.hasCycle ? '一致判定存在有向环' : '一致判定为无环 DAG') : '判定冲突' },
      { name: '2. 简单有向图合法性', ok: noSelfOrDup, detail: `${ids.length} 个顶点，${sb.topoEdges.length} 条边无自环无重边` },
      { name: dfsRes.hasCycle ? '3. DFS 捕获环路径核验' : '3. DFS 拓扑序全边前驱核验', ok: dfsValid, detail: dfsRes.hasCycle ? `环 ${dfsRes.cycleNodes.join(' → ')} 每条边均真实存在` : `全部 ${sb.topoEdges.length} 条边满足 pos(u) < pos(v)` },
      { name: kahnRes.hasCycle ? '4. Kahn 卡死集合入度核验' : '4. Kahn 拓扑序全边前驱核验', ok: kahnValid, detail: kahnRes.hasCycle ? `剩余 ${kahnRes.stuckNodes.length} 点在残余子图中入度全 ≥ 1` : `全部 ${sb.topoEdges.length} 条边满足 pos(u) < pos(v)` },
      { name: '5. DAG ⇔ 存在拓扑序闭环', ok: agree && dfsValid && kahnValid, detail: dfsRes.hasCycle ? '有环 ⇒ 不存在拓扑序' : '无环 ⇒ 两种构造法均产出合法拓扑序' }
    ]);
  }

  /* ---- 模式 ②：关键路径实验室 ---- */
  function renderSbCrit() {
    const tasks = MORNING_TASKS.map(t => ({ ...t, duration: sb.critDurs.get(t.id) ?? t.duration }));
    const taskMap = new Map(tasks.map(t => [t.id, t]));
    const res = runCriticalPath(tasks, DAG_DEP_EDGES, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    $('#sbRightMeta').textContent = `总工期：${fmtOneDec(res.projectDuration)} · 关键任务数：${res.criticalNodes.size}`;

    $('#sbWorkspace').innerHTML =
      `<div class="sbTools">` +
      `<button class="sketchBtn" id="sbCritDef">恢复课件默认 16.0</button>` +
      `<button class="sketchBtn" id="sbCritShift">coffee = 10 切换主链</button>` +
      `<button class="sketchBtn" id="sbCritTie">coffee = 9 双关键路径</button>` +
      `</div>` +
      `<p class="sbMsg ${sb.critErr ? 'err' : ''}">${esc(sb.critMsg || '输入任意任务耗时（0 ~ 20 有限数值，回车或失焦生效），实时校验 5 项工期不变式。')}</p>` +
      `<div class="taskEditGrid">` +
      tasks.map(t => `<div class="taskEditItem ${res.criticalNodes.has(t.id) ? 'isCritRow' : ''}">` +
        `<span><b>${t.id}</b> ${esc(t.name)} <small style="color:var(--sub);">(s=${fmtNum(res.slack.get(t.id))})</small></span>` +
        `<input type="text" data-dur-id="${t.id}" value="${fmtNum(t.duration)}" aria-label="${esc(t.name)} 耗时">` +
        `</div>`).join('') +
      `</div>` +
      `<div class="leanViz"><svg id="sbCritSvg" viewBox="0 0 640 382" style="max-width:650px;"></svg></div>` +
      `<div class="mobScrollHint">← 左右滑动查看完整表格 →</div>` +
      `<div class="compactTableWrap"><table class="compactTable">` +
      `<thead><tr><th>任务</th><th>dur</th><th>est</th><th>eft</th><th>lst</th><th>lft</th><th>slack</th><th>critDep</th><th>状态</th></tr></thead>` +
      `<tbody>` +
      tasks.map(t => {
        const isC = res.criticalNodes.has(t.id);
        const cd = res.critDep.get(t.id);
        return `<tr class="${isC ? 'isCrit' : ''}"><td>${t.id} ${esc(t.name)} (${esc(t.zh)})</td><td>${fmtNum(t.duration)}</td><td>${fmtNum(res.est.get(t.id))}</td><td>${fmtNum(res.eft.get(t.id))}</td><td>${fmtNum(res.lst.get(t.id))}</td><td>${fmtNum(res.lft.get(t.id))}</td><td><b>${fmtNum(res.slack.get(t.id))}</b></td><td>${cd === -1 ? '—' : cd}</td><td>${isC ? '关键' : `可拖 ${fmtNum(res.slack.get(t.id))}`}</td></tr>`;
      }).join('') +
      `</tbody></table></div>`;

    const edgeStyles = {};
    const edgeLabels = {};
    for (const [v, w] of DAG_DEP_EDGES) {
      const k = `${v}->${w}`;
      edgeLabels[k] = fmtNum(taskMap.get(w).duration);
      if (res.criticalEdges.has(k)) edgeStyles[k] = 'crit';
      else if (res.subCriticalEdges.has(k)) edgeStyles[k] = 'subcrit';
    }
    const nodeStates = {};
    for (const t of tasks) {
      const isC = res.criticalNodes.has(t.id);
      nodeStates[t.id] = { crit: isC, topTag: `${t.name}:${fmtNum(t.duration)}`, topHot: isC, botTag: `s=${fmtNum(res.slack.get(t.id))}`, botHot: isC };
    }
    const extraSvg =
      `<path class="dirEdge isCrit" d="M578 176L538 176" marker-end="url(#sbcrit_arr_hot)"/>` +
      `<text class="edgeLabel isHot" x="558" y="166" text-anchor="middle">${fmtNum(taskMap.get(4).duration)}</text>` +
      `<rect x="578" y="159" width="48" height="34" rx="4" fill="#fff" stroke="#B85D3E" stroke-width="2.6"/>` +
      `<text x="602" y="181" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="13.5" fill="#B85D3E">done</text>`;
    drawDirectedGraph($('#sbCritSvg'), tasks.map(t => ({ id: t.id, x: CRIT_LAYOUT[t.id][0], y: CRIT_LAYOUT[t.id][1], label: String(t.id) })), DAG_DEP_EDGES, {
      markerPrefix: 'sbcrit', nodeRadius: 19, edgeStyles, edgeLabels, nodeStates, extraSvg
    });

    $('#sbWorkspace').querySelectorAll('[data-dur-id]').forEach(inp => {
      inp.onchange = () => {
        const id = Number(inp.dataset.durId);
        const chk = parseStrictNumber(inp.value, 0, 20);
        if (!chk.ok) {
          sb.critMsg = `任务 ${id}(${taskMap.get(id).name}) 输入无效：${chk.err}`;
          sb.critErr = true;
          inp.value = fmtNum(sb.critDurs.get(id));
          renderSbCrit();
          return;
        }
        sb.critDurs.set(id, chk.val);
        sb.critMsg = `已将任务 ${id}(${taskMap.get(id).name}) 耗时更新为 ${fmtNum(chk.val)}。`;
        sb.critErr = false;
        renderSbCrit();
      };
    });
    $('#sbCritDef').onclick = () => { sb.critDurs = new Map(MORNING_TASKS.map(t => [t.id, t.duration])); sb.critMsg = '已恢复课件默认耗时，总工期精确 16.0。'; sb.critErr = false; renderSbCrit(); };
    $('#sbCritShift').onclick = () => { sb.critDurs = new Map(MORNING_TASKS.map(t => [t.id, t.duration])); sb.critDurs.set(5, 10); sb.critMsg = '已将 coffee(5) 设为 10，主关键路径切至 9→5→3→4（总工期 17.0）。'; sb.critErr = false; renderSbCrit(); };
    $('#sbCritTie').onclick = () => { sb.critDurs = new Map(MORNING_TASKS.map(t => [t.id, t.duration])); sb.critDurs.set(5, 9); sb.critMsg = '已将 coffee(5) 设为 9，构造双关键路径并列（总工期 16.0）。'; sb.critErr = false; renderSbCrit(); };

    // 5 项关键路径审计
    const durOk = tasks.every(t => Number.isFinite(t.duration) && t.duration >= 0 && t.duration <= 20);
    const fwdOk = tasks.every(t => {
      const deps = DAG_DEP_EDGES.filter(([v]) => v === t.id).map(([, w]) => w);
      const expEst = deps.length ? Math.max(...deps.map(w => res.eft.get(w))) : 0;
      return Math.abs(res.est.get(t.id) - expEst) < 1e-6 && Math.abs(res.eft.get(t.id) - (expEst + t.duration)) < 1e-6;
    });
    const bwdOk = tasks.every(t => {
      const succs = DAG_DEP_EDGES.filter(([, w]) => w === t.id).map(([v]) => v);
      const expLft = succs.length ? Math.min(...succs.map(v => res.lst.get(v))) : res.projectDuration;
      return Math.abs(res.lft.get(t.id) - expLft) < 1e-6 && Math.abs(res.lst.get(t.id) - (expLft - t.duration)) < 1e-6;
    });
    const nonNegSlack = tasks.every(t => res.slack.get(t.id) >= -1e-6);
    const pathSum = Number(res.primaryPath.reduce((a, id) => a + taskMap.get(id).duration, 0).toFixed(4));
    const chainOk = res.primaryPath.every(id => Math.abs(res.slack.get(id)) < 1e-6) && Math.abs(pathSum - res.projectDuration) < 1e-6;

    $('#auditNote').textContent = '当前审计对象：沙盒 ② 关键路径实验室（9 任务 AOE 网络）。';
    global.InkKit.renderAudit($('#auditBook'), [
      { name: '1. 工期输入严格有界非负', ok: durOk, detail: '全部 9 项任务耗时均 ∈ [0, 20] 且为有限实数' },
      { name: '2. 正向递推 est / eft 成立', ok: fwdOk, detail: 'est(v) = max eft(w)，eft(v) = est(v) + dur(v)' },
      { name: '3. 反向递推 lft / lst 成立', ok: bwdOk, detail: 'lft(w) = min lst(v)，lst(w) = lft(w) − dur(w)' },
      { name: '4. 全局松弛量非负', ok: nonNegSlack, detail: '全部任务满足 slack = lst − est ≥ 0' },
      { name: '5. 满链零松弛且工期守恒', ok: chainOk, detail: `主链 [${res.primaryPath.join(' → ')}] 耗时和 = ${fmtOneDec(pathSum)}，总工期 = ${fmtOneDec(res.projectDuration)}` }
    ]);
  }

  /* ---- 模式 ③：SCC 双引擎实验室 ---- */
  function renderSbScc() {
    const ids = SCC_NODES.map(n => n.id);
    const kRes = runKosarajuTrace(ids, sb.sccEdges, ids);
    const tRes = runTarjanTrace(ids, sb.sccEdges, ids);
    const kNorm = normalizePartition(kRes.sccs);
    const tNorm = normalizePartition(tRes.sccs);
    const same = JSON.stringify(kNorm) === JSON.stringify(tNorm);
    const normMap = new Map();
    kNorm.forEach((comp, idx) => comp.forEach(v => normMap.set(v, idx)));
    const cond = buildCondensation(ids, sb.sccEdges, kNorm, normMap);

    const optHtml = ids.map(id => `<option value="${id}">${id}</option>`).join('');
    const isStep = sb.sccView !== 'both';
    const trace = sb.sccView === 'kosaraju' ? kRes.steps : tRes.steps;
    if (isStep) sb.sccStep = Math.max(0, Math.min(sb.sccStep, trace.length - 1));

    $('#sbRightMeta').textContent = `当前图：${ids.length} 点 · ${sb.sccEdges.length} 边 · ${kNorm.length} 个 SCC`;

    $('#sbWorkspace').innerHTML =
      `<div class="sbTools">` +
      `<button class="pillBtn" id="sbSccG" aria-pressed="false">课件 7 点图 G</button>` +
      `<button class="pillBtn" id="sbSccP47" aria-pressed="false">课件 Tarjan 图 Gᵀ</button>` +
      `<button class="pillBtn isOrange" id="sbSccMerge" aria-pressed="false">加边 C→G 合团</button>` +
      `<span style="color:var(--line)">|</span>` +
      `<label>u <select id="sbSccU">${optHtml}</select></label>` +
      `<label>v <select id="sbSccV">${optHtml}</select></label>` +
      `<button class="sketchBtn" id="sbSccAdd">加边</button>` +
      `</div>` +
      `<div class="sbTools">` +
      `<button class="pillBtn" data-sview="both" aria-pressed="${sb.sccView === 'both'}">双算法并排结果</button>` +
      `<button class="pillBtn" data-sview="kosaraju" aria-pressed="${sb.sccView === 'kosaraju'}">同步单步 Kosaraju</button>` +
      `<button class="pillBtn" data-sview="tarjan" aria-pressed="${sb.sccView === 'tarjan'}">同步单步 Tarjan</button>` +
      (isStep
        ? `<button class="pillBtn" id="sbSccPrev" aria-pressed="false" ${sb.sccStep === 0 ? 'disabled' : ''}>← 上一步</button>` +
          `<button class="pillBtn" id="sbSccNext" aria-pressed="false" ${sb.sccStep >= trace.length - 1 ? 'disabled' : ''}>下一步 →</button>` +
          `<span style="font-size:13px;color:var(--sub);">${sb.sccStep + 1}/${trace.length}</span>`
        : '') +
      `</div>` +
      `<p class="sbMsg ${sb.sccErr ? 'err' : ''}">${esc(sb.sccMsg || '支持自由增删有向边，实时校验 Kosaraju 与 Tarjan 划分一致性及缩点图 G↓ 无环性。')}</p>` +
      (isStep
        ? `<div class="formulaReveal isOk" style="margin-bottom:8px;">${esc(trace[sb.sccStep].msg)}</div>` +
          `<div class="dualCanvas">` +
          `<div class="leanViz"><div class="paneCap"><b>${sb.sccView === 'kosaraju' ? 'Kosaraju' : 'Tarjan'} 单步视图</b></div><svg id="sbSccSingleSvg" viewBox="0 0 600 340"></svg><div class="miniStripRow" id="sbSccStrip"></div></div>` +
          `<div class="leanViz"><div class="paneCap"><b>缩点 DAG G↓</b>（${cond.condNodes.length} 个超点 · ${cond.condEdges.length} 条边）</div><svg id="sbSccCondSvg" viewBox="0 0 520 180"></svg></div>` +
          `</div>`
        : `<div class="dualCanvas">` +
          `<div class="leanViz"><div class="paneCap"><b>Kosaraju 两遍 DFS</b>（${kNorm.length} 个 SCC）</div><svg id="sbSccKSvg" viewBox="0 0 600 340"></svg><div class="formulaReveal isOk">${esc(kRes.sccs.map(c => `{${c.join(',')}}`).join(' · '))}</div></div>` +
          `<div class="leanViz"><div class="paneCap"><b>Tarjan 单遍 DFS</b>（${tNorm.length} 个 SCC）</div><svg id="sbSccTSvg" viewBox="0 0 600 340"></svg><div class="formulaReveal isOk">${esc(tRes.sccs.map(c => `{${c.join(',')}}`).join(' · '))}</div></div>` +
          `</div>` +
          `<div class="leanViz" style="margin-top:8px;"><div class="paneCap"><b>缩点 DAG G↓</b>（${cond.condNodes.length} 个超点 · ${cond.condEdges.length} 条边，严格无环）</div><svg id="sbSccCondSvg" viewBox="0 0 520 140" style="max-width:540px;"></svg></div>`) +
      `<div class="edgeChipList">${sb.sccEdges.map(([u, v], i) => `<span class="edgeChip">${u}→${v}<button data-del-scc="${i}" title="删除">×</button></span>`).join('') || '<span style="color:var(--sub);">无边</span>'}</div>`;

    $('#sbSccU').value = sb.sccFrom;
    $('#sbSccV').value = sb.sccTo;

    const eCurves = { 'A->F': 28, 'F->A': 28, 'E->G': 28, 'G->E': 28, 'A->C': -18, 'D->C': 18, 'C->A': -18, 'C->D': 18 };
    if (!isStep) {
      const es = {}, ks = {}, ts = {};
      for (const [u, v] of sb.sccEdges) es[`${u}->${v}`] = normMap.get(u) === normMap.get(v) ? 'tree' : 'active';
      for (const n of SCC_NODES) {
        const pal = SCC_PALETTE[normMap.get(n.id) % SCC_PALETTE.length];
        ks[n.id] = { fillColor: pal.fill + '33', strokeColor: pal.stroke, topTag: `${kRes.disc1.get(n.id)}/${kRes.fin1.get(n.id)}` };
        ts[n.id] = { fillColor: pal.fill + '33', strokeColor: pal.stroke, topTag: `${tRes.indexMap.get(n.id)}/${tRes.lowlinkMap.get(n.id)}`, botTag: tRes.indexMap.get(n.id) === tRes.lowlinkMap.get(n.id) ? 'Leader' : '' };
      }
      drawDirectedGraph($('#sbSccKSvg'), SCC_NODES, sb.sccEdges, { markerPrefix: 'sbk', edgeStyles: es, nodeStates: ks, edgeCurves: eCurves });
      drawDirectedGraph($('#sbSccTSvg'), SCC_NODES, sb.sccEdges, { markerPrefix: 'sbt', edgeStyles: es, nodeStates: ts, edgeCurves: eCurves });
    } else if (sb.sccView === 'kosaraju') {
      const sp = trace[sb.sccStep];
      const eNow = sp.phase === 2 ? transposeEdges(sb.sccEdges) : sb.sccEdges;
      const ns = {};
      for (const n of SCC_NODES) {
        const si = sp.sccMap.get(n.id);
        if (sp.phase === 2 && si !== undefined) {
          const pal = SCC_PALETTE[si % SCC_PALETTE.length];
          ns[n.id] = { fillColor: pal.fill, strokeColor: pal.stroke, lightText: true, focus: sp.activeNode === n.id, topTag: `SCC#${si + 1}` };
        } else {
          ns[n.id] = { color: sp.color.get(n.id), focus: sp.activeNode === n.id, topTag: sp.fin.get(n.id) ? `f=${sp.fin.get(n.id)}` : '' };
        }
      }
      drawDirectedGraph($('#sbSccSingleSvg'), SCC_NODES, eNow, { markerPrefix: 'sbks', edgeStyles: sp.activeEdge ? { [sp.activeEdge]: 'active' } : {}, nodeStates: ns, edgeCurves: eCurves });
      $('#sbSccStrip').innerHTML = renderStripHtml('finishStack：', sp.finishStack, sp.finishStack.length - 1, '空');
    } else {
      const sp = trace[sb.sccStep];
      const ns = {};
      for (const n of SCC_NODES) {
        const si = sp.sccMap.get(n.id);
        const idx = sp.indexMap.get(n.id), low = sp.lowlinkMap.get(n.id);
        if (si !== undefined) {
          const pal = SCC_PALETTE[si % SCC_PALETTE.length];
          ns[n.id] = { fillColor: pal.fill, strokeColor: pal.stroke, lightText: true, focus: sp.activeNode === n.id, topTag: `${idx}/${low}` };
        } else {
          ns[n.id] = { color: sp.onStack.has(n.id) ? 'gray' : 'white', focus: sp.activeNode === n.id, topTag: idx ? `${idx}/${low}` : '' };
        }
      }
      drawDirectedGraph($('#sbSccSingleSvg'), SCC_NODES, sb.sccEdges, { markerPrefix: 'sbts', edgeStyles: sp.activeEdge ? { [sp.activeEdge]: sp.ignoredCross ? 'cross' : 'active' } : {}, nodeStates: ns, edgeCurves: eCurves });
      $('#sbSccStrip').innerHTML = renderStripHtml('Tarjan 栈 S：', sp.stack, sp.stack.length - 1, '空');
    }

    drawCondensationSvg($('#sbSccCondSvg'), cond.condNodes, cond.condEdges, { markerPrefix: 'sbc', height: isStep ? 180 : 140 });

    $('#sbSccG').onclick = () => { sb.sccEdges = SCC_EDGES_G.map(e => [...e]); sb.sccStep = 0; sb.sccMsg = '已载入课件 7 点图 G（3 个 SCC）。'; sb.sccErr = false; renderSbScc(); };
    $('#sbSccP47').onclick = () => { sb.sccEdges = SCC_EDGES_TARJAN_SLIDE.map(e => [...e]); sb.sccStep = 0; sb.sccMsg = '已载入课件 p47 Tarjan 图（Gᵀ 方向，SCC 划分完全相同）。'; sb.sccErr = false; renderSbScc(); };
    $('#sbSccMerge').onclick = () => {
      if (!sb.sccEdges.some(([a, b]) => a === 'C' && b === 'G')) sb.sccEdges.push(['C', 'G']);
      sb.sccStep = 0;
      const afterCnt = runTarjanTrace(ids, sb.sccEdges, ids).sccs.length;
      if (afterCnt === 1) {
        sb.sccMsg = '已添加 C → G，全部 7 点合成 1 个大 SCC！';
        sb.sccErr = false;
      } else {
        sb.sccMsg = `已添加 C → G；但当前图方向（如 p47 转置图）中 C 无入边，仍为 ${afterCnt} 个 SCC——请先点「课件 7 点图 G」再合团。`;
        sb.sccErr = true;
      }
      renderSbScc();
    };
    $('#sbSccAdd').onclick = () => {
      const u = $('#sbSccU').value, v = $('#sbSccV').value;
      sb.sccFrom = u; sb.sccTo = v;
      const chk = validateEdge(u, v, ids, sb.sccEdges);
      if (!chk.ok) { sb.sccMsg = chk.err; sb.sccErr = true; renderSbScc(); return; }
      sb.sccEdges.push([u, v]); sb.sccStep = 0; sb.sccMsg = `已添加边 ${u} → ${v}。`; sb.sccErr = false; renderSbScc();
    };
    $('#sbWorkspace').querySelectorAll('[data-sview]').forEach(b => {
      b.onclick = () => { sb.sccView = b.dataset.sview; sb.sccStep = 0; renderSbScc(); };
    });
    const bp = $('#sbSccPrev'), bn = $('#sbSccNext');
    if (bp) bp.onclick = () => { if (sb.sccStep > 0) sb.sccStep--; renderSbScc(); };
    if (bn) bn.onclick = () => { if (sb.sccStep < trace.length - 1) sb.sccStep++; renderSbScc(); };
    $('#sbWorkspace').querySelectorAll('[data-del-scc]').forEach(b => {
      b.onclick = () => {
        const idx = Number(b.dataset.delScc);
        const [u, v] = sb.sccEdges[idx];
        sb.sccEdges.splice(idx, 1); sb.sccStep = 0; sb.sccMsg = `已删除边 ${u} → ${v}。`; sb.sccErr = false; renderSbScc();
      };
    });

    // 5 项 SCC 审计
    const ver = verifySccPartition(ids, sb.sccEdges, kRes.sccs);
    const transSame = JSON.stringify(normalizePartition(runTarjanTrace(ids, transposeEdges(sb.sccEdges), ids).sccs)) === JSON.stringify(kNorm);
    const condKahn = runKahnTopoTrace(cond.condNodes.map(c => c.id), cond.condEdges);
    const seenV = new Set();
    let partDisjoint = true;
    for (const comp of kNorm) for (const v of comp) { if (seenV.has(v)) partDisjoint = false; seenV.add(v); }
    partDisjoint = partDisjoint && seenV.size === ids.length;

    $('#auditNote').textContent = '当前审计对象：沙盒 ③ SCC 双引擎实验室（Kosaraju vs Tarjan + G↓）。';
    global.InkKit.renderAudit($('#auditBook'), [
      { name: '1. Kosaraju 与 Tarjan 分划一致', ok: same, detail: same ? `完全一致（${kNorm.map(c => `{${c.join(',')}}`).join('、')}）` : '出现分划差异' },
      { name: '2. 任意两点双向可达充要性', ok: ver.ok, detail: ver.reason },
      { name: '3. 缩点图 G↓ 严格无环', ok: !condKahn.hasCycle, detail: `缩点图含 ${cond.condNodes.length} 点 ${cond.condEdges.length} 边，Kahn 无环检验通过` },
      { name: '4. 转置图 Gᵀ 分划守恒', ok: transSame, detail: '在 Gᵀ 上重新运行 Tarjan 得到完全相同的 SCC 划分' },
      { name: '5. 顶点数守恒且互不相交', ok: partDisjoint, detail: `共覆盖 ${seenV.size} / ${ids.length} 个顶点，零重复零遗漏` }
    ]);
  }

  /* ========================================================================
     六、总控路由与 SiteShell 挂载
     ======================================================================== */
  let shell = null;

  function renderStoryScreen() {
    stopAuto();
    cancelChartRaf();
    $('#btnPrev').hidden = state.screen === 0;
    $('#btnNextLabel').textContent = state.screen === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';
    mount.innerHTML = '';
    SCREEN_RENDERERS[state.screen]();
    if (shell) shell.updateProgress('story', state.screen);
  }

  function setMode(m) {
    stopAuto();
    cancelChartRaf();
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') renderStoryScreen();
    else {
      renderSandbox();
      if (shell) shell.updateProgress('sandbox', state.screen);
    }
  }

  $('#btnPrev').addEventListener('click', () => {
    if (state.screen > 0) { state.screen--; renderStoryScreen(); }
  });
  $('#btnNext').addEventListener('click', () => {
    if (state.screen < SCREENS.length - 1) { state.screen++; renderStoryScreen(); }
    else setMode('sandbox');
  });
  $('#sbModeTabs').querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      sb.tab = btn.dataset.sb;
      renderSandbox();
    });
  });

  shell = global.SiteShell.mountChapter({
    id: '12',
    shortTitle: 'DAG、关键路径与 SCC',
    screens: SCREENS,
    onModeChange: setMode,
    onGoto(idx) {
      state.screen = Math.max(0, Math.min(SCREENS.length - 1, idx));
      setMode('story');
    },
    onRestart() {
      stopAuto();
      cancelChartRaf();
      state = makeInitialState();
      sb = makeInitialSandbox();
      setMode('story');
    },
    onStepDelta(delta) {
      if (state.mode !== 'story') return;
      const nxt = state.screen + delta;
      if (nxt >= 0 && nxt < SCREENS.length) {
        state.screen = nxt;
        renderStoryScreen();
      }
    }
  });

  setMode('story');
})(typeof window !== 'undefined' ? window : globalThis);
