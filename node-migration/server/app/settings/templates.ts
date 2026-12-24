/** C4 — قوالبُ الأوراق وهويّتها: Admin\TemplateController (عدا المعاينة) وDocumentTemplates وBranding */
import type { LaravelRequest } from '../core/validation/index.js'
import { logo as logoRules } from '../core/validation/generated/admin_setting_controller.js'
import * as rules from '../core/validation/generated/admin_template_controller.js'
import { trim } from '../core/validation/php.js'
import '../pdf/generated/models.js'
import { fromJs, s as phpString } from '../pdf/runtime/core.js'
import { withCtx } from '../pdf/runtime/ctx.js'
import { Req } from '../pdf/runtime/request.js'
import { db, laravelBase } from '../t4/env.js'
import { logActivity } from './activity.js'
import { C } from './constants.js'
import { Abort, back, type Ctx, type Reply } from './http.js'
import { storeShrunk } from './images.js'
import { forgetFile } from './public_disk.js'
import { saveRow, scalar, transaction } from './rows.js'
import { pluckSettings, readSetting, writeSetting } from './settings.js'

type Value = string | boolean
type Spec = {
  label: string
  desc: string
  section: string
  legacy?: boolean
  paper?: boolean
  strip?: boolean
  localized?: boolean
  fields: Record<string, boolean>
}
const TYPES = C.TEMPLATES.TYPES as unknown as Record<string, Spec>
const FIELDS = C.TEMPLATES.FIELDS as Record<string, { label: string; hint?: string }>
const DEFAULTS = C.TEMPLATES.DEFAULTS as unknown as Record<string, Record<string, Value>>
const { FONTS, PAPERS, STRIPS } = C.TEMPLATES
/** ما يُقبل من قائمةٍ مغلقة وحدها */
const CHOICES: Record<string, string[]> = { font: FONTS, paper: PAPERS, strip: STRIPS }

const typeOf = (c: Ctx): string => {
  const type = String(c.http.params.type)
  if (!Object.hasOwn(TYPES, type)) throw new Abort(404)
  return type
}
/** مفتاحُ الإعداد: قالبُ البيع يحمل مفاتيحه القديمة */
export const settingKey = (type: string, field: string): string => {
  const legacy = TYPES[type]?.legacy === true
  if (legacy && field === 'paper') return 'paper'
  return legacy ? `tpl_${field}` : `tpl_${type}_${field}`
}
export const templateRules = (type: string): Record<string, string[]> =>
  Object.fromEntries(
    Object.keys(DEFAULTS[type]).map((field) => [
      field,
      field.startsWith('show_')
        ? ['sometimes', 'boolean']
        : CHOICES[field]
          ? ['sometimes', `in:${CHOICES[field].join(',')}`]
          : ['sometimes', 'nullable', 'string', field.startsWith('header') ? 'max:120' : 'max:500'],
    ])
  )
function cast(field: string, raw: string | null, dflt: Value): Value {
  if (field.startsWith('show_')) return raw === null ? dflt : raw === '1'
  const value = raw ?? dflt
  return CHOICES[field] && !CHOICES[field].includes(value as string) ? dflt : value
}
export function templateValues(
  type: string,
  saved: Map<string, string | null>
): Record<string, Value> {
  const defaults = DEFAULTS[type]
  const strip = settingKey(type, 'strip')
  // قبل أن يُفصل الشريطُ عن الورقة كان مقاسُه يُحفظ في مفتاحها
  const legacy = saved.get(settingKey(type, 'paper')) ?? ''
  if ('strip' in defaults && !saved.has(strip) && STRIPS.includes(legacy)) saved.set(strip, legacy)
  return Object.fromEntries(
    Object.entries(defaults).map(([field, dflt]) => [
      field,
      cast(field, saved.get(settingKey(type, field)) ?? null, dflt),
    ])
  )
}
export const templateList = (c: Ctx) =>
  Object.entries(TYPES).map(([key, { label, desc, section }]) => ({
    key,
    label: c.t(label),
    desc: c.t(desc),
    section: c.t(section),
  }))
const savedValues = (bid: number, type: string) =>
  pluckSettings(
    bid,
    Object.keys(DEFAULTS[type]).map((f) => settingKey(type, f))
  )
async function describe(c: Ctx, type: string) {
  const spec = TYPES[type]
  const saved = await savedValues(c.bid, type)
  return {
    key: type,
    label: c.t(spec.label),
    desc: c.t(spec.desc),
    section: c.t(spec.section),
    hasPaper: spec.paper === true,
    hasStrip: spec.strip === true,
    hasEnglish: spec.localized === true,
    fields: Object.keys(spec.fields).map((key) => ({
      key,
      label: c.t(FIELDS[key].label),
      hint: FIELDS[key].hint ? c.t(FIELDS[key].hint) : null,
    })),
    fonts: FONTS,
    papers: PAPERS,
    strips: STRIPS,
    values: templateValues(type, saved),
  }
}

