/**
 * أتمتةُ أحداث واتساب — الجسرُ إلى واتساب القائم: الوصلةُ وقفلُ الفوترة والإرسالُ والقوالبُ وإيقافُ الرسائل من أصنافه كما هي.
 * لا نداءَ لـMeta من غير بابه (MetaWhatsAppClient)، فلا طريقَ حول القفل.
 */
import type { Ctx } from '../console/ctx.js'
import { generated } from '../console/generated.js'
import { fromJs, toJs } from '../runtime/core.js'
import type { Lang } from './catalog.js'
import { noticeRead, readStarts } from './hooks.js'

export type Row = Record<string, any>
export type Line = { model: any; id: number; kind: 'api' | 'business_app'; number: string | null; waba: string; phone_number_id: string }
/** قالبُ إشعارٍ جاهز كما في النظام: ‎live‎ نصُّه عند Meta و‎ready‎ ما يُرسل إليها، و‎refused‎ ما ردّته عند الإرسال، و‎adopted‎ له صفٌّ يسأله الإرسال */
export type Notice = { event: string; label: string; name: string; english: string; kind: 'auto' | 'order' | 'manual'; on: boolean | null; live: Record<string, string>; ready: Record<string, string>; refused: Record<string, string>; samples: Record<string, string[]>; language: string; status: string | null; approved: string[]; read_at: string | null; adopted: boolean }
type Answer = { ok: boolean; code: string | null; message: string | null }
export class Engine {
  constructor(private readonly of: (cls: string) => any, private readonly R: any) {}
  private s = (name: string) => this.of('App\\Support\\' + name)
  private answer = (r: any): Answer => ({ ok: r.get('ok') === true, code: r.get('code') === null || r.get('code') === undefined ? null : String(r.get('code')), message: r.get('message') ? String(r.get('message')) : null })

  business = (bid: number): Promise<any> => this.of('App\\Models\\Business').query().find(bid)
  allows = async (bid: number): Promise<boolean> => this.R.t(await this.s('WhatsAppFlowsSwitch').allows(bid))
  phone = (raw: unknown): string | null => this.s('WhatsAppPhone').normalize(raw === null || raw === undefined ? null : String(raw))
  private line = (c: any): Line => ({ model: c, id: Number(this.R.prop(c, 'id')), kind: c.kind(), number: this.R.prop(c, 'display_phone_number'), waba: String(this.R.prop(c, 'waba_id') ?? ''), phone_number_id: String(this.R.prop(c, 'phone_number_id') ?? '') })
  /** أرقامُ المتجر المربوطة اليوم — وصلةٌ لكلّ نوع */
  async lines(bid: number): Promise<Line[]> {
    const out: Line[] = []
    for (const kind of ['api', 'business_app']) { const c = await this.s('WhatsAppConnections').forBusinessKind(bid, kind); if (c && this.R.prop(c, 'status') !== 'inactive') out.push(this.line(c)) }
    return out
  }
  /**
   * الرقمُ الذي يخرج منه، ولماذا لا يخرج. رقمُ التاجر وحده: لا يُسأل عن رقم أبعاد، ولا يحلّ رقمٌ محلَّ رقمٍ اختاره.
   * و‎blocked‎ هو ما يسأله الردُّ الآليّ والحملات: الباقةُ والتفعيلُ وقفلُ الفوترة وصلاحُ الوصلة
   */
  async sender(business: any, wanted: string | null): Promise<{ line: Line | null; why: string | null; free?: boolean }> {
    const bid = Number(this.R.prop(business, 'id')), mode = await this.s('WhatsAppFeature').effectiveMode(business)
    const c = wanted ? await this.s('WhatsAppConnections').forBusinessKind(bid, wanted) : await this.s('WhatsAppConnections').forBusiness(bid)
    if (!c || this.R.prop(c, 'status') === 'inactive') return { line: null, why: 'no_connection' }
    // البداية المجانيّة: لا بطاقةَ بعد، فلا يخرج إلّا ردٌّ حرّ داخل 24 ساعة. ‎why‎ ما يمنع غيرَه
    if (Number(this.R.prop(c, 'business_id')) === bid && (await this.s('WhatsAppBillingFree').using(c)) ) {
      const why = await this.s('WhatsAppAutoReply').blocked(c, null, true)
      return why === null || why === undefined ? { line: this.line(c), why: 'needs_card', free: true } : { line: this.line(c), why: String(why) }
    }
    if (mode !== 'business_own' || this.R.prop(c, 'owner_type') !== 'business' || Number(this.R.prop(c, 'business_id')) !== bid) return { line: null, why: 'own_number_off' }
    const why = await this.s('WhatsAppAutoReply').blocked(c)
    return { line: this.line(c), why: why === null || why === undefined ? null : String(why) }
  }
  /** سببُ القفل بكلامٍ يفهمه التاجر، إن كان من القفل */
  says = (code: string): string | null => (this.R.t(this.s('WhatsAppBillingLock').owns(code)) ? String(this.s('WhatsAppBillingLock').says(code).get('text')) : null)
  optedOut = async (bid: number, phone: string): Promise<boolean> => this.R.t(await this.s('WhatsAppOptOuts').has(bid, phone))
  optOut = async (bid: number, phone: string): Promise<void> => void (await this.s('WhatsAppOptOuts').add(bid, phone, 'meta'))
  /** أنزلت Meta جودةَ الرقم إلى الأحمر؟ — القراءةُ نفسُها التي تُوقف الحملات، ومخزَّنةٌ مثلها */
  low = async (line: Line): Promise<boolean> => (await this.s('WhatsAppCampaigns').quality(line.model)) === 'RED'
  quiet = (): boolean => this.R.t(this.s('WhatsAppCampaigns').quietNow())
  code = (name: 'THROTTLED' | 'FATAL'): string[] => this.s('WhatsAppCampaigns')[name].vals().map(String)

