import { addDays, day, now } from '../clock.js'
import { OK, command } from '../define.js'
import { generated } from '../generated.js'

const DUE_SOON_DAYS = 3
/** RemindUnpaidInvoices — الذممُ والرسالةُ أصنافُ C16 المولَّدة: تُصفّ رسالةٌ ولا تخرج إلّا من عامل الطابور. وبلا شيفرته يُرفض (state.ts) */
export default command({
  name: 'invoices:remind',
  description: 'يرسل تذكير سداد للفواتير المستحقّة قريبًا والمتأخّرة',
  options: [{ name: 'business', value: true, description: 'متجرٌ بعينه' }],
  async run(x, input) {
    const only = input.value('business'), one = only !== null && only !== '' && only !== '0'
    const shops = (await x.q(`select id from businesses where is_demo = false${one ? ' and id = $1' : ''}`, one ? [only] : [])).map((r) => Number(r.id))
    const today = now().startOf('day'), soon = day(addDays(today, DUE_SOON_DAYS))
    // daysOverdue() > 0: يومٌ كاملٌ بعد نهاية يوم الاستحقاق — فما استحقّ أمس يُقال له «قريب» لا «متأخّر» كما عند Laravel (C3-12)
    const over = day(addDays(today, -2)); let queued = 0
    await generated('whatsapp', x, async ({ classOf, R }) => {
      const E = classOf('App\\Support\\WhatsAppEvent')
      for (const shop of shops) for (const [, invoice] of R.each(await classOf('App\\Support\\Receivables').openInvoices(shop))) {
        const at = R.prop(invoice, 'due_at')
        if (at === null) continue
        const due = R.call(at, 'format', ['Y-m-d']), event = due <= over ? E.INVOICE_OVERDUE : due <= soon ? E.INVOICE_DUE_SOON : null
        if (event !== null && (await classOf('App\\Support\\WhatsAppAutomation').handleInvoice(invoice, event)) !== null) queued++
      }
    })
    x.info(`تذكيرات: ${queued}`)
    return OK
  },
})
