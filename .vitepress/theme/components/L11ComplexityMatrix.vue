<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'

type Grade = 'good' | 'mid' | 'bad' | 'na'
type ScopeFilter = 'in' | 'all' | 'out'
type OpFocus = 'all' | 'search' | 'insert' | 'delete' | 'special'

interface OpMetric {
  text: string
  kind?: '最坏' | '均摊' | '期望' | '期望摊销' | '平均'
  grade: Grade
}

interface DsRow {
  id: string
  name: string
  en: string
  category: '搜索树' | '哈希' | '堆' | '图与线性'
  inScope: boolean
  syllabusTag: string
  lecture: string
  link: string
  search: OpMetric
  insert: OpMetric
  del: OpMetric
  specialLabel: string
  special: OpMetric
  space: string
  invariant: string
  examTip: string
}

const rows: DsRow[] = [
  {
    id: 'array-doubling',
    name: '动态数组（含 1/4 缩容）',
    en: 'Array Doubling & Shrinking',
    category: '图与线性',
    inScope: true,
    syllabusTag: '② 摊销分析',
    lecture: '第 02 讲',
    link: '/lectures/02',
    search: { text: 'O(1) 下标访问', kind: '最坏', grade: 'good' },
    insert: { text: 'O(1) 尾插', kind: '均摊', grade: 'good' },
    del: { text: 'O(1) 尾删', kind: '均摊', grade: 'good' },
    specialLabel: '单次搬迁最坏',
    special: { text: 'Θ(n)', kind: '最坏', grade: 'bad' },
    space: 'O(n)',
    invariant: '满表扩容 2×，装载率跌至 1/4 才缩容减半至 1/2；V 形分段势能 Φ = max(2n - m, m/2 - n) ≥ 0。',
    examTip: '千万不能在 α = 1/2 时缩容，否则满表附近交替插删发生 Θ(n) 边界抖动！'
  },
  {
    id: 'bst',
    name: '普通二叉搜索树',
    en: 'Binary Search Tree (BST)',
    category: '搜索树',
    inScope: true,
    syllabusTag: '③ 平衡搜索树',
    lecture: '第 04 讲',
    link: '/lectures/04',
    search: { text: 'O(h) / 最坏 O(n)', kind: '最坏', grade: 'bad' },
    insert: { text: 'O(h) / 最坏 O(n)', kind: '最坏', grade: 'bad' },
    del: { text: 'O(h) / 最坏 O(n)', kind: '最坏', grade: 'bad' },
    specialLabel: 'DSW 原地平衡',
    special: { text: 'Θ(n) 耗时 / O(1) 空间', kind: '最坏', grade: 'good' },
    space: 'O(n)',
    invariant: '中序遍历严格升序（左子树键 < 根键 < 右子树键）；有序输入时退化为单支链。',
    examTip: '真题 2023Fall-T6 & HW4：DSW 算法通过“右旋拉直 Vine + 隔位左旋压缩”在 O(1) 额外空间下线性重构完美平衡 BST。'
  },
  {
    id: 'avl',
    name: 'AVL 树',
    en: 'AVL Tree',
    category: '搜索树',
    inScope: true,
    syllabusTag: '③ 平衡搜索树',
    lecture: '第 04 讲',
    link: '/lectures/04',
    search: { text: 'O(log n)', kind: '最坏', grade: 'good' },
    insert: { text: 'O(log n)（≤1 次旋转）', kind: '最坏', grade: 'good' },
    del: { text: 'O(log n)（≤O(log n) 旋）', kind: '最坏', grade: 'good' },
    specialLabel: '树高上界',
    special: { text: '< 1.44 log₂(n+2)', kind: '最坏', grade: 'good' },
    space: 'O(n)',
    invariant: '本课硬口径：height(NULL)=0，BF = rh - lh ∈ {-1, 0, +1}；最小结点数 N(h) = F_{h+2} - 1。',
    examTip: '插入旋转后局部树高严格复原故至多 1 次调整（2023Fall-T4）；删除独有 F->BF == 0 单旋且高度不变（HW3）。'
  },
  {
    id: 'rbt',
    name: '红黑树',
    en: 'Red-Black Tree',
    category: '搜索树',
    inScope: true,
    syllabusTag: '③ 平衡搜索树',
    lecture: '第 05 讲',
    link: '/lectures/05',
    search: { text: 'O(log n)', kind: '最坏', grade: 'good' },
    insert: { text: 'O(log n)（≤2 旋）', kind: '最坏', grade: 'good' },
    del: { text: 'O(log n)（≤3 旋）', kind: '最坏', grade: 'good' },
    specialLabel: '树高上界',
    special: { text: '≤ 2 log₂(n+1)', kind: '最坏', grade: 'good' },
    space: 'O(n)',
    invariant: '根与外结点为黑；无红红相邻；任一结点到所有外结点路径黑高 bh 相同（同构于 2-3-4 树）。',
    examTip: '2023Fall-T2：叔黑 RR 外侧左旋并互换原根与新根色；查第 k 大扩充 size 域并优先检查右子树 rSize。'
  },
  {
    id: 'splay',
    name: '伸展树',
    en: 'Splay Tree',
    category: '搜索树',
    inScope: true,
    syllabusTag: '③ 平衡搜索树',
    lecture: '第 05 讲',
    link: '/lectures/05',
    search: { text: 'O(log n) / 单次 O(n)', kind: '均摊', grade: 'mid' },
    insert: { text: 'O(log n) / 单次 O(n)', kind: '均摊', grade: 'mid' },
    del: { text: 'O(log n) / 单次 O(n)', kind: '均摊', grade: 'mid' },
    specialLabel: '势能函数',
    special: { text: 'Φ = Σ log₂ S(i)', kind: '均摊', grade: 'good' },
    space: 'O(n)',
    invariant: '无需平衡域；靠 Zig / Zig-Zig / Zig-Zag 将访问结点旋至根，Access Lemma：ĉ ≤ 1 + 3 log₂(N/S(x))。',
    examTip: 'HW6 必背：无论查找失败、插入已存在还是删除合并找左最大，只要走深路径都必须伸展最后结点！'
  },
  {
    id: 'scapegoat',
    name: '替罪羊树',
    en: 'Scapegoat Tree',
    category: '搜索树',
    inScope: true,
    syllabusTag: '③ 平衡搜索树',
    lecture: '第 05 讲',
    link: '/lectures/05',
    search: { text: 'O(log n)', kind: '最坏', grade: 'good' },
    insert: { text: 'O(log n)（局部重构）', kind: '均摊', grade: 'mid' },
    del: { text: 'O(log n)（延迟全局重构）', kind: '均摊', grade: 'mid' },
    specialLabel: '树高与势能',
    special: { text: 'h ≤ α lg n，Φ = D + Σ ⚖′(v)', kind: '均摊', grade: 'good' },
    space: 'O(n)',
    invariant: '不用旋转！插入超深时找最深不满足 α-平衡的替罪羊子树 O(size) 重建；删除至 n ≤ n_max · 2^{-1/α} 全局重构。',
    examTip: '核心卖点是查找最坏严格 O(log n) 且完全不用旋转（无需维护颜色/平衡因子），靠局部与延迟全局重建实现均摊 O(log n)。'
  },
  {
    id: 'btree',
    name: 'B 树（m 阶）',
    en: 'B-Tree (Order m)',
    category: '搜索树',
    inScope: true,
    syllabusTag: '④ B 树',
    lecture: '第 06 讲',
    link: '/lectures/06',
    search: { text: 'O(log_m n) 磁盘 I/O', kind: '最坏', grade: 'good' },
    insert: { text: 'O(log_m n) 磁盘 I/O', kind: '最坏', grade: 'good' },
    del: { text: 'O(log_m n) 磁盘 I/O', kind: '最坏', grade: 'good' },
    specialLabel: '区间删 [L, R]',
    special: { text: 'O(log_m n) 次 I/O', kind: '最坏', grade: 'good' },
    space: 'O(n)',
    invariant: '本课 m 阶口径：非根结点子女 ∈ [⌈m/2⌉, m]，关键码 ∈ [⌈m/2⌉-1, m-1]，所有失败结点同层。',
    examTip: '对比 CLRS 最小度数 t（键数 [t-1, 2t-1]）；HW8：排序批量建树“隔 t 抽 1”为 Θ(n)，区间删除用双路径拉链法。'
  },
  {
    id: 'hash-classic',
    name: '经典哈希表（拉链 / 开放定址）',
    en: 'Chaining & Open Addressing',
    category: '哈希',
    inScope: true,
    syllabusTag: '⑤ 哈希与布谷鸟',
    lecture: '第 07 讲',
    link: '/lectures/07',
    search: { text: 'O(1 + α) / 最坏 O(n)', kind: '期望', grade: 'good' },
    insert: { text: 'O(1) / 开放定址 1/(1-α)', kind: '期望', grade: 'good' },
    del: { text: 'O(1)（开放定址需墓碑）', kind: '期望', grade: 'mid' },
    specialLabel: '开放定址查找界',
    special: { text: '败 ≤ 1/(1-α)，成 ≤ (1/α)ln(1/(1-α))', kind: '期望', grade: 'mid' },
    space: 'O(m + n)',
    invariant: '拉链法不成功 Θ(1+α)、成功 1+α/2-α/(2n)；开放定址三态 EMPTY / TOMBSTONE / OCCUPIED。',
    examTip: 'HW9 陷阱：开放定址 Insert 遇到首个 TOMBSTONE 绝不能立刻写入，必须扫至 EMPTY 确认无重键再回填！'
  },
  {
    id: 'cuckoo',
    name: '布谷鸟哈希',
    en: 'Cuckoo Hashing',
    category: '哈希',
    inScope: true,
    syllabusTag: '⑤ 哈希与布谷鸟',
    lecture: '第 07 讲',
    link: '/lectures/07',
    search: { text: 'O(1)（至多查 2 桶）', kind: '最坏', grade: 'good' },
    insert: { text: 'O*(1)（α < 1/2）', kind: '期望摊销', grade: 'good' },
    del: { text: 'O(1)（至多查 2 桶）', kind: '最坏', grade: 'good' },
    specialLabel: '相变临界点',
    special: { text: '双表 α < 0.5（无复杂分量）', kind: '期望', grade: 'mid' },
    space: 'O(m)（m > 2n）',
    invariant: '每个键仅在 T₁[h₁(k)] 或 T₂[h₂(k)]；合法充要条件为 Cuckoo Graph 各连通分量至多 1 个环（树或基环树）。',
    examTip: 'HW10 必考：kicks > n+1 会误判单环回溯；零误判需 2(n+1)，工程用 MaxLoop = O(log m) 配合 Rehash 保证 Insert O*(1)。'
  },
  {
    id: 'binary-heap',
    name: '二叉堆',
    en: 'Binary Heap',
    category: '堆',
    inScope: true,
    syllabusTag: '⑥ 堆结构',
    lecture: '第 08 讲',
    link: '/lectures/08',
    search: { text: 'O(1) 查最值', kind: '最坏', grade: 'good' },
    insert: { text: 'O(log n)（SiftUp）', kind: '最坏', grade: 'good' },
    del: { text: 'O(log n)（DeleteMin）', kind: '最坏', grade: 'good' },
    specialLabel: 'Floyd 建堆 / 合并',
    special: { text: '建堆 O(n) / 合并 O(n)', kind: '最坏', grade: 'mid' },
    space: 'O(n) 紧凑数组',
    invariant: '完全二叉树数组存储 + 堆序性（小根堆父 ≤ 子）；空间连续、缓存友好但不支持对数级合并。',
    examTip: 'Floyd 自底向上建堆精确求和 Σ (n / 2^{h+1}) · h = O(n)，不要错答 O(n log n)！'
  },
  {
    id: 'leftist-heap',
    name: '左式堆（左偏树）',
    en: 'Leftist Heap',
    category: '堆',
    inScope: true,
    syllabusTag: '⑥ 堆结构',
    lecture: '第 08 讲',
    link: '/lectures/08',
    search: { text: 'O(1) 查最值', kind: '最坏', grade: 'good' },
    insert: { text: 'O(log n)（转 Merge）', kind: '最坏', grade: 'good' },
    del: { text: 'O(log n)（Merge(L, R)）', kind: '最坏', grade: 'good' },
    specialLabel: '两堆合并 Merge',
    special: { text: 'O(log n)', kind: '最坏', grade: 'good' },
    space: 'O(n)',
    invariant: '本课口径：NPL(NULL) = -1，叶 NPL = 0；任意结点 NPL(L) ≥ NPL(R)，NPL(x) = NPL(R) + 1；右路径长 ≤ ⌊log₂(N+1)⌋。',
    examTip: '2023Fall-T5：合并永远沿两树右路径递归，回溯检查 NPL(L) < NPL(R) 立即交换左右子；DeleteMin = Merge(H->left, H->right)。'
  },
  {
    id: 'fib-heap',
    name: '斐波那契堆',
    en: 'Fibonacci Heap',
    category: '堆',
    inScope: true,
    syllabusTag: '⑥ 堆结构',
    lecture: '第 08 讲',
    link: '/lectures/08',
    search: { text: 'O(1) 查最值', kind: '最坏', grade: 'good' },
    insert: { text: 'O(1)（懒插根表）', kind: '均摊', grade: 'good' },
    del: { text: 'O(log n)（Consolidate）', kind: '均摊', grade: 'good' },
    specialLabel: 'Union / DecreaseKey',
    special: { text: '均摊均 O(1)（级联剪切）', kind: '均摊', grade: 'good' },
    space: 'O(n)',
    invariant: '势能 Φ(H) = t(H) + 2m(H)；任一结点至多失去 1 个孩子（第 2 次触发 CascadingCut），最大度数 D(n) ≤ ⌊log_φ n⌋。',
    examTip: 'Lemma 19.4 核心推导：度为 k 的结点其第 i 个孩子度数 ≥ i - 2 ⇒ 子树规模 s_k ≥ F_{k+2} ≥ φ^k。'
  },
  {
    id: 'graph-dfs-scc',
    name: '图遍历 / DAG / SCC',
    en: 'BFS · DFS · Topo · Kosaraju · Tarjan',
    category: '图与线性',
    inScope: true,
    syllabusTag: '⑦ 图遍历与强连通',
    lecture: '第 09 讲',
    link: '/lectures/09',
    search: { text: 'BFS / DFS O(V + E)', kind: '最坏', grade: 'good' },
    insert: { text: 'DAG 拓扑 O(V + E)', kind: '最坏', grade: 'good' },
    del: { text: 'SCC 缩点 O(V + E)', kind: '最坏', grade: 'good' },
    specialLabel: '核心判定定理',
    special: { text: '有向无环 ⇔ DFS 无后向边', kind: '最坏', grade: 'good' },
    space: 'O(V + E) 邻接表',
    invariant: 'DFS 活跃区间括号定理 + 四类边；DAG 逆后序即拓扑序；Kosaraju 两遍 DFS，Tarjan 单遍栈 + lowlink。',
    examTip: '真题 2021-T7（分层状态图 DFS）与 2023Fall-T7（无向有环图全正入度定向）均为图遍历变形必刷题！'
  },
  {
    id: 'linked-list',
    name: '单/双链表与静态链表',
    en: 'Linked List',
    category: '图与线性',
    inScope: false,
    syllabusTag: '非考纲拓展',
    lecture: '第 03 讲',
    link: '/lectures/03',
    search: { text: 'O(n) 顺序扫描', kind: '最坏', grade: 'bad' },
    insert: { text: 'O(1)（已知前驱）', kind: '最坏', grade: 'good' },
    del: { text: 'O(1)（已知前驱）', kind: '最坏', grade: 'good' },
    specialLabel: '多下标查询优化',
    special: { text: 'O(c log c + n) 离线扫表', kind: '最坏', grade: 'mid' },
    space: 'O(n)',
    invariant: '节点离散分配、指针串联；尾指针不变式与头哑元节点简化边界。',
    examTip: '对应非考纲真题 2021-T1：对 c 个查询下标先排序再单趟扫描链表，注意兼容重复下标。'
  },
  {
    id: 'dsu',
    name: '并查集（按秩合并 + 路径压缩）',
    en: 'Disjoint Set Union (Union-Find)',
    category: '图与线性',
    inScope: false,
    syllabusTag: '非考纲拓展',
    lecture: '第 10 讲',
    link: '/lectures/10',
    search: { text: 'Find O(log* n)', kind: '均摊', grade: 'good' },
    insert: { text: 'MakeSet O(1)', kind: '最坏', grade: 'good' },
    del: { text: '不支持直接删除', kind: '最坏', grade: 'na' },
    specialLabel: 'Union 合并',
    special: { text: 'wUnion O(1) / 总 O((n+m)log* n)', kind: '均摊', grade: 'good' },
    space: 'O(n)',
    invariant: '仅按大小合并（wUnion）树高 ≤ ⌊lg n⌋；加路径压缩（cFind）后用秩分组银行家法证得 O((n+m) log* n)。',
    examTip: '不在今年 7 大考纲内，掌握按大小合并树高归纳与路径压缩的秩分组思想即可。'
  },
  {
    id: 'mst-sp',
    name: 'MST（Prim / Kruskal）与最短路',
    en: 'MST · Dijkstra · Floyd-Warshall',
    category: '图与线性',
    inScope: false,
    syllabusTag: '非考纲拓展',
    lecture: '第 10 讲',
    link: '/lectures/10',
    search: { text: 'Dijkstra O((V+E) log V)', kind: '最坏', grade: 'good' },
    insert: { text: 'Kruskal O(E log E)', kind: '最坏', grade: 'good' },
    del: { text: 'Floyd 全源 O(V³)', kind: '最坏', grade: 'bad' },
    specialLabel: '动态单边/单点减权',
    special: { text: 'Floyd 增量更新 O(V²)', kind: '最坏', grade: 'mid' },
    space: 'O(V²) / O(V + E)',
    invariant: 'MST 依赖割性质与环性质；Dijkstra 要求非负边权；Floyd 要求无负权环且外层循环必为中转点 k。',
    examTip: '往年考过 2021-T3/T4/T6 与 2023Fall-T1/T3，但均不在今年 7 大考纲范围内，冲刺阶段优先保考纲内 8 题。'
  }
]

