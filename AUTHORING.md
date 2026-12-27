# 数据结构讲义制作规范（AUTHORING.md）

本站基于 VitePress 构建，面向数据结构课程期末复习，追求 **OI Wiki 式的严谨逻辑层次** 与 **靠精美图解即可建立清晰直觉** 的阅读体验。每位讲义作者在动笔前请通读本规范并严格执行。

---

## 1. 目录约定与共享文件边界

| 内容 | 存放位置 | 说明 |
|---|---|---|
| 讲义正文 | `lectures/<编号>.md` | 编号固定为 `01` 到 `11`，例如 `lectures/04.md` |
| 课件原图（如有） | `public/img/<编号>/` | 文件名 `p<三位页码>[abcd].jpg/png/webp`，正文引用 `/img/<编号>/p012.jpg` |
| 本讲轻量交互组件 | `.vitepress/theme/components/L<编号><名字>.vue` | 必须放在 `components/` 根目录，自动全局注册；例如 `L04AvlRotate.vue` |
| 本讲工具函数（如有） | `.vitepress/theme/lib/l<编号>.ts` | 仅放本讲交互逻辑所需的纯 TypeScript 辅助函数 |

> **严格禁止修改共享文件**：`package.json`、`.vitepress/config.mts`、`.vitepress/theme/custom.css`、`.vitepress/theme/index.ts`、`.vitepress/theme/Layout.vue`、`.vitepress/theme/lib/store.ts`、`index.md`、所有不带 `L<编号>` 前缀的通用组件（`Diagram.vue`、`Widget.vue`、`QaCard.vue`、`Fig.vue`、`FigGrid.vue`、`Chips.vue`、`RevealAll.vue`、`Src.vue`、`Lightbox.vue`）、其他讲的文件，以及 `_extracted/` 目录。

---

## 2. 考纲打星口径与详略规范

严格以老师考前划定的 **7 大考纲** 作为打星（`★`）的唯一依据：

| 分类 | 涉及讲次 | 编写深度与风格要求 |
|---|---|---|
| **考纲重点（打星 ★）** | `01`、`02`、`04`、`05`、`06`、`07`、`08`、`09` | **深度拉满**：完整覆盖严格定义、不变量、全部操作情形（含删除与边界条件）、核心定理与完整证明、高质量分步 SVG 图解、复杂度汇总对比表、作业/往年真题演练与易错辨析。 |
| **非本次考纲（不打星）** | `03`、`10`（即便往年卷考过也不打星） | **克制精炼**：聚焦核心思想、结构直觉、关键图解与复杂度速查表，不冗长展开冷门推导；在章节标题或小节旁加 `<span class="badge-ext">非考纲拓展</span>` 或 `<span class="badge-ext">基础回顾</span>`。 |
| **往年真题汇编（不整体打星）** | `11` | **逐题标注范围**：整讲标题不打星，每道真题必须显式标注 `<span class="badge-in">★ 考纲内</span>` 或 `<span class="badge-out">非本次考纲范围</span>`；给出规范解答、采分点拆解与对应讲义回链。 |

### 往年真题融入各讲正文规则
- 对应各讲知识点的**往年期末真题**，应作为典型例题（`::: ex`）或自测折叠题（`::: qa`）**直接嵌入对应章节正文中**，而非只孤立堆在第 11 讲。
- 无论出现在哪一讲，每一道真题都必须**明确标注年份/题号**以及是否属于本次考纲范围（`<span class="badge-in">★ 考纲内</span>` 或 `<span class="badge-out">非本次考纲范围</span>`）。

---

## 3. 内容严谨性与权威资源扩充指引

### 3.1 OI Wiki 风格的严谨逻辑链
对于 PPT 讲解较简略的知识点，无需凭空从零生造，应以权威教学资源（**OI Wiki、维基百科、CLRS《算法导论》、MIT 6.006/6.046、Stanford CS166** 等经典讲义及高质量可视化教学直觉）为基础进行系统扩充，形成标准逻辑链：

