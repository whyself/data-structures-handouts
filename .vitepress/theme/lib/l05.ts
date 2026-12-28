// 第 05 讲：m 阶 B 树（Order m，对齐本课 B树.ppt 口径）分步可视化引擎

export interface BNode {
  id: number
  keys: number[]
  children: BNode[]
}

export type HighlightKind = 'accent' | 'ok' | 'warn' | 'borrow'

export interface BTreeStep {
  title: string
  tag: string
  desc: string
  root: BNode | null
  highlightNodes: Record<number, HighlightKind>
  highlightKeys: Record<string, HighlightKind> // `${nodeId}:${keyVal}`
  ioNote: string
}

let nextNodeId = 1
function allocId(): number {
  return nextNodeId++
}

export function resetIdCounter(start = 1) {
  nextNodeId = start
}

export function cloneTree(node: BNode | null): BNode | null {
  if (!node) return null
  return {
    id: node.id,
    keys: [...node.keys],
    children: node.children.map((c) => cloneTree(c)!)
  }
}

export function countKeys(node: BNode | null): number {
  if (!node) return 0
  return node.keys.length + node.children.reduce((acc, c) => acc + countKeys(c), 0)
}

export function countNodes(node: BNode | null): number {
  if (!node) return 0
  return 1 + node.children.reduce((acc, c) => acc + countNodes(c), 0)
}

export function treeHeight(node: BNode | null): number {
  if (!node) return 0
  if (node.children.length === 0) return 1
  return 1 + treeHeight(node.children[0])
}

export function makeNode(keys: number[], children: BNode[] = []): BNode {
  return { id: allocId(), keys: [...keys], children }
}

/** 构造 B树.ppt P17 经典 3 阶删除演示树 */
export function buildPptDeleteTree(): BNode {
  resetIdCounter(1)
  const d = makeNode([10])
  const e = makeNode([40])
  const f = makeNode([55, 58])
  const g = makeNode([65])
  const h = makeNode([75, 80])
  const b = makeNode([30], [d, e])
  const c = makeNode([60, 70], [f, g, h])
  return makeNode([50], [b, c])
}

/** 构造用于演示「向左兄弟借键」与「兄弟合并触发根降高」的 3 阶树 */
export function buildShrinkDemoTree(): BNode {
  resetIdCounter(1)
  const n1 = makeNode([10, 20])
  const n2 = makeNode([40])
  const n3 = makeNode([60])
  const n4 = makeNode([80])
  const left = makeNode([30], [n1, n2])
  const right = makeNode([70], [n3, n4])
  return makeNode([50], [left, right])
}

