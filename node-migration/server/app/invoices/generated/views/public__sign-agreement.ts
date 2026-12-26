// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocument } from '../classes/PlatformDocument.js'
import { PlatformDocuments } from '../classes/PlatformDocuments.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  let _t1: any
  env.w('\n')
  v.en = R.prop(v.doc, 'language') === 'en'
  v.state = R.call(v.doc, 'state', [])
  v.signed = R.same(v.state, PlatformDocument.SIGNED)
  v.open = R.same(v.state, PlatformDocument.SENT)
  v.client = R.prop(v.doc, 'client') ?? R.l()
  v.shown = PlatformDocuments.providerName(v.provider)
  v.contact = v.shown !== '' ? v.shown : F.__('مُرسِل المستند')
  v.heading = R.t(v.en)
    ? R.t((_t1 = R.prop(v.doc, 'title_en')))
      ? _t1
      : R.prop(v.doc, 'title')
    : R.prop(v.doc, 'title')
  env.w('<!DOCTYPE html>\n<html lang="')
  env.w(F.e(R.t(v.en) ? 'en' : 'ar'))
  env.w('" dir="')
  env.w(F.e(R.t(v.en) ? 'ltr' : 'rtl'))
  env.w(
    '">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <meta name="robots" content="noindex, nofollow">\n    <meta name="referrer" content="no-referrer">\n    <title>'
  )
  env.w(F.e(v.heading))
  if (v.shown !== '') {
    env.w(' — ')
    env.w(F.e(v.shown))
  }
  env.w(
    '</title>\n    <style>\n        :root { --ink:#0f0f0f; --muted:#6b7280; --faint:#9ca3af; --rule:#e7e8ea; --card:#fff; --soft:#f6f6f5; --ok:#047857; --bad:#b91c1c; }\n        * { box-sizing: border-box; }\n        body { margin:0; padding:16px 12px 48px; background:#f2f2f1; color:var(--ink); font:15px/1.7 -apple-system,"Segoe UI",system-ui,"Helvetica Neue",Arial,sans-serif; }\n        .sheet { max-width:760px; margin:0 auto; background:var(--card); border:1px solid var(--rule); border-radius:18px; overflow:hidden; }\n        .pad { padding:22px 20px; } .rule { border-top:1px solid var(--rule); }\n        .muted { color:var(--muted); } .faint { color:var(--faint); } .xs { font-size:12px; } .sm { font-size:13.5px; }\n        .ltr { direction:ltr; unicode-bidi:isolate; }\n        .top { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }\n        .logo { height:26px; width:auto; display:block; margin-bottom:6px; } .brand { font-size:15px; font-weight:700; }\n        h1 { font-size:22px; margin:0; line-height:1.3; } h1 small { display:block; font-size:13px; font-weight:500; color:var(--muted); }\n        .meta { text-align:end; font-size:13px; color:var(--muted); } .meta b { color:var(--ink); font-weight:600; }\n        h2 { font-size:15px; margin:0 0 12px; display:flex; gap:8px; align-items:baseline; } h2 .n { color:var(--faint); font-variant-numeric:tabular-nums; }\n        table.kv { width:100%; border-collapse:collapse; } table.kv td { padding:5px 0; vertical-align:top; } table.kv td:first-child { width:38%; padding-inline-end:10px; }\n        .grid-wrap { overflow-x:auto; } table.grid { width:100%; border-collapse:collapse; font-size:13.5px; min-width:420px; }\n        table.grid th, table.grid td { border:1px solid var(--rule); padding:6px 8px; text-align:start; } table.grid th { background:var(--soft); }\n        ol.terms { margin:0; padding-inline-start:20px; } ol.terms li { margin-bottom:8px; }\n        .para { margin:0 0 10px; }\n        label.f { display:block; font-size:12.5px; color:var(--muted); margin-bottom:10px; } label.f .req { color:var(--bad); }\n        input.t { width:100%; margin-top:4px; padding:10px 12px; font:inherit; font-size:15px; border:1px solid var(--rule); border-radius:10px; background:#fff; color:var(--ink); }\n        .fields { display:grid; grid-template-columns:1fr 1fr; gap:10px 12px; }\n        .agree { display:flex; gap:10px; align-items:flex-start; background:var(--soft); border-radius:12px; padding:12px 14px; cursor:pointer; }\n        .agree input { width:20px; height:20px; margin-top:3px; accent-color:#0f0f0f; flex-shrink:0; }\n        .pad-sig { position:relative; margin-top:12px; border:1.5px dashed #c9cbcf; border-radius:14px; background:#fff; touch-action:none; }\n        canvas#sig { display:block; width:100%; height:190px; border-radius:14px; cursor:crosshair; }\n        .sig-hint { position:absolute; inset-inline:0; top:50%; transform:translateY(-50%); text-align:center; color:var(--faint); pointer-events:none; font-size:14px; }\n        .row { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:8px; flex-wrap:wrap; }\n        .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:12px 18px; border-radius:12px; border:1px solid var(--ink); background:var(--ink); color:#fff; font:inherit; font-weight:700; font-size:15px; cursor:pointer; text-decoration:none; }\n        .btn.ghost { background:#fff; color:var(--ink); border-color:var(--rule); font-weight:600; } .btn[disabled] { opacity:.4; cursor:not-allowed; } .wide { width:100%; }\n        .alert { border-radius:12px; padding:12px 14px; font-size:14px; } .alert.bad { background:#fef2f2; color:#7f1d1d; } .alert.ok { background:#ecfdf5; color:#065f46; } .alert.info { background:var(--soft); }\n        .stamp { display:flex; align-items:center; gap:10px; color:var(--ok); font-weight:700; }\n        .stamp .tick { width:30px; height:30px; border-radius:50%; background:var(--ok); color:#fff; display:inline-flex; align-items:center; justify-content:center; }\n        .sig-img { max-width:260px; max-height:110px; display:block; margin-top:8px; } .hash { word-break:break-all; }\n        footer { max-width:760px; margin:14px auto 0; text-align:center; }\n        @media (max-width:560px) { .fields { grid-template-columns:1fr; } .meta { text-align:start; } h1 { font-size:20px; } }\n        @media print { body { background:#fff; padding:0; } .sheet { border:none; } .no-print { display:none !important; } }\n    </style>\n</head>\n<body>\n<div class="sheet">\n    <div class="pad top">\n        <div>\n            <img class="logo" src="'
  )
  env.w(F.e(F.asset('brand/abaad/logo.svg')))
  env.w('" alt="')
  env.w(F.e(v.shown))
  env.w('">\n            ')
  if (v.shown !== '') {
    env.w('<div class="brand">')
    env.w(F.e(v.shown))
    env.w('</div>')
  }
  env.w('            <div class="xs muted">\n                ')
  if (R.t(R.at(v.provider, 'website'))) {
    env.w('<span class="ltr">')
    env.w(F.e(R.at(v.provider, 'website')))
    env.w('</span>')
  }
  env.w('                ')
  if (R.t(R.at(v.provider, 'phone'))) {
    env.w(' · <span class="ltr">')
    env.w(F.e(R.at(v.provider, 'phone')))
    env.w('</span>')
  }
  env.w('            </div>\n        </div>\n        <div class="meta">\n            <h1>')
  env.w(F.e(v.heading))
  env.w('</h1>\n            <div>')
  env.w(F.e(F.__('رقم المستند')))
  env.w(' · <b class="ltr" data-testid="document-number">')
  env.w(F.e(R.prop(v.doc, 'number')))
  env.w('</b></div>\n            <div>')
  env.w(F.e(F.__('تاريخ الإصدار')))
  env.w(' · <b class="ltr">')
  env.w(F.e(PlatformDocuments.issuedOn(v.doc)))
  env.w('</b></div>\n            ')
  if (R.t(R.prop(v.doc, 'parent_document_id')) && R.t(await R.prop(v.doc, 'parent'))) {
    env.w('                <div class="xs muted">')
    env.w(F.e(F.__('رقم الاتفاقية الأصلية')))
    env.w(' · <span class="ltr">')
    env.w(F.e(R.prop(await R.prop(v.doc, 'parent'), 'number')))
    env.w('</span></div>\n            ')
  }
  env.w('        </div>\n    </div>\n\n    \n    ')
  if (R.same(v.state, PlatformDocument.CANCELLED)) {
    env.w('        <div class="pad rule"><div class="alert bad">')
    env.w(F.e(F.__('أُلغي هذا المستند ولم يعد يقبل التوقيع.')))
    env.w(' ')
    env.w(F.e(F.__('تواصل مع :c للحصول على رابط جديد.', R.m(['c', v.contact]))))
    env.w('</div></div>\n    ')
  } else if (v.state === 'expired') {
    env.w('        <div class="pad rule"><div class="alert bad">')
    env.w(F.e(F.__('انتهت صلاحية هذا الرابط.')))
    env.w(' ')
    env.w(F.e(F.__('تواصل مع :c للحصول على رابط جديد.', R.m(['c', v.contact]))))
    env.w('</div></div>\n    ')
  } else if (!R.t(v.readable)) {
    env.w('        <div class="pad rule"><div class="alert info">')
    env.w(
      F.e(
        F.__(
          'وُقِّع هذا المستند. ولحماية بيانات العميل وتوقيعه لا تُعرض نسخته الموقَّعة إلا على الجهاز والمتصفح الذي وُقِّع منه.'
        )
      )
    )
    env.w(' ')
    env.w(F.e(F.__('تواصل مع :c للحصول على نسختك.', R.m(['c', v.contact]))))
    env.w('</div></div>\n    ')
  }
  env.w('\n    ')
  if (R.t(F.session('done'))) {
    env.w('        <div class="pad rule no-print" id="done"><div class="alert ok">')
    env.w(F.e(F.__('شكرًا لك — تم إرسال توقيعك وحفظ المستند موقّعًا. نزّل نسختك PDF من أسفل الصفحة.')))
    env.w('</div></div>\n    ')
  }
  env.w('\n    ')
  if (R.t(v.readable)) {
    env.w('    <form method="POST" action="')
    env.w(F.e(F.route('documents.sign.submit', v.token)))
    env.w('" id="sign-form">\n        ')
    env.w(R.s(F.csrf_field()))
    env.w('        ')
    env.w(
      R.s(
        await env.render(
          'agreements.sections',
          R.m(['sections', R.prop(v.doc, 'composed') ?? R.l()], ['hideAck', true]),
          { ...v }
        )
      )
    )
    env.w('\n        <div class="pad rule">\n            <h2><span class="n">')
    env.w(F.e(F.__('التوقيع')))
    env.w('</span></h2>\n            ')
    if (R.t(v.signed)) {
      env.w('                <div class="stamp"><span class="tick">✓</span> ')
      env.w(F.e(F.__('تم توقيع المستند')))
      env.w('</div>\n                <div class="sm" style="margin-top:6px" id="signer">')
      env.w(F.e(R.at(v.client, 'name') ?? ''))
      env.w(' — ')
      env.w(F.e(R.prop(v.doc, 'signer_role')))
      env.w('</div>\n                <div class="sm muted" style="margin-top:4px">')
      env.w(F.e(F.__('بتاريخ')))
      env.w(' <span class="ltr">')
      env.w(F.e(PlatformDocuments.date(R.prop(v.doc, 'signed_at'))))
      env.w('</span></div>\n                ')
      if (R.t(v.signature)) {
        env.w('<img class="sig-img" src="')
        env.w(F.e(v.signature))
        env.w('" alt="">')
      }
      env.w('                <div class="xs faint hash" style="margin-top:10px">')
      env.w(F.e(F.__('بصمة المستند (SHA-256)')))
      env.w(': <span class="ltr">')
      env.w(F.e(R.prop(v.doc, 'content_hash')))
      env.w(
        '</span></div>\n                <div class="row no-print" style="margin-top:16px">\n                    <a class="btn wide" href="'
      )
      env.w(F.e(F.route('documents.sign.pdf', v.token)))
      env.w('" id="pdf">')
      env.w(F.e(F.__('تنزيل نسختك PDF')))
      env.w('</a>\n                </div>\n            ')
    } else if (R.t(v.open)) {
      env.w('                ')
      if (R.t(R.call(v.errors, 'any', []))) {
        env.w('<div class="alert bad" style="margin-bottom:12px">')
        env.w(F.e(await R.call(v.errors, 'first', [])))
        env.w('</div>')
      }
      env.w('                <div class="fields">\n                    <label class="f">')
      env.w(F.e(F.__('اسم الموقّع')))
      env.w(
        '<span class="req"> *</span>\n                        <input class="t" name="client[name]" id="signer-name" value="'
      )
      env.w(F.e(F.old('client.name', R.at(v.client, 'name') ?? '')))
      env.w(
        '" required maxlength="190" autocomplete="off">\n                    </label>\n                    <label class="f">'
      )
      env.w(F.e(F.__('صفة الموقّع')))
      env.w(
        '<span class="req"> *</span>\n                        <input class="t" name="signer_role" id="signer-role" value="'
      )
      env.w(F.e(F.old('signer_role')))
      env.w('" required maxlength="120" autocomplete="off" placeholder="')
      env.w(F.e(F.__('مثال: المالك، المدير العام')))
      env.w(
        '">\n                    </label>\n                </div>\n                <label class="agree">\n                    <input type="checkbox" name="agree" value="1" id="agree" '
      )
      if (R.t(F.old('agree'))) {
        env.w('checked')
      }
      env.w('>\n                    <span>')
      env.w(F.e(v.consent))
      env.w(
        '</span>\n                </label>\n                <div class="pad-sig">\n                    <canvas id="sig" aria-label="'
      )
      env.w(F.e(F.__('لوحة التوقيع')))
      env.w('"></canvas>\n                    <div class="sig-hint" id="sig-hint">')
      env.w(F.e(F.__('وقّع هنا بالإصبع أو الماوس')))
      env.w(
        '</div>\n                </div>\n                <input type="hidden" name="signature" id="signature">\n                <div class="row">\n                    <span class="xs muted" id="sig-state">'
      )
      env.w(F.e(F.__('التوقيع مطلوب لإرسال المستند')))
      env.w('</span>\n                    <button type="button" class="btn ghost" id="clear">')
      env.w(F.e(F.__('مسح التوقيع')))
      env.w(
        '</button>\n                </div>\n                <noscript><div class="alert bad" style="margin-top:12px">'
      )
      env.w(F.e(F.__('التوقيع يحتاج تفعيل JavaScript في المتصفح.')))
      env.w(
        '</div></noscript>\n                <div class="alert bad" id="send-error" role="alert" style="margin-top:12px; display:none"></div>\n                <div style="margin-top:16px">\n                    <button type="submit" class="btn wide" id="submit" disabled>'
      )
      env.w(F.e(F.__('إرسال التوقيع')))
      env.w(
        '</button>\n                    <div class="xs muted" id="missing" style="margin-top:6px; text-align:center"></div>\n                </div>\n            '
      )
    }
    env.w('            <p class="xs muted" style="margin:14px 0 0" id="esign-note">')
    env.w(F.e(F.__('توقيعٌ إلكترونيٌّ تلتقطه أبعاد، وليس شهادةً صادرةً عن مزوّد خدمات ثقةٍ مرخَّص.')))
    env.w('</p>\n        </div>\n    </form>\n    ')
  }
  env.w('</div>\n<footer class="xs faint">')
  if (v.shown !== '') {
    env.w('© ')
    env.w(F.e(v.shown))
  }
  env.w('</footer>\n\n')
  if (R.t(v.open)) {
    v.msg = R.m(
      ['fill', F.__('أكمل: :f', R.m(['f', ':f']))],
      ['agree', F.__('وافق على الشروط')],
      ['sign', F.__('أضف توقيعك')],
      ['added', F.__('تم إضافة التوقيع')],
      ['need', F.__('التوقيع مطلوب لإرسال المستند')],
      ['send', F.__('إرسال التوقيع')],
      ['sending', F.__('جارٍ الإرسال…')],
      ['signed', F.__('هذا المستند موقّع بالفعل.')],
      ['expired', F.__('انتهت جلسة الصفحة — حدّث الصفحة ثم وقّع مرة أخرى.')],
      ['many', F.__('محاولات كثيرة — انتظر دقيقة ثم اضغط «إرسال التوقيع» مرة أخرى.')],
      ['failed', F.__('تعذّر حفظ التوقيع — اضغط «إرسال التوقيع» مرة أخرى.')],
      [
        'net',
        F.__(
          'تعذّر الاتصال بالخادم — تحقّق من الإنترنت ثم اضغط «إرسال التوقيع» مرة أخرى. توقيعك ما زال في الصفحة ولم يُحفظ بعد.'
        ),
      ],
      ['name', F.__('اسم الموقّع')],
      ['role', F.__('صفة الموقّع')]
    )
    env.w('<script>\n(function () {\n    var M = ')
    env.w(R.s(F.json_encode(v.msg, 15, 512)))
    env.w(
      ";\n    var form = document.getElementById('sign-form');\n    var canvas = document.getElementById('sig');\n    var hint = document.getElementById('sig-hint');\n    var out = document.getElementById('signature');\n    var agree = document.getElementById('agree');\n    var nameIn = document.getElementById('signer-name');\n    var roleIn = document.getElementById('signer-role');\n    var submit = document.getElementById('submit');\n    var missing = document.getElementById('missing');\n    var state = document.getElementById('sig-state');\n    var error = document.getElementById('send-error');\n    var drawn = false, drawing = false, sending = false, ctx;\n\n    function setup(keep) {\n        var prev = keep && drawn ? canvas.toDataURL('image/png') : null;\n        var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;\n        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);\n        ctx = canvas.getContext('2d');\n        ctx.scale(dpr, dpr); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f0f0f';\n        if (prev) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, r.width, r.height); }; im.src = prev; }\n    }\n    function pt(e) { var b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }\n    canvas.addEventListener('pointerdown', function (e) {\n        drawing = true; canvas.setPointerCapture(e.pointerId);\n        var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + .1, p[1] + .1); ctx.stroke();\n    });\n    canvas.addEventListener('pointermove', function (e) {\n        if (!drawing) return;\n        var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke();\n        if (!drawn) { drawn = true; hint.style.display = 'none'; check(); }\n    });\n    function end() { drawing = false; }\n    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);\n    document.getElementById('clear').addEventListener('click', function () {\n        ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; hint.style.display = ''; check();\n    });\n\n    function check() {\n        var empty = [];\n        if (!nameIn.value.trim()) empty.push(M.name);\n        if (!roleIn.value.trim()) empty.push(M.role);\n        var msg = empty.length ? M.fill.replace(':f', empty.join(', ')) : !agree.checked ? M.agree : !drawn ? M.sign : '';\n        missing.textContent = msg;\n        state.textContent = drawn ? M.added : M.need;\n        submit.disabled = sending || !!msg;\n    }\n    [nameIn, roleIn].forEach(function (i) { i.addEventListener('input', check); });\n    agree.addEventListener('change', check);\n\n    function fail(message) {\n        sending = false; error.textContent = message; error.style.display = '';\n        submit.textContent = M.send; check();\n    }\n    form.addEventListener('submit', function (e) {\n        e.preventDefault();\n        if (sending || submit.disabled) return;\n        sending = true; out.value = canvas.toDataURL('image/png');\n        error.style.display = 'none'; submit.disabled = true; submit.textContent = M.sending;\n        fetch(form.action, {\n            method: 'POST', body: new FormData(form), credentials: 'same-origin',\n            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }\n        }).then(function (res) {\n            return res.json().catch(function () { return {}; }).then(function (data) {\n                if (res.ok && data.ok) { window.location.replace(data.redirect); return; }\n                if (res.status === 409 && data.redirect) { fail(data.message || M.signed); setTimeout(function () { window.location.replace(data.redirect); }, 1500); return; }\n                if (res.status === 419) { fail(M.expired); return; }\n                if (res.status === 429) { fail(M.many); return; }\n                fail(data.message || M.failed);\n            });\n        }).catch(function () { fail(M.net); });\n    });\n    setup(false);\n    window.addEventListener('resize', function () { setup(true); });\n    check();\n})();\n</script>\n"
    )
  }
  env.w('</body>\n</html>\n')
}
