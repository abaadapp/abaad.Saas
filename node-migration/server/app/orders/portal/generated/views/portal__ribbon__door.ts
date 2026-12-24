// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F, Js } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('style')
  env.w(
    '    .door { max-width: 440px; margin: 5vh auto 0; text-align: center; }\n    .door .card { padding: 26px 22px; margin-top: 18px; text-align: start; }\n    .door label { display: block; font-weight: 500; margin-bottom: 6px; } .door .btn { width: 100%; margin-top: 14px; }\n'
  )
  env.stopSection()
  env.w('\n')
  env.startSection('main')
  env.w('    <div class="door">\n        <h1>')
  env.w(F.e(v.shop))
  env.w('</h1>\n        <p class="muted" style="margin:0">')
  env.w(F.e(v.t('welcomeGuest')))
  env.w('</p>\n\n        <noscript><p class="err">')
  env.w(F.e(v.t('needJs')))
  env.w(
    '</p></noscript>\n\n        <form class="card" id="login" data-testid="portal-login" autocomplete="on" novalidate>\n            <label for="phone">'
  )
  env.w(F.e(v.t('phoneLabel')))
  env.w(
    '</label>\n            <input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" maxlength="30" autofocus>\n            <p class="muted sm" style="margin:6px 0 0">'
  )
  env.w(F.e(v.t('phoneHint')))
  env.w(
    '</p>\n            <p class="err" id="error" role="alert" hidden></p>\n            <button class="btn main" id="enter" type="submit">'
  )
  env.w(F.e(v.t('enter')))
  env.w('</button>\n        </form>\n    </div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('script')
  env.w('    <script nonce="')
  env.w(F.e(v.nonce))
  env.w('">\n        (function () {\n            var texts = ')
  env.w(
    F.e(
      Js.from(
        R.m(
          ['enter', v.t('enter')],
          ['entering', v.t('entering')],
          ['network', v.t('networkError')],
          ['phone', v.t('phoneShort')],
          ['slow', v.t('slowDown')]
        )
      )
    )
  )
  env.w(
    ";\n            var $ = function (id) { return document.getElementById(id); };\n            // أرقامٌ عربيّةٌ وفارسيّة تُعدّ أرقامًا\n            var count = function (v) { return (v.match(/[0-9٠-٩۰-۹]/g) || []).length; };\n            var say = function (m) { $('error').textContent = m; $('error').hidden = false; };\n\n            $('login').addEventListener('submit', function (e) {\n                e.preventDefault(); $('error').hidden = true;\n                if (count($('phone').value) < 8) { say(texts.phone); $('phone').focus(); return; }\n                var enter = $('enter'); enter.disabled = true; enter.textContent = texts.entering;\n                fetch("
  )
  env.w(F.e(Js.from(F.route('my.login', R.l(), false))))
  env.w(
    ", {\n                    method: 'POST', credentials: 'same-origin', referrerPolicy: 'no-referrer',\n                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content },\n                    body: JSON.stringify({ phone: $('phone').value }),\n                }).then(function (r) {\n                    if (r.status === 419) { location.reload(); return; }\n                    return r.json().catch(function () { return {}; }).then(function (d) {\n                        if (r.ok && d.ok) { location.reload(); return; }\n                        throw r.status === 429 && !d.wait ? texts.slow : d.message || texts.network;\n                    });\n                }).catch(function (m) { say(typeof m === 'string' ? m : texts.network); enter.disabled = false; enter.textContent = texts.enter; });\n            });\n        })();\n    </script>\n"
  )
  env.stopSection()
  env.w('\n')
  env.w(
    R.s(
      await env.render(R.t(v.inSite) ? 'portal.ribbon.site' : 'portal.ribbon.layout', null, {
        ...v,
      })
    )
  )
}
