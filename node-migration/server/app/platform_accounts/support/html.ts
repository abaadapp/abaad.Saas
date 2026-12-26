/** C12 — صفحاتُ Blade الصغيرة: معاينةُ شروط الخدمة وأقسامُ الاتفاقية — المسافاتُ كما يُخرجها Blade */
import { json, str, type P, type Row } from './ctx.js'
import { legallyApproved } from './agreements.js'
/** e() */
export const e = (v: any): string => str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')
const list = (v: any): Row[] => Object.values(json(v) ?? {})
const items = (v: any) => list(v).map((i) => `<li>${str(i.h ?? '') !== '' ? `<b>${e(i.h)}</b> ` : ''}${e(i.b ?? '')}</li>`).join('')
export const termsPreview = (x: P, t: Row): string => `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
    <title>${e(t.title)}</title>
    <style>
        body { font: 15px/1.7 system-ui, Arial, sans-serif; max-width: 760px; margin: 16px auto; padding: 0 12px; color: #0f0f0f; }
        .tag { display: inline-block; padding: 2px 10px; border-radius: 999px; background: #f6f6f5; font-size: 12px; }
        h1 { font-size: 20px; } h2 { font-size: 15px; margin-top: 24px; } ol { padding-inline-start: 20px; } li { margin-bottom: 8px; }
    </style>
</head>
<body>
    <span class="tag">${e(legallyApproved(t) ? x.__('معتمد قانونيًّا') : x.__('مسوّدة — لم تُعتمد'))} · v${e(t.version)} · ${e(t.service_code)}</span>
    <h1>${e(t.title)}</h1>
    <ol>${items(t.terms)}</ol>
    <div dir="ltr" lang="en">
        <h2>${e(t.title_en)}</h2>
        <ol>${items(t.terms_en)}</ol>
    </div>
</body>
</html>
`
/** agreements/sections.blade.php */
export function sections(all: Row[]): string {
  const s = (n: number) => ' '.repeat(n)
  return all.map((sec, i) => {
    let body = ''
    if (sec.type === 'kv') body = `${s(12)}<table class="kv">\n${s(16)}` + sec.rows.map(([k, v]: any[]) => `${s(20)}\n${s(20)}<tr><td class="muted">${e(k)}</td><td><bdi>${e(v)}</bdi></td></tr>\n${s(16)}`).join('') + `${s(12)}</table>\n`
    else if (sec.type === 'table') {
      const span = Math.max(1, sec.head.length - 1), foot: any[][] = Object.values(sec.foot ?? {})
      body = `${s(12)}<div class="grid-wrap">\n${s(16)}<table class="grid">\n${s(20)}<thead><tr>${sec.head.map((h: any) => `<th>${e(h)}</th>`).join('')}</tr></thead>\n${s(20)}<tbody>\n${s(24)}`
        + sec.rows.map((row: any[]) => `${s(28)}<tr>${row.map((c) => `<td>${e(c)}</td>`).join('')}</tr>\n${s(24)}`).join('') + `${s(20)}</tbody>\n${s(20)}`
        + (foot.length ? `${s(24)}<tfoot>\n${s(28)}` + foot.map(([k, v]) => `${s(32)}\n${s(32)}<tr><td><b>${e(k)}</b></td><td colspan="${span}"><b>${e(v)}</b></td></tr>\n${s(28)}`).join('') + `${s(24)}</tfoot>\n${s(20)}` : '')
        + `${s(16)}</table>\n${s(12)}</div>\n`
    } else if (sec.type === 'terms') body = `${s(12)}<ol class="terms">\n${s(16)}` + sec.items.map((t: Row) => `${s(20)}<li>${t.h !== '' ? `<b>${e(t.h)}</b> ` : ''}${e(t.b)}</li>\n${s(16)}`).join('') + `${s(12)}</ol>\n`
    else if (sec.type === 'text') body = `${s(12)}<p class="para">${e(sec.text)}</p>\n`
    return `${s(4)}${s(4)}<div class="pad rule" data-section="${e(sec.key)}">\n${s(8)}<h2><span class="n">${String(i + 1).padStart(2, '0')} —</span> ${e(sec.title)}</h2>\n${s(8)}${body}${s(8)}${s(4)}</div>\n`
  }).join('').replace(/^\s+/, '') // PhpEngine يقصّ ما قبل أوّل حرف
}
