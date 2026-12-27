<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

const activeTab = ref<'leftist' | 'fib'>('leftist')

/* ================= TAB 1：左式堆合并步进演示 ================= */
interface LNode {
  id: string
  key: number
  npl: number
  left: LNode | null
  right: LNode | null
}

interface LeftistStep {
  title: string
  phase: 'init' | 'descend' | 'base' | 'backtrack' | 'done'
  swapped: boolean
  swapNodeKey?: number
  highlightIds: string[]
  rightPathIds: string[]
  trees: { label: string; root: LNode | null }[]
  stack: string[]
  desc: string
}

function mk(id: string, key: number, left: LNode | null = null, right: LNode | null = null): LNode {
  const ln = left ? left.npl : -1
  const rn = right ? right.npl : -1
  return { id, key, npl: Math.min(ln, rn) + 1, left, right }
}

function cloneTree(n: LNode | null): LNode | null {
  if (!n) return null
  return { id: n.id, key: n.key, npl: n.npl, left: cloneTree(n.left), right: cloneTree(n.right) }
}

// 构造 PPT P11 经典实例的两棵左式堆
function buildPptHeaps() {
  const h1 = mk(
    'n3', 3,
    mk('n10', 10, mk('n21', 21), mk('n14', 14, mk('n23', 23), null)),
    mk('n8', 8, mk('n17', 17, mk('n26', 26), null), null)
  )
  const h2 = mk(
    'n6', 6,
    mk('n12', 12, mk('n18a', 18), mk('n24', 24, mk('n33', 33), null)),
    mk('n7', 7, mk('n37', 37), mk('n18b', 18))
  )
  return { h1, h2 }
}

