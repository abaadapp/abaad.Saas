/**
 * C15 — ما يُحسب في الصفحة قبل الطبع ليقع كما يقع في mPDF (الأرقامُ والقواعدُ في docs/PDF-CUTOVER.md §الفروق):
 *  1. لا كسرَ إلّا عند مسافة: «INV-000237» و«2026-12-23» كلمةٌ واحدة.
 *  2. هامشٌ سالبٌ لجدولٍ يُهمل (وإلّا زاح الورقةَ كلَّها).
 *  3. أعمدةُ الجدول بلا عرضٍ مكتوب تُوزَّع بخوارزميّة Mpdf::_tableWidth: كلُّ عمودٍ بأطول كلمةٍ فيه، ثمّ الفائضُ بنسبة مجموع نصّه، ولا يجاوز أطولَ خليّة.
 *  4. جدولٌ لا تسعه الورقة ولو بأطول كلماته: الأعمدةُ الضيّقة تبقى كاملة، والعريضةُ تقتسم الباقي وتُكسر كلماتُها — ولا يُقصّ شيء.
 * نصٌّ واحد يُنفَّذ من المحرّك؛ وجافاسكربت الورقة نفسِها مطفأة.
 */
export const LAYOUT = `(() => {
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
  for (const t of document.querySelectorAll('table')) {
    const cs = getComputedStyle(t)
    if (parseFloat(cs.marginLeft) < 0) t.style.marginLeft = '0'
    if (parseFloat(cs.marginRight) < 0) t.style.marginRight = '0'
    if (cs.tableLayout === 'fixed' || t.querySelector('table') || t.parentElement.closest('table') || t.rows.length < 2) continue
    const rows = [...t.rows], n = Math.max(...rows.map((r) => r.cells.length)), full = rows.filter((r) => r.cells.length === n && ![...r.cells].some((c) => c.colSpan > 1))
    if (n < 3 || !full.length || rows.some((r) => [...r.cells].some((c) => c.style.width || c.rowSpan > 1 || c.width))) continue
    const W = t.getBoundingClientRect().width
    t.style.width = 'max-content'; t.classList.add('abaad-max')
    const max = [...full[0].cells].map((c) => c.getBoundingClientRect().width), min = max.map(() => 0), sum = max.map(() => 0)
    for (const r of full) for (let j = 0; j < n; j++) {
      const c = r.cells[j], s = getComputedStyle(c), pad = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + 0.5
      const g = document.createRange(); g.selectNodeContents(c); const w = g.getBoundingClientRect().width + pad
      sum[j] += w
      let m = 0
      if (s.whiteSpace === 'nowrap' && !c.dataset.w) m = c.classList.contains('amt') ? w - pad : 0
      const it = document.createTreeWalker(c, NodeFilter.SHOW_TEXT)
      for (let x; (x = it.nextNode()); ) { const p = getComputedStyle(x.parentNode); m = Math.max(m, long(p.fontWeight + ' ' + p.fontSize + ' ' + p.fontFamily, x.data)) }
      for (const i of c.querySelectorAll('img,svg')) m = Math.max(m, i.getBoundingClientRect().width)
      min[j] = Math.max(min[j], m + pad)
    }
    t.classList.remove('abaad-max'); t.style.width = ''
    const need = min.reduce((a, b) => a + b, 0)
    const w = min.slice()
    if (need > W) {
      // لا تسع أطولَ الكلمات: ما دون المتوسّط يبقى كاملًا، والعريضةُ تقتسم الباقي وتُكسر كلماتُها فيه
      let used = 0, wide = []; w.forEach((x, j) => (x > W / n ? wide.push(j) : (used += x))); const each = (W - used) / wide.length
      for (const j of wide) w[j] = each
      t.classList.add('abaad-break')
    } else {
    const all = sum.reduce((a, b) => a + b, 0) || 1; let spare = W - need, left = 0; const open = []
    w.forEach((x, j) => { const add = (spare * sum[j]) / all; if (x + add >= max[j]) { left += add - (max[j] - x); w[j] = max[j] } else { open.push(j); w[j] += add } })
    const pool = open.length && open.length < n ? open : w.map((_, j) => j), tot = pool.reduce((a, j) => a + sum[j], 0) || 1
    if (left > 0) for (const j of pool) w[j] += (left * sum[j]) / tot
    }
    const g = document.createElement('colgroup'); for (const x of w) { const c = document.createElement('col'); c.style.width = x + 'px'; g.append(c) }
    t.querySelector('colgroup')?.remove(); t.prepend(g); t.style.tableLayout = 'fixed'; t.style.width = W + 'px'
  }
  const [L, R] = outer()
  for (const t of document.querySelectorAll('table')) { const r = t.getBoundingClientRect(); if (r.left < L - 1 || r.right > R + 1) t.classList.add('abaad-break') }
})()`
