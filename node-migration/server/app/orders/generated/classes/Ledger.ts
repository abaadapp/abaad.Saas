// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { LedgerRefused } from '../../../invoices/generated/classes/LedgerRefused.js'
import { JournalEntry } from '../../../invoices/generated/classes/JournalEntry.js'
import { R, F, DB } from '../../render/runtime.js'
import { Ledger as Base } from '../../../invoices/generated/classes/Ledger.js'
import { extend } from '../../render/extend.js'

export const Ledger: any = extend(
  Base,
  class extends (Base as any) {
    static async reversePartly(
      $entry: any,
      $less: any,
      $userId: any = null,
      $reason: any = null
    ): Promise<any> {
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      return await DB.transaction(async () => {
        let $original: any,
          $lines: any,
          $left: any,
          $line: any,
          $debit: any,
          $credit: any,
          $key: any,
          $side: any,
          $own: any,
          $tail: any,
          $reversal: any
        $original = await R.call(
          R.call(JournalEntry.query().whereKey(R.prop($entry, 'id')), 'lockForUpdate', []),
          'first',
          []
        )
        if (!R.t($original) || R.t(R.prop($original, 'reversed_at'))) {
          return null
        }
        $lines = R.l()
        $left = R.cp($less)
        L5: for (const [, v5] of R.each(
          await R.call(R.call(R.call($original, 'lines', []), 'with', ['account']), 'get', [])
        )) {
          $line = v5
          $debit = R.num(R.prop($line, 'credit'))
          $credit = R.num(R.prop($line, 'debit'))
          $key = R.s(R.prop(await R.prop($line, 'account'), 'system_key'))
          if (R.at($left, $key) != null && R.cmp(R.at($left, $key), 0) > 0) {
            $side = R.cmp($debit, 0) > 0 ? 'debit' : 'credit'
            $own = $side === 'debit' ? $debit : $credit
            if (R.cmp(R.add($own, 0.0005), R.at($left, $key)) < 0) {
              R.raise(
                new LedgerRefused(
                  F.__(
                    'لا يُعكس القيد جزئيًّا: سطرُ :account أصغر من المنقوص.',
                    R.m(['account', R.prop(await R.prop($line, 'account'), 'name')])
                  )
                )
              )
            }
            if ($side === 'debit') {
              $debit = F.round(R.num($own) - R.num(R.at($left, $key)), 3)
            } else {
              $credit = F.round(R.num($own) - R.num(R.at($left, $key)), 3)
            }
            R.unset($left, [$key])
          }
          if (R.cmp($debit, 0.0005) > 0 || R.cmp($credit, 0.0005) > 0) {
            $lines = R.put(
              $lines,
              [R.NEXT],
              R.m(
                ['account', await R.prop($line, 'account')],
                ['debit', $debit],
                ['credit', $credit],
                ['memo', R.prop($line, 'memo')]
              )
            )
          }
        }
        if (!R.same($left, R.l())) {
          R.raise(
            new LedgerRefused(
              F.__(
                'لا يُعكس القيد جزئيًّا: لا سطرَ لحساب :account.',
                R.m(['account', F.implode('،', F.array_keys(R.cp($left)))])
              )
            )
          )
        }
        if (F.count(R.cp($lines)) < 2) {
          R.raise(new LedgerRefused(F.__('لا يُعكس القيد جزئيًّا: لا يبقى منه سطران بعد المنقوص.')))
        }
        $tail = R.t($reason) ? ' — ' + R.s($reason) : ''
        $reversal = await Ledger.post(
          R.prop($original, 'business_id'),
          F.mb_substr(
            F.mb_substr(
              R.s(F.__('عكس: ')) + R.s(R.prop($original, 'description')),
              0,
              F.max(0, 255 - F.mb_strlen($tail))
            ) + R.s($tail),
            0,
            255
          ),
          R.cp($lines),
          F.now(),
          F.mb_substr(R.s(F.__('عكس ')) + R.s(R.prop($original, 'source')), 0, 30),
          R.prop($original, 'branch_id'),
          $userId,
          await R.prop($original, 'sourceable'),
          true
        )
        await R.call($reversal, 'update', [R.m(['reverses_id', R.prop($original, 'id')])])
        await R.call($original, 'update', [R.m(['reversed_at', F.now()])])
        return $reversal
      })
    }
  }
)
