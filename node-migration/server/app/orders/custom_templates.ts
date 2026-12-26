/** C8 — قوالبُ الطلب المخصَّص: Admin\CustomOrderTemplateController. القالبُ وحقولُه وخياراتُه في معاملةٍ واحدة */
import type { PoolClient } from 'pg'
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_custom_order_template_controller.js'
import { db } from '../t4/env.js'
import { logActivity, NOW } from '../settings/activity.js'
import { back, modelNotFound, type Ctx, type Reply } from '../settings/http.js'
import { column, first, idParam, insertRow, saveRow, transaction } from '../settings/rows.js'
import { isFilled, phpBool } from './support/php.js'

type Row = Record<string, any>
/** CustomOrderField::OPTION_TYPES */
const OPTION_TYPES = ['select', 'multi_select']

async function mine(c: Ctx): Promise<Row> {
  const id = c.http.params.id
  const row = await first(
    'select * from custom_order_templates where business_id = $1 and id = $2 and deleted_at is null',
    [c.bid, idParam(id)]
  )
  if (!row) throw modelNotFound('CustomOrderTemplate', id)
  return row
}
function columns(data: Row): Row {
  const modes = Object.values(data.modes) as string[]
  return {
    name: data.name,
    name_en: data.name_en ?? null,
    modes,
    default_mode: modes.includes(data.default_mode) ? data.default_mode : modes[0],
    base_label: data.base_label ?? null,
    base_label_en: data.base_label_en ?? null,
    allow_components: phpBool(data.allow_components),
    allow_addons: phpBool(data.allow_addons),
    components_restockable_default: phpBool(data.components_restockable_default),
    active: phpBool(data.active ?? true),
  }
}
/** يُحدَّث ما وصل بمعرّفٍ من صاحبه نفسه، ويُنشأ ما سواه، ويُحذف ما لم يصل */
async function sync(
  tx: PoolClient,
  table: string,
  owner: [string, number],
  rows: Row,
  shape: (row: Row) => Row,
  after?: (id: number, row: Row) => Promise<void>
): Promise<void> {
  const [key, parent] = owner
  const keep: number[] = []
  for (const [at, row] of Object.entries(rows) as [string, Row][]) {
    const found = isFilled(row.id)
      ? await first(`select * from ${table} where ${key} = $1 and id = $2`, [parent, row.id], tx)
      : null
    const values = { ...shape(row), sort_order: at }
    if (found) await saveRow(tx, table, found, values)
    const id = found ? Number(found.id) : await insertRow(tx, table, { ...values, [key]: parent })
    keep.push(id)
    await after?.(id, row)
  }
  await tx.query(`delete from ${table} where ${key} = $1 and not (id = any($2::bigint[]))`, [
    parent,
    keep,
  ])
}
const syncFields = (tx: PoolClient, template: number, rows: Row) =>
  sync(
    tx,
    'custom_order_fields',
    ['template_id', template],
    rows,
    (row) => ({
      label: row.label,
      label_en: row.label_en ?? null,
      type: row.type,
      required: phpBool(row.required),
      internal: phpBool(row.internal),
      active: phpBool(row.active ?? true),
    }),
    (field, row) =>
      sync(
        tx,
        'custom_order_field_options',
        ['field_id', field],
        OPTION_TYPES.includes(row.type) ? (row.options ?? {}) : {},
        (o) => ({
          label: o.label,
          label_en: o.label_en ?? null,
          active: phpBool(o.active ?? true),
        })
      )
  )

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.validated())
  const id = await transaction(async (tx) => {
    const template = await insertRow(tx, 'custom_order_templates', {
      ...columns(data),
      business_id: c.bid,
    })
    await syncFields(tx, template, data.fields ?? {})
    return template
  })
  await logActivity(db, c, 'settings', 'أنشأ قالب طلب مخصص: ' + data.name, { subjectId: id })
  return back({ msg: c.t('تم حفظ القالب'), type: 'success' })
}

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const template = await mine(c)
  const id = Number(template.id)
  const data = await request.validateSet(rules.validated())
  await transaction(async (tx) => {
    await saveRow(tx, 'custom_order_templates', template, columns(data))
    await syncFields(tx, id, data.fields ?? {})
  })
  await logActivity(db, c, 'settings', 'عدّل قالب طلب مخصص: ' + data.name, { subjectId: id })
  return back({ msg: c.t('تم حفظ القالب'), type: 'success' })
}

export async function destroy(c: Ctx): Promise<Reply> {
  const template = await mine(c)
  await db.query(
    `update custom_order_templates set deleted_at = ${NOW}, updated_at = ${NOW} where id = $1`,
    [template.id]
  )
  await logActivity(db, c, 'settings', 'حذف قالب طلب مخصص: ' + template.name, {
    subjectId: Number(template.id),
  })
  return back({ msg: c.t('تم حذف القالب'), type: 'success' })
}

export async function reorder(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.reorder())
  const asked = Object.entries(data.ids as Row).map(([at, id]) => [at, Number(id)] as const)
  const own = await column(
    'select id from custom_order_templates where business_id = $1 and id = any($2::bigint[]) and deleted_at is null',
    [c.bid, asked.map(([, id]) => id)]
  )
  const allowed = new Set(own.map(Number))
  await transaction(async (tx) => {
    for (const [at, id] of asked) {
      if (!allowed.has(id)) continue
      c.wrote = true
      await tx.query(
        `update custom_order_templates set sort_order = $2, updated_at = ${NOW} where id = $1`,
        [id, at]
      )
    }
  })
  return back({ msg: c.t('تم حفظ الترتيب'), type: 'success' })
}