/** m 阶 B 树插入并录制完整分步快照（对齐 B树.ppt P10-P14） */
export function insertWithSteps(
  initRoot: BNode | null,
  order: number,
  key: number
): { root: BNode; steps: BTreeStep[] } {
  const maxKeys = order - 1
  const midIdx = Math.ceil(order / 2) - 1 // 1-based ceil(m/2) 对应 0-based 下标
  const steps: BTreeStep[] = []
  let root = cloneTree(initRoot)

  if (!root) {
    root = makeNode([key])
    steps.push({
      title: `插入 ${key}：创建根节点`,
      tag: '建根',
      desc: `树为空，新建根节点 [${key}]（树高由 0 增至 1）。`,
      root: cloneTree(root),
      highlightNodes: { [root.id]: 'ok' },
      highlightKeys: { [`${root.id}:${key}`]: 'ok' },
      ioNote: '写回新根节点（1 次写盘）'
    })
    return { root, steps }
  }

  // 向下查找底层叶节点，同时保存路径
  const path: { node: BNode; childIdx: number }[] = []
  let cur = root
  while (true) {
    let i = 0
    while (i < cur.keys.length && key > cur.keys[i]) i++
    if (i < cur.keys.length && cur.keys[i] === key) {
      steps.push({
        title: `插入 ${key}：关键码已存在`,
        tag: '命中跳过',
        desc: `在节点 [${cur.keys.join(', ')}] 中找到相同关键码 ${key}，无需重复插入。`,
        root: cloneTree(root),
        highlightNodes: { [cur.id]: 'accent' },
        highlightKeys: { [`${cur.id}:${key}`]: 'accent' },
        ioNote: `沿根下行读 ${path.length + 1} 块，0 次写盘`
      })
      return { root, steps }
    }
    if (cur.children.length === 0) break
    path.push({ node: cur, childIdx: i })
    cur = cur.children[i]
  }

  // 插入到叶节点
  let pos = 0
  while (pos < cur.keys.length && key > cur.keys[pos]) pos++
  cur.keys.splice(pos, 0, key)

  const overflow = cur.keys.length > maxKeys
  steps.push({
    title: `插入 ${key} 至叶节点${overflow ? '（触发溢出！）' : ''}`,
    tag: overflow ? '溢出待分裂' : '直接插入',
    desc: overflow
      ? `将 ${key} 写入底层叶节点得 [${cur.keys.join(', ')}]，关键码数 ${cur.keys.length} > m-1 = ${maxKeys}，准备按第 ⌈m/2⌉ 键分裂！`
      : `将 ${key} 写入底层叶节点得 [${cur.keys.join(', ')}]，关键码数 ≤ ${maxKeys}，直接写回磁盘结束。`,
    root: cloneTree(root),
    highlightNodes: { [cur.id]: overflow ? 'warn' : 'ok' },
    highlightKeys: { [`${cur.id}:${key}`]: overflow ? 'warn' : 'ok' },
    ioNote: overflow ? '叶节点溢出，开始向上分裂回溯' : `下行读 ${path.length + 1} 块 + 写回 1 块`
  })

  // 自底向上分裂回溯
  while (cur.keys.length > maxKeys) {
    const upKey = cur.keys[midIdx]
    const leftKeys = cur.keys.slice(0, midIdx)
    const rightKeys = cur.keys.slice(midIdx + 1)
    const leftChildren = cur.children.length > 0 ? cur.children.slice(0, midIdx + 1) : []
    const rightChildren = cur.children.length > 0 ? cur.children.slice(midIdx + 1) : []

    cur.keys = leftKeys
    cur.children = leftChildren
    const rightNode = makeNode(rightKeys, rightChildren)

    if (path.length === 0) {
      // 根节点分裂，树高 +1
      const newRoot = makeNode([upKey], [cur, rightNode])
      root = newRoot
      steps.push({
        title: `根节点分裂：${upKey} 升为新根（树高 +1）`,
        tag: '根分裂增高',
        desc: `中键 ${upKey} 上升创建新根 [${upKey}]，左右分裂为 [${leftKeys.join(', ')}] 与 [${rightKeys.join(', ')}]。这是 B 树增高的唯一途径！`,
        root: cloneTree(root),
        highlightNodes: { [newRoot.id]: 'ok', [cur.id]: 'accent', [rightNode.id]: 'accent' },
        highlightKeys: { [`${newRoot.id}:${upKey}`]: 'ok' },
        ioNote: '写回原节点、新兄弟节点与新根节点（树高 +1）'
      })
      break
    }

    const parentEntry = path.pop()!
    const parent = parentEntry.node
    const idx = parentEntry.childIdx
    parent.keys.splice(idx, 0, upKey)
    parent.children.splice(idx + 1, 0, rightNode)

    const parentOverflow = parent.keys.length > maxKeys
    steps.push({
      title: `节点分裂：中键 ${upKey} 上升至父节点${parentOverflow ? '（父也溢出！）' : ''}`,
      tag: parentOverflow ? '连锁溢出' : '分裂完成',
      desc: parentOverflow
        ? `原节点拆分为 [${leftKeys.join(', ')}] 与 [${rightKeys.join(', ')}]，中键 ${upKey} 写入父节点得 [${parent.keys.join(', ')}]，父节点亦超过 m-1=${maxKeys}，继续向上分裂！`
        : `原节点拆分为 [${leftKeys.join(', ')}] 与 [${rightKeys.join(', ')}]，中键 ${upKey} 并入父节点得 [${parent.keys.join(', ')}]，符合上限，结束。`,
      root: cloneTree(root),
      highlightNodes: {
        [cur.id]: 'accent',
        [rightNode.id]: 'accent',
        [parent.id]: parentOverflow ? 'warn' : 'ok'
      },
      highlightKeys: { [`${parent.id}:${upKey}`]: parentOverflow ? 'warn' : 'ok' },
      ioNote: parentOverflow ? '继续向上一层回溯分裂' : '写回分裂后的两子块与父块'
    })
    cur = parent
  }

  return { root, steps }
}

