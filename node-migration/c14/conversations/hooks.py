#!/usr/bin/env python3
"""C14 — مساعدُ الردود في المحادثات خدمةٌ مدفوعة: يوجَّه في الطرفين إلى بديلٍ على 127.0.0.1 بمفتاحٍ اصطناعيّ. يلي c16/hooks.py. لا يُودَع ناتجُه. آمنُ الإعادة."""
import os, pathlib, re
e = pathlib.Path(__file__).resolve().parents[2] / 'laravel-ref/.env'
s = e.read_text()
want = {'AI_PROVIDER': 'anthropic', 'ANTHROPIC_API_KEY': 'synthetic-not-a-key', 'ANTHROPIC_URL': f"http://127.0.0.1:{os.environ.get('T11_STUB_PORT', '8981')}/ai", 'AI_TIMEOUT': '5'}
for k in want:
    s = re.sub(rf'^{k}=.*$\n?', '', s, flags=re.M)
e.write_text(s.rstrip('\n') + '\n' + ''.join(f'{k}={v}\n' for k, v in want.items()))
