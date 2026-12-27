// 第 04 讲（二叉树、BST 与 AVL 树）交互组件纯逻辑库
// 严格遵循本课考试口径：height(NULL) = 0，单结点高度 = 1，BF = rightHeight - leftHeight

export type RotationScenarioKey = 'LL' | 'RR' | 'LR' | 'RL' | 'DEL_F0'
export type SubBf = -1 | 0 | 1
export type NodeTone = 'normal' | 'warn' | 'accent' | 'ok'
export type EdgeStyle = 'normal' | 'cut' | 'new' | 'accent'

export interface SceneNode {
  id: string
  label: string
  bf: string
  x: number
  y: number
  tone: NodeTone
  role?: string
}

export interface SceneSubtree {
  id: string
  label: string
  heightLabel: string
  x: number
  y: number
  hPx: number
  tone: 'prin' | 'accent' | 'ok' | 'warn'
}

export interface SceneEdge {
  fromX: number
  fromY: number
  toX: number
  toY: number
  style: EdgeStyle
}

export interface SceneCurvedArrow {
  d: string
  label?: string
  lx?: number
  ly?: number
}

export interface BfRow {
  node: string
  before: string
  after: string
  note: string
}

export interface RotationStep {
  title: string
  desc: string
  rotateType: string
  newRoot: string
  heightChange: string
  propagate: string
  nodes: SceneNode[]
  subtrees: SceneSubtree[]
  edges: SceneEdge[]
  arrows?: SceneCurvedArrow[]
  bfTable: BfRow[]
  errata?: string
}

export interface ScenarioMeta {
  key: RotationScenarioKey
  label: string
  short: string
  hasSubBf: boolean
}

export const SCENARIO_METAS: ScenarioMeta[] = [
  { key: 'LL', label: 'LL 型 · 右单旋', short: 'LL 右单旋', hasSubBf: false },
  { key: 'RR', label: 'RR 型 · 左单旋', short: 'RR 左单旋', hasSubBf: false },
  { key: 'LR', label: 'LR 型 · 左右双旋', short: 'LR 左右双旋', hasSubBf: true },
  { key: 'RL', label: 'RL 型 · 右左双旋', short: 'RL 右左双旋', hasSubBf: true },
  { key: 'DEL_F0', label: '删除特有 · F→BF=0', short: '删除 F→BF=0', hasSubBf: false }
]

const NODE_R = 20

function linkNodeToNode(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: EdgeStyle = 'normal'
): SceneEdge {
  const dx = x2 - x1
  const dy = y2 - y1
  const dist = Math.hypot(dx, dy) || 1
  return {
    fromX: x1 + (dx / dist) * NODE_R,
    fromY: y1 + (dy / dist) * NODE_R,
    toX: x2 - (dx / dist) * NODE_R,
    toY: y2 - (dy / dist) * NODE_R,
    style
  }
}

function linkNodeToSub(
  x1: number,
  y1: number,
  sx: number,
  sy: number,
  style: EdgeStyle = 'normal'
): SceneEdge {
  const dx = sx - x1
  const dy = sy - y1
  const dist = Math.hypot(dx, dy) || 1
  return {
    fromX: x1 + (dx / dist) * NODE_R,
    fromY: y1 + (dy / dist) * NODE_R,
    toX: sx,
    toY: sy,
    style
  }
}

function fmtBf(v: number): string {
  return v > 0 ? `+${v}` : `${v}`
}