/** m 阶 B 树删除并录制完整分步快照（对齐 B树.ppt P15-P21） */
export function deleteWithSteps(
  initRoot: BNode | null,
  order: number,
  key: number
): { root: BNode | null; steps: BTreeStep[] } {
  const minKeys = Math.ceil(order / 2) - 1
  const steps: BTreeStep[] = []
  let root = cloneTree(initRoot)

  if (!root) {
    steps.push({
      title: `删除 ${key}：空树无操作`,
      tag: '未找到',
      desc: '当前 B 树为空，无法删除。',
      root: null,
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '0 次磁盘访问'
    })
    return { root: null, steps }
  }

  // 查找目标键
  const path: { node: BNode; childIdx: number }[] = []
  let cur: BNode | null = root
  let foundNode: BNode | null = null
  let foundIdx = -1

  while (cur) {
    let i = 0
    while (i < cur.keys.length && key > cur.keys[i]) i++
    if (i < cur.keys.length && cur.keys[i] === key) {
      foundNode = cur
      foundIdx = i
      break
    }
    if (cur.children.length === 0) break
    path.push({ node: cur, childIdx: i })
    cur = cur.children[i]
  }

  if (!foundNode) {
    steps.push({
      title: `删除 ${key}：未找到关键码`,
      tag: '未找到',
      desc: `搜索到达失败节点仍未找到关键码 ${key}，树结构保持不变。`,
      root: cloneTree(root),
      highlightNodes: {},
      highlightKeys: {},
      ioNote: `沿路径读 ${path.length + 1} 块，0 次写盘`
    })
    return { root, steps }
  }

  let leafNode = foundNode
  let delIdx = foundIdx

  // 若在内部节点删除：用右子树最小键（中序后继）替换，规约到叶节点删除
  if (foundNode.children.length > 0) {
    path.push({ node: foundNode, childIdx: foundIdx + 1 })
    let succ = foundNode.children[foundIdx + 1]
    while (succ.children.length > 0) {
      path.push({ node: succ, childIdx: 0 })
      succ = succ.children[0]
    }
    const succKey = succ.keys[0]
    foundNode.keys[foundIdx] = succKey
    steps.push({
      title: `删除内部键 ${key}：用右子树最小键 ${succKey} 替换`,
      tag: '后继替换',
      desc: `${key} 位于内部节点，用其右子树最左叶节点的首键 ${succKey} 覆盖 ${key}，接下来转为在叶节点删除 ${succKey}。`,
      root: cloneTree(root),
      highlightNodes: { [foundNode.id]: 'accent', [succ.id]: 'warn' },
      highlightKeys: {
        [`${foundNode.id}:${succKey}`]: 'accent',
        [`${succ.id}:${succKey}`]: 'warn'
      },
      ioNote: '规约为底层叶节点删除，保证失败节点同层'
    })
    leafNode = succ
    delIdx = 0
  }

  const removedKey = leafNode.keys[delIdx]
  leafNode.keys.splice(delIdx, 1)

  const isRootLeaf = path.length === 0
  const underflow = !isRootLeaf && leafNode.keys.length < minKeys

  if (isRootLeaf && leafNode.keys.length === 0) {
    root = null
    steps.push({
      title: `删除唯一根键 ${removedKey}：树变为空`,
      tag: '清空树',
      desc: `根节点中最后一个关键码 ${removedKey} 被删去，整棵 B 树变为空树。`,
      root: null,
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '释放根节点'
    })
    return { root: null, steps }
  }

  steps.push({
    title: `从叶节点删去 ${removedKey}${underflow ? '（触发下溢！）' : ''}`,
    tag: underflow ? '节点下溢' : '直接删除',
    desc: underflow
      ? `叶节点删去 ${removedKey} 后剩余 ${leafNode.keys.length} 个键，低于非根下界 ⌈m/2⌉-1 = ${minKeys}，需要向相邻兄弟借键或合并！`
      : `删去 ${removedKey} 后节点仍保留 [${leafNode.keys.join(', ')}]（满足下界），直接写回磁盘结束。`,
    root: cloneTree(root),
    highlightNodes: { [leafNode.id]: underflow ? 'warn' : 'ok' },
    highlightKeys: {},
    ioNote: underflow ? '检查相邻兄弟关键码数，决定借键或合并' : '直接写回 1 块，删除结束'
  })

  // 自底向上修复下溢
  let node = leafNode
  while (path.length > 0 && node.keys.length < minKeys) {
    const { node: parent, childIdx } = path.pop()!
    const rightSib = childIdx + 1 < parent.children.length ? parent.children[childIdx + 1] : null
    const leftSib = childIdx - 1 >= 0 ? parent.children[childIdx - 1] : null

    // 情况 2.1a：向右兄弟借键（对齐 B树.ppt P19）
    if (rightSib && rightSib.keys.length > minKeys) {
      const sepKey = parent.keys[childIdx]
      const borrowedKey = rightSib.keys.shift()!
      node.keys.push(sepKey)
      parent.keys[childIdx] = borrowedKey
      if (rightSib.children.length > 0) {
        node.children.push(rightSib.children.shift()!)
      }
      steps.push({
        title: `向右兄弟借键：父键 ${sepKey} 下移，右兄 ${borrowedKey} 上移`,
        tag: '向右兄借键',
        desc: `右兄弟关键码富余（> ${minKeys}）：父分隔键 ${sepKey} 下移填补左节点，右兄最左键 ${borrowedKey} 上移取代父键${node.children.length > 0 ? '，并将右兄最左子树过继给左节点' : ''}。上层键数不变，修复完成！`,
        root: cloneTree(root),
        highlightNodes: { [node.id]: 'ok', [parent.id]: 'borrow', [rightSib.id]: 'borrow' },
        highlightKeys: {
          [`${node.id}:${sepKey}`]: 'ok',
          [`${parent.id}:${borrowedKey}`]: 'borrow'
        },
        ioNote: '仅修改父块与两兄弟块，无需向上回溯'
      })
      break
    }

    // 情况 2.1b：向左兄弟借键
    if (leftSib && leftSib.keys.length > minKeys) {
      const sepKey = parent.keys[childIdx - 1]
      const borrowedKey = leftSib.keys.pop()!
      node.keys.unshift(sepKey)
      parent.keys[childIdx - 1] = borrowedKey
      if (leftSib.children.length > 0) {
        node.children.unshift(leftSib.children.pop()!)
      }
      steps.push({
        title: `向左兄弟借键：父键 ${sepKey} 下移，左兄 ${borrowedKey} 上移`,
        tag: '向左兄借键',
        desc: `左兄弟关键码富余（> ${minKeys}）：父分隔键 ${sepKey} 下移补给右节点，左兄最右键 ${borrowedKey} 上移取代父键${node.children.length > 0 ? '，并将左兄最右子树过继给右节点' : ''}。修复完成！`,
        root: cloneTree(root),
        highlightNodes: { [node.id]: 'ok', [parent.id]: 'borrow', [leftSib.id]: 'borrow' },
        highlightKeys: {
          [`${node.id}:${sepKey}`]: 'ok',
          [`${parent.id}:${borrowedKey}`]: 'borrow'
        },
        ioNote: '仅修改父块与两兄弟块，无需向上回溯'
      })
      break
    }

    // 情况 2.2：相邻兄弟皆无富余 → 与兄弟合并并抽走父分隔键（优先左兄，对齐 P20）
    if (leftSib) {
      const sepKey = parent.keys.splice(childIdx - 1, 1)[0]
      leftSib.keys.push(sepKey, ...node.keys)
      leftSib.children.push(...node.children)
      parent.children.splice(childIdx, 1)

      const parentEmptyRoot = path.length === 0 && parent.keys.length === 0
      const parentUnderflow = path.length > 0 && parent.keys.length < minKeys
      steps.push({
        title: `与左兄弟合并：拉下父键 ${sepKey} 得 [${leftSib.keys.join(', ')}]`,
        tag: parentEmptyRoot ? '合并→根将降高' : parentUnderflow ? '合并→继续回溯' : '合并完成',
        desc: `左兄弟亦仅 ${minKeys} 个键无富余：将父分隔键 ${sepKey} 与右节点内容一并归入左兄弟 [${leftSib.keys.join(', ')}] 并释放右节点。${parentEmptyRoot ? '根节点已空，下一步将由唯一孩子继任新根！' : parentUnderflow ? '父节点亦下溢，继续向上回溯处理。' : '父节点仍合法，删除完成。'}`,
        root: cloneTree(root),
        highlightNodes: {
          [leftSib.id]: 'accent',
          [parent.id]: parentEmptyRoot || parentUnderflow ? 'warn' : 'ok'
        },
        highlightKeys: { [`${leftSib.id}:${sepKey}`]: 'accent' },
        ioNote: parentEmptyRoot || parentUnderflow ? '父块抽键导致上层继续调整' : '写回合并块与父块，释放空块'
      })
    } else if (rightSib) {
      const sepKey = parent.keys.splice(childIdx, 1)[0]
      node.keys.push(sepKey, ...rightSib.keys)
      node.children.push(...rightSib.children)
      parent.children.splice(childIdx + 1, 1)

      const parentEmptyRoot = path.length === 0 && parent.keys.length === 0
      const parentUnderflow = path.length > 0 && parent.keys.length < minKeys
      steps.push({
        title: `与右兄弟合并：拉下父键 ${sepKey} 得 [${node.keys.join(', ')}]`,
        tag: parentEmptyRoot ? '合并→根将降高' : parentUnderflow ? '合并→继续回溯' : '合并完成',
        desc: `右兄弟亦仅 ${minKeys} 个键无富余：将父分隔键 ${sepKey} 与右兄弟一并归入当前节点 [${node.keys.join(', ')}] 并释放右兄弟。${parentEmptyRoot ? '根节点已空，下一步将降高！' : parentUnderflow ? '父节点亦下溢，继续向上回溯处理。' : '父节点仍合法，删除完成。'}`,
        root: cloneTree(root),
        highlightNodes: {
          [node.id]: 'accent',
          [parent.id]: parentEmptyRoot || parentUnderflow ? 'warn' : 'ok'
        },
        highlightKeys: { [`${node.id}:${sepKey}`]: 'accent' },
        ioNote: parentEmptyRoot || parentUnderflow ? '父块抽键导致上层继续调整' : '写回合并块与父块，释放空块'
      })
    }

    // 检查是否触发根降高
    if (path.length === 0 && parent.keys.length === 0) {
      root = parent.children[0] ?? null
      steps.push({
        title: '根降高：唯一孩子继任新根（树高 -1）',
        tag: '根降高',
        desc: `原根节点已无关键码，由合并后留下的唯一子块 [${root ? root.keys.join(', ') : ''}] 成为新根，整棵 B 树高度减 1！`,
        root: cloneTree(root),
        highlightNodes: root ? { [root.id]: 'ok' } : {},
        highlightKeys: {},
        ioNote: '释放旧根块，B 树高度减 1（B 树降高的唯一途径）'
      })
      break
    }

    node = parent
  }

  return { root, steps }
}

