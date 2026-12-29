---
layout: home

hero:
  name: 数据结构讲义
  text: '<span class="hero-seg">严谨推导</span> · <span class="hero-seg">图解直觉</span> · <span class="hero-seg">期末冲刺</span>'
  tagline: 数据结构期末复习中文交互式讲义：严格对齐 7 大考纲重点（★），以高质量图解、严谨证明与随堂真题串联全部 11 讲
  actions:
    - theme: brand
      text: 从第 01 讲开始复习
      link: /lectures/01
    - theme: alt
      text: 真题全解与考点总览
      link: /lectures/11

features:
  - title: '01 渐进复杂性与递推求解&nbsp;★'
    details: 渐进记号（O / Ω / Θ / o / ω）、线性齐次递推与特征方程、递归树与代入法、主定理（Master Theorem）三情形，覆盖典型复杂度判定与递推式求解。
    link: /lectures/01
  - title: '02 摊销分析&nbsp;★'
    details: 聚集分析（聚合分析）、记账法（核算法）与势能法三大工具；任意倍率动态表扩容、1/2 抖动反例与 1/4 缩容分段势能证明及全课均摊结论串联。
    link: /lectures/02
  - title: 03 线性结构、集合与查找基础
    details: 非本次考纲重点 · 基础回顾与快查：顺序表、单/双/循环/静态链表、一元多项式与稀疏矩阵十字链表及动态查找导论。
    link: /lectures/03
  - title: '04 二叉树、BST 与 AVL 树&nbsp;★'
    details: 二叉树高度口径与计数性质、BST 操作与 DSW 原地平衡、AVL 平衡因子与 LL/RR/LR/RL 四种旋转图解、最小节点数与高度上界证明。
    link: /lectures/04
  - title: '05 B 树与多路平衡查找&nbsp;★'
    details: 外存高扇出动机、B 树阶数与度数口径辨析、高度上界推导、分裂（Split）与借键/合并（Borrow/Merge）全过程图解（6 幅 SVG + L05BTreeStepper）及批量构建/区间删除；并借 2-3-4 树直觉为下一讲红黑树铺路。
    link: /lectures/05
  - title: '06 红黑树、伸展树与替罪羊树&nbsp;★'
    details: 借 2-3-4 树二叉编码直观拆解红黑树五大性质与插入/删除全情形修复（9 幅 SVG + L06Rb234Sync + 删除全情形对照演示器 L06RbDel234Lab），并涵盖 Splay 树 Zig/Zig-Zig/Zig-Zag 伸展与势能证明、替罪羊树重构机制。
    link: /lectures/06
  - title: '07 哈希表与布谷鸟哈希&nbsp;★'
    details: 散列函数设计、拉链法与开放寻址（线性/二次探测、双重散列与墓碑回填）、装填因子与期望探测次数、布谷鸟哈希（Cuckoo Hashing）踢出环与再哈希。
    link: /lectures/07
  - title: '08 堆：二叉堆、左式堆与斐波那契堆&nbsp;★'
    details: 二叉堆与 Floyd 线性建堆证明、左式堆 NPL 与递归/无栈合并图解、斐波那契堆延迟合并/级联剪切与 O(1) 摊销 Decrease-Key 势能证明。
    link: /lectures/08
  - title: '09 图遍历、DAG 与 SCC&nbsp;★'
    details: BFS 最短路径树与层次性质、DFS 时间戳与四类边分类、拓扑排序与 DAG 判定、Kosaraju / Tarjan 强连通分量（SCC）与缩点图解。
    link: /lectures/09
  - title: 10 并查集、最小生成树与最短路径
    details: 非本次考纲重点 · 拓展专题：按秩合并与路径压缩、贪心与 Kruskal / Prim 最小生成树、Dijkstra 与 Floyd-Warshall 最短路径及复杂度速查。
    link: /lectures/10
  - title: 11 往年期末真题全解与考点总览
    details: 按年份与知识模块汇编历年期末真题并逐题标注「★ 考纲内」或「非本次考纲范围」，配合解题思路、易错口径速查与全课 10 份作业复盘。
    link: /lectures/11
---

<div class="home-guide vp-doc">

## 期末复习提纲与考纲导航

本站严格以考前划定的 **7 大考纲范围** 作为打星（`★`）的唯一依据：侧边栏与首页中标有 `★` 的 **8 讲** 为本次期末核心必考模块；其余基础与拓展专题不打星，便于你在有限时间内精准分配精力。全站共含 **11 讲、60 幅精绘内联 SVG 图解与 10 个轻量交互演示组件**（覆盖 `01 / 02 / 04 / 05 / 06 / 07 / 08 / 09 / 11` 讲）；历年真题与同档必刷经典题既会作为例题/折叠自测题直接嵌入对应各讲正文，也在第 11 讲中按卷汇总并**逐题标注考纲范围**。特别在树结构章节中，本站按最佳认知顺序安排**先学第 05 讲 B 树 / 2-3-4 树，再学第 06 讲红黑树（2-3-4 树二叉编码）**，大幅降低红黑树记忆负担。

