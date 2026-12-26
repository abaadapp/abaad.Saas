// C15 — ورقةٌ بلا طلب (drawOffline): كما ترسلها مهمّةُ واتساب في Laravel (WhatsAppInvoicePdf) — النصُّ من مثل ذلك المسار، والملفُّ يخرج.   node c15/offline.mjs
import './ts.mjs'
import { execFileSync } from 'node:child_process'
const { drawOffline } = await import('../server/app/pdf/draw.ts'), { db } = await import('../server/app/t4/env.ts'), { Pdf } = await import('../server/app/pdf/native/pdf.ts'), { PdfController } = await import('../server/app/pdf/generated/classes/PdfController.ts'), { CustomerInvoice } = await import('../server/app/pdf/generated/classes/CustomerInvoice.ts')
let bad = 0; const { rows } = await db.query("select id, number, business_id b from customer_invoices where number is not null and business_id = 1 order by id desc limit 3")
for (const locale of ['ar', 'en']) for (const r of rows) {
  let html = ''; const b = await drawOffline({ locale }, async () => Pdf.a4((html = await PdfController.customerInvoiceHtml(Number(r.b), await CustomerInvoice.query().findOrFail(r.id))), 'invoice'))
  const want = execFileSync('php', ['-r', `require 't4/boot.php'; app()->setLocale('${locale}'); echo App\\Http\\Controllers\\PdfController::customerInvoiceHtml(${r.b}, App\\Models\\CustomerInvoice::findOrFail(${r.id}));`], { maxBuffer: 1e8 }).toString()
  const same = want.replace(/\d\d:\d\d/g, '') === String(html).replace(/\d\d:\d\d/g, ''), pdf = b.subarray(0, 5).toString() === '%PDF-'; if (!same || !pdf) bad++; console.log(`${same && pdf ? '✓' : '✗'} ${r.number} ${locale}: HTML ${same ? 'مطابق' : 'مختلف'} · ${b.length} بايت`)
}
console.log(`C15-OFFLINE ${bad ? 'FAIL ' + bad : 'PASS'}`); await db.end(); process.exit(bad ? 1 : 0)
