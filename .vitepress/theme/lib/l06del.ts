// 第 06 讲：红黑树删除全情形（8 场景 · 2-3-4 树 ↔ 红黑树同步 + 左右镜像纯函数）

export const DEL_VIEW_W = 340
export const DEL_VIEW_H = 248

export interface DelRbNodeSpec {
  id: string
  label: string
  x: number
  y: number
  color: 'R' | 'B'
  doubleBlack?: boolean
  highlight?: 'accent' | 'ok' | 'warn'
  tag?: string
  tagDx?: number
  tagDy?: number
}

export interface DelRbEdgeSpec {
  from: string
  to: string
  dashed?: boolean
  highlight?: 'accent' | 'ok' | 'warn'
}

export interface DelRbSubtreeSpec {
  id: string
  label: string
  x: number
  y: number
  parentId: string
  doubleBlack?: boolean
  isNil?: boolean
  highlight?: 'accent' | 'ok' | 'warn'
}

export interface DelRbGroupSpec {
  cx: number
  cy: number
  rx: number
  ry: number
  rotate?: number
  label?: string
  labelX?: number
  labelY?: number
  warn?: boolean
  ok?: boolean
}

export interface DelB234NodeSpec {
  id: string
  keys: { text: string; highlight?: 'accent' | 'ok' | 'warn' }[]
  x: number
  y: number
  overflow?: boolean
  underflow?: boolean
  tag?: string
  tagDx?: number
  tagDy?: number
}

export interface DelB234EdgeSpec {
  fromId: string
  slot: number // 0..keys.length
  toId: string
  highlight?: 'accent' | 'ok' | 'warn'
}

export interface DelB234SubtreeSpec {
  id: string
  label: string
  x: number
  y: number
  fromId: string
  slot: number
  underflow?: boolean
  isNil?: boolean
}

export interface DelSyncStep {
  title: string
  stepBadge: string
  b234Status: string
  memoryTip: string
  rbAction: string
  b234Action: string
  rbNodes: DelRbNodeSpec[]
  rbEdges: DelRbEdgeSpec[]
  rbSubtrees: DelRbSubtreeSpec[]
  rbGroups: DelRbGroupSpec[]
  b234Nodes: DelB234NodeSpec[]
  b234Edges: DelB234EdgeSpec[]
  b234Subtrees: DelB234SubtreeSpec[]
}

export type DelGroupId = 'no-underflow' | 'fake-sib' | 'borrow' | 'merge' | 'chain'

export interface DelGroupMeta {
  id: DelGroupId
  title: string
  shortTitle: string
  rule: string
}

export interface DelScenario {
  id: string
  groupId: DelGroupId
  code: string
  shortName: string
  fullTitle: string
  pptRef: string
  clrsRef: string
  rotations: string
  propagates: string
  memoryOneLiner: string
  steps: DelSyncStep[]
}

export const RB_DEL_GROUPS: DelGroupMeta[] = [
  {
    id: 'no-underflow',
    title: '分组一 · 无需下溢',
    shortTitle: '① 无需下溢',
    rule: '2-3-4 叶子 ≥ 2 键，直接摘除或红子顶替涂黑'
  },
  {
    id: 'fake-sib',
    title: '分组二 · 假兄弟换代表',
    shortTitle: '② 换代表',
    rule: '红兄属父组内部键，旋转换黑代表暴露真兄弟'
  },
  {
    id: 'borrow',
    title: '分组三 · 真黑兄富裕（借键）',
    shortTitle: '③ 兄富借键',
    rule: '兄弟是 3/4-Node 有红侄，1～2 旋借键立即终止'
  },
  {
    id: 'merge',
    title: '分组四 · 真黑兄也穷（合并）',
    shortTitle: '④ 兄穷合并',
    rule: '兄弟仅 1 键无红侄，0 旋变色合并（父红停 / 父黑上推）'
  },
  {
    id: 'chain',
    title: '分组五 · 极限 3 旋封顶',
    shortTitle: '⑤ 3 旋封顶',
    rule: 'D3 兄红 → D5 近侄红串联，演练删除最坏 3 旋全过程'
  }
]