1. **问题动机与直觉**：为什么需要这个结构/算法？它解决了上一代结构的什么痛点？
2. **严格定义（对齐本课 PPT 口径）**：用 `::: def` 给出无歧义的形式化定义与核心不变量（Invariant）；术语首次出现时附英文 `<span class="en">Amortized Analysis</span>`。
3. **核心性质与证明**：用 `::: thm` 陈述高度上界、平衡性质或时间复杂度定理，紧跟 `::: proof` 写出**步步有据的完整推导**（末行可加 `<span class="qed">∎</span>`）。
4. **操作流程与高质量 SVG 图解**：用 `::: algo` 给清晰伪代码或操作分步，配合 `<Diagram>` 内联 SVG 把指针变换、树旋转、分裂/合并、堆级联剪切、图遍历时间戳画透。
5. **复杂度与边界陷阱**：用 `.cmp-table` 做时间/空间复杂度横向对比，用 `::: warn` 标出边界情形与高频失分坑。
6. **课程作业 / 往年真题演练**：用 `::: ex` 与 `::: qa`（先想再看）把课堂例题、作业题与往年真题转化为可自测的实战闭环。
7. **本节速记与全讲速记卡**：每节末尾写 `::: tldr` 一句话总结；全讲结尾提供 `:::: recap` 速记卡片墙。

### 3.2 口径对齐与差异辨析（极其重要）
当外部经典教材（如 CLRS / 维基百科 / OI Wiki）与**本课 PPT** 在符号、索引或定义口径上存在差异时：
- **正文、公式推导、例题答案严格对齐本课 PPT 的考试口径**；
- 必须紧跟一个 `::: warn [口径辨析] ...` 提示框，明确列出本课 PPT 口径与主流教材口径的对照差异，防止期末考试混淆丢分。常见高危口径差异示例：
  - **B 树**：本课若采用“阶数 $m$（Order $m$）”定义 vs CLRS 的“最小度数 $t$（Minimum degree $t$）”，节点关键字数范围与分裂点完全不同；
  - **树高与深度**：空树高度定义为 $-1$ 还是 $0$？单节点树高度为 $0$ 还是 $1$？
  - **左式堆**：空指针的零路径长（NPL / $s$-value）定义为 $-1$ 还是 $0$？
  - **红黑树**：NIL 叶子哨兵是否计入黑高（Black-height）？
  - **哈希探查 / 堆下标**：数组起始下标为 $0$-indexed 还是 $1$-indexed？
- 若发现原 PPT 存在笔误或不严谨之处，保留原口径并加灰字 `<span class="muted">（注：……）</span>` 或 `::: warn` 温和勘误。
- 正文严禁提及读者看不到的本地文件路径（如 `_extracted/`、`past_exams.md` 等内部目录名）。

---

## 4. Markdown 语法、容器与通用组件速查

### 4.1 讲义标准页头模板

```md
---
title: 04 二叉树、BST 与 AVL 树
outline: [2, 3]
---

<div class="lec-kicker">DATA STRUCTURES · LECTURE 04</div>

# 二叉树、BST 与 AVL 树 <span class="badge-key">考纲重点 ★</span>

<p class="lead">一两句话概括本讲核心脉络与期末考察落点。</p>

<Chips :items="['考纲重点 ★', '来源：Lec04–05 课件', '含 N 幅精绘 SVG 图解', '含真题演练']" />

<div class="ctrl"><RevealAll /><span class="muted" style="font-size:13px">图例：<span class="src">P12</span> 为课件页码 · Q 卡片先想再看 · 重点模块标有 ★</span></div>

<div class="part-label">PART 1 · 模块名称</div>

## 4.1 小节标题 <span class="badge-key">重点</span>
```

### 4.2 全部 11 种 Markdown 容器

| 容器语法 | 默认标签 | 适用场景 | 示例 |
|---|---|---|---|
| `::: def 标题 @P12` | 定义 | ADT、数据结构不变量、形式化定义 | `::: def AVL 树平衡不变量 @P18` |
| `::: prin 标题 @P15` | 原则 | 设计思想、核心权衡（如局部性/均摊思路） | `::: prin 懒惰合并原则 @P24` |
| `::: thm 标题 @P20` | 定理 | 高度上界、正确性、复杂度定理 | `::: thm AVL 树高度上界 @P21` |
| `::: proof 标题` | 证明 | 定理的严谨数学/组合证明 | `::: proof 数学归纳法证明` |
| `::: algo 标题 @P26` | 算法 | 核心算法流程、伪代码与复杂度概要 | `::: algo AVL 左旋与右旋 @P26` |
| `::: ex 标题 @P30` | 示例 | 手算步骤推演、课堂例题、真题详解 | `::: ex [2024真题] AVL 删除调整 @2024-T4` |
| `::: warn 标题` | 注意 | 口径差异辨析、边界条件、易错陷阱 | `::: warn [口径辨析] B 树阶数 m 与最小度数 t` |
| `::: exam 标题` | 核心 | 期末必背结论、高频考点与答题模板 | `::: exam [高频考点] 主定理三种情形速判` |
| `::: qa 问题 @P35` | Q / A | 先想再看的折叠思考题 / 往年真题自测 | `::: qa 为什么红黑树删除至多 3 次旋转？` |
| `::: tldr` | 一句话 | 每节末尾的精炼总结 | 内部仅写 1–2 句核心结论 |
| `:::: recap` + `::: card 标题` | 速记卡 | 全讲末尾的双栏考前速记卡片墙 | 内层 `::: card` 可加宽版 `<div class="card wide">` |