/** 生成五大经典旋转场景的逐步状态（画布 viewBox: 0 0 640 270） */
export function buildRotationSteps(key: RotationScenarioKey, dBf: SubBf = 0): RotationStep[] {
  if (key === 'RR') {
    // 严格对齐《AVL树的旋转》P4：B(BF=+2), A(h), F(BF=+1), D(h), G(h+1)
    const table: BfRow[] = [
      { node: 'B', before: '+2', after: '0', note: '左 A(h)、右 D(h)，rh − lh = 0' },
      { node: 'F', before: '+1', after: '0', note: '左 B(h+1)、右 G(h+1)，rh − lh = 0' }
    ]
    return [
      {
        title: '第 1 步 · 失衡定位与相对高度反推',
        desc: '结点 B 的右子树比左子树高 2（B→BF = +2），且右孩子 F 同样偏右（F→BF = +1，与 B 同号呈 RR 直线）。设 A 高度为 h，仅凭 BF 即可推出 F 高度 h+2、D 高度 h、G 高度 h+1，局部总高 h+3。',
        rotateType: 'RR 型 · 待左单旋',
        newRoot: 'B（失衡）',
        heightChange: '当前 h+3',
        propagate: '触发左单旋',
        nodes: [
          { id: 'B', label: 'B', bf: '+2', x: 260, y: 48, tone: 'warn', role: '失衡根' },
          { id: 'F', label: 'F', bf: '+1', x: 380, y: 108, tone: 'accent', role: '高侧子根' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 165, y: 112, hPx: 72, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h', x: 300, y: 170, hPx: 72, tone: 'prin' },
          { id: 'G', label: 'G', heightLabel: 'h+1', x: 465, y: 158, hPx: 92, tone: 'accent' }
        ],
        edges: [
          linkNodeToSub(260, 48, 165, 112, 'normal'),
          linkNodeToNode(260, 48, 380, 108, 'accent'),
          linkNodeToSub(380, 108, 300, 170, 'normal'),
          linkNodeToSub(380, 108, 465, 158, 'accent')
        ],
        bfTable: table
      },
      {
        title: '第 2 步 · 断开中缝子树 D，准备左单旋',
        desc: '以 B 为旋转轴执行左单旋 RotateLeft(B)：先断开 F→left 指向子树 D 的旧边，将 D 准备过继为 B 的新右孩子；同时把 B 下沉至 F 的左孩子位置，F 向上提升为局部新根。',
        rotateType: '左单旋进行中',
        newRoot: 'F 上升 / B 下沉',
        heightChange: 'h+3 → h+2',
        propagate: '重挂指针中',
        nodes: [
          { id: 'B', label: 'B', bf: '+2', x: 260, y: 48, tone: 'warn', role: '下沉为 F.left' },
          { id: 'F', label: 'F', bf: '+1', x: 380, y: 108, tone: 'accent', role: '升为新根' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 165, y: 112, hPx: 72, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h', x: 300, y: 170, hPx: 72, tone: 'warn' },
          { id: 'G', label: 'G', heightLabel: 'h+1', x: 465, y: 158, hPx: 92, tone: 'prin' }
        ],
        edges: [
          linkNodeToSub(260, 48, 165, 112, 'normal'),
          linkNodeToNode(260, 48, 380, 108, 'cut'),
          linkNodeToSub(380, 108, 300, 170, 'cut'),
          linkNodeToSub(380, 108, 465, 158, 'normal')
        ],
        arrows: [
          { d: 'M 366 86 Q 332 34 286 42', label: 'F 升根', lx: 344, ly: 32 },
          { d: 'M 288 164 Q 246 130 256 76', label: 'D→B.right', lx: 222, ly: 154 }
        ],
        bfTable: table
      },
      {
        title: '第 3 步 · 左单旋完成，刷新 BF 与高度',
        desc: '新结构保持中序 A < B < D < F < G 不变。B 的左右子树 A、D 高度均为 h，故 B→BF = 0、高 h+1；F 的左右子树 B、G 高度均为 h+1，故 F→BF = 0。整棵子树高度降为 h+2（降 1）：插入时恢复原高即终止，删除时高度变矮仍需继续向上回溯！',
        rotateType: '左单旋完成',
        newRoot: 'F（BF = 0）',
        heightChange: 'h+3 → h+2（降 1）',
        propagate: '插入终止 / 删除继续向上',
        nodes: [
          { id: 'F', label: 'F', bf: '0', x: 350, y: 48, tone: 'ok', role: '新局部根' },
          { id: 'B', label: 'B', bf: '0', x: 245, y: 112, tone: 'ok', role: '新左子' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 165, y: 170, hPx: 72, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h', x: 325, y: 170, hPx: 72, tone: 'ok' },
          { id: 'G', label: 'G', heightLabel: 'h+1', x: 455, y: 118, hPx: 92, tone: 'prin' }
        ],
        edges: [
          linkNodeToNode(350, 48, 245, 112, 'new'),
          linkNodeToSub(350, 48, 455, 118, 'normal'),
          linkNodeToSub(245, 112, 165, 170, 'normal'),
          linkNodeToSub(245, 112, 325, 170, 'new')
        ],
        bfTable: table
      }
    ]
  }

  if (key === 'LL') {
    // RR 的完全镜像：B(BF=-2), F(BF=-1), A(h+1), D(h), G(h)
    const table: BfRow[] = [
      { node: 'B', before: '-2', after: '0', note: '左 D(h)、右 G(h)，rh − lh = 0' },
      { node: 'F', before: '-1', after: '0', note: '左 A(h+1)、右 B(h+1)，rh − lh = 0' }
    ]
    return [
      {
        title: '第 1 步 · 失衡定位与相对高度反推',
        desc: '结点 B 的左子树比右子树高 2（B→BF = -2），且左孩子 F 同样偏左（F→BF = -1，呈 LL 直线）。设 G 高度为 h，可推出 F 高 h+2、A 高 h+1、D 高 h，整棵子树高 h+3。',
        rotateType: 'LL 型 · 待右单旋',
        newRoot: 'B（失衡）',
        heightChange: '当前 h+3',
        propagate: '触发右单旋',
        nodes: [
          { id: 'B', label: 'B', bf: '-2', x: 380, y: 48, tone: 'warn', role: '失衡根' },
          { id: 'F', label: 'F', bf: '-1', x: 260, y: 108, tone: 'accent', role: '高侧子根' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h+1', x: 175, y: 158, hPx: 92, tone: 'accent' },
          { id: 'D', label: 'D', heightLabel: 'h', x: 340, y: 170, hPx: 72, tone: 'prin' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 475, y: 112, hPx: 72, tone: 'prin' }
        ],
        edges: [
          linkNodeToNode(380, 48, 260, 108, 'accent'),
          linkNodeToSub(380, 48, 475, 112, 'normal'),
          linkNodeToSub(260, 108, 175, 158, 'accent'),
          linkNodeToSub(260, 108, 340, 170, 'normal')
        ],
        bfTable: table
      },
      {
        title: '第 2 步 · 断开中缝子树 D，准备右单旋',
        desc: '以 B 为旋转轴执行右单旋 RotateRight(B)：断开 F→right 指向子树 D 的边，将 D 准备过继给 B→left；同时 B 下沉为 F 的右孩子，F 提升为局部新根。',
        rotateType: '右单旋进行中',
        newRoot: 'F 上升 / B 下沉',
        heightChange: 'h+3 → h+2',
        propagate: '重挂指针中',
        nodes: [
          { id: 'B', label: 'B', bf: '-2', x: 380, y: 48, tone: 'warn', role: '下沉为 F.right' },
          { id: 'F', label: 'F', bf: '-1', x: 260, y: 108, tone: 'accent', role: '升为新根' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h+1', x: 175, y: 158, hPx: 92, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h', x: 340, y: 170, hPx: 72, tone: 'warn' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 475, y: 112, hPx: 72, tone: 'prin' }
        ],
        edges: [
          linkNodeToNode(380, 48, 260, 108, 'cut'),
          linkNodeToSub(380, 48, 475, 112, 'normal'),
          linkNodeToSub(260, 108, 175, 158, 'normal'),
          linkNodeToSub(260, 108, 340, 170, 'cut')
        ],
        arrows: [
          { d: 'M 274 86 Q 308 34 354 42', label: 'F 升根', lx: 296, ly: 32 },
          { d: 'M 352 164 Q 394 130 384 76', label: 'D→B.left', lx: 416, ly: 154 }
        ],
        bfTable: table
      },
      {
        title: '第 3 步 · 右单旋完成，刷新 BF 与高度',
        desc: '中序仍保持 A < F < D < B < G。B 的两子树 D、G 高度均为 h，故 B→BF = 0、高 h+1；F 的两子树 A、B 高度均为 h+1，故 F→BF = 0。新树总高 h+2（降 1）：插入时恰恢复原高并终止，删除时因变矮仍需继续向上检查祖先。',
        rotateType: '右单旋完成',
        newRoot: 'F（BF = 0）',
        heightChange: 'h+3 → h+2（降 1）',
        propagate: '插入终止 / 删除继续向上',
        nodes: [
          { id: 'F', label: 'F', bf: '0', x: 290, y: 48, tone: 'ok', role: '新局部根' },
          { id: 'B', label: 'B', bf: '0', x: 395, y: 112, tone: 'ok', role: '新右子' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h+1', x: 185, y: 118, hPx: 92, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h', x: 315, y: 170, hPx: 72, tone: 'ok' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 475, y: 170, hPx: 72, tone: 'prin' }
        ],
        edges: [
          linkNodeToSub(290, 48, 185, 118, 'normal'),
          linkNodeToNode(290, 48, 395, 112, 'new'),
          linkNodeToSub(395, 112, 315, 170, 'new'),
          linkNodeToSub(395, 112, 475, 170, 'normal')
        ],
        bfTable: table
      }
    ]
  }

  if (key === 'DEL_F0') {
    // 严格对齐《AVL树的旋转》P6：B(BF=+2), A(h), F(BF=0), D(h+1), G(h+1)
    const table: BfRow[] = [
      { node: 'B', before: '+2', after: '+1', note: '左 A(h)、右 D(h+1)，rh − lh = +1（高 h+2）' },
      { node: 'F', before: '0', after: '-1', note: '左 B(h+2)、右 G(h+1)，rh − lh = -1（高 h+3）' }
    ]
    const errata =
      '勘误提醒：《AVL 树的旋转》课件 P6 右侧旋转后示意图中，结点 B 与 F 的圆圈内因模板残留误标为 0；该页正文结论明确写出正确值：B→BF = +1，F→BF = -1，新树高度仍为 h+3。'
    return [
      {
        title: '第 1 步 · 删除引发 B→BF = +2 且 F→BF = 0',
        desc: '原树 B→BF = +1（A 高 h+1，F 高 h+2 且左右子 D、G 等高为 h+1，故 F→BF = 0）。在左子树 A 中删除结点使 A 变矮为 h，导致 B→BF 变为 +2。注意：F→BF = 0 绝不会在插入时出现，因为插入使 F 增高前 F 必已偏斜。',
        rotateType: '删除特有 · F→BF = 0',
        newRoot: 'B（失衡）',
        heightChange: '当前 h+3（原 h+3）',
        propagate: '触发左单旋',
        nodes: [
          { id: 'B', label: 'B', bf: '+2', x: 255, y: 48, tone: 'warn', role: '失衡根' },
          { id: 'F', label: 'F', bf: '0', x: 380, y: 108, tone: 'accent', role: '等高右子' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h (降1)', x: 160, y: 114, hPx: 68, tone: 'warn' },
          { id: 'D', label: 'D', heightLabel: 'h+1', x: 300, y: 162, hPx: 88, tone: 'accent' },
          { id: 'G', label: 'G', heightLabel: 'h+1', x: 465, y: 162, hPx: 88, tone: 'prin' }
        ],
        edges: [
          linkNodeToSub(255, 48, 160, 114, 'normal'),
          linkNodeToNode(255, 48, 380, 108, 'accent'),
          linkNodeToSub(380, 108, 300, 162, 'accent'),
          linkNodeToSub(380, 108, 465, 162, 'normal')
        ],
        bfTable: table,
        errata
      },
      {
        title: '第 2 步 · 同样只需左单旋（不可误用双旋）',
        desc: '以 B 为轴执行左单旋 RotateLeft(B)：将高为 h+1 的中缝子树 D 从 F→left 改挂至 B→right，F 升为局部新根，B 下沉为 F→left。若误用双旋反而会破坏高度平衡。',
        rotateType: '左单旋进行中',
        newRoot: 'F 上升 / B 下沉',
        heightChange: '保持 h+3 不变',
        propagate: '重挂指针中',
        nodes: [
          { id: 'B', label: 'B', bf: '+2', x: 255, y: 48, tone: 'warn', role: '下沉为 F.left' },
          { id: 'F', label: 'F', bf: '0', x: 380, y: 108, tone: 'accent', role: '升为新根' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 160, y: 114, hPx: 68, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h+1', x: 300, y: 162, hPx: 88, tone: 'warn' },
          { id: 'G', label: 'G', heightLabel: 'h+1', x: 465, y: 162, hPx: 88, tone: 'prin' }
        ],
        edges: [
          linkNodeToSub(255, 48, 160, 114, 'normal'),
          linkNodeToNode(255, 48, 380, 108, 'cut'),
          linkNodeToSub(380, 108, 300, 162, 'cut'),
          linkNodeToSub(380, 108, 465, 162, 'normal')
        ],
        arrows: [
          { d: 'M 366 86 Q 332 34 282 42', label: 'F 升根', lx: 340, ly: 32 },
          { d: 'M 288 156 Q 246 124 252 74', label: 'D(h+1)→B.right', lx: 210, ly: 146 }
        ],
        bfTable: table,
        errata
      },
      {
        title: '第 3 步 · 旋转完成：高度不变，删除回溯立即终止！',
        desc: '旋转后 B 左子 A 高 h、右子 D 高 h+1，故 B→BF = +1 且 B 高 h+2；新根 F 左子 B 高 h+2、右子 G 高 h+1，故 F→BF = -1 且整树高度仍为 h+3！既然局部高度相对删除前完全没变，上方所有祖先 BF 均不受影响，删除回溯立刻停止（也是 HW3 自顶向下安全点条件 B 的直接来源）。',
        rotateType: '左单旋完成（删除早停）',
        newRoot: 'F（BF = -1）',
        heightChange: 'h+3 → h+3（高度不变！）',
        propagate: '删除回溯立即终止',
        nodes: [
          { id: 'F', label: 'F', bf: '-1', x: 355, y: 46, tone: 'ok', role: '新局部根' },
          { id: 'B', label: 'B', bf: '+1', x: 245, y: 108, tone: 'ok', role: '新左子' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 165, y: 174, hPx: 66, tone: 'prin' },
          { id: 'D', label: 'D', heightLabel: 'h+1', x: 325, y: 160, hPx: 86, tone: 'ok' },
          { id: 'G', label: 'G', heightLabel: 'h+1', x: 465, y: 118, hPx: 86, tone: 'prin' }
        ],
        edges: [
          linkNodeToNode(355, 46, 245, 108, 'new'),
          linkNodeToSub(355, 46, 465, 118, 'normal'),
          linkNodeToSub(245, 108, 165, 174, 'normal'),
          linkNodeToSub(245, 108, 325, 160, 'new')
        ],
        bfTable: table,
        errata
      }
    ]
  }

  if (key === 'RL') {
    // 严格对齐《AVL树的旋转》P8：B(BF=+2), A(h), F(BF=-1), D(dBf, 高 h+1), C, E, G(h)
    const cH = dBf === 1 ? 'h-1' : 'h'
    const eH = dBf === -1 ? 'h-1' : 'h'
    const cPx = dBf === 1 ? 52 : 68
    const ePx = dBf === -1 ? 52 : 68
    const finalB = dBf === 1 ? -1 : 0
    const finalF = dBf === -1 ? 1 : 0
    const table: BfRow[] = [
      { node: 'D', before: fmtBf(dBf), after: '0', note: '新根：左 B(h+1)、右 F(h+1)' },
      {
        node: 'B',
        before: '+2',
        after: fmtBf(finalB),
        note: `左 A(h)、右 C(${cH})，rh − lh = ${fmtBf(finalB)}`
      },
      {
        node: 'F',
        before: '-1',
        after: fmtBf(finalF),
        note: `左 E(${eH})、右 G(h)，rh − lh = ${fmtBf(finalF)}`
      }
    ]
    return [
      {
        title: '第 1 步 · 异号折线失衡定位（RL 型）',
        desc: `B→BF = +2 而右子 F→BF = -1（两者异号，呈右左折线），直接对 B 左旋会把过高的内侧子树 D 整棵挂到 B 右边导致新失衡，因此必须拆开 D 的两棵子树 C(${cH}) 与 E(${eH})，执行右-左双旋。当前设定原 D→BF = ${fmtBf(dBf)}。`,
        rotateType: 'RL 型 · 待右左双旋',
        newRoot: 'B（失衡）',
        heightChange: '当前 h+3',
        propagate: '触发右左双旋',
        nodes: [
          { id: 'B', label: 'B', bf: '+2', x: 225, y: 42, tone: 'warn', role: '失衡根' },
          { id: 'F', label: 'F', bf: '-1', x: 420, y: 88, tone: 'accent', role: '右孩子' },
          { id: 'D', label: 'D', bf: fmtBf(dBf), x: 335, y: 146, tone: 'accent', role: '内侧孙子' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 108, hPx: 72, tone: 'prin' },
          { id: 'C', label: 'C', heightLabel: cH, x: 280, y: 196, hPx: cPx, tone: 'accent' },
          { id: 'E', label: 'E', heightLabel: eH, x: 390, y: 196, hPx: ePx, tone: 'accent' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 150, hPx: 72, tone: 'prin' }
        ],
        edges: [
          linkNodeToSub(225, 42, 135, 108, 'normal'),
          linkNodeToNode(225, 42, 420, 88, 'accent'),
          linkNodeToNode(420, 88, 335, 146, 'accent'),
          linkNodeToSub(420, 88, 505, 150, 'normal'),
          linkNodeToSub(335, 146, 280, 196, 'normal'),
          linkNodeToSub(335, 146, 390, 196, 'normal')
        ],
        bfTable: table
      },
      {
        title: '第 2 步 · 第一旋：对 F 执行右单旋（拉直为 RR 形态）',
        desc: `先围绕右孩子 F 执行右单旋 RotateRight(F)：D 升至 B→right，F 下沉为 D→right，同时 D 原右子树 E(${eH}) 过继给 F→left。此时 B − D − F 排成一条向右倾斜的直线。`,
        rotateType: '第 1 旋 · RotateRight(F)',
        newRoot: 'B（待左旋）',
        heightChange: '过渡态（已拉直）',
        propagate: '接着对 B 左旋',
        nodes: [
          { id: 'B', label: 'B', bf: '+2', x: 205, y: 42, tone: 'warn' },
          { id: 'D', label: 'D', bf: '...', x: 325, y: 92, tone: 'accent', role: '上升至 B.right' },
          { id: 'F', label: 'F', bf: '...', x: 435, y: 146, tone: 'normal', role: '下沉至 D.right' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 120, y: 108, hPx: 72, tone: 'prin' },
          { id: 'C', label: 'C', heightLabel: cH, x: 260, y: 158, hPx: cPx, tone: 'warn' },
          { id: 'E', label: 'E', heightLabel: eH, x: 380, y: 198, hPx: ePx, tone: 'ok' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 194, hPx: 68, tone: 'prin' }
        ],
        edges: [
          linkNodeToSub(205, 42, 120, 108, 'normal'),
          linkNodeToNode(205, 42, 325, 92, 'new'),
          linkNodeToSub(325, 92, 260, 158, 'cut'),
          linkNodeToNode(325, 92, 435, 146, 'new'),
          linkNodeToSub(435, 146, 380, 198, 'new'),
          linkNodeToSub(435, 146, 505, 194, 'normal')
        ],
        arrows: [{ d: 'M 310 72 Q 272 24 232 36', label: '下一步对 B 左旋', lx: 292, ly: 24 }],
        bfTable: table
      },
      {
        title: '第 3 步 · 第二旋：对 B 执行左单旋（D 升为总根）',
        desc: `再围绕 B 执行左单旋 RotateLeft(B)：内侧孙子 D 越过 B 升为新的局部根，B 下沉为 D→left，原挂在 D→left 的子树 C(${cH}) 过继给 B→right。四棵子树从左到右严格保持中序 A < B < C < D < E < F < G。`,
        rotateType: '第 2 旋 · RotateLeft(B)',
        newRoot: 'D 升为总根',
        heightChange: 'h+3 → h+2（降 1）',
        propagate: '准备刷新 BF',
        nodes: [
          { id: 'D', label: 'D', bf: '0', x: 320, y: 46, tone: 'ok', role: '新局部根' },
          { id: 'B', label: 'B', bf: '?', x: 205, y: 112, tone: 'accent', role: '新左子' },
          { id: 'F', label: 'F', bf: '?', x: 435, y: 112, tone: 'accent', role: '新右子' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 174, hPx: 72, tone: 'prin' },
          { id: 'C', label: 'C', heightLabel: cH, x: 265, y: 174, hPx: cPx, tone: 'ok' },
          { id: 'E', label: 'E', heightLabel: eH, x: 375, y: 174, hPx: ePx, tone: 'ok' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 174, hPx: 72, tone: 'prin' }
        ],
        edges: [
          linkNodeToNode(320, 46, 205, 112, 'new'),
          linkNodeToNode(320, 46, 435, 112, 'new'),
          linkNodeToSub(205, 112, 135, 174, 'normal'),
          linkNodeToSub(205, 112, 265, 174, 'new'),
          linkNodeToSub(435, 112, 375, 174, 'new'),
          linkNodeToSub(435, 112, 505, 174, 'normal')
        ],
        bfTable: table
      },
      {
        title: `第 4 步 · 按原 D→BF = ${fmtBf(dBf)} 精确刷新平衡因子`,
        desc: `因为 C(${cH}) 与 E(${eH}) 均不高于 h，所以 B 与 F 的新高度都是 h+1，故 D→BF = 0 且整棵局部树高度从 h+3 降为 h+2（降 1）。按原 D→BF = ${fmtBf(dBf)} 得最终值：B→BF = ${fmtBf(finalB)}，F→BF = ${fmtBf(finalF)}（可在上方切换 D 原 BF 验证三种分支！）。`,
        rotateType: '右左双旋完成',
        newRoot: 'D（BF = 0）',
        heightChange: 'h+3 → h+2（降 1）',
        propagate: '插入终止 / 删除继续向上',
        nodes: [
          { id: 'D', label: 'D', bf: '0', x: 320, y: 46, tone: 'ok', role: '新局部根' },
          { id: 'B', label: 'B', bf: fmtBf(finalB), x: 205, y: 112, tone: 'ok' },
          { id: 'F', label: 'F', bf: fmtBf(finalF), x: 435, y: 112, tone: 'ok' }
        ],
        subtrees: [
          { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 174, hPx: 72, tone: 'prin' },
          { id: 'C', label: 'C', heightLabel: cH, x: 265, y: 174, hPx: cPx, tone: 'prin' },
          { id: 'E', label: 'E', heightLabel: eH, x: 375, y: 174, hPx: ePx, tone: 'prin' },
          { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 174, hPx: 72, tone: 'prin' }
        ],
        edges: [
          linkNodeToNode(320, 46, 205, 112, 'normal'),
          linkNodeToNode(320, 46, 435, 112, 'normal'),
          linkNodeToSub(205, 112, 135, 174, 'normal'),
          linkNodeToSub(205, 112, 265, 174, 'normal'),
          linkNodeToSub(435, 112, 375, 174, 'normal'),
          linkNodeToSub(435, 112, 505, 174, 'normal')
        ],
        bfTable: table
      }
    ]
  }

  // LR（RL 的镜像）：B(BF=-2), F(BF=+1), A(h), D(dBf, 高 h+1), C, E, G(h)
  const cH = dBf === 1 ? 'h-1' : 'h'
  const eH = dBf === -1 ? 'h-1' : 'h'
  const cPx = dBf === 1 ? 52 : 68
  const ePx = dBf === -1 ? 52 : 68
  const finalF = dBf === 1 ? -1 : 0
  const finalB = dBf === -1 ? 1 : 0
  const table: BfRow[] = [
    { node: 'D', before: fmtBf(dBf), after: '0', note: '新根：左 F(h+1)、右 B(h+1)' },
    {
      node: 'F',
      before: '+1',
      after: fmtBf(finalF),
      note: `左 A(h)、右 C(${cH})，rh − lh = ${fmtBf(finalF)}`
    },
    {
      node: 'B',
      before: '-2',
      after: fmtBf(finalB),
      note: `左 E(${eH})、右 G(h)，rh − lh = ${fmtBf(finalB)}`
    }
  ]
  return [
    {
      title: '第 1 步 · 异号折线失衡定位（LR 型）',
      desc: `B→BF = -2 而左子 F→BF = +1（两者异号，呈左右折线）。不能直接对 B 右旋，必须先拆开内侧孙子 D（当前设定原 D→BF = ${fmtBf(dBf)}）的两棵子树 C(${cH}) 与 E(${eH})，执行左-右双旋。`,
      rotateType: 'LR 型 · 待左右双旋',
      newRoot: 'B（失衡）',
      heightChange: '当前 h+3',
      propagate: '触发左右双旋',
      nodes: [
        { id: 'B', label: 'B', bf: '-2', x: 415, y: 42, tone: 'warn', role: '失衡根' },
        { id: 'F', label: 'F', bf: '+1', x: 220, y: 88, tone: 'accent', role: '左孩子' },
        { id: 'D', label: 'D', bf: fmtBf(dBf), x: 305, y: 146, tone: 'accent', role: '内侧孙子' }
      ],
      subtrees: [
        { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 150, hPx: 72, tone: 'prin' },
        { id: 'C', label: 'C', heightLabel: cH, x: 250, y: 196, hPx: cPx, tone: 'accent' },
        { id: 'E', label: 'E', heightLabel: eH, x: 360, y: 196, hPx: ePx, tone: 'accent' },
        { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 108, hPx: 72, tone: 'prin' }
      ],
      edges: [
        linkNodeToNode(415, 42, 220, 88, 'accent'),
        linkNodeToSub(415, 42, 505, 108, 'normal'),
        linkNodeToSub(220, 88, 135, 150, 'normal'),
        linkNodeToNode(220, 88, 305, 146, 'accent'),
        linkNodeToSub(305, 146, 250, 196, 'normal'),
        linkNodeToSub(305, 146, 360, 196, 'normal')
      ],
      bfTable: table
    },
    {
      title: '第 2 步 · 第一旋：对 F 执行左单旋（拉直为 LL 形态）',
      desc: `先围绕左孩子 F 执行左单旋 RotateLeft(F)：D 升至 B→left，F 下沉为 D→left，同时 D 原左子树 C(${cH}) 过继给 F→right。此时 F − D − B 拉直为向左倾斜的 LL 直线。`,
      rotateType: '第 1 旋 · RotateLeft(F)',
      newRoot: 'B（待右旋）',
      heightChange: '过渡态（已拉直）',
      propagate: '接着对 B 右旋',
      nodes: [
        { id: 'B', label: 'B', bf: '-2', x: 435, y: 42, tone: 'warn' },
        { id: 'D', label: 'D', bf: '...', x: 315, y: 92, tone: 'accent', role: '上升至 B.left' },
        { id: 'F', label: 'F', bf: '...', x: 205, y: 146, tone: 'normal', role: '下沉至 D.left' }
      ],
      subtrees: [
        { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 194, hPx: 68, tone: 'prin' },
        { id: 'C', label: 'C', heightLabel: cH, x: 260, y: 198, hPx: cPx, tone: 'ok' },
        { id: 'E', label: 'E', heightLabel: eH, x: 380, y: 158, hPx: ePx, tone: 'warn' },
        { id: 'G', label: 'G', heightLabel: 'h', x: 520, y: 108, hPx: 72, tone: 'prin' }
      ],
      edges: [
        linkNodeToNode(435, 42, 315, 92, 'new'),
        linkNodeToSub(435, 42, 520, 108, 'normal'),
        linkNodeToNode(315, 92, 205, 146, 'new'),
        linkNodeToSub(315, 92, 380, 158, 'cut'),
        linkNodeToSub(205, 146, 135, 194, 'normal'),
        linkNodeToSub(205, 146, 260, 198, 'new')
      ],
      arrows: [{ d: 'M 330 72 Q 368 24 408 36', label: '下一步对 B 右旋', lx: 348, ly: 24 }],
      bfTable: table
    },
    {
      title: '第 3 步 · 第二旋：对 B 执行右单旋（D 升为总根）',
      desc: `再围绕 B 执行右单旋 RotateRight(B)：内侧孙子 D 升为新的局部根，B 下沉为 D→right，原挂在 D→right 的子树 E(${eH}) 过继给 B→left。中序始终严格保持 A < F < C < D < E < B < G。`,
      rotateType: '第 2 旋 · RotateRight(B)',
      newRoot: 'D 升为总根',
      heightChange: 'h+3 → h+2（降 1）',
      propagate: '准备刷新 BF',
      nodes: [
        { id: 'D', label: 'D', bf: '0', x: 320, y: 46, tone: 'ok', role: '新局部根' },
        { id: 'F', label: 'F', bf: '?', x: 205, y: 112, tone: 'accent', role: '新左子' },
        { id: 'B', label: 'B', bf: '?', x: 435, y: 112, tone: 'accent', role: '新右子' }
      ],
      subtrees: [
        { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 174, hPx: 72, tone: 'prin' },
        { id: 'C', label: 'C', heightLabel: cH, x: 265, y: 174, hPx: cPx, tone: 'ok' },
        { id: 'E', label: 'E', heightLabel: eH, x: 375, y: 174, hPx: ePx, tone: 'ok' },
        { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 174, hPx: 72, tone: 'prin' }
      ],
      edges: [
        linkNodeToNode(320, 46, 205, 112, 'new'),
        linkNodeToNode(320, 46, 435, 112, 'new'),
        linkNodeToSub(205, 112, 135, 174, 'normal'),
        linkNodeToSub(205, 112, 265, 174, 'new'),
        linkNodeToSub(435, 112, 375, 174, 'new'),
        linkNodeToSub(435, 112, 505, 174, 'normal')
      ],
      bfTable: table
    },
    {
      title: `第 4 步 · 按原 D→BF = ${fmtBf(dBf)} 精确刷新平衡因子`,
      desc: `因为 C(${cH}) 与 E(${eH}) 均不高于 h，所以 F 与 B 的新高度都是 h+1，故 D→BF = 0 且整棵子树总高由 h+3 降为 h+2（降 1）。按原 D→BF = ${fmtBf(dBf)} 得出最终值：F→BF = ${fmtBf(finalF)}，B→BF = ${fmtBf(finalB)}。`,
      rotateType: '左右双旋完成',
      newRoot: 'D（BF = 0）',
      heightChange: 'h+3 → h+2（降 1）',
      propagate: '插入终止 / 删除继续向上',
      nodes: [
        { id: 'D', label: 'D', bf: '0', x: 320, y: 46, tone: 'ok', role: '新局部根' },
        { id: 'F', label: 'F', bf: fmtBf(finalF), x: 205, y: 112, tone: 'ok' },
        { id: 'B', label: 'B', bf: fmtBf(finalB), x: 435, y: 112, tone: 'ok' }
      ],
      subtrees: [
        { id: 'A', label: 'A', heightLabel: 'h', x: 135, y: 174, hPx: 72, tone: 'prin' },
        { id: 'C', label: 'C', heightLabel: cH, x: 265, y: 174, hPx: cPx, tone: 'prin' },
        { id: 'E', label: 'E', heightLabel: eH, x: 375, y: 174, hPx: ePx, tone: 'prin' },
        { id: 'G', label: 'G', heightLabel: 'h', x: 505, y: 174, hPx: 72, tone: 'prin' }
      ],
      edges: [
        linkNodeToNode(320, 46, 205, 112, 'normal'),
        linkNodeToNode(320, 46, 435, 112, 'normal'),
        linkNodeToSub(205, 112, 135, 174, 'normal'),
        linkNodeToSub(205, 112, 265, 174, 'normal'),
        linkNodeToSub(435, 112, 375, 174, 'normal'),
        linkNodeToSub(435, 112, 505, 174, 'normal')
      ],
      bfTable: table
    }
  ]
}

// ============================================================
// 引擎 B：小规模键序列逐步插入与自动旋转仿真器（BF = rh - lh）
// ============================================================

interface AvlNode {
  key: number
  left: AvlNode | null
  right: AvlNode | null
  height: number
  bf: number
}

export interface LayoutNode {
  key: number
  bf: number
  height: number
  x: number
  y: number
  tone: NodeTone
}

export interface LayoutEdge {
  x1: number
  y1: number
  x2: number
  y2: number
  highlight: boolean
}

export interface InsertFrame {
  phase: 'init' | 'insert' | 'rotate'
  insertedKey: number | null
  insertedCount: number
  totalRotations: number
  rotationKind: 'NONE' | 'LL' | 'RR' | 'LR' | 'RL'
  pivotKey: number | null
  message: string
  nodes: LayoutNode[]
  edges: LayoutEdge[]
  height: number
  nodeCount: number
  parenForm: string
}

export interface PresetSeq {
  id: string
  name: string
  keys: number[]
  hint: string
}

export const PRESET_SEQS: PresetSeq[] = [
  {
    id: 'slide9',
    name: '课件经典 9 键（含全部 4 种旋转）',
    keys: [16, 3, 7, 11, 9, 26, 18, 14, 15],
    hint: '《Chapter 7》P39–41 完整建树序列，依次触发 LR → LL → RR → RL → LR'
  },
  {
    id: 'asc7',
    name: '递增序列 10..70（对抗退化）',
    keys: [10, 20, 30, 40, 50, 60, 70],
    hint: '普通 BST 会退化为高度 7 的单链，AVL 通过连续 RR 左单旋自动收为高度 3 的满树'
  },
  {
    id: 'hw2',
    name: '编程作业样例序列',
    keys: [30492, 690, 21634, 5390, 13923],
    hint: '验证 BF = rh − lh 口径及括号序列化输出格式'
  }
]

function cloneTree(n: AvlNode | null): AvlNode | null {
  if (!n) return null
  return {
    key: n.key,
    left: cloneTree(n.left),
    right: cloneTree(n.right),
    height: n.height,
    bf: n.bf
  }
}

function h(n: AvlNode | null): number {
  return n ? n.height : 0
}

function updateNode(n: AvlNode): void {
  const lh = h(n.left)
  const rh = h(n.right)
  n.height = Math.max(lh, rh) + 1
  n.bf = rh - lh
}

function recomputeAll(n: AvlNode | null): void {
  if (!n) return
  recomputeAll(n.left)
  recomputeAll(n.right)
  updateNode(n)
}

function rotateLeft(x: AvlNode): AvlNode {
  const y = x.right!
  x.right = y.left
  y.left = x
  updateNode(x)
  updateNode(y)
  return y
}

function rotateRight(x: AvlNode): AvlNode {
  const y = x.left!
  x.left = y.right
  y.right = x
  updateNode(x)
  updateNode(y)
  return y
}

function countNodes(n: AvlNode | null): number {
  if (!n) return 0
  return 1 + countNodes(n.left) + countNodes(n.right)
}

export function serializeParen(n: AvlNode | null): string {
  if (!n) return ''
  return `(${serializeParen(n.left)}${n.key},${n.bf}${serializeParen(n.right)})`
}

function bstInsertOnly(root: AvlNode | null, key: number): { root: AvlNode; added: boolean } {
  if (!root) {
    return { root: { key, left: null, right: null, height: 1, bf: 0 }, added: true }
  }
  let cur: AvlNode | null = root
  let parent: AvlNode | null = null
  while (cur) {
    if (key === cur.key) return { root, added: false }
    parent = cur
    cur = key < cur.key ? cur.left : cur.right
  }
  const leaf: AvlNode = { key, left: null, right: null, height: 1, bf: 0 }
  if (key < parent!.key) parent!.left = leaf
  else parent!.right = leaf
  recomputeAll(root)
  return { root, added: true }
}

interface UnbalancedInfo {
  pivotKey: number
  kind: 'LL' | 'RR' | 'LR' | 'RL'
  involved: Set<number>
}

function findDeepestUnbalanced(root: AvlNode | null, key: number): UnbalancedInfo | null {
  let cur = root
  let deepest: AvlNode | null = null
  while (cur) {
    if (Math.abs(cur.bf) > 1) deepest = cur
    if (key < cur.key) cur = cur.left
    else if (key > cur.key) cur = cur.right
    else break
  }
  if (!deepest) return null
  const involved = new Set<number>([deepest.key])
  if (deepest.bf < -1) {
    const lc = deepest.left!
    involved.add(lc.key)
    if (lc.bf > 0) {
      if (lc.right) involved.add(lc.right.key)
      return { pivotKey: deepest.key, kind: 'LR', involved }
    }
    if (lc.left) involved.add(lc.left.key)
    return { pivotKey: deepest.key, kind: 'LL', involved }
  } else {
    const rc = deepest.right!
    involved.add(rc.key)
    if (rc.bf < 0) {
      if (rc.left) involved.add(rc.left.key)
      return { pivotKey: deepest.key, kind: 'RL', involved }
    }
    if (rc.right) involved.add(rc.right.key)
    return { pivotKey: deepest.key, kind: 'RR', involved }
  }
}

function rebalanceAtKey(root: AvlNode | null, pivotKey: number): { root: AvlNode | null; newSubRootKey: number } {
  let newSubRootKey = pivotKey
  function dfs(n: AvlNode | null): AvlNode | null {
    if (!n) return null
    if (pivotKey < n.key) {
      n.left = dfs(n.left)
    } else if (pivotKey > n.key) {
      n.right = dfs(n.right)
    } else {
      if (n.bf < -1) {
        if (n.left && n.left.bf > 0) n.left = rotateLeft(n.left)
        const nr = rotateRight(n)
        newSubRootKey = nr.key
        return nr
      }
      if (n.bf > 1) {
        if (n.right && n.right.bf < 0) n.right = rotateRight(n.right)
        const nr = rotateLeft(n)
        newSubRootKey = nr.key
        return nr
      }
    }
    updateNode(n)
    return n
  }
  const nextRoot = dfs(root)
  recomputeAll(nextRoot)
  return { root: nextRoot, newSubRootKey }
}

function layoutTree(
  root: AvlNode | null,
  tones: Map<number, NodeTone>,
  highlightKeys: Set<number>
): { nodes: LayoutNode[]; edges: LayoutEdge[] } {
  if (!root) return { nodes: [], edges: [] }
  const n = countNodes(root)
  const height = root.height
  const padX = 48
  const width = 640 - padX * 2
  const yStart = 36
  const yStep = height <= 4 ? 62 : Math.max(46, Math.floor(220 / Math.max(1, height - 1)))

  let rank = 0
  const pos = new Map<number, { x: number; y: number }>()

  function assign(node: AvlNode | null, depth: number): void {
    if (!node) return
    assign(node.left, depth + 1)
    const x = n === 1 ? 320 : padX + (rank / (n - 1)) * width
    const y = yStart + depth * yStep
    pos.set(node.key, { x, y })
    rank += 1
    assign(node.right, depth + 1)
  }
  assign(root, 0)

  const nodes: LayoutNode[] = []
  const edges: LayoutEdge[] = []

  function collect(node: AvlNode | null): void {
    if (!node) return
    const p = pos.get(node.key)!
    nodes.push({
      key: node.key,
      bf: node.bf,
      height: node.height,
      x: p.x,
      y: p.y,
      tone: tones.get(node.key) ?? 'normal'
    })
    for (const child of [node.left, node.right]) {
      if (!child) continue
      const cp = pos.get(child.key)!
      edges.push({
        x1: p.x,
        y1: p.y,
        x2: cp.x,
        y2: cp.y,
        highlight: highlightKeys.has(node.key) && highlightKeys.has(child.key)
      })
      collect(child)
    }
  }
  collect(root)

  return { nodes, edges }
}

const ROTATION_CN: Record<'LL' | 'RR' | 'LR' | 'RL', string> = {
  LL: 'LL 型（右单旋）',
  RR: 'RR 型（左单旋）',
  LR: 'LR 型（先左后右双旋）',
  RL: 'RL 型（先右后左双旋）'
}

/** 构造完整插入时间线（每次触发旋转都会拆成「落叶失衡」与「旋转恢复」两帧） */
export function buildInsertTimeline(rawKeys: number[]): InsertFrame[] {
  const keys = rawKeys.slice(0, 12)
  const frames: InsertFrame[] = [
    {
      phase: 'init',
      insertedKey: null,
      insertedCount: 0,
      totalRotations: 0,
      rotationKind: 'NONE',
      pivotKey: null,
      message: '初始空树（height = 0）。点击「下一步」按序插入键值，观察 BF = rh − lh 与自动旋转。',
      nodes: [],
      edges: [],
      height: 0,
      nodeCount: 0,
      parenForm: ''
    }
  ]

  let root: AvlNode | null = null
  let totalRotations = 0

  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]
    const before = cloneTree(root)
    const { root: afterInsert, added } = bstInsertOnly(before, k)
    if (!added) {
      const { nodes, edges } = layoutTree(root, new Map([[k, 'accent']]), new Set())
      frames.push({
        phase: 'insert',
        insertedKey: k,
        insertedCount: i + 1,
        totalRotations,
        rotationKind: 'NONE',
        pivotKey: null,
        message: `键 ${k} 已存在于树中，跳过插入。`,
        nodes,
        edges,
        height: h(root),
        nodeCount: countNodes(root),
        parenForm: serializeParen(root)
      })
      continue
    }

    const unb = findDeepestUnbalanced(afterInsert, k)
    if (!unb) {
      root = afterInsert
      const tones = new Map<number, NodeTone>([[k, 'ok']])
      const { nodes, edges } = layoutTree(root, tones, new Set())
      frames.push({
        phase: 'insert',
        insertedKey: k,
        insertedCount: i + 1,
        totalRotations,
        rotationKind: 'NONE',
        pivotKey: null,
        message: `插入键 ${k}：沿路径刷新 BF 后所有结点满足 |BF| ≤ 1，全树依然平衡，无需旋转。`,
        nodes,
        edges,
        height: h(root),
        nodeCount: countNodes(root),
        parenForm: serializeParen(root)
      })
    } else {
      // 帧 1：落叶失衡帧
      const tones1 = new Map<number, NodeTone>()
      unb.involved.forEach((v) => tones1.set(v, 'accent'))
      tones1.set(k, 'accent')
      tones1.set(unb.pivotKey, 'warn')
      const lay1 = layoutTree(afterInsert, tones1, unb.involved)
      frames.push({
        phase: 'insert',
        insertedKey: k,
        insertedCount: i + 1,
        totalRotations,
        rotationKind: unb.kind,
        pivotKey: unb.pivotKey,
        message: `插入键 ${k} 后触发失衡！最深失衡祖先为 ${unb.pivotKey}（|BF| = 2），判定为 ${ROTATION_CN[unb.kind]}。点击「下一步」执行旋转。`,
        nodes: lay1.nodes,
        edges: lay1.edges,
        height: h(afterInsert),
        nodeCount: countNodes(afterInsert),
        parenForm: serializeParen(afterInsert)
      })

      // 帧 2：旋转恢复帧
      const { root: afterRot, newSubRootKey } = rebalanceAtKey(cloneTree(afterInsert), unb.pivotKey)
      root = afterRot
      totalRotations += 1
      const tones2 = new Map<number, NodeTone>()
      unb.involved.forEach((v) => tones2.set(v, 'ok'))
      tones2.set(newSubRootKey, 'ok')
      const lay2 = layoutTree(root, tones2, unb.involved)
      frames.push({
        phase: 'rotate',
        insertedKey: k,
        insertedCount: i + 1,
        totalRotations,
        rotationKind: unb.kind,
        pivotKey: unb.pivotKey,
        message: `对失衡点 ${unb.pivotKey} 完成 ${ROTATION_CN[unb.kind]}：新局部根为 ${newSubRootKey}，局部子树高度精确恢复为插入前原高，全树仅凭此次旋转即重新平衡！`,
        nodes: lay2.nodes,
        edges: lay2.edges,
        height: h(root),
        nodeCount: countNodes(root),
        parenForm: serializeParen(root)
      })
    }
  }

  return frames
}

export function parseKeyInput(raw: string): number[] {
  const parts = raw
    .split(/[\s,，;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const seen = new Set<number>()
  const out: number[] = []
  for (const p of parts) {
    const v = Number(p)
    if (Number.isInteger(v) && !seen.has(v)) {
      seen.add(v)
      out.push(v)
      if (out.length >= 12) break
    }
  }
  return out
}
