#!/usr/bin/env python3
"""C12 — كلُّ نصٍّ عربيّ في platform_accounts موجودٌ حرفًا في مصدر Laravel (والطفراتُ لا تمسّ النصوص). النصُّ المركَّب يُفحص قطعةً قطعة، وما في SQL قيمةً قيمة. المستثنى: أسبابُ 501."""
import os, pathlib, re, sys
poc = pathlib.Path(__file__).resolve().parent.parent
root = poc / 'laravel-ref' if (poc / 'laravel-ref/app').is_dir() else poc.parent
src = ''.join(open(os.path.join(d, f), encoding='utf8').read() for top in ('app', 'resources/views', 'lang') for d, _, fs in os.walk(root / top) for f in fs if f.endswith(('.php', '.json'))).replace("\\'", "'")
arabic, seen, bad = re.compile(r'[\u0600-\u06ff]'), 0, []
for file in sorted((poc / 'server/app/platform_accounts').rglob('*.ts')):
    if file.name in ('constants.ts', '__mut.ts'): continue
    text = re.sub(r'/\*.*?\*/', '', file.read_text(encoding='utf8'), flags=re.S)
    for n, line in enumerate(text.split('\n'), 1):
        if 'NotPorted' in line: continue
        line = re.sub(r'(^|\s)//.*$', '', line)
        for m in re.finditer(r"'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`", line):
            whole = m.group(1) if m.group(1) is not None else m.group(2)
            for part in re.split(r'\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', whole):
                part = part.replace("\\'", "'").replace('\\n', '\n').strip()
                for piece in (re.findall(r"'([^']*)'", part) if re.search(r'\b(select|where|from)\b', part) else [part]):
                    if not arabic.search(piece): continue
                    seen += 1
                    if piece not in src: bad.append(f'{file.name}: {piece[:120]}')
for b in bad: print('   ✗ ' + b)
print(f"{'FAIL' if bad else 'PASS'}  [c12] النصوص — {seen} نصًّا عربيًّا، {len(bad)} ليست في Laravel")
sys.exit(bool(bad))