> 提示：所有 8 种学术框均支持 `[自定义标签]` 覆盖默认标签，以及末尾 `@来源`（如 `@P12–13`、`@Lec05·P8`、`@2024真题`）自动生成右侧灰框来源标。

### 4.3 行内标记、徽章与复杂性对比表

- **强调与英文术语**：`<span class="hl">警示高亮</span>`、`<span class="en">Red-Black Tree</span>`、`<span class="muted">灰字注释</span>`。
- **语义徽章**：
  - `<span class="badge-key">重点</span>`（暖橙）
  - `<span class="badge-exam">高频</span>`（紫罗兰）
  - `<span class="badge-ext">拓展</span>`（石板灰）
  - `<span class="badge-in">★ 考纲内</span>`（真题必刷标）
  - `<span class="badge-out">非本次考纲范围</span>`（真题拓展标）
- **行内来源标注**：`<Src p="18–19" />` 渲染为 `P18–19`；若来源不带 `P` 前缀，可写 `<Src p="2024-T3" prefix="" />`。
- **复杂性对比表（`.cmp-table`）**：
  - 简明方式：用 `<div class="table-wrap cmp-table-wrap">` 包裹标准 Markdown 表格（上下留空行），自动套用对比表样式；
  - 精细着色方式：用 `<div class="table-wrap"><table class="cmp-table">...</table></div>`，单元格支持语义着色类：
    - `class="c-key"`：加粗首列名称
    - `class="c-good"`：优良复杂度（如 $O(1)$、$O(\log n)$）
    - `class="c-mid"`：中等复杂度（如 $O(n)$、摊销 $O(\log n)$）
    - `class="c-bad"`：退化/最坏复杂度（如 $O(n)$ 最坏链退化、$O(n^2)$）

### 4.4 通用 Vue 组件清单（已自动全局注册）

| 组件 | 常见用法 | 说明 |
|---|---|---|
| `<Diagram>` | `<Diagram title="标题" cap="图题说明" p="28" size="md">...</Diagram>` | **主力静态图解容器**：包裹内联 SVG，支持 `title`/`cap`/`p`/`size`（`sm`/`md`/`full`）/`badge` |
| `<Widget>` | `<Widget title="标题">...</Widget>` | 交互演示组件外框（仅在 `L<编号>*.vue` 内部使用） |
| `<QaCard>` | 由 `::: qa` 自动生成，一般无需手写 | 先想再看折叠题，联动 `<RevealAll />` |
| `<RevealAll />` | 放在讲义顶部 `.ctrl` 工具条中 | 一键展开 / 收起全页所有 `::: qa` 答案 |
| `<Chips>` | `<Chips :items="['考纲重点 ★', '阅读约 25 分钟']" />` | 讲义顶部信息胶囊 |
| `<Fig>` | `<Fig src="/img/04/p012.jpg" cap="说明" p="12" size="md" />` | 课件位图展示，点击自动放大（Lightbox） |
| `<FigGrid>` | `<FigGrid><Fig ... /><Fig ... /></FigGrid>` | 双栏并排展示多张 `<Fig>`，可选 `tall` 属性 |
| `<Src>` | `<Src p="12–13" />` | 行内来源/页码标签，自动忽略出右侧大纲 |

---

## 5. 高质量内联 SVG 图解规范（`<Diagram>`）

本站以“**图表精良、靠图表就能清晰理解**”为核心标准。树旋转、节点分裂合并、堆操作、哈希探测与踢出环、DFS 边分类与 SCC 缩点等**必须优先使用 `<Diagram>` + 精绘内联 SVG**（而非简陋 ASCII 字符画）。

### 5.1 必须遵守的 6 条 SVG 硬规范

1. **必须使用 `viewBox` 自适应缩放**：
   - 写法：`<svg viewBox="0 0 680 260" role="img" aria-label="AVL 树 LR 双旋示意">`，不要写死超出容器的像素宽；高度随 `viewBox` 等比缩放。
