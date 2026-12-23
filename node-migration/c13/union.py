#!/usr/bin/env python3
"""C13 — resolves conflicts in additive documents by keeping BOTH sides (theirs after ours). Usage: union.py <file>…  (docs/.gitignore only)"""
import re, sys
for p in sys.argv[1:]:
    assert p.endswith('.md') or p.endswith('.gitignore'), f'{p}: code conflicts are never auto-resolved'
    s = open(p, encoding='utf-8').read()
    s, n = re.subn(r'<<<<<<< [^\n]*\n(.*?)(?:\|\|\|\|\|\|\| [^\n]*\n.*?)?=======\n(.*?)>>>>>>> [^\n]*\n', lambda m: m[1] + ('' if m[1].endswith('\n\n') or not m[1] or m[2].startswith('|') else '\n') + m[2], s, flags=re.S)
    assert '<<<<<<<' not in s and '>>>>>>>' not in s
    open(p, 'w', encoding='utf-8').write(s); print(p, n, 'hunks kept both')
