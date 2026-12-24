// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Project extends R.Model {
  static fqcn = 'App\\Models\\Project'
  static meta = {
    table: 'projects',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', starts_at: 'date', ends_at: 'date', budget: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Project',
    foreign: 'project_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get DONE(): any {
    return R.once(this, 'DONE', () => 'مكتمل')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغى')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  deliveryNotes(): any {
    return R.call(this, 'hasMany', ['App\\Models\\DeliveryNote'])
  }

  invoices(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerInvoice'])
  }
}
R.register(Project)
