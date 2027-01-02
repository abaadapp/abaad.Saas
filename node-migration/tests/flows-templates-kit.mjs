// What the tests of WhatsApp's templates share: Meta's list of them, her notices, the page, and the row that sending asks.
import assert from 'node:assert/strict'
import { beforeEach } from 'node:test'
import { w, WABA, owner, URL_, at, NUMBER, change, signed } from './flows-kit.mjs'

const view = async (who = owner) => (await who.get(URL_)).json.props.view, hour = async (...command) => { const r = await w.command(at(), ...(command.length ? command : ['whatsapp:sync-templates'])); assert.equal(r.code, 0, r.out); return r.out }
const notice = (v, key) => v.notices.events.find((e) => e.key === key), lang = (v, key, l) => { const x = notice(v, key).languages.find((y) => y.lang === l); return x && [x.status, x.reason, x.note] }
const row = (name, language, state = 'APPROVED', more = {}) => ({ id: name + language, name, language, status: state, category: 'UTILITY', rejected_reason: 'NONE', components: [{ type: 'BODY', text: `${language}: {{1}} — {{2}}` }], ...more })
const holds = (...data) => w.outside.rules.unshift({ url: '/message_templates', answer: ({ body }) => (body?.name ? { json: { id: '1', status: 'PENDING', category: body.category } } : { json: { data } }) })
const falls = (answer = { status: 503, json: { error: { code: 2, message: 'Service unavailable' } } }) => w.outside.rules.unshift({ url: '/message_templates', answer })
const says = (name, language, event, more = {}, { kind = 'api', time } = {}) => signed({ ...change(kind, 'message_template_status_update', { event, message_template_id: 1, message_template_name: name, message_template_language: language, reason: 'NONE', message_template_category: 'UTILITY', ...more }), time: time ?? Math.floor(Date.now() / 1000) })
const mapping = async (event, shop = 1) => (await w.q('select meta_status, approved_languages::text as langs, template_name from whatsapp_template_mappings where business_id = $1 and event_type = $2', [shop, event]))[0] ?? null
const ready = (shop = 1) => w.q(`insert into whatsapp_template_mappings (scope_type, business_id, event_type, template_name, language_code, enabled, created_at, updated_at) select 'business', $1, e, 'abaad_' || e, 'ar', true, now(), now() from unnest(array['order_confirmed','order_ready','order_out_for_delivery','order_delivered','invoice_due_soon','invoice_overdue']) e`, [shop])

/** The link as Meta sees it: the key is of this application and reaches the account, the number is in it, and the account is the merchant's */
const sound = ({ app = '1001', waba = WABA.api, phone = NUMBER.api, owner_ = '42', type = 'SELF' } = {}) => w.outside.rules.unshift(
  { url: '/debug_token', answer: { json: { data: { is_valid: true, app_id: app, expires_at: 0, granular_scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'].map((scope) => ({ scope, target_ids: [waba] })) } } } },
  { url: `/${waba}/phone_numbers`, answer: { json: { data: phone ? [{ id: phone, display_phone_number: '+968 6000 0001', verified_name: 'x', platform_type: 'CLOUD_API' }] : [] } } },
  { url: `/${waba}?`, answer: { json: { id: waba, ownership_type: type, primary_funding_id: 'F', owner_business_info: { id: owner_, name: 'Owner' } } } })
beforeEach(async () => { sound(); await w.q('delete from whatsapp_template_mappings'); await w.q("delete from settings where key = 'whatsapp_template_states'"); await ready(); await ready(2) })

export { view, hour, notice, lang, row, holds, falls, says, mapping, ready, sound }