export const RB_DEL_SCENARIOS: DelScenario[] = [
  // =========================================================================
  // 分组一 · 无需下溢
  // =========================================================================
  {
    id: 'd1-red-leaf',
    groupId: 'no-underflow',
    code: 'D1',
    shortName: 'D1 删红叶',
    fullTitle: 'D1 删红叶：叶 3-Node 直接摘除侧键（0 旋 0 变色）',
    pptRef: '结构删红叶（无需修复）',
    clrsRef: 'y 为红 · 无需 Fixup',
    rotations: '0 次旋转',
    propagates: '直接终止（不触发双黑）',
    memoryOneLiner: '2-3-4 树叶节点至少有 2 个键，抽走红色附庸键不会下溢，直接删除即完成！',
    steps: [
      {
        title: '步骤 1 / 2：删前 — 锁定叶 3-Node [20 | 30] 的右红叶 30',
        stepBadge: '准备删红叶',
        b234Status: '叶 3-Node · ≥ 2 键',
        memoryTip: '红节点本身不贡献任何黑高；它属于黑父 20 的 3-Node 附庸键，删后叶子仍余 [20] 不空。',
        rbAction: '待删目标 30 是黑节点 20 的右红叶（两子皆为 NIL）。删去它不会减少任何路径上的黑节点数。',
        b234Action: '对应 2-3-4 树叶子为 3-Node [20 | 30]，含 2 个键（≥ 最低下限 1 键），直接摘除侧键 30 绝不下溢。',
        rbNodes: [
          { id: '20', label: '20', x: 140, y: 80, color: 'B', tag: '黑父', tagDx: -36, tagDy: -4 },
          { id: '30', label: '30', x: 204, y: 142, color: 'R', highlight: 'warn', tag: '待删红叶', tagDx: 48, tagDy: -4 }
        ],
        rbEdges: [{ from: '20', to: '30', highlight: 'warn' }],
        rbSubtrees: [
          { id: 'n1', label: 'NIL', x: 92, y: 148, parentId: '20', isNil: true },
          { id: 'n2', label: 'NIL', x: 168, y: 208, parentId: '30', isNil: true },
          { id: 'n3', label: 'NIL', x: 240, y: 208, parentId: '30', isNil: true }
        ],
        rbGroups: [
          { cx: 172, cy: 111, rx: 66, ry: 36, rotate: 42, label: '叶 3-Node [20|30]', labelX: 212, labelY: 42 }
        ],
        b234Nodes: [
          {
            id: 'leaf',
            keys: [{ text: '20' }, { text: '30', highlight: 'warn' }],
            x: 170,
            y: 106,
            tag: '叶 ≥ 2 键 · 直接删 30'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bn1', label: 'NIL', x: 112, y: 184, fromId: 'leaf', slot: 0, isNil: true },
          { id: 'bn2', label: 'NIL', x: 170, y: 184, fromId: 'leaf', slot: 1, isNil: true },
          { id: 'bn3', label: 'NIL', x: 228, y: 184, fromId: 'leaf', slot: 2, isNil: true }
        ]
      },
      {
        title: '步骤 2 / 2：删后 — 直接摘除 30，0 旋 0 变色完成',
        stepBadge: '0 旋 0 变色结束',
        b234Status: '合法叶 2-Node',
        memoryTip: '删红叶是最轻松的情形：无双红、黑高不变，连一次变色都不需要。',
        rbAction: '将 20 的右指针置为 NIL 直接摘除红叶 30；全部路径黑高维持 bh = 1，无需任何旋转或染色。',
        b234Action: '3-Node [20 | 30] 删去侧键 30 后退化为合法 2-Node [20]，所有叶层高度不变，立即结束！',
        rbNodes: [
          { id: '20', label: '20', x: 170, y: 92, color: 'B', highlight: 'ok', tag: '完好无损', tagDx: 52, tagDy: -4 }
        ],
        rbEdges: [],
        rbSubtrees: [
          { id: 'n1', label: 'NIL', x: 118, y: 168, parentId: '20', isNil: true },
          { id: 'n2', label: 'NIL', x: 222, y: 168, parentId: '20', isNil: true }
        ],
        rbGroups: [
          { cx: 170, cy: 92, rx: 32, ry: 26, label: '叶 2-Node [20]', labelX: 170, labelY: 48, ok: true }
        ],
        b234Nodes: [
          {
            id: 'leaf',
            keys: [{ text: '20', highlight: 'ok' }],
            x: 170,
            y: 106,
            tag: '剩余 [20] · 合法完成'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bn1', label: 'NIL', x: 128, y: 184, fromId: 'leaf', slot: 0, isNil: true },
          { id: 'bn2', label: 'NIL', x: 212, y: 184, fromId: 'leaf', slot: 1, isNil: true }
        ]
      }
    ]
  },
  {
    id: 'd2-black-red-child',
    groupId: 'no-underflow',
    code: 'D2',
    shortName: 'D2 黑带红子',
    fullTitle: 'D2 黑带红子：删叶 3-Node 的黑代表，唯一红子顶替染黑（0 旋）',
    pptRef: '单非空孩子必为黑带红叶',
    clrsRef: 'x 为红 · 顶替后直接染黑',
    rotations: '0 次旋转',
    propagates: '染黑终止（不触发双黑）',
    memoryOneLiner: '黑节点若只有 1 个非空孩子，它俩必构成叶 3-Node；删黑代表只需让红侧键扶正染黑！',
    steps: [
      {
        title: '步骤 1 / 3：删前 — 黑节点 20 仅带唯一右红子 30',
        stepBadge: '黑带单红子',
        b234Status: '叶 3-Node · 删黑代表',
        memoryTip: '由黑高性质，单孩子节点必是“黑父 + 红叶”（若子为黑或再挂子必破坏左右黑高一致）。',
        rbAction: '待删黑节点 20 左子为 NIL、右子为红叶 30；二者共同编码了一个叶层 3-Node [20 | 30]。',
        b234Action: '2-3-4 树中待删键 20 恰好是叶 3-Node [20 | 30] 的黑代表键，组内仍有侧键 30 可留守。',
        rbNodes: [
          { id: '20', label: '20', x: 140, y: 80, color: 'B', highlight: 'warn', tag: '待删黑点', tagDx: -48, tagDy: -4 },
          { id: '30', label: '30', x: 204, y: 142, color: 'R', highlight: 'accent', tag: '唯一红子', tagDx: 48, tagDy: -4 }
        ],
        rbEdges: [{ from: '20', to: '30', highlight: 'accent' }],
        rbSubtrees: [
          { id: 'n1', label: 'NIL', x: 92, y: 148, parentId: '20', isNil: true },
          { id: 'n2', label: 'NIL', x: 168, y: 208, parentId: '30', isNil: true },
          { id: 'n3', label: 'NIL', x: 240, y: 208, parentId: '30', isNil: true }
        ],
        rbGroups: [
          { cx: 172, cy: 111, rx: 66, ry: 36, rotate: 42, label: '叶 3-Node [20|30]', labelX: 212, labelY: 42 }
        ],
        b234Nodes: [
          {
            id: 'leaf',
            keys: [
              { text: '20', highlight: 'warn' },
              { text: '30', highlight: 'accent' }
            ],
            x: 170,
            y: 102,
            tag: '删黑代表 20 · 30 留守'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bn1', label: 'NIL', x: 112, y: 184, fromId: 'leaf', slot: 0, isNil: true },
          { id: 'bn2', label: 'NIL', x: 170, y: 184, fromId: 'leaf', slot: 1, isNil: true },
          { id: 'bn3', label: 'NIL', x: 228, y: 184, fromId: 'leaf', slot: 2, isNil: true }
        ]
      },
      {
        title: '步骤 2 / 3：摘黑顶替 — 红子 30 上移接替 20 的槽位',
        stepBadge: '红子顶替（暂缺 1 黑）',
        b234Status: '30 补位留守',
        memoryTip: '摘走黑色 20 后该路黑高暂时 −1，但顶替上来的 30 是红的，直接“涂黑吸收”就能补齐！',
        rbAction: '摘除黑节点 20，用唯一右红子 30 顶替原位；此时 30 仍为红色，该支路暂时缺少 1 个黑高度。',
        b234Action: '2-3-4 树中 20 被移除，同组侧键 30 直接补位成为单键叶节点 [30]，完全没有发生下溢。',
        rbNodes: [
          { id: '30', label: '30', x: 170, y: 92, color: 'R', highlight: 'warn', tag: '顶替 · 暂缺 1 黑', tagDx: 68, tagDy: -4 }
        ],
        rbEdges: [],
        rbSubtrees: [
          { id: 'n1', label: 'NIL', x: 118, y: 168, parentId: '30', isNil: true },
          { id: 'n2', label: 'NIL', x: 222, y: 168, parentId: '30', isNil: true }
        ],
        rbGroups: [
          { cx: 170, cy: 92, rx: 32, ry: 26, label: '待涂黑补位', labelX: 170, labelY: 48, warn: true }
        ],
        b234Nodes: [
          {
            id: 'leaf',
            keys: [{ text: '30', highlight: 'accent' }],
            x: 170,
            y: 102,
            tag: '30 补位为 [30]'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bn1', label: 'NIL', x: 128, y: 184, fromId: 'leaf', slot: 0, isNil: true },
          { id: 'bn2', label: 'NIL', x: 212, y: 184, fromId: 'leaf', slot: 1, isNil: true }
        ]
      },
      {
        title: '步骤 3 / 3：染黑完成 — 30 扶正为黑代表，0 旋结束',
        stepBadge: '0 旋 · 染黑完成',
        b234Status: '合法叶 2-Node',
        memoryTip: '把顶替的红子 30 涂黑 = 在 2-3-4 树中把侧键 30 正式登记为新 2-Node 的黑代表。',
        rbAction: '将 30 染黑，立即补回被删 20 的黑高度（bh 恢复为 1），满足红黑树全部五条性质，0 旋终止！',
        b234Action: '叶节点定格为合法 2-Node [30]，树高与各路深度完全保持，删除圆满完成！',
        rbNodes: [
          { id: '30', label: '30', x: 170, y: 92, color: 'B', highlight: 'ok', tag: '染黑补平', tagDx: 52, tagDy: -4 }
        ],
        rbEdges: [],
        rbSubtrees: [
          { id: 'n1', label: 'NIL', x: 118, y: 168, parentId: '30', isNil: true },
          { id: 'n2', label: 'NIL', x: 222, y: 168, parentId: '30', isNil: true }
        ],
        rbGroups: [
          { cx: 170, cy: 92, rx: 32, ry: 26, label: '合法 2-Node [30]', labelX: 170, labelY: 48, ok: true }
        ],
        b234Nodes: [
          {
            id: 'leaf',
            keys: [{ text: '30', highlight: 'ok' }],
            x: 170,
            y: 102,
            tag: '合法叶 2-Node [30]'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bn1', label: 'NIL', x: 128, y: 184, fromId: 'leaf', slot: 0, isNil: true },
          { id: 'bn2', label: 'NIL', x: 212, y: 184, fromId: 'leaf', slot: 1, isNil: true }
        ]
      }
    ]
  },

  // =========================================================================
  // 分组二 · 假兄弟换代表
  // =========================================================================
  {
    id: 'd3-red-sib',
    groupId: 'fake-sib',
    code: 'D3',
    shortName: 'D3 兄红',
    fullTitle: 'D3 兄红：认错兄弟！左旋换代表暴露真黑兄（B 树结构 0 变化）',
    pptRef: 'PPT 情形④（P,L,R 黑, S 红）',
    clrsRef: 'CLRS Case 1（兄 w 为红）',
    rotations: '1 次旋转（转入父红必停）',
    propagates: '不向上传播（后续转 D4/D5/D6 必终止）',
    memoryOneLiner: '红兄其实是父 3-Node 的内部键（假兄弟）！旋一下把红兄扶成黑代表，真黑兄立刻现身。',
    steps: [
      {
        title: '步骤 1 / 3：初始双黑 — 右兄 40 为红（认错兄弟！）',
        stepBadge: '认错兄弟 · 红兄在父组',
        b234Status: '父 3-Node · 黑代表: 20',
        memoryTip: '红兄 40 跟黑父 20 在同一个父 3-Node [20 | 40] 里，左双黑 g 的真亲兄弟其实是 40 的左黑子 30！',
        rbAction: '左子树 g 触发双黑（黑高 −1）；父 20 为黑，右兄 40 为红（两子 30 与 T3 必为黑）。40 只是假兄弟！',
        b234Action: '2-3-4 树中 [20 | 40] 是父 3-Node（黑代表 20），下溢槽 g 旁真正的相邻兄弟是中槽的 [30]！',
        rbNodes: [
          { id: '20', label: '20', x: 120, y: 46, color: 'B', highlight: 'accent', tag: '黑父 p', tagDx: -40, tagDy: -4 },
          { id: '40', label: '40', x: 216, y: 92, color: 'R', highlight: 'warn', tag: '假兄(红)', tagDx: 48, tagDy: -6 },
          { id: '30', label: '30', x: 164, y: 152, color: 'B', highlight: 'ok', tag: '真兄 30', tagDx: -44, tagDy: -4 }
        ],
        rbEdges: [
          { from: '20', to: '40', highlight: 'warn' },
          { from: '40', to: '30', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 60, y: 122, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 132, y: 216, parentId: '30' },
          { id: 't2', label: 'T2', x: 196, y: 216, parentId: '30' },
          { id: 't3', label: 'T3', x: 274, y: 156, parentId: '40' }
        ],
        rbGroups: [
          { cx: 168, cy: 69, rx: 74, ry: 34, rotate: 25, label: '父 3-Node [20|40]', labelX: 224, labelY: 22 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20', highlight: 'accent' }, { text: '40' }], x: 170, y: 50, tag: '黑代表: 20' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 68, y: 132, underflow: true, tag: '左槽下溢', tagDx: -28, tagDy: 8 },
          { id: 'b30', keys: [{ text: '30', highlight: 'ok' }], x: 170, y: 132, tag: '真兄 [30]', tagDx: 48, tagDy: -18 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'b30', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 66, y: 206, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 140, y: 206, fromId: 'b30', slot: 0 },
          { id: 'bt2', label: 'T2', x: 200, y: 206, fromId: 'b30', slot: 1 },
          { id: 'bt3', label: 'T3', x: 274, y: 138, fromId: 'bp', slot: 2 }
        ]
      },
      {
        title: '步骤 2 / 3：对 20 左旋 + 互换 20 与 40 颜色',
        stepBadge: '第 1 旋 · 左旋 20 换色',
        b234Status: 'B 树未动 · 换代表',
        memoryTip: '对黑父 20 做一次左旋并互换 20 与 40 颜色，把同一 3-Node [20 | 40] 从右红倾改为左红倾。',
        rbAction: '对 20 左旋：40 升为新黑根、20 染红下沉为 40 的左孩子，原内侄 30(黑) 自动过继为 20 的右孩子！',
        b234Action: '2-3-4 树拓扑丝毫未变！仍是 [20 | 40] 挂三支，仅改由 40 担任黑代表、20 退为左红附庸。',
        rbNodes: [
          { id: '40', label: '40', x: 214, y: 46, color: 'B', highlight: 'accent', tag: '染黑上位', tagDx: 48, tagDy: -4 },
          { id: '20', label: '20', x: 124, y: 98, color: 'R', highlight: 'accent', tag: '染红下沉', tagDx: -48, tagDy: -6 },
          { id: '30', label: '30', x: 184, y: 156, color: 'B', highlight: 'ok', tag: '成为新兄', tagDx: 48, tagDy: -2 }
        ],
        rbEdges: [
          { from: '40', to: '20', highlight: 'accent' },
          { from: '20', to: '30', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 64, y: 164, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 150, y: 218, parentId: '30' },
          { id: 't2', label: 'T2', x: 218, y: 218, parentId: '30' },
          { id: 't3', label: 'T3', x: 280, y: 112, parentId: '40' }
        ],
        rbGroups: [
          { cx: 169, cy: 72, rx: 72, ry: 34, rotate: -29, label: '换代表: 20 → 40', labelX: 114, labelY: 22 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20' }, { text: '40', highlight: 'accent' }], x: 170, y: 50, tag: '换黑代表: 20 → 40' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 68, y: 132, underflow: true, tag: '左槽下溢', tagDx: -28, tagDy: 8 },
          { id: 'b30', keys: [{ text: '30', highlight: 'ok' }], x: 170, y: 132, tag: '真兄 [30]', tagDx: 48, tagDy: -18 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'b30', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 66, y: 206, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 140, y: 206, fromId: 'b30', slot: 0 },
          { id: 'bt2', label: 'T2', x: 200, y: 206, fromId: 'b30', slot: 1 },
          { id: 'bt3', label: 'T3', x: 274, y: 138, fromId: 'bp', slot: 2 }
        ]
      },
      {
        title: '步骤 3 / 3：换代表完成 — 暴露真黑兄 30，且父 20 已变红！',
        stepBadge: '转入父红必终止',
        b234Status: '父组够富 · 下步必停',
        memoryTip: '父 20 现在已是红色！下一步无论 30 有红侄（D4/D5 借键）或无红侄（D6 父红合并），都保证直接终止！',
        rbAction: '左双黑 g 尚未消除，但已落入“红父 20 + 真黑兄 30”的必终止局势：最多再走 2 次旋转或 0 旋父红合并即可结束！',
        b234Action: '2-3-4 树结构依旧完全不变，但红黑树终于对齐了真实兄弟 [30]，且父组 [20 | 40] 含 2 键保底必不向上传播。',
        rbNodes: [
          { id: '40', label: '40', x: 214, y: 46, color: 'B', highlight: 'ok', tag: '黑代表', tagDx: 44, tagDy: -4 },
          { id: '20', label: '20', x: 124, y: 98, color: 'R', highlight: 'ok', tag: '父已变红', tagDx: -48, tagDy: -6 },
          { id: '30', label: '30', x: 184, y: 156, color: 'B', highlight: 'ok', tag: '真黑兄', tagDx: 44, tagDy: -2 }
        ],
        rbEdges: [
          { from: '40', to: '20', highlight: 'ok' },
          { from: '20', to: '30', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 64, y: 164, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 150, y: 218, parentId: '30' },
          { id: 't2', label: 'T2', x: 218, y: 218, parentId: '30' },
          { id: 't3', label: 'T3', x: 280, y: 112, parentId: '40' }
        ],
        rbGroups: [
          { cx: 169, cy: 72, rx: 72, ry: 34, rotate: -29, label: '同一 3-Node [20|40]', labelX: 116, labelY: 22, ok: true }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20' }, { text: '40', highlight: 'ok' }], x: 170, y: 50, tag: 'B 树未变 · 暴露真兄' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 68, y: 132, underflow: true, tag: '下步必解', tagDx: -28, tagDy: 8 },
          { id: 'b30', keys: [{ text: '30', highlight: 'ok' }], x: 170, y: 132, tag: '真兄 [30]', tagDx: 48, tagDy: -18 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'b30', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 66, y: 206, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 140, y: 206, fromId: 'b30', slot: 0 },
          { id: 'bt2', label: 'T2', x: 200, y: 206, fromId: 'b30', slot: 1 },
          { id: 'bt3', label: 'T3', x: 274, y: 138, fromId: 'bp', slot: 2 }
        ]
      }
    ]
  },

  // =========================================================================
  // 分组三 · 真黑兄富裕（借键）
  // =========================================================================
  {
    id: 'd4-far-red',
    groupId: 'borrow',
    code: 'D4',
    shortName: 'D4 远侄红',
    fullTitle: 'D4 远侄红：真黑兄是 3-Node 且红键在远侧，1 次左旋借键直接终止',
    pptRef: 'PPT 情形③（P,L 黑, R 红）',
    clrsRef: 'CLRS Case 4（兄黑远侄红）',
    rotations: '1 次旋转',
    propagates: '立即终止（不向上传播）',
    memoryOneLiner: '兄弟是富裕 3-Node 且红侄在远侧：对父左旋一次，“父沉、兄升、远侄涂黑”一步借键完事！',
    steps: [
      {
        title: '步骤 1 / 3：初始双黑 — 黑兄 40 带远红侄 50（兄弟富裕可借！）',
        stepBadge: '兄黑 · 远侄红',
        b234Status: '兄弟 [40|50] 富裕可借',
        memoryTip: '黑兄 40 挂着远侧红侄 50，说明右兄弟是 3-Node [40 | 50]（有 2 键），且最小键 40 恰在黑代表位可直接借出！',
        rbAction: '左子树 g 触发双黑（黑高 −1）；父 20（本例为黑，红黑皆适用）、右兄 40 为黑、远侄 50 为红。',
        b234Action: '左槽下溢变空，而右兄弟是富裕 3-Node [40 | 50]，可经由父 20 执行标准 B 树借键：20 下沉、40 上提、50 留守。',
        rbNodes: [
          { id: '20', label: '20', x: 116, y: 48, color: 'B', tag: '父 p', tagDx: -36, tagDy: -4 },
          { id: '40', label: '40', x: 196, y: 98, color: 'B', highlight: 'accent', tag: '黑兄 s', tagDx: 16, tagDy: -24 },
          { id: '50', label: '50', x: 252, y: 152, color: 'R', highlight: 'accent', tag: '远红侄', tagDx: 42, tagDy: -4 }
        ],
        rbEdges: [
          { from: '20', to: '40' },
          { from: '40', to: '50', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 58, y: 122, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 148, y: 168, parentId: '40' },
          { id: 't2', label: 'T2', x: 220, y: 216, parentId: '50' },
          { id: 't3', label: 'T3', x: 284, y: 216, parentId: '50' }
        ],
        rbGroups: [
          { cx: 224, cy: 125, rx: 58, ry: 36, rotate: 42, label: '富余 3-Node [40|50]', labelX: 256, labelY: 48 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20', highlight: 'accent' }], x: 154, y: 50, tag: '父键将下沉' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 74, y: 130, underflow: true, tag: '左槽下溢', tagDx: -30, tagDy: 8 },
          { id: 'bs', keys: [{ text: '40', highlight: 'accent' }, { text: '50' }], x: 230, y: 130, tag: '借出 40', tagDx: 38, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 74, y: 204, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 184, y: 204, fromId: 'bs', slot: 0 },
          { id: 'bt2', label: 'T2', x: 230, y: 204, fromId: 'bs', slot: 1 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'bs', slot: 2 }
        ]
      },
      {
        title: '步骤 2 / 3：对 p=20 左旋 + 染色（40 承 p 色，20 与 50 染黑）',
        stepBadge: '第 1 旋 · 左旋 20 借键',
        b234Status: '20 下沉 · 40 上提 · 50 留守',
        memoryTip: '关键染色口诀：新根 40 继承原父 20 的颜色（红黑皆可），下沉的 20 染黑补左，远红侄 50 染黑保右！',
        rbAction: '对 20 执行左旋：40 上提并继承 20 原色（黑），20 染黑下沉补齐左侧 g 的黑高，远侄 50 染黑守住右侧黑高。',
        b234Action: '2-3-4 树同步完成借键：父键 20 下沉填补左空成 [20]（带走 T1），兄弟最小键 40 上提代父，50 留守右槽成 [50]！',
        rbNodes: [
          { id: '40', label: '40', x: 170, y: 50, color: 'B', highlight: 'accent', tag: '承 p 原色', tagDx: 52, tagDy: -4 },
          { id: '20', label: '20', x: 98, y: 116, color: 'B', highlight: 'accent', tag: '染黑补左', tagDx: -48, tagDy: -4 },
          { id: '50', label: '50', x: 242, y: 116, color: 'B', highlight: 'accent', tag: '远侄染黑', tagDx: 48, tagDy: -4 }
        ],
        rbEdges: [
          { from: '40', to: '20', highlight: 'accent' },
          { from: '40', to: '50', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 60, y: 192, parentId: '20', highlight: 'ok' },
          { id: 't1', label: 'T1', x: 136, y: 192, parentId: '20' },
          { id: 't2', label: 'T2', x: 204, y: 192, parentId: '50' },
          { id: 't3', label: 'T3', x: 280, y: 192, parentId: '50' }
        ],
        rbGroups: [
          { cx: 98, cy: 116, rx: 30, ry: 24 },
          { cx: 242, cy: 116, rx: 30, ry: 24 }
        ],
        b234Nodes: [
          { id: 'b40', keys: [{ text: '40', highlight: 'accent' }], x: 170, y: 50, tag: '40 上提代父' },
          { id: 'b20', keys: [{ text: '20', highlight: 'accent' }], x: 96, y: 130, tag: '20 下沉', tagDx: -36, tagDy: 8 },
          { id: 'b50', keys: [{ text: '50', highlight: 'accent' }], x: 244, y: 130, tag: '50 留守', tagDx: 36, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'b40', slot: 0, toId: 'b20', highlight: 'accent' },
          { fromId: 'b40', slot: 1, toId: 'b50', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 64, y: 204, fromId: 'b20', slot: 0 },
          { id: 'bt1', label: 'T1', x: 128, y: 204, fromId: 'b20', slot: 1 },
          { id: 'bt2', label: 'T2', x: 212, y: 204, fromId: 'b50', slot: 0 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'b50', slot: 1 }
        ]
      },
      {
        title: '步骤 3 / 3：黑高补平完成 — 1 旋终止，双黑彻底消除！',
        stepBadge: '1 旋 · 合法终止',
        b234Status: '借键平衡完成',
        memoryTip: '整棵局部子树外部黑高与删前完全相同，不惊动任何上层祖先，立即终止！',
        rbAction: '4 条路径（g、T1、T2、T3）黑高完全对齐，无红红相邻，双黑标记彻底清除，仅用 1 次旋转结束。',
        b234Action: '三个 2-Node [40] → [20]、[50] 结构完整合法，全叶等高，2-3-4 树借键彻底完成！',
        rbNodes: [
          { id: '40', label: '40', x: 170, y: 50, color: 'B', highlight: 'ok', tag: '新根', tagDx: 40, tagDy: -4 },
          { id: '20', label: '20', x: 98, y: 116, color: 'B', highlight: 'ok' },
          { id: '50', label: '50', x: 242, y: 116, color: 'B', highlight: 'ok' }
        ],
        rbEdges: [
          { from: '40', to: '20', highlight: 'ok' },
          { from: '40', to: '50', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 60, y: 192, parentId: '20' },
          { id: 't1', label: 'T1', x: 136, y: 192, parentId: '20' },
          { id: 't2', label: 'T2', x: 204, y: 192, parentId: '50' },
          { id: 't3', label: 'T3', x: 280, y: 192, parentId: '50' }
        ],
        rbGroups: [
          { cx: 98, cy: 116, rx: 30, ry: 24, label: '2-Node', labelX: 46, labelY: 94, ok: true },
          { cx: 242, cy: 116, rx: 30, ry: 24, label: '2-Node', labelX: 294, labelY: 94, ok: true }
        ],
        b234Nodes: [
          { id: 'b40', keys: [{ text: '40', highlight: 'ok' }], x: 170, y: 50, tag: '合法平衡' },
          { id: 'b20', keys: [{ text: '20', highlight: 'ok' }], x: 96, y: 130 },
          { id: 'b50', keys: [{ text: '50', highlight: 'ok' }], x: 244, y: 130 }
        ],
        b234Edges: [
          { fromId: 'b40', slot: 0, toId: 'b20', highlight: 'ok' },
          { fromId: 'b40', slot: 1, toId: 'b50', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 64, y: 204, fromId: 'b20', slot: 0 },
          { id: 'bt1', label: 'T1', x: 128, y: 204, fromId: 'b20', slot: 1 },
          { id: 'bt2', label: 'T2', x: 212, y: 204, fromId: 'b50', slot: 0 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'b50', slot: 1 }
        ]
      }
    ]
  },
  {
    id: 'd5-near-red',
    groupId: 'borrow',
    code: 'D5',
    shortName: 'D5 近侄红',
    fullTitle: 'D5 近侄红：先右旋兄换代表转 D4 远侄红，再左旋父借键（2 旋终止）',
    pptRef: 'PPT 情形①（L 红 · 双旋合写）',
    clrsRef: 'CLRS Case 3 → Case 4',
    rotations: '2 次旋转',
    propagates: '立即终止（不向上传播）',
    memoryOneLiner: '兄弟 3-Node 的红键偏内侧不好直接借：先旋兄换代表掰成 D4 远侄红，再旋父借键收官！',
    steps: [
      {
        title: '步骤 1 / 4：初始双黑 — 黑兄 40 仅近侄 30 为红、远侄黑',
        stepBadge: '兄黑 · 近侄红远黑',
        b234Status: '兄弟 [30|40] · 红键偏内',
        memoryTip: '右兄弟 3-Node [30 | 40] 确实富裕，但应借出的最小键 30 躲在内侧红位，必须先把它转成黑代表！',
        rbAction: '左子树 g 双黑（黑高 −1）；黑父 20、黑兄 40，近侄 30 为红，远侄子树 T3 为黑。',
        b234Action: '2-3-4 树中右兄弟是 3-Node [30 | 40]（当前黑代表是 40），要借出最靠左的最小键 30 上提给父。',
        rbNodes: [
          { id: '20', label: '20', x: 114, y: 48, color: 'B', tag: '父 p', tagDx: -36, tagDy: -4 },
          { id: '40', label: '40', x: 222, y: 98, color: 'B', highlight: 'accent', tag: '黑兄 s', tagDx: 44, tagDy: -6 },
          { id: '30', label: '30', x: 164, y: 152, color: 'R', highlight: 'warn', tag: '近侄红', tagDx: -42, tagDy: -4 }
        ],
        rbEdges: [
          { from: '20', to: '40' },
          { from: '40', to: '30', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 56, y: 122, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 132, y: 216, parentId: '30' },
          { id: 't2', label: 'T2', x: 196, y: 216, parentId: '30' },
          { id: 't3', label: 'T3', x: 280, y: 168, parentId: '40' }
        ],
        rbGroups: [
          { cx: 193, cy: 125, rx: 58, ry: 36, rotate: -42, label: '3-Node [30|40]', labelX: 222, labelY: 50 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20' }], x: 154, y: 50 },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 74, y: 130, underflow: true, tag: '左槽下溢', tagDx: -30, tagDy: 8 },
          { id: 'bs', keys: [{ text: '30', highlight: 'warn' }, { text: '40', highlight: 'accent' }], x: 230, y: 130, tag: '代表: 40', tagDx: 38, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 74, y: 204, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 184, y: 204, fromId: 'bs', slot: 0 },
          { id: 'bt2', label: 'T2', x: 230, y: 204, fromId: 'bs', slot: 1 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'bs', slot: 2 }
        ]
      },
      {
        title: '步骤 2 / 4：Case 3 — 右旋 40 + 互换 30 与 40 颜色（转为 D4 远侄红！）',
        stepBadge: '第 1 旋 · CLRS Case 3',
        b234Status: 'B 树未动 · 内部换代表',
        memoryTip: 'CLRS Case 3 在 2-3-4 树中零拓扑变化！只是把 [30 | 40] 的黑代表换成 30，瞬间化归为 D4 远侄红！',
        rbAction: '对兄 40 右旋并互换 30 与 40 颜色：30 染黑升为新兄，40 染红沉为远红侄——已变成标准 D4 形态！',
        b234Action: '2-3-4 树结构丝毫未变！仍是 [30 | 40]，但黑代表已由 40 换为 30，正好对准上提通道。',
        rbNodes: [
          { id: '20', label: '20', x: 116, y: 48, color: 'B', tag: '父 p', tagDx: -36, tagDy: -4 },
          { id: '30', label: '30', x: 196, y: 98, color: 'B', highlight: 'accent', tag: '新黑兄', tagDx: 16, tagDy: -24 },
          { id: '40', label: '40', x: 252, y: 152, color: 'R', highlight: 'accent', tag: '远红侄', tagDx: 42, tagDy: -4 }
        ],
        rbEdges: [
          { from: '20', to: '30', highlight: 'accent' },
          { from: '30', to: '40', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 58, y: 122, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 148, y: 168, parentId: '30' },
          { id: 't2', label: 'T2', x: 220, y: 216, parentId: '40' },
          { id: 't3', label: 'T3', x: 284, y: 216, parentId: '40' }
        ],
        rbGroups: [
          { cx: 224, cy: 125, rx: 58, ry: 36, rotate: 42, label: '同一 3-Node [30|40]', labelX: 256, labelY: 48 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20', highlight: 'accent' }], x: 154, y: 50 },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 74, y: 130, underflow: true, tag: '左槽下溢', tagDx: -30, tagDy: 8 },
          { id: 'bs', keys: [{ text: '30', highlight: 'accent' }, { text: '40' }], x: 230, y: 130, tag: '换代表→30', tagDx: 42, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 74, y: 204, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 184, y: 204, fromId: 'bs', slot: 0 },
          { id: 'bt2', label: 'T2', x: 230, y: 204, fromId: 'bs', slot: 1 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'bs', slot: 2 }
        ]
      },
      {
        title: '步骤 3 / 4：Case 4 — 对 20 左旋 + 染色（30 上提、20 下沉、40 留守）',
        stepBadge: '第 2 旋 · CLRS Case 4',
        b234Status: '30 上提 · 20 下沉 · 40 留守',
        memoryTip: '套用 D4 远侄红：对 20 左旋，30 承接 p 原色成新根，20 与 40 染黑，2-3-4 树一气呵成借键！',
        rbAction: '对 20 左旋：30 升为新根并继承 20 原色（黑），20 染黑补给左侧 g，远红侄 40 染黑守住右侧黑高。',
        b234Action: '2-3-4 树完成借键：30 上提代父、原父 20 下沉填补左槽成 [20]，40 留守右槽成 [40]！',
        rbNodes: [
          { id: '30', label: '30', x: 170, y: 50, color: 'B', highlight: 'accent', tag: '承 p 原色', tagDx: 52, tagDy: -4 },
          { id: '20', label: '20', x: 98, y: 116, color: 'B', highlight: 'accent', tag: '染黑补左', tagDx: -48, tagDy: -4 },
          { id: '40', label: '40', x: 242, y: 116, color: 'B', highlight: 'accent', tag: '远侄染黑', tagDx: 48, tagDy: -4 }
        ],
        rbEdges: [
          { from: '30', to: '20', highlight: 'accent' },
          { from: '30', to: '40', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 60, y: 192, parentId: '20', highlight: 'ok' },
          { id: 't1', label: 'T1', x: 136, y: 192, parentId: '20' },
          { id: 't2', label: 'T2', x: 204, y: 192, parentId: '40' },
          { id: 't3', label: 'T3', x: 280, y: 192, parentId: '40' }
        ],
        rbGroups: [
          { cx: 98, cy: 116, rx: 30, ry: 24 },
          { cx: 242, cy: 116, rx: 30, ry: 24 }
        ],
        b234Nodes: [
          { id: 'b30', keys: [{ text: '30', highlight: 'accent' }], x: 170, y: 50, tag: '30 上提代父' },
          { id: 'b20', keys: [{ text: '20', highlight: 'accent' }], x: 96, y: 130, tag: '20 下沉', tagDx: -36, tagDy: 8 },
          { id: 'b40', keys: [{ text: '40', highlight: 'accent' }], x: 244, y: 130, tag: '40 留守', tagDx: 36, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'b30', slot: 0, toId: 'b20', highlight: 'accent' },
          { fromId: 'b30', slot: 1, toId: 'b40', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 64, y: 204, fromId: 'b20', slot: 0 },
          { id: 'bt1', label: 'T1', x: 128, y: 204, fromId: 'b20', slot: 1 },
          { id: 'bt2', label: 'T2', x: 212, y: 204, fromId: 'b40', slot: 0 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'b40', slot: 1 }
        ]
      },
      {
        title: '步骤 4 / 4：合法终态 — 2 旋终止（本课 PPT 情形①一步合写）',
        stepBadge: '2 旋 · 合法终止',
        b234Status: '借键平衡完成',
        memoryTip: '本课 PPT 情形①直接把右旋兄 + 左旋父合写为一次双旋（30 升根、20/40 染黑），与 CLRS C3→C4 完全等价！',
        rbAction: '双黑彻底消除，四棵子树 g、T1、T2、T3 黑高与中序次序严格合法，2 次旋转彻底终结！',
        b234Action: '对应 2-3-4 树合法平衡态 [30] → [20]、[40]，下溢就地化解，绝不向上回溯！',
        rbNodes: [
          { id: '30', label: '30', x: 170, y: 50, color: 'B', highlight: 'ok', tag: '新根', tagDx: 40, tagDy: -4 },
          { id: '20', label: '20', x: 98, y: 116, color: 'B', highlight: 'ok' },
          { id: '40', label: '40', x: 242, y: 116, color: 'B', highlight: 'ok' }
        ],
        rbEdges: [
          { from: '30', to: '20', highlight: 'ok' },
          { from: '30', to: '40', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 60, y: 192, parentId: '20' },
          { id: 't1', label: 'T1', x: 136, y: 192, parentId: '20' },
          { id: 't2', label: 'T2', x: 204, y: 192, parentId: '40' },
          { id: 't3', label: 'T3', x: 280, y: 192, parentId: '40' }
        ],
        rbGroups: [
          { cx: 98, cy: 116, rx: 30, ry: 24, label: '2-Node', labelX: 46, labelY: 94, ok: true },
          { cx: 242, cy: 116, rx: 30, ry: 24, label: '2-Node', labelX: 294, labelY: 94, ok: true }
        ],
        b234Nodes: [
          { id: 'b30', keys: [{ text: '30', highlight: 'ok' }], x: 170, y: 50, tag: '合法平衡' },
          { id: 'b20', keys: [{ text: '20', highlight: 'ok' }], x: 96, y: 130 },
          { id: 'b40', keys: [{ text: '40', highlight: 'ok' }], x: 244, y: 130 }
        ],
        b234Edges: [
          { fromId: 'b30', slot: 0, toId: 'b20', highlight: 'ok' },
          { fromId: 'b30', slot: 1, toId: 'b40', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 64, y: 204, fromId: 'b20', slot: 0 },
          { id: 'bt1', label: 'T1', x: 128, y: 204, fromId: 'b20', slot: 1 },
          { id: 'bt2', label: 'T2', x: 212, y: 204, fromId: 'b40', slot: 0 },
          { id: 'bt3', label: 'T3', x: 276, y: 204, fromId: 'b40', slot: 1 }
        ]
      }
    ]
  },

  // =========================================================================
  // 分组四 · 真黑兄也穷（合并）
  // =========================================================================
  {
    id: 'd6-red-parent-merge',
    groupId: 'merge',
    code: 'D6',
    shortName: 'D6 父红合并',
    fullTitle: 'D6 父红合并：兄穷但父组有 2 键！p 染黑、s 染红，0 旋就地终止',
    pptRef: 'PPT 情形②（L 黑, P 红 · 偶阶合并）',
    clrsRef: 'CLRS Case 2（父红直接吸收终止）',
    rotations: '0 次旋转',
    propagates: '就地终止（父组不空！）',
    memoryOneLiner: '兄弟虽穷但父是红的（说明父组至少 2 键），直接从父组抽下红父与兄合并，0 旋就地终止！',
    steps: [
      {
        title: '步骤 1 / 3：初始双黑 — 黑兄 30 双侄全黑，但父 20 为红！',
        stepBadge: '兄穷 · 但父组富裕',
        b234Status: '父组 [10|20] 有 2 键',
        memoryTip: '父 20 为红说明它上面必有黑祖父 10，共同组成父 3-Node [10 | 20]——父组够富，拉下 20 绝不会空！',
        rbAction: '左子树 g 双黑；黑兄 30 的两侄 T1、T2 全黑（无法借键），但父节点 20 为红色（属于黑祖父 10 的 3-Node）。',
        b234Action: '右兄弟 [30] 仅 1 键借无可借，只能合并；好在父节点 [10 | 20] 有 2 个键，抽走 20 后仍余 [10]！',
        rbNodes: [
          { id: '10', label: '10', x: 102, y: 44, color: 'B', tag: '黑祖父', tagDx: -42, tagDy: -4 },
          { id: '20', label: '20', x: 184, y: 88, color: 'R', highlight: 'accent', tag: '红父 p', tagDx: 44, tagDy: -6 },
          { id: '30', label: '30', x: 244, y: 148, color: 'B', highlight: 'warn', tag: '穷黑兄', tagDx: 44, tagDy: -2 }
        ],
        rbEdges: [
          { from: '10', to: '20', highlight: 'accent' },
          { from: '20', to: '30' }
        ],
        rbSubtrees: [
          { id: 't0', label: 'T0', x: 52, y: 112, parentId: '10' },
          { id: 'g', label: 'g(-1)', x: 126, y: 162, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 210, y: 214, parentId: '30' },
          { id: 't2', label: 'T2', x: 278, y: 214, parentId: '30' }
        ],
        rbGroups: [
          { cx: 143, cy: 66, rx: 68, ry: 32, rotate: 28, label: '父 3-Node [10|20]', labelX: 204, labelY: 22 },
          { cx: 244, cy: 148, rx: 28, ry: 24, warn: true }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '10' }, { text: '20', highlight: 'accent' }], x: 166, y: 48, tag: '父组够富 (2 键)' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 142, y: 132, underflow: true, tag: '下溢', tagDx: -26, tagDy: 6 },
          { id: 'b30', keys: [{ text: '30', highlight: 'warn' }], x: 246, y: 132, tag: '穷兄 1 键', tagDx: 36, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 1, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 2, toId: 'b30' }
        ],
        b234Subtrees: [
          { id: 'bt0', label: 'T0', x: 56, y: 138, fromId: 'bp', slot: 0 },
          { id: 'btg', label: 'g', x: 142, y: 206, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 218, y: 206, fromId: 'b30', slot: 0 },
          { id: 'bt2', label: 'T2', x: 274, y: 206, fromId: 'b30', slot: 1 }
        ]
      },
      {
        title: '步骤 2 / 3：0 旋变色合并 — 父 20 染黑、兄 30 染红',
        stepBadge: '0 旋 · p 染黑 s 染红',
        b234Status: '20 下沉合并为 [20|30]',
        memoryTip: '父 20 染黑给 g 补回 +1 黑高，同时兄 30 染红让右侧黑高保持不变——两全其美，零次旋转！',
        rbAction: '无需任何旋转！仅将红父 20 染黑（补足左路 g 的黑高）、黑兄 30 染红（抵消右路新增黑点，维持右路黑高）。',
        b234Action: '父组 [10 | 20] 抽下 20 与右兄 [30] 合并成新 3-Node [20 | 30]；父组剩余 [10] 依然合法不空！',
        rbNodes: [
          { id: '10', label: '10', x: 102, y: 44, color: 'B', highlight: 'accent', tag: '父剩 [10]', tagDx: -48, tagDy: -4 },
          { id: '20', label: '20', x: 184, y: 88, color: 'B', highlight: 'accent', tag: '染黑补左', tagDx: 48, tagDy: -6 },
          { id: '30', label: '30', x: 244, y: 148, color: 'R', highlight: 'accent', tag: '染红入组', tagDx: 46, tagDy: -2 }
        ],
        rbEdges: [
          { from: '10', to: '20', highlight: 'accent' },
          { from: '20', to: '30', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 't0', label: 'T0', x: 52, y: 112, parentId: '10' },
          { id: 'g', label: 'g', x: 126, y: 162, parentId: '20', highlight: 'ok' },
          { id: 't1', label: 'T1', x: 210, y: 214, parentId: '30' },
          { id: 't2', label: 'T2', x: 278, y: 214, parentId: '30' }
        ],
        rbGroups: [
          { cx: 102, cy: 44, rx: 26, ry: 22 },
          { cx: 214, cy: 118, rx: 58, ry: 34, rotate: 45, label: '新 3-Node [20|30]', labelX: 256, labelY: 56 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '10', highlight: 'accent' }], x: 136, y: 48, tag: '父剩 [10] 不空' },
          {
            id: 'bm',
            keys: [
              { text: '20', highlight: 'accent' },
              { text: '30', highlight: 'accent' }
            ],
            x: 216,
            y: 132,
            tag: '合并 [20|30]',
            tagDx: 44,
            tagDy: 8
          }
        ],
        b234Edges: [{ fromId: 'bp', slot: 1, toId: 'bm', highlight: 'accent' }],
        b234Subtrees: [
          { id: 'bt0', label: 'T0', x: 66, y: 138, fromId: 'bp', slot: 0 },
          { id: 'btg', label: 'g', x: 164, y: 206, fromId: 'bm', slot: 0 },
          { id: 'bt1', label: 'T1', x: 216, y: 206, fromId: 'bm', slot: 1 },
          { id: 'bt2', label: 'T2', x: 268, y: 206, fromId: 'bm', slot: 2 }
        ]
      },
      {
        title: '步骤 3 / 3：合法终态 — 0 旋就地终止，绝不回溯！',
        stepBadge: '0 旋 · 就地终止',
        b234Status: '合并合法结束',
        memoryTip: '这也是为什么 D3（兄红）把父染红后必终止：即使遇到穷兄弟，D6 一招变色就能直接吸收双黑！',
        rbAction: '从 10 到 T0、g、T1、T2 四条路径黑高完全一致，且无红红相邻，双黑就地吸收结束！',
        b234Action: '父节点 [10] 与子 3-Node [20 | 30] 全部满足 1～3 键容量约束，全叶齐平，合并彻底完成！',
        rbNodes: [
          { id: '10', label: '10', x: 102, y: 44, color: 'B', highlight: 'ok' },
          { id: '20', label: '20', x: 184, y: 88, color: 'B', highlight: 'ok' },
          { id: '30', label: '30', x: 244, y: 148, color: 'R', highlight: 'ok' }
        ],
        rbEdges: [
          { from: '10', to: '20', highlight: 'ok' },
          { from: '20', to: '30', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 't0', label: 'T0', x: 52, y: 112, parentId: '10' },
          { id: 'g', label: 'g', x: 126, y: 162, parentId: '20' },
          { id: 't1', label: 'T1', x: 210, y: 214, parentId: '30' },
          { id: 't2', label: 'T2', x: 278, y: 214, parentId: '30' }
        ],
        rbGroups: [
          { cx: 102, cy: 44, rx: 26, ry: 22, label: '2-Node', labelX: 52, labelY: 44, ok: true },
          { cx: 214, cy: 118, rx: 58, ry: 34, rotate: 45, label: '合法 3-Node', labelX: 256, labelY: 56, ok: true }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '10', highlight: 'ok' }], x: 136, y: 48, tag: '合法 2-Node' },
          {
            id: 'bm',
            keys: [
              { text: '20', highlight: 'ok' },
              { text: '30', highlight: 'ok' }
            ],
            x: 216,
            y: 132,
            tag: '合法 3-Node',
            tagDx: 44,
            tagDy: 8
          }
        ],
        b234Edges: [{ fromId: 'bp', slot: 1, toId: 'bm', highlight: 'ok' }],
        b234Subtrees: [
          { id: 'bt0', label: 'T0', x: 66, y: 138, fromId: 'bp', slot: 0 },
          { id: 'btg', label: 'g', x: 164, y: 206, fromId: 'bm', slot: 0 },
          { id: 'bt1', label: 'T1', x: 216, y: 206, fromId: 'bm', slot: 1 },
          { id: 'bt2', label: 'T2', x: 268, y: 206, fromId: 'bm', slot: 2 }
        ]
      }
    ]
  },
  {
    id: 'd7-all-black-merge',
    groupId: 'merge',
    code: 'D7',
    shortName: 'D7 全黑合并',
    fullTitle: 'D7 全黑合并：父兄皆穷！兄染红合成 3-Node，双黑上推（0 旋 · 唯一循环）',
    pptRef: 'PPT 情形⑤（All are Black）',
    clrsRef: 'CLRS Case 2（父黑 · x ← p 上推）',
    rotations: '0 次旋转',
    propagates: '唯一向上循环传播（至根则降高 1 层）',
    memoryOneLiner: '父与兄弟都仅 1 键（全黑）：只能兄染红强行合并，把父抽空后将双黑向上抛给祖先！',
    steps: [
      {
        title: '步骤 1 / 3：初始双黑 — 父 20、兄 30、双侄全黑（父兄皆穷！）',
        stepBadge: '父兄皆穷 · 全黑局势',
        b234Status: '父 [20] 与兄 [30] 皆仅 1 键',
        memoryTip: '全黑 = 2-3-4 树中兄弟仅 1 键无富余、父亲也仅 1 键无富余！借无可借，且合并必把父抽空！',
        rbAction: '左子树 g 双黑（黑高 −1）；父 20 为黑、右兄 30 为黑，且两侄 T1、T2 全黑，没有任何红点可借或吸收。',
        b234Action: '左槽下溢变空，右兄 [30] 仅 1 键无法借键，父节点 [20] 也仅 1 键——强行合并必然把父位抽空！',
        rbNodes: [
          { id: '20', label: '20', x: 150, y: 54, color: 'B', highlight: 'warn', tag: '黑父 p', tagDx: -42, tagDy: -4 },
          { id: '30', label: '30', x: 222, y: 118, color: 'B', highlight: 'warn', tag: '穷黑兄 s', tagDx: 48, tagDy: -4 }
        ],
        rbEdges: [{ from: '20', to: '30' }],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 82, y: 132, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 184, y: 196, parentId: '30' },
          { id: 't2', label: 'T2', x: 260, y: 196, parentId: '30' }
        ],
        rbGroups: [
          { cx: 150, cy: 54, rx: 28, ry: 22, label: '父 2-Node', labelX: 214, labelY: 42, warn: true },
          { cx: 222, cy: 118, rx: 28, ry: 22, warn: true }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20', highlight: 'warn' }], x: 170, y: 52, tag: '父也仅 1 键' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 96, y: 132, underflow: true, tag: '左槽下溢', tagDx: -36, tagDy: 8 },
          { id: 'b30', keys: [{ text: '30', highlight: 'warn' }], x: 244, y: 132, tag: '兄仅 1 键', tagDx: 36, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'b30' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 96, y: 206, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 214, y: 206, fromId: 'b30', slot: 0 },
          { id: 'bt2', label: 'T2', x: 274, y: 206, fromId: 'b30', slot: 1 }
        ]
      },
      {
        title: '步骤 2 / 3：0 旋仅将兄 30 染红 — 左右内部黑高暂时齐平',
        stepBadge: '0 旋 · 仅 s 染红',
        b234Status: '合并为 [20|30] · 父位抽空',
        memoryTip: '把兄 30 染红 = 主动把右路黑高也砍掉 1，让 20 子树内部左右对齐，但代价是整棵 20 子树整体黑高 −1！',
        rbAction: '零次旋转，仅将右兄 30 染红：此时 20 的左路（g）与右路（30→T1/T2）黑高重新相等，但均比原先少了 1！',
        b234Action: '将父键 20 拉下与右兄 [30] 合并为新 3-Node [20 | 30]（接管 g、T1、T2），原父节点位置彻底变空下溢！',
        rbNodes: [
          { id: '20', label: '20', x: 150, y: 58, color: 'B', highlight: 'accent', tag: '内部齐平', tagDx: -48, tagDy: -4 },
          { id: '30', label: '30', x: 222, y: 120, color: 'R', highlight: 'accent', tag: '染红合并', tagDx: 48, tagDy: -2 }
        ],
        rbEdges: [{ from: '20', to: '30', highlight: 'accent' }],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 82, y: 136, parentId: '20' },
          { id: 't1', label: 'T1', x: 184, y: 198, parentId: '30' },
          { id: 't2', label: 'T2', x: 260, y: 198, parentId: '30' }
        ],
        rbGroups: [
          { cx: 186, cy: 89, rx: 66, ry: 34, rotate: 40, label: '合并成 3-Node [20|30]', labelX: 226, labelY: 26 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '空', highlight: 'warn' }], x: 170, y: 50, underflow: true, tag: '原父位变空！' },
          {
            id: 'bm',
            keys: [
              { text: '20', highlight: 'accent' },
              { text: '30', highlight: 'accent' }
            ],
            x: 170,
            y: 132,
            tag: '合并 [20|30]',
            tagDx: 78,
            tagDy: -18
          }
        ],
        b234Edges: [{ fromId: 'bp', slot: 0, toId: 'bm', highlight: 'accent' }],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 104, y: 206, fromId: 'bm', slot: 0 },
          { id: 'bt1', label: 'T1', x: 170, y: 206, fromId: 'bm', slot: 1 },
          { id: 'bt2', label: 'T2', x: 236, y: 206, fromId: 'bm', slot: 2 }
        ]
      },
      {
        title: '步骤 3 / 3：双黑上移至 p=20 — 向上继续套用 D3–D7（达根则降高）',
        stepBadge: '双黑上移 · 唯一循环',
        b234Status: '下溢上推父层（或降高）',
        memoryTip: '它是删除中唯一会向上循环的情形，却 0 次旋转！递归往上看祖父层，若一直推到整树根则全树降高 1 层结束。',
        rbAction: '以 20 为根的整棵子树黑高 −1，双黑标记上移到 20：把 20 当作新的双黑继续套用 D3–D7（若 20 是树根则直接消除双黑，整树黑高 −1）。',
        b234Action: '父位空槽继续向上层报告下溢；若原父位就是整棵 2-3-4 树的根，则撤掉空根、以 [20 | 30] 作新根，整树降高 1 层！',
        rbNodes: [
          { id: '20', label: '20', x: 150, y: 62, color: 'B', doubleBlack: true, tag: '双黑上移至此', tagDx: -62, tagDy: -8 },
          { id: '30', label: '30', x: 222, y: 122, color: 'R', tag: '已染红', tagDx: 42, tagDy: -2 }
        ],
        rbEdges: [{ from: '20', to: '30', highlight: 'accent' }],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 82, y: 138, parentId: '20' },
          { id: 't1', label: 'T1', x: 184, y: 200, parentId: '30' },
          { id: 't2', label: 'T2', x: 260, y: 200, parentId: '30' }
        ],
        rbGroups: [
          { cx: 186, cy: 92, rx: 68, ry: 36, rotate: 40, label: '整子树 bh − 1', labelX: 236, labelY: 26, warn: true }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '空', highlight: 'warn' }], x: 170, y: 50, underflow: true, tag: '下溢上传（达根降高）' },
          {
            id: 'bm',
            keys: [{ text: '20' }, { text: '30' }],
            x: 170,
            y: 132,
            tag: '新 3-Node',
            tagDx: 74,
            tagDy: -18
          }
        ],
        b234Edges: [{ fromId: 'bp', slot: 0, toId: 'bm', highlight: 'warn' }],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 104, y: 206, fromId: 'bm', slot: 0 },
          { id: 'bt1', label: 'T1', x: 170, y: 206, fromId: 'bm', slot: 1 },
          { id: 'bt2', label: 'T2', x: 236, y: 206, fromId: 'bm', slot: 2 }
        ]
      }
    ]
  },

  // =========================================================================
  // 分组五 · 极限 3 旋串联全过程
  // =========================================================================
  {
    id: 'd8-chain-3rot',
    groupId: 'chain',
    code: 'D8',
    shortName: 'D8 3旋封顶',
    fullTitle: 'D8 极限串联：D3 兄红 → D5 近侄红（C1 → C3 → C4 · 3 旋封顶全过程！）',
    pptRef: 'PPT 情形④ → 情形①（1 + 2 旋）',
    clrsRef: 'CLRS C1 → C3 → C4（最坏 3 旋）',
    rotations: '3 次旋转（理论上界封顶！）',
    propagates: '3 旋彻底终止（绝不再旋）',
    memoryOneLiner: '为什么红黑树删除至多 3 旋？前 2 旋全在给 2-3-4 树的两个 3-Node 换代表，第 3 旋一步借键封顶！',
    steps: [
      {
        title: '步骤 1 / 4：初始双黑 g — 红兄 50 是假兄弟，真兄 [30|40] 藏在内侧',
        stepBadge: '起点 · 0 / 3 旋',
        b234Status: '父 [20|50] · 真兄 [30|40]',
        memoryTip: '这是删除最坏旋转链条：父组 [20 | 50] 和真兄弟 [30 | 40] 全是 3-Node，且黑代表都朝反了，需要连旋 3 次！',
        rbAction: '左子树 g 双黑；黑父 20 的右兄 50 为红（假兄弟），50 的左黑子 40 才是真兄弟，且 40 的近侄 30 为红。',
        b234Action: '2-3-4 树一目了然：父组 [20 | 50]，左空槽下溢，中槽真兄弟 [30 | 40] 富裕——其实只需要借出 30 上提即可！',
        rbNodes: [
          { id: '20', label: '20', x: 102, y: 34, color: 'B', highlight: 'accent', tag: '黑父', tagDx: -34, tagDy: -2 },
          { id: '50', label: '50', x: 212, y: 76, color: 'R', highlight: 'warn', tag: '假兄(红)', tagDx: 46, tagDy: -6 },
          { id: '40', label: '40', x: 168, y: 128, color: 'B', highlight: 'accent', tag: '真兄', tagDx: 34, tagDy: -4 },
          { id: '30', label: '30', x: 118, y: 178, color: 'R', highlight: 'warn', tag: '近红侄', tagDx: -42, tagDy: -4 }
        ],
        rbEdges: [
          { from: '20', to: '50', highlight: 'warn' },
          { from: '50', to: '40' },
          { from: '40', to: '30', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 44, y: 98, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 84, y: 226, parentId: '30' },
          { id: 't2', label: 'T2', x: 152, y: 226, parentId: '30' },
          { id: 't3', label: 'T3', x: 234, y: 184, parentId: '40' },
          { id: 't4', label: 'T4', x: 294, y: 132, parentId: '50' }
        ],
        rbGroups: [
          { cx: 157, cy: 55, rx: 76, ry: 28, rotate: 21, label: '父 [20|50]', labelX: 214, labelY: 18 },
          { cx: 143, cy: 153, rx: 52, ry: 26, rotate: -45 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20', highlight: 'accent' }, { text: '50' }], x: 170, y: 48, tag: '父黑代表: 20' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 54, y: 132, underflow: true, tag: '下溢', tagDx: -22, tagDy: 8 },
          { id: 'bs', keys: [{ text: '30', highlight: 'warn' }, { text: '40', highlight: 'accent' }], x: 170, y: 132, tag: '兄代表 40', tagDx: 52, tagDy: 10 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 54, y: 208, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 120, y: 208, fromId: 'bs', slot: 0 },
          { id: 'bt2', label: 'T2', x: 170, y: 208, fromId: 'bs', slot: 1 },
          { id: 'bt3', label: 'T3', x: 220, y: 208, fromId: 'bs', slot: 2 },
          { id: 'bt4', label: 'T4', x: 286, y: 138, fromId: 'bp', slot: 2 }
        ]
      },
      {
        title: '步骤 2 / 4：第 1 旋（D3 / Case 1）— 左旋 20 换色，暴露真黑兄 40',
        stepBadge: '第 1 / 3 旋 · Case 1',
        b234Status: 'B 树未变 · 父换代表 50',
        memoryTip: '第 1 旋先把父 3-Node [20 | 50] 的黑代表换成 50，暴露真黑兄 40——发现它正是 D5 近侄红！',
        rbAction: '对 20 左旋并互换 20 与 50 颜色（50 黑、20 红）：g 的新父为红 20、新兄为黑 40，且 40 的近侄 30 为红！',
        b234Action: '2-3-4 树结构 0 变化！仅仅把父组 [20 | 50] 的黑代表从 20 切换成 50，真兄弟 [30 | 40] 仍未动。',
        rbNodes: [
          { id: '50', label: '50', x: 234, y: 34, color: 'B', highlight: 'accent', tag: '黑代表', tagDx: -42, tagDy: -2 },
          { id: '20', label: '20', x: 122, y: 78, color: 'R', highlight: 'accent', tag: '红父', tagDx: -34, tagDy: -4 },
          { id: '40', label: '40', x: 196, y: 128, color: 'B', highlight: 'warn', tag: '真兄', tagDx: 34, tagDy: -4 },
          { id: '30', label: '30', x: 142, y: 178, color: 'R', highlight: 'warn', tag: '近红侄', tagDx: -42, tagDy: -4 }
        ],
        rbEdges: [
          { from: '50', to: '20', highlight: 'accent' },
          { from: '20', to: '40', highlight: 'accent' },
          { from: '40', to: '30', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 48, y: 134, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 108, y: 226, parentId: '30' },
          { id: 't2', label: 'T2', x: 178, y: 226, parentId: '30' },
          { id: 't3', label: 'T3', x: 258, y: 184, parentId: '40' },
          { id: 't4', label: 'T4', x: 298, y: 94, parentId: '50' }
        ],
        rbGroups: [
          { cx: 178, cy: 56, rx: 76, ry: 28, rotate: -22, label: '父换代表 50', labelX: 112, labelY: 20 },
          { cx: 169, cy: 153, rx: 52, ry: 26, rotate: -43 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20' }, { text: '50', highlight: 'accent' }], x: 170, y: 48, tag: '父换代表: 20 → 50' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 54, y: 132, underflow: true, tag: '下溢', tagDx: -22, tagDy: 8 },
          { id: 'bs', keys: [{ text: '30', highlight: 'warn' }, { text: '40' }], x: 170, y: 132, tag: '兄代表 40', tagDx: 52, tagDy: 10 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 54, y: 208, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 120, y: 208, fromId: 'bs', slot: 0 },
          { id: 'bt2', label: 'T2', x: 170, y: 208, fromId: 'bs', slot: 1 },
          { id: 'bt3', label: 'T3', x: 220, y: 208, fromId: 'bs', slot: 2 },
          { id: 'bt4', label: 'T4', x: 286, y: 138, fromId: 'bp', slot: 2 }
        ]
      },
      {
        title: '步骤 3 / 4：第 2 旋（D5-前 / Case 3）— 右旋 40 换色，掰成远侄红',
        stepBadge: '第 2 / 3 旋 · Case 3',
        b234Status: 'B 树仍未变 · 兄换代表 30',
        memoryTip: '第 2 旋把真兄 [30 | 40] 的黑代表换成 30，此时 2-3-4 树居然还没借键，但已摆好 D4 远侄红架势！',
        rbAction: '对真兄 40 右旋并互换 30 与 40 颜色：30 染黑升为新兄，40 染红掰到远侧（成为 D4 远侄红形态）。',
        b234Action: '2-3-4 树结构依旧 0 变化！只是把真兄弟 [30 | 40] 的黑代表从 40 换成 30，蓄力待发！',
        rbNodes: [
          { id: '50', label: '50', x: 234, y: 34, color: 'B', tag: '黑根', tagDx: -36, tagDy: -2 },
          { id: '20', label: '20', x: 112, y: 78, color: 'R', highlight: 'accent', tag: '红父', tagDx: -34, tagDy: -4 },
          { id: '30', label: '30', x: 176, y: 128, color: 'B', highlight: 'accent', tag: '新兄', tagDx: 34, tagDy: -6 },
          { id: '40', label: '40', x: 230, y: 178, color: 'R', highlight: 'accent', tag: '远红侄', tagDx: 44, tagDy: -4 }
        ],
        rbEdges: [
          { from: '50', to: '20' },
          { from: '20', to: '30', highlight: 'accent' },
          { from: '30', to: '40', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 46, y: 134, parentId: '20', doubleBlack: true },
          { id: 't1', label: 'T1', x: 124, y: 184, parentId: '30' },
          { id: 't2', label: 'T2', x: 196, y: 226, parentId: '40' },
          { id: 't3', label: 'T3', x: 266, y: 226, parentId: '40' },
          { id: 't4', label: 'T4', x: 298, y: 94, parentId: '50' }
        ],
        rbGroups: [
          { cx: 173, cy: 56, rx: 78, ry: 28, rotate: -20 },
          { cx: 203, cy: 153, rx: 52, ry: 26, rotate: 43, label: '兄换代表 30', labelX: 256, labelY: 136 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '20' }, { text: '50', highlight: 'accent' }], x: 170, y: 48, tag: '父黑代表: 50' },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 54, y: 132, underflow: true, tag: '下溢', tagDx: -22, tagDy: 8 },
          { id: 'bs', keys: [{ text: '30', highlight: 'accent' }, { text: '40' }], x: 170, y: 132, tag: '换代表→30', tagDx: 54, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 54, y: 208, fromId: 'bg', slot: 0, underflow: true },
          { id: 'bt1', label: 'T1', x: 120, y: 208, fromId: 'bs', slot: 0 },
          { id: 'bt2', label: 'T2', x: 170, y: 208, fromId: 'bs', slot: 1 },
          { id: 'bt3', label: 'T3', x: 220, y: 208, fromId: 'bs', slot: 2 },
          { id: 'bt4', label: 'T4', x: 286, y: 138, fromId: 'bp', slot: 2 }
        ]
      },
      {
        title: '步骤 4 / 4：第 3 旋（D5-后 / Case 4）— 左旋 20 借键，3 旋封顶终止！',
        stepBadge: '第 3 / 3 旋 · 封顶完成！',
        b234Status: '一步借键 · 彻底平衡',
        memoryTip: '第 3 旋对红父 20 左旋：30 继承 20 的红色入主父组 [30 | 50]，20 与 40 染黑，3 旋封顶彻底合法结束！',
        rbAction: '对红父 20 左旋并染色：30 上提并继承 20 的红色（仍附庸于黑根 50），20 与 40 染黑补平双侧黑高，双黑彻底消除！',
        b234Action: '2-3-4 树一步完成借键：20 下沉填补左槽成 [20]，30 上提并入父组更新为 [30 | 50]，40 留守中槽成 [40]！',
        rbNodes: [
          { id: '50', label: '50', x: 236, y: 40, color: 'B', highlight: 'ok', tag: '黑根', tagDx: 38, tagDy: -4 },
          { id: '30', label: '30', x: 150, y: 88, color: 'R', highlight: 'ok', tag: '承红入父', tagDx: -48, tagDy: -6 },
          { id: '20', label: '20', x: 84, y: 148, color: 'B', highlight: 'ok', tag: '染黑', tagDx: -34, tagDy: -4 },
          { id: '40', label: '40', x: 216, y: 148, color: 'B', highlight: 'ok', tag: '染黑', tagDx: 34, tagDy: -4 }
        ],
        rbEdges: [
          { from: '50', to: '30', highlight: 'ok' },
          { from: '30', to: '20', highlight: 'ok' },
          { from: '30', to: '40', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 48, y: 214, parentId: '20' },
          { id: 't1', label: 'T1', x: 120, y: 214, parentId: '20' },
          { id: 't2', label: 'T2', x: 180, y: 214, parentId: '40' },
          { id: 't3', label: 'T3', x: 252, y: 214, parentId: '40' },
          { id: 't4', label: 'T4', x: 298, y: 108, parentId: '50' }
        ],
        rbGroups: [
          { cx: 193, cy: 64, rx: 66, ry: 28, rotate: -29, label: '新父 [30|50]', labelX: 142, labelY: 22, ok: true }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '30', highlight: 'ok' }, { text: '50', highlight: 'ok' }], x: 170, y: 48, tag: '父组更新 [30|50]' },
          { id: 'b20', keys: [{ text: '20', highlight: 'ok' }], x: 76, y: 132, tag: '20 下沉', tagDx: -32, tagDy: 8 },
          { id: 'b40', keys: [{ text: '40', highlight: 'ok' }], x: 188, y: 132, tag: '40 留守', tagDx: 34, tagDy: 8 }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'b20', highlight: 'ok' },
          { fromId: 'bp', slot: 1, toId: 'b40', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 48, y: 208, fromId: 'b20', slot: 0 },
          { id: 'bt1', label: 'T1', x: 104, y: 208, fromId: 'b20', slot: 1 },
          { id: 'bt2', label: 'T2', x: 160, y: 208, fromId: 'b40', slot: 0 },
          { id: 'bt3', label: 'T3', x: 216, y: 208, fromId: 'b40', slot: 1 },
          { id: 'bt4', label: 'T4', x: 286, y: 138, fromId: 'bp', slot: 2 }
        ]
      }
    ]
  }
]

