/** C3 — قوالبُ بريد الأوامر، من resources/views/emails/*.blade.php (المسافاتُ بين الوسوم لا تُقارَن) */
import type { Ctx } from './ctx.js'
import { esc } from './mail.js'
import type { Summary } from './support/day_figures.js'

const page = (color: string, title: string, under: string, body: string, foot: string, width = 560, head = 'padding:20px 24px;', size = 18) => `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"></head>
<body style="font-family: Tahoma, Arial, sans-serif; background:#f3f4f6; margin:0; padding:24px; color:#1f2937;">
<div style="max-width:${width}px; margin:0 auto; background:#fff; border-radius:16px; overflow:hidden; border:1px solid #eee;">
<div style="background:${color}; color:#fff; ${head}">
<h1 style="margin:0; font-size:${size}px;">${title}</h1>
<p style="margin:6px 0 0; font-size:13px; opacity:.9;">${under}</p>
</div>
${body}
<div style="padding:16px 24px; background:#f9fafb; font-size:12px; color:#9ca3af; text-align:center;">
${foot}
</div>
</div>
</body>
</html>
`
const auto = (x: Ctx) => esc(x.__('رسالة آلية من نظام Abad POS'))

export const lowStock = (x: Ctx, business: string, products: { name: string; quantity: number; alert_qty: number }[]) => page('#f59e0b', `⚠️ ${esc(x.__('تنبيه انخفاض المخزون'))}`, `${esc(business)} — Abad POS`, `<div style="padding:24px;">
<p style="font-size:15px;">${esc(x.__('المنتجات التالية وصلت أو اقتربت من حد التنبيه:'))}</p>
<table style="width:100%; border-collapse:collapse; font-size:14px; margin-top:12px;">
<tr style="border-bottom:2px solid #f3f4f6; color:#6b7280;">
<th style="text-align:right; padding:8px 0;">${esc(x.__('المنتج'))}</th>
<th style="text-align:center; padding:8px 0;">${esc(x.__('المتبقي'))}</th>
<th style="text-align:center; padding:8px 0;">${esc(x.__('حد التنبيه'))}</th>
</tr>
${products.map((p) => `<tr style="border-bottom:1px solid #f9fafb;">
<td style="padding:8px 0;">${esc(p.name)}</td>
<td style="text-align:center; padding:8px 0; font-weight:bold; color:${Number(p.quantity) <= 0 ? '#dc2626' : '#f59e0b'};">${esc(p.quantity)}</td>
<td style="text-align:center; padding:8px 0; color:#9ca3af;">${esc(p.alert_qty)}</td>
</tr>`).join('\n')}
</table>
</div>`, auto(x))

export type Alert = { type: string; text: string; color: 'danger' | 'warning' | 'info' }
const TONE = { danger: '#dc2626', warning: '#f59e0b', info: '#3b82f6' }
export const smartAlerts = (x: Ctx, business: string, alerts: Alert[]) => page('#7c3aed', `🔔 ${esc(x.__('تنبيهات ذكية'))}`, `${esc(business)} — Abad POS`, `<div style="padding:24px;">
<p style="font-size:15px;">${esc(x.__('رصد النظام :n حدثًا يستحق انتباهك:', { n: alerts.length }))}</p>
${alerts.map((a) => `<div style="border-right:4px solid ${TONE[a.color]}; background:#f9fafb; border-radius:8px; padding:12px 14px; margin-top:10px;">
<div style="font-weight:bold; color:${TONE[a.color]}; font-size:13px;">${esc(x.__(a.type))}</div>
<div style="font-size:14px; margin-top:4px;">${esc(a.text)}</div>
</div>`).join('\n')}
</div>`, auto(x))

export const monthlyReport = (x: Ctx, business: string, period: string, stats: { label: string; value: string }[], code: string) => page('#7c3aed', `📊 ${esc(x.__('تقرير الأداء الشهري'))}`, `${esc(business)} — ${esc(period)}`, `<div style="padding:24px;">
<table style="width:100%; border-collapse:collapse;">
${stats.map((s) => `<tr style="border-bottom:1px solid #f3f4f6;">
<td style="padding:12px 0; color:#6b7280; font-size:14px;">${esc(x.__(s.label))}</td>
<td style="padding:12px 0; text-align:left; font-weight:bold; font-size:15px; color:#111827;">${esc(s.value)}</td>
</tr>`).join('\n')}
</table>
<p style="margin-top:20px; font-size:13px; color:#6b7280;">${esc(x.__('للاطلاع على التفاصيل الكاملة والرسوم البيانية، سجّل الدخول إلى لوحة التحكم.'))}</p>
</div>`, `${esc(x.__('تقرير آلي من نظام Abad POS'))} — ${esc(x.__('القيم بعملة'))} <span dir="ltr">${esc(code)}</span>`, 600, 'padding:22px 24px;', 19)

