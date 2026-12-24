// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('title', R.s(v.t('title')) + ' — ' + R.s(v.shop))
  env.w('\n')
  env.startSection('head')
  env.w(
    '    <meta name="referrer" content="no-referrer">\n    <meta name="format-detection" content="telephone=no">\n    <style>\n        .rbp { --olive: #58563c; --olive-d: #474530; --cream: #f7f2ec; --soft: #efe8de; --line: #e4dcd1; --ink: #2b2a20; --muted: #7b776a; --wine: #5f2832; --card: #fffdfa; color: var(--ink); font-size: 15px; line-height: 1.65; padding: 22px 0 40px; }\n        .rbp *, .rbp *::before, .rbp *::after { box-sizing: border-box; }\n        .rbp a { color: inherit; } .rbp button, .rbp input { font: inherit; color: inherit; }\n        .rbp .wrap { width: 100%; max-width: 980px; margin: 0 auto; padding: 0 18px; }\n        .rbp .rbp-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 44px; margin-bottom: 8px; }\n        .rbp .rbp-bar:empty { display: none; } .rbp .rbp-bar > div { display: flex; gap: 8px; align-items: center; }\n        .rbp .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--line); background: var(--card); color: var(--olive); text-decoration: none; cursor: pointer; font-size: 14px; font-weight: 500; transition: background .15s, border-color .15s; white-space: nowrap; }\n        .rbp .btn:hover { background: var(--soft); } .rbp .btn:disabled { opacity: .55; cursor: default; }\n        .rbp .btn.main { background: var(--olive); border-color: var(--olive); color: var(--cream); } .rbp .btn.main:hover { background: var(--olive-d); }\n        .rbp .btn.text { border-color: transparent; background: transparent; padding: 0 8px; }\n        .rbp .btn.sm { min-height: 38px; padding: 0 12px; font-size: 13px; }\n        @media (pointer: coarse) { .rbp .btn, .rbp .btn.sm { min-height: 44px; } }\n        .rbp :focus-visible { outline: 2px solid var(--olive); outline-offset: 2px; }\n        .rbp .card { background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 20px; }\n        .rbp .muted { color: var(--muted); } .rbp .sm { font-size: 13px; } .rbp .num { direction: ltr; unicode-bidi: isolate; display: inline-block; font-variant-numeric: tabular-nums; }\n        .rbp h1 { font-size: 24px; line-height: 1.35; margin: 0 0 4px; font-weight: 600; color: var(--olive-d); } .rbp h2 { font-size: 17px; margin: 0; font-weight: 600; color: var(--olive-d); }\n        .rbp input[type=text], .rbp input[type=tel], .rbp input[type=search], .rbp input[type=date] { width: 100%; min-height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: 12px; background: #fff; font-size: 16px; }\n        .rbp input:focus { outline: 2px solid var(--olive); outline-offset: 0; border-color: var(--olive); }\n        .rbp .err { color: var(--wine); font-size: 14px; margin: 10px 0 0; }\n        .rbp [hidden] { display: none !important; }\n        .rbp .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }\n        @media (max-width: 560px) { .rbp h1 { font-size: 21px; } .rbp .card { padding: 16px; border-radius: 18px; } }\n        '
  )
  env.w(R.s(env.yieldContent('style')))
  env.w('    </style>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('content')
  env.w(
    '    <div class="rbp" data-testid="portal-in-site">\n        <div class="wrap">\n            <div class="rbp-bar">'
  )
  if (!!R.t(F.trim(env.yieldContent('start')))) {
    env.w('<div>')
    env.w(R.s(env.yieldContent('start')))
    env.w('</div>')
  }
  env.w(' ')
  if (!!R.t(F.trim(env.yieldContent('end')))) {
    env.w('<div>')
    env.w(R.s(env.yieldContent('end')))
    env.w('</div>')
  }
  env.w('</div>\n            ')
  env.w(R.s(env.yieldContent('main')))
  env.w('        </div>\n    </div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('scripts')
  env.w('    <script nonce="')
  env.w(F.e(v.nonce))
  env.w(
    "\">\n        // خروجٌ من صفحةٍ بقيت مفتوحةً ساعات: رمزُها قدُم، فتُجدَّد ولا تُعرض صفحةُ خطأ\n        document.querySelectorAll('form[data-leave]').forEach(function (form) {\n            form.addEventListener('submit', function (e) {\n                e.preventDefault();\n                fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content } })\n                    .then(function (r) { if (r.ok) location.replace(location.pathname); else location.reload(); })\n                    .catch(function () { form.submit(); });\n            });\n        });\n    </script>\n    "
  )
  env.w(R.s(env.yieldContent('script')))
  env.stopSection()
  env.w('\n')
  env.w(R.s(await env.render('store.ribbon.layout', null, { ...v })))
}
