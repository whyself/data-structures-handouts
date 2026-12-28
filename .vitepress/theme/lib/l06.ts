// 第 06 讲：红黑树 ↔ 2-3-4 树同构对照与修复步进器场景数据

export interface RbNodeSpec {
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

export interface RbEdgeSpec {
  from: string
  to: string
  dashed?: boolean
  highlight?: 'accent' | 'ok' | 'warn'
}

export interface RbSubtreeSpec {
  id: string
  label: string
  x: number
  y: number
  parentId: string
  doubleBlack?: boolean
}

export interface RbGroupSpec {
  // 虚线圈出红黑树中属于同一个 2-3-4 逻辑节点的红黑组
  cx: number
  cy: number
  rx: number
  ry: number
  rotate?: number
  label?: string
  labelX?: number
  labelY?: number
  warn?: boolean
}

export interface B234NodeSpec {
  id: string
  keys: { text: string; highlight?: 'accent' | 'ok' | 'warn' }[]
  x: number
  y: number
  overflow?: boolean
  underflow?: boolean
  tag?: string
}

export interface B234EdgeSpec {
  fromId: string
  slot: number // 0..keys.length
  toId: string
  highlight?: 'accent' | 'ok' | 'warn'
}

export interface B234SubtreeSpec {
  id: string
  label: string
  x: number
  y: number
  fromId: string
  slot: number
  underflow?: boolean
}

export interface SyncStep {
  title: string
  pptBadge: string
  clrsBadge: string
  rbAction: string
  b234Action: string
  rbNodes: RbNodeSpec[]
  rbEdges: RbEdgeSpec[]
  rbSubtrees: RbSubtreeSpec[]
  rbGroups: RbGroupSpec[]
  b234Nodes: B234NodeSpec[]
  b234Edges: B234EdgeSpec[]
  b234Subtrees: B234SubtreeSpec[]
}

export interface SyncScenario {
  id: string
  shortName: string
  fullTitle: string
  summary: string
  steps: SyncStep[]
}

export const RB234_SCENARIOS: SyncScenario[] = [
  {
    id: 'ins-flip',
    shortName: '插入·叔红分裂',
    fullTitle: '插入修复：叔红变色（4-Node 溢出分裂 / Color Flip）',
    summary: '红黑树中“黑父 + 双红子 + 新插红孙”恰好对应 2-3-4 树中 4-节点（3 键满载）再插新键触发溢出分裂。',
    steps: [
      {
        title: '步骤 1 / 3：插入前（合法 4-Node）',
        pptBadge: 'PPT：4-Node 合法组',
        clrsBadge: '初始合法状态',
        rbAction: '黑根 60 吸附两个红孩子 50、80，满足无双红且所有外部路径黑高一致（bh = 1）。',
        b234Action: '对应 2-3-4 树中的一个 4-节点 [50 | 60 | 80]，已达到 3 键上限，下挂 4 棵黑高相同的子树。',
        rbNodes: [
          { id: '60', label: '60', x: 160, y: 52, color: 'B' },
          { id: '50', label: '50', x: 96, y: 112, color: 'R' },
          { id: '80', label: '80', x: 224, y: 112, color: 'R' }
        ],
        rbEdges: [
          { from: '60', to: '50' },
          { from: '60', to: '80' }
        ],
        rbSubtrees: [
          { id: 't1', label: 'T1', x: 64, y: 170, parentId: '50' },
          { id: 't2', label: 'T2', x: 128, y: 170, parentId: '50' },
          { id: 't3', label: 'T3', x: 192, y: 170, parentId: '80' },
          { id: 't4', label: 'T4', x: 256, y: 170, parentId: '80' }
        ],
        rbGroups: [
          { cx: 160, cy: 86, rx: 94, ry: 54, label: '4-Node' }
        ],
        b234Nodes: [
          { id: 'n1', keys: [{ text: '50' }, { text: '60' }, { text: '80' }], x: 160, y: 84 }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bt1', label: 'T1', x: 66, y: 166, fromId: 'n1', slot: 0 },
          { id: 'bt2', label: 'T2', x: 128, y: 166, fromId: 'n1', slot: 1 },
          { id: 'bt3', label: 'T3', x: 192, y: 166, fromId: 'n1', slot: 2 },
          { id: 'bt4', label: 'T4', x: 254, y: 166, fromId: 'n1', slot: 3 }
        ]
      },
      {
        title: '步骤 2 / 3：插入 90 触发红-红冲突',
        pptBadge: 'PPT：4-Node Critical Cluster（brr）',
        clrsBadge: 'CLRS Case 1：叔节点 50 为红',
        rbAction: '新节点 90 默认染红挂在 80(红) 右侧，出现 80–90 红红相邻；递归延时状态 brr 返回至祖父 60(黑)。',
        b234Action: '新键 90 进入已满节点，临时形成超限 5-节点 [50 | 60 | 80 | 90]（4 个键，必须分裂！）。',
        rbNodes: [
          { id: '60', label: '60', x: 152, y: 54, color: 'B', tag: 'g', tagDx: -26, tagDy: -8 },
          { id: '50', label: '50', x: 86, y: 112, color: 'R', tag: '叔 y', tagDx: -32, tagDy: 2 },
          { id: '80', label: '80', x: 214, y: 112, color: 'R', highlight: 'warn', tag: '父 p', tagDx: 32, tagDy: -8 },
          { id: '90', label: '90', x: 254, y: 166, color: 'R', highlight: 'warn', tag: '新 z', tagDx: 34, tagDy: 2 }
        ],
        rbEdges: [
          { from: '60', to: '50' },
          { from: '60', to: '80' },
          { from: '80', to: '90', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 't1', label: 'T1', x: 56, y: 174, parentId: '50' },
          { id: 't2', label: 'T2', x: 116, y: 174, parentId: '50' },
          { id: 't3', label: 'T3', x: 178, y: 174, parentId: '80' }
        ],
        rbGroups: [
          { cx: 168, cy: 112, rx: 110, ry: 76, label: '溢出簇', labelX: 168, labelY: 22, warn: true }
        ],
        b234Nodes: [
          {
            id: 'n1',
            keys: [{ text: '50' }, { text: '60' }, { text: '80' }, { text: '90', highlight: 'warn' }],
            x: 160,
            y: 84,
            overflow: true,
            tag: '溢出 4 键'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bt1', label: 'T1', x: 52, y: 168, fromId: 'n1', slot: 0 },
          { id: 'bt2', label: 'T2', x: 106, y: 168, fromId: 'n1', slot: 1 },
          { id: 'bt3', label: 'T3', x: 160, y: 168, fromId: 'n1', slot: 2 },
          { id: 'bt4', label: 'T4', x: 214, y: 168, fromId: 'n1', slot: 3 },
          { id: 'bt5', label: 'T5', x: 268, y: 168, fromId: 'n1', slot: 4 }
        ]
      },
      {
        title: '步骤 3 / 3：Color Flip（零旋转完成分裂）',
        pptBadge: 'PPT：colorFlip → 返回 brb',
        clrsBadge: 'p、y 染黑，g 染红上移检查',
        rbAction: '反转颜色：50、80 染黑，60 染红（若 60 为整树根则再涂黑，整树黑高 +1）。零次旋转，黑高不变！',
        b234Action: '中键 60 上升并入父节点（若为根则独立成新根），原节点分裂为 2-节点 [50] 与 3-节点 [80 | 90]。',
        rbNodes: [
          { id: '60', label: '60', x: 156, y: 44, color: 'R', highlight: 'ok', tag: '上升' },
          { id: '50', label: '50', x: 88, y: 104, color: 'B', highlight: 'ok' },
          { id: '80', label: '80', x: 216, y: 104, color: 'B', highlight: 'ok' },
          { id: '90', label: '90', x: 258, y: 156, color: 'R', highlight: 'ok' }
        ],
        rbEdges: [
          { from: '60', to: '50', highlight: 'ok' },
          { from: '60', to: '80', highlight: 'ok' },
          { from: '80', to: '90', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 't1', label: 'T1', x: 58, y: 166, parentId: '50' },
          { id: 't2', label: 'T2', x: 118, y: 166, parentId: '50' },
          { id: 't3', label: 'T3', x: 180, y: 166, parentId: '80' }
        ],
        rbGroups: [
          { cx: 88, cy: 104, rx: 32, ry: 24, label: '2-Node', labelX: 46, labelY: 74 },
          { cx: 236, cy: 130, rx: 48, ry: 44, label: '3-Node', labelX: 278, labelY: 78 }
        ],
        b234Nodes: [
          { id: 'top', keys: [{ text: '60', highlight: 'ok' }], x: 160, y: 48, tag: '上移至父' },
          { id: 'left', keys: [{ text: '50' }], x: 86, y: 124 },
          { id: 'right', keys: [{ text: '80' }, { text: '90', highlight: 'ok' }], x: 226, y: 124 }
        ],
        b234Edges: [
          { fromId: 'top', slot: 0, toId: 'left', highlight: 'ok' },
          { fromId: 'top', slot: 1, toId: 'right', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'bt1', label: 'T1', x: 56, y: 184, fromId: 'left', slot: 0 },
          { id: 'bt2', label: 'T2', x: 116, y: 184, fromId: 'left', slot: 1 },
          { id: 'bt3', label: 'T3', x: 178, y: 184, fromId: 'right', slot: 0 },
          { id: 'bt4', label: 'T4', x: 226, y: 184, fromId: 'right', slot: 1 },
          { id: 'bt5', label: 'T5', x: 274, y: 184, fromId: 'right', slot: 2 }
        ]
      }
    ]
  },
  {
    id: 'ins-rot',
    shortName: '插入·叔黑旋转',
    fullTitle: '插入修复：叔黑 RL 折线 → RR 直线 → 中键成黑根（3-Node 重组）',
    summary: '2-3-4 树中 3-节点吸收 1 个新键直接变合法 4-节点（不分裂）；红黑树的旋转只是把三键中的“中值”推到黑根位置！',
    steps: [
      {
        title: '步骤 1 / 3：折线插入 60（RL 型双红）',
        pptBadge: 'PPT：3-Node Critical Cluster（形态 B）',
        clrsBadge: 'CLRS Case 2：叔黑 + RL 内折',
        rbAction: '原 3-Node [40(黑), 80(红)] 插入 60(红) 于 80 左侧，形成 40(黑)–80(红)–60(红) 折线，叔 T1 为黑。',
        b234Action: '2-3-4 树中 3-节点 [40 | 80] 直接吸收 60 变为 [40 | 60 | 80]，本就未溢出，只是红黑编码暂不合法！',
        rbNodes: [
          { id: '40', label: '40', x: 120, y: 54, color: 'B', tag: 'g', tagDx: -26, tagDy: -8 },
          { id: '80', label: '80', x: 212, y: 104, color: 'R', highlight: 'warn', tag: '父 p', tagDx: 32, tagDy: -4 },
          { id: '60', label: '60', x: 162, y: 158, color: 'R', highlight: 'warn', tag: '新 z', tagDx: -32, tagDy: 2 }
        ],
        rbEdges: [
          { from: '40', to: '80' },
          { from: '80', to: '60', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 'll', label: 'LL', x: 64, y: 118, parentId: '40' },
          { id: 'lr', label: 'LR', x: 132, y: 204, parentId: '60' },
          { id: 'rl', label: 'RL', x: 192, y: 204, parentId: '60' },
          { id: 'rr', label: 'RR', x: 262, y: 162, parentId: '80' }
        ],
        rbGroups: [
          { cx: 166, cy: 108, rx: 78, ry: 72, label: '3-Node 冲突', labelX: 186, labelY: 22, warn: true }
        ],
        b234Nodes: [
          {
            id: 'n1',
            keys: [{ text: '40' }, { text: '60', highlight: 'accent' }, { text: '80' }],
            x: 160,
            y: 92,
            tag: '已吸收成 4-Node'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bll', label: 'LL', x: 66, y: 174, fromId: 'n1', slot: 0 },
          { id: 'blr', label: 'LR', x: 128, y: 174, fromId: 'n1', slot: 1 },
          { id: 'brl', label: 'RL', x: 192, y: 174, fromId: 'n1', slot: 2 },
          { id: 'brr', label: 'RR', x: 254, y: 174, fromId: 'n1', slot: 3 }
        ]
      },
      {
        title: '步骤 2 / 3：对父 80 右旋，拉直为 RR 直线',
        pptBadge: 'PPT：形态 B → 形态 A（rebalRight）',
        clrsBadge: 'CLRS Case 2 → Case 3（RR 外直）',
        rbAction: '对父节点 80 执行右旋，60 上提，80 下沉为 60 的右孩子；转为外侧 RR 双红，中值 60 已就位于中间层。',
        b234Action: '2-3-4 树结构丝毫未变！仍是合法 4-节点 [40 | 60 | 80] 与四棵有序子树 LL < 40 < LR < 60 < RL < 80 < RR。',
        rbNodes: [
          { id: '40', label: '40', x: 112, y: 54, color: 'B', tag: 'g', tagDx: -26, tagDy: -6 },
          { id: '60', label: '60', x: 184, y: 106, color: 'R', highlight: 'accent', tag: '新 p', tagDx: 32, tagDy: -8 },
          { id: '80', label: '80', x: 244, y: 158, color: 'R', highlight: 'warn', tag: '原 p', tagDx: 32, tagDy: 0 }
        ],
        rbEdges: [
          { from: '40', to: '60', highlight: 'accent' },
          { from: '60', to: '80', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 'll', label: 'LL', x: 62, y: 118, parentId: '40' },
          { id: 'lr', label: 'LR', x: 138, y: 168, parentId: '60' },
          { id: 'rl', label: 'RL', x: 212, y: 204, parentId: '80' },
          { id: 'rr', label: 'RR', x: 278, y: 204, parentId: '80' }
        ],
        rbGroups: [
          { cx: 180, cy: 108, rx: 92, ry: 72, label: 'RR 直线', labelX: 196, labelY: 22, warn: true }
        ],
        b234Nodes: [
          {
            id: 'n1',
            keys: [{ text: '40' }, { text: '60', highlight: 'accent' }, { text: '80' }],
            x: 160,
            y: 92,
            tag: 'B 树完全不变'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bll', label: 'LL', x: 66, y: 174, fromId: 'n1', slot: 0 },
          { id: 'blr', label: 'LR', x: 128, y: 174, fromId: 'n1', slot: 1 },
          { id: 'brl', label: 'RL', x: 192, y: 174, fromId: 'n1', slot: 2 },
          { id: 'brr', label: 'RR', x: 254, y: 174, fromId: 'n1', slot: 3 }
        ]
      },
      {
        title: '步骤 3 / 3：对祖父 40 左旋并染色，一步结束',
        pptBadge: 'PPT：rebal → 返回 rbr（结束）',
        clrsBadge: 'CLRS Case 3 完成（≤ 2 旋）',
        rbAction: '对 40 左旋，中值 60 染黑成为新局部根，40、80 染红作为左右孩子。新根为黑，彻底终止不回溯！',
        b234Action: '对应 2-3-4 树完美编码的 4-节点 [40 | 60 | 80]：中键 60 为黑根，两侧 40、80 为红叶！',
        rbNodes: [
          { id: '60', label: '60', x: 160, y: 58, color: 'B', highlight: 'ok', tag: '黑根 M', tagDx: 44, tagDy: -6 },
          { id: '40', label: '40', x: 96, y: 118, color: 'R', highlight: 'ok', tag: 'L', tagDx: -28, tagDy: 2 },
          { id: '80', label: '80', x: 224, y: 118, color: 'R', highlight: 'ok', tag: 'R', tagDx: 28, tagDy: 2 }
        ],
        rbEdges: [
          { from: '60', to: '40', highlight: 'ok' },
          { from: '60', to: '80', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'll', label: 'LL', x: 64, y: 180, parentId: '40' },
          { id: 'lr', label: 'LR', x: 128, y: 180, parentId: '40' },
          { id: 'rl', label: 'RL', x: 192, y: 180, parentId: '80' },
          { id: 'rr', label: 'RR', x: 256, y: 180, parentId: '80' }
        ],
        rbGroups: [
          { cx: 160, cy: 90, rx: 94, ry: 54, label: '合法 4-Node', labelX: 160, labelY: 22 }
        ],
        b234Nodes: [
          {
            id: 'n1',
            keys: [{ text: '40', highlight: 'ok' }, { text: '60', highlight: 'ok' }, { text: '80', highlight: 'ok' }],
            x: 160,
            y: 92,
            tag: '合法 4-Node'
          }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'bll', label: 'LL', x: 66, y: 174, fromId: 'n1', slot: 0 },
          { id: 'blr', label: 'LR', x: 128, y: 174, fromId: 'n1', slot: 1 },
          { id: 'brl', label: 'RL', x: 192, y: 174, fromId: 'n1', slot: 2 },
          { id: 'brr', label: 'RR', x: 254, y: 174, fromId: 'n1', slot: 3 }
        ]
      }
    ]
  },
  {
    id: 'del-borrow',
    shortName: '删除·兄弟借键',
    fullTitle: '删除修复：兄黑且远侄红（向富余兄弟借键旋转）',
    summary: '被删侧黑高少 1（B 树下溢），而右兄弟含红子节点（即 B 树 3-Node 有富余键），通过一次旋转完成“父键下移 + 兄弟键上移”。',
    steps: [
      {
        title: '步骤 1 / 2：左子树 g 黑高减 1，右兄有富余红子 r',
        pptBadge: 'PPT：P, L Black, R is Red',
        clrsBadge: 'CLRS Case 4：兄黑、远侄红',
        rbAction: '左侧子树 g 刚经历删黑导致黑高少 1（双黑）；父 p(黑)、右兄 s(黑)、左侄 l(黑)、远侄 r(红)。',
        b234Action: '左槽位节点下溢变空，而右兄弟为 3-节点 [s | r]（有 2 个键，可借出最小键 s 而不触发上层合并）。',
        rbNodes: [
          { id: 'p', label: 'p', x: 120, y: 48, color: 'B' },
          { id: 's', label: 's', x: 204, y: 104, color: 'B', highlight: 'accent', tag: '兄 w', tagDx: -32, tagDy: -8 },
          { id: 'r', label: 'r', x: 256, y: 158, color: 'R', highlight: 'accent', tag: '远侄', tagDx: 32, tagDy: -2 }
        ],
        rbEdges: [
          { from: 'p', to: 's' },
          { from: 's', to: 'r', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 64, y: 118, parentId: 'p', doubleBlack: true },
          { id: 'l', label: 'l', x: 158, y: 172, parentId: 's' },
          { id: 'rl', label: 'rl', x: 228, y: 204, parentId: 'r' },
          { id: 'rr', label: 'rr', x: 282, y: 204, parentId: 'r' }
        ],
        rbGroups: [
          { cx: 230, cy: 132, rx: 52, ry: 46, label: '富余 3-Node', labelX: 254, labelY: 74 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: 'p', highlight: 'accent' }], x: 150, y: 50 },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 74, y: 126, underflow: true, tag: '下溢' },
          { id: 'bs', keys: [{ text: 's', highlight: 'accent' }, { text: 'r' }], x: 224, y: 126, tag: '借出 s' }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 74, y: 186, fromId: 'bg', slot: 0, underflow: true },
          { id: 'btl', label: 'l', x: 182, y: 186, fromId: 'bs', slot: 0 },
          { id: 'btrl', label: 'rl', x: 224, y: 186, fromId: 'bs', slot: 1 },
          { id: 'btrr', label: 'rr', x: 266, y: 186, fromId: 'bs', slot: 2 }
        ]
      },
      {
        title: '步骤 2 / 2：对 p 左旋并染色，黑高一步补平',
        pptBadge: 'PPT：借键完成（高度不变）',
        clrsBadge: 'CLRS Case 4 终止',
        rbAction: '对 p 左旋：s 继承 p 原色（黑）成新根，p 染黑补给左侧 g，远侄 r 染黑守住右侧黑高。双黑彻底消除！',
        b234Action: '父键 p 下移填补左槽成为 [p]（接管子树 l），右兄最小键 s 上移取代父位，右兄余 [r]，整树恢复平衡！',
        rbNodes: [
          { id: 's', label: 's', x: 160, y: 50, color: 'B', highlight: 'ok', tag: '新根' },
          { id: 'p', label: 'p', x: 96, y: 110, color: 'B', highlight: 'ok' },
          { id: 'r', label: 'r', x: 224, y: 110, color: 'B', highlight: 'ok' }
        ],
        rbEdges: [
          { from: 's', to: 'p', highlight: 'ok' },
          { from: 's', to: 'r', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 64, y: 174, parentId: 'p' },
          { id: 'l', label: 'l', x: 128, y: 174, parentId: 'p' },
          { id: 'rl', label: 'rl', x: 192, y: 174, parentId: 'r' },
          { id: 'rr', label: 'rr', x: 256, y: 174, parentId: 'r' }
        ],
        rbGroups: [
          { cx: 96, cy: 110, rx: 32, ry: 24, label: '2-Node', labelX: 40, labelY: 110 },
          { cx: 224, cy: 110, rx: 32, ry: 24, label: '2-Node', labelX: 280, labelY: 110 }
        ],
        b234Nodes: [
          { id: 'bs', keys: [{ text: 's', highlight: 'ok' }], x: 160, y: 50 },
          { id: 'bp', keys: [{ text: 'p', highlight: 'ok' }], x: 92, y: 126 },
          { id: 'br', keys: [{ text: 'r', highlight: 'ok' }], x: 228, y: 126 }
        ],
        b234Edges: [
          { fromId: 'bs', slot: 0, toId: 'bp', highlight: 'ok' },
          { fromId: 'bs', slot: 1, toId: 'br', highlight: 'ok' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 64, y: 186, fromId: 'bp', slot: 0 },
          { id: 'btl', label: 'l', x: 120, y: 186, fromId: 'bp', slot: 1 },
          { id: 'btrl', label: 'rl', x: 200, y: 186, fromId: 'br', slot: 0 },
          { id: 'btrr', label: 'rr', x: 256, y: 186, fromId: 'br', slot: 1 }
        ]
      }
    ]
  },
  {
    id: 'del-red-sib',
    shortName: '删除·兄弟为红',
    fullTitle: '删除修复：兄弟为红（2-3-4 同构重编码：切换 3-Node 黑代表）',
    summary: '为什么“兄弟红”转完还没结束？因为它在 2-3-4 树里根本没动拓扑，只是把同一 3-节点 [p | s] 的黑代表从 p 换成了 s！',
    steps: [
      {
        title: '步骤 1 / 2：兄弟 s 为红（p 与 s 同属一个 3-Node）',
        pptBadge: 'PPT：P, L, R Black, S is Red',
        clrsBadge: 'CLRS Case 1：兄弟 w 为红',
        rbAction: '左侧 g 双黑，父 p(黑)、右兄 s(红)，两侄 l、r 必为黑。此时红黑树里 g 的“表面兄弟”s 其实是父节点内部键！',
        b234Action: '2-3-4 树中 [p | s] 是一个 3-节点（当前黑代表是 p），g 真正的相邻亲兄弟其实是子树 l！',
        rbNodes: [
          { id: 'p', label: 'p', x: 124, y: 50, color: 'B', highlight: 'accent' },
          { id: 's', label: 's', x: 214, y: 104, color: 'R', highlight: 'warn', tag: '兄 s', tagDx: 32, tagDy: 2 }
        ],
        rbEdges: [
          { from: 'p', to: 's', highlight: 'warn' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 68, y: 122, parentId: 'p', doubleBlack: true },
          { id: 'l', label: 'l(黑)', x: 166, y: 170, parentId: 's' },
          { id: 'r', label: 'r(黑)', x: 262, y: 170, parentId: 's' }
        ],
        rbGroups: [
          { cx: 169, cy: 77, rx: 72, ry: 44, rotate: 28, label: '3-Node [p|s]', labelX: 212, labelY: 24 }
        ],
        b234Nodes: [
          { id: 'bps', keys: [{ text: 'p', highlight: 'accent' }, { text: 's' }], x: 160, y: 66, tag: '黑代表: p' }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'btg', label: 'g(-1)', x: 74, y: 166, fromId: 'bps', slot: 0, underflow: true },
          { id: 'btl', label: '真兄弟 l', x: 160, y: 166, fromId: 'bps', slot: 1 },
          { id: 'btr', label: 'r', x: 246, y: 166, fromId: 'bps', slot: 2 }
        ]
      },
      {
        title: '步骤 2 / 2：对 p 左旋并互换 p、s 颜色，暴露真兄弟 l',
        pptBadge: 'PPT：B 树未变，转入 P 为红情形',
        clrsBadge: 'CLRS Case 1 → Case 2/3/4',
        rbAction: '对 p 左旋并令 s 染黑、p 染红。g 依然黑高少 1，但现在父 p 为红、直接兄弟变为黑节点 l，后续必一步解决！',
        b234Action: '2-3-4 树拓扑丝毫未变！仍为 [p | s]，仅改由 s 当黑代表、p 当左红子，从而把真兄弟 l 暴露到 g 旁。',
        rbNodes: [
          { id: 's', label: 's', x: 196, y: 56, color: 'B', highlight: 'ok', tag: '黑代表', tagDx: 44, tagDy: -2 },
          { id: 'p', label: 'p', x: 112, y: 110, color: 'R', highlight: 'ok', tag: '父变红', tagDx: -40, tagDy: -6 }
        ],
        rbEdges: [
          { from: 's', to: 'p', highlight: 'ok' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 64, y: 180, parentId: 'p', doubleBlack: true },
          { id: 'l', label: '新兄 l', x: 160, y: 180, parentId: 'p' },
          { id: 'r', label: 'r(黑)', x: 254, y: 126, parentId: 's' }
        ],
        rbGroups: [
          { cx: 154, cy: 84, rx: 70, ry: 44, rotate: -30, label: '同一 3-Node', labelX: 116, labelY: 24 }
        ],
        b234Nodes: [
          { id: 'bps', keys: [{ text: 'p' }, { text: 's', highlight: 'ok' }], x: 160, y: 66, tag: '黑代表: s' }
        ],
        b234Edges: [],
        b234Subtrees: [
          { id: 'btg', label: 'g(-1)', x: 74, y: 166, fromId: 'bps', slot: 0, underflow: true },
          { id: 'btl', label: '真兄弟 l', x: 160, y: 166, fromId: 'bps', slot: 1 },
          { id: 'btr', label: 'r', x: 246, y: 166, fromId: 'bps', slot: 2 }
        ]
      }
    ]
  },
  {
    id: 'del-merge',
    shortName: '删除·全黑合并',
    fullTitle: '删除修复：父兄双侄全黑（兄弟合并 + 下溢向上传播）',
    summary: '红黑树删除中唯一会向上回溯（但不旋转）的情形：父与兄弟均仅 1 键无富余，只能合并成 3-Node 并将下溢交给上层！',
    steps: [
      {
        title: '步骤 1 / 2：父 p、兄 s、两侄 l、r 全黑',
        pptBadge: 'PPT：All are black',
        clrsBadge: 'CLRS Case 2（p 为黑）',
        rbAction: '左侧 g 黑高少 1；父 p(黑)、兄 s(黑) 且两侄 l、r 皆黑，无法借出任何红节点。',
        b234Action: '左槽位下溢，右兄弟 [s] 仅 1 键（无法借键），且父节点 [p] 也仅 1 键（合并后父节点将变空！）。',
        rbNodes: [
          { id: 'p', label: 'p', x: 152, y: 50, color: 'B', highlight: 'warn' },
          { id: 's', label: 's', x: 220, y: 112, color: 'B', highlight: 'warn' }
        ],
        rbEdges: [
          { from: 'p', to: 's' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g(-1)', x: 84, y: 122, parentId: 'p', doubleBlack: true },
          { id: 'l', label: 'l', x: 184, y: 176, parentId: 's' },
          { id: 'r', label: 'r', x: 256, y: 176, parentId: 's' }
        ],
        rbGroups: [
          { cx: 152, cy: 50, rx: 28, ry: 22, label: '2-Node' },
          { cx: 220, cy: 112, rx: 28, ry: 22, label: '2-Node' }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: 'p', highlight: 'warn' }], x: 160, y: 50 },
          { id: 'bg', keys: [{ text: '空', highlight: 'warn' }], x: 92, y: 126, underflow: true, tag: '下溢' },
          { id: 'bs', keys: [{ text: 's' }], x: 228, y: 126, tag: '仅 1 键' }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bg', highlight: 'warn' },
          { fromId: 'bp', slot: 1, toId: 'bs' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 92, y: 186, fromId: 'bg', slot: 0, underflow: true },
          { id: 'btl', label: 'l', x: 200, y: 186, fromId: 'bs', slot: 0 },
          { id: 'btr', label: 'r', x: 256, y: 186, fromId: 'bs', slot: 1 }
        ]
      },
      {
        title: '步骤 2 / 2：兄 s 染红，整棵子树黑高减 1 向上传递',
        pptBadge: 'PPT：合并并向上回溯（零旋转）',
        clrsBadge: 'CLRS Case 2：双黑上移至 p',
        rbAction: '将右兄 s 染红，使 p 左右两路黑高重新相等（但均比原来少 1）！双黑标记移交至 p，继续向上修复（若 p 为根则全树黑高 -1 结束）。',
        b234Action: '父键 p 下移与右兄 [s] 合并为 3-节点 [p | s]，原父节点位置变空，下溢向上层传播（若原为根则直接降高 1 层）。',
        rbNodes: [
          { id: 'p', label: 'p', x: 152, y: 56, color: 'B', doubleBlack: true, tag: '双黑上移', tagDx: -52, tagDy: -6 },
          { id: 's', label: 's', x: 220, y: 114, color: 'R', highlight: 'accent', tag: '染红', tagDx: 34, tagDy: 2 }
        ],
        rbEdges: [
          { from: 'p', to: 's', highlight: 'accent' }
        ],
        rbSubtrees: [
          { id: 'g', label: 'g', x: 84, y: 128, parentId: 'p' },
          { id: 'l', label: 'l', x: 184, y: 180, parentId: 's' },
          { id: 'r', label: 'r', x: 256, y: 180, parentId: 's' }
        ],
        rbGroups: [
          { cx: 186, cy: 86, rx: 66, ry: 44, rotate: 38, label: '合并成 3-Node', labelX: 224, labelY: 24 }
        ],
        b234Nodes: [
          { id: 'bp', keys: [{ text: '空', highlight: 'warn' }], x: 160, y: 46, underflow: true, tag: '下溢上移' },
          { id: 'bps', keys: [{ text: 'p', highlight: 'accent' }, { text: 's', highlight: 'accent' }], x: 160, y: 122, tag: '合并为 3-Node' }
        ],
        b234Edges: [
          { fromId: 'bp', slot: 0, toId: 'bps', highlight: 'accent' }
        ],
        b234Subtrees: [
          { id: 'btg', label: 'g', x: 88, y: 186, fromId: 'bps', slot: 0 },
          { id: 'btl', label: 'l', x: 160, y: 186, fromId: 'bps', slot: 1 },
          { id: 'btr', label: 'r', x: 232, y: 186, fromId: 'bps', slot: 2 }
        ]
      }
    ]
  }
]