const scopeFilter = ref<ScopeFilter>('in')
const categoryFilter = ref<'全部' | DsRow['category']>('全部')
const opFocus = ref<OpFocus>('all')
const query = ref('')
const activeId = ref<string>('avl')

const categories: Array<'全部' | DsRow['category']> = ['全部', '搜索树', '哈希', '堆', '图与线性']

const opLabels: Record<OpFocus, string> = {
  all: '全部列均衡对比',
  search: '聚焦：查找 / 访问',
  insert: '聚焦：插入',
  delete: '聚焦：删除',
  special: '聚焦：核心专项 / 性质'
}

const filteredRows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return rows.filter((r) => {
    if (scopeFilter.value === 'in' && !r.inScope) return false
    if (scopeFilter.value === 'out' && r.inScope) return false
    if (categoryFilter.value !== '全部' && r.category !== categoryFilter.value) return false
    if (!q) return true
    const blob = [
      r.name,
      r.en,
      r.category,
      r.syllabusTag,
      r.lecture,
      r.search.text,
      r.insert.text,
      r.del.text,
      r.specialLabel,
      r.special.text,
      r.invariant,
      r.examTip
    ]
      .join(' ')
      .toLowerCase()
    return blob.includes(q)
  })
})

const selectedRow = computed(() => {
  const found = filteredRows.value.find((r) => r.id === activeId.value)
  return found ?? filteredRows.value[0] ?? null
})

