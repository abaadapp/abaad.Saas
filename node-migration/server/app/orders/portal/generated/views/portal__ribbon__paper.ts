// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F, Js } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('style')
  env.w(
    '    .bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; margin-bottom: 14px; } .bar .acts { display: flex; flex-wrap: wrap; gap: 8px; }\n    .stage { background: #fff; border: 1px solid var(--line); border-radius: 16px; overflow: hidden; position: relative; min-height: 320px; } .stage iframe { border: 0; display: block; transform-origin: 0 0; position: absolute; top: 0; left: 0; background: #fff; }\n'
  )
  env.stopSection()
  env.w('\n')
  env.startSection('start')
  env.w('    <a class="btn sm text" href="')
  env.w(F.e(F.route('my.index', R.l(), false)))
  env.w('" data-testid="portal-back">')
  env.w(F.e(v.t('back')))
  env.w('</a>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('main')
  env.w(
    '    <div class="bar">\n        <h1 style="margin:0"><span class="num" data-testid="portal-paper-number">'
  )
  env.w(F.e(v.number))
  env.w(
    '</span></h1>\n        <div class="acts">\n            <button class="btn sm" type="button" id="print" data-testid="portal-print">'
  )
  env.w(F.e(v.t('print')))
  env.w('</button>\n            <a class="btn sm" href="')
  env.w(F.e(F.route('my.paper.pdf', R.l(v.kind, v.id), false)))
  env.w('" target="_blank" rel="noopener" data-testid="portal-open-pdf">')
  env.w(F.e(v.t('open')))
  env.w('</a>\n            <a class="btn sm main" href="')
  env.w(F.e(F.route('my.paper.pdf', R.m([R.NEXT, v.kind], [R.NEXT, v.id], ['download', 1]), false)))
  env.w('" data-testid="portal-download">')
  env.w(F.e(v.t('pdf')))
  env.w(
    '</a>\n        </div>\n    </div>\n    <div class="stage" id="stage"><iframe id="sheet" title="'
  )
  env.w(F.e(v.number))
  env.w('" src="')
  env.w(F.e(F.route('my.paper.sheet', R.l(v.kind, v.id), false)))
  env.w('" width="794" height="1123" scrolling="no" data-testid="portal-sheet"></iframe></div>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('script')
  env.w('    <script nonce="')
  env.w(F.e(v.nonce))
  env.w(
    "\">\n        (function () {\n            // الورقةُ بعرضها الحقيقيّ (A4) تُصغَّر إلى عرض الشاشة، ويُقاس طولُها منها\n            var stage = document.getElementById('stage'), sheet = document.getElementById('sheet'), W = 794;\n            var fit = function () {\n                var h = 1123; try { h = Math.max(h, sheet.contentDocument.documentElement.scrollHeight); } catch (e) {}\n                var s = Math.min(1, stage.clientWidth / W), x = Math.max(0, (stage.clientWidth - W * s) / 2);\n                sheet.height = h; sheet.style.transform = 'translateX(' + x + 'px) scale(' + s + ')'; stage.style.height = Math.ceil(h * s) + 'px';\n            };\n            sheet.addEventListener('load', fit); window.addEventListener('resize', fit); fit();\n            document.getElementById('print').addEventListener('click', function () { try { sheet.contentWindow.focus(); sheet.contentWindow.print(); } catch (e) { window.open("
  )
  env.w(F.e(Js.from(F.route('my.paper.pdf', R.l(v.kind, v.id), false))))
  env.w(", '_blank', 'noopener'); } });\n        })();\n    </script>\n")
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