/** 预设脚本 1：B树.ppt P13 经典 3 阶插入序列 [53, 75, 139, 49, 145, 36, 101] */
export function buildPptInsertPreset(): { order: number; steps: BTreeStep[]; finalRoot: BNode | null } {
  resetIdCounter(1)
  const seq = [53, 75, 139, 49, 145, 36, 101]
  let cur: BNode | null = null
  const allSteps: BTreeStep[] = [
    {
      title: '初始状态：空 3 阶 B 树（m = 3，每节点 1~2 键）',
      tag: '课件 P13 序列',
      desc: '即将按顺序插入 53 → 75 → 139 → 49 → 145 → 36 → 101，完整演示叶分裂与根分裂增高。',
      root: null,
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '点击「下一步」逐步追踪插入与分裂'
    }
  ]
  for (const k of seq) {
    const res = insertWithSteps(cur, 3, k)
    cur = res.root
    allSteps.push(...res.steps)
  }
  return { order: 3, steps: allSteps, finalRoot: cur }
}

/** 预设脚本 2：B树.ppt P17–P20 经典 3 阶删除序列（直接删 55 → 右兄借键删 65 → 内部替换删 60） */
export function buildPptDeletePreset(): { order: number; steps: BTreeStep[]; finalRoot: BNode | null } {
  let cur: BNode | null = buildPptDeleteTree()
  const allSteps: BTreeStep[] = [
    {
      title: '初始状态：课件 P17 经典 3 阶 B 树',
      tag: '课件删除例题',
      desc: '接下来依次删除 55（直接删除）→ 65（向右兄弟 [75, 80] 借键旋转）→ 40（与左兄弟 [10] 合并并触发上层借键）。',
      root: cloneTree(cur),
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '每非根节点至少 ⌈3/2⌉-1 = 1 键、至多 2 键'
    }
  ]
  for (const k of [55, 65, 40]) {
    const res = deleteWithSteps(cur, 3, k)
    cur = res.root
    allSteps.push(...res.steps)
  }
  return { order: 3, steps: allSteps, finalRoot: cur }
}

