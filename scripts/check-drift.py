#!/usr/bin/env python3
"""核对 references/ui-baseline.json 记录的源码 hash 与现网是否一致。
用法: python3 scripts/check-drift.py root@服务器 /站点根目录
只读：通过 ssh 在服务器上执行 sha256sum，不修改任何文件。"""
import json, subprocess, sys, os
if len(sys.argv) != 3: sys.exit(__doc__)
host, root = sys.argv[1], sys.argv[2]
base = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'references', 'ui-baseline.json'), encoding='utf8'))
items = list(base['files']) + list(base.get('admin_hub', []))
script = 'cd %s; for p in %s; do q="$p"; [ -f "$q" ] || q="${p#public/}"; if [ -f "$q" ]; then sha256sum "$q" | cut -d" " -f1; else echo MISSING; fi; done' % (root, ' '.join('"%s"' % f['path'] for f in items))
out = subprocess.run(['ssh', host, script], capture_output=True, text=True, check=True).stdout.split()
bad = 0
for f, now in zip(items, out):
    state = '一致' if now == f['sha256'] else ('文件找不到' if now == 'MISSING' else '已变化')
    bad += state != '一致'
    print(f'{state:6} {f["path"]}')
print('\n全部与基线一致' if not bad else f'\n{bad} 个文件与基线不同：先判断是否合理，再更新 ui-baseline.json 并写入变更记录。')
sys.exit(1 if bad else 0)
