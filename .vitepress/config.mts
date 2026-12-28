import { defineConfig } from 'vitepress'
import container from 'markdown-it-container'

// 学术提示框类型 → 默认中文标签
const BOXES: Record<string, string> = {
  def: '定义',
  prin: '原则',
  thm: '定理',
  proof: '证明',
  algo: '算法',
  ex: '示例',
  warn: '注意',
  exam: '核心'
}

// 解析容器标题：`::: def [自定义标签] 标题文字 @P58–60`（也兼容 `@Lec04·P12`、`@2024真题`）
function parseTitle(info: string, md: any) {
  let s = info.trim(), tag = '', page = ''
  const mt = s.match(/^\[([^\]]+)\]\s*/)
  if (mt) { tag = mt[1]; s = s.slice(mt[0].length) }
  const mp = s.match(/\s*@(\S+)$/)
  if (mp) { page = mp[1]; s = s.slice(0, mp.index) }
  return {
    tag,
    title: s ? md.renderInline(s) : '',
    page: page ? `<span class="src">${page}</span>` : ''
  }
}

export default defineConfig({
  lang: 'zh-CN',
  title: '数据结构讲义',
  description: '数据结构 · 期末复习中文交互式讲义',
  base: '/data-structures-handouts/',
  cleanUrls: true,
  srcExclude: ['AUTHORING.md', 'README.md', '_extracted/**', 'print/**'],
  lastUpdated: true,
  vite: {
    build: {
      // 跳过 esbuild 对超大 MathJax SVG chunk 的冗余转译，规避 Windows 临时文件并发锁错误
      target: 'esnext',
      minify: false
    }
  },
  markdown: {
    math: true,
    config(md) {
      // 将 <Diagram>...</Diagram> 与独立 <svg>...</svg> 作为完整原始 HTML 块透传，
      // 防止块内空行触发 CommonMark Type 7 提前截断，导致缩进 SVG 子节点被吞成 <pre><code>
      md.block.ruler.before('html_block', 'raw_diagram_svg', (state: any, startLine: number, endLine: number, silent: boolean) => {
        if (state.sCount[startLine] - state.blkIndent >= 4) return false
        const pos = state.bMarks[startLine] + state.tShift[startLine]
        const max = state.eMarks[startLine]
        const firstLine = state.src.slice(pos, max)
        const m = firstLine.match(/^<(Diagram|svg)(?=[\s/>]|$)/)
        if (!m) return false

        const tag = m[1]
        const openRe = new RegExp(`<${tag}(?=[\\s/>]|$)`, 'g')
        const selfCloseRe = new RegExp(`<${tag}\\b[^>]*/>`, 'g')
        const closeRe = new RegExp(`</${tag}\\s*>`, 'g')

        let depth = 0
        let nextLine = startLine
        let foundClose = false

        while (nextLine < endLine) {
          const linePos = state.bMarks[nextLine] + state.tShift[nextLine]
          const lineText = state.src.slice(linePos, state.eMarks[nextLine])
          const stripped = lineText.replace(/<!--[\s\S]*?-->/g, '')
          const opens = (stripped.match(openRe) || []).length
          const selfCloses = (stripped.match(selfCloseRe) || []).length
          const closes = (stripped.match(closeRe) || []).length
          depth += opens - selfCloses - closes
          nextLine++

          if (depth <= 0) {
            foundClose = true
            break
          }
        }

        if (!foundClose) return false
        if (silent) return true

        state.line = nextLine
        const token = state.push('html_block', '', 0)
        token.map = [startLine, nextLine]
        token.content = state.getLines(startLine, nextLine, state.blkIndent, true)
        return true
      })

      for (const [name, label] of Object.entries(BOXES)) {
        md.use(container, name, {
          render(tokens: any[], idx: number) {
            const t = tokens[idx]
            if (t.nesting !== 1) return '</div>\n'
            const { tag, title, page } = parseTitle(t.info.trim().slice(name.length), md)
            const titleHtml = title ? `<span>${title}</span>` : ''
            return `<div class="box ${name}"><div class="box-h"><span class="tag">${tag || label}</span>${titleHtml}${page}</div>\n`
          }
        })
      }
      // 先想再看：标题是问题，正文是答案
      md.use(container, 'qa', {
        render(tokens: any[], idx: number) {
          const t = tokens[idx]
          if (t.nesting !== 1) return '</QaCard>\n'
          const { title, page } = parseTitle(t.info.trim().slice(2), md)
          return `<QaCard><template #q>${title}${page}</template>\n`
        }
      })
      md.use(container, 'tldr', {
        render: (tk: any[], i: number) => (tk[i].nesting === 1 ? '<div class="tldr">\n' : '</div>\n')
      })
      md.use(container, 'recap', {
        render: (tk: any[], i: number) => (tk[i].nesting === 1 ? '<div class="recap">\n' : '</div>\n')
      })
      md.use(container, 'card', {
        render(tokens: any[], idx: number) {
          const t = tokens[idx]
          if (t.nesting !== 1) return '</div>\n'
          const { title } = parseTitle(t.info.trim().slice(4), md)
          return `<div class="card"><b>${title}</b>\n`
        }
      })
    }
  },
  themeConfig: {
    nav: [
      { text: '总览', link: '/' },
      { text: '讲义', link: '/lectures/01' },
      { text: '真题与考点', link: '/lectures/11' }
    ],
    sidebar: [
      {
        text: '第一部分 · 算法分析与基础',
        items: [
          { text: '01 渐进复杂性与递推求解 ★', link: '/lectures/01' },
          { text: '02 摊销分析 ★', link: '/lectures/02' },
          { text: '03 线性结构、集合与查找基础', link: '/lectures/03' }
        ]
      },
      {
        text: '第二部分 · 树与平衡搜索结构',
        items: [
          { text: '04 二叉树、BST 与 AVL 树 ★', link: '/lectures/04' },
          { text: '05 B 树与多路平衡查找 ★', link: '/lectures/05' },
          { text: '06 红黑树、伸展树与替罪羊树 ★', link: '/lectures/06' }
        ]
      },
      {
        text: '第三部分 · 哈希与优先队列',
        items: [
          { text: '07 哈希表与布谷鸟哈希 ★', link: '/lectures/07' },
          { text: '08 堆：二叉堆、左式堆与斐波那契堆 ★', link: '/lectures/08' }
        ]
      },
      {
        text: '第四部分 · 并查集与图论算法',
        items: [
          { text: '09 图遍历、DAG 与 SCC ★', link: '/lectures/09' },
          { text: '10 并查集、最小生成树与最短路径', link: '/lectures/10' }
        ]
      },
      {
        text: '第五部分 · 期末冲刺与真题',
        items: [
          { text: '11 往年期末真题全解与考点总览', link: '/lectures/11' }
        ]
      }
    ],
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一讲', next: '下一讲' },
    lastUpdated: { text: '最后更新' },
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色',
    darkModeSwitchTitle: '切换到深色',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索讲义', buttonAriaLabel: '搜索讲义' },
          modal: {
            noResultsText: '没有找到结果',
            resetButtonTitle: '清除',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' }
          }
        }
      }
    }
  }
})