function buildLeftistMergeSteps(): LeftistStep[] {
  const { h1, h2 } = buildPptHeaps()
  const steps: LeftistStep[] = []

  // Step 0: 初始两堆
  steps.push({
    title: '初始状态：两个待合并左式堆 H₁ 与 H₂',
    phase: 'init',
    swapped: false,
    highlightIds: ['n3', 'n6'],
    rightPathIds: ['n3', 'n8', 'n6', 'n7', 'n18b'],
    trees: [{ label: '左式堆 H₁（右路径 3→8）', root: cloneTree(h1) }, { label: '左式堆 H₂（右路径 6→7→18）', root: cloneTree(h2) }],
    stack: ['准备调用 Merge(3, 6)'],
    desc: '算法只沿两堆的右路径推进（图中高光节点）。比较根 3 与 6：3 ≤ 6，故 3 必为最终总根。'
  })

  // Step 1: 递归下降 3 vs 6 -> Merge(8, 6)
  steps.push({
    title: '递归第 1 步：3 ≤ 6，保留 3 的左子树，递归 Merge(8, 6)',
    phase: 'descend',
    swapped: false,
    highlightIds: ['n8', 'n6'],
    rightPathIds: ['n8', 'n6', 'n7', 'n18b'],
    trees: [{ label: '当前子堆 H₁.right（根 8）', root: cloneTree(h1.right) }, { label: '当前子堆 H₂（根 6）', root: cloneTree(h2) }],
    stack: ['Merge(3, 6)  [胜出根=3，等待新右子树]', '↳ Merge(8, 6)'],
    desc: '比较 8 与 6：6 < 8，故 6 胜出为本层子根，需继续将 6 的右子树（根 7）与 8 合并。'
  })

  // Step 2: 递归下降 8 vs 7
  steps.push({
    title: '递归第 2 步：6 < 8，保留 6 的左子树，递归 Merge(8, 7)',
    phase: 'descend',
    swapped: false,
    highlightIds: ['n8', 'n7'],
    rightPathIds: ['n8', 'n7', 'n18b'],
    trees: [{ label: '当前子堆（根 8）', root: cloneTree(h1.right) }, { label: '当前子堆（根 7）', root: cloneTree(h2.right) }],
    stack: ['Merge(3, 6)  [根=3]', 'Merge(8, 6)  [根=6]', '↳ Merge(8, 7)'],
    desc: '比较 8 与 7：7 < 8，故 7 胜出，将 7 的右子树（单节点 18）与 8 递归合并。'
  })

  // Step 3: 递归下降 8 vs 18
  steps.push({
    title: '递归第 3 步：7 < 8，递归 Merge(8, 18)',
    phase: 'descend',
    swapped: false,
    highlightIds: ['n8', 'n18b'],
    rightPathIds: ['n8', 'n18b'],
    trees: [{ label: '当前子堆（根 8）', root: cloneTree(h1.right) }, { label: '当前子堆（根 18）', root: cloneTree(h2.right!.right) }],
    stack: ['Merge(3, 6)  [根=3]', 'Merge(8, 6)  [根=6]', 'Merge(8, 7)  [根=7]', '↳ Merge(8, 18)'],
    desc: '比较 8 与 18：8 ≤ 18，故 8 胜出，将 8 的右子树（NULL）与 18 递归合并。'
  })

  // Step 4: 递归基 Merge(NULL, 18)
  const sub18 = cloneTree(h2.right!.right)!
  steps.push({
    title: '递归基（Base Case）：Merge(NULL, 18) 直接返回 18',
    phase: 'base',
    swapped: false,
    highlightIds: ['n18b'],
    rightPathIds: ['n18b'],
    trees: [{ label: '返回结果（单节点 18）', root: cloneTree(sub18) }],
    stack: ['Merge(3, 6)  [根=3]', 'Merge(8, 6)  [根=6]', 'Merge(8, 7)  [根=7]', 'Merge(8, 18) [根=8]', '↳ Merge(NULL, 18) ⇒ 返回 18(npl=0)'],
    desc: '遇到空堆！直接返回非空堆 18（npl = 0），开始逐层自底向上回溯挂接与左式性检验。'
  })

  // Step 5: 回溯到 8
  const sub8 = mk('n8', 8, cloneTree(h1.right!.left), cloneTree(sub18))
  steps.push({
    title: '回溯第 1 层（节点 8）：挂接右子 18，检验左式性',
    phase: 'backtrack',
    swapped: false,
    highlightIds: ['n8', 'n18b'],
    rightPathIds: ['n8', 'n18b'],
    trees: [{ label: '回溯返回子堆（根 8）', root: cloneTree(sub8) }],
    stack: ['Merge(3, 6)  [根=3]', 'Merge(8, 6)  [根=6]', 'Merge(8, 7)  [根=7]', '✓ Merge(8, 18) ⇒ 返回 8(npl=1)'],
    desc: '将 18 挂为 8.right。检验：npl(L=17) = 0 ≥ npl(R=18) = 0，满足左式性无需交换！更新 npl(8) = 0 + 1 = 1。'
  })

  // Step 6: 回溯到 7（交换前违规 -> 触发交换！）
  const sub7Before = { id: 'n7', key: 7, npl: 1, left: cloneTree(h2.right!.left), right: cloneTree(sub8) }
  steps.push({
    title: '回溯第 2 层（节点 7）：挂接右子 8 → 发现 npl(L) < npl(R)！',
    phase: 'backtrack',
    swapped: false,
    highlightIds: ['n7', 'n37', 'n8'],
    rightPathIds: ['n7', 'n8'],
    trees: [{ label: '节点 7 挂接后（交换前违规！）', root: cloneTree(sub7Before) }],
    stack: ['Merge(3, 6)  [根=3]', 'Merge(8, 6)  [根=6]', '⚠ Merge(8, 7)：npl(37)=0 < npl(8)=1，触发交换！'],
    desc: '将子堆 8(npl=1) 挂为 7.right。但 7 的左子 37 的 npl = 0 < 右子 8 的 npl = 1，违反左式性质！'
  })

  const sub7After = mk('n7', 7, cloneTree(sub8), cloneTree(h2.right!.left))
  steps.push({
    title: '回溯第 2 层（节点 7）：交换左右子树，更新 npl(7) = 1',
    phase: 'backtrack',
    swapped: true,
    swapNodeKey: 7,
    highlightIds: ['n7', 'n8', 'n37'],
    rightPathIds: ['n7', 'n37'],
    trees: [{ label: '节点 7 交换后（恢复左式堆）', root: cloneTree(sub7After) }],
    stack: ['Merge(3, 6)  [根=3]', 'Merge(8, 6)  [根=6]', '✓ Merge(8, 7) ⇒ 交换后返回 7(npl=1)'],
    desc: '对调 7 的左右子树（8 移至左侧，37 移至右侧），重算 npl(7) = npl(37) + 1 = 0 + 1 = 1。'
  })

  // Step 8: 回溯到 6
  const sub6 = mk('n6', 6, cloneTree(h2.left), cloneTree(sub7After))
  steps.push({
    title: '回溯第 3 层（节点 6）：挂接右子 7，npl(12)=1 ≥ npl(7)=1 不交换',
    phase: 'backtrack',
    swapped: false,
    highlightIds: ['n6', 'n12', 'n7'],
    rightPathIds: ['n6', 'n7', 'n37'],
    trees: [{ label: '回溯返回子堆（根 6）', root: cloneTree(sub6) }],
    stack: ['Merge(3, 6)  [根=3]', '✓ Merge(8, 6) ⇒ 返回 6(npl=2)'],
    desc: '将 7(npl=1) 挂为 6.right。检验：npl(L=12) = 1 ≥ npl(R=7) = 1，合法无需交换！更新 npl(6) = 1 + 1 = 2。'
  })

  // Step 9: 回溯到 3（违规 -> 触发交换！）
  const sub3Before = { id: 'n3', key: 3, npl: 2, left: cloneTree(h1.left), right: cloneTree(sub6) }
  steps.push({
    title: '回溯第 4 层（节点 3）：挂接右子 6 → 再次发现 npl(L) < npl(R)！',
    phase: 'backtrack',
    swapped: false,
    highlightIds: ['n3', 'n10', 'n6'],
    rightPathIds: ['n3', 'n6'],
    trees: [{ label: '节点 3 挂接后（交换前违规！）', root: cloneTree(sub3Before) }],
    stack: ['⚠ Merge(3, 6)：npl(10)=1 < npl(6)=2，触发左右子树交换！'],
    desc: '将 6(npl=2) 挂为 3.right。左子 10 的 npl = 1 < 右子 6 的 npl = 2，再次触发左右子树对换！'
  })

  // Step 10: 最终合并完成
  const sub3After = mk('n3', 3, cloneTree(sub6), cloneTree(h1.left))
  steps.push({
    title: '合并完成！交换 3 的左右子树，最终左式堆根 3（npl = 2）',
    phase: 'done',
    swapped: true,
    swapNodeKey: 3,
    highlightIds: ['n3', 'n6', 'n10'],
    rightPathIds: ['n3', 'n10', 'n14'],
    trees: [{ label: '最终左式堆（共 16 节点，右路径仅 3 节点）', root: cloneTree(sub3After) }],
    stack: ['✓ Merge(3, 6) 圆满完成！总时间 O(log n₁ + log n₂)'],
    desc: '交换后 6(npl=2) 为左子树、10(npl=1) 为右子树，npl(3) = 1 + 1 = 2。新右路径 3→10→14 仅 3 个节点（≤ ⌊log₂(17)⌋ = 4）。'
  })

  return steps
}

