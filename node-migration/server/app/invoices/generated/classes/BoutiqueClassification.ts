// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueClassification extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueClassification'
  static meta = {
    table: 'boutique_classifications',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', answers: 'array', effective_from: 'date:Y-m-d' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueClassification',
    foreign: 'boutique_classification_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
}
R.register(BoutiqueClassification)
