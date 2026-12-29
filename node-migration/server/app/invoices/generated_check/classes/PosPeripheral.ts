// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class PosPeripheral extends R.Model {
  static fqcn = 'App\\Models\\PosPeripheral'
  static meta = {
    table: 'pos_peripherals',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      active: 'boolean',
      auto_print: 'boolean',
      auto_print_website_confirm: 'boolean',
      is_receipt_printer: 'boolean',
      auto_print_customer_invoices: 'boolean',
      paper_width: 'integer',
      port: 'integer',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PosPeripheral',
    foreign: 'pos_peripheral_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get PRINTER(): any {
    return R.once(this, 'PRINTER', () => 'طابعة')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  static async receiptAmong($peripherals: any): Promise<any> {
    let $printers: any
    $printers = R.call(
      R.call(
        R.call(F.collect($peripherals), 'filter', [
          ($p: any): any =>
            R.t(R.prop($p, 'active')) && R.same(R.prop($p, 'type'), PosPeripheral.PRINTER),
        ]),
        'sortBy',
        ['id']
      ),
      'values',
      []
    )
    return (
      (await R.call($printers, 'first', [($p: any): any => R.prop($p, 'is_receipt_printer')])) ??
      (await R.call($printers, 'first', []))
    )
  }
}
R.register(PosPeripheral)