const leftistSteps = buildLeftistMergeSteps()
const lIdx = ref(0)
const lCur = computed(() => leftistSteps[lIdx.value])
const lPlaying = ref(false)
let lTimer: ReturnType<typeof setInterval> | null = null

function stopLPlay() {
  if (lTimer) { clearInterval(lTimer); lTimer = null }
  lPlaying.value = false
}

function toggleLPlay() {
  if (lPlaying.value) { stopLPlay(); return }
  if (lIdx.value >= leftistSteps.length - 1) lIdx.value = 0
  lPlaying.value = true
  lTimer = setInterval(() => {
    if (lIdx.value < leftistSteps.length - 1) lIdx.value++
    else stopLPlay()
  }, 1300)
}

// 简洁的二叉树中序 X 坐标自动布局
interface LayoutNode {
  id: string
  key: number
  npl: number
  x: number
  y: number
}
interface LayoutEdge {
  x1: number; y1: number; x2: number; y2: number
  toId: string
  isRight: boolean
}

function layoutBinaryTree(root: LNode | null, offsetX: number, width: number, topY = 38, levelH = 44) {
  const nodes: LayoutNode[] = []
  const edges: LayoutEdge[] = []
  if (!root) return { nodes, edges }

  // 先用中序顺序给每个节点分配槽号 0..cnt-1
  const order = new Map<string, number>()
  let cnt = 0
  const dfsOrder = (n: LNode | null) => {
    if (!n) return
    dfsOrder(n.left)
    order.set(n.id, cnt++)
    dfsOrder(n.right)
  }
  dfsOrder(root)

  const stepX = cnt > 1 ? width / (cnt - 1) : 0
  const pos = new Map<string, { x: number; y: number }>()

  const dfsPos = (n: LNode | null, depth: number) => {
    if (!n) return
    const ox = cnt === 1 ? offsetX + width / 2 : offsetX + order.get(n.id)! * stepX
    const oy = topY + depth * levelH
    pos.set(n.id, { x: ox, y: oy })
    nodes.push({ id: n.id, key: n.key, npl: n.npl, x: ox, y: oy })
    if (n.left) {
      dfsPos(n.left, depth + 1)
      const c = pos.get(n.left.id)!
      edges.push({ x1: ox, y1: oy, x2: c.x, y2: c.y, toId: n.left.id, isRight: false })
    }
    if (n.right) {
      dfsPos(n.right, depth + 1)
      const c = pos.get(n.right.id)!
      edges.push({ x1: ox, y1: oy, x2: c.x, y2: c.y, toId: n.right.id, isRight: true })
    }
  }
  dfsPos(root, 0)
  return { nodes, edges }
}

const leftistVisual = computed(() => {
  const trees = lCur.value.trees
  if (trees.length === 2) {
    const leftL = layoutBinaryTree(trees[0].root, 32, 260, 44, 44)
    const rightL = layoutBinaryTree(trees[1].root, 356, 260, 44, 44)
    return {
      viewBox: '0 0 650 260',
      groups: [
        { label: trees[0].label, labelX: 162, ...leftL },
        { label: trees[1].label, labelX: 486, ...rightL }
      ]
    }
  }
  const single = layoutBinaryTree(trees[0].root, 40, 570, 44, 42)
  return {
    viewBox: '0 0 650 285',
    groups: [{ label: trees[0].label, labelX: 325, ...single }]
  }
})

