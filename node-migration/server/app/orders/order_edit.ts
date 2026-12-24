/**
 * C8 — تصحيحُ الفاتورة من صفحة الطلب في اللوحة: الأبوابُ السبعة نفسُها التي للصندوق (Pos\\OrderEditController)، والخدمةُ كلُّها عند C5
 * (`pos/order_edit.ts` و`pos/support/correction.ts`). الفرقُ بين البابين الحارسُ والفرعُ: هنا المختارُ في الجلسة وحده، ولا صندوقَ مربوط.
 */
import type { LaravelRequest } from '../core/validation/index.js'
import * as till from '../pos/order_edit.js'
import type { Ctx as TillCtx, Reply as TillReply } from '../pos/http.js'
import type { Ctx, Reply } from '../settings/http.js'
import { currentBranchId } from '../t5/shared.js'

type Action = (c: TillCtx, request: LaravelRequest) => Promise<TillReply>
const fromPanel =
  (action: Action) =>
  async (c: Ctx, request: LaravelRequest): Promise<Reply> => {
    const branchId = await currentBranchId(c.bid, c.session)
    const x: TillCtx = {
      ...c,
      locale: c.locale as TillCtx['locale'],
      cookies: {},
      device: null,
      branchId,
      activeBranchId: branchId,
      later: [],
      owner: null,
    }
    try {
      const reply = await action(x, request)
      for (const write of x.later) await write()
      return reply as Reply
    } finally {
      // ما كُتب يُختم له المتجرُ ولو رُفض التصحيحُ بعده
      c.wrote ||= x.wrote
    }
  }
export const update = fromPanel(till.update)
export const addon = fromPanel(till.addon)
export const payment = fromPanel(till.payment)
export const store = fromPanel(till.store)
export const replace = fromPanel(till.replace)
export const note = fromPanel(till.note)
export const collect = fromPanel(till.collect)
