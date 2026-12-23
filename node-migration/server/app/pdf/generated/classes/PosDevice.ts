// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PosDevice extends R.Model {
  static fqcn = 'App\\Models\\PosDevice'
  static meta = {
    table: 'pos_devices',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', last_seen_at: 'datetime', activated_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PosDevice',
    foreign: 'pos_device_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get ACTIVE(): any {
    return R.once(this, 'ACTIVE', () => 'نشط')
  }

  bankAccount(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BankAccount'])
  }

  branch(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Branch'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  isActive(): any {
    return R.same(R.prop(this, 'status'), PosDevice.ACTIVE)
  }

  orders(): any {
    return R.call(this, 'hasMany', ['App\\Models\\Order'])
  }

  peripherals(): any {
    return R.call(this, 'hasMany', ['App\\Models\\PosPeripheral'])
  }
}
R.register(PosDevice)
