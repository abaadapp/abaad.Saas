/**
 * C15 — ما يُحسب في الصفحة قبل الطبع ليقع كما يقع في mPDF (الأرقامُ والقواعدُ في docs/PDF-CUTOVER.md §الفروق):
 *  1. لا كسرَ إلّا عند مسافة: «INV-000237» و«2026-12-23» كلمةٌ واحدة.
 *  2. هامشٌ سالبٌ لجدولٍ يُهمل (وإلّا زاح الورقةَ كلَّها).
 *  3. أعمدةُ الجدول بلا عرضٍ مكتوب تُوزَّع بخوارزميّة Mpdf::_tableWidth: كلُّ عمودٍ بأطول كلمةٍ فيه، ثمّ الفائضُ بنسبة مجموع نصّه، ولا يجاوز أطولَ خليّة.
 *  4. جدولٌ لا تسعه الورقة ولو بأطول كلماته: يُصغَّر خطُّه إلى 0.6 إن كفى، وإلّا فإلى 0.8 وتبقى الأعمدةُ الضيّقة كاملة، والعريضةُ تقتسم الباقي وتُكسر كلماتُها — ولا يُقصّ شيء.
 *     وجدولٌ ثابتُ الأعمدة فاضت خليّةٌ منه يُوسَّع عمودُها بقدر أطول كلمةٍ فيها.
 *  5. الشعرةُ دون البكسل تُحسب بسُمكها الحقيقيّ في ارتفاع الصفّ.
 *  6. ورقةٌ تُرسم دفعات (split.ts): ‎G‎ يحمل قياسَ الأعمدة من دفعةٍ إلى التي بعدها، ثمّ تُكتب به كلُّ دفعة؛ و‎G.no‎ جدولٌ لا تُحسب أعمدتُه هنا فلا يُقسم.
 * نصٌّ واحد يُنفَّذ من المحرّك؛ وجافاسكربت الورقة نفسِها مطفأة.
 */
