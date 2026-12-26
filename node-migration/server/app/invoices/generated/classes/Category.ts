// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Category extends R.Model {
  static fqcn = 'App\\Models\\Category'
  static meta = {
    table: 'categories',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', card_hidden: 'boolean' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Category',
    foreign: 'category_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  products(): any {
    return R.call(this, 'hasMany', ['App\\Models\\Product'])
  }
}
R.register(Category)