/** 预设脚本 3：向左兄弟借键 + 连锁合并触发根降高 */
export function buildLeftBorrowAndShrinkPreset(): { order: number; steps: BTreeStep[]; finalRoot: BNode | null } {
  let cur: BNode | null = buildShrinkDemoTree()
  const allSteps: BTreeStep[] = [
    {
      title: '初始状态：3 层 3 阶 B 树（准备演示左借键与根降高）',
      tag: '左借键 + 根降高',
      desc: '先删 40（向左兄弟 [10, 20] 借键），再删 30（与左兄弟 [10] 合并，引发上层连锁合并与根降高！）。',
      root: cloneTree(cur),
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '当前树高 3 层，观察删 30 后树高如何降为 2 层'
    }
  ]
  for (const k of [40, 30]) {
    const res = deleteWithSteps(cur, 3, k)
    cur = res.root
    allSteps.push(...res.steps)
  }
  return { order: 3, steps: allSteps, finalRoot: cur }
}

/** 预设脚本 4：4 阶 B 树（2-3-4 树）演示 */
export function buildOrder4Preset(): { order: number; steps: BTreeStep[]; finalRoot: BNode | null } {
  resetIdCounter(1)
  const seq = [10, 20, 30, 40, 50, 25, 15, 5]
  let cur: BNode | null = null
  const allSteps: BTreeStep[] = [
    {
      title: '初始状态：空 4 阶 B 树（2-3-4 树，每节点 1~3 键）',
      tag: '4 阶 B 树',
      desc: '按本课 P11 规则：满 3 键后再插第 4 键，按第 ⌈4/2⌉ = 2 个键分裂（左 1 键，右 2 键）。序列：10, 20, 30, 40, 50, 25, 15, 5。',
      root: null,
      highlightNodes: {},
      highlightKeys: {},
      ioNote: '4 阶 B 树与第 06 讲红黑树严格同构'
    }
  ]
  for (const k of seq) {
    const res = insertWithSteps(cur, 4, k)
    cur = res.root
    allSteps.push(...res.steps)
  }
  return { order: 4, steps: allSteps, finalRoot: cur }
}