/* ================= TAB 2：斐波那契堆级联剪枝 + 实时势能仪表盘 ================= */
interface FibNode {
  id: string
  key: number
  mark: boolean
  children: FibNode[]
}

interface FibStep {
  roots: FibNode[]
  minId: string
  highlightId: string | null
  cutEdgeParentId: string | null
  actualCost: number     // 本次 Decrease-Key 累计剪枝次数 c_i
  baseT: number          // 操作前根数 t0
  baseM: number          // 操作前标黑数 m0
  desc: string
}

function cloneFib(list: FibNode[]): FibNode[] {
  return list.map((n) => ({ id: n.id, key: n.key, mark: n.mark, children: cloneFib(n.children) }))
}

function countMarks(list: FibNode[]): number {
  let m = 0
  const walk = (n: FibNode) => {
    if (n.mark) m++
    for (const c of n.children) walk(c)
  }
  for (const r of list) walk(r)
  return m
}

function findMinId(roots: FibNode[]): string {
  let best = roots[0]
  for (const r of roots) if (r.key < best.key) best = r
  return best.id
}

function buildInitialFibRoots(): FibNode[] {
  // 对齐 PPT P23 / CLRS 图 19.4(a)：根链表 7(min), 18[M], 38
  return [
    {
      id: 'f7', key: 7, mark: false,
      children: [
        {
          id: 'f24', key: 24, mark: false,
          children: [
            { id: 'f26', key: 26, mark: true, children: [{ id: 'f35', key: 35, mark: false, children: [] }] },
            { id: 'f46', key: 46, mark: false, children: [] }
          ]
        },
        { id: 'f17', key: 17, mark: false, children: [{ id: 'f30', key: 30, mark: false, children: [] }] },
        { id: 'f23', key: 23, mark: false, children: [] }
      ]
    },
    {
      id: 'f18', key: 18, mark: true,
      children: [
        { id: 'f21', key: 21, mark: false, children: [{ id: 'f52', key: 52, mark: false, children: [] }] },
        { id: 'f39', key: 39, mark: true, children: [] }
      ]
    },
    {
      id: 'f38', key: 38, mark: false,
      children: [{ id: 'f41', key: 41, mark: false, children: [] }]
    }
  ]
}

