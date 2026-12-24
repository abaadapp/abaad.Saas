// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { Ledger } from './Ledger.js'
import { BilledOrderCancel } from './BilledOrderCancel.js'
import { R, F, RuntimeException } from '../../render/runtime.js'
import { Books as Base } from '../../../invoices/generated/classes/Books.js'
import { extend } from '../../render/extend.js'

export const Books: any = extend(
  Base,
  class extends (Base as any) {
    static async reverseSaleBy($entry: any, $cuts: any, $userId: any, $reason: any): Promise<any> {
      let $e: any
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      try {
        return await Ledger.reversePartly($entry, $cuts, $userId, $reason)
      } catch (err: any) {
        if (R.isA(err, 'App\\Exceptions\\LedgerRefused')) {
          $e = err
          R.raise(
            new RuntimeException(
              F.__(
                'تعذّر إلغاء الطلب: :why — راجع التسوية مع المحاسب قبل الإلغاء.',
                R.m(['why', R.call($e, 'getMessage', [])])
              )
            )
          )
        } else throw err
      }
    }

    static async unpostSale(
      $order: any,
      $userId: any = null,
      $reason: any = null,
      $cancelling: any = false
    ): Promise<any> {
      let $cuts: any
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      $cancelling = R.t($cancelling)
      $cuts = R.t($cancelling) ? await BilledOrderCancel.cuts($order) : null
      await R.call(await Books.liveEntriesFor($order), 'each', [
        async ($e: any) =>
          $cuts != null && R.same(R.prop($e, 'source'), Books.SALE)
            ? await Books.reverseSaleBy($e, $cuts, $userId, $reason)
            : await Ledger.reverse($e, null, $userId, $reason),
      ])
      await BoutiqueSaleAccrual.releaseOrder($order, $userId, $reason)
    }
  }
)