export type Stage = 'before' | 'today' | 'grace' | 'locked'
export function subscriptionNotice(x: Ctx, stage: Stage, business: string, date: string, n: number, c: { company?: string | null; email?: string | null; phone?: string | null }) {
  const [color, title] = { before: ['#f59e0b', 'تذكير بتجديد الاشتراك'], today: ['#f59e0b', 'اشتراكك ينتهي اليوم'], grace: ['#dc2626', 'انتهى اشتراكك'], locked: ['#991b1b', 'توقّف النظام'] }[stage]
  const says = { before: 'ينتهي اشتراك متجرك خلال :n يومًا، بتاريخ :date.', today: 'ينتهي اشتراك متجرك اليوم :date. يبقى النظام يعمل اليوم كاملًا.', grace: 'انتهى اشتراك متجرك بتاريخ :date، ويتوقّف النظام بعد :n يومًا.', locked: 'توقّف النظام لانتهاء الاشتراك بتاريخ :date.' }[stage]
  const has = (v?: string | null) => v !== undefined && v !== null && v !== '' && v !== '0'
  return page(color, esc(x.__(title)), `${esc(business)} — Abad POS`, `<div style="padding:24px; font-size:15px; line-height:1.9;">
<p style="margin:0 0 14px;">
${esc(x.__(says, { n, date }))}
</p>
<p style="margin:0 0 18px; padding:12px 14px; background:#f0fdf4; color:#166534; border-radius:10px; font-size:14px;">
${esc(x.__('بياناتك محفوظة كما هي — المنتجات والطلبات والعملاء والتقارير. لا يُحذف شيء.'))}
</p>
${has(c.phone) || has(c.email) ? `<p style="margin:0 0 8px; font-weight:bold; font-size:14px;">
${esc(x.__('للتجديد تواصل مع :company', { company: has(c.company) ? c.company! : 'أبعاد' }))}
</p>
${has(c.phone) ? `<p style="margin:0 0 4px; font-size:14px;">
${esc(x.__('هاتف'))}: <a href="tel:${esc(c.phone!.replaceAll(' ', ''))}" style="color:#111; text-decoration:none;" dir="ltr">${esc(c.phone)}</a>
</p>` : ''}
${has(c.email) ? `<p style="margin:0; font-size:14px;">
${esc(x.__('البريد'))}: <a href="mailto:${esc(c.email)}" style="color:#111; text-decoration:none;" dir="ltr">${esc(c.email)}</a>
</p>` : ''}` : ''}
</div>`, auto(x))
}

export function dailySummary(x: Ctx, business: string, d: Summary, label: string, money: (v: number) => string) {
  const cell = (title: string, value: string, o: { box?: string; tone?: string; ink?: string; size?: number; half?: boolean } = {}) => `<td ${o.half ? 'width="50%" ' : ''}style="background:${o.box ?? '#f9fafb'}; border-radius:10px; padding:12px;">
<div style="font-size:12px; color:${o.tone ?? '#6b7280'};">${esc(x.__(title))}</div>
<div style="font-size:${o.size ?? 18}px; font-weight:bold;${o.ink ? ` color:${o.ink};` : ''}">${value}</div>
</td>`
  return page('#111827', `📊 ${esc(x.__('ملخّص اليوم'))}`, `${esc(business)} — ${esc(label)}`, `<div style="padding:24px;">
<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:16px; text-align:center; margin-bottom:16px;">
<div style="font-size:13px; color:#15803d;">${esc(x.__('مبيعات اليوم'))}</div>
<div style="font-size:26px; font-weight:bold; color:#166534; margin-top:4px;">${esc(money(d.sales))}</div>
${Math.abs(d.undone) > 0.0005 ? `<div style="font-size:12px; color:#15803d; margin-top:4px;">${esc(x.__('مرتجعات وإلغاءات: :a', { a: money(d.undone) }))} — ${esc(x.__('صافي المبيعات: :a', { a: money(d.kept) }))}</div>\n` : ''}<div style="font-size:12px; color:${d.trend.up ? '#16a34a' : '#dc2626'}; margin-top:4px;">
${d.trend.up ? '▲' : '▼'} ${esc(d.trend.text)} ${esc(x.__('مقارنة بالأمس'))}
</div>
</div>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate; border-spacing:8px;">
<tr>
${cell('عدد الطلبات', String(d.orders), { half: true })}
${cell('متوسط قيمة الطلب', esc(money(d.avg)), { half: true })}
</tr>
<tr>
${cell('عملاء جدد', String(d.customers))}
${cell('المصروفات', esc(money(d.expenses)), { ink: '#b91c1c' })}
</tr>
<tr>
${cell('صافي الأرباح', esc(money(d.net)), { box: '#eff6ff', tone: '#1d4ed8', ink: '#1e40af' })}
${cell('الأكثر مبيعًا', `
${esc(d.top ?? '—')}
${d.top && d.top !== '0' ? `<span style="color:#6b7280; font-weight:normal;">(${d.topQty})</span>` : ''}
`, { size: 14 })}
</tr>
</table>
</div>`, esc(x.__('ملخّص آلي يُرسَل نهاية كل يوم من نظام Abad POS')))
}