// 通用 Decrease-Key 步进轨迹生成器
function generateDecreaseKeySteps(startRoots: FibNode[], targetId: string, newKey: number): FibStep[] {
  const roots = cloneFib(startRoots)
  const baseT = roots.length
  const baseM = countMarks(roots)
  const steps: FibStep[] = []

  // 寻找目标节点及其父链（从底向上：[target, parent, grandParent, ...]）
  const path: FibNode[] = []
  const findPath = (list: FibNode[]): boolean => {
    for (const n of list) {
      if (n.id === targetId) {
        path.push(n)
        return true
      }
      if (findPath(n.children)) {
        path.push(n)
        return true
      }
    }
    return false
  }
  findPath(roots)
  if (path.length === 0) return steps

  const target = path[0]
  const oldKey = target.key

  steps.push({
    roots: cloneFib(roots),
    minId: findMinId(roots),
    highlightId: target.id,
    cutEdgeParentId: path.length > 1 ? path[1].id : null,
    actualCost: 0,
    baseT, baseM,
    desc: `准备执行 Decrease-Key(${oldKey} → ${newKey})。操作前：根树数 t = ${baseT}，标记数 m = ${baseM}，势能 Φ = ${baseT} + 2×${baseM} = ${baseT + 2 * baseM}。`
  })

  target.key = newKey
  if (path.length === 1 || target.key >= path[1].key) {
    steps.push({
      roots: cloneFib(roots),
      minId: findMinId(roots),
      highlightId: target.id,
      cutEdgeParentId: null,
      actualCost: 1,
      baseT, baseM,
      desc: `键值已改写为 ${newKey}，未破坏最小堆序（${path.length === 1 ? '本身为根' : `≥ 父键 ${path[1].key}`}），无需剪枝！真实代价 O(1)，ΔΦ = 0。`
    })
    return steps
  }

  // 违反堆序 -> 第 1 次 CUT(x, y)
  let c = 1
  const p = path[1]
  p.children = p.children.filter((ch) => ch.id !== target.id)
  const hadMark = target.mark
  target.mark = false
  roots.unshift(target)

  steps.push({
    roots: cloneFib(roots),
    minId: findMinId(roots),
    highlightId: target.id,
    cutEdgeParentId: p.id,
    actualCost: c,
    baseT, baseM,
    desc: `第 1 剪 CUT(${newKey}, ${p.key})：${newKey} < ${p.key} 违反最小堆序，剪断并挂入根链表${hadMark ? '（清除自身标记）' : ''}，更新 H.min = ${roots.find((r) => r.id === findMinId(roots))?.key}。接着执行 CASCADING-CUT(${p.key})。`
  })

  // 沿父链执行 CASCADING-CUT
  for (let i = 1; i < path.length; i++) {
    const y = path[i]
    const isRoot = i === path.length - 1
    if (isRoot) {
      steps.push({
        roots: cloneFib(roots),
        minId: findMinId(roots),
        highlightId: y.id,
        cutEdgeParentId: null,
        actualCost: c,
        baseT, baseM,
        desc: `CASCADING-CUT(${y.key})：${y.key} 已是根节点（z == NIL），级联剪枝圆满结束！真实剪枝 c = ${c}，势能变化 ΔΦ = ${(roots.length - baseT) + 2 * (countMarks(roots) - baseM)}，完美抵消成均摊 O(1)！`
      })
      break
    }
    const z = path[i + 1]
    if (!y.mark) {
      y.mark = true
      steps.push({
        roots: cloneFib(roots),
        minId: findMinId(roots),
        highlightId: y.id,
        cutEdgeParentId: null,
        actualCost: c,
        baseT, baseM,
        desc: `CASCADING-CUT(${y.key})：${y.key} 此前未失去过孩子（mark == FALSE），将其标黑（mark = TRUE）并停止递归！真实代价 c = ${c}，ΔΦ = ${(roots.length - baseT) + 2 * (countMarks(roots) - baseM)}，均摊 O(1)。`
      })
      break
    } else {
      // mark == TRUE：剪断 y 挂入根链表并清除 y.mark，继续向上级联！
      c++
      z.children = z.children.filter((ch) => ch.id !== y.id)
      y.mark = false
      roots.unshift(y)
      steps.push({
        roots: cloneFib(roots),
        minId: findMinId(roots),
        highlightId: y.id,
        cutEdgeParentId: z.id,
        actualCost: c,
        baseT, baseM,
        desc: `第 ${c} 剪 CASCADING-CUT(${y.key})：${y.key} 早已带标（mark == TRUE），现失去第 2 个孩子！立刻将 ${y.key} 剪入根链表并清标（mark = FALSE）——根数 +1 但标黑数 -1，势能净降 1 单位，正好支付本步剪枝开销！继续考察父节点 ${z.key}。`
      })
    }
  }
  return steps
}

const fibRoots = ref<FibNode[]>(buildInitialFibRoots())
const fibSteps = ref<FibStep[]>([
  {
    roots: buildInitialFibRoots(),
    minId: 'f7',
    highlightId: null,
    cutEdgeParentId: null,
    actualCost: 0,
    baseT: 3,
    baseM: 3,
    desc: '初始斐波那契堆（对应教材经典示例）。点击下方按钮依次体验「46 → 15（标黑停止）」与「35 → 5（连锁级联剪枝 + 势能精确抵消）」。'
  }
])
const fIdx = ref(0)
const fCur = computed(() => fibSteps.value[fIdx.value])
const fPlaying = ref(false)
let fTimer: ReturnType<typeof setInterval> | null = null

function stopFPlay() {
  if (fTimer) { clearInterval(fTimer); fTimer = null }
  fPlaying.value = false
}

onUnmounted(() => {
  stopLPlay()
  stopFPlay()
})

function resetFib() {
  stopFPlay()
  fibRoots.value = buildInitialFibRoots()
  fibSteps.value = [
    {
      roots: buildInitialFibRoots(),
      minId: 'f7',
      highlightId: null,
      cutEdgeParentId: null,
      actualCost: 0,
      baseT: 3,
      baseM: 3,
      desc: '已重置为初始斐波那契堆（t = 3, m = 3, Φ = 9）。'
    }
  ]
  fIdx.value = 0
}

function runFibPreset1() {
  stopFPlay()
  const init = buildInitialFibRoots()
  const steps = generateDecreaseKeySteps(init, 'f46', 15)
  fibSteps.value = steps
  fibRoots.value = cloneFib(steps[steps.length - 1].roots)
  fIdx.value = 0
}

function runFibPreset2() {
  stopFPlay()
  // 先完成 46 -> 15（让 24.mark = true），再执行 35 -> 5 触发 3 步连锁级联剪枝！
  const afterP1 = generateDecreaseKeySteps(buildInitialFibRoots(), 'f46', 15)
  const start = cloneFib(afterP1[afterP1.length - 1].roots)
  const steps = generateDecreaseKeySteps(start, 'f35', 5)
  fibSteps.value = steps
  fibRoots.value = cloneFib(steps[steps.length - 1].roots)
  fIdx.value = 0
}

