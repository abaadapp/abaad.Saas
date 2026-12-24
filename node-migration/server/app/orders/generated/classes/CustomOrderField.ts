// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../render/runtime.js'
import { CustomOrderField as Base } from '../../../invoices/generated/classes/CustomOrderField.js'
import { extend } from '../../render/extend.js'

export const CustomOrderField: any = extend(
  Base,
  class extends (Base as any) {
    static get SELECT(): any {
      return R.once(this, 'SELECT', () => 'select')
    }
    static get CHECKBOX(): any {
      return R.once(this, 'CHECKBOX', () => 'checkbox')
    }
    static get NUMBER(): any {
      return R.once(this, 'NUMBER', () => 'number')
    }
    static get LONG_TEXT(): any {
      return R.once(this, 'LONG_TEXT', () => 'long_text')
    }
    static get LONG_MAX(): any {
      return R.once(this, 'LONG_MAX', () => 2000)
    }
    static get SHORT_MAX(): any {
      return R.once(this, 'SHORT_MAX', () => 200)
    }
    static get OPTION_TYPES(): any {
      return R.once(this, 'OPTION_TYPES', () =>
        R.l(CustomOrderField.SELECT, CustomOrderField.MULTI_SELECT)
      )
    }

    display(): any {
      return Demo.ln(R.prop(this, 'label'), R.prop(this, 'label_en'))
    }

    options(): any {
      return R.call(
        R.call(
          R.call(this, 'hasMany', ['App\\Models\\CustomOrderFieldOption', 'field_id']),
          'orderBy',
          ['sort_order']
        ),
        'orderBy',
        ['id']
      )
    }

    takesOptions(): any {
      return F.in_array(R.prop(this, 'type'), CustomOrderField.OPTION_TYPES, true)
    }
  }
)
