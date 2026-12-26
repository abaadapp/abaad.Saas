// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Domains } from './Domains.js'
import { R, F } from '../../runtime/index.js'

export class WebsiteDomain extends R.Model {
  static fqcn = 'App\\Models\\WebsiteDomain'
  static meta = {
    table: 'website_domains',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      is_primary: 'boolean',
      verified_at: 'datetime',
      last_checked_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\WebsiteDomain',
    foreign: 'website_domain_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  isActive(): any {
    return R.same(R.prop(this, 'status'), Domains.ACTIVE)
  }

  label(): any {
    let _t1: any
    return (
      (_t1 = R.prop(this, 'status')),
      R.same(_t1, Domains.ACTIVE)
        ? F.__('متصل')
        : R.same(_t1, Domains.VERIFYING)
          ? F.__('جارٍ الربط')
          : R.same(_t1, Domains.FAILED)
            ? F.__('يحتاج إجراء')
            : F.__('بانتظار التوجيه')
    )
  }

  url(): any {
    return 'https://' + R.s(R.prop(this, 'normalized_hostname'))
  }
}
R.register(WebsiteDomain)