2. **严禁硬编码亮/暗死色，一律用 `style="fill:var(...)"` 引用 CSS 变量**：
   - SVG 属性中**不要**写 `fill="var(--accent)"`，统一写成 `style="fill:var(--accent); stroke:var(--svg-node-stroke)"` 以保证跨浏览器与深色模式切换零失效。
   - 仅当底色本身就是高饱和实心色（如红黑树节点 `--svg-rb-red`、`--svg-rb-black` 或 `--accent`）时，节点内文字可直接用 `style="fill:#ffffff"`。
3. **全局 `<defs>` ID 必须加讲号与图号前缀**：
   - VitePress 会把整讲所有内联 SVG 渲染进同一份 DOM，若多张图都用 `id="arrow"`，会导致后图覆盖或引用错乱。
   - 强制命名规范：`id="l<讲号>-<图标识>-<元素>"`，例如 `id="l04-lr-arrow"`、`id="l09-scc-arrow"`。
4. **字号与留白**：
   - 节点键值文字 `font-size="13"`～`14`、`font-weight="700"`、`text-anchor="middle"`、`dominant-baseline="central"`；
   - 辅助标注文字 `font-size="11.5"`～`12`，使用 `style="fill:var(--ink-2)"` 或 `var(--ink-3)`；
   - 四周留足 `16–24px` 安全边距，避免描边或箭头贴边截断。
5. **善用阶段分栏与视觉对比**：
   - 变换类图解（旋转、插入修复、分裂合并、级联剪切）推荐采用 **左（变换前） → 中（操作标注箭头） → 右（变换后）** 结构，用不同语义色区分“待操作节点 / 新接入边 / 断开虚线边”。
6. **避免 Vue 模板语法冲突**：
   - SVG 内不要出现裸露的双花括号 `{{`；
   - 文本中若含 `<` 或 `>`，请写成 `&lt;` / `&gt;`。

### 5.2 内联 SVG 专用 CSS 变量色板（亮 / 暗双模式已自动适配）

| CSS 变量 | 语义用途 | 适用元素 |
|---|---|---|
| `var(--svg-node-bg)` | 普通树/图/堆节点填充底色 | `<circle>` / `<rect>` |
| `var(--svg-node-stroke)` | 普通节点描边色 | `stroke` |
| `var(--svg-edge)` | 树边、指针线、连接箭头 | `<line>` / `<path>` / `<marker>` |
| `var(--svg-accent-fill)` / `var(--accent)` | 当前焦点/失衡/触发旋转的高亮节点底与边 | 重点节点强调 |
| `var(--svg-ok-fill)` / `var(--ex)` | 已平衡/已访问/合法结果状态 | 成功/完成高亮 |
| `var(--svg-warn-fill)` / `var(--warn)` | 冲突/违规/待删除/断开的边 | 冲突与错误警示 |
| `var(--svg-prin-fill)` / `var(--prin)` | 辅助子树（如 $T_1, T_2, T_3$ 三角形）或次级高亮 | 子树与分组 |
| `var(--svg-algo-fill)` / `var(--algo)` | 操作步骤标签或指针游标 | 指针 / 标记位 |
| `var(--svg-muted-fill)` / `var(--svg-grid)` | 哨兵 NIL 节点、空槽位、数组背景格 | 数组 / 哈希槽 / NIL |
| `var(--svg-rb-red)` / `var(--svg-rb-black)` | 红黑树专用红节点与黑节点实色（配 `#fff` 白字） | 红黑树图解 |
| `var(--ink)` / `var(--ink-2)` / `var(--ink-3)` | 主文字 / 次说明文字 / 弱标注文字 | `<text>` |

### 5.3 `<Diagram>` 最小参考示例

