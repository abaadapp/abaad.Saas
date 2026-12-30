/** C12 — صفحاتُ Blade الصغيرة: معاينةُ شروط الخدمة وأقسامُ الاتفاقية — المسافاتُ كما يُخرجها Blade */
import { json, str, type P, type Row } from './ctx.js'
import { legallyApproved } from './agreements.js'
/** e() */
const e = (v: any): string => str(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')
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
