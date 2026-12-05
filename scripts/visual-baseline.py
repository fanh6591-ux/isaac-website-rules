#!/usr/bin/env python3
"""网站截图基线：把关键页面「长什么样」存下来，改站后自动对比哪里变了。

用法：
  python3 scripts/visual-baseline.py capture          # 拍基准截图，存到 references/visual-baseline/
  python3 scripts/visual-baseline.py compare          # 重新拍一遍，和基准逐张对比，差异图放到 --out 目录
  python3 scripts/visual-baseline.py compare --out /tmp/vb --threshold 0.5

说明：
- 只读：只是用浏览器打开公开页面截图，不登录、不改网站。
- 用访客身份、系统「减弱动态效果」、固定窗口尺寸；3D 画布、点赞数、视频会被遮住（pages.json 的 mask）。
- 差异 = 颜色差超过 16 的像素占比；超过阈值（默认 0.5%）判为「有变化」，并输出红色标出的差异图。
- 内容列表（kind=content）会因新文章变化：先看差异图，确认只是内容更新，再 capture 接受新基准。
依赖：Python Playwright + 系统 Chrome、Pillow。
"""
import argparse, asyncio, hashlib, json, os, sys, time
from PIL import Image, ImageChops
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '..', 'references', 'visual-baseline')
CFG = json.load(open(os.path.join(BASE, 'pages.json'), encoding='utf8'))

async def shoot(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    shots = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel='chrome', headless=True, args=['--no-proxy-server'])
        for vname, vp in CFG['viewports'].items():
            ctx = await browser.new_context(viewport={'width': vp['width'], 'height': vp['height']}, device_scale_factor=vp['scale'],
                                            is_mobile=vp['mobile'], has_touch=vp['mobile'], reduced_motion='reduce', locale='zh-CN')
            for pg in CFG['pages']:
                page = await ctx.new_page()
                url = CFG['site'] + pg['url']
                status = None
                try:
                    r = await page.goto(url, wait_until='load', timeout=90000); status = r.status if r else None
                    try: await page.wait_for_load_state('networkidle', timeout=15000)
                    except Exception: pass
                    await page.wait_for_timeout(2500)
                    await page.add_style_tag(content='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}')
                    await page.wait_for_timeout(300)
                    masks = [page.locator(s) for s in CFG.get('mask', [])]
                    path = os.path.join(out_dir, f"{pg['name']}-{vname}.png")
                    await page.screenshot(path=path, mask=masks, mask_color='#ff00ff', animations='disabled')
                    shots[f"{pg['name']}-{vname}"] = {'url': url, 'viewport': vname, 'status': status,
                                                      'sha256': hashlib.sha256(open(path, 'rb').read()).hexdigest()}
                    print(f"{'拍好':4} {pg['name']}-{vname}  HTTP {status}")
                except Exception as e:
                    shots[f"{pg['name']}-{vname}"] = {'url': url, 'viewport': vname, 'error': str(e)[:200]}
                    print(f"失败 {pg['name']}-{vname}: {str(e)[:120]}")
                await page.close()
            await ctx.close()
        await browser.close()
    return shots

def diff_ratio(a_path, b_path, diff_path):
    a, b = Image.open(a_path).convert('RGB'), Image.open(b_path).convert('RGB')
    if a.size != b.size:
        w, h = max(a.size[0], b.size[0]), max(a.size[1], b.size[1])
        a2, b2 = Image.new('RGB', (w, h)), Image.new('RGB', (w, h)); a2.paste(a); b2.paste(b); a, b = a2, b2
    d = ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 16 else 0)
    changed = sum(1 for v in d.getdata() if v)
    ratio = changed / (d.size[0] * d.size[1]) * 100
    if changed:
        red = Image.new('RGB', b.size, (255, 0, 0)); out = b.copy(); out.paste(red, mask=d); Image.blend(b, out, 0.6).save(diff_path)
    return ratio

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('mode', choices=['capture', 'compare'])
    ap.add_argument('--out', default=os.path.join('/tmp', 'isaac-visual-compare-' + time.strftime('%Y%m%d-%H%M%S')))
    ap.add_argument('--threshold', type=float, default=0.5, help='差异像素占比阈值（百分比）')
    a = ap.parse_args()
    if a.mode == 'capture':
        shots = asyncio.run(shoot(BASE))
        json.dump({'captured_at': time.strftime('%Y-%m-%d %H:%M:%S'), 'shots': shots}, open(os.path.join(BASE, 'manifest.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        print('\n基准已保存：', os.path.normpath(BASE)); return
    shots = asyncio.run(shoot(a.out)); bad = 0
    kinds = {p['name']: p.get('kind', 'layout') for p in CFG['pages']}
    print('\n对比结果（差异像素占比）：')
    for key in shots:
        bp, np_ = os.path.join(BASE, key + '.png'), os.path.join(a.out, key + '.png')
        if not os.path.exists(bp) or not os.path.exists(np_): print(f'  缺图   {key}'); bad += 1; continue
        r = diff_ratio(bp, np_, os.path.join(a.out, key + '-diff.png'))
        flag = '有变化' if r > a.threshold else '一致'
        if r > a.threshold: bad += 1
        print(f"  {flag:4} {r:6.2f}%  {key}{'（内容列表）' if kinds.get(key.rsplit('-',1)[0])=='content' else ''}")
    print(f"\n新截图与差异图在：{a.out}")
    print('全部一致' if not bad else f'{bad} 张有变化：打开 *-diff.png 看红色区域；确认是想要的改动后，运行 capture 接受新基准。')
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
