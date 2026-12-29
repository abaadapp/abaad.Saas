// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SignupRequestDocument extends R.Model {
  static fqcn = 'App\\Models\\SignupRequestDocument'
  static meta = {
    table: 'signup_request_documents',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      snapshot: 'array',
      is_current: 'boolean',
      total: 'decimal:3',
      issued_at: 'datetime',
      valid_until: 'datetime',
      token_expires_at: 'datetime',
      token_revoked_at: 'datetime',
      pdf_archived_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\SignupRequestDocument',
    foreign: 'signup_request_document_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  request(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\SignupRequest', 'signup_request_id'])
  }
}
R.register(SignupRequestDocument)