// =========================================================================
// 左右镜像翻转纯函数（保持几何安全、BST 严格递增与方向文案完全对称！）
// =========================================================================

const KEY_SET = new Set(['10', '20', '30', '40', '50'])

function invertKey(text: string): string {
  if (KEY_SET.has(text)) {
    return String(100 - Number(text))
  }
  return text
}

// 单次扫描方向词与保护词替换表（先匹配对称保护词，防止误拆替换）
const DIR_SWAP_MAP: Record<string, string> = {
  // 对称保护词：原样保留
  '左右镜像': '左右镜像',
  '左右对称': '左右对称',
  '左右子树': '左右子树',
  '左右孩子': '左右孩子',
  '左右两路': '左右两路',
  '左右内部': '左右内部',
  '左右黑高': '左右黑高',
  '左右对齐': '左右对齐',
  '左右': '左右',
  '左/右': '左/右',
  // 需要精准镜像的方向词
  '左旋': '右旋',
  '右旋': '左旋',
  '左双黑': '右双黑',
  '右双黑': '左双黑',
  '左子树': '右子树',
  '右子树': '左子树',
  '左孩子': '右孩子',
  '右孩子': '左孩子',
  '左指针': '右指针',
  '右指针': '左指针',
  '左黑子': '右黑子',
  '右黑子': '左黑子',
  '左红子': '右红子',
  '右红子': '左红子',
  '左红叶': '右红叶',
  '右红叶': '左红叶',
  '左红附庸': '右红附庸',
  '右红附庸': '左红附庸',
  '左红倾': '右红倾',
  '右红倾': '左红倾',
  '左黑兄': '右黑兄',
  '右黑兄': '左黑兄',
  '左兄': '右兄',
  '右兄': '左兄',
  '左兄弟': '右兄弟',
  '右兄弟': '左兄弟',
  '左侄': '右侄',
  '右侄': '左侄',
  '左侧': '右侧',
  '右侧': '左侧',
  '左槽': '右槽',
  '右槽': '左槽',
  '左空': '右空',
  '右空': '左空',
  '左路': '右路',
  '右路': '左路',
  '左子': '右子',
  '右子': '左子',
  '补左': '补右',
  '补右': '补左',
  '最靠左': '最靠右',
  '最靠右': '最靠左',
  '最小键': '最大键',
  '最大键': '最小键'
}

