// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Boutique extends R.Model {
  static fqcn = 'App\\Models\\Boutique'
  static meta = {
    table: 'boutiques',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', commission_rate: 'decimal:2', active: 'boolean' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Boutique',
    foreign: 'boutique_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  label($locale: any = null): any {
    let _t1: any
    if ($locale != null) $locale = R.s($locale)
    return ($locale ?? R.call(F.app(), 'getLocale', [])) === 'en'
      ? R.t((_t1 = R.prop(this, 'name_en')))
        ? _t1
        : R.prop(this, 'name')
      : R.prop(this, 'name')
  }

  products(): any {
    return R.call(this, 'hasMany', ['App\\Models\\Product'])
  }
}
R.register(Boutique)
