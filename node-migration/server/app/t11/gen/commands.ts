/**
 * C16 — أوامرُ واتساب وإنستقرام وتذكيرُ الفواتير في المجدول، وشروطُ مواعيدها (‎when‎ في routes/console.php). جسمُ كلّ أمرٍ ‎handle()‎ مولَّدٌ من Laravel.
 * تعريفٌ لا أكثر: لا شيء هنا يبدأ مجدولًا. يسجّلها C3 (`console/registry.ts`)، وأسماءُ WHEN أسماءُ `console/schedule.ts`.
 */
import { command, type Def, type Opt } from '../../console/define.js'
import type { Ctx } from '../../console/ctx.js'
import { generated } from '../../console/generated.js'

const of = (cls: string, name: string, description: string, options: Opt[] = []): Def => command({
  name, description, options,
  run: (x, input) => generated('whatsapp', x, async ({ classOf }) => {
    const c = new (classOf('App\\Console\\Commands\\' + cls))()
    for (const o of options) c.options[o.name] = o.value ? input.value(o.name) : input.flag(o.name)
    // ما طُبع قبل عطبٍ يُطبع كما يطبعه artisan: سطرًا سطرًا لا دفعةً في الآخر
    c.write = (kind: 'line' | 'info' | 'warn', text: string) => x[kind](text)
    return Number(await c.handle())
  }),
})
export const COMMANDS: Def[] = [
  of('RunWhatsAppCampaigns', 'whatsapp:run-campaigns', 'Send the next small batch of WhatsApp campaign messages, or refresh templates under review', [{ name: 'templates', description: 'Ask Meta about templates still under review instead of sending' }]),
  of('AdoptWhatsAppNumbers', 'whatsapp:adopt-numbers', "Adopt newly linked WhatsApp numbers as their shops' senders once Meta proves them ready", [{ name: 'watch', description: 'Re-check the numbers already adopted instead of the ones waiting' }]),
  of('RecheckWhatsAppOwnBilling', 'whatsapp:own-billing', 'إعادة قراءة فوترة وصلات تطبيقات التجّار عند ميتا — وإيقاف ما نقضت قراءتُه دليلَه', [{ name: 'waiting', description: 'Ask Meta whether the numbers that wait for a card have one now' }]),
  of('SyncWhatsAppTemplates', 'whatsapp:sync-templates', 'قراءة حال قوالب واتساب من ميتا — أيّها معتمَدٌ وأيّها ينتظر'),
  of('RefreshInstagramTokens', 'instagram:refresh-tokens', 'Prune old raw Instagram webhook events'),
  of('AnswerPendingInstagramEvents', 'instagram:answer-pending', 'Answer Instagram comments and messages left waiting by a stopped worker or a full hourly limit'),
  of('RemindUnpaidInvoices', 'invoices:remind', 'يرسل تذكير سداد للفواتير المستحقّة قريبًا والمتأخّرة', [{ name: 'business', value: true, description: 'متجرٌ بعينه' }]),
  of('SyncWebsiteLeadAlertTemplate', 'crm:sync-website-lead-alert', 'قراءة حال قالب تنبيه طلبات الموقع على خطّ مبيعات أبعاد، وطباعة الجاهزيّة'),
]
const asks = (cls: string, method: string, yes: (r: any) => boolean = (r) => r === true) => (x: Ctx) => generated('whatsapp', x, async ({ classOf }) => yes(await classOf('App\\Support\\' + cls)[method]()))
export const WHEN: Record<string, (x: Ctx) => Promise<boolean>> = {
  'WhatsAppCampaigns::waiting': asks('WhatsAppCampaigns', 'waiting'), 'WhatsAppCampaigns::templatesWaiting': asks('WhatsAppCampaigns', 'templatesWaiting'),
  'WhatsAppSender::waiting': asks('WhatsAppSender', 'waiting'), 'WhatsAppSender::watching': asks('WhatsAppSender', 'watching'), 'WhatsAppBillingSelf::waiting': asks('WhatsAppBillingSelf', 'waiting'),
  'InstagramPlatform::mode !== off': asks('InstagramPlatform', 'mode', (r) => r !== 'off'),
}
