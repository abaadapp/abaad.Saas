/** C4 — تهيئةُ المتجر وهويّته: Admin\SetupController وShopIdentity وVat::enabled */
import { trim } from '../core/validation/php.js'
import { db } from '../t4/env.js'
import { logActivity, NOW } from './activity.js'
import { C } from './constants.js'
import { avatarUrl, routeUrl, type Ctx, type Reply } from './http.js'
import { first } from './rows.js'
import { pluckSettings, readSetting } from './settings.js'

type Row = Record<string, any>
const text = (v: unknown): string => String(v ?? '')
const isPlaceholder = (name: string) =>
  name === '' || (C.SHOP_PLACEHOLDERS as string[]).includes(name)

/** الضريبةُ مطفأةٌ افتراضًا لمن أُنشئ بعد تاريخها، ومشغَّلةٌ لمن قبله ولم يُجب */
export function vatEnabled(saved: string | null, createdAt: string | null): boolean {
  return saved === null ? createdAt !== null && createdAt < C.VAT_DEFAULT_OFF_FROM : saved === '1'
}
export function identitySteps(shop: Row, vatNumber: string | null, vatSaved: string | null) {
  const has = (v: unknown) => trim(text(v)) !== ''
  return [
    {
      key: 'name',
      label: 'اسم المتجر',
      done: !isPlaceholder(trim(text(shop.name))),
      required: true,
    },
    {
      key: 'vat',
      label: 'الرقم الضريبي',
      done: has(vatNumber) || (vatSaved ?? '1') === '0',
      required: false,
    },
    { key: 'phone', label: 'رقم الهاتف', done: has(shop.phone), required: false },
    { key: 'address', label: 'العنوان', done: has(shop.address), required: false },
    { key: 'logo', label: 'الشعار', done: has(shop.logo), required: false },
  ]
}

export async function index(c: Ctx): Promise<Reply> {
  const shop = (await first(
    `select *, to_char(created_at, 'YYYY-MM-DD HH24:MI:SS') as created from businesses where id = $1`,
    [c.bid]
  ))!
  const saved = await pluckSettings(c.bid, ['vat_number', 'vat_enabled'])
  const vatNumber = saved.get('vat_number') ?? null
  return {
    page: 'Admin/Setup/Index',
    props: {
      shop: {
        name: shop.name,
        phone: text(shop.phone),
        address: text(shop.address),
        logo: avatarUrl(shop.logo),
        vat_number: text(vatNumber),
        vat_enabled: vatEnabled(await readSetting(c.bid, 'vat_enabled'), shop.created),
      },
      steps: identitySteps(shop, vatNumber, saved.get('vat_enabled') ?? null).map((s) => ({
        ...s,
        label: c.t(s.label),
      })),
      confirmed: shop.identity_confirmed_at !== null || !isPlaceholder(trim(shop.name)),
      placeholders: C.SHOP_PLACEHOLDERS,
    },
  }
}
export async function confirm(c: Ctx): Promise<Reply> {
  const name = trim(c.shop.business.name)
  if (isPlaceholder(name)) {
    const why = c.t(
      'اكتب اسم متجرك كما تريده على الفاتورة — «:name» اسمٌ يكتبه النظام حين لا اسم.',
      { name: name || '—' }
    )
    return { back: true, errors: { name: why }, input: false }
  }
  await db.query(
    `update businesses set identity_confirmed_at = ${NOW}, updated_at = ${NOW} where id = $1`,
    [c.bid]
  )
  await logActivity(db, c, 'settings', 'أقرّ هويّة المتجر: ' + name)
  return {
    to: routeUrl('admin.dashboard'),
    toast: { msg: c.t('تمّت التهيئة. أوراقُ متجرك تحمل اسمَ «:name».', { name }), type: 'success' },
  }
}