export const LAYOUT = `((G) => {
  // أنماطُ القالب وحدها (الورقةُ الأولى أنماطُ المحرّك): mPDF يقرأ وسيطًا اسمُه mpdf فيتجاهل print وscreen وما فيهما من @page، ولا يعرف :first-child و:last-child
  for (const s of [...document.styleSheets].slice(1)) for (let i = s.cssRules.length - 1; i >= 0; i--) { const r = s.cssRules[i]; if (r instanceof CSSMediaRule || r instanceof CSSPageRule || /:(first|last)-child/.test(r.selectorText ?? '')) s.deleteRule(i) }
  const body = document.body, walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), hits = []
  for (let n; (n = walk.nextNode()); ) if (/[^\\s][-\\/?|}\\])][^\\s]|[^\\s][[({<][^\\s]/.test(n.data) && !/^(STYLE|SCRIPT)$/.test(n.parentNode.nodeName)) hits.push(n)
  for (const n of hits) {
    const f = document.createDocumentFragment()
    for (const t of n.data.split(/(\\s+)/)) {
      if (t.length > 1 && t.length <= 30 && /[-\\/?|}\\])[({<]/.test(t)) { const s = document.createElement('span'); s.className = 'abaad-w'; s.textContent = t; f.append(s) } else if (t) f.append(t)
    }
    n.replaceWith(f)
  }
  const outer = () => { const b = document.getElementById('abaad-strip') ?? body, r = b.getBoundingClientRect(), c = getComputedStyle(b); return [r.left + parseFloat(c.paddingLeft), r.right - parseFloat(c.paddingRight)] }
  const pen = document.createElement('canvas').getContext('2d'), memo = new Map()
  const long = (font, text) => { let w = 0; for (const t of text.split(/\\s+/)) { const k = font + t; let x = memo.get(k); if (x === undefined) { pen.font = font; memo.set(k, (x = pen.measureText(t).width)) } if (x > w) w = x } return w }
  const spread = (t, w, W) => {
    const g = document.createElement('colgroup'); for (const x of w) { const c = document.createElement('col'); c.style.width = x + 'px'; g.append(c) }
    t.querySelector('colgroup')?.remove(); t.prepend(g); t.style.tableLayout = 'fixed'; if (W) t.style.width = W + 'px'
  }
  // الصفُّ الذي قبل الدفعة: خطُّه السفليُّ يُرسم أعلى الصفحة كما لو لم تُقطع، ثمّ يُحذف
  for (const r of document.querySelectorAll('tr[data-prev]')) {
    const b = [...r.cells].map((c) => { const s = getComputedStyle(c); return s.borderBottomWidth + ' ' + s.borderBottomStyle + ' ' + s.borderBottomColor }), z = r.nextElementSibling
    r.remove(); [...z.cells].forEach((c, i) => { const s = getComputedStyle(c), h = parseFloat(b[i]) || 0; if (h && s.borderTopStyle === 'none') { const [u, d] = [parseFloat(s.paddingTop), parseFloat(s.paddingBottom)]; c.style.borderTop = b[i]; c.style.paddingTop = u - h + 'px'; c.style.paddingBottom = d + h + 'px' } })
  }
  for (const t of document.querySelectorAll('table')) {
    const big = G ? t.dataset.big : undefined
    const cs = getComputedStyle(t)
    if (parseFloat(cs.marginLeft) < 0) t.style.marginLeft = '0'
    if (parseFloat(cs.marginRight) < 0) t.style.marginRight = '0'
    // عرضٌ ثابتٌ تجاوزته كلمة (بريدٌ أو اسمٌ بلا مسافة): mPDF لا يعرف fixed فيوسّع عمودَها، ولولا ذلك ركبت على جارها
    if (cs.tableLayout === 'fixed' && [...t.rows].some((r) => [...r.cells].some((c) => c.scrollWidth > c.clientWidth + 1))) { t.style.tableLayout = 'auto'; if (big !== undefined) G.no = true }
    if (getComputedStyle(t).tableLayout === 'fixed' || t.querySelector('table') || t.parentElement.closest('table') || t.rows.length < 2) continue
    const rows = [...t.rows], n = Math.max(...rows.map((r) => r.cells.length)), full = rows.filter((r) => r.cells.length === n && ![...r.cells].some((c) => c.colSpan > 1))
    // جدولٌ يوزّع المتصفّحُ أعمدتَه: توزيعُه يتبع أعرضَ خليّةٍ وأطولَ كلمةٍ في كلّ عمود، فصفوفُها وحدها تعطي عرضَه كاملًا (fit)، ثمّ يُكتب في كلّ دفعة
    if (big !== undefined && G.fit) { if (G.t[big]?.top) { G.t[big].w = [...full[0].cells].map((c) => c.getBoundingClientRect().width) } continue }
    if (big !== undefined && G.use && G.t[big].w) { spread(t, G.t[big].w); continue }
    const loose = () => {
      // صفٌّ تنقص خلاياه بلا امتدادٍ لا يُقاس بخليّته، فلا يُقسم جدولُه
      const set = new Set(full), odd = rows.filter((r) => r.parentNode.nodeName === 'TBODY' && !set.has(r))
      if (odd.some((r) => ![...r.cells].some((c) => c.colSpan > 1))) { G.no = true; return }
      const top = [...(G.t[big]?.top ?? [rows.find((r) => r.parentNode.nodeName === 'TBODY').outerHTML]), ...odd.map((r) => r.outerHTML)], best = G.t[big]?.best ?? []
      t.style.width = 'max-content'; t.classList.add('abaad-max')
      const got = full.map((r) => [...r.cells].map((c) => { const g = document.createRange(); g.selectNodeContents(c); let m = 0; const it = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let x; (x = it.nextNode()); ) { const p = getComputedStyle(x.parentNode); m = Math.max(m, long(p.fontWeight + ' ' + p.fontSize + ' ' + p.fontFamily, x.data)) } return [c.firstChild ? g.getBoundingClientRect().width : 0, m] }))
      for (let j = 0; j < n; j++) for (const q of [0, 1]) {
        const k = 2 * j + q, all = [...(best[k] ?? []), ...full.map((r, i) => [got[i][j][q], r.parentNode.nodeName === 'TBODY' ? r.outerHTML : ''])]
        best[k] = all.sort((a, b) => b[0] - a[0]).slice(0, 3)
      }
      G.t[big] = { top, best }
    }
    if (n < 3 || !full.length || rows.some((r) => [...r.cells].some((c) => c.style.width || c.rowSpan > 1 || c.width))) { if (big !== undefined) loose(); continue }
    const box = t.parentElement.getBoundingClientRect(), W = Math.min(t.getBoundingClientRect().width, box.width, outer()[1] - outer()[0])
    // عرضٌ مكتوبٌ في الأنماط: النسبةُ تُترك للمتصفّح، والطولُ ثابت
    const fix = Array(n).fill(0); let pct = false
    for (const c of full[0].cells) { const v = c.computedStyleMap().get('width'); if (v?.unit === 'percent') pct = true; else if (v?.unit) fix[c.cellIndex] = c.getBoundingClientRect().width }
    if (pct) { if (big !== undefined) loose(); continue }
    if (big !== undefined && fix.some((x) => x)) { G.no = true; continue }
    t.style.width = 'max-content'; t.classList.add('abaad-max')
    const was = big === undefined ? null : G.t[big], max = [...full[0].cells].map((c) => c.getBoundingClientRect().width), min = max.map(() => 0), sum = max.map(() => 0)
    if (was) { if (was.max.length !== n) { G.no = true; continue } was.max.forEach((x, j) => { max[j] = Math.max(max[j], x); min[j] = was.min[j]; sum[j] = was.sum[j] }) }
    // الرأسُ والذيلُ في كلّ دفعة، ويُعدّان مرّة
    if (big === undefined || !G.use) for (const r of full) if (!(t.dataset.more && /^T(HEAD|FOOT)$/.test(r.parentNode.nodeName))) for (let j = 0; j < n; j++) {
      const c = r.cells[j], s = getComputedStyle(c), pad = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + 0.5
      const g = document.createRange(); g.selectNodeContents(c); const w = (c.firstChild ? g.getBoundingClientRect().width : 0) + pad
      sum[j] += w
      let m = 0
      if (s.whiteSpace === 'nowrap' && !c.dataset.w) m = c.classList.contains('amt') ? w - pad : 0
      const it = document.createTreeWalker(c, NodeFilter.SHOW_TEXT)
      for (let x; (x = it.nextNode()); ) { const p = getComputedStyle(x.parentNode); m = Math.max(m, long(p.fontWeight + ' ' + p.fontSize + ' ' + p.fontFamily, x.data)) }
      for (const i of c.querySelectorAll('img,svg')) m = Math.max(m, i.getBoundingClientRect().width)
      min[j] = Math.max(min[j], m + pad)
    }
    if (big !== undefined && !G.use) { G.t[big] = { max, min, sum }; continue }
    fix.forEach((x, j) => { if (x) { min[j] = max[j] = Math.max(x, min[j]); sum[j] = 0 } })
    t.classList.remove('abaad-max'); t.style.width = ''
    const need = min.reduce((a, b) => a + b, 0)
    const w = min.slice()
    if (need > W) {
      // العمودُ الذي تسعه حصّتُه يبقى كاملًا؛ وما فاق الحصّةَ وحده هو العريض
      const share = (T) => { let left = T, open = w.map((_, j) => j); for (;;) { const each = left / open.length, ok = open.filter((j) => w[j] <= each); if (!ok.length || ok.length === open.length) return [open, each]; for (const j of ok) left -= w[j]; open = open.filter((j) => !ok.includes(j)) } }
      // يُصغَّر خطُّ الجدول وحده حتى تسعه كلماتُه كاملة — رقمٌ مكسورٌ على سطرين يُقرأ رقمين. وما لا يكفيه 0.6 ففيه كلمةٌ لا يسعها سطر: 0.8 وتُكسر هي
      const k = W / need >= 0.6 ? W / need : 0.8
      for (const c of t.querySelectorAll('td,th')) for (const x of [c, ...c.querySelectorAll('*')]) x.dataset.fs = parseFloat(getComputedStyle(x).fontSize) * k
      for (const x of t.querySelectorAll('[data-fs]')) { x.style.fontSize = x.dataset.fs + 'px'; if (/^T[DH]$/.test(x.nodeName)) { const s = getComputedStyle(x); x.style.paddingLeft = parseFloat(s.paddingLeft) * k + 'px'; x.style.paddingRight = parseFloat(s.paddingRight) * k + 'px' } }
      w.forEach((x, j) => (w[j] = x * k))
      if (W / need < 0.6) { const [wide, each] = share(W); for (const j of wide) w[j] = Math.min(w[j], each); t.classList.add('abaad-break') }
    } else {
    const all = sum.reduce((a, b) => a + b, 0) || 1; let spare = W - need, left = 0; const open = []
    w.forEach((x, j) => { if (fix[j]) return; const add = (spare * sum[j]) / all; if (x + add >= max[j]) { left += add - (max[j] - x); w[j] = max[j] } else { open.push(j); w[j] += add } })
    const pool = open.length && open.length < n ? open : w.map((_, j) => j).filter((j) => !fix[j]), tot = pool.reduce((a, j) => a + sum[j], 0) || 1
    if (left > 0) for (const j of pool) w[j] += (left * sum[j]) / tot
    }
    spread(t, w, W)
  }
  // شعرةُ 0.4pt يجعلها المتصفّح بكسلًا كاملًا؛ فيُردّ الفرقُ من حشو الخليّة وإلّا طال كلُّ صفٍّ وزادت صفحةٌ كلَّ عشر
  for (const c of document.querySelectorAll('td,th')) { const s = getComputedStyle(c); if (s.borderBottomWidth === '1px' && parseFloat(s.paddingBottom) > 1) c.style.paddingBottom = parseFloat(s.paddingBottom) - 0.47 + 'px' }
  const [L, R] = outer()
  for (const t of document.querySelectorAll('table')) { const r = t.getBoundingClientRect(); if (r.left < L - 1 || r.right > R + 1) t.classList.add('abaad-break') }
  // Chromium يصغّر الورقةَ كلَّها إن فاض عن عرضها شيء: ما فاض في دفعةٍ يُحمل إلى غيرها فتُصغَّر بقدره
  if (G && !G.use && !G.fit) {
    const all = [...document.querySelectorAll('table[data-big]')]; for (const t of all) t.style.display = 'none'
    // scrollWidth مقرَّبٌ إلى بكسل، والتصغيرُ بالكسر: فيُؤخذ من العنصر الفائض نفسِه إن كان هو
    const all_ = document.documentElement.scrollWidth, b = body.getBoundingClientRect(), far = Math.max(...[...body.querySelectorAll('*')].map((x) => { const r = x.getBoundingClientRect(); return Math.max(r.right - b.left, b.right - r.left) }))
    G.wide = Math.max(G.wide ?? 0, Math.abs(far - all_) < 1 ? far : all_)
  } else if (G?.use && G.wide > document.documentElement.clientWidth) {
    const d = document.createElement('div'); d.style.cssText = 'position:absolute;top:0;height:1px;inset-inline-start:0;width:' + G.wide + 'px'; body.append(d)
  }
  // آخرُ صفوف الدفعة موسومةٌ بأرقامها: من الملفّ يُعرف أوّلُ صفٍّ في صفحته الأخيرة، ومنه تبدأ التالية
  if (G?.tail) {
    const rows = [...document.querySelectorAll('table[data-big] > tbody > tr')]
    rows.forEach((r, i) => {
      if (i < rows.length - G.tail) return
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let x = w.nextNode(); while (x && !x.data.trim()) x = w.nextNode()
      if (!x) return
      const a = document.createElement('a'); a.href = 'http://row.invalid/' + (G.from + i); a.style.cssText = 'color:inherit!important;text-decoration:none!important'; x.replaceWith(a); a.append(x)
    })
  }
  return G
})`