```html
<Diagram title="右旋（LL 型单旋）指针重挂" cap="原失衡根 y 下沉为 x 的右孩子，中间子树 B 从 x.right 改挂至 y.left" p="26" size="md">
  <svg viewBox="0 0 600 190" role="img" aria-label="AVL 右旋示意图">
    <defs>
      <marker id="l04-rrot-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0,1 L9,5 L0,9 z" style="fill:var(--accent)" />
      </marker>
    </defs>
    <!-- 左侧：旋转前 -->
    <line x1="150" y1="44" x2="100" y2="96" style="stroke:var(--svg-edge); stroke-width:2" />
    <line x1="100" y1="96" x2="140" y2="148" style="stroke:var(--accent); stroke-width:2; stroke-dasharray:4 3" />
    <circle cx="150" cy="44" r="18" style="fill:var(--svg-warn-fill); stroke:var(--warn); stroke-width:2" />
    <text x="150" y="44" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" style="fill:var(--ink)">y</text>
    <circle cx="100" cy="96" r="18" style="fill:var(--svg-accent-fill); stroke:var(--accent); stroke-width:2" />
    <text x="100" y="96" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" style="fill:var(--ink)">x</text>
    <polygon points="140,136 122,170 158,170" style="fill:var(--svg-prin-fill); stroke:var(--prin); stroke-width:1.5" />
    <text x="140" y="159" text-anchor="middle" font-size="12" style="fill:var(--ink-2)">B</text>
    <!-- 中间转换箭头 -->
    <line x1="235" y1="96" x2="345" y2="96" style="stroke:var(--accent); stroke-width:2.5" marker-end="url(#l04-rrot-arr)" />
    <text x="290" y="82" text-anchor="middle" font-size="12" font-weight="700" style="fill:var(--accent)">RightRotate(y)</text>
    <!-- 右侧：旋转后 -->
    <line x1="450" y1="44" x2="500" y2="96" style="stroke:var(--svg-edge); stroke-width:2" />
    <line x1="500" y1="96" x2="460" y2="148" style="stroke:var(--ex); stroke-width:2" />
    <circle cx="450" cy="44" r="18" style="fill:var(--svg-ok-fill); stroke:var(--ex); stroke-width:2" />
    <text x="450" y="44" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" style="fill:var(--ink)">x</text>
    <circle cx="500" cy="96" r="18" style="fill:var(--svg-node-bg); stroke:var(--svg-node-stroke); stroke-width:2" />
    <text x="500" y="96" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" style="fill:var(--ink)">y</text>
    <polygon points="460,136 442,170 478,170" style="fill:var(--svg-prin-fill); stroke:var(--prin); stroke-width:1.5" />
    <text x="460" y="159" text-anchor="middle" font-size="12" style="fill:var(--ink-2)">B</text>
  </svg>
</Diagram>
```

---

## 6. 轻量交互组件规范

本站坚持**“静态图解为主、轻量交互点睛”**的原则：
- 重点讲次可按需设计 **1–3 个轻量级交互组件**（如动态步进演示旋转/分裂/探查/堆合并），宁缺毋滥；非重点讲次一般无需新建交互组件。
- 文件命名为 `.vitepress/theme/components/L<编号><大驼峰名>.vue`，在 Markdown 中独占一行（前后留空行）直接使用 `<L04AvlDemo />`。
- 外层统一用 `<Widget title="标题">...</Widget>` 包裹，内部复用全局样式类：`.ctrl`、`.btn`、`.btn.primary`、`.seg`（选中态 `.on`）、`.out`（可加 `.prose`）、`.stats` / `.stat`、`.cell`（`.on` / `.mark`）、`.mini-table`、`.widget-note`。
- **SSR 构建安全**：严禁在 `<script setup>` 顶层访问 `window`、`document`、`localStorage`；浏览器 API 必须放进 `onMounted` 或事件处理器中。
- 组件内 SVG 与 HTML 颜色一律使用第 5.2 节的 CSS 变量，确保深色模式无缝切换。

---

## 7. 正文避坑与自检命令

### 常见编译避坑
1. 正文 Markdown 中不要出现未被反引号包裹的 `{{`（Vue 会将其当成模板插值导致构建报错）；集合或伪代码可用 `$ \{ \dots \} $` 或放入 fenced code block。
2. 行内数学公式中的小于号两侧留空格（如 `$a < b$` 而非 `$a<b$`），防止被误判为 HTML 标签。
3. 小节标题编号统一用本讲编号前缀，如第 4 讲使用 `## 4.1 …`、`### 4.1.1 …`。
4. 跨讲链接使用绝对站内路径（不带 base 前缀、不带 `.md`），例如 `[第 02 讲摊销分析](/lectures/02)`。

### 提交前必跑自检命令（PowerShell）

在 `handouts/` 目录下执行：

```powershell
# 1. 完整生产构建（必须零错误）
npx vitepress build

# 2. 检查正文是否有未闭合的 ::: 容器或误写插值
Select-String -Path "lectures\*.md" -Pattern "^:{3,}\s*$" | Group-Object Filename
Select-String -Path "lectures\*.md" -Pattern "\{\{"

# 3. 检查内联 SVG 是否存在重复的 id 定义（同一讲内不可冲突）
Select-String -Path "lectures\*.md" -Pattern 'id="([^"]+)"' | ForEach-Object { $_.Matches.Value } | Group-Object | Where-Object { $_.Count -gt 1 }
```

确认无报错、无死链、无未闭合容器、无 SVG `id` 碰撞、亮暗双模式可读性良好后，即可向统稿人汇报完成。
