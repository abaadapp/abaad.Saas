// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w(
    '\n<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <meta name="robots" content="noindex, nofollow">\n    <title>'
  )
  env.w(F.e(F.__('قيّم تجربتك')))
  env.w(' — ')
  env.w(F.e(R.at(v.brand, 'name')))
  env.w(
    '</title>\n    <style>\n        :root {\n            --ink: #111; --muted: #6b7280; --faint: #9ca3af;\n            --rule: #e8e8e8; --card: #fff; --gold: #f59e0b; --dim: #d8d8d8;\n            --ok: #047857; --bad: #b91c1c;\n        }\n        * { box-sizing: border-box; }\n        body {\n            margin: 0; padding: 16px 12px 40px;\n            background: #f5f5f4; color: var(--ink);\n            font: 16px/1.6 -apple-system, "Segoe UI", system-ui, "Helvetica Neue", Arial, sans-serif;\n        }\n        .sheet {\n            max-width: 520px; margin: 0 auto; background: var(--card);\n            border: 1px solid var(--rule); border-radius: 16px; overflow: hidden;\n        }\n        .pad { padding: 20px 18px; }\n        .head { border-bottom: 1px solid var(--rule); text-align: center; }\n        .logo { max-height: 56px; margin-bottom: 8px; }\n        .shop { font-size: 20px; font-weight: 700; margin: 0 0 2px; }\n        .muted { color: var(--muted); }\n        .sm { font-size: 14px; }\n        .xs { font-size: 12px; }\n        .ltr { direction: ltr; unicode-bidi: isolate; }\n        h2 { font-size: 17px; font-weight: 600; margin: 0 0 4px; }\n\n        /* ---------------------------- النجوم ---------------------------- */\n        .stars {\n            position: relative;\n            display: flex; flex-direction: row-reverse; justify-content: center;\n            gap: 4px; margin: 14px 0 6px;\n        }\n        .stars input {\n            position: absolute; width: 1px; height: 1px;\n            opacity: 0; margin: 0; pointer-events: none;\n        }\n        .stars label {\n            cursor: pointer; font-size: 40px; line-height: 1;\n            color: var(--dim); padding: 2px 3px; user-select: none;\n            transition: color .12s;\n        }\n        .stars input:checked ~ label { color: var(--gold); }\n        .stars:hover label { color: var(--dim); }\n        .stars label:hover, .stars label:hover ~ label { color: var(--gold); }\n        .stars input:focus-visible + label { outline: 2px solid #2563eb; border-radius: 6px; }\n\n        textarea {\n            width: 100%; min-height: 110px; resize: vertical;\n            padding: 11px 12px; border: 1px solid var(--rule); border-radius: 12px;\n            font: inherit; color: inherit; background: #fff;\n        }\n        textarea:focus { outline: 2px solid #2563eb; outline-offset: 1px; border-color: transparent; }\n\n        button {\n            width: 100%; margin-top: 14px; padding: 13px 16px;\n            border: 0; border-radius: 12px; background: var(--ink); color: #fff;\n            font: 600 16px/1 inherit; cursor: pointer;\n        }\n        button:active { opacity: .85; }\n\n        .err { color: var(--bad); font-size: 14px; margin-top: 6px; }\n        .done { text-align: center; }\n        .tick { font-size: 44px; line-height: 1; color: var(--ok); }\n        .foot { text-align: center; padding: 14px 18px 18px; }\n\n        /* ---------------------------- البنود ---------------------------- */\n        .item { border-top: 1px solid var(--rule); }\n        .item-head { display: flex; align-items: center; gap: 12px; }\n        .item-img {\n            width: 56px; height: 56px; flex: none; border-radius: 10px;\n            object-fit: cover; background: #f3f4f6; border: 1px solid var(--rule);\n        }\n        .item-name { font-weight: 600; font-size: 15px; margin: 0; }\n        .item-ok { color: var(--ok); font-size: 14px; font-weight: 600; margin-top: 2px; }\n    </style>\n</head>\n<body>\n<main class="sheet">\n    <div class="pad head">\n        '
  )
  if (R.t(R.at(v.brand, 'logo'))) {
    env.w('            <img class="logo" src="')
    env.w(F.e(R.at(v.brand, 'logo')))
    env.w('" alt="">\n        ')
  }
  env.w('        <h1 class="shop">')
  env.w(F.e(R.at(v.brand, 'name')))
  env.w('</h1>\n        ')
  if (R.at(v.brand, 'sub') !== '') {
    env.w('            <div class="muted sm">')
    env.w(F.e(R.at(v.brand, 'sub')))
    env.w('</div>\n        ')
  }
  env.w('    </div>\n\n    ')
  if (R.t(v.done)) {
    env.w(
      '        \n        <div class="pad done">\n            <div class="tick">✓</div>\n            <h2>'
    )
    env.w(F.e(F.__('وصلنا رأيك — شكرًا لك')))
    env.w('</h2>\n            <p class="muted sm">')
    env.w(F.e(F.__('يقرؤه صاحبُ المحلّ، ويختار ما يُعرض منه على موقعه.')))
    env.w('</p>\n        </div>\n    ')
  } else if (R.t(F.count(v.items))) {
    env.w('        \n        <div class="pad" style="padding-bottom:6px">\n            <h2>')
    env.w(F.e(F.__('كيف وجدت ما اشتريت؟')))
    env.w('</h2>\n            <p class="muted sm" style="margin:0">\n                ')
    env.w(F.e(F.__('عن طلبك رقم')))
    env.w(' <span class="ltr">')
    env.w(F.e(v.number))
    env.w('</span> — ')
    env.w(F.e(F.__('قيّم كلّ صنفٍ وحده')))
    env.w('\n            </p>\n        </div>\n\n        ')
    v.__currentLoopData = v.items
    env.addLoop(v.__currentLoopData)
    L1: for (const [, v1] of R.each(v.__currentLoopData)) {
      v.item = v1
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('            <section class="pad item" data-testid="review-item-')
      env.w(F.e(R.at(v.item, 'id')))
      env.w('">\n                <div class="item-head">\n                    ')
      if (R.t(R.at(v.item, 'image'))) {
        env.w('                        <img class="item-img" src="')
        env.w(F.e(R.at(v.item, 'image')))
        env.w('" alt="">\n                    ')
      } else {
        env.w(
          '                        <span class="item-img" aria-hidden="true"></span>\n                    '
        )
      }
      env.w('                    <div>\n                        <p class="item-name">')
      env.w(F.e(R.at(v.item, 'name')))
      env.w('</p>\n                        ')
      if (R.t(R.at(v.item, 'reviewed'))) {
        env.w('                            <div class="item-ok">✓ ')
        env.w(F.e(F.__('وصلنا رأيك في هذا الصنف')))
        env.w('</div>\n                        ')
      }
      env.w('                    </div>\n                </div>\n\n                ')
      if (!R.t(R.at(v.item, 'reviewed'))) {
        env.w('                    ')
        v.mine = R.same(R.int(F.old('order_item_id')), R.at(v.item, 'id'))
        env.w('                    <form method="POST" action="')
        env.w(F.e(F.route('review.submit', v.token)))
        env.w('">\n                        ')
        env.w(R.s(F.csrf_field()))
        env.w('                        <input type="hidden" name="order_item_id" value="')
        env.w(F.e(R.at(v.item, 'id')))
        env.w('">\n\n                        <div class="stars">\n                            ')
        v.__currentLoopData = R.l(5, 4, 3, 2, 1)
        env.addLoop(v.__currentLoopData)
        L2: for (const [, v2] of R.each(v.__currentLoopData)) {
          v.n = v2
          env.incrementLoopIndices()
          v.loop = env.getLastLoop()
          env.w('                                <input type="radio" id="star-')
          env.w(F.e(R.at(v.item, 'id')))
          env.w('-')
          env.w(F.e(v.n))
          env.w('" name="rating" value="')
          env.w(F.e(v.n))
          env.w('"\n                                       ')
          if (R.t(v.mine) && R.eq(F.old('rating'), v.n)) {
            env.w('checked')
          }
          env.w(' required>\n                                <label for="star-')
          env.w(F.e(R.at(v.item, 'id')))
          env.w('-')
          env.w(F.e(v.n))
          env.w('" title="')
          env.w(F.e(v.n))
          env.w('"\n                                       aria-label="')
          env.w(F.e(F.__('التقييم :n من 5', R.m(['n', v.n]))))
          env.w('">★</label>\n                            ')
        }
        env.popLoop()
        v.loop = env.getLastLoop()
        env.w('                        </div>\n\n                        ')
        if (R.t(v.mine)) {
          env.w('                            ')
          v.__errorArgs = R.l('rating')
          v.__bag = R.call(v.errors, 'getBag', [R.at(v.__errorArgs, 1) ?? 'default'])
          if (R.t(R.call(v.__bag, 'has', [R.at(v.__errorArgs, 0)]))) {
            if (v.message != null) {
              v.__messageOriginal = v.message
            }
            v.message = await R.call(v.__bag, 'first', [R.at(v.__errorArgs, 0)])
            env.w('                                <div class="err">')
            env.w(F.e(v.message))
            env.w('</div>\n                            ')
            v.message = undefined
            if (v.__messageOriginal != null) {
              v.message = v.__messageOriginal
            }
          }
          v.__errorArgs = undefined
          v.__bag = undefined
          env.w('                        ')
        }
        env.w('\n                        <textarea name="comment" maxlength="2000" aria-label="')
        env.w(F.e(F.__('رأيك في :name', R.m(['name', R.at(v.item, 'name')]))))
        env.w('"\n                                  placeholder="')
        env.w(F.e(F.__('واكتب كلمةً إن أحببت — وهي ما قد يُعرض على صفحة الصنف')))
        env.w('">')
        env.w(F.e(R.t(v.mine) ? F.old('comment') : ''))
        env.w('</textarea>\n\n                        ')
        if (R.t(v.mine)) {
          env.w('                            ')
          v.__errorArgs = R.l('comment')
          v.__bag = R.call(v.errors, 'getBag', [R.at(v.__errorArgs, 1) ?? 'default'])
          if (R.t(R.call(v.__bag, 'has', [R.at(v.__errorArgs, 0)]))) {
            if (v.message != null) {
              v.__messageOriginal = v.message
            }
            v.message = await R.call(v.__bag, 'first', [R.at(v.__errorArgs, 0)])
            env.w('                                <div class="err">')
            env.w(F.e(v.message))
            env.w('</div>\n                            ')
            v.message = undefined
            if (v.__messageOriginal != null) {
              v.message = v.__messageOriginal
            }
          }
          v.__errorArgs = undefined
          v.__bag = undefined
          env.w('                        ')
        }
        env.w('\n                        <button type="submit">')
        env.w(F.e(F.__('أرسِل رأيي في هذا الصنف')))
        env.w('</button>\n                    </form>\n                ')
      }
      env.w('            </section>\n        ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('    ')
  } else {
    env.w('        <form class="pad" method="POST" action="')
    env.w(F.e(F.route('review.submit', v.token)))
    env.w('">\n            ')
    env.w(R.s(F.csrf_field()))
    env.w('\n            <h2>')
    env.w(F.e(F.__('كيف كانت تجربتك؟')))
    env.w('</h2>\n            <p class="muted sm" style="margin:0">\n                ')
    env.w(F.e(F.__('عن طلبك رقم')))
    env.w(' <span class="ltr">')
    env.w(F.e(v.number))
    env.w('</span>\n            </p>\n\n            <div class="stars">\n                ')
    v.__currentLoopData = R.l(5, 4, 3, 2, 1)
    env.addLoop(v.__currentLoopData)
    L3: for (const [, v3] of R.each(v.__currentLoopData)) {
      v.n = v3
      env.incrementLoopIndices()
      v.loop = env.getLastLoop()
      env.w('                    <input type="radio" id="star-')
      env.w(F.e(v.n))
      env.w('" name="rating" value="')
      env.w(F.e(v.n))
      env.w('"\n                           ')
      if (R.eq(F.old('rating'), v.n)) {
        env.w('checked')
      }
      env.w(' required>\n                    <label for="star-')
      env.w(F.e(v.n))
      env.w('" title="')
      env.w(F.e(v.n))
      env.w('"\n                           aria-label="')
      env.w(F.e(F.__('التقييم :n من 5', R.m(['n', v.n]))))
      env.w('">★</label>\n                ')
    }
    env.popLoop()
    v.loop = env.getLastLoop()
    env.w('            </div>\n\n            ')
    v.__errorArgs = R.l('rating')
    v.__bag = R.call(v.errors, 'getBag', [R.at(v.__errorArgs, 1) ?? 'default'])
    if (R.t(R.call(v.__bag, 'has', [R.at(v.__errorArgs, 0)]))) {
      if (v.message != null) {
        v.__messageOriginal = v.message
      }
      v.message = await R.call(v.__bag, 'first', [R.at(v.__errorArgs, 0)])
      env.w('                <div class="err">')
      env.w(F.e(v.message))
      env.w('</div>\n            ')
      v.message = undefined
      if (v.__messageOriginal != null) {
        v.message = v.__messageOriginal
      }
    }
    v.__errorArgs = undefined
    v.__bag = undefined
    env.w('\n            <p class="muted sm" style="margin:14px 0 6px">')
    env.w(F.e(F.__('واكتب كلمةً إن أحببت — وهي ما قد يُعرض على الموقع')))
    env.w(
      '</p>\n            <textarea name="comment" maxlength="2000"\n                      placeholder="'
    )
    env.w(F.e(F.__('ما الذي أعجبك؟ وما الذي كان يمكن أن يكون أفضل؟')))
    env.w('">')
    env.w(F.e(F.old('comment')))
    env.w('</textarea>\n\n            ')
    v.__errorArgs = R.l('comment')
    v.__bag = R.call(v.errors, 'getBag', [R.at(v.__errorArgs, 1) ?? 'default'])
    if (R.t(R.call(v.__bag, 'has', [R.at(v.__errorArgs, 0)]))) {
      if (v.message != null) {
        v.__messageOriginal = v.message
      }
      v.message = await R.call(v.__bag, 'first', [R.at(v.__errorArgs, 0)])
      env.w('                <div class="err">')
      env.w(F.e(v.message))
      env.w('</div>\n            ')
      v.message = undefined
      if (v.__messageOriginal != null) {
        v.message = v.__messageOriginal
      }
    }
    v.__errorArgs = undefined
    v.__bag = undefined
    env.w('\n            <button type="submit">')
    env.w(F.e(F.__('أرسِل رأيي')))
    env.w('</button>\n        </form>\n    ')
  }
  env.w('\n    <div class="foot muted xs">')
  env.w(F.e(F.__('لا يظهر رأيك على الموقع إلا بإذن صاحب المحلّ.')))
  env.w('</div>\n</main>\n</body>\n</html>\n')
}