const inScopeCount = computed(() => rows.filter((r) => r.inScope).length)
const outScopeCount = computed(() => rows.filter((r) => !r.inScope).length)

const bestHint = computed(() => {
  if (opFocus.value === 'search') return '最坏 O(1)：布谷鸟哈希（查 2 桶）、动态数组下标、各类堆查最值；有序查找最优：AVL / 红黑树 O(log n)。'
  if (opFocus.value === 'insert') return 'O(1) 级：动态数组均摊 O(1)、斐波那契堆均摊 O(1)、布谷鸟哈希期望摊销 O*(1)；平衡树均为 O(log n)。'
  if (opFocus.value === 'delete') return '最坏 O(1)：布谷鸟哈希；均摊 O(1)：动态数组尾删；平衡树与堆删最小均为 O(log n)（B 树区间删仅 O(log_m n) I/O）。'
  if (opFocus.value === 'special') return '可合并堆：左式堆最坏 O(log n)、斐波那契堆均摊 O(1)；零旋转平衡：替罪羊树；原地 BST 平衡：DSW O(n)/O(1)。'
  return '提示：点击任意行查看「本课核心不变量 + 考场必背口诀」，或点击右侧按钮直达对应精讲。'
})

function resetFilters() {
  scopeFilter.value = 'in'
  categoryFilter.value = '全部'
  opFocus.value = 'all'
  query.value = ''
}

