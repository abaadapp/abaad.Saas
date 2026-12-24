// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { R } from '../../render/runtime.js'

export class NotesAndEdits {
  static fqcn = 'App\\Support\\NotesAndEdits'

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.t(
      await R.call(Business.query().whereKey($businessId), 'value', [
        'order_notes_and_edits_enabled',
      ])
    )
  }
}
R.register(NotesAndEdits)