<div class="table-wrap cmp-table-wrap">

| 模块划分 | 讲次与主题 | 考纲定位 | 复习重心与阅读策略 |
| --- | --- | --- | --- |
| **算法分析与基础** | [01 渐进复杂性与递推求解&nbsp;★](/lectures/01) | <span class="badge-key">重点 ★</span> | 精读：熟练判定渐进阶、主定理三大情形与递归树代入证明 |
| **算法分析与基础** | [02 摊销分析&nbsp;★](/lectures/02) | <span class="badge-key">重点 ★</span> | 精读：掌握势能函数构造与“实际代价 + 势能差”推导套路 |
| **算法分析与基础** | [03 线性结构、集合与查找基础](/lectures/03) | <span class="badge-ext">基础回顾</span> | 速览：建立 ADT 与基础复杂度直觉，作为后续高级结构铺垫 |
| **树与平衡搜索结构** | [04 二叉树、BST 与 AVL 树&nbsp;★](/lectures/04) | <span class="badge-key">重点 ★</span> | 精读：手画 AVL 四种旋转、删除回溯调整及高度/节点数递推 |
| **树与平衡搜索结构** | [05 B 树与多路平衡查找&nbsp;★](/lectures/05) | <span class="badge-key">重点 ★</span> | 精读：对齐本课阶数/度数口径，手算分裂、借键与合并边界（6 幅 SVG + `L05BTreeStepper`），同步建立 2-3-4 树直觉 |
| **树与平衡搜索结构** | [06 红黑树、伸展树与替罪羊树&nbsp;★](/lectures/06) | <span class="badge-key">重点 ★</span> | 精读：以 2-3-4 树二叉编码秒懂红黑树插入/删除全情形修复（9 幅 SVG + `L06Rb234Sync` + 删除全情形对照演示器 `L06RbDel234Lab`）、伸展三情形势能上界、替罪羊重构阈值 |
| **哈希与优先队列** | [07 哈希表与布谷鸟哈希&nbsp;★](/lectures/07) | <span class="badge-key">重点 ★</span> | 精读：开放寻址探查序列、删除懒标记、布谷鸟哈希踢出与环判定 |
| **哈希与优先队列** | [08 堆：二叉堆、左式堆与斐波那契堆&nbsp;★](/lectures/08) | <span class="badge-key">重点 ★</span> | 精读：线性建堆证明、左式堆合并规则、斐波那契堆级联剪切与摊销 |
| **并查集与图论算法** | [09 图遍历、DAG 与 SCC&nbsp;★](/lectures/09) | <span class="badge-key">重点 ★</span> | 精读：DFS 括号定理/边分类、拓扑序、SCC 两次 DFS 或 Tarjan 追溯 |
| **并查集与图论算法** | [10 并查集、最小生成树与最短路径](/lectures/10) | <span class="badge-ext">非考纲拓展</span> | 了解：不在本次考纲内；看懂核心思想、图解与复杂度对比表即可 |
| **期末冲刺与真题** | [11 往年期末真题全解与考点总览](/lectures/11) | <span class="badge-exam">逐题标注</span> | 冲刺：按「★ 考纲内」筛选真题闭卷演练，「非本次考纲范围」供拓展参考 |

</div>

<div class="home-guide-card">

### 三轮高效复习建议

<div class="home-guide-grid">
  <div class="home-step">
    <div class="home-step-num">ROUND 01 · 筑基与分析工具</div>
    <h4>攻克复杂性与摊销（01–02 讲）</h4>
    <p>先打牢渐进符号、主定理与势能法。后续伸展树、斐波那契堆的摊销证明均直接依赖第 02 讲的势能法模板；第 03 讲按需快速扫过即可。</p>
  </div>
  <div class="home-step">
    <div class="home-step-num">ROUND 02 · 六大核心结构图解通关</div>
    <h4>树、哈希、堆与图遍历（04–09 讲）</h4>
    <p>重点啃透每讲中的<strong>不变量定义</strong>与<strong>静态图解</strong>，按最佳认知路径顺次演练：AVL 旋转 → <strong>先 05 讲 B 树 / 2-3-4 树分裂合并，再 06 讲红黑树（2-3-4 树二叉编码）插入删除</strong> → 布谷鸟踢出 → 左式/斐波那契堆合并 → DFS/SCC 推演。</p>
  </div>
  <div class="home-step">
    <div class="home-step-num">ROUND 03 · 盲测与口径查漏</div>
    <h4>真题全解与速记卡回顾（第 11 讲）</h4>
    <p>用每讲中的 <code>Q/A</code> 折叠题与第 11 讲中标有「★ 考纲内」的往年真题做闭卷自测，特别核对<strong>易错警示框</strong>中标注的 PPT 考试口径差异与高频易错点。</p>
  </div>
</div>

</div>
</div>