  async text(line: Line, to: string, body: string): Promise<Answer & { id: string | null }> { const r = await this.s('MetaWhatsAppClient').sendText(line.model, to, body); return { ...this.answer(r), id: r.get('id') ? String(r.get('id')) : null } }
  async template(line: Line, to: string, name: string, language: string, values: string[]): Promise<Answer & { id: string | null }> { const r = await this.s('MetaWhatsAppClient').sendTemplate(line.model, to, name, language, fromJs(values)); return { ...this.answer(r), id: r.get('id') ? String(r.get('id')) : null } }
  async submit(line: Line, payload: Row): Promise<Answer & { id: string | null; status: string | null; category: string | null }> {
    const r = await this.s('MetaWhatsAppClient').createTemplate(line.model, fromJs(payload))
    return { ...this.answer(r), id: r.get('id') ?? null, status: r.get('status') ?? null, category: r.get('category') ?? null }
  }
  async templates(line: Line): Promise<{ ok: boolean; rows: Row[] }> { const r = await this.s('MetaWhatsAppClient').templateRows(line.model); return { ok: this.R.t(r.get('ok')), rows: this.R.t(r.get('ok')) ? toJs(r.get('rows')) : [] } }

  /** يقرأ قوالبَ حسابٍ من Meta ويكتب ما جاءت به، أو أنّها لم تُقرأ. لا يُرسل قالبًا */
  async read(bid: number, line: Line): Promise<boolean> {
    const names = this.s('WhatsAppTemplates').names(), since = readStarts(), r = await this.templates(line)
    await noticeRead(bid, line.waba, r.ok ? r.rows : null, names, since)
    return r.ok
  }
  /** الوصلةُ التي تخرج منها إشعاراتُ النظام الجاهزة: رقمُ المتجر إن رُبط */
  private async noticeLine(bid: number): Promise<any> { const c = await this.s('WhatsAppConnections').forBusiness(bid); return c && this.R.prop(c, 'status') !== 'inactive' && Number(this.R.prop(c, 'business_id')) === bid ? c : null }
  /** القراءةُ التي يجريها المجدولُ كلَّ ساعة (`whatsapp:sync-templates`)، لمتجرٍ واحد. ‎null‎: لا رقمَ له */
  async syncNotices(bid: number): Promise<boolean | null> { const c = await this.noticeLine(bid); return c ? this.R.t((await this.s('WhatsAppTemplates').sync(c, 'business', bid)).get('ok')) : null }
  /**
   * قوالبُ إشعارات النظام كما هي لهذا المتجر: أحداثُها وأسماؤها من `WhatsAppEvent` (ولسعود قوالبُه)، ونصُّها كما اعتمدته Meta أو كما يُرسل إليها.
   * قراءةٌ وحدها. من لا رقمَ له وإشعاراتُه من رقم أبعاد يرى قوالبَ أبعاد
   */
  async notices(bid: number): Promise<{ from: 'own' | 'shared' | 'none'; waba: string; sends: boolean; events: Notice[] }> {
    const E = this.s('WhatsAppEvent'), T = this.s('WhatsAppNoticeTemplates'), R = this.R, business = await this.business(bid), line = await this.noticeLine(bid), mode = String(await this.s('WhatsAppFeature').effectiveMode(business))
    const shared = !line && mode === 'abaad_shared', abaad = shared ? await this.s('WhatsAppConnections').platform() : null, from = line ? 'own' : abaad ? 'shared' : 'none', c = line ?? abaad
    const M = this.of('App\\Models\\WhatsAppTemplateMapping').query(), rows = from === 'none' ? [] : [...R.each(await (shared ? M.where('scope_type', 'platform').whereNull('business_id') : M.where('scope_type', 'business').where('business_id', bid)).get())].map(([, m]: any) => m)
    const on = await this.s('MarketingSettings').group(bid, 'whatsapp'), ribbon = R.t(E.isRibbonBusiness(bid)) && !shared, bodies = toJs(T.BODIES), samples = toJs(T.EXAMPLES), labels = toJs(E.LABELS), keys = toJs(E.SETTING_KEYS), manual: string[] = toJs(E.MANUAL), guided: string[] = toJs(E.GUIDED_ORDER)
    const list: string[] = [...toJs(E.eventsForBusiness(bid)), ...(R.t(this.s('WhatsAppOrders').allowed(bid)) ? guided : []), ...manual]
    const events: Notice[] = []
    for (const event of [...new Set(list)]) {
      const row = rows.find((m: any) => R.prop(m, 'event_type') === event), name = String((row && R.prop(row, 'template_name')) || (manual.includes(event) ? E.INVOICE_SEND_TEMPLATE : guided.includes(event) ? E.guidedTemplateName(bid, event) : shared ? toJs(E.DEFAULT_TEMPLATES)[event] : E.templateNameForBusiness(bid, event)))
      const live: Record<string, string> = Object.fromEntries(Object.entries(toJs((row && R.prop(row, 'body_by_language')) ?? null) ?? {}).map(([k, v]) => [k, String(v)])), ready: Record<string, string> = ribbon ? {} : (bodies[event] ?? {})
      const refused: Record<string, string> = {}
      if (line) for (const l of ['ar', 'en']) { const why = await R.cached(T.refusedKey(line, name, l)); if (why) refused[l] = String(why) }
      events.push({
        event, label: String(labels[event] ?? event), name, english: ribbon ? String(E.templateNameForBusinessLanguage(bid, event, 'en')) : name, kind: manual.includes(event) ? 'manual' : guided.includes(event) ? 'order' : 'auto', on: keys[event] ? String(on.get(keys[event]) ?? '0') !== '0' : null,
        live, ready, refused, samples, language: row ? String(R.prop(row, 'language_code')) : 'ar', status: (row && R.prop(row, 'meta_status')) ?? null, approved: (toJs((row && R.prop(row, 'approved_languages')) ?? null) ?? []).map(String), read_at: row ? this.at(R.prop(row, 'meta_synced_at')) : null, adopted: !!row,
      })
    }
    return { from, waba: c ? String(R.prop(c, 'waba_id') ?? '') : '', sends: line ? mode === 'business_own' : true, events }
  }
  private at = (d: any): string | null => (d ? String(this.R.call(d, 'format', ['Y-m-d H:i:s'])) : null)

