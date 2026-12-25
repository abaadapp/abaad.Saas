/**
 * C13 — أوامرُ واتساب وإنستقرام المجدولة، ومراقبةُ الطابعات: جسمُ ‎handle()‎ مولَّدٌ من Laravel (t11/gen/generated/classes)، وهنا اسمُه وخياراتُه وحدها.
 * النداءُ إلى Meta من بابه الواحد (t11/gen/runtime/ext.ts › Http): في البيئة المعزولة يرفض ما ليس 127.0.0.1.
 */
import { command, FAILED, type Def, type Opt } from '../define.js'
import { generated, has } from '../generated.js'

const of = (name: string, cls: string, description: string, options: Opt[] = []): Def =>
  command({
    name, description, options,
    async run(x, input) {
      if (!has('whatsapp', cls)) { x.report(new Error(`${name}: ${cls} is not in this tree — left to Laravel`)); return FAILED }
      return generated('whatsapp', x, async ({ classOf }) => {
        const job = new (classOf('App\\Console\\Commands\\' + cls))()
        job.given = Object.fromEntries(options.map((o) => [o.name, o.value ? input.value(o.name) : input.flag(o.name)]))
        job.write = (line: string) => x.line(line)
        return Number(await job.handle())
      })
    },
  })

export const channels: Def[] = [
  of('whatsapp:run-campaigns', 'RunWhatsAppCampaigns', 'Send the next small batch of WhatsApp campaign messages, or refresh templates under review', [{ name: 'templates', description: 'Ask Meta about templates still under review instead of sending' }]),
  of('whatsapp:adopt-numbers', 'AdoptWhatsAppNumbers', "Adopt newly linked WhatsApp numbers as their shops' senders once Meta proves them ready", [{ name: 'watch', description: 'Re-check the numbers already adopted instead of the ones waiting' }]),
  of('whatsapp:sync-templates', 'SyncWhatsAppTemplates', 'قراءة حال قوالب واتساب من ميتا — أيّها معتمَدٌ وأيّها ينتظر'),
  of('whatsapp:own-billing', 'RecheckWhatsAppOwnBilling', 'إعادة قراءة فوترة وصلات تطبيقات التجّار عند ميتا — وإيقاف ما نقضت قراءتُه دليلَه'),
  of('invoices:remind', 'RemindUnpaidInvoices', 'يرسل تذكير سداد للفواتير المستحقّة قريبًا والمتأخّرة', [{ name: 'business', value: true, description: 'متجرٌ بعينه' }]),
  of('crm:sync-website-lead-alert', 'SyncWebsiteLeadAlertTemplate', 'قراءة حال قالب تنبيه طلبات الموقع على خطّ مبيعات أبعاد، وطباعة الجاهزيّة'),
  of('instagram:refresh-tokens', 'RefreshInstagramTokens', 'Prune old raw Instagram webhook events'),
  of('instagram:answer-pending', 'AnswerPendingInstagramEvents', 'Answer Instagram comments and messages left waiting by a stopped worker or a full hourly limit'),
  of('pos:printing-watch', 'PrintingWatch', 'المراقبة اليومية لصحة الصناديق وطابعاتها — مطفأة إلا بموافقة المالك'),
]
