/** C6 — أشغّل المتجرُ سياسةً محاسبيّة؟ ‎AccountingPolicies::on‎ المولَّدة على اتّصال الطلب نفسِه: السجلُّ وإتاحتُه في الكود، وصفُّ المتجر، وإيقافُ المنصّة */
import { withCtx } from '../../pdf/runtime/ctx.js'
import { AccountingPolicies } from '../generated/classes/AccountingPolicies.js'
import type { Api } from '../kit.js'
import './bridge.js'

export const policyOn = (a: Api, name: string): Promise<boolean> => withCtx({ db: a.request.opt.db as any, tx: true, locale: a.c.locale, baseUrl: '' }, () => AccountingPolicies.on(a.bid, name))