  /** تبويباتُ واتساب كما تعرضها صفحةُ الردود */
  async tabs(bid: number, app: unknown): Promise<Row> {
    const b = await this.business(bid)
    return { campaigns: this.R.t(await this.s('WhatsAppCampaigns').available(b)), automations: this.R.t(await this.s('ChannelAutomations').available(b)), home: String(await this.s('WhatsAppBusinessApp').home(b, typeof app === 'string' ? app : null)) }
  }
  storeName = (business: any, lang: Lang): string => String((lang === 'en' && this.R.prop(business, 'name_en')) || this.R.prop(business, 'name') || '').trim()
  storeLink = async (business: any): Promise<string | null> => (await this.s('ChannelAutomations').storeLink(business)) ?? null
  async money(business: any, amount: unknown, lang: Lang): Promise<string> { return this.s('ChannelAutomations').priceIn(Number(amount), await this.s('Money').of(Number(this.R.prop(business, 'id'))), lang) }
  word = (text: string, lang: Lang): string => String(this.R.trans(text, lang))
  /** رابطُ الورقة العامّ كما يُرسل اليوم من زرّ الفاتورة */
  async paper(bid: number, model: 'Order' | 'CustomerInvoice', id: number): Promise<string | null> { const d = await this.of('App\\Models\\' + model).query().where('business_id', bid).find(id); return d ? ((await this.s('PublicDocument').url(d)) ?? null) : null }
  /** ما بقي على الفاتورة بقاعدة النظام؛ صفرٌ للمسدّدة والملغاة وغير الموجودة */
  async owed(bid: number, id: number): Promise<number> { const i = await this.of('App\\Models\\CustomerInvoice').query().where('business_id', bid).find(id); return i ? Number(await i.outstanding()) : 0 }
}
export const withEngine = <T>(locale: string, work: (e: Engine) => Promise<T>, x?: Ctx): Promise<T> =>
  generated('whatsapp', x ?? ({ locale, heard() {} } as unknown as Ctx), async ({ classOf, R }) => {
    const { F, Cache } = (await import('../t11/gen/runtime/index.js')) as any
    return work(new Engine(classOf, { ...R, trans: (t: string, lang: string) => F.__(t, R.l(), lang), cached: (key: string) => Cache.get(key) }))
  })
