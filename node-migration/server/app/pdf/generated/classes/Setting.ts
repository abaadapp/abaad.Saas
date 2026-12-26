// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Setting extends R.Model {
  static fqcn = 'App\\Models\\Setting'
  static meta = {
    table: 'settings',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Setting',
    foreign: 'setting_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
}
R.register(Setting)
