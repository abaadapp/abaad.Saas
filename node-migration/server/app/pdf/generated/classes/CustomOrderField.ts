// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CustomOrderField extends R.Model {
  static fqcn = 'App\\Models\\CustomOrderField'
  static meta = {
    table: 'custom_order_fields',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', required: 'boolean', internal: 'boolean', active: 'boolean' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomOrderField',
    foreign: 'custom_order_field_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get MULTI_SELECT(): any {
    return R.once(this, 'MULTI_SELECT', () => 'multi_select')
  }
  static get SHORT_TEXT(): any {
    return R.once(this, 'SHORT_TEXT', () => 'short_text')
  }
}
R.register(CustomOrderField)
