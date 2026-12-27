/* ==========================================================================
   第 01 讲：渐进复杂性与 Master 定理（前紧后实 + 视觉证明版）
   8 屏结构：
     1–2 屏（紧引入）：O/Ω/Θ 与无上限反超追踪（c 可无限翻倍，自动追踪交点 n*）
     3–4 屏（核心机制）：展开递归树看每层柱长（持平 / 递减 / 递增）
     5–7 屏（生动视觉证明）：
         屏 5：叶子数为什么等于 n^(log_b a)（换底色块交换证明）
         屏 6：总和为什么只看顶或底（等比级数叠条拼接证明）
         屏 7：为什么必须有 n^ε 差距（经典间隙 2T(n/2)+n log n 梯形面积证明）
     8 屏（终局整合）：三张柱形合成 Master 定理 + 快速判别 → 沙盒
   ========================================================================== */
(function () {
  'use strict';

  const { renderAudit } = window.InkKit;
  const $ = (s, r = document) => r.querySelector(s);
  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const SCREENS = [
    { stage: '一、渐进增长', title: '拉大 n，高阶项主导增长趋势' },
    { stage: '一、渐进增长', title: 'O、Ω、Θ 与“永远盖不住”的反例' },
    { stage: '二、递归树与公式', title: '把递归画成树：每层横柱怎么变' },
    { stage: '二、递归树与公式', title: '三种倾斜：持平、变轻、变重' },
    { stage: '二、递归树与公式', title: 'Master 定理完整计算公式' },
    { stage: '三、视觉证明', title: '证明 ①：叶子数换底公式由来' },
    { stage: '三、视觉证明', title: '证明 ②：等比叠条，只看首项或末项' },
    { stage: '三、视觉证明', title: '证明 ③：落入间隙时的梯形面积' },
    { stage: '三、视觉证明', title: '实战快测：4 题检验 Master 定理' }
  ];

  const state = {
    mode: 'story',
    screen: 0,
    // 屏 1：拉大 n 看 100n vs n²
    s1N: 45,
    // 屏 2：Big-O 夹紧与反例（支持任意放大 c）
    s2Mode: 'quad', // 'quad' | 'theta' | 'fail'
    s2C: 1.5,       // quad 模式下 c ∈ [1, 5]
    s2FailC: 4,     // fail 模式下 c 可通过滑块或 ×2 一路拉到上万！
    // 屏 3：归并型 2T(n/2)+n 展开深度与模式
    s3Depth: 0,
    s3ShowNum: false,
    s3Timer: 0,
    // 屏 4：切换三种倾斜（even / root / leaf）
    s4Kind: 'root',
    // 屏 5：Master 定理完整公式卡片选中情形
    sFormulaCase: 'leaf',
    // 屏 6：换底证明步骤 0..3
    s5Step: 0,
    // 屏 6：等比叠条证明（公比 r 可连续拖动 0.2..2.5，以及是否执行拼接）
    s6R: 0.4,
    s6Stacked: false,
    // 屏 7：间隙梯形 2T(n/2)+n log n 折叠步骤 0..2
    s7Step: 0,
    // 屏 8：三柱形快测
    s8Idx: 0,
    s8Ans: null,
    // 沙盒：支持任意 a, b 与任意合法数学表达式 f(n)
    sbA: 3,
    sbB: 4,
    sbExpr: '3*n^2 + 5*n*log(n) + 10',
    sbShowNum: true,   // 圆圈内默认直接代入 n 显示实算数值，改公式立刻看见每个圆圈数字都在变！
    sbN: 64,
    sbDepth: 3,        // 当前展开层数 0..3（支持逐层生长动画）
    sbTimer: 0,
    sbFirstEnter: true
  };

  /* ------------------------------------------------------------------------
     安全数学表达式解析器 + 稀疏多项式-对数符号代数引擎
     - 拒绝 ++、log n^2 歧义、除零、负开方等非法写法
     - 合并同类项精确处理相消项（如 n^2 - n^2 + n = n、0*n^2 + n = n）
     - 识别超多项式（c^n、n^n、log(n)^log(n)）与嵌套对数（log(log(n))）
     - 对数域大尺度正则条件检测（彻底解决 1.01^n 等缓指数伪反例）
     ------------------------------------------------------------------------ */
  function compileFnExpr(raw) {
    const pre = String(raw || '').trim()
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/·|×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
      .replace(/√\s*n/gi, 'sqrt(n)').replace(/√\s*\(/g, 'sqrt(');
    if (!pre) return { error: '请输入非空的 f(n) 表达式，例如 n^2 + 3*n*log(n)。' };
    if (/\+\s*\+/.test(pre)) return { error: '语法错误：不支持连续加号 "++"。' };
    if (/\b(?:log|log2|lg|ln)\s+n\s*\^/i.test(pre)) {
      return { error: '请为对数显式加括号以消除歧义，如 log(n^2) 或 log(n)^2。' };
    }

    const clean = pre
      .replace(/\blg\b/gi, 'log').replace(/\bln\b/gi, 'log')
      .replace(/\blog\s+n\b(?!\s*\^)/gi, 'log(n)');

    // 词法分析
    const rawTokens = [];
    let i = 0;
    while (i < clean.length) {
      const ch = clean[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < clean.length && /[0-9.]/.test(clean[j])) j++;
        const numStr = clean.slice(i, j);
        if ((numStr.match(/\./g) || []).length > 1 || numStr === '.') {
          return { error: `无法识别数字 "${numStr}"` };
        }
        const num = Number(numStr);
        if (Number.isNaN(num)) return { error: `无法识别数字 "${numStr}"` };
        rawTokens.push({ t: 'num', v: num });
        i = j; continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let j = i;
        while (j < clean.length && /[a-zA-Z0-9_]/.test(clean[j])) j++;
        const id = clean.slice(i, j).toLowerCase();
        if (id === 'n') rawTokens.push({ t: 'var', v: 'n' });
        else if (id === 'log' || id === 'log2' || id === 'sqrt') rawTokens.push({ t: 'fn', v: id });
        else if (id === 'e') rawTokens.push({ t: 'num', v: Math.E });
        else if (id === 'pi') rawTokens.push({ t: 'num', v: Math.PI });
        else return { error: `暂不支持标识符 "${id}"（可用变量 n，函数 log(...)、sqrt(...)）` };
        i = j; continue;
      }
      if ('+-*/^()'.includes(ch)) {
        rawTokens.push({ t: 'op', v: ch });
        i++; continue;
      }
      return { error: `无法识别字符 "${ch}"` };
    }

    // 插入隐式乘法：3n -> 3*n, n log(n) -> n*log(n), )( -> )*(, )n -> )*n
    const tokens = [];
    for (let k = 0; k < rawTokens.length; k++) {
      const cur = rawTokens[k];
      if (k > 0) {
        const prev = rawTokens[k - 1];
        const leftEnd = prev.t === 'num' || prev.t === 'var' || (prev.t === 'op' && prev.v === ')');
        const rightStart = cur.t === 'var' || cur.t === 'fn' || (cur.t === 'op' && cur.v === '(');
        if (leftEnd && rightStart) tokens.push({ t: 'op', v: '*' });
      }
      tokens.push(cur);
    }

    // 递归下降解析为 AST
    let pos = 0;
    const peek = () => tokens[pos];
    const eat = () => tokens[pos++];

    function parseAdd() {
      let node = parseMul();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = eat().v;
        const rhs = parseMul();
        node = { kind: 'bin', op, a: node, b: rhs };
      }
      return node;
    }
    function parseMul() {
      let node = parseUnary();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
        const op = eat().v;
        const rhs = parseUnary();
        node = { kind: 'bin', op, a: node, b: rhs };
      }
      return node;
    }
    function parseUnary() {
      if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = eat().v;
        if (op === '+' && peek() && peek().t === 'op' && peek().v === '+') {
          throw new Error('语法错误：不支持连续加号 "++"');
        }
        const sub = parseUnary();
        return op === '-' ? { kind: 'neg', a: sub } : sub;
      }
      return parsePow();
    }
    function parsePow() {
      let base = parseAtom();
      if (peek() && peek().t === 'op' && peek().v === '^') {
        eat();
        const exp = parseUnary();
        return { kind: 'pow', a: base, b: exp };
      }
      return base;
    }
    function parseAtom() {
      const tk = peek();
      if (!tk) throw new Error('表达式不完整');
      if (tk.t === 'num') { eat(); return { kind: 'num', v: tk.v }; }
      if (tk.t === 'var') { eat(); return { kind: 'var' }; }
      if (tk.t === 'fn') {
        const fn = eat().v;
        let arg;
        if (peek() && peek().t === 'op' && peek().v === '(') {
          eat();
          arg = parseAdd();
          if (!peek() || peek().v !== ')') throw new Error(`缺少与 ${fn}( 匹配的右括号`);
          eat();
        } else {
          arg = parseAtom();
        }
        return { kind: 'fn', fn, a: arg };
      }
      if (tk.t === 'op' && tk.v === '(') {
        eat();
        const inner = parseAdd();
        if (!peek() || peek().v !== ')') throw new Error('括号未闭合');
        eat();
        return inner;
      }
      throw new Error(`意外符号 "${tk.v}"`);
    }

    let ast;
    try {
      ast = parseAdd();
      if (pos < tokens.length) throw new Error(`末尾多余符号 "${tokens[pos].v}"`);
    } catch (e) {
      return { error: e.message };
    }

    function astToStr(nd) {
      if (!nd) return '';
      if (nd.kind === 'num') return String(nd.v);
      if (nd.kind === 'var') return 'n';
      if (nd.kind === 'neg') return `-${astToStr(nd.a)}`;
      if (nd.kind === 'fn') return `${nd.fn}(${astToStr(nd.a)})`;
      if (nd.kind === 'pow') {
        const aS = nd.a.kind === 'bin' || nd.a.kind === 'neg' ? `(${astToStr(nd.a)})` : astToStr(nd.a);
        const bS = nd.b.kind === 'bin' || nd.b.kind === 'neg' ? `(${astToStr(nd.b)})` : astToStr(nd.b);
        return `${aS}^${bS}`;
      }
      if (nd.kind === 'bin') {
        const aS = astToStr(nd.a), bS = astToStr(nd.b);
        return `${aS}${nd.op === '+' || nd.op === '-' ? ` ${nd.op} ` : nd.op}${bS}`;
      }
      return '';
    }

    function evalNode(nd, nVal) {
      switch (nd.kind) {
        case 'num': return nd.v;
        case 'var': return nVal;
        case 'neg': return -evalNode(nd.a, nVal);
        case 'bin': {
          const x = evalNode(nd.a, nVal), y = evalNode(nd.b, nVal);
          if (nd.op === '+') return x + y;
          if (nd.op === '-') return x - y;
          if (nd.op === '*') return x * y;
          return y === 0 ? NaN : x / y;
        }
        case 'pow': return Math.pow(evalNode(nd.a, nVal), evalNode(nd.b, nVal));
        case 'fn': {
          const x = evalNode(nd.a, nVal);
          if (nd.fn === 'sqrt') return x < 0 ? NaN : Math.sqrt(x);
          return x <= 0 ? NaN : Math.log2(x);
        }
      }
      return NaN;
    }

    const fn = (nVal) => evalNode(ast, nVal);

    // 结合符号分析与多尺度探针：精准放行 n^2 - 1000*n 与 n^1000，精准拒收 1/0、0、-n^2、sqrt(-n)+n、n^2 - n^2
    const sym = symbolicEval(ast, astToStr, evalNode);
    if (sym && sym.kind === 'error') {
      return { error: sym.msg };
    }
    if (sym && sym.kind === 'polylog') {
      const lead = leadingTerm(sym.terms);
      if (!lead) return { error: '表达式化简后恒为 0，不满足正增长函数 f(n) > 0 要求。' };
      if (lead.c <= 0) return { error: '当 n 足够大时 f(n) ≤ 0，不满足正实数函数要求。' };
    }
    if (sym && sym.kind === 'super' && sym.neg) {
      return { error: '当 n 足够大时 f(n) 为负值，不满足正实数函数要求。' };
    }
    // 检查定义域错误（如 sqrt(-n) + n 在大 n 处为 NaN）
    const probeNs = [64, 1e4, 1e8];
    let anyPositive = false, anyOverflow = false;
    for (const pn of probeNs) {
      const v = fn(pn);
      if (Number.isNaN(v)) {
        return { error: `表达式在 n = ${pn} 处无实数定义（如除零或对负数开方/取对数）。` };
      }
      if (v === Infinity) anyOverflow = true;
      else if (v > 0) anyPositive = true;
    }
    if (!anyPositive && !anyOverflow) {
      return { error: '当 n 足够大时 f(n) 必须为正实数。' };
    }
    return { fn, ast, clean, sym };
  }

  /* ------------------------------------------------------------------------
     稀疏多项式-对数符号代数引擎（精准合并相消项、识别超多项式与嵌套对数）
     ------------------------------------------------------------------------ */
  function evalConst(nd) {
    if (!nd) return null;
    if (nd.kind === 'num') return nd.v;
    if (nd.kind === 'neg') { const v = evalConst(nd.a); return v === null ? null : -v; }
    if (nd.kind === 'bin') {
      const x = evalConst(nd.a), y = evalConst(nd.b);
      if (x === null || y === null) return null;
      if (nd.op === '+') return x + y;
      if (nd.op === '-') return x - y;
      if (nd.op === '*') return x * y;
      return y === 0 ? null : x / y;
    }
    if (nd.kind === 'pow') {
      const x = evalConst(nd.a), y = evalConst(nd.b);
      return (x === null || y === null) ? null : Math.pow(x, y);
    }
    if (nd.kind === 'fn') {
      const x = evalConst(nd.a);
      if (x === null) return null;
      if (nd.fn === 'sqrt') return x < 0 ? NaN : Math.sqrt(x);
      return x <= 0 ? NaN : Math.log2(x);
    }
    return null;
  }

  function normNum(v) { return Math.abs(v) < 1e-10 ? 0 : Number(v.toFixed(6)); }
  function termKey(k, p) { return `${normNum(k)},${normNum(p)}`; }
  function addTerm(map, k, p, c) {
    if (Math.abs(c) < 1e-10) return;
    const nk = normNum(k), np = normNum(p), key = `${nk},${np}`;
    const prev = map.get(key);
    const nc = (prev ? prev.c : 0) + c;
    if (Math.abs(nc) < 1e-10) map.delete(key);
    else map.set(key, { k: nk, p: np, c: nc });
  }
  function mkPoly(k, p, c) {
    const m = new Map();
    addTerm(m, k, p, c);
    return { kind: 'polylog', terms: m };
  }
  function leadingTerm(terms) {
    let best = null;
    for (const t of terms.values()) {
      if (!best || t.k > best.k + 1e-9 || (Math.abs(t.k - best.k) <= 1e-9 && t.p > best.p + 1e-9)) {
        best = t;
      }
    }
    return best;
  }
  function combinePoly(mA, mB, sign) {
    const out = new Map();
    for (const t of mA.values()) addTerm(out, t.k, t.p, t.c);
    for (const t of mB.values()) addTerm(out, t.k, t.p, sign * t.c);
    return { kind: 'polylog', terms: out };
  }
  function mulPoly(mA, mB) {
    const out = new Map();
    for (const a of mA.values()) {
      for (const b of mB.values()) addTerm(out, a.k + b.k, a.p + b.p, a.c * b.c);
    }
    return { kind: 'polylog', terms: out };
  }
  function evalPolyAsym(terms, n) {
    let s = 0;
    const lg = Math.log2(Math.max(2, n));
    for (const t of terms.values()) s += t.c * Math.pow(n, t.k) * Math.pow(lg, t.p);
    return s;
  }

  function symbolicEval(nd, astToStr, evalNode) {
    if (!nd) return null;
    const cVal = evalConst(nd);
    if (cVal !== null) {
      if (!Number.isFinite(cVal)) return { kind: 'error', msg: '表达式包含除零或未定义的常量运算。' };
      return mkPoly(0, 0, cVal);
    }
    if (nd.kind === 'var') return mkPoly(1, 0, 1);
    if (nd.kind === 'neg') {
      const A = symbolicEval(nd.a, astToStr, evalNode);
      if (!A || A.kind === 'error' || A.kind === 'unsupported') return A;
      if (A.kind === 'super') return { ...A, neg: !A.neg };
      return combinePoly(new Map(), A.terms, -1);
    }
    if (nd.kind === 'bin') {
      const A = symbolicEval(nd.a, astToStr, evalNode);
      const B = symbolicEval(nd.b, astToStr, evalNode);
      if ((A && A.kind === 'error')) return A;
      if ((B && B.kind === 'error')) return B;
      if ((A && A.kind === 'unsupported')) return A;
      if ((B && B.kind === 'unsupported')) return B;
      if (!A || !B) return null;

      if (nd.op === '+' || nd.op === '-') {
        const sgn = nd.op === '+' ? 1 : -1;
        if (A.kind === 'super' && B.kind === 'polylog') return A;
        if (B.kind === 'super' && A.kind === 'polylog') return sgn < 0 ? { ...B, neg: !B.neg } : B;
        if (A.kind === 'super' && B.kind === 'super') {
          // 比较大尺度对数大小取主导超多项式
          const la = A.logFn ? A.logFn(1e5) : Infinity;
          const lb = B.logFn ? B.logFn(1e5) : Infinity;
          if (Math.abs(la - lb) > 1) return la > lb ? A : (sgn < 0 ? { ...B, neg: !B.neg } : B);
          return { kind: 'super', neg: A.neg, domExpr: astToStr(nd), logFn: x => Math.max(A.logFn(x), B.logFn(x)) };
        }
        return combinePoly(A.terms, B.terms, sgn);
      }
      if (nd.op === '*') {
        if (A.kind === 'polylog' && A.terms.size === 0) return mkPoly(0, 0, 0);
        if (B.kind === 'polylog' && B.terms.size === 0) return mkPoly(0, 0, 0);
        if (A.kind === 'super' && B.kind === 'polylog') {
          const lb = leadingTerm(B.terms);
          const neg = lb.c < 0 ? !A.neg : A.neg;
          return {
            kind: 'super', neg, domExpr: astToStr(nd),
            logFn: x => A.logFn(x) + Math.log(Math.max(1e-9, Math.abs(lb.c))) + lb.k * Math.log(x) + lb.p * Math.log(Math.log2(x))
          };
        }
        if (B.kind === 'super' && A.kind === 'polylog') {
          const la = leadingTerm(A.terms);
          const neg = la.c < 0 ? !B.neg : B.neg;
          return {
            kind: 'super', neg, domExpr: astToStr(nd),
            logFn: x => B.logFn(x) + Math.log(Math.max(1e-9, Math.abs(la.c))) + la.k * Math.log(x) + la.p * Math.log(Math.log2(x))
          };
        }
        if (A.kind === 'super' && B.kind === 'super') {
          return { kind: 'super', neg: A.neg !== B.neg, domExpr: astToStr(nd), logFn: x => A.logFn(x) + B.logFn(x) };
        }
        return mulPoly(A.terms, B.terms);
      }
      if (nd.op === '/') {
        if (B.kind === 'polylog' && B.terms.size === 0) return { kind: 'error', msg: '表达式存在除以 0。' };
        if (A.kind === 'polylog' && A.terms.size === 0) return mkPoly(0, 0, 0);
        if (A.kind === 'super' && B.kind === 'polylog') {
          const lb = leadingTerm(B.terms);
          return {
            kind: 'super', neg: lb.c < 0 ? !A.neg : A.neg, domExpr: astToStr(nd),
            logFn: x => A.logFn(x) - (Math.log(Math.max(1e-9, Math.abs(lb.c))) + lb.k * Math.log(x) + lb.p * Math.log(Math.log2(x)))
          };
        }
        if (A.kind === 'polylog' && B.kind === 'polylog') {
          const lb = leadingTerm(B.terms);
          const out = new Map();
          for (const t of A.terms.values()) addTerm(out, t.k - lb.k, t.p - lb.p, t.c / lb.c);
          return { kind: 'polylog', terms: out };
        }
        return null;
      }
    }
    if (nd.kind === 'pow') {
      const expC = evalConst(nd.b);
      const A = symbolicEval(nd.a, astToStr, evalNode);
      if (A && (A.kind === 'error' || A.kind === 'unsupported')) return A;
      if (expC !== null) {
        if (!Number.isFinite(expC)) return { kind: 'error', msg: '幂指数无定义。' };
        if (expC === 0) return mkPoly(0, 0, 1);
        if (!A) return null;
        if (A.kind === 'polylog') {
          if (A.terms.size === 0) return expC > 0 ? mkPoly(0, 0, 0) : { kind: 'error', msg: '0 的非正次幂无定义。' };
          if (Number.isInteger(expC) && expC >= 1 && expC <= 6 && A.terms.size <= 5) {
            let acc = mkPoly(0, 0, 1);
            for (let t = 0; t < expC; t++) acc = mulPoly(acc.terms, A.terms);
            return acc;
          }
          const la = leadingTerm(A.terms);
          if (la.c < 0 && !Number.isInteger(expC)) return { kind: 'error', msg: '负数不能求非整数次幂。' };
          return mkPoly(la.k * expC, la.p * expC, Math.pow(la.c, expC));
        }
        if (A.kind === 'super') {
          if (expC > 0) return { kind: 'super', neg: A.neg && Math.abs(expC % 2) === 1, domExpr: astToStr(nd), logFn: x => A.logFn(x) * expC };
          return null;
        }
      }
      const B = symbolicEval(nd.b, astToStr, evalNode);
      if (B && (B.kind === 'error' || B.kind === 'unsupported')) return B;
      if (!A || !B) return null;

      // 非常数指数：检查 c^(a*log n) = n^(a*log2 c) 或真超多项式（c^n, 3^(n/2), log(n)^log(n), n^n）
      const baseC = evalConst(nd.a);
      if (baseC !== null) {
        if (baseC <= 0) return { kind: 'error', msg: '指数函数的底数必须为正数。' };
        if (baseC === 1) return mkPoly(0, 0, 1);
        if (B.kind === 'polylog') {
          const lb = leadingTerm(B.terms);
          if (!lb) return mkPoly(0, 0, 1);
          if (baseC > 1 && lb.c > 0 && Math.abs(lb.k) < 1e-9 && Math.abs(lb.p - 1) < 1e-9) {
            // c^(alpha * log2 n) = n^(alpha * log2 c)
            return mkPoly(lb.c * Math.log2(baseC), 0, 1);
          }
          if (baseC > 1 && lb.c > 0 && (lb.k > 1e-9 || lb.p > 1 + 1e-9)) {
            return {
              kind: 'super', neg: false, domExpr: astToStr(nd),
              logFn: x => Math.log(baseC) * evalPolyAsym(B.terms, x)
            };
          }
        }
        if (baseC > 1 && B.kind === 'super' && !B.neg) {
          return { kind: 'super', neg: false, domExpr: astToStr(nd), logFn: x => Math.log(baseC) * Math.exp(Math.min(500, B.logFn(x))) };
        }
        return null;
      }
      // 底数和指数都随 n 趋向 +∞（如 log(n)^log(n), n^n, n^log(n)）
      const aGrows = A.kind === 'super' || (A.kind === 'polylog' && (() => { const l = leadingTerm(A.terms); return l && l.c > 0 && (l.k > 1e-9 || l.p > 1e-9); })());
      const bGrows = B.kind === 'super' || (B.kind === 'polylog' && (() => { const l = leadingTerm(B.terms); return l && l.c > 0 && (l.k > 1e-9 || l.p > 1e-9); })());
      if (aGrows && bGrows) {
        const logA = A.kind === 'super' ? A.logFn : (x => {
          const l = leadingTerm(A.terms);
          return Math.log(Math.max(1e-9, l.c)) + l.k * Math.log(x) + l.p * Math.log(Math.log2(x));
        });
        const valB = B.kind === 'super' ? (x => Math.exp(Math.min(500, B.logFn(x)))) : (x => evalPolyAsym(B.terms, x));
        return { kind: 'super', neg: false, domExpr: astToStr(nd), logFn: x => valB(x) * logA(x) };
      }
      return null;
    }
    if (nd.kind === 'fn') {
      const A = symbolicEval(nd.a, astToStr, evalNode);
      if (!A || A.kind === 'error' || A.kind === 'unsupported') return A;
      if (nd.fn === 'sqrt') {
        if (A.kind === 'super') {
          if (A.neg) return { kind: 'error', msg: 'sqrt(...) 内参数趋向负值，无实数定义。' };
          return { kind: 'super', neg: false, domExpr: astToStr(nd), logFn: x => 0.5 * A.logFn(x) };
        }
        const la = leadingTerm(A.terms);
        if (!la) return mkPoly(0, 0, 0);
        if (la.c < 0) return { kind: 'error', msg: '当 n 足够大时 sqrt(...) 参数为负，无实数定义。' };
        return mkPoly(la.k / 2, la.p / 2, Math.sqrt(la.c));
      }
      // log / log2
      if (A.kind === 'super') {
        if (A.neg) return { kind: 'error', msg: 'log(...) 内参数为负，无实数定义。' };
        return null; // 如 log(2^n) 交回数值或下层
      }
      const la = leadingTerm(A.terms);
      if (!la || la.c <= 0) return { kind: 'error', msg: '当 n 足够大时 log(...) 参数非正，无实数定义。' };
      if (la.k > 1e-9) return mkPoly(0, 1, la.k);
      if (Math.abs(la.k) <= 1e-9 && la.p > 1e-9) {
        return { kind: 'unsupported', reason: '含嵌套对数 log(log n)，超出标准 n^k · (log n)^p 形式' };
      }
      return mkPoly(0, 0, Math.log2(la.c));
    }
    return null;
  }

  function analyzeAsymptotic(fn, ast, sym) {
    if (sym) {
      if (sym.kind === 'unsupported') {
        return { unsupported: true, reason: sym.reason, superPoly: false, k: NaN, p: NaN, exact: true };
      }
      if (sym.kind === 'super') {
        return { superPoly: true, k: Infinity, p: 0, exact: true, domExpr: sym.domExpr, logFn: sym.logFn };
      }
      if (sym.kind === 'polylog') {
        const lead = leadingTerm(sym.terms);
        return {
          superPoly: false,
          k: Number(lead.k.toFixed(6)),
          p: Number(lead.p.toFixed(6)),
          exact: true,
          multiTerm: sym.terms.size > 1
        };
      }
    }
    // 防幻觉大尺度数值估阶回退
    const v500 = fn(500), v1000 = fn(1000);
    if (!Number.isFinite(v1000) || (v500 > 0 && Math.log2(v1000 / v500) > 40)) {
      return { superPoly: true, k: Infinity, p: 0, exact: false };
    }
    let s1 = 1e6, s2 = 1e10, s3 = 1e14;
    if (Number.isFinite(fn(1e24)) && fn(1e24) > 0) { s1 = 1e9; s2 = 1e15; s3 = 1e24; }
    else if (!Number.isFinite(fn(1e14)) || fn(1e14) <= 0) { s1 = 100; s2 = 300; s3 = 800; }
    const slope = (xA, xB) => (Math.log(fn(xB)) - Math.log(fn(xA))) / (Math.log(xB) - Math.log(xA));
    const m1 = slope(s1, s2), m2 = slope(s2, s3);
    const u1 = 2 / (Math.log(s1) + Math.log(s2)), u2 = 2 / (Math.log(s2) + Math.log(s3));
    if (!Number.isFinite(m1) || !Number.isFinite(m2) || (m2 - m1 > 0.08 && m2 > 3)) {
      return { superPoly: true, k: Infinity, p: 0, exact: false };
    }
    const pEst = (m1 - m2) / (u1 - u2), kEst = m2 - pEst * u2;
    if (Math.abs(pEst) > 10) {
      return { superPoly: true, k: Infinity, p: 0, exact: false };
    }
    const snap = val => {
      for (const c of [-3, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5]) if (Math.abs(val - c) < 0.03) return c;
      return Number(val.toFixed(2));
    };
    return { superPoly: false, k: snap(kEst), p: snap(pEst), exact: false };
  }

  function fmtNumClean(v) {
    const r = Math.round(v);
    if (Math.abs(v - r) < 1e-6) return String(r);
    return Number(v.toFixed(3)).toString();
  }

  function fmtPowerTerm(k, p) {
    let base = '';
    if (Math.abs(k) < 1e-6) base = '';
    else if (Math.abs(k - 1) < 1e-6) base = 'n';
    else if (Math.abs(k - 0.5) < 1e-6) base = '√n';
    else if (Math.abs(k - 2) < 1e-6) base = 'n²';
    else if (Math.abs(k - 3) < 1e-6) base = 'n³';
    else base = `n^${fmtNumClean(k)}`;

    const absP = Math.abs(p);
    let posLog = '';
    if (absP < 1e-6) posLog = '';
    else if (Math.abs(absP - 1) < 1e-6) posLog = 'log n';
    else posLog = `log^${fmtNumClean(absP)} n`;

    if (!base && !posLog) return '1';
    if (p < -1e-6) {
      return `${base || '1'} / ${posLog}`;
    }
    if (base && posLog) return `${base} · ${posLog}`;
    return base || posLog;
  }

  function fmtPowerTermHtml(k, p) {
    let base = '';
    if (Math.abs(k) < 1e-6) base = '';
    else if (Math.abs(k - 1) < 1e-6) base = 'n';
    else if (Math.abs(k - 0.5) < 1e-6) base = '√n';
    else base = `n<sup>${fmtNumClean(k)}</sup>`;

    const absP = Math.abs(p);
    let posLog = '';
    if (absP < 1e-6) posLog = '';
    else if (Math.abs(absP - 1) < 1e-6) posLog = 'log n';
    else posLog = `log<sup>${fmtNumClean(absP)}</sup> n`;

    if (!base && !posLog) return '1';
    if (p < -1e-6) return `${base || '1'} / ${posLog}`;
    if (base && posLog) return `${base} · ${posLog}`;
    return base || posLog;
  }

  function svgSupPow(base, exp) {
    return `${base}<tspan dy="-4.2" font-size="8.5">${escapeHtml(exp)}</tspan><tspan dy="4.2">&#8203;</tspan>`;
  }

  /* ------------------------------------------------------------------------
     数学辅助：解 n / log₂(n) = c 的反超交点 n* & 全尺度紧凑数字格式化（杜绝 1e+21G！）
     ------------------------------------------------------------------------ */
  function solveNOverLogN(c) {
    if (c <= 1.5) return 2;
    let n = Math.max(4, c * Math.log2(c + 2));
    for (let i = 0; i < 20; i++) {
      n = c * Math.log2(Math.max(2, n));
    }
    return n;
  }

  function fmtShort(v) {
    if (!Number.isFinite(v)) return '∞';
    if (v >= 1e18) return v.toExponential(1).replace('+', '');
    if (v >= 1e15) return (v / 1e15).toFixed(1) + 'P';
    if (v >= 1e12) return (v / 1e12).toFixed(1) + 'T';
    if (v >= 1e9) return (v / 1e9).toFixed(1) + 'G';
    if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e4) return (v / 1e3).toFixed(1) + 'k';
    return String(Math.round(v));
  }

  /* ------------------------------------------------------------------------
     通用双曲线坐标系（自适应左侧边距 + 曲线末端标签自动避让防重叠）
     ------------------------------------------------------------------------ */
  function drawCurvePlot(opts) {
    const W = 580, H = 305;
    const mL = 66, mR = 22, mT = 22, mB = 40;
    const pW = W - mL - mR, pH = H - mT - mB;
    const { nMax, curves, crossN, crossLabel, shadeBetween, shadeRightOf, shadeFailRightOf, fixedYMax = null, yLabel = '步数' } = opts;

    const SAMPLES = 120;
    let yMax = fixedYMax || 1;
    const sampled = curves.map(cv => {
      const pts = [];
      for (let i = 1; i <= SAMPLES; i++) {
        const n = 1 + ((nMax - 1) * (i - 1)) / (SAMPLES - 1);
        const y = Math.max(0, cv.fn(n));
        if (!fixedYMax && y > yMax) yMax = y;
        pts.push({ n, y });
      }
      return { ...cv, pts };
    });
    if (!fixedYMax) yMax *= 1.12;

    const sx = n => mL + ((n - 1) / Math.max(1, nMax - 1)) * pW;
    const sy = y => mT + pH - (y / yMax) * pH;

    let svg = '';
    for (let i = 1; i <= 3; i++) {
      const yv = (yMax * i) / 3;
      const y = sy(yv);
      svg += `<line x1="${mL}" y1="${y.toFixed(1)}" x2="${W - mR}" y2="${y.toFixed(1)}" stroke="#efefec" stroke-width="1"/>`;
      svg += `<text x="${mL - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="var(--sub)">${fmtShort(yv)}</text>`;
    }

    if (shadeRightOf && shadeRightOf <= nMax) {
      const x0 = sx(shadeRightOf);
      svg += `<rect x="${x0.toFixed(1)}" y="${mT}" width="${(W - mR - x0).toFixed(1)}" height="${pH}" fill="rgba(61,122,79,0.09)"/>`;
      svg += `<line x1="${x0.toFixed(1)}" y1="${mT}" x2="${x0.toFixed(1)}" y2="${mT + pH}" stroke="#3d7a4f" stroke-width="1.8" stroke-dasharray="5 5"/>`;
      svg += `<text x="${Math.min(W - 140, x0 + 6).toFixed(1)}" y="${mT + 15}" font-size="13" font-weight="600" fill="#2c623d">n₀ = ${Math.ceil(shadeRightOf)} 后始终压住</text>`;
    }

    if (shadeFailRightOf && shadeFailRightOf <= nMax) {
      const x0 = sx(shadeFailRightOf);
      svg += `<rect x="${x0.toFixed(1)}" y="${mT}" width="${(W - mR - x0).toFixed(1)}" height="${pH}" fill="rgba(217,119,87,0.12)"/>`;
      svg += `<line x1="${x0.toFixed(1)}" y1="${mT}" x2="${x0.toFixed(1)}" y2="${mT + pH}" stroke="var(--copper)" stroke-width="1.8" stroke-dasharray="5 5"/>`;
      svg += `<text x="${(x0 + 8).toFixed(1)}" y="${(mT + pH - 12).toFixed(1)}" font-size="13" font-weight="600" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">n* ≈ ${fmtShort(shadeFailRightOf)} 后黑线反超！</text>`;
    }

    if (shadeBetween) {
      const [loIdx, hiIdx] = shadeBetween;
      const lo = sampled[loIdx].pts;
      const hi = sampled[hiIdx].pts;
      const topPath = hi.map((p, i) => `${i ? 'L' : 'M'}${sx(p.n).toFixed(1)} ${sy(p.y).toFixed(1)}`).join('');
      const botPath = [...lo].reverse().map(p => `L${sx(p.n).toFixed(1)} ${sy(p.y).toFixed(1)}`).join('');
      svg += `<path d="${topPath}${botPath}Z" fill="rgba(217,119,87,0.14)"/>`;
    }

    svg += `<path d="M${mL} ${mT}V${mT + pH}H${W - mR}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    [1, Math.round(nMax / 2), Math.round(nMax)].forEach(nv => {
      const x = sx(nv);
      svg += `<line x1="${x.toFixed(1)}" y1="${mT + pH}" x2="${x.toFixed(1)}" y2="${mT + pH + 5}" stroke="var(--ink)" stroke-width="1.6"/>`;
      svg += `<text x="${x.toFixed(1)}" y="${mT + pH + 20}" text-anchor="middle" font-size="12.5" fill="var(--sub)">${fmtShort(nv)}</text>`;
    });
    svg += `<text x="${(mL + pW / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="13" fill="var(--sub)">输入规模 n（视野自动随交点拉远）</text>`;
    svg += `<text x="${mL + 6}" y="${mT - 6}" font-size="12.5" fill="var(--sub)">${yLabel}</text>`;

    // 先绘曲线，再对末端标签做自动垂直防重叠排序（净空 ≥ 20px）
    const endLabels = [];
    sampled.forEach(cv => {
      const d = cv.pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.n).toFixed(1)} ${sy(p.y).toFixed(1)}`).join('');
      const dash = cv.dashed ? `stroke-dasharray="${cv.dashed}"` : '';
      svg += `<path d="${d}" fill="none" stroke="${cv.color}" stroke-width="${cv.width || 2.8}" ${dash}/>`;
      const last = cv.pts[cv.pts.length - 1];
      const rawY = Math.max(mT + 14, Math.min(mT + pH - 12, sy(last.y) + (cv.dy || -10)));
      endLabels.push({ x: sx(last.n) - 4, y: rawY, label: cv.label, color: cv.color });
    });
    endLabels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabels.length; i++) {
      if (endLabels[i].y - endLabels[i - 1].y < 20) {
        const mid = (endLabels[i].y + endLabels[i - 1].y) / 2;
        endLabels[i - 1].y = Math.max(mT + 14, mid - 10.5);
        endLabels[i].y = Math.min(mT + pH - 12, endLabels[i - 1].y + 21);
      }
    }
    endLabels.forEach(lb => {
      svg += `<text x="${lb.x.toFixed(1)}" y="${lb.y.toFixed(1)}" text-anchor="end" font-size="13.5" font-weight="600" fill="${lb.color}" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${lb.label}</text>`;
    });

    if (crossN && crossN >= 1 && crossN <= nMax) {
      const cy = curves[0].fn(crossN);
      const cx = sx(crossN), py = sy(cy);
      svg += `<circle cx="${cx.toFixed(1)}" cy="${py.toFixed(1)}" r="5.5" fill="var(--orange)" stroke="#fff" stroke-width="2"/>`;
      svg += `<text x="${Math.min(W - 115, cx + 9).toFixed(1)}" y="${Math.max(mT + 18, py - 10).toFixed(1)}" font-size="13" font-weight="600" fill="var(--copper)" style="paint-order:stroke;stroke:#fff;stroke-width:5px;">${crossLabel || `交点 n=${fmtShort(crossN)}`}</text>`;
    }

    return svg;
  }

  /* ------------------------------------------------------------------------
     全讲统一平滑动态递归树引擎（rAF 同步插值节点 + 树枝 + 液压柱宽，严格防重叠/防溢出）
     ------------------------------------------------------------------------ */
  function fmtCompactNum(v) {
    if (!Number.isFinite(v)) return '>1e308';
    if (v >= 1e18) return v.toExponential(1).replace('+', '');
    if (v >= 1e15) return (v / 1e15).toFixed(1) + 'P';
    if (v >= 1e12) return (v / 1e12).toFixed(1) + 'T';
    if (v >= 1e9) return (v / 1e9).toFixed(1) + 'G';
    if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e4) return (v / 1e3).toFixed(0) + 'k';
    if (v >= 100) return String(Math.round(v));
    if (v >= 10) return v.toFixed(1).replace(/\.0$/, '');
    return v.toFixed(2).replace(/\.?0+$/, '');
  }

  function substExprForLevel(clean, b, lv, maxR) {
    if (lv === 0) return clean.length <= 7 ? clean : 'f(n)';
    const div = Number(Math.pow(b, lv).toFixed(1));
    const divS = String(div);
    if (clean === 'n' && divS.length <= 3) return `n/${divS}`;
    if ((clean === 'n^2' || clean === 'n²') && maxR >= 15 && divS.length <= 2) return `(n/${divS})²`;
    if (clean === 'n^2' || clean === 'n²') return `f(n/${divS})`;
    if (clean.length <= 5 && maxR >= 16) return clean.replace(/\bn\b/g, `(n/${divS})`);
    return `f(n/${divS})`;
  }

  function renderDynamicTreeSvg(svgEl, a, b, fn, clean, asym, E, opts) {
    if (!svgEl) return;
    const { shownDepth = 3, showNum = true, nVal = 64, animate = true } = opts || {};
    const W = 640, H = 326;
    // 左侧留足 32px 给 L0..L2 与 ×点数 标签，彻底杜绝 L2 压圆；右侧留足 140px 给总代价文字，绝不超 640！
    const treeL = 32, treeR = 352, treeCx = (treeL + treeR) / 2;
    const sepX = 362, barX = 374, barMaxW = 122;
    const rowY = [48, 126, 204, 284];

    // 真实代入 nVal 计算每层单点值与整层总代价（处理大常数减项与高次幂溢出）
    let nSafe = asym.superPoly ? Math.min(nVal, 24) : Math.max(2, nVal);
    if (!asym.superPoly && (!Number.isFinite(fn(nSafe)) || fn(nSafe) <= 0)) {
      for (const cand of [1024, 1e4, 1e6]) {
        const v = fn(cand);
        if (Number.isFinite(v) && v > 0) { nSafe = cand; break; }
      }
    }
    const rawNodeVals = [0, 1, 2].map(lv => {
      const subN = Math.max(1.001, nSafe / Math.pow(b, lv));
      const v = fn(subN);
      return Number.isFinite(v) && v > 0 ? v : NaN;
    });
    const useRatioFallback = rawNodeVals.some(v => !Number.isFinite(v)) && !asym.superPoly && Number.isFinite(asym.k);
    const ratioK = Number.isFinite(asym.k) ? a / Math.pow(b, asym.k) : 1;
    const nodeVals = [0, 1, 2].map(lv => useRatioFallback ? Math.pow(1 / Math.pow(b, asym.k), lv) : (Number.isFinite(rawNodeVals[lv]) ? rawNodeVals[lv] : 1e18));
    const rowTotals = [0, 1, 2].map(lv => useRatioFallback ? Math.pow(ratioK, lv) : Math.pow(a, lv) * nodeVals[lv]);
    const leafCount = Math.pow(a, Math.log(Math.max(2, nSafe)) / Math.log(b));
    const leafTotal = useRatioFallback ? Math.pow(ratioK, 3) : (Number.isFinite(leafCount) ? leafCount : 1e300);
    const allTotals = [...rowTotals, leafTotal];

    const visibleTotals = allTotals.slice(0, shownDepth + 1);
    const maxTot = Math.max(...visibleTotals, 1e-9);

    if (!svgEl.querySelector('.rtBarsG')) {
      let barsInit = '';
      for (let lv = 0; lv < 4; lv++) {
        const y = rowY[lv];
        barsInit +=
          `<g class="rtBarRow" data-lv="${lv}">` +
          `<rect x="${barX}" y="${y - 11}" width="${barMaxW}" height="22" rx="3" fill="#f2f2ef"/>` +
          `<rect class="rtBarRect" x="${barX}" y="${y - 11}" width="8" height="22" rx="3" fill="var(--ink)"/>` +
          `<text class="rtBarTxt" x="${barX + barMaxW + 7}" y="${y + 4}" font-size="11.5" font-weight="600" fill="var(--sub)"></text>` +
          `</g>`;
      }
      svgEl.innerHTML =
        `<text class="rtHeadL" x="${treeCx}" y="17" text-anchor="middle" font-size="13" font-weight="600" fill="var(--sub)"></text>` +
        `<text class="rtHeadR" x="${barX + barMaxW / 2 + 24}" y="17" text-anchor="middle" font-size="13" font-weight="600" fill="var(--sub)"></text>` +
        `<line x1="${sepX}" y1="24" x2="${sepX}" y2="${H - 10}" stroke="#ecece9" stroke-width="1.5" stroke-dasharray="4 5"/>` +
        `<g class="rtEdgesG"></g><g class="rtNodesG"></g><g class="rtExtraLbl"></g><g class="rtBarsG">${barsInit}</g>`;
    }

    const intA = Math.max(1, Math.round(a));
    const aNote = Math.abs(a - intA) > 1e-6 ? `${a}（取整画 ${intA} 支）` : `${a} 支`;
    svgEl.querySelector('.rtHeadL').textContent = `递归树（每点分 ${aNote}，规模 ÷${b}）`;
    svgEl.querySelector('.rtHeadR').textContent = (showNum && !useRatioFallback)
      ? (asym.superPoly ? `第 i 层总代价（防溢出限 n=${nSafe}）` : `第 i 层总代价（代入 n=${fmtShort(nSafe)}）`)
      : `各层相对总代价（相对 L0）`;

    const l1Cnt = Math.min(intA, 5);
    const l2Per = intA === 1 ? 1 : intA === 2 ? 2 : intA === 3 ? 3 : 2;
    const nodeR0 = l1Cnt >= 4 ? 14.5 : 17.5;
    const nodeR2 = l1Cnt >= 5 ? 11.5 : l1Cnt >= 3 ? 13 : 16.5;

    const eps = asym.exact ? 1e-6 : 0.02;
    const leafDom = !asym.superPoly && !asym.unsupported && asym.k < E - eps;
    const rootDom = asym.superPoly || (!asym.unsupported && asym.k > E + eps);
    const evenDom = !asym.superPoly && !asym.unsupported && Math.abs(asym.k - E) <= eps;

    const targetNodes = [];
    const targetEdges = [];

    // L0
    targetNodes.push({
      id: 'r0', lv: 0, x: treeCx, y: rowY[0], px: treeCx, py: rowY[0],
      r: nodeR0, fill: rootDom ? 'var(--orange)' : '#fff',
      lbl: (showNum && !useRatioFallback) ? fmtCompactNum(nodeVals[0]) : substExprForLevel(clean, b, 0, nodeR0)
    });

    // L1（严格落在 [treeL + nodeR0 + 18, treeR - nodeR0 - 18] 内，左缘距 L1/L2 列至少 12px 净空！）
    const l1List = [];
    if (shownDepth >= 1) {
      const span1 = l1Cnt === 1 ? 0 : l1Cnt === 2 ? 156 : l1Cnt === 3 ? 200 : l1Cnt === 4 ? 228 : 244;
      const lbl1 = (showNum && !useRatioFallback) ? fmtCompactNum(nodeVals[1]) : substExprForLevel(clean, b, 1, nodeR0);
      for (let j = 0; j < l1Cnt; j++) {
        const x = l1Cnt === 1 ? treeCx : treeCx - span1 / 2 + (span1 * j) / (l1Cnt - 1);
        const nd = { id: `r1_${j}`, lv: 1, x, y: rowY[1], px: treeCx, py: rowY[0], r: nodeR0, fill: '#fff', lbl: lbl1 };
        l1List.push(nd);
        targetNodes.push(nd);
        targetEdges.push({ id: `e_r0_${nd.id}`, from: 'r0', to: nd.id, sw: 2.0 });
      }
    }

    // L2（l1Cnt=5 时：r1_0=70, subGap=14 ⇒ 最左圆心=56, 左缘=44.5，距左侧 L2 标签列(x<=26) 净空 18.5px，绝不压圆！）
    if (shownDepth >= 2) {
      const subGap = l1Cnt === 1 ? 0 : l1Cnt === 2 ? 38 : l1Cnt === 3 ? 29 : l1Cnt === 4 ? 18 : 14;
      const lbl2 = (showNum && !useRatioFallback) ? fmtCompactNum(nodeVals[2]) : substExprForLevel(clean, b, 2, nodeR2);
      l1List.forEach((par, pi) => {
        for (let j = 0; j < l2Per; j++) {
          const x = l2Per === 1 ? par.x : par.x - subGap + (2 * subGap * j) / (l2Per - 1);
          const nd = { id: `r2_${pi}_${j}`, lv: 2, x, y: rowY[2], px: par.x, py: par.y, r: nodeR2, fill: '#fff', lbl: lbl2 };
          targetNodes.push(nd);
          targetEdges.push({ id: `e_${par.id}_${nd.id}`, from: par.id, to: nd.id, sw: l1Cnt >= 3 ? 1.5 : 1.9 });
        }
      });
    }

    // 叶子层（L3）
    if (shownDepth >= 3) {
      const leafXs = intA === 1 ? [treeCx] : [64, 114, 164, 214, 264, 314];
      leafXs.forEach((lx, idx) => {
        targetNodes.push({
          id: `leaf_${idx}`, lv: 3, x: lx, y: rowY[3], px: lx, py: rowY[3] - 26,
          r: 12, fill: leafDom ? 'var(--orange)' : '#fff', lbl: '1'
        });
      });
    }

    // 左侧专用层号与总数列（x=2..36，完全独立于树枝区，绝不压圆、绝不压斜线！）
    let extraLabels = '';
    for (let lv = 0; lv <= Math.min(shownDepth, 2); lv++) {
      extraLabels += `<text x="4" y="${rowY[lv] + 4}" font-size="11.5" font-weight="600" fill="var(--sub)">L${lv}</text>`;
      const drawnCnt = lv === 0 ? 1 : lv === 1 ? l1List.length : l1List.length * l2Per;
      const realCnt = Math.round(Math.pow(intA, lv));
      if (lv > 0 && realCnt > drawnCnt) {
        extraLabels += `<text x="4" y="${rowY[lv] + 17}" font-size="9.5" font-weight="700" fill="var(--copper)">×${fmtCompactNum(realCnt)}</text>`;
      }
    }
    if (shownDepth >= 3) {
      extraLabels += `<text x="${treeCx}" y="247" text-anchor="middle" font-size="17" fill="var(--sub)" letter-spacing="5">⋮  ⋮  ⋮</text>`;
      extraLabels += `<text x="4" y="${rowY[3] + 4}" font-size="11.5" font-weight="600" fill="var(--sub)">叶</text>`;
      if (intA > 1) {
        const leafLabel = Number.isFinite(leafCount) ? `×${fmtCompactNum(leafCount)}` : '×∞';
        extraLabels += `<text x="4" y="${rowY[3] + 17}" font-size="9.5" font-weight="700" fill="var(--copper)">${leafLabel}</text>`;
      }
    }
    svgEl.querySelector('.rtExtraLbl').innerHTML = extraLabels;

    // 准备节点/连线插值起止态（rAF 同步驱动树枝和圆圈）
    const prevState = svgEl._rtState || {};
    if (svgEl._rtRaf) { cancelAnimationFrame(svgEl._rtRaf); svgEl._rtRaf = 0; }

    const edgesG = svgEl.querySelector('.rtEdgesG');
    const nodesG = svgEl.querySelector('.rtNodesG');
    const liveNodeIds = new Set(targetNodes.map(n => n.id));
    const liveEdgeIds = new Set(targetEdges.map(e => e.id));

    [...nodesG.querySelectorAll('.rtNode')].forEach(g => { if (!liveNodeIds.has(g.dataset.nid)) g.remove(); });
    [...edgesG.querySelectorAll('.rtEdge')].forEach(l => { if (!liveEdgeIds.has(l.dataset.eid)) l.remove(); });

    const nodeEntries = targetNodes.map(nd => {
      let g = nodesG.querySelector(`.rtNode[data-nid="${nd.id}"]`);
      const old = prevState[nd.id];
      const sx = old ? old.x : nd.px;
      const sy = old ? old.y : nd.py;
      const sa = old ? 1 : 0;
      if (!g) {
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'rtNode');
        g.dataset.nid = nd.id;
        nodesG.appendChild(g);
      }
      // 字号严格受圆直径与文本宽度双重约束，确保 100% 文本严丝合缝待在圆内（含 b=1.1 符号模式）
      const units = [...String(nd.lbl)].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 1.05 : 0.65), 0);
      const maxInnerW = nd.r * 1.56;
      const fz = Math.min(11.8, Math.max(6.0, maxInnerW / Math.max(1.2, units)));
      g.innerHTML =
        `<circle cx="0" cy="0" r="${nd.r}" fill="${nd.fill}" stroke="var(--ink)" stroke-width="${nd.r < 14 ? 1.85 : 2.35}"/>` +
        `<text x="0" y="${(fz * 0.36).toFixed(1)}" text-anchor="middle" font-size="${fz.toFixed(1)}" font-weight="700" fill="var(--ink)">${escapeHtml(nd.lbl)}</text>`;
      return { id: nd.id, g, sx, sy, tx: nd.x, ty: nd.y, sa, r: nd.r };
    });

    const edgeEntries = targetEdges.map(ed => {
      let line = edgesG.querySelector(`.rtEdge[data-eid="${ed.id}"]`);
      if (!line) {
        line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('class', 'rtEdge');
        line.dataset.eid = ed.id;
        line.setAttribute('stroke', 'var(--ink)');
        line.setAttribute('stroke-linecap', 'round');
        edgesG.appendChild(line);
      }
      line.setAttribute('stroke-width', String(ed.sw));
      return { ...ed, line };
    });

    const curPos = {};
    function applyFrame(t) {
      const ease = 1 - Math.pow(1 - t, 3);
      nodeEntries.forEach(en => {
        const cx = en.sx + (en.tx - en.sx) * ease;
        const cy = en.sy + (en.ty - en.sy) * ease;
        const sc = en.sa === 1 ? 1 : 0.58 + 0.42 * ease;
        const op = en.sa === 1 ? 1 : Math.min(1, ease * 1.25);
        en.g.setAttribute('transform', `translate(${cx.toFixed(2)},${cy.toFixed(2)}) scale(${sc.toFixed(3)})`);
        en.g.style.opacity = op.toFixed(3);
        curPos[en.id] = { x: cx, y: cy, r: en.r };
      });
      edgeEntries.forEach(ed => {
        const p1 = curPos[ed.from], p2 = curPos[ed.to];
        if (!p1 || !p2) return;
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) { ed.line.style.opacity = '0'; return; }
        const ux = dx / dist, uy = dy / dist;
        ed.line.setAttribute('x1', (p1.x + ux * p1.r).toFixed(1));
        ed.line.setAttribute('y1', (p1.y + uy * p1.r).toFixed(1));
        ed.line.setAttribute('x2', (p2.x - ux * p2.r).toFixed(1));
        ed.line.setAttribute('y2', (p2.y - uy * p2.r).toFixed(1));
        ed.line.style.opacity = Math.min(1, dist / 24).toFixed(3);
      });
      svgEl._rtState = { ...curPos };
    }

    const needAnim = animate && nodeEntries.some(en => Math.hypot(en.tx - en.sx, en.ty - en.sy) > 0.5 || en.sa < 1);
    if (!needAnim) {
      applyFrame(1);
    } else {
      const dur = 360;
      const t0 = performance.now();
      applyFrame(0);
      function tick(now) {
        const p = Math.min(1, (now - t0) / dur);
        applyFrame(p);
        if (p < 1) svgEl._rtRaf = requestAnimationFrame(tick);
        else svgEl._rtRaf = 0;
      }
      svgEl._rtRaf = requestAnimationFrame(tick);
    }

    // 原地更新右侧 4 根柱子宽度（右侧标签空间 135px，永不超出 viewBox 640！）
    const eStr = Math.abs(E - Math.round(E)) < 1e-4 ? String(Math.round(E)) : E.toFixed(2);
    svgEl.querySelectorAll('.rtBarRow').forEach(row => {
      const lv = Number(row.dataset.lv);
      const hidden = lv > shownDepth;
      row.style.opacity = hidden ? '0.12' : '1';
      const rect = row.querySelector('.rtBarRect');
      const txtEl = row.querySelector('.rtBarTxt');
      if (hidden) {
        rect.setAttribute('width', '4');
        txtEl.textContent = '';
        return;
      }
      const val = allTotals[lv];
      const bw = Math.max(8, Math.min(barMaxW, (val / maxTot) * barMaxW));
      const isHot = (lv === 0 && rootDom) || (lv === 3 && leafDom) || evenDom;
      rect.setAttribute('width', bw.toFixed(1));
      rect.setAttribute('fill', isHot ? 'var(--orange)' : 'var(--ink)');
      txtEl.setAttribute('fill', isHot ? 'var(--copper)' : 'var(--sub)');
      let labelText = '';
      let labelHtml = null;
      if (lv === 3) {
        if (showNum && !useRatioFallback) {
          labelText = `≈${fmtCompactNum(leafTotal)} (n^${eStr})`;
          labelHtml = `≈${escapeHtml(fmtCompactNum(leafTotal))} (${svgSupPow('n', eStr)})`;
        } else {
          labelText = `叶 ≈ n^${eStr}`;
          labelHtml = `叶 ≈ ${svgSupPow('n', eStr)}`;
        }
      } else {
        const rel = val / Math.max(1e-9, rowTotals[0]);
        const relStr = rel >= 1000 ? fmtCompactNum(rel) : rel < 0.01 ? rel.toExponential(1).replace('+', '') : Number(rel.toFixed(2));
        labelText = (showNum && !useRatioFallback) ? `总 ${fmtCompactNum(val)}` : `${relStr}·f(n)`;
      }
      const maxTxtW = W - (barX + barMaxW + 10);
      const estW = [...labelText].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 11.5 : 6.8), 0);
      txtEl.setAttribute('font-size', estW > maxTxtW ? Math.max(9.2, (11.5 * maxTxtW) / estW).toFixed(1) : '11.5');
      if (labelHtml) txtEl.innerHTML = labelHtml;
      else txtEl.textContent = labelText;
    });
    return { usedRatioFallback: useRatioFallback, nSafe };
  }

  function stopStoryTimers() {
    if (state.s3Timer) { clearInterval(state.s3Timer); state.s3Timer = 0; }
  }

  /* ------------------------------------------------------------------------
     8 屏渲染
     ------------------------------------------------------------------------ */
  const mount = $('#storyMount');

  function renderScreen() {
    stopStoryTimers();
    const idx = state.screen;
    $('#btnPrev').hidden = idx === 0;
    $('#btnNextLabel').textContent = idx === SCREENS.length - 1 ? '进入自由沙盒' : '下一屏';

    if (idx === 0) renderS1();
    else if (idx === 1) renderS2();
    else if (idx === 2) renderS3();
    else if (idx === 3) renderS4();
    else if (idx === 4) renderSFormula();
    else if (idx === 5) renderS5();
    else if (idx === 6) renderS6();
    else if (idx === 7) renderS7();
    else renderS8();

    shell.updateProgress('story', idx);
  }

  // 屏 1：为什么忽略常数只看增长阶（直接丝滑拖 n）
  function renderS1() {
    $('#storyEyebrow').textContent = '连续拖动规模 n，观察交点前后的彻底逆转';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s1Svg" viewBox="0 0 580 305" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">换台电脑秒表数字就变，怎么比算法快慢？</h2>` +
      `<p class="promptText">不靠硬件秒表，看步数随规模 <b>n</b> 的增长阶次。向右拖 <b>n</b>：常数 100 起步虽高，越过交点后便被高阶 n² 迅速拉开。</p>` +
      `<label class="leanSlider">规模上限 n <input type="range" id="s1N" min="20" max="260" step="1" value="${state.s1N}"><b id="s1Val">${state.s1N}</b></label>` +
      `<div class="formulaReveal" id="s1Rev"></div>` +
      `<details class="cornerNote"><summary>常见增长阶次与同题演进（如最大子段和）</summary><div class="noteBody">1 ≪ log n ≪ √n ≪ n ≪ n log n ≪ n² ≪ 2ⁿ ≪ n!（Stirling：n! ≈ √(2πn)(n/e)ⁿ）。例如最大子段和从三层循环 O(n³) → 累和 O(n²) → 分治 O(n log n) → 一趟扫描 O(n)，规模上千时低阶算法快出几个数量级。</div></details>` +
      `</div></div>`;

    function updateS1() {
      const n = state.s1N;
      const passed = n > 100;
      $('#s1Val').textContent = n;
      const rev = $('#s1Rev');
      rev.classList.toggle('isMuted', !passed);
      rev.innerHTML = passed
        ? '常数 100 只推迟交点，<strong>增长阶决定最终胜负</strong>。'
        : '继续把 n 拖过 100，看橙线发生什么。';
      $('#s1Svg').innerHTML = drawCurvePlot({
        nMax: n,
        crossN: 100,
        curves: [
          { label: '100n', fn: x => 100 * x, color: 'var(--ink)', width: 2.6, dy: 18 },
          { label: 'n²', fn: x => x * x, color: 'var(--orange)', width: 3.1, dy: -8 }
        ]
      });
    }
    updateS1();
    $('#s1N').addEventListener('input', e => { state.s1N = Number(e.target.value); updateS1(); });
  }

  // 屏 2：O / Ω / Θ 与“无论 c 调多大，n² 必反超 c·n log n”（彻底取消小上限，支持一键 ×2/×10 自动追交点！）
  function renderS2() {
    const m = state.s2Mode;
    $('#storyEyebrow').textContent = m === 'fail' ? '试着把 c 一路翻倍到 100、1000，看视野里黑线照样反超！' : '拖动滑块或切换模式，一眼看清上界 O、夹紧 Θ 与反例';

    let ctrlHtml = '';
    if (m === 'quad') {
      ctrlHtml = `<label class="leanSlider">倍数 c <input type="range" id="s2C" min="1" max="5" step="0.02" value="${state.s2C}"><b id="s2Val">${state.s2C.toFixed(2)}</b></label>`;
    } else if (m === 'fail') {
      // 对数滑块：pos ∈ [10, 150] 映射到 c = 10^(pos/25)，即 c ∈ [2.5, 10^6]，与 ×2/×10 按钮完全同域！
      const pos = Math.min(150, Math.max(10, Math.round(Math.log10(Math.max(1, state.s2FailC)) * 25)));
      ctrlHtml =
        `<label class="leanSlider">任意倍数 c <input type="range" id="s2FailRange" min="10" max="150" step="0.5" value="${pos}"><b id="s2Val">${fmtShort(state.s2FailC)}</b></label>` +
        `<div class="leanCtrl"><button class="sketchBtn" id="s2Double">再 ×2 加大 c</button><button class="sketchBtn" id="s2Ten">直接 ×10！</button><button class="back" id="s2ResetC">重置 c=4</button></div>`;
    }

    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s2Svg" viewBox="0 0 580 305" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">${m === 'quad' ? '压住曲线上界：什么是 Big-O' : m === 'theta' ? '上下夹紧带：什么是 Θ' : '反例：无论 c 多大，n² 总会超过！'}</h2>` +
      `<p class="promptText" id="s2Prompt"></p>` +
      ctrlHtml +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-m2="quad" aria-pressed="${m === 'quad'}">上界 O(n²)</button>` +
      `<button class="pillBtn" data-m2="theta" aria-pressed="${m === 'theta'}">夹紧 Θ(n²)</button>` +
      `<button class="pillBtn isOrange" data-m2="fail" aria-pressed="${m === 'fail'}">反例：n² vs c·n log n</button>` +
      `</div>` +
      `<div class="formulaReveal" id="s2Rev"></div>` +
      `<details class="cornerNote"><summary>查看严格定义（O / Ω / Θ / o / ω）</summary><div class="noteBody">O(g)：∃ c>0, n₀ 使 n≥n₀ 时 f(n) ≤ c·g(n)；Ω(g) 相反为下界；Θ(g) = O(g) ∩ Ω(g)。反例中 lim (n² / n log n) = lim (n / log n) = ∞（洛必达法则），故不存在任何有限 c 能永远压住，即 n² ∈ ω(n log n) 且 n² ∉ O(n log n)。</div></details>` +
      `</div></div>`;

    function updateS2() {
      const rev = $('#s2Rev');
      if (m === 'quad') {
        const c = state.s2C;
        const ok = c > 2;
        const n0 = ok ? 15 / (c - 2) : null;
        $('#s2Prompt').textContent = '连续拖动倍数 c，把橙线抬到某个门槛 n₀ 之后再也不被黑线超过。';
        $('#s2Val').textContent = c.toFixed(2);
        rev.classList.toggle('isMuted', !ok);
        rev.innerHTML = ok
          ? (n0 <= 60 ? `n ≥ ${Math.ceil(n0)} 后始终 f(n) ≤ ${c.toFixed(2)}·n² → <strong>f ∈ O(n²)</strong>` : `c = ${c.toFixed(2)} > 2 已成立，交点在 n₀ = ${Math.ceil(n0)} → <strong>f ∈ O(n²)</strong>`)
          : 'c ≤ 2 时永远盖不住，把 c 拖过 2.00 试试。';
        $('#s2Svg').innerHTML = drawCurvePlot({
          nMax: 60, fixedYMax: 5 * 3600 * 1.05,
          shadeRightOf: ok && n0 <= 60 ? n0 : null,
          curves: [
            { label: 'f(n) = 2n²+15n', fn: x => 2 * x * x + 15 * x, color: 'var(--ink)', width: 2.8, dy: 16 },
            { label: `${c.toFixed(2)}·n²`, fn: x => c * x * x, color: 'var(--orange)', width: 2.8, dashed: '7 5', dy: -10 }
          ]
        });
      } else if (m === 'theta') {
        $('#s2Prompt').textContent = '上界 O 与下界 Ω 一起把曲线夹在两条同阶曲线之间，就是紧确界 Θ。';
        rev.classList.remove('isMuted');
        rev.innerHTML = '2n² ≤ 3n²+10n ≤ 4n²（n ≥ 10）→ <strong>3n²+10n ∈ Θ(n²)</strong>。';
        $('#s2Svg').innerHTML = drawCurvePlot({
          nMax: 50, shadeBetween: [2, 1],
          curves: [
            { label: 'f(n) = 3n²+10n', fn: x => 3 * x * x + 10 * x, color: 'var(--ink)', width: 3, dy: 4 },
            { label: '上界 4n² (O)', fn: x => 4 * x * x, color: 'var(--orange)', width: 2.4, dashed: '6 5', dy: -10 },
            { label: '下界 2n² (Ω)', fn: x => 2 * x * x, color: '#656562', width: 2.4, dashed: '4 4', dy: 16 }
          ]
        });
      } else {
        const c = state.s2FailC;
        const nStar = solveNOverLogN(c);
        const nView = Math.max(20, nStar * 1.48); // 自动拉远视野，始终把交点放在 2/3 处！
        $('#s2Prompt').textContent = '不管你把倍数 c 拉得多大，只要把规模放大到交点 n* 以后，黑线 n² 依然稳稳反超！';
        $('#s2Val').textContent = c >= 100 ? fmtShort(c) : c.toFixed(1);
        rev.classList.remove('isMuted');
        rev.innerHTML = `设 c = <b>${c >= 100 ? fmtShort(c) : c.toFixed(1)}</b>：只要 n 超过 <strong>n* ≈ ${fmtShort(nStar)}</strong>，就有 n/log₂n > c → <strong>n² ∉ O(n log n)</strong>。`;
        $('#s2Svg').innerHTML = drawCurvePlot({
          nMax: nView,
          crossN: nStar,
          crossLabel: `反超 n*≈${fmtShort(nStar)}`,
          shadeFailRightOf: nStar,
          curves: [
            { label: 'f(n) = n²', fn: x => x * x, color: 'var(--ink)', width: 2.8, dy: -12 },
            { label: `${c >= 100 ? fmtShort(c) : c.toFixed(1)}·n log₂n`, fn: x => c * x * Math.log2(Math.max(2, x)), color: 'var(--orange)', width: 2.8, dashed: '7 5', dy: -14 }
          ]
        });
      }
    }

    updateS2();
    if ($('#s2C')) {
      $('#s2C').addEventListener('input', e => { state.s2C = Number(e.target.value); updateS2(); });
    }
    if ($('#s2FailRange')) {
      $('#s2FailRange').addEventListener('input', e => {
        state.s2FailC = Math.pow(10, Number(e.target.value) / 25);
        updateS2();
      });
      $('#s2Double').onclick = () => {
        state.s2FailC = Math.min(1e6, state.s2FailC * 2);
        $('#s2FailRange').value = Math.min(150, Math.log10(state.s2FailC) * 25);
        updateS2();
      };
      $('#s2Ten').onclick = () => {
        state.s2FailC = Math.min(1e6, state.s2FailC * 10);
        $('#s2FailRange').value = Math.min(150, Math.log10(state.s2FailC) * 25);
        updateS2();
      };
      $('#s2ResetC').onclick = () => {
        state.s2FailC = 4;
        $('#s2FailRange').value = Math.log10(4) * 25;
        updateS2();
      };
    }
    mount.querySelectorAll('[data-m2]').forEach(b => {
      b.onclick = () => { state.s2Mode = b.dataset.m2; renderS2(); };
    });
  }

  // 屏 3：把递归画成树（归并型 2T(n/2)+n 原地平滑逐层生长，绝不销毁 SVG！）
  function renderS3() {
    $('#storyEyebrow').textContent = '点击展开下一层或自动播放，观察枝条长出与右侧横柱原地伸展';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s3Svg" viewBox="0 0 640 326" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">递归数不出循环层数？把它展开成树！</h2>` +
      `<p class="promptText">以归并排序 <code>T(n)=2T(n/2)+n</code> 为例：每次分 2 份、规模折半。逐层展开，看看每层合起来花多少。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="back" id="s3Back">← 上一步</button>` +
      `<button class="sketchBtn" id="s3Exp"></button>` +
      `<button class="pillBtn" id="s3Auto">▶ 逐层动画</button>` +
      `<button class="pillBtn" id="s3Mode"></button>` +
      `<button class="back" id="s3Rst">收起</button>` +
      `</div>` +
      `<div class="formulaReveal" id="s3Rev"></div>` +
      `</div></div>`;

    const svgEl = $('#s3Svg');
    function updateS3() {
      const d = state.s3Depth;
      const done = d >= 3;
      const expBtn = $('#s3Exp');
      expBtn.disabled = done;
      expBtn.textContent = done ? '已展开到底' : `展开下一层 (${d}/3)`;
      $('#s3Back').disabled = (d === 0);
      $('#s3Rst').hidden = d === 0;
      $('#s3Mode').textContent = state.s3ShowNum ? '切回符号 n' : '代入 n=64 看实数';
      const rev = $('#s3Rev');
      rev.classList.toggle('isMuted', !done);
      rev.innerHTML = done
        ? '每层横柱一样长（合起来都是 n），一共 log₂n 层 → <strong>总代价 Θ(n log n)</strong>。'
        : `当前展开到第 L${d} 层：点「展开下一层」或「▶ 逐层动画」，看子问题如何分裂。`;
      renderDynamicTreeSvg(svgEl, 2, 2, x => x, 'n', { superPoly: false, k: 1, p: 0 }, 1, {
        shownDepth: d, showNum: state.s3ShowNum, nVal: 64, animate: true
      });
    }

    updateS3();
    $('#s3Back').onclick = () => {
      stopStoryTimers();
      if (state.s3Depth > 0) { state.s3Depth--; updateS3(); }
    };
    $('#s3Exp').onclick = () => {
      stopStoryTimers();
      if (state.s3Depth < 3) { state.s3Depth++; updateS3(); }
    };
    $('#s3Rst').onclick = () => {
      stopStoryTimers();
      state.s3Depth = 0;
      updateS3();
    };
    $('#s3Mode').onclick = () => {
      state.s3ShowNum = !state.s3ShowNum;
      updateS3();
    };
    $('#s3Auto').onclick = () => {
      stopStoryTimers();
      state.s3Depth = 0;
      updateS3();
      state.s3Timer = setInterval(() => {
        if (state.s3Depth >= 3) { stopStoryTimers(); return; }
        state.s3Depth++;
        updateS3();
      }, 480);
    };
  }

  // 屏 4：切换三种倾斜（原地平滑变形：3 叉 ↔ 2 叉 ↔ 5 叉，柱子液压伸缩！）
  function renderS4() {
    const cfgs = {
      root: { a: 3, b: 4, k: 2, fn: x => x * x, clean: 'n^2', E: Math.log(3) / Math.log(4), eq: '3T(n/4) + n²', rText: '公比 r = 3/16 < 1，每往下走一层迅速变短 → <strong>顶层根占大头</strong>。' },
      even: { a: 2, b: 2, k: 1, fn: x => x, clean: 'n', E: 1, eq: '2T(n/2) + n', rText: '公比 r = 2/2 = 1，每层一样宽 → <strong>各层平分，总和 = 层数 × f(n)</strong>。' },
      leaf: { a: 9, b: 3, k: 1, fn: x => x, clean: 'n', E: 2, eq: '9T(n/3) + n', rText: '公比 r = 9/3 = 3 > 1，每往下走一层扩大 3 倍 → <strong>最底层叶子占大头</strong>。' }
    };
    $('#storyEyebrow').textContent = '切换三个经典方程，观察树枝实时张合与右侧柱形的三种几何形态';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s4Svg" viewBox="0 0 640 326" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">递归树只有三种倾斜形状</h2>` +
      `<p class="promptText">决定柱长变短还是变长的，就是相邻两层的比值 <b>r = a / b<sup>k</sup></b>。切换按钮看树形与柱形实时变换。</p>` +
      `<div class="leanCtrl">` +
      `<button class="pillBtn" data-k4="root">变轻：3T(n/4)+n²</button>` +
      `<button class="pillBtn" data-k4="even">持平：2T(n/2)+n</button>` +
      `<button class="pillBtn isOrange" data-k4="leaf">变重：9T(n/3)+n</button>` +
      `</div>` +
      `<div class="formulaReveal" id="s4Rev"></div>` +
      `</div></div>`;

    const svgEl = $('#s4Svg');
    function updateS4() {
      const c = cfgs[state.s4Kind];
      mount.querySelectorAll('[data-k4]').forEach(b => {
        b.setAttribute('aria-pressed', String(b.dataset.k4 === state.s4Kind));
      });
      $('#s4Rev').innerHTML = c.rText;
      renderDynamicTreeSvg(svgEl, c.a, c.b, c.fn, c.clean, { superPoly: false, k: c.k, p: 0 }, c.E, {
        shownDepth: 3, showNum: false, nVal: 64, animate: true
      });
    }
    updateS4();
    mount.querySelectorAll('[data-k4]').forEach(b => {
      b.onclick = () => { state.s4Kind = b.dataset.k4; updateS4(); };
    });
  }

  // 屏 5：先亮出 Master 定理完整计算公式（再进后续三屏证明！）
  function renderSFormula() {
    const c = state.sFormulaCase;
    const demos = {
      leaf:
        '<strong>Case 1 手算样例：</strong><span class="math">T(n) = 9T(n/3) + n</span>（a=9, b=3）<br>' +
        '① 算临界基准：<span class="math">n<sup>log<sub>3</sub> 9</sup> = n<sup>2</sup></span>；② 比大小：<span class="math">f(n) = n = O(n<sup>2−1</sup>)</span>（严格小一个多项式因子 ε=1）→ ③ 直接套结论：<strong class="math">T(n) = Θ(n<sup>2</sup>)</strong>！',
      even:
        '<strong>Case 2 手算样例：</strong><span class="math">T(n) = 2T(n/2) + n</span>（a=2, b=2）<br>' +
        '① 算临界基准：<span class="math">n<sup>log<sub>2</sub> 2</sup> = n</span>；② 比大小：<span class="math">f(n) = n ∈ Θ(n)</span>（同阶）→ ③ 乘层数 <span class="math">log<sub>b</sub> n</span>（换底只差常数倍故可简写为 <span class="math">log n</span>，但指数里的 <span class="math">log<sub>b</sub> a</span> 不可省底数！）得 <strong class="math">T(n) = Θ(n log n)</strong>！' +
        '（若多带对数因子 <span class="math">Θ(n<sup>log<sub>b</sub> a</sup> log<sup>k</sup> n)</span>（k≥0），扩展公式为 <strong class="math">Θ(n<sup>log<sub>b</sub> a</sup> log<sup>k+1</sup> n)</strong>。）',
      root:
        '<strong>Case 3 手算样例：</strong><span class="math">T(n) = 3T(n/4) + n<sup>2</sup></span>（a=3, b=4）<br>' +
        '① 算临界基准：<span class="math">n<sup>log<sub>4</sub> 3</sup> ≈ n<sup>0.79</sup></span>；② <span class="math">f(n) = n<sup>2</sup> ∈ Ω(n<sup>0.79+ε</sup>)</span>，且验正则 <span class="math">3·(n/4)<sup>2</sup> = (3/16)n<sup>2</sup> ≤ c·n<sup>2</sup></span>（c=3/16&lt;1）→ ③ <strong class="math">T(n) = Θ(n<sup>2</sup>)</strong>！'
    };

    $('#storyEyebrow').innerHTML = '先记住计算公式怎么套用，接下来 3 屏逐条证明公式里的临界项 <span class="math">n<sup>log<sub>b</sub> a</sup></span>、只看首尾与 <span class="math">n<sup>ε</sup></span> 门槛！';
    mount.innerHTML =
      `<div class="leanStage isWide"><div class="leanCopy" style="width:100%;">` +
      `<h2 class="storyTitle">Master 定理完整计算公式（先看公式，再看证明）</h2>` +
      `<div class="masterEqBanner">` +
      `<div class="masterEqMain">T(n) = a · T(n / b) + f(n)</div>` +
      `<div class="masterEqSub">条件：<b>a ≥ 1，b &gt; 1</b> · 把 <b>f(n)</b> 与临界基准 <strong class="math">n<sup>log<sub>b</sub> a</sup></strong> 比大小（点击下方任一情形看代入算例）</div>` +
      `</div>` +
      `<div class="triGrid" style="width:100%;">` +
      `<div role="button" tabindex="0" class="triCard isClickable ${c === 'leaf' ? 'isHit' : ''}" data-fc="leaf" aria-pressed="${c === 'leaf'}">` +
      `<svg viewBox="0 0 140 76">${miniShapeSvg('leaf')}</svg>` +
      `<h4>Case 1 · 叶子主导（变重）</h4>` +
      `<p class="caseCond">存在常数 ε &gt; 0，使<br><span class="math">f(n) = O(n<sup>log<sub>b</sub> a − ε</sup>)</span></p>` +
      `<p class="caseRes">T(n) = Θ(n<sup>log<sub>b</sub> a</sup>)</p>` +
      `</div>` +
      `<div role="button" tabindex="0" class="triCard isClickable ${c === 'even' ? 'isHit' : ''}" data-fc="even" aria-pressed="${c === 'even'}">` +
      `<svg viewBox="0 0 140 76">${miniShapeSvg('even')}</svg>` +
      `<h4>Case 2 · 各层持平</h4>` +
      `<p class="caseCond">顶层与叶子同阶：<br><span class="math">f(n) = Θ(n<sup>log<sub>b</sub> a</sup>)</span></p>` +
      `<p class="caseRes">T(n) = Θ(n<sup>log<sub>b</sub> a</sup> log n)</p>` +
      `</div>` +
      `<div role="button" tabindex="0" class="triCard isClickable ${c === 'root' ? 'isHit' : ''}" data-fc="root" aria-pressed="${c === 'root'}">` +
      `<svg viewBox="0 0 140 76">${miniShapeSvg('root')}</svg>` +
      `<h4>Case 3 · 根主导（变轻）</h4>` +
      `<p class="caseCond">∃ ε &gt; 0 使 <span class="math">f(n) = Ω(n<sup>log<sub>b</sub> a + ε</sup>)</span><br>且满足正则 <span class="math">a·f(n/b) ≤ c·f(n)</span> (c&lt;1)</p>` +
      `<p class="caseRes">T(n) = Θ(f(n))</p>` +
      `</div>` +
      `</div>` +
      `<div class="formulaReveal">${demos[c]}</div>` +
      `</div></div>`;

    mount.querySelectorAll('[data-fc]').forEach(card => {
      const pick = () => { state.sFormulaCase = card.dataset.fc; renderSFormula(); };
      card.onclick = pick;
      card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
    });
  }

  // 屏 6：视觉证明 ① —— 为什么叶子总数一定是 n^(log_b a)？（4 步色块交换，原生 SVG 数学上下标渲染）
  function svgLog(b, arg, baseSize = 16) {
    const subFz = (baseSize * 0.68).toFixed(1);
    return `log<tspan dy="3.5" font-size="${subFz}" font-style="italic">${b}</tspan><tspan dy="-3.5" font-style="italic">${arg}</tspan>`;
  }

  function svgPowLog(base, b, arg, baseSize = 18) {
    const supFz = (baseSize * 0.62).toFixed(1);
    const subFz = (baseSize * 0.48).toFixed(1);
    const lift = (baseSize * 0.42).toFixed(1);
    return `<tspan font-style="italic">${base}</tspan>` +
      `<tspan dy="-${lift}" font-size="${supFz}">log</tspan>` +
      `<tspan dy="2.5" font-size="${subFz}" font-style="italic">${b}</tspan>` +
      `<tspan dy="-2.5" font-size="${supFz}" font-style="italic"> ${arg}</tspan>` +
      `<tspan dy="${lift}">&#8203;</tspan>`;
  }

  function drawLeafProofSvg(step) {
    let svg = `<g font-family="Georgia, 'Times New Roman', serif">`;
    // 左侧：规模缩减
    svg += `<rect x="24" y="16" width="246" height="94" rx="6" fill="#fff" stroke="${step === 0 ? 'var(--orange)' : 'var(--line)'}" stroke-width="${step === 0 ? 2.6 : 1.6}"/>`;
    svg += `<text x="147" y="40" text-anchor="middle" font-size="13.5" fill="var(--sub)" font-family="var(--zh)">① 树有多深？每次规模 ÷ b</text>`;
    svg += `<text x="147" y="70" text-anchor="middle" font-size="17.5" fill="var(--ink)"><tspan font-style="italic">n</tspan> → <tspan font-style="italic">n/b</tspan> → … → <tspan font-style="italic">n/b</tspan><tspan dy="-5.5" font-size="11.5" font-style="italic">D</tspan><tspan dy="5.5"> = 1</tspan></text>`;
    svg += `<text x="147" y="98" text-anchor="middle" font-size="16" font-weight="700" fill="var(--copper)"><tspan font-family="var(--zh)" font-weight="600">层数 </tspan><tspan font-style="italic">D</tspan> = ${svgLog('b', ' n', 16)}</text>`;

    // 右侧：结点翻倍
    svg += `<rect x="302" y="16" width="254" height="94" rx="6" fill="#fff" stroke="${step === 1 ? 'var(--orange)' : 'var(--line)'}" stroke-width="${step === 1 ? 2.6 : 1.6}"/>`;
    svg += `<text x="429" y="40" text-anchor="middle" font-size="13.5" fill="var(--sub)" font-family="var(--zh)">② 底层有多少叶子？每层 × a</text>`;
    svg += `<text x="429" y="70" text-anchor="middle" font-size="17.5" fill="var(--ink)">1 → <tspan font-style="italic">a</tspan> → <tspan font-style="italic">a</tspan><tspan dy="-5.5" font-size="11.5">2</tspan><tspan dy="5.5"> → … → </tspan><tspan font-style="italic">a</tspan><tspan dy="-5.5" font-size="11.5" font-style="italic">D</tspan><tspan dy="5.5"></tspan></text>`;
    svg += `<text x="429" y="98" text-anchor="middle" font-size="16" font-weight="700" fill="var(--copper)"><tspan font-family="var(--zh)" font-weight="600">叶子数 </tspan><tspan font-style="italic">L</tspan> = ${svgPowLog('a', 'b', 'n', 17)}</text>`;

    // 下半区：换底色块直观变换
    const y0 = 148;
    svg += `<line x1="24" y1="128" x2="556" y2="128" stroke="#ecece9" stroke-width="1.5" stroke-dasharray="4 5"/>`;
    if (step < 2) {
      svg += `<text x="290" y="205" text-anchor="middle" font-size="16" fill="var(--sub)" font-family="var(--zh)">点右侧按钮，把 <tspan font-family="Georgia, serif" font-weight="700" fill="var(--copper)">${svgPowLog('a', 'b', 'n', 17)}</tspan> 里的底数 a 和 n 交换过来</text>`;
    } else {
      const box2Expr =
        `<tspan>(</tspan>${svgPowLog('b', 'b', 'a', 17)}<tspan>)</tspan>` +
        `<tspan dy="-8.5" font-size="10.5">log</tspan>` +
        `<tspan dy="2" font-size="8.2" font-style="italic">b</tspan>` +
        `<tspan dy="-2" font-size="10.5" font-style="italic"> n</tspan>` +
        `<tspan dy="8.5">&#8203;</tspan>`;
      const boxes = [
        {
          x: 24, w: 126,
          topHtml: '出发点',
          exprHtml: svgPowLog('a', 'b', 'n', 20),
          fz: 20, hot: step === 2
        },
        {
          x: 176, w: 204,
          topHtml: `把 <tspan font-family="Georgia, serif" font-style="italic">a</tspan> 改写成 <tspan font-family="Georgia, serif">${svgPowLog('b', 'b', 'a', 13.5)}</tspan>`,
          exprHtml: box2Expr,
          fz: 17.5, hot: step === 2
        },
        {
          x: 406, w: 150,
          topHtml: '指数乘法交换次序',
          exprHtml: svgPowLog('n', 'b', 'a', 20),
          fz: 20, hot: step === 3
        }
      ];
      boxes.forEach((bx, i) => {
        if (i === 2 && step < 3) return;
        const fill = bx.hot ? 'rgba(217,119,87,0.14)' : '#fff';
        const stroke = bx.hot ? 'var(--orange)' : 'var(--ink)';
        svg += `<rect x="${bx.x}" y="${y0}" width="${bx.w}" height="86" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>`;
        svg += `<text x="${bx.x + bx.w / 2}" y="${y0 + 25}" text-anchor="middle" font-size="12.5" fill="var(--sub)" font-family="var(--zh)">${bx.topHtml}</text>`;
        svg += `<text x="${bx.x + bx.w / 2}" y="${y0 + 64}" text-anchor="middle" font-size="${bx.fz}" font-weight="700" fill="${bx.hot ? 'var(--copper)' : 'var(--ink)'}">${bx.exprHtml}</text>`;
        if (i === 0) svg += `<text x="163" y="${y0 + 54}" text-anchor="middle" font-size="20" fill="var(--ink)">=</text>`;
        if (i === 1 && step === 3) svg += `<text x="393" y="${y0 + 54}" text-anchor="middle" font-size="20" fill="var(--copper)">=</text>`;
      });
      if (step === 3) {
        svg += `<text x="290" y="272" text-anchor="middle" font-size="14.5" font-weight="600" fill="var(--ink)" font-family="var(--zh)">因为 <tspan font-family="Georgia, serif" font-weight="700" fill="var(--copper)">${svgPowLog('b', 'b', 'n', 15.5)}</tspan> 就是 <tspan font-family="Georgia, serif" font-style="italic">n</tspan>，所以 <tspan font-family="Georgia, serif" font-weight="700" fill="var(--copper)">${svgPowLog('a', 'b', 'n', 15.5)}</tspan> 永远等于 <tspan font-family="Georgia, serif" font-weight="700" fill="var(--copper)">${svgPowLog('n', 'b', 'a', 15.5)}</tspan>！</text>`;
      }
    }
    svg += `</g>`;
    return svg;
  }

  function renderS5() {
    const st = state.s5Step;
    const msgs = [
      '规模每次除以 b，除到 1 恰好需要 <strong class="math">D = log<sub>b</sub> n</strong> 层。',
      '每层分支乘以 a，到达第 D 层时叶子总数为 <strong class="math">a<sup>log<sub>b</sub> n</sup></strong>。',
      '把底数 a 改写为 <strong class="math">b<sup>log<sub>b</sub> a</sup></strong>，指数相乘时两个对数可以随便调换顺序！',
      '把 <span class="math">b<sup>log<sub>b</sub> n</sup></span> 还原成 n，就自然得到 Master 定理的临界基准 <strong class="math">n<sup>log<sub>b</sub> a</sup></strong>！'
    ];
    $('#storyEyebrow').innerHTML = '3 步看懂考试最容易卡壳的临界项 <span class="math">n<sup>log<sub>b</sub> a</sup></span> 从哪来';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s5Svg" viewBox="0 0 580 290" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ①：叶子数为什么是 n<sup>log<sub>b</sub>a</sup>？</h2>` +
      `<p class="promptText">Master 定理总拿 f(n) 和 <b>n<sup>log<sub>b</sub>a</sup></b> 比，其实就是拿顶层和最底层所有叶子的总数比。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="back" id="s5Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s5Next">${st < 3 ? `下一步推导 (${st + 1}/4)` : '重新推导'}</button>` +
      `</div>` +
      `<div class="formulaReveal">${msgs[st]}</div>` +
      `</div></div>`;

    $('#s5Svg').innerHTML = drawLeafProofSvg(st);
    $('#s5Back').onclick = () => { if (state.s5Step > 0) { state.s5Step--; renderS5(); } };
    $('#s5Next').onclick = () => { state.s5Step = (state.s5Step + 1) % 4; renderS5(); };
  }

  // 屏 6：视觉证明 ② —— 等比叠条平滑滑移拼接（点击“首尾拼成一根”时 6 条横柱真的滑到一行拼起！）
  function updateGeomStackSvg(svgEl, r, stacked) {
    const W = 580, levels = 6, x0 = 56, barAreaW = 470;
    const isDecay = r < 0.99;
    const isEven = Math.abs(r - 1) <= 0.01;
    const raw = [];
    for (let i = 0; i < levels; i++) raw.push(Math.pow(r, i));

    if (!svgEl.querySelector('.geomBarsG')) {
      let barsHtml = '';
      for (let i = 0; i < levels; i++) {
        barsHtml +=
          `<g class="geomBar" data-gi="${i}">` +
          `<rect x="0" y="0" width="20" height="26" rx="3" fill="var(--ink)"/>` +
          `<text class="gbL" x="-8" y="17" text-anchor="end" font-size="12.5" fill="var(--sub)"></text>` +
          `<text class="gbIn" x="10" y="17" text-anchor="middle" font-size="12" font-weight="600" fill="#fff"></text>` +
          `<text class="gbR" x="26" y="17" font-size="12" fill="var(--sub)"></text>` +
          `</g>`;
      }
      svgEl.innerHTML =
        `<line class="geomCapLine" x1="0" y1="26" x2="0" y2="262" stroke="var(--copper)" stroke-width="2" stroke-dasharray="6 5"/>` +
        `<text class="geomCapTxt" x="0" y="20" text-anchor="end" font-size="13" font-weight="600" fill="var(--copper)"></text>` +
        `<g class="geomBarsG">${barsHtml}</g>` +
        `<text class="geomNote1" x="${x0}" y="176" font-size="14" fill="var(--ink)"></text>` +
        `<text class="geomNote2" x="${x0}" y="202" font-size="15" font-weight="600" fill="var(--copper)"></text>`;
    }

    const capLine = svgEl.querySelector('.geomCapLine');
    const capTxt = svgEl.querySelector('.geomCapTxt');
    const note1 = svgEl.querySelector('.geomNote1');
    const note2 = svgEl.querySelector('.geomNote2');

    if (isDecay) {
      const infSum = 1 / (1 - r);
      const scale = barAreaW / Math.max(infSum * 1.12, 1.5);
      const capX = x0 + infSum * scale;
      capLine.style.opacity = '1';
      capLine.setAttribute('x1', capX.toFixed(1));
      capLine.setAttribute('x2', capX.toFixed(1));
      capTxt.setAttribute('x', Math.min(W - 10, capX - 4).toFixed(1));
      capTxt.textContent = `无穷层总和封顶线 = ${infSum.toFixed(2)} × f(n)`;

      let accX = x0;
      raw.forEach((v, i) => {
        // 拼接态使用纯真实数学宽度（无最小宽保底），数学上严格保证有限和 < 无穷封顶线 capX！
        const w = stacked ? Math.max(0, v * scale) : Math.max(2, v * scale);
        const y = stacked ? 118 : 42 + i * 36;
        const x = stacked ? accX : x0;
        const g = svgEl.querySelector(`.geomBar[data-gi="${i}"]`);
        g.style.transform = `translate(${x.toFixed(1)}px, ${y}px)`;
        const rect = g.querySelector('rect');
        rect.setAttribute('width', w.toFixed(2));
        rect.setAttribute('stroke', stacked && w > 1.2 ? '#fff' : 'none');
        rect.setAttribute('stroke-width', stacked && w > 1.2 ? '0.8' : '0');
        rect.setAttribute('fill', i === 0 ? 'var(--orange)' : 'var(--ink)');
        rect.setAttribute('opacity', (i === 0 ? 1 : Math.max(0.28, 0.9 - i * 0.12)).toFixed(2));
        g.querySelector('.gbL').textContent = stacked ? '' : `L${i}`;
        const gbIn = g.querySelector('.gbIn');
        gbIn.setAttribute('x', (w / 2).toFixed(1));
        gbIn.textContent = stacked && w > 24 ? `L${i}` : '';
        const gbR = g.querySelector('.gbR');
        gbR.setAttribute('x', (w + 6).toFixed(1));
        gbR.textContent = stacked ? '' : v.toFixed(2);
        accX += w;
      });
      note1.textContent = stacked ? '把 L0 + L1 + L2 + … 首尾拼成一根：' : '';
      note2.setAttribute('font-size', '13.5');
      note2.style.paintOrder = 'stroke';
      note2.style.stroke = '#fff';
      note2.style.strokeWidth = '4px';
      note2.textContent = stacked ? `总长严格 < 1/(1−${r.toFixed(2)}) = ${infSum.toFixed(2)}×L0 → 常数倍顶层` : '';
    } else if (isEven) {
      capLine.style.opacity = '0';
      capTxt.textContent = '';
      const w = 180;
      raw.forEach((_, i) => {
        const y = 42 + i * 36;
        const g = svgEl.querySelector(`.geomBar[data-gi="${i}"]`);
        g.style.transform = `translate(${x0}px, ${y}px)`;
        const rect = g.querySelector('rect');
        rect.setAttribute('width', String(w));
        rect.setAttribute('stroke', 'none');
        rect.setAttribute('fill', 'var(--orange)');
        rect.setAttribute('opacity', '0.88');
        g.querySelector('.gbL').textContent = `L${i}`;
        g.querySelector('.gbIn').textContent = '';
        const gbR = g.querySelector('.gbR');
        gbR.setAttribute('x', String(w + 10));
        gbR.textContent = '1.00 × f(n)';
      });
      note1.setAttribute('x', String(x0 + w + 110));
      note1.setAttribute('y', '142');
      note1.innerHTML = `共 ${svgLog('b', ' n', 14)} 层等宽`;
      note2.setAttribute('x', String(x0 + w + 110));
      note2.setAttribute('y', '168');
      note2.innerHTML = `总和 = f(n) × ${svgLog('b', ' n', 15)}`;
      return;
    } else {
      const last = raw[levels - 1];
      const infUpperFactor = r / (r - 1);
      const totalShown = raw.reduce((a, b) => a + b, 0);
      const scale = barAreaW / (Math.max(totalShown, last * infUpperFactor) * 1.08);
      const capX = x0 + last * infUpperFactor * scale;
      capLine.style.opacity = '1';
      capLine.setAttribute('x1', capX.toFixed(1));
      capLine.setAttribute('x2', capX.toFixed(1));
      capTxt.setAttribute('x', Math.min(W - 10, capX - 4).toFixed(1));
      capTxt.textContent = `全树总和 ≤ ${infUpperFactor.toFixed(2)} × 叶子层`;

      // 拼接时按精确比例排布（零外扩 gap、零最小宽保底），数学上保证右缘严格 < 封顶虚线 capX！
      const stackedX = {};
      let accX = x0;
      for (let i = levels - 1; i >= 0; i--) {
        const w = Math.max(0, raw[i] * scale);
        stackedX[i] = accX;
        accX += w;
      }
      raw.forEach((v, i) => {
        const w = stacked ? Math.max(0, v * scale) : Math.max(2, v * scale);
        const y = stacked ? 118 : 42 + i * 36;
        const x = stacked ? stackedX[i] : x0;
        const g = svgEl.querySelector(`.geomBar[data-gi="${i}"]`);
        g.style.transform = `translate(${x.toFixed(1)}px, ${y}px)`;
        const rect = g.querySelector('rect');
        rect.setAttribute('width', w.toFixed(2));
        rect.setAttribute('stroke', stacked && w > 1.2 ? '#fff' : 'none');
        rect.setAttribute('stroke-width', stacked && w > 1.2 ? '0.8' : '0');
        rect.setAttribute('fill', i === levels - 1 ? 'var(--orange)' : 'var(--ink)');
        rect.setAttribute('opacity', (i === levels - 1 ? 1 : 0.45 + i * 0.08).toFixed(2));
        g.querySelector('.gbL').textContent = stacked ? '' : (i === levels - 1 ? '叶' : `L${i}`);
        const gbIn = g.querySelector('.gbIn');
        gbIn.setAttribute('x', (w / 2).toFixed(1));
        gbIn.textContent = stacked && w > 26 ? (i === levels - 1 ? '叶子' : `L${i}`) : '';
        const gbR = g.querySelector('.gbR');
        gbR.setAttribute('x', (w + 6).toFixed(1));
        gbR.textContent = stacked ? '' : `${(v / last).toFixed(2)}×叶`;
      });
      note1.textContent = stacked ? `倒过来看，上面每层都在按 1/r = ${(1 / r).toFixed(2)} 缩水：` : '';
      note2.setAttribute('font-size', '13.5');
      note2.style.paintOrder = 'stroke';
      note2.style.stroke = '#fff';
      note2.style.strokeWidth = '4px';
      note2.textContent = stacked ? `全树总长 ≤ ${infUpperFactor.toFixed(2)}×叶子层 → 常数倍叶子层` : '';
    }
    note1.setAttribute('x', String(x0));
    note1.setAttribute('y', '176');
    note2.setAttribute('x', String(x0));
    note2.setAttribute('y', '202');
  }

  function renderS6() {
    $('#storyEyebrow').textContent = '连续拖动公比 r 并点击「首尾拼成一根」，亲眼看等比级数滑移封顶';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s6Svg" viewBox="0 0 580 300" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ②：为什么总和只看第一项或最后一项？</h2>` +
      `<p class="promptText">把各层横柱首尾拼起来：只要公比 <b>r ≠ 1</b>，其余所有层合起来也永远超不过最大那一层的常数倍。</p>` +
      `<label class="leanSlider">层间公比 r <input type="range" id="s6R" min="0.2" max="2.4" step="0.02" value="${state.s6R}"><b id="s6Val">${state.s6R.toFixed(2)}</b></label>` +
      `<div class="leanCtrl">` +
      `<button class="sketchBtn" id="s6Stack">${state.s6Stacked ? '拆开分行看' : '首尾拼成一根验证'}</button>` +
      `<button class="back" data-r="0.4">r=0.4 (根主导)</button>` +
      `<button class="back" data-r="1.0">r=1.0 (持平)</button>` +
      `<button class="back" data-r="2.0">r=2.0 (叶主导)</button>` +
      `</div>` +
      `<div class="formulaReveal" id="s6Rev"></div>` +
      `</div></div>`;

    const svgEl = $('#s6Svg');
    function updateS6() {
      const r = state.s6R;
      const isEven = Math.abs(r - 1) <= 0.01;
      $('#s6Val').textContent = r.toFixed(2);
      const stackBtn = $('#s6Stack');
      stackBtn.disabled = isEven;
      stackBtn.textContent = isEven ? 'r = 1 等宽无需拼接' : (state.s6Stacked ? '拆开分行看' : '首尾拼成一根验证');
      updateGeomStackSvg(svgEl, r, isEven ? false : state.s6Stacked);
      const rev = $('#s6Rev');
      if (r < 0.99) {
        rev.innerHTML = `r = ${r.toFixed(2)} < 1：1 + r + r² + … < 1/(1−r) = <strong>${(1 / (1 - r)).toFixed(2)}</strong>（常数），故总和 = <strong>Θ(顶层 f(n))</strong>！`;
      } else if (isEven) {
        rev.innerHTML = `r = 1：各层等宽无缩放，共 log<sub>b</sub> n 层，总和 = Θ(f(n)·log<sub>b</sub> n) = <strong>Θ(f(n) · log n)</strong>（换底仅差常数倍，但指数 log<sub>b</sub> a 不可省底数）！`;
      } else {
        rev.innerHTML = `r = ${r.toFixed(2)} > 1：倒序看公比 1/r < 1，总和 ≤ <strong>${(r / (r - 1)).toFixed(2)} × 末项</strong>，故总和 = <strong>Θ(叶子 n<sup>log<sub>b</sub> a</sup>)</strong>！`;
      }
    }
    updateS6();
    $('#s6R').addEventListener('input', e => { state.s6R = Number(e.target.value); updateS6(); });
    $('#s6Stack').onclick = () => {
      state.s6Stacked = !state.s6Stacked;
      $('#s6Stack').textContent = state.s6Stacked ? '拆开分行看' : '首尾拼成一根验证';
      updateS6();
    };
    mount.querySelectorAll('[data-r]').forEach(b => {
      b.onclick = () => {
        state.s6R = Number(b.dataset.r);
        $('#s6R').value = state.s6R;
        updateS6();
      };
    });
  }

  // 屏 7：视觉证明 ③ —— 为什么 Master 定理要求多项式差距 n^ε？（2T(n/2)+n log n 梯形面积证明）
  function drawGapTrapezoidSvg(step) {
    const W = 580, H = 290;
    const rows = 6; // 代表 log₂ n = 6 层：n log n, n(log n - 1), ..., n*1
    const x0 = 64, maxW = 360;
    let svg = '';
    svg += `<text x="${x0 + maxW / 2}" y="20" text-anchor="middle" font-size="13.5" font-weight="600" fill="var(--sub)">T(n) = 2T(n/2) + n log₂n 的各层总代价</text>`;

    for (let i = 0; i < rows; i++) {
      const y = 38 + i * 35;
      const frac = (rows - i) / rows;
      const w = frac * maxW;
      svg += `<rect x="${x0}" y="${y}" width="${w.toFixed(1)}" height="25" rx="3" fill="${step >= 1 ? 'var(--orange)' : 'var(--ink)'}" opacity="${step >= 1 ? 0.82 : 0.85}"/>`;
      svg += `<text x="${x0 - 8}" y="${y + 17}" text-anchor="end" font-size="12.5" fill="var(--sub)">L${i}</text>`;

      if (step >= 2) {
        const compW = maxW - w;
        if (compW > 2) {
          svg += `<rect x="${(x0 + w + 3).toFixed(1)}" y="${y}" width="${Math.max(0, compW - 3).toFixed(1)}" height="25" rx="3" fill="#e6e5e2" stroke="var(--sub)" stroke-dasharray="3 3" stroke-width="1"/>`;
        }
      }
      const lblX = step >= 2 ? x0 + maxW + 12 : x0 + w + 8;
      svg += `<text x="${lblX.toFixed(1)}" y="${y + 17}" font-size="12.5" fill="var(--ink)">n·(lg n${i === 0 ? '' : ' − ' + i})</text>`;
    }

    if (step >= 2) {
      svg += `<rect x="${x0 - 3}" y="34" width="${maxW + 6}" height="${rows * 35}" fill="none" stroke="var(--copper)" stroke-width="2" stroke-dasharray="6 4" rx="4"/>`;
      svg += `<text x="${x0 + maxW / 2}" y="272" text-anchor="middle" font-size="14" font-weight="600" fill="var(--copper)">忽略阶梯误差，面积 ≈ ½ · 整块矩形 = ½ · (n lg n) · (lg n) = Θ(n log² n)</text>`;
    } else if (step === 1) {
      svg += `<text x="${x0 + maxW / 2}" y="272" text-anchor="middle" font-size="14" fill="var(--copper)">注意：每层只减去固定步长 n，不是等比缩小，而是等差三角形！</text>`;
    }
    return svg;
  }

  function renderS7() {
    const st = state.s7Step;
    const msgs = [
      'n log n 比叶子 n 大，但只大一个对数因子——先看看它展开后每层长什么样。',
      '每层不是按比例缩水（没有公比 r < 1），而是缓慢等差递减，<strong>无法被顶层常数封顶</strong>！',
      '补成矩形后，忽略对角线半格阶梯误差，当 log n 较大时面积趋近矩形的一半：½ · (n log n) · (log n) → <strong>Θ(n log² n)</strong>（比 Case 3 误判的 n log n 多一个 log n）！'
    ];
    $('#storyEyebrow').innerHTML = '这下就能自然理解，为什么定理要求严格的多项式差距 <span class="math">n<sup>ε</sup></span>';
    mount.innerHTML =
      `<div class="leanStage">` +
      `<div class="leanViz"><svg id="s7Svg" viewBox="0 0 580 290" role="img"></svg></div>` +
      `<div class="leanCopy">` +
      `<h2 class="storyTitle">证明 ③：为什么必须差出多项式 n<sup>ε</sup>？</h2>` +
      `<p class="promptText">看经典陷阱 <b>2T(n/2) + n log n</b>：它比叶子 n 大，却不能套 Case 3。</p>` +
      `<div class="leanCtrl">` +
      `<button type="button" class="back" id="s7Back"${st === 0 ? ' disabled' : ''}>← 上一步</button>` +
      `<button class="sketchBtn" id="s7Btn">${st === 0 ? '① 看层间变化' : st === 1 ? '② 补成矩形算面积' : '重置'}</button>` +
      `</div>` +
      `<div class="formulaReveal">${msgs[st]}</div>` +
      `</div></div>`;

    $('#s7Svg').innerHTML = drawGapTrapezoidSvg(st);
    $('#s7Back').onclick = () => { if (state.s7Step > 0) { state.s7Step--; renderS7(); } };
    $('#s7Btn').onclick = () => { state.s7Step = (state.s7Step + 1) % 3; renderS7(); };
  }

  // 屏 8：终局整合 + 快测
  const QUIZ = [
    { eq: 'T(n) = 4T(n/2) + n', ans: 'leaf', explain: '叶子 n² ≫ 根 n（差 n¹）→ 等比递增，叶子主导 Θ(n²)。' },
    { eq: 'T(n) = 2T(n/2) + n²', ans: 'root', explain: '根 n² ≫ 叶子 n（公比 1/2 < 1）→ 根主导 Θ(n²)。' },
    { eq: 'T(n) = 4T(n/2) + n²', ans: 'even', explain: '根 n² 与叶子 n² 同阶（公比 1）→ 乘层数得 Θ(n² log n)。' },
    { eq: 'T(n) = 2T(n/2) + n log n', ans: 'gap', explain: '只差一个 log n 不是多项式差距 → 梯形求和得 Θ(n log² n)。' }
  ];

  function miniShapeSvg(kind) {
    const widths = kind === 'root' ? [120, 52, 22, 10] : kind === 'even' ? [86, 86, 86, 86] : [16, 36, 72, 124];
    const dom = kind === 'root' ? 0 : kind === 'leaf' ? 3 : -1;
    return widths.map((w, i) => {
      const y = 8 + i * 20;
      const fill = dom === -1 || dom === i ? 'var(--orange)' : 'var(--ink)';
      return `<rect x="${(140 - w) / 2}" y="${y}" width="${w}" height="13" rx="2" fill="${fill}"/>`;
    }).join('');
  }

  function renderS8() {
    const q = QUIZ[state.s8Idx];
    const hit = state.s8Ans ? q.ans : '';
    $('#storyEyebrow').innerHTML = '公式 + 三步证明全打通！测完这 4 题就能进自由沙盒任意输表达式实验';
    mount.innerHTML =
      `<div class="leanStage isWide"><div class="leanCopy" style="width:100%;">` +
      `<h2 class="storyTitle">实战快测：套公式 + 避开间隙陷阱</h2>` +
      `<p class="promptText">对照刚证明完的三条判据，拿顶层 <b>f(n)</b> 和叶子总数 <b class="math">n<sup>log<sub>b</sub> a</sup></b> 比大小，4 题秒判！</p>` +
      `<div class="triGrid" style="width:100%;">` +
      `<div class="triCard ${hit === 'leaf' ? 'isHit' : ''}"><svg viewBox="0 0 140 90">${miniShapeSvg('leaf')}</svg><h4>Case 1 · 叶子主导</h4><p>f(n) ∈ O(n<sup>log<sub>b</sub>a−ε</sup>) → <b>Θ(n<sup>log<sub>b</sub>a</sup>)</b></p></div>` +
      `<div class="triCard ${hit === 'even' ? 'isHit' : ''}"><svg viewBox="0 0 140 90">${miniShapeSvg('even')}</svg><h4>Case 2 · 每层持平</h4><p>f(n) ∈ Θ(n<sup>log<sub>b</sub>a</sup>) → <b>Θ(f(n) log n)</b></p></div>` +
      `<div class="triCard ${hit === 'root' ? 'isHit' : ''}"><svg viewBox="0 0 140 90">${miniShapeSvg('root')}</svg><h4>Case 3 · 根主导</h4><p>f(n) ∈ Ω(n<sup>log<sub>b</sub>a+ε</sup>) → <b>Θ(f(n))</b></p></div>` +
      `</div>` +
      `<div class="quizRow" style="width:100%;">` +
      `<div>快速判别（${state.s8Idx + 1}/${QUIZ.length}）：<strong class="math">${q.eq}</strong></div>` +
      `<div class="leanCtrl" style="width:auto;margin:0;">` +
      [['leaf', '叶子主导'], ['even', '每层持平'], ['root', '根主导'], ['gap', '落入间隙']].map(([k, lb]) => {
        let cls = 'quizBtn';
        if (state.s8Ans) {
          if (k === q.ans) cls += ' ok';
          else if (k === state.s8Ans) cls += ' bad';
        }
        return `<button class="${cls}" data-ans="${k}">${lb}</button>`;
      }).join('') +
      `<button class="back" id="s8NextQ">换一题 →</button>` +
      `</div></div>` +
      (state.s8Ans ? `<div class="formulaReveal">${state.s8Ans === q.ans ? '✓ ' : '× '}${q.explain}</div>` : '') +
      `<details class="cornerNote"><summary>补充：线性递推特征方程与正则条件</summary><div class="noteBody">① Case 3 还需正则条件 a·f(n/b) ≤ c·f(n)（c&lt;1，对多项式自动满足）；② 非分治线性齐次递推（如斐波那契 F<sub>n</sub> = F<sub>n−1</sub>+F<sub>n−2</sub>）用特征方程 x²−x−1=0 求得通解 Θ(φⁿ)；③ 单链递推（BitCounting T(n)=T(⌊n/2⌋)+1）向后代入得 Θ(log n)。</div></details>` +
      `</div></div>`;

    mount.querySelectorAll('[data-ans]').forEach(b => {
      b.onclick = () => { state.s8Ans = b.dataset.ans; renderS8(); };
    });
    $('#s8NextQ').onclick = () => { state.s8Idx = (state.s8Idx + 1) % QUIZ.length; state.s8Ans = null; renderS8(); };
  }

  /* ------------------------------------------------------------------------
     自由沙盒：调用统一动态递归树引擎 + 任意表达式符号解析
     ------------------------------------------------------------------------ */
  function stopSbGrow() {
    if (state.sbTimer) { clearInterval(state.sbTimer); state.sbTimer = 0; }
  }

  function startSbGrow(stepMs = 420) {
    stopSbGrow();
    state.sbDepth = 0;
    renderSandbox();
    state.sbTimer = setInterval(() => {
      if (state.sbDepth >= 3) { stopSbGrow(); return; }
      state.sbDepth++;
      renderSandbox();
    }, stepMs);
  }

  function showSandboxError(titleText, verdictHtml, explainText, auditName, auditDetail) {
    const svgEl = $('#sbTreeSvg');
    if (svgEl) {
      if (svgEl._rtRaf) { cancelAnimationFrame(svgEl._rtRaf); svgEl._rtRaf = 0; }
      svgEl._rtState = {};
      svgEl.innerHTML =
        `<rect x="16" y="16" width="608" height="294" rx="8" fill="#fafaf8" stroke="#e4e4e0" stroke-dasharray="6 5"/>` +
        `<text x="320" y="156" text-anchor="middle" font-size="15.5" font-weight="600" fill="var(--copper)">等待合法参数与表达式</text>` +
        `<text x="320" y="182" text-anchor="middle" font-size="13" fill="var(--sub)">${escapeHtml(auditDetail)}</text>`;
    }
    $('#sbEqTitle').textContent = titleText;
    $('#sbVerdict').innerHTML = verdictHtml;
    $('#sbStats').innerHTML = '';
    $('#sbExplain').textContent = explainText;
    renderAudit($('#auditBook'), [{ name: auditName, ok: false, detail: auditDetail }]);
  }

  function renderSandbox() {
    const a = Number(state.sbA);
    const b = Number(state.sbB);
    const raw = state.sbExpr;

    if (!Number.isFinite(a) || !Number.isFinite(b) || !(a >= 1) || !(b > 1)) {
      showSandboxError(
        `参数无效：a = ${state.sbA}，b = ${state.sbB}`,
        '参数要求：<strong>a ≥ 1</strong> 且 <strong>b > 1</strong>。',
        '请将分支数 a 设为 ≥ 1，规模缩减比 b 设为 > 1。',
        '参数域合法',
        `当前 a=${state.sbA}, b=${state.sbB}，不满足 a ≥ 1 且 b > 1`
      );
      return;
    }

    const compiled = compileFnExpr(raw);
    if (compiled.error) {
      showSandboxError(
        '表达式无效（已暂停绘制递归树）',
        `表达式有误：<strong>${escapeHtml(compiled.error)}</strong>`,
        '支持写法示例：3n^2 + 5n*log(n) + 10、n^1.5 * log(n)^2、n / log(n)、sqrt(n) + 100、2^n。',
        '表达式语法与定义域解析',
        compiled.error
      );
      return;
    }

    const { fn, ast, clean, sym } = compiled;
    const E = Math.log(a) / Math.log(b);
    const eStr = Math.abs(E - Math.round(E)) < 1e-4 ? String(Math.round(E)) : E.toFixed(2);
    const leafHtml = Math.abs(E) < 1e-4 ? '1' : Math.abs(E - 1) < 1e-4 ? 'n' : `n<sup>${eStr}</sup>`;
    const asym = analyzeAsymptotic(fn, ast, sym);
    const safeClean = escapeHtml(clean);

    $('#sbEqTitle').textContent = `T(n) = ${a}T(n/${b}) + ${clean}`;
    $('#sbNShow').textContent = state.sbN;
    const treeInfo = renderDynamicTreeSvg($('#sbTreeSvg'), a, b, fn, clean, asym, E, {
      shownDepth: state.sbDepth,
      showNum: state.sbShowNum,
      nVal: state.sbN
    }) || {};
    const dispN = treeInfo.nSafe || (asym.superPoly ? Math.min(state.sbN, 24) : state.sbN);
    $('#sbModeToggle').textContent = !state.sbShowNum
      ? '圆圈显示：符号公式'
      : treeInfo.usedRatioFallback
        ? '圆圈显示：自动切符号（数值溢出）'
        : asym.superPoly
          ? `圆圈显示：具体数值 (防溢出限 n=${dispN})`
          : `圆圈显示：具体数值 (n=${fmtShort(dispN)})`;

    // 正则条件比值 c_reg = a * f(n/b) / f(n)：对超多项式用大尺度对数域计算，避免 1.01^40 过小产生伪反例！
    let regRatio = NaN;
    if (asym.superPoly && asym.logFn) {
      const nBig = 1e6;
      const logReg = Math.log(a) + asym.logFn(nBig / b) - asym.logFn(nBig);
      regRatio = logReg < -700 ? 0 : logReg > 700 ? Infinity : Math.exp(logReg);
    } else if (!asym.superPoly && asym.exact && !asym.unsupported && Number.isFinite(asym.k)) {
      regRatio = a / Math.pow(b, asym.k);
    } else {
      const nTest = asym.superPoly ? 200 : 1e6;
      const numV = a * fn(nTest / b), denV = fn(nTest);
      regRatio = (Number.isFinite(numV) && Number.isFinite(denV) && denV > 0) ? (numV / denV) : NaN;
    }
    const regOk = Number.isFinite(regRatio) && regRatio < 0.999999;

    const eps = asym.exact ? 1e-6 : 0.02;
    let caseId = '', verdict = '', explainHtml = '', domStr = '', domHtml = '';

    if (asym.unsupported) {
      domStr = safeClean; domHtml = safeClean;
      caseId = '非标准形式（嵌套对数）';
      verdict = `检测到 ${escapeHtml(asym.reason)}：<strong>不强行套用标准 n<sup>k</sup> · log<sup>p</sup> n 公式</strong>`;
      explainHtml = '标准与常规扩展 Master 定理要求 f(n) 渐进等价于 n<sup>k</sup> · (log n)<sup>p</sup>；含 log(log n) 的递推需直接沿递归树按层累加分析（如 2T(n/2)+n·log log n = Θ(n·log n·log log n)）。';
    } else if (asym.superPoly) {
      const domExpr = escapeHtml(asym.domExpr || clean);
      domStr = `${domExpr}（超多项式）`; domHtml = domStr;
      if (regOk) {
        caseId = 'Case 3（超多项式）';
        verdict = `根项主导 Θ(${domExpr}) 远超任意多项式且渐进满足正则条件（大 n 比值 ≈ ${regRatio < 1e-4 ? '0' : regRatio.toFixed(4)} &lt; 1）→ <strong>T(n) = Θ(${domExpr})</strong>`;
        explainHtml = '当规模足够大时，指数/超多项式函数每次规模 ÷b 都会急剧衰减，第 0 层主导全部工作量（注：左侧示意图为防溢出仅展示小规模 n=24，尚未进入渐进优势区）。';
      } else {
        caseId = 'Case 3（正则条件未确认）';
        verdict = `根项 Θ(${domExpr}) 为超多项式，但未检测到 a·f(n/b) ≤ c·f(n)（c &lt; 1）→ <strong>需人工核验正则条件</strong>`;
        explainHtml = 'Master 定理 Case 3 除要求 f(n) 渐进大于叶子项外，还必须满足正则条件 a·f(n/b) ≤ c·f(n)。';
      }
    } else {
      domStr = fmtPowerTerm(asym.k, asym.p);
      domHtml = fmtPowerTermHtml(asym.k, asym.p);
      const comboNote = asym.multiTerm ? '合并化简并忽略低阶项后，' : '';
      if (asym.k < E - eps) {
        caseId = 'Case 1';
        verdict = `主导项 Θ(${domHtml}) ≪ 叶子 ${leafHtml}（差 ε = ${fmtNumClean(E - asym.k)}）→ <strong>T(n) = Θ(${leafHtml})</strong>`;
        explainHtml = `${comboNote}最高主导幂次 k 严格小于 log<sub>b</sub> a，各层按等比递增，最底层叶子主导总代价。`;
      } else if (asym.k > E + eps) {
        caseId = 'Case 3';
        verdict = `主导项 Θ(${domHtml}) ≫ 叶子 ${leafHtml}（差 ε = ${fmtNumClean(asym.k - E)}）→ <strong>T(n) = Θ(${domHtml})</strong>`;
        explainHtml = `${comboNote}层间公比 &lt; 1，按等比叠条证明总和由顶层主导项决定。`;
      } else {
        if (Math.abs(asym.p) <= eps) {
          caseId = 'Case 2（经典）';
          verdict = `主导项 Θ(${domHtml}) 与叶子 ${leafHtml} 同阶 → <strong>T(n) = Θ(${fmtPowerTermHtml(E, 1)})</strong>`;
          explainHtml = '每层代价持平，直接乘以树高 log<sub>b</sub> n。';
        } else if (asym.p > -1 + eps) {
          caseId = '扩展 Case 2 (p > −1)';
          verdict = `落入经典间隙（k = E，p = ${fmtNumClean(asym.p)} &gt; −1）→ 扩展 Master 得 <strong>T(n) = Θ(${fmtPowerTermHtml(E, asym.p + 1)})</strong>`;
          explainHtml = '各层不是等比而是多项式对数递减（类似第 7 屏梯形面积），积分求和后对数幂次自动 +1。';
        } else if (Math.abs(asym.p + 1) <= eps) {
          caseId = '扩展 Case 2 (p = −1)';
          verdict = `临界调和边界（k = E，p = −1）→ 调和级数求和得 <strong>T(n) = Θ(${leafHtml} · log log n)</strong>`;
          explainHtml = '各层之和化为 1/1 + 1/2 + … + 1/(log n) ≈ ln(log n)，因此多出一层 log log n！';
        } else {
          caseId = '扩展 Case 2 (p < −1)';
          verdict = `对数负幂收敛（k = E，p = ${fmtNumClean(asym.p)} &lt; −1）→ 级数收敛，叶子主导 <strong>T(n) = Θ(${leafHtml})</strong>`;
          explainHtml = '∑ 1/i<sup>|p|</sup> 在 |p| &gt; 1 时收敛为常数，故最底层叶子总和仍占主导。';
        }
      }
    }

    const regDisp = !Number.isFinite(regRatio) ? '∞' : regRatio < 0.0001 ? '<0.0001' : regRatio.toFixed(3);
    $('#sbVerdict').innerHTML = verdict;
    $('#sbStats').innerHTML =
      `<span>提取主导项 <b>Θ(${domHtml})</b></span>` +
      `<span>临界指数 log<sub>${b}</sub>${a} = <b>${eStr}</b></span>` +
      `<span>渐进公比 a·f(n/b)/f(n) = <b class="hi">${regDisp}</b></span>`;
    $('#sbExplain').innerHTML = explainHtml;

    renderAudit($('#auditBook'), [
      { name: '表达式语法与定义域解析', ok: true, detail: `已成功编译 f(n) = ${clean}` },
      { name: '参数域合法', ok: a >= 1 && b > 1, detail: `a = ${a} ≥ 1，b = ${b} > 1` },
      { name: '主导阶次自动识别', ok: !asym.unsupported, detail: asym.unsupported ? asym.reason : asym.superPoly ? `识别为超多项式主导项 ${asym.domExpr || clean}` : `k = ${fmtNumClean(asym.k)}, p = ${fmtNumClean(asym.p)} ⇒ 主导项 Θ(${domStr})` },
      { name: '定理归类与正则条件', ok: asym.unsupported || !caseId.startsWith('Case 3') || regOk, detail: `${caseId}；渐进公比 a·f(n/b)/f(n) ≈ ${regDisp}` }
    ]);
  }

  function setMode(m) {
    stopStoryTimers();
    stopSbGrow();
    state.mode = m;
    $('#storySection').hidden = m !== 'story';
    $('#sandboxSection').hidden = m !== 'sandbox';
    if (m === 'story') renderScreen();
    else {
      shell.updateProgress('sandbox', state.screen);
      if (state.sbFirstEnter) {
        state.sbFirstEnter = false;
        startSbGrow(360);
      } else {
        renderSandbox();
      }
    }
  }

  const shell = window.SiteShell.mountChapter({
    id: '01',
    shortTitle: '渐进复杂性',
    screens: SCREENS,
    onModeChange: setMode,
    onGoto: i => { state.screen = Math.max(0, Math.min(SCREENS.length - 1, i)); setMode('story'); },
    onRestart: () => { state.screen = 0; state.s3Depth = 0; state.sFormulaCase = 'leaf'; state.s5Step = 0; state.s6Stacked = false; state.s7Step = 0; state.s8Idx = 0; state.s8Ans = null; setMode('story'); },
    onStepDelta: d => {
      if (state.mode !== 'story') return;
      const nxt = state.screen + d;
      if (nxt >= 0 && nxt < SCREENS.length) { state.screen = nxt; renderScreen(); }
    }
  });

  $('#btnPrev').onclick = () => { if (state.screen > 0) { state.screen--; renderScreen(); } };
  $('#btnNext').onclick = () => {
    if (state.screen < SCREENS.length - 1) { state.screen++; renderScreen(); }
    else setMode('sandbox');
  };

  $('#sbA').addEventListener('input', e => { stopSbGrow(); state.sbA = Number(e.target.value); state.sbDepth = 3; renderSandbox(); });
  $('#sbB').addEventListener('input', e => { stopSbGrow(); state.sbB = Number(e.target.value); state.sbDepth = 3; renderSandbox(); });
  $('#sbExpr').addEventListener('input', e => { stopSbGrow(); state.sbExpr = e.target.value; state.sbDepth = 3; renderSandbox(); });
  $('#sbNVal').addEventListener('input', e => { state.sbN = Number(e.target.value); renderSandbox(); });
  $('#sbModeToggle').onclick = () => { state.sbShowNum = !state.sbShowNum; renderSandbox(); };
  $('#sbGrowBtn').onclick = () => startSbGrow(480);
  document.querySelectorAll('[data-add]').forEach(b => {
    b.onclick = () => {
      stopSbGrow();
      const inp = $('#sbExpr');
      const piece = b.dataset.add;
      if (piece.startsWith(' *') || piece.startsWith(' /')) {
        state.sbExpr = `(${state.sbExpr.trim()})${piece}`;
      } else {
        state.sbExpr = `${state.sbExpr.trim()}${piece}`;
      }
      inp.value = state.sbExpr;
      state.sbDepth = 3;
      renderSandbox();
    };
  });
  document.querySelectorAll('[data-ex]').forEach(b => {
    b.onclick = () => {
      const parts = b.dataset.ex.split(',');
      state.sbA = Number(parts[0]);
      state.sbB = Number(parts[1]);
      state.sbExpr = parts.slice(2).join(',');
      $('#sbA').value = state.sbA;
      $('#sbB').value = state.sbB;
      $('#sbExpr').value = state.sbExpr;
      // 切样例时自动从 L0 平滑生长到叶层，让树真动起来！
      startSbGrow(360);
    };
  });

  renderScreen();
})();
