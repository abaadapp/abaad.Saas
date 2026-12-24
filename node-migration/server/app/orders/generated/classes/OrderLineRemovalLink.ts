// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class OrderLineRemovalLink extends R.Model {
  static fqcn = 'App\\Models\\OrderLineRemovalLink'
  static meta = {
    table: 'order_line_removal_links',
    key: 'id',
    incrementing: true,
    timestamps: false,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\OrderLineRemovalLink',
    foreign: 'order_line_removal_link_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
}
R.register(OrderLineRemovalLink)