const cell = (label: string, rest: string, first = '') => `<tr><td style="padding:6px 0; color:#6b7280;${first}">${label}</td><td style="padding:6px 0;${rest}</td></tr>`
/** emails/new-order */
export const newOrder = (x: Ctx, o: Record<string, any>, money: (v: number) => string) => {
  const row = (label: string, value: string, more = '') => cell(esc(x.__(label)), ` text-align:left;${more}">${esc(value)}`)
  return page('#7c3aed', `🌹 ${esc(x.__('طلب جديد في متجرك'))}`, 'Abad POS', `<div style="padding:24px;">
<p style="font-size:15px;">${esc(x.__('تم تسجيل طلب جديد رقم'))} <strong>${esc(o.number)}</strong>.</p>
<table style="width:100%; border-collapse:collapse; font-size:14px; margin-top:12px;">
${row('العميل', o.customer_name ?? x.__('عميل نقدي'), ' font-weight:bold;')}
${row('الموظف', o.employee_name ?? '—')}
${row('وسيلة الدفع', o.payment_method === null ? '' : x.__(o.payment_method))}
${row('الإجمالي', money(Number(o.total)), ' font-weight:bold; color:#7c3aed;')}
${row('الوقت', o.ordered_at === null ? '' : String(o.ordered_at).slice(0, 16))}
</table>
</div>`, auto(x))
}
/** emails/website-lead */
export const websiteLead = (x: Ctx, i: Record<string, string | null>) => {
  const row = (label: string, value: string | null, ltr = false, first = '') => cell(esc(x.__(label)), `"${ltr ? ' dir="ltr"' : ''}>${esc(value)}`, first)
  return page('#111827', esc(x.__('طلب تواصل جديد من موقع أبعاد')), esc(i.business_name), `<div style="padding:24px; font-size:14px; line-height:1.9;">
<table style="width:100%; border-collapse:collapse; font-size:14px;">
${row('الاسم', i.name, false, ' width:120px;')}
${row('اسم النشاط', i.business_name)}
${row('الهاتف', i.phone, true)}
${row('البريد', i.email, true)}
${row('نوع النشاط', i.activity)}
${row('لغة الصفحة', i.locale)}
${row('تاريخ الاستلام', i.received_at, true)}
${row('المصدر', i.source)}
</table>
<p style="margin:16px 0 6px; color:#6b7280;">${esc(x.__('الرسالة'))}</p>
<div style="background:#f9fafb; border:1px solid #f3f4f6; border-radius:8px; padding:12px; white-space:pre-wrap;">${esc(i.message)}</div>
<p style="margin:20px 0 0;">
<a href="${esc(i.lead_url)}" style="display:inline-block; background:#111827; color:#fff; text-decoration:none; border-radius:10px; padding:10px 18px; font-weight:bold;">${esc(x.__('فتح ملف العميل في CRM'))}</a>
</p>
<p style="margin:12px 0 0; font-size:12px; color:#6b7280;">${esc(x.__('اضغط «رد» ليصل ردّك إلى بريد صاحب الطلب مباشرة.'))}</p>
</div>`, esc(x.__('رسالة آلية من نظام أبعاد — الطلب محفوظ في CRM المنصة')))
}
