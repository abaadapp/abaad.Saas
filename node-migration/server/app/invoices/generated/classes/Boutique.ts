// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueClassification } from './BoutiqueClassification.js'
import { R, F } from '../../render/runtime.js'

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
  static get CLASS_AGENT(): any {
    return R.once(this, 'CLASS_AGENT', () => 'agent')
  }
  static get CLASS_PRINCIPAL(): any {
    return R.once(this, 'CLASS_PRINCIPAL', () => 'principal')
  }
  static get CLASS_UNCLASSIFIED(): any {
    return R.once(this, 'CLASS_UNCLASSIFIED', () => 'unclassified')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  async classAt($at: any = null): Promise<any> {
    let $row: any
    $row = await R.call(
      R.call(
        R.call(
          R.call(BoutiqueClassification.query().where('boutique_id', R.prop(this, 'id')), 'where', [
            'effective_from',
            '<=',
            R.call($at ?? F.now(), 'toDateString', []),
          ]),
          'orderByDesc',
          ['effective_from']
        ),
        'orderByDesc',
        ['id']
      ),
      'first',
      [R.l('accrual_class')]
    )
    return R.prop($row, 'accrual_class') ?? Boutique.CLASS_UNCLASSIFIED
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
