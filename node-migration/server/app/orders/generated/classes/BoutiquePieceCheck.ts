// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiquePieceCheck extends R.Model {
  static fqcn = 'App\\Models\\BoutiquePieceCheck'
  static meta = {
    table: 'boutique_piece_checks',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', condition_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiquePieceCheck',
    foreign: 'boutique_piece_check_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get UNVERIFIED(): any {
    return R.once(this, 'UNVERIFIED', () => 'unverified')
  }
  static get SELLABLE(): any {
    return R.once(this, 'SELLABLE', () => 'sellable')
  }
  static get DAMAGED(): any {
    return R.once(this, 'DAMAGED', () => 'damaged')
  }
  static get LOST(): any {
    return R.once(this, 'LOST', () => 'lost')
  }
}
R.register(BoutiquePieceCheck)
