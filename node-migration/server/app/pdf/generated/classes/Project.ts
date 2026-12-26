// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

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

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  invoices(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerInvoice'])
  }
}
R.register(Project)
