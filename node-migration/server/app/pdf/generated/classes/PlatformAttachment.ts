// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PlatformAttachment extends R.Model {
  static fqcn = 'App\\Models\\PlatformAttachment'
  static meta = {
    table: 'platform_attachments',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', size: 'integer' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PlatformAttachment',
    foreign: 'platform_attachment_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
}
R.register(PlatformAttachment)
