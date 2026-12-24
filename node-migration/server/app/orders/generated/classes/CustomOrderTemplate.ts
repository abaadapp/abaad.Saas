// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { CustomArrangement } from './CustomArrangement.js'
import { Demo } from './Demo.js'
import { R, F } from '../../render/runtime.js'

export class CustomOrderTemplate extends R.Model {
  static fqcn = 'App\\Models\\CustomOrderTemplate'
  static meta = {
    table: 'custom_order_templates',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      modes: 'array',
      allow_components: 'boolean',
      allow_addons: 'boolean',
      components_restockable_default: 'boolean',
      active: 'boolean',
      deleted_at: 'datetime',
    },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\CustomOrderTemplate',
    foreign: 'custom_order_template_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get STARTER(): any {
    return R.once(this, 'STARTER', () =>
      R.m(
        ['name', 'طلب مخصص'],
        ['name_en', 'Custom Order'],
        ['modes', CustomArrangement.MODES],
        ['default_mode', CustomArrangement.MODE_VALUE],
        ['allow_components', true],
        ['allow_addons', true],
        ['components_restockable_default', false],
        ['active', true],
        ['sort_order', 0]
      )
    )
  }

  allowsMode($mode: any): any {
    if ($mode != null) $mode = R.s($mode)
    return $mode != null && F.in_array($mode, R.arr(R.prop(this, 'modes')), true)
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  display(): any {
    return Demo.ln(R.prop(this, 'name'), R.prop(this, 'name_en'))
  }

  static async ensureDefault($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    await CustomOrderTemplate.seedDefault($businessId)
    return await R.call(CustomOrderTemplate.sellable($businessId), 'first', [])
  }

  fields(): any {
    return R.call(
      R.call(R.call(this, 'hasMany', ['App\\Models\\CustomOrderField', 'template_id']), 'orderBy', [
        'sort_order',
      ]),
      'orderBy',
      ['id']
    )
  }

  static async seedDefault($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    if (
      R.t(
        await R.call(
          R.call(CustomOrderTemplate.query().withTrashed(), 'where', ['business_id', $businessId]),
          'exists',
          []
        )
      )
    ) {
      return null
    }
    return await CustomOrderTemplate.query().create(
      R.add(CustomOrderTemplate.STARTER, R.m(['business_id', $businessId]))
    )
  }

  static sellable($businessId: any): any {
    $businessId = R.int($businessId)
    return R.call(
      R.call(
        R.call(CustomOrderTemplate.query().where('business_id', $businessId), 'where', [
          'active',
          true,
        ]),
        'orderBy',
        ['sort_order']
      ),
      'orderBy',
      ['id']
    )
  }
}
R.register(CustomOrderTemplate)
