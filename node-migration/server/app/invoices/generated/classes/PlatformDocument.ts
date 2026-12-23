// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class PlatformDocument extends R.Model {
  static fqcn = 'App\\Models\\PlatformDocument'
  static meta = {
    table: 'platform_documents',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      terms: 'array',
      plan: 'array',
      client: 'array',
      provider: 'array',
      form: 'array',
      team: 'array',
      answers: 'array',
      terms_versions: 'array',
      composed: 'array',
      order_ids: 'array',
      amount: 'decimal:3',
      term_starts_on: 'date',
      term_ends_on: 'date',
      expires_at: 'datetime',
      viewed_at: 'datetime',
      signed_at: 'datetime',
      agreed_at: 'datetime',
      shared_at: 'datetime',
      cancelled_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PlatformDocument',
    foreign: 'platform_document_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get SIGNED(): any {
    return R.once(this, 'SIGNED', () => 'signed')
  }
  static get LABELS(): any {
    return R.once(this, 'LABELS', () =>
      R.m(
        [PlatformDocument.SENT, 'بانتظار التوقيع'],
        [PlatformDocument.SIGNED, 'موقّع'],
        [PlatformDocument.CANCELLED, 'ملغى'],
        ['expired', 'انتهت صلاحية الرابط']
      )
    )
  }
  static get SENT(): any {
    return R.once(this, 'SENT', () => 'sent')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'cancelled')
  }
  static get COPY_COOKIE(): any {
    return R.once(this, 'COPY_COOKIE', () => 'abaad_signed_copy')
  }
  static get COPY_DAYS(): any {
    return R.once(this, 'COPY_DAYS', () => 30)
  }
  static get KIND_ADDENDUM(): any {
    return R.once(this, 'KIND_ADDENDUM', () => 'addendum')
  }
  static get KIND_AGREEMENT(): any {
    return R.once(this, 'KIND_AGREEMENT', () => 'agreement')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business', 'client_business_id'])
  }

  copyOpen(): any {
    return (
      R.same(R.prop(this, 'status'), PlatformDocument.SIGNED) &&
      R.prop(this, 'signed_at') != null &&
      R.t(
        R.call(
          R.call(R.call(R.prop(this, 'signed_at'), 'copy', []), 'addDays', [
            PlatformDocument.COPY_DAYS,
          ]),
          'isFuture',
          []
        )
      )
    )
  }

  copyUntil(): any {
    return R.call(
      R.call(R.prop(this, 'signed_at'), 'copy', [], true),
      'addDays',
      [PlatformDocument.COPY_DAYS],
      true
    )
  }

  expired(): any {
    return (
      R.same(R.prop(this, 'status'), PlatformDocument.SENT) &&
      R.prop(this, 'expires_at') != null &&
      R.t(R.call(R.prop(this, 'expires_at'), 'isPast', []))
    )
  }

  holdsCopy($key: any): any {
    if ($key != null) $key = R.s($key)
    return (
      R.t(R.call(this, 'copyOpen', [])) &&
      R.prop(this, 'copy_key_hash') != null &&
      $key != null &&
      $key !== '' &&
      R.t(F.hash_equals(R.prop(this, 'copy_key_hash'), F.hash('sha256', $key)))
    )
  }

  parent(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\PlatformDocument', 'parent_document_id'])
  }

  readable($copyKey: any): any {
    if ($copyKey != null) $copyKey = R.s($copyKey)
    return R.t(R.call(this, 'signable', [])) || R.t(R.call(this, 'holdsCopy', [$copyKey]))
  }

  renews(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\PlatformDocument', 'renews_document_id'])
  }

  signable(): any {
    return (
      R.same(R.prop(this, 'status'), PlatformDocument.SENT) && !R.t(R.call(this, 'expired', []))
    )
  }

  state(): any {
    return R.t(R.call(this, 'expired', [])) ? 'expired' : R.prop(this, 'status')
  }
}
R.register(PlatformDocument)
