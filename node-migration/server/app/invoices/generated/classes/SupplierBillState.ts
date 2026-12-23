// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { SupplierInvoices } from './SupplierInvoices.js'
import { SupplierBillMode } from './SupplierBillMode.js'
import { SupplierSettlements } from './SupplierSettlements.js'
import { R, F } from '../../render/runtime.js'

export class SupplierBillState {
  static fqcn = 'App\\Support\\SupplierBillState'
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغى')
  }
  static get REJECTED(): any {
    return R.once(this, 'REJECTED', () => 'مرفوض')
  }
  static get DRAFT(): any {
    return R.once(this, 'DRAFT', () => 'مسودة')
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'مدفوع بالكامل')
  }
  static get PARTLY_PAID(): any {
    return R.once(this, 'PARTLY_PAID', () => 'مدفوع جزئيًا')
  }
  static get DUE(): any {
    return R.once(this, 'DUE', () => 'مستحق')
  }
  static get IN_SETTLEMENT(): any {
    return R.once(this, 'IN_SETTLEMENT', () => 'ضمن التسوية الشهرية')
  }
  static get APPROVED(): any {
    return R.once(this, 'APPROVED', () => 'معتمد')
  }

  static label($state: any): any {
    $state = R.s($state)
    return F.__(R.same($state, SupplierBillState.CANCELLED) ? 'ملغي' : $state)
  }

  static async of($i: any): Promise<any> {
    let $approval: any, $monthly: any
    $approval = R.prop($i, 'approval_status')
    if (R.same($approval, SupplierInvoices.CANCELLED)) {
      return SupplierBillState.CANCELLED
    }
    if (R.same($approval, SupplierInvoices.REJECTED)) {
      return SupplierBillState.REJECTED
    }
    if (!R.same($approval, SupplierInvoices.APPROVED)) {
      return SupplierBillState.DRAFT
    }
    if (R.cmp(await R.call($i, 'outstanding', []), 0.0005) <= 0) {
      return SupplierBillState.PAID
    }
    if (R.num(R.prop($i, 'paid')) > 0.0005) {
      return SupplierBillState.PARTLY_PAID
    }
    $monthly =
      R.same(R.prop($i, 'settlement_mode'), SupplierBillMode.MONTHLY) &&
      R.prop($i, 'settlement_id') != null
    if (R.t($monthly)) {
      return R.t(SupplierSettlements.isReady(await R.prop($i, 'settlement')))
        ? SupplierBillState.DUE
        : SupplierBillState.IN_SETTLEMENT
    }
    return R.prop($i, 'due_at') != null &&
      R.cmp(
        R.call(R.prop($i, 'due_at'), 'toDateString', []),
        R.call(SupplierSettlements.today(), 'toDateString', [])
      ) <= 0
      ? SupplierBillState.DUE
      : SupplierBillState.APPROVED
  }
}
R.register(SupplierBillState)
