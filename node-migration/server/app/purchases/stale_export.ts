/** C11 — صفحةُ ‎409‎ لملفٍّ فُتحت صفحتُه على متجرٍ آخر (stale-export.blade.php). منسوخةٌ من reports/http.ts لأنّها غيرُ مصدَّرةٍ منه (PROGRESS-C11 §7) */
import { trans } from '../core/validation/translator.js'

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
/** resources/views/stale-export.blade.php كما هي */
export const stalePage = (l: string, message: string, reason: string, home: string) => `<!doctype html>
<html lang="${l}" dir="${l === 'en' ? 'ltr' : 'rtl'}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>${esc(trans(l, 'حدّث الصفحة'))}</title>
    <style>
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
            background: #f7f7f8; color: #111; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; }
        main { max-width: 440px; margin: 16px; padding: 28px 24px; background: #fff; border: 1px solid #e8e8e8;
            border-radius: 14px; text-align: center; }
        h1 { font-size: 18px; margin: 0 0 8px; }
        p { font-size: 14px; line-height: 1.7; color: #4b5563; margin: 0 0 20px; }
        a { display: inline-block; padding: 10px 18px; border-radius: 10px; background: #111; color: #fff;
            text-decoration: none; font-size: 14px; }
    </style>
</head>
<body>
    <main data-stale-export="${esc(reason)}">
        <h1>${esc(trans(l, 'حدّث الصفحة'))}</h1>
        <p>${esc(message)}</p>
        <a href="${esc(home)}">${esc(trans(l, 'العودة إلى اللوحة'))}</a>
    </main>
</body>
</html>
`