function runFibPresetDeep() {
  stopFPlay()
  // 构造一条 4 层全标黑链：根 10 -> 20[M] -> 30[M] -> 40[M] -> 50，降低 50 -> 2 演示 4 步级联剪枝势能暴降！
  const deepRoots: FibNode[] = [
    {
      id: 'd10', key: 10, mark: false,
      children: [
        {
          id: 'd20', key: 20, mark: true,
          children: [
            {
              id: 'd30', key: 30, mark: true,
              children: [
                {
                  id: 'd40', key: 40, mark: true,
                  children: [{ id: 'd50', key: 50, mark: false, children: [] }]
                }
              ]
            },
            { id: 'd35', key: 35, mark: false, children: [] }
          ]
        },
        { id: 'd25', key: 25, mark: false, children: [] }
      ]
    },
    { id: 'd14', key: 14, mark: false, children: [{ id: 'd28', key: 28, mark: false, children: [] }] }
  ]
  const steps = generateDecreaseKeySteps(deepRoots, 'd50', 2)
  fibSteps.value = steps
  fibRoots.value = cloneFib(steps[steps.length - 1].roots)
  fIdx.value = 0
}

function toggleFPlay() {
  if (fPlaying.value) { stopFPlay(); return }
  if (fIdx.value >= fibSteps.value.length - 1) fIdx.value = 0
  fPlaying.value = true
  fTimer = setInterval(() => {
    if (fIdx.value < fibSteps.value.length - 1) fIdx.value++
    else stopFPlay()
  }, 1350)
}

// 势能仪表盘数值
const fibStats = computed(() => {
  const s = fCur.value
  const t = s.roots.length
  const m = countMarks(s.roots)
  const phi = t + 2 * m
  const phi0 = s.baseT + 2 * s.baseM
  const dt = t - s.baseT
  const dm = m - s.baseM
  const dPhi = phi - phi0
  const amort = s.actualCost + dPhi
  return { t, m, phi, phi0, dt, dm, dPhi, c: s.actualCost, amort }
})

// 多叉森林自动布局
interface FLayoutNode {
  id: string; key: number; mark: boolean; isRoot: boolean; isMin: boolean
  x: number; y: number
}
interface FLayoutEdge { x1: number; y1: number; x2: number; y2: number }

const fibVisual = computed(() => {
  const roots = fCur.value.roots
  const nodes: FLayoutNode[] = []
  const edges: FLayoutEdge[] = []
  const rootXs: number[] = []

  // 计算每棵子树所需的叶子宽度单位
  const leafSpan = (n: FibNode): number => {
    if (n.children.length === 0) return 1
    return n.children.reduce((acc, ch) => acc + leafSpan(ch), 0)
  }

  const totalUnits = roots.reduce((acc, r) => acc + Math.max(1, leafSpan(r)), 0)
  const padX = 36
  const usableW = 660 - 2 * padX
  const unitW = totalUnits > 1 ? usableW / totalUnits : usableW

  let cursor = padX
  const place = (n: FibNode, leftX: number, spanUnits: number, depth: number, isRoot: boolean): { x: number; y: number } => {
    const x = leftX + (spanUnits * unitW) / 2
    const y = 52 + depth * 52
    nodes.push({
      id: n.id,
      key: n.key,
      mark: n.mark,
      isRoot,
      isMin: n.id === fCur.value.minId,
      x,
      y
    })
    let childLeft = leftX
    for (const ch of n.children) {
      const sp = leafSpan(ch)
      const cp = place(ch, childLeft, sp, depth + 1, false)
      edges.push({ x1: x, y1: y, x2: cp.x, y2: cp.y })
      childLeft += sp * unitW
    }
    return { x, y }
  }

  for (const r of roots) {
    const sp = Math.max(1, leafSpan(r))
    const p = place(r, cursor, sp, 0, true)
    rootXs.push(p.x)
    cursor += sp * unitW
  }

  return { nodes, edges, rootXs }
})
</script>