const DIR_SWAP_RE = new RegExp(
  Object.keys(DIR_SWAP_MAP)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|'),
  'g'
)

export function mirrorText(text: string): string {
  // 1. 先翻转 2-3-4 节点元组 [a | b] 或 [a|b]，使 BST 数值依然严格递增
  let out = text.replace(/\[(10|20|30|40|50)(\s*\|\s*)(10|20|30|40|50)\]/g, (_m, a, sep, b) => {
    return `[${100 - Number(b)}${sep}${100 - Number(a)}]`
  })
  // 2. 翻转其余独立键值（如 10, 20, 30, 40, 50；绝不伤及个位次数或 2-3-4）
  out = out.replace(/(?<![0-9])(10|20|30|40|50)(?![0-9])/g, (m) => {
    // 若已被第一步替换成 50..90 中的 50，注意避免二次误判：
    // 由于 100 - 50 === 50，二次替换结果仍是 50，数学上是幂等的！
    // 而 60/70/80/90 不在匹配集 (10|20|30|40|50) 内，故绝不会被二次替换！
    return String(100 - Number(m))
  })
  // 3. 单次扫描互换左右方向词
  out = out.replace(DIR_SWAP_RE, (m) => DIR_SWAP_MAP[m] ?? m)
  return out
}

export function mirrorStep(step: DelSyncStep, viewW: number = DEL_VIEW_W): DelSyncStep {
  const bNodeKeyCount = new Map<string, number>()
  for (const bn of step.b234Nodes) {
    bNodeKeyCount.set(bn.id, bn.keys.length)
  }

  return {
    title: mirrorText(step.title),
    stepBadge: mirrorText(step.stepBadge),
    b234Status: mirrorText(step.b234Status),
    memoryTip: mirrorText(step.memoryTip),
    rbAction: mirrorText(step.rbAction),
    b234Action: mirrorText(step.b234Action),
    rbNodes: step.rbNodes.map((n) => ({
      ...n,
      label: invertKey(n.label),
      x: viewW - n.x,
      tag: n.tag ? mirrorText(n.tag) : undefined,
      tagDx: n.tagDx !== undefined ? -n.tagDx : undefined
    })),
    rbEdges: step.rbEdges.map((e) => ({ ...e })),
    rbSubtrees: step.rbSubtrees.map((st) => ({
      ...st,
      x: viewW - st.x,
      label: st.label
    })),
    rbGroups: step.rbGroups.map((g) => ({
      ...g,
      cx: viewW - g.cx,
      rotate: g.rotate ? -g.rotate : undefined,
      label: g.label ? mirrorText(g.label) : undefined,
      labelX: g.labelX !== undefined ? viewW - g.labelX : undefined
    })),
    b234Nodes: step.b234Nodes.map((bn) => ({
      ...bn,
      x: viewW - bn.x,
      keys: [...bn.keys].reverse().map((k) => ({
        ...k,
        text: invertKey(k.text)
      })),
      tag: bn.tag ? mirrorText(bn.tag) : undefined,
      tagDx: bn.tagDx !== undefined ? -bn.tagDx : undefined
    })),
    b234Edges: step.b234Edges.map((e) => {
      const kCount = bNodeKeyCount.get(e.fromId) ?? 1
      return {
        ...e,
        slot: kCount - e.slot
      }
    }),
    b234Subtrees: step.b234Subtrees.map((st) => {
      const kCount = bNodeKeyCount.get(st.fromId) ?? 1
      return {
        ...st,
        x: viewW - st.x,
        slot: kCount - st.slot
      }
    })
  }
}

export function mirrorScenario(sc: DelScenario, viewW: number = DEL_VIEW_W): DelScenario {
  return {
    ...sc,
    fullTitle: mirrorText(sc.fullTitle),
    memoryOneLiner: mirrorText(sc.memoryOneLiner),
    steps: sc.steps.map((st) => mirrorStep(st, viewW))
  }
}
