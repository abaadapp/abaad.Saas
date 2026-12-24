// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R } from '../../render/runtime.js'

export class CustomOrderFieldOption extends R.Model {
  static fqcn = 'App\\Models\\CustomOrderFieldOption'
  static meta = {
    table: 'custom_order_field_options',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', active: 'boolean' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomOrderFieldOption',
    foreign: 'custom_order_field_option_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  display(): any {
    return Demo.ln(R.prop(this, 'label'), R.prop(this, 'label_en'))
  }
}
R.register(CustomOrderFieldOption)
