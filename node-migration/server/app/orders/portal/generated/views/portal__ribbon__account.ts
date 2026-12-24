// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { RibbonPortal_Account } from '../classes/RibbonPortal_Account.js'
import { R, F, Js } from '../../runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.startSection('style')
  env.w(
    '    .hi { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; justify-content: space-between; margin-bottom: 18px; }\n    .hi .side { display: flex; align-items: center; gap: 10px; }\n    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }\n    .stat { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 16px; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; }\n    .stat > span:first-child { color: var(--muted); font-size: 13px; } .stat strong { font-size: 19px; font-weight: 600; color: var(--olive-d); overflow-wrap: anywhere; } .stat small { font-size: 13px; font-weight: 400; }\n    .stat.hero { background: var(--olive); border-color: var(--olive); } .stat.hero > span:first-child, .stat.hero strong { color: var(--cream); } .stat.hero strong { font-size: 24px; }\n    .tabs { display: flex; gap: 6px; margin: 22px 0 14px; border-bottom: 1px solid var(--line); }\n    .tab { border: 0; background: none; padding: 10px 14px; min-height: 44px; cursor: pointer; color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; font-weight: 500; }\n    .tab[aria-selected=true] { color: var(--olive-d); border-color: var(--olive); }\n    .filter { display: grid; grid-template-columns: 1.6fr 1fr 1fr auto auto; gap: 10px; align-items: end; margin-bottom: 14px; } .filter > *, .filter input { min-width: 0; } .filter input[type=date] { max-width: 100%; } .filter label span { display: block; font-size: 12px; color: var(--muted); margin-bottom: 3px; }\n    .list { list-style: none; margin: 0; padding: 0; }\n    .row { display: grid; grid-template-columns: minmax(0, 1.5fr) 100px 124px 112px minmax(0, 1.4fr); gap: 12px; align-items: center; padding: 14px 4px; border-top: 1px solid var(--line); } .row:first-child { border-top: 0; }\n    .row .who, .row .sum, .row .when { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; } .row .who .num { overflow-wrap: anywhere; } .row .state { justify-self: start; } .row .acts { display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end; }\n    .state { font-size: 12px; font-weight: 500; padding: 4px 10px; border-radius: 999px; white-space: nowrap; background: var(--soft); color: var(--olive-d); }\n    .state.paid { background: #e6ede0; color: #3f5a2c; } .state.partial { background: #f6ecd2; color: #7a5a12; } .state.unpaid { background: #f5e1df; color: #8a2f2a; } .state.void { background: #ece8e2; color: var(--muted); }\n    .more { display: flex; justify-content: center; margin-top: 12px; } .empty { text-align: center; color: var(--muted); padding: 26px 0; margin: 0; }\n    .trio { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; } .trio > div { background: var(--soft); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; align-items: flex-start; min-width: 0; } .trio strong { font-size: 20px; color: var(--olive-d); }\n    .rules { margin: 16px 0; padding: 14px 16px; border: 1px dashed var(--line); border-radius: 14px; } .rules ul { margin: 6px 0 0; padding-inline-start: 18px; } main h3 { font-size: 15px; margin: 0 0 4px; color: var(--olive-d); }\n    .pt { display: flex; justify-content: space-between; gap: 12px; padding: 12px 2px; border-top: 1px solid var(--line); } .pt:first-child { border-top: 0; } .pt > div { display: flex; flex-direction: column; align-items: flex-start; } .pt .amt { align-items: flex-end; } .pt strong { font-weight: 500; } .plus { color: #3f5a2c; } .minus { color: #8a2f2a; }\n    dialog { max-width: 400px; width: calc(100% - 40px); color: var(--ink); } dialog::backdrop { background: rgb(43 42 32 / .45); } dialog form { display: flex; flex-wrap: wrap; gap: 8px; } dialog .btn { flex: 1 1 130px; }\n    .flash { animation: flash 1.6s ease-out; } @keyframes flash { from { background: #f1ead9; } to { background: transparent; } }\n    @media (prefers-reduced-motion: reduce) { .flash { animation: none; } }\n    @media (max-width: 820px) { .stats { grid-template-columns: 1fr 1fr; } .filter { grid-template-columns: 1fr 1fr; } .filter label:first-child { grid-column: 1 / -1; } }\n    @media (max-width: 680px) { .row { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; } .row .when { flex-direction: row; gap: 8px; grid-column: 1; } .row .sum { grid-row: 1; grid-column: 2; align-items: flex-end; } .row .state { justify-self: end; grid-row: 2; grid-column: 2; } .row .acts { grid-column: 1 / -1; justify-content: flex-start; } .stat strong { font-size: 17px; } }\n'
  )
  env.stopSection()
  env.w('\n')
  env.startSection('start')
  env.w('    <button class="btn sm text" type="button" id="leave-ask" data-testid="portal-logout">')
  env.w(F.e(v.t('logout')))
  env.w('</button>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('main')
  env.w('    <section class="hi">\n        <div><h1 data-testid="portal-hello">')
  env.w(F.e(v.t('hello', R.m(['name', R.at(v.summary, 'name')]))))
  env.w('</h1><p class="muted" style="margin:0">')
  env.w(F.e(v.t('helloSub')))
  env.w('</p></div>\n        <div class="side">\n            <span class="muted sm">')
  env.w(F.e(v.t('updated')))
  env.w(' <span class="num" id="updated" data-testid="portal-updated">')
  env.w(F.e(v.updated))
  env.w(
    '</span></span>\n            <button class="btn sm" type="button" id="refresh" data-testid="portal-refresh">'
  )
  env.w(F.e(v.t('refresh')))
  env.w(
    '</button>\n        </div>\n    </section>\n    <p class="err" id="offline" role="status" hidden>'
  )
  env.w(F.e(v.t('networkError')))
  env.w('</p>\n\n    <div id="summary">')
  env.w(R.s(await env.render('portal.ribbon._summary', null, { ...v })))
  env.w(
    '</div>\n\n    <div class="tabs" role="tablist">\n        <button class="tab" role="tab" type="button" aria-selected="true" aria-controls="p-buy" id="t-buy">'
  )
  env.w(F.e(v.t('purchases')))
  env.w(
    '</button>\n        <button class="tab" role="tab" type="button" aria-selected="false" aria-controls="p-pts" id="t-pts">'
  )
  env.w(F.e(v.t('pointsTitle')))
  env.w(
    '</button>\n    </div>\n\n    <section class="card" id="p-buy" role="tabpanel" aria-labelledby="t-buy">\n        <form class="filter" id="filter">\n            <label><span>'
  )
  env.w(F.e(v.t('searchNumber')))
  env.w(
    '</span><input type="search" name="q" maxlength="60" autocomplete="off"></label>\n            <label><span>'
  )
  env.w(F.e(v.t('from')))
  env.w('</span><input type="date" name="from"></label>\n            <label><span>')
  env.w(F.e(v.t('to')))
  env.w(
    '</span><input type="date" name="to"></label>\n            <button class="btn main" type="submit">'
  )
  env.w(F.e(v.t('apply')))
  env.w('</button>\n            <button class="btn" type="reset">')
  env.w(F.e(v.t('clear')))
  env.w('</button>\n        </form>\n        <ul class="list" id="rows" data-testid="portal-rows">')
  v.__currentLoopData = R.at(v.purchases, 'rows')
  env.addLoop(v.__currentLoopData)
  L1: for (const [, v1] of R.each(v.__currentLoopData)) {
    v.row = v1
    env.incrementLoopIndices()
    v.loop = env.getLastLoop()
    env.w(R.s(await env.render('portal.ribbon._row', null, { ...v })))
  }
  env.popLoop()
  v.loop = env.getLastLoop()
  env.w('</ul>\n        <p class="empty" id="empty" data-testid="portal-empty" ')
  if (!R.same(R.at(v.purchases, 'rows'), R.l())) {
    env.w(' hidden ')
  }
  env.w('>')
  env.w(F.e(v.t('empty')))
  env.w(
    '</p>\n        <div class="more"><button class="btn" type="button" id="more" data-testid="portal-more" '
  )
  if (!R.t(R.at(v.purchases, 'more'))) {
    env.w(' hidden ')
  }
  env.w('>')
  env.w(F.e(v.t('more')))
  env.w(
    '</button></div>\n    </section>\n\n    <section class="card" id="p-pts" role="tabpanel" aria-labelledby="t-pts" hidden data-testid="portal-points-panel">'
  )
  env.w(R.s(await env.render('portal.ribbon._points', null, { ...v })))
  env.w(
    '</section>\n\n    \n    <dialog id="leave" class="card" data-testid="portal-leave" aria-labelledby="leave-text">\n        <p id="leave-text" style="margin:0 0 16px">'
  )
  env.w(F.e(v.t('logoutAsk')))
  env.w('</p>\n        <form method="post" action="')
  env.w(F.e(F.route('my.logout', R.l(), false)))
  env.w('" data-leave>')
  env.w(R.s(F.csrf_field()))
  env.w('            <button class="btn main" type="submit" data-testid="portal-leave-yes">')
  env.w(F.e(v.t('logout')))
  env.w('</button>\n            <button class="btn" type="button" id="leave-no">')
  env.w(F.e(v.t('logoutNo')))
  env.w('</button>\n        </form>\n    </dialog>\n')
  env.stopSection()
  env.w('\n')
  env.startSection('script')
  env.w('    <script nonce="')
  env.w(F.e(v.nonce))
  env.w('">\n        (function () {\n            var url = ')
  env.w(
    F.e(
      Js.from(
        R.m(
          ['data', F.route('my.data', R.l(), false)],
          ['points', F.route('my.points', R.l(), false)]
        )
      )
    )
  )
  env.w(';\n            var texts = ')
  env.w(F.e(Js.from(R.m(['empty', v.t('empty')], ['emptyFiltered', v.t('emptyFiltered')]))))
  env.w(';\n            var PAGE = ')
  env.w(F.e(RibbonPortal_Account.PAGE))
  env.w(', MAX = ')
  env.w(F.e(RibbonPortal_Account.MAX))
  env.w(
    ";\n            var $ = function (id) { return document.getElementById(id); };\n            var rows = $('rows'), filter = $('filter'), query = {}, busy = false;\n\n            var node = function (html) { var b = document.createElement('template'); b.innerHTML = html.trim(); return b.content.firstElementChild; };\n            var find = function (list, k) { return list.querySelector('[data-key=\"' + k + '\"]'); };\n            var get = function (to, params) {\n                var q = new URLSearchParams(); Object.keys(params).forEach(function (k) { if (params[k] !== '' && params[k] != null) q.set(k, params[k]); });\n                return fetch(to + '?' + q, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } }).then(function (r) {\n                    if (r.status === 401) { location.reload(); throw 0; }\n                    if (!r.ok) throw r.status;\n                    $('offline').hidden = true; return r.json();\n                });\n            };\n            var empty = function () { $('empty').hidden = rows.children.length > 0; $('empty').textContent = Object.keys(query).length ? texts.emptyFiltered : texts.empty; };\n\n            /*\n             * يُدمج بالمفتاح لا بالموضع: ما تغيّر حالُه يُبدَّل في مكانه، والجديدُ يُدرَج أوّلًا،\n             * وما حُمّل من القديم يبقى. فبيعةٌ جديدة لا تُسقط صفًّا ولا تكرّره.\n             */\n            var merge = function (list) {\n                var before = null;\n                for (var i = list.length - 1; i >= 0; i--) {\n                    var fresh = node(list[i].html), old = find(rows, list[i].key);\n                    if (old) { if (old.outerHTML !== fresh.outerHTML) { rows.replaceChild(fresh, old); fresh.classList.add('flash'); before = fresh; } else before = old; }\n                    else { rows.insertBefore(fresh, before || rows.firstChild); fresh.classList.add('flash'); before = fresh; }\n                }\n            };\n            var load = function (mode) {\n                if (busy) return; busy = true; $('refresh').disabled = mode === 'reset';\n                var poll = mode === 'poll', offset = mode === 'more' ? rows.children.length : 0;\n                var limit = poll ? Math.min(MAX, Math.max(PAGE, rows.children.length)) : PAGE;\n                get(url.data, Object.assign({ offset: offset, limit: limit, all: mode === 'more' ? '' : 1 }, query)).then(function (d) {\n                    if (mode === 'reset') rows.replaceChildren();\n                    if (poll) merge(d.rows); else d.rows.forEach(function (r) { if (!find(rows, r.key)) rows.appendChild(node(r.html)); });\n                    if (!poll || rows.children.length <= limit) $('more').hidden = !d.more;\n                    if (d.summary) $('summary').innerHTML = d.summary;\n                    if (d.points && !(poll && $('pts') && $('pts').children.length > PAGE)) $('p-pts').innerHTML = d.points;\n                    if (d.summary) $('updated').textContent = d.updated;\n                    empty();\n                }).catch(function (e) { if (e !== 0) $('offline').hidden = false; }).then(function () { busy = false; $('refresh').disabled = false; });\n            };\n\n            $('leave-ask').addEventListener('click', function () { $('leave').showModal(); });\n            $('leave-no').addEventListener('click', function () { $('leave').close(); });\n            $('refresh').addEventListener('click', function () { load('reset'); });\n            $('more').addEventListener('click', function () { load('more'); });\n            filter.addEventListener('submit', function (e) {\n                e.preventDefault(); query = {}; new FormData(filter).forEach(function (v, k) { if (String(v).trim() !== '') query[k] = String(v).trim(); }); load('reset');\n            });\n            filter.addEventListener('reset', function () { query = {}; setTimeout(function () { load('reset'); }, 0); });\n            $('p-pts').addEventListener('click', function (e) {\n                if (!e.target || e.target.id !== 'pts-more') return;\n                var list = $('pts');\n                get(url.points, { offset: list.children.length }).then(function (d) { d.rows.forEach(function (r) { if (!find(list, r.key)) list.appendChild(node(r.html)); }); e.target.hidden = !d.more; }).catch(function (x) { if (x !== 0) $('offline').hidden = false; });\n            });\n            ['buy', 'pts'].forEach(function (name) {\n                $('t-' + name).addEventListener('click', function () {\n                    ['buy', 'pts'].forEach(function (n) { $('t-' + n).setAttribute('aria-selected', String(n === name)); $('p-' + n).hidden = n !== name; });\n                });\n            });\n\n            // كلَّ ثلاثين ثانية والصفحةُ أمامه، وعند العودة إليها — ولا نبضةَ لصفحةٍ لا تُرى\n            var last = Date.now(), tick = function () { if (document.hidden) return; last = Date.now(); load('poll'); };\n            setInterval(tick, 30000);\n            document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - last > 3000) tick(); });\n            window.addEventListener('pageshow', function (e) { if (e.persisted) tick(); });\n        })();\n    </script>\n"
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
