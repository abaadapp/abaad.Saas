// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { StoreAsset } from '../../../../website/front/generated/classes/StoreAsset.js'
import { R, F } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n<!DOCTYPE html>\n<html lang="')
  env.w(F.e(v.lang))
  env.w('" dir="')
  env.w(F.e(v.dir))
  env.w(
    '">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">\n    <meta name="referrer" content="no-referrer">\n    <meta name="format-detection" content="telephone=no">\n    <meta name="csrf-token" content="'
  )
  env.w(F.e(F.csrf_token()))
  env.w('">\n    <meta name="theme-color" content="#f7f2ec">\n    <title>')
  env.w(F.e(v.t('title')))
  env.w(' — ')
  env.w(F.e(v.shop))
  env.w('</title>\n    <link rel="icon" type="image/svg+xml" href="')
  env.w(F.e(StoreAsset.url('/brand/ribbon/favicon.svg')))
  env.w('">\n    <link rel="apple-touch-icon" href="')
  env.w(F.e(StoreAsset.url('/brand/ribbon/apple-touch-icon.png')))
  env.w('">\n    <link rel="stylesheet" href="')
  env.w(F.e(StoreAsset.url('/fonts/ibm-plex-arabic.css')))
  env.w(
    "\">\n    <style>\n        /* ألوانُ دليل هويّة RIBBON كما في متجره: الأخضرُ #58563C والكريميّ #F7F2EC */\n        :root { --olive: #58563c; --olive-d: #474530; --cream: #f7f2ec; --soft: #efe8de; --line: #e4dcd1; --ink: #2b2a20; --muted: #7b776a; --wine: #5f2832; --card: #fffdfa; }\n        * { box-sizing: border-box; }\n        html { -webkit-text-size-adjust: 100%; }\n        body { margin: 0; min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; background: var(--cream); color: var(--ink); font: 400 15px/1.65 'IBM Plex Sans Arabic', system-ui, -apple-system, 'Segoe UI', Tahoma, Arial, sans-serif; -webkit-font-smoothing: antialiased; }\n        a { color: inherit; } button, input { font: inherit; color: inherit; }\n        .wrap { width: 100%; max-width: 980px; margin: 0 auto; padding: 0 18px; }\n        .top { padding: 14px 0 10px; border-bottom: 1px solid var(--line); background: var(--cream); }\n        .top .wrap { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; }\n        .top .end { display: flex; justify-content: flex-end; gap: 8px; }\n        .logo { display: block; height: 58px; width: auto; max-width: 210px; object-fit: contain; }\n        .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--line); background: var(--card); color: var(--olive); text-decoration: none; cursor: pointer; font-size: 14px; font-weight: 500; transition: background .15s, border-color .15s; white-space: nowrap; }\n        .btn:hover { background: var(--soft); } .btn:disabled { opacity: .55; cursor: default; }\n        .btn.main { background: var(--olive); border-color: var(--olive); color: var(--cream); } .btn.main:hover { background: var(--olive-d); }\n        .btn.text { border-color: transparent; background: transparent; padding: 0 8px; }\n        .btn.sm { min-height: 38px; padding: 0 12px; font-size: 13px; }\n        @media (pointer: coarse) { .btn, .btn.sm { min-height: 44px; } }\n        :focus-visible { outline: 2px solid var(--olive); outline-offset: 2px; }\n        main { flex: 1; padding: 22px 0 34px; }\n        .card { background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 20px; }\n        .muted { color: var(--muted); } .sm { font-size: 13px; } .num { direction: ltr; unicode-bidi: isolate; display: inline-block; font-variant-numeric: tabular-nums; }\n        h1 { font-size: 24px; line-height: 1.35; margin: 0 0 4px; font-weight: 600; color: var(--olive-d); } h2 { font-size: 17px; margin: 0; font-weight: 600; color: var(--olive-d); }\n        input[type=text], input[type=tel], input[type=search], input[type=date] { width: 100%; min-height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: 12px; background: #fff; font-size: 16px; }\n        input:focus { outline: 2px solid var(--olive); outline-offset: 0; border-color: var(--olive); }\n        .err { color: var(--wine); font-size: 14px; margin: 10px 0 0; }\n        footer { padding: 18px 0 26px; text-align: center; color: var(--muted); font-size: 11px; letter-spacing: .04em; }\n        [hidden] { display: none !important; }\n        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }\n        @media (max-width: 560px) { .logo { height: 46px; max-width: 150px; } .top .btn { padding: 0 10px; } h1 { font-size: 21px; } .card { padding: 16px; border-radius: 18px; } }\n        "
  )
  env.w(R.s(env.yieldContent('style')))
  env.w(
    '    </style>\n</head>\n<body>\n    <header class="top">\n        <div class="wrap">\n            <div>'
  )
  env.w(R.s(env.yieldContent('start')))
  env.w('</div>\n            <img class="logo" src="')
  env.w(F.e(F.route('my.logo', R.l(), false)))
  env.w('" alt="')
  env.w(F.e(v.shop))
  env.w(
    '" data-testid="portal-logo">\n            <div class="end">\n                <a class="btn sm text" href="'
  )
  env.w(F.e(F.route('my.index', R.m(['lang', v.lang === 'en' ? 'ar' : 'en']), false)))
  env.w('" data-testid="portal-lang">')
  env.w(F.e(v.t('langBtn')))
  env.w('</a>\n                ')
  env.w(R.s(env.yieldContent('end')))
  env.w('            </div>\n        </div>\n    </header>\n    <main><div class="wrap">')
  env.w(R.s(env.yieldContent('main')))
  env.w('</div></main>\n    <footer>')
  env.w(F.e(v.t('poweredBy')))
  env.w('</footer>\n    <script nonce="')
  env.w(F.e(v.nonce))
  env.w(
    "\">\n        // خروجٌ من صفحةٍ بقيت مفتوحةً ساعات: رمزُها قدُم، فتُجدَّد ولا تُعرض صفحةُ خطأ\n        document.querySelectorAll('form[data-leave]').forEach(function (form) {\n            form.addEventListener('submit', function (e) {\n                e.preventDefault();\n                fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content } })\n                    .then(function (r) { if (r.ok) location.replace(location.pathname); else location.reload(); })\n                    .catch(function () { form.submit(); });\n            });\n        });\n    </script>\n    "
  )
  env.w(R.s(env.yieldContent('script')))
  env.w('</body>\n</html>\n')
}