function gradeClass(g: Grade) {
  if (g === 'good') return 'c-good'
  if (g === 'mid') return 'c-mid'
  if (g === 'bad') return 'c-bad'
  return 'muted'
}
</script>

<template>
  <Widget title="全局数据结构复杂度与考纲速查矩阵">
    <p class="widget-note">
      一键切换今年 7 大考纲重点与全课拓展结构，支持按关键词、模块类别或特定操作列高亮横向对比（严格标注<strong>最坏 / 均摊 / 期望</strong>口径），点击任意行可展开核心不变量并一键跳转到对应讲义。
    </p>

    <div class="ctrl">
      <div class="seg" role="group" aria-label="考纲范围切换">
        <button type="button" :class="{ on: scopeFilter === 'in' }" @click="scopeFilter = 'in'">
          仅看今年 7 大考纲重点 ({{ inScopeCount }})
        </button>
        <button type="button" :class="{ on: scopeFilter === 'all' }" @click="scopeFilter = 'all'">
          显示全部结构 ({{ rows.length }})
        </button>
        <button type="button" :class="{ on: scopeFilter === 'out' }" @click="scopeFilter = 'out'">
          仅看非考纲拓展 ({{ outScopeCount }})
        </button>
      </div>

      <button type="button" class="btn" @click="resetFilters">重置筛选</button>
    </div>

    <div class="ctrl">
      <div class="seg" role="group" aria-label="类别筛选">
        <button
          v-for="cat in categories"
          :key="cat"
          type="button"
          :class="{ on: categoryFilter === cat }"
          @click="categoryFilter = cat"
        >
          {{ cat }}
        </button>
      </div>

      <label>
        <span>聚焦操作</span>
        <select v-model="opFocus">
          <option v-for="(label, key) in opLabels" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>

      <label class="l11-search-label">
        <span>筛选</span>
        <input
          v-model="query"
          type="text"
          placeholder="如：O*(1) / NPL / DSW / 合并 / 2-3-4"
        />
      </label>
    </div>

    <div class="stats">
      <div class="stat">
        <b>{{ filteredRows.length }} / {{ rows.length }}</b>
        <span>当前显示结构</span>
      </div>
      <div class="stat">
        <b class="ok-c">{{ filteredRows.filter((r) => r.inScope).length }}</b>
        <span>★ 考纲内条目</span>
      </div>
      <div class="stat">
        <b>{{ opFocus === 'all' ? '4 维全览' : opLabels[opFocus].replace('聚焦：', '') }}</b>
        <span>当前高亮维度</span>
      </div>
    </div>

    <div class="out prose l11-hint-bar">
      <span class="lbl">横向对比速览</span>
      {{ bestHint }}
    </div>

    <div class="l11-table-scroll">
      <table class="mini-table l11-matrix-table">
        <thead>
          <tr>
            <th>数据结构 / 算法</th>
            <th :class="{ 'l11-col-hl': opFocus === 'search' }">查找 / 访问</th>
            <th :class="{ 'l11-col-hl': opFocus === 'insert' }">插入</th>
            <th :class="{ 'l11-col-hl': opFocus === 'delete' }">删除</th>
            <th :class="{ 'l11-col-hl': opFocus === 'special' }">专项操作 / 核心上界</th>
            <th>精讲直达</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in filteredRows"
            :key="row.id"
            :class="{
              'l11-row-active': selectedRow?.id === row.id,
              'l11-row-out': !row.inScope
            }"
            @click="activeId = row.id"
          >
            <td class="l11-name-cell">
              <div class="l11-name-top">
                <strong>{{ row.name }}</strong>
                <span :class="row.inScope ? 'badge-in' : 'badge-out'" class="l11-mini-badge">
                  {{ row.inScope ? '★ 考纲内' : '非考纲' }}
                </span>
              </div>
              <div class="l11-name-sub">{{ row.en }} · {{ row.syllabusTag }}</div>
            </td>

            <td :class="[gradeClass(row.search.grade), { 'l11-col-hl': opFocus === 'search' }]">
              <div class="l11-metric-main">{{ row.search.text }}</div>
              <span v-if="row.search.kind" class="l11-kind">{{ row.search.kind }}</span>
            </td>

            <td :class="[gradeClass(row.insert.grade), { 'l11-col-hl': opFocus === 'insert' }]">
              <div class="l11-metric-main">{{ row.insert.text }}</div>
              <span v-if="row.insert.kind" class="l11-kind">{{ row.insert.kind }}</span>
            </td>

            <td :class="[gradeClass(row.del.grade), { 'l11-col-hl': opFocus === 'delete' }]">
              <div class="l11-metric-main">{{ row.del.text }}</div>
              <span v-if="row.del.kind" class="l11-kind">{{ row.del.kind }}</span>
            </td>

            <td :class="[gradeClass(row.special.grade), { 'l11-col-hl': opFocus === 'special' }]">
              <div class="l11-spec-lbl">{{ row.specialLabel }}</div>
              <div class="l11-metric-main">{{ row.special.text }}</div>
            </td>

            <td class="l11-action-cell" @click.stop>
              <a :href="withBase(row.link)" class="btn l11-jump-btn">{{ row.lecture }} →</a>
            </td>
          </tr>

          <tr v-if="filteredRows.length === 0">
            <td colspan="6" class="l11-empty">
              未匹配到符合条件的结构，请清空关键词或切换筛选模式。
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="selectedRow" class="l11-detail-card">
      <div class="l11-detail-head">
        <div>
          <strong class="l11-detail-title">{{ selectedRow.name }}</strong>
          <span class="l11-detail-en">{{ selectedRow.en }}</span>
          <span :class="selectedRow.inScope ? 'badge-in' : 'badge-out'">
            {{ selectedRow.inScope ? '★ ' + selectedRow.syllabusTag : '非本次考纲范围' }}
          </span>
        </div>
        <a :href="withBase(selectedRow.link)" class="btn primary l11-jump-btn">
          前往{{ selectedRow.lecture }}精讲 →
        </a>
      </div>
      <div class="l11-detail-grid">
        <div class="l11-detail-box">
          <div class="l11-detail-k">核心不变量与空间开销（{{ selectedRow.space }}）</div>
          <div class="l11-detail-v">{{ selectedRow.invariant }}</div>
        </div>
        <div class="l11-detail-box l11-detail-warn">
          <div class="l11-detail-k">期末高频考法与避坑提醒</div>
          <div class="l11-detail-v">{{ selectedRow.examTip }}</div>
        </div>
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.l11-search-label input {
  width: 220px;
}
.l11-hint-bar {
  margin: 10px 0 12px;
  font-size: 13.5px;
}
.l11-table-scroll {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--vp-c-bg);
}
.l11-matrix-table {
  min-width: 720px;
}
.l11-matrix-table th {
  white-space: nowrap;
}
.l11-matrix-table tbody tr {
  cursor: pointer;
  transition: background 0.15s ease;
}
.l11-matrix-table tbody tr:hover {
  background: color-mix(in srgb, var(--accent-soft) 50%, transparent);
}
.l11-matrix-table tbody tr.l11-row-active {
  background: color-mix(in srgb, var(--accent-soft) 82%, transparent);
}
.l11-matrix-table tbody tr.l11-row-out {
  opacity: 0.86;
}
.l11-col-hl {
  background: color-mix(in srgb, var(--prin-bg) 78%, transparent) !important;
}
.l11-name-cell {
  min-width: 185px;
}
.l11-name-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--ink);
}
.l11-mini-badge {
  margin-left: 0 !important;
  font-size: 10.5px !important;
  padding: 1px 6px !important;
}
.l11-name-sub {
  font-size: 11.5px;
  color: var(--ink-3);
  margin-top: 2px;
}
.l11-metric-main {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  line-height: 1.45;
  font-weight: 600;
}
.l11-kind {
  display: inline-block;
  margin-top: 2px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ink-3);
  background: var(--bg2);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 0 5px;
  line-height: 1.45;
}
.l11-spec-lbl {
  font-size: 11px;
  color: var(--ink-3);
  margin-bottom: 1px;
}
.l11-action-cell {
  white-space: nowrap;
}
.l11-jump-btn {
  display: inline-flex;
  align-items: center;
  text-decoration: none !important;
  font-size: 12px;
  padding: 4px 10px;
}
.l11-empty {
  text-align: center !important;
  color: var(--ink-3);
  padding: 20px !important;
}
.l11-detail-card {
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--line));
  background: var(--vp-c-bg);
}
.l11-detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}
.l11-detail-title {
  font-size: 15px;
  color: var(--ink);
  margin-right: 8px;
}
.l11-detail-en {
  font-size: 12.5px;
  color: var(--ink-3);
}
.l11-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.l11-detail-box {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--paper);
}
.l11-detail-warn {
  background: var(--def-bg);
  border-color: color-mix(in srgb, var(--def) 26%, transparent);
}
.l11-detail-k {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 4px;
}
.l11-detail-v {
  font-size: 13px;
  line-height: 1.65;
  color: var(--ink-2);
}
.c-good {
  color: var(--ex);
}
.c-mid {
  color: var(--algo);
}
.c-bad {
  color: var(--warn);
}
@media (max-width: 720px) {
  .l11-detail-grid {
    grid-template-columns: 1fr;
  }
  .l11-search-label input {
    width: 170px;
  }
}
</style>
