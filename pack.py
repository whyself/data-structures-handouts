"""将 site/src/ 中的模板与共享 site/ink-kit/、chapters/js/ 自动内联生成自包含 HTML，
并同步本地大作业斐波那契堆演示至 site/demo/fibonacci/，保障本地离线与 GitHub Pages 全 12 讲零 404。
用法：python site/pack.py（或在 site/ 目录内 python pack.py）
"""
import re
import shutil
from pathlib import Path

SITE = Path(__file__).resolve().parent
SRC = SITE / 'src'
FIB_SRC = SITE.parent / '大作业' / '设计' / 'demo'
FIB_DST = SITE / 'demo' / 'fibonacci'


def sync_fibonacci_demo():
    if not FIB_SRC.is_dir():
        return
    if FIB_DST.exists():
        shutil.rmtree(FIB_DST)
    shutil.copytree(
        FIB_SRC,
        FIB_DST,
        ignore=shutil.ignore_patterns('__pycache__', '*.pyc', '*.tmp', '.DS_Store', 'Thumbs.db')
    )
    # 同步最新全站目录注册表与路径解析，使独立全屏打开斐波那契堆演示时返回目录/前后讲同样零 404
    shutil.copy2(SITE / 'ink-kit' / 'site-shell.js', FIB_DST / 'ink-kit' / 'site-shell.js')
    print(f'synced demo/fibonacci ({sum(1 for _ in FIB_DST.rglob("*") if _.is_file())} files)')


def pack_one(src_html: Path, out_html: Path):
    text = src_html.read_text(encoding='utf-8-sig')
    # 解析相对路径基准与输出位置保持一致（src/index.html -> site/index.html；src/chapters/x.html -> site/chapters/x.html）
    base_dir = out_html.parent

    def repl_css(m):
        href = m.group(1)
        if href.startswith(('http://', 'https://', 'data:')):
            return m.group(0)
        target = (base_dir / href).resolve()
        if not target.exists():
            raise FileNotFoundError(f'Missing CSS {href} referenced by {src_html}')
        css = target.read_text(encoding='utf-8-sig')
        return f'<style data-inlined="{href}">\n{css}\n</style>'

    def repl_js(m):
        src = m.group(1)
        if src.startswith(('http://', 'https://', 'data:')):
            return m.group(0)
        target = (base_dir / src).resolve()
        if not target.exists():
            raise FileNotFoundError(f'Missing JS {src} referenced by {src_html}')
        js = target.read_text(encoding='utf-8-sig').replace('</script', '<\\/script')
        return f'<script data-inlined="{src}">\n{js}\n</script>'

    text = re.sub(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>', repl_css, text)
    text = re.sub(r'<script(?:\s+defer)?\s+src="([^"]+)"></script>', repl_js, text)

    if 'rel="icon"' not in text:
        text = text.replace('<meta name="viewport"', '<link rel="icon" href="data:,">\n  <meta name="viewport"', 1)

    tmp = out_html.with_suffix('.html.tmp')
    tmp.write_text(text, encoding='utf-8')
    tmp.replace(out_html)
    print(f'packed {out_html.relative_to(SITE)} ({out_html.stat().st_size:,} bytes)')


def main():
    sync_fibonacci_demo()
    (SITE / '.nojekyll').write_text('', encoding='utf-8')
    pack_one(SRC / 'index.html', SITE / 'index.html')
    for src_ch in sorted((SRC / 'chapters').glob('*.html')):
        pack_one(src_ch, SITE / 'chapters' / src_ch.name)


if __name__ == '__main__':
    main()