// ───── الهويّة ─────
/** ‎Color::normalize‎: ‎#abc أو ‎#aabbcc، وإلّا البديل */
export function normalizeColor(raw: string | null | undefined, fallback: string): string {
  const hex = trim(raw ?? '').toLowerCase()
  if (/^#[0-9a-f]{3}$/.test(hex)) return '#' + [...hex.slice(1)].map((x) => x + x).join('')
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : fallback
}
const { PRIMARY, ACCENT, COVER, DEFAULTS: BASE } = C.BRAND
const brand = async (bid: number) => {
  const saved = await pluckSettings(bid, [PRIMARY, ACCENT])
  return {
    primary: normalizeColor(saved.get(PRIMARY), BASE.primary),
    accent: normalizeColor(saved.get(ACCENT), ''),
  }
}
const fileUrl = (raw: unknown): string | null => {
  const path = typeof raw === 'string' ? raw.trim() : ''
  // قرصُ public يحمل عنوان التطبيق كاملًا
  return path === '' ? null : /^(http|data:)/.test(path) ? path : `${laravelBase}/storage/${path}`
}

export async function edit(c: Ctx): Promise<Reply> {
  const type = typeOf(c)
  const saved = await scalar('select logo from businesses where id = $1', [c.bid])
  const identity = {
    ...(await brand(c.bid)),
    logo: fileUrl(saved),
    cover: fileUrl(await readSetting(c.bid, COVER)),
  }
  return {
    page: 'Admin/Settings/TemplateEditor',
    props: { template: await describe(c, type), templates: templateList(c), brand: identity },
  }
}
export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const type = typeOf(c)
  const data = await request.validate(templateRules(type))
  await transaction(async (tx) => {
    for (const [field, value] of Object.entries(data)) {
      const text = field.startsWith('show_')
        ? request.boolean(field)
          ? '1'
          : '0'
        : String(value ?? '')
      await writeSetting(tx, c.bid, settingKey(type, field), text)
    }
    await logActivity(tx, c, 'updated', 'عدّل قالب: ' + TYPES[type].label)
  })
  return back({ msg: c.t('حُفظ القالب'), type: 'success' })
}
/** الورقةُ كما ستُطبع بما على الشاشة، بلا حفظ. رسمُها من مولَّد C15 */
export async function preview(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const type = typeOf(c)
  const data = await request.validate(templateRules(type))
  for (const field of Object.keys(data))
    if (field.startsWith('show_')) data[field] = request.boolean(field)
  const thermal = request.boolean('thermal')
  const saved = templateValues(type, await savedValues(c.bid, type))
  const size = thermal
    ? (data.strip ?? saved.strip ?? STRIPS[0])
    : (data.paper ?? C.TEMPLATES.PAPER_DEFAULT)
  const asked = request.input('lang')
  const locale =
    TYPES[type].localized && (asked === 'ar' || asked === 'en') ? (asked as string) : c.locale
  const { DocumentRenderer } = await import('../pdf/generated/classes/DocumentRenderer.js')
  const html = await withCtx({ db, locale, baseUrl: laravelBase, request: new Req() }, async () =>
    phpString(await DocumentRenderer.preview(c.bid, type, fromJs(data), thermal))
  )
  return { json: { html, size: String(size) } }
}
export async function saveBrand(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.brand())
  const now = await brand(c.bid)
  await transaction(async (tx) => {
    // لونٌ لا يُقرأ: الأساسيّ يبقى كما كان، والثانويّ يُمحى
    if ('primary' in data)
      await writeSetting(tx, c.bid, PRIMARY, normalizeColor(data.primary, now.primary))
    if ('accent' in data) await writeSetting(tx, c.bid, ACCENT, normalizeColor(data.accent, ''))
    await logActivity(tx, c, 'settings', 'عدّل هوية الأوراق')
  })
  return back({ msg: c.t('حُفظت الهوية'), type: 'success' })
}
/** ملفٌّ جديد، أو إزالةُ ما هو محفوظ، أو لا شيء. القديمُ يُمحى بعد أن يُكتب الجديد */
export async function cover(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await request.validateSet(rules.cover())
  const file = request.file('cover')
  if (!file && !request.boolean('remove')) return back()
  const path = file ? await storeShrunk(file, 'covers', 2480) : ''
  const old = trim((await readSetting(c.bid, COVER)) ?? '')
  await transaction((tx) => writeSetting(tx, c.bid, COVER, path))
  if (old !== '') await forgetFile(old)
  await logActivity(db, c, 'settings', file ? 'حدّث غلاف الأوراق' : 'حذف غلاف الأوراق')
  return back({ msg: c.t(file ? 'حُفظ الغلاف' : 'حُذف الغلاف'), type: 'success' })
}
/** شعارُ المتجر: ‎SettingController::logo‎ */
export async function logo(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await request.validateSet(logoRules())
  const file = request.file('logo')
  if (!file && !request.boolean('remove')) return back()
  const path = file ? await storeShrunk(file, 'logos', 1024) : null
  const old = c.shop.business.logo as string | null
  await transaction((tx) => saveRow(tx, 'businesses', c.shop.business, { logo: path }))
  if (old) await forgetFile(old)
  await logActivity(db, c, 'settings', file ? 'حدّث شعار المتجر' : 'حذف شعار المتجر')
  return back({ msg: c.t(file ? 'حُفظ الشعار' : 'حُذف الشعار'), type: 'success' })
}