<template>
  <Widget title="可并堆双场景交互演示器（左式堆合并 & 斐波那契堆级联剪枝）">
    <div class="ctrl" style="margin-top:0">
      <div class="seg">
        <button :class="{ on: activeTab === 'leftist' }" @click="activeTab = 'leftist'; stopFPlay()">
          Tab 1 · 左式堆右路径合并与交换
        </button>
        <button :class="{ on: activeTab === 'fib' }" @click="activeTab = 'fib'; stopLPlay()">
          Tab 2 · 斐波那契堆级联剪枝 + 势能仪表盘
        </button>
      </div>
    </div>

    <!-- ============ TAB 1：左式堆 ============ -->
    <div v-if="activeTab === 'leftist'">
      <p class="widget-note">
        采用课件经典实例（根 <code>3</code> 与根 <code>6</code> 两堆合并），节点内大字为 <b>key</b>、右下小标为 <b>npl</b>（口径：<code>npl(NULL) = -1</code>）。
      </p>

      <div class="ctrl">
        <button class="btn" :disabled="lIdx <= 0" @click="stopLPlay(); lIdx--">◀ 上一步</button>
        <button class="btn primary" :disabled="lIdx >= leftistSteps.length - 1" @click="stopLPlay(); lIdx++">下一步 ▶</button>
        <button class="btn" @click="toggleLPlay">{{ lPlaying ? '暂停播放' : '自动播放' }}</button>
        <button class="btn" @click="stopLPlay(); lIdx = 0">回到初始</button>
        <span class="muted" style="font-size:13px">步骤 {{ lIdx + 1 }} / {{ leftistSteps.length }}</span>
        <span v-if="lCur.swapped" class="swap-pill">⇄ 本步触发左右子树交换（节点 {{ lCur.swapNodeKey }}）</span>
      </div>

      <div class="stage-box">
        <div class="stage-title">{{ lCur.title }}</div>
        <svg :viewBox="leftistVisual.viewBox" role="img" aria-label="左式堆合并步进图">
          <g v-for="(g, gi) in leftistVisual.groups" :key="'lg-' + gi">
            <text :x="g.labelX" y="18" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--ink-2)">
              {{ g.label }}
            </text>
            <line
              v-for="(e, ei) in g.edges"
              :key="'le-' + gi + '-' + ei"
              :x1="e.x1" :y1="e.y1" :x2="e.x2" :y2="e.y2"
              :style="{
                stroke: e.isRight && lCur.rightPathIds.includes(e.toId) ? 'var(--accent)' : 'var(--svg-edge)',
                strokeWidth: e.isRight && lCur.rightPathIds.includes(e.toId) ? 2.6 : 1.7
              }"
            />
            <g v-for="n in g.nodes" :key="'ln-' + n.id">
              <circle
                :cx="n.x" :cy="n.y" r="15.5"
                :style="{
                  fill: lCur.highlightIds.includes(n.id)
                    ? (lCur.swapped ? 'var(--svg-ok-fill)' : 'var(--svg-accent-fill)')
                    : lCur.rightPathIds.includes(n.id)
                      ? 'var(--svg-algo-fill)'
                      : 'var(--svg-node-bg)',
                  stroke: lCur.highlightIds.includes(n.id)
                    ? (lCur.swapped ? 'var(--ex)' : 'var(--accent)')
                    : lCur.rightPathIds.includes(n.id)
                      ? 'var(--algo)'
                      : 'var(--svg-node-stroke)',
                  strokeWidth: lCur.highlightIds.includes(n.id) ? 2.4 : 1.6
                }"
              />
              <text :x="n.x" :y="n.y" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700" style="fill:var(--ink)">
                {{ n.key }}
              </text>
              <circle :cx="n.x + 13" :cy="n.y + 11" r="7.5" style="fill:var(--bg2); stroke:var(--line); stroke-width:1" />
              <text :x="n.x + 13" :y="n.y + 11" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" style="fill:var(--prin)">
                {{ n.npl }}
              </text>
            </g>
          </g>
        </svg>
      </div>

      <div class="two-col-mini">
        <div class="out prose">
          <span class="lbl">当前步骤解析</span>
          {{ lCur.desc }}
        </div>
        <div class="out" style="font-size:12.5px">
          <span class="lbl">递归调用栈轨迹</span>
          <div v-for="(line, i) in lCur.stack" :key="i">{{ line }}</div>
        </div>
      </div>
    </div>

    <!-- ============ TAB 2：斐波那契堆 ============ -->
    <div v-else>
      <p class="widget-note">
        观察 <b>Decrease-Key</b> 触发 <code>CUT</code> 与 <code>CASCADING-CUT</code> 时，势能函数
        <b>Φ(H) = t(H) + 2m(H)</b> 如何让每多一次剪枝（真实代价 +1）同时令势能净降 1 单位，精确抵消成均摊 <b>O(1)</b>！
        （深底白字节点表示 <code>mark = TRUE</code> 已失一子。）
      </p>

      <div class="ctrl">
        <button class="btn primary" @click="runFibPreset1">演示 1：46 → 15（首次标黑停止）</button>
        <button class="btn primary" @click="runFibPreset2">演示 2：35 → 5（连锁级联剪枝！）</button>
        <button class="btn" @click="runFibPresetDeep">演示 3：4 层满标黑链暴降</button>
        <button class="btn" @click="resetFib">重置</button>
      </div>

      <div v-if="fibSteps.length > 1" class="ctrl">
        <button class="btn" :disabled="fIdx <= 0" @click="stopFPlay(); fIdx--">◀ 上一步</button>
        <button class="btn primary" :disabled="fIdx >= fibSteps.length - 1" @click="stopFPlay(); fIdx++">下一步 ▶</button>
        <button class="btn" @click="toggleFPlay">{{ fPlaying ? '暂停播放' : '自动播放' }}</button>
        <span class="muted" style="font-size:13px">步骤 {{ fIdx + 1 }} / {{ fibSteps.length }}</span>
      </div>

      <!-- 实时势能仪表盘 -->
      <div class="stats">
        <div class="stat">
          <b>{{ fibStats.t }} <small class="delta">({{ fibStats.dt >= 0 ? '+' + fibStats.dt : fibStats.dt }})</small></b>
          <span>根链表树数 t(H)</span>
        </div>
        <div class="stat">
          <b>{{ fibStats.m }} <small class="delta">({{ fibStats.dm >= 0 ? '+' + fibStats.dm : fibStats.dm }})</small></b>
          <span>标黑节点数 m(H)</span>
        </div>
        <div class="stat">
          <b>{{ fibStats.phi }} <small class="delta">(ΔΦ = {{ fibStats.dPhi >= 0 ? '+' + fibStats.dPhi : fibStats.dPhi }})</small></b>
          <span>当前势能 Φ = t + 2m</span>
        </div>
        <div class="stat">
          <b class="ok-c">{{ fibStats.c }} + ({{ fibStats.dPhi }}) = {{ fibStats.amort }}</b>
          <span>真实步数 cᵢ + ΔΦ = 均摊 O(1)</span>
        </div>
      </div>

      <div class="stage-box">
        <svg viewBox="0 0 660 288" role="img" aria-label="斐波那契堆森林与级联剪枝状态图">
          <!-- 根链表虚线连接 -->
          <line
            v-if="fibVisual.rootXs.length > 1"
            :x1="fibVisual.rootXs[0]"
            y1="52"
            :x2="fibVisual.rootXs[fibVisual.rootXs.length - 1]"
            y2="52"
            style="stroke:var(--prin); stroke-width:1.8; stroke-dasharray:5 4"
          />

          <!-- 父子连边 -->
          <line
            v-for="(e, ei) in fibVisual.edges"
            :key="'fe-' + ei"
            :x1="e.x1" :y1="e.y1" :x2="e.x2" :y2="e.y2"
            style="stroke:var(--svg-edge); stroke-width:1.8"
          />

          <!-- 节点 -->
          <g v-for="n in fibVisual.nodes" :key="'fn-' + n.id">
            <!-- H.min 箭头 -->
            <g v-if="n.isMin">
              <text :x="n.x" y="16" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--ex)">H.min</text>
              <line :x1="n.x" y1="21" :x2="n.x" y2="33" style="stroke:var(--ex); stroke-width:2" />
            </g>

            <circle
              :cx="n.x" :cy="n.y" r="16.5"
              :style="{
                fill: n.mark
                  ? 'var(--svg-rb-black)'
                  : n.id === fCur.highlightId
                    ? 'var(--svg-accent-fill)'
                    : n.isMin
                      ? 'var(--svg-ok-fill)'
                      : 'var(--svg-node-bg)',
                stroke: n.id === fCur.highlightId
                  ? 'var(--accent)'
                  : n.mark
                    ? 'var(--warn)'
                    : n.isMin
                      ? 'var(--ex)'
                      : 'var(--svg-node-stroke)',
                strokeWidth: n.id === fCur.highlightId || n.mark ? 2.5 : 1.7
              }"
            />
            <text
              :x="n.x" :y="n.y"
              text-anchor="middle" dominant-baseline="central"
              font-size="12.5" font-weight="700"
              :style="{ fill: n.mark ? '#ffffff' : 'var(--ink)' }"
            >
              {{ n.key }}
            </text>
            <text
              v-if="n.mark"
              :x="n.x + 17" :y="n.y - 12"
              font-size="9.5" font-weight="700"
              style="fill:var(--warn)"
            >
              M
            </text>
          </g>
        </svg>
      </div>

      <div class="out prose" style="margin-top:10px">
        <span class="lbl">级联剪枝与势能抵消解说</span>
        {{ fCur.desc }}
      </div>
    </div>
  </Widget>
</template>

<style scoped>
.swap-pill {
  font-size: 12px;
  font-weight: 700;
  color: var(--warn);
  background: var(--warn-bg);
  border: 1px solid color-mix(in srgb, var(--warn) 35%, transparent);
  padding: 3px 10px;
  border-radius: 99px;
}
.stage-box {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--diagram-bg);
  padding: 12px 10px 8px;
  margin-top: 10px;
}
.stage-title {
  text-align: center;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
  margin-bottom: 6px;
}
.stage-box svg {
  width: 100%;
  height: auto;
  display: block;
}
.two-col-mini {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 10px;
  margin-top: 10px;
}
.delta {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-3);
}
@media (max-width: 680px) {
  .two-col-mini { grid-template-columns: 1fr; }
}
</style>
