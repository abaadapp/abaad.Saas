/**
 * C8 — رسالةُ «تحصيلٌ مطابقٌ قبل قليل» (‎CollectionLooksRepeated::say‎): تسأل القاعدةَ عن اسم القابض وهي في باني استثناء، ولا انتظارَ في بانٍ.
 * فتُكتب ساعةَ يُعثر على السابق (‎CustomerPayments::repeated‎)، ويقرؤها الاستثناء.
 */
import { CollectionLooksRepeated } from '../../invoices/generated/classes/CollectionLooksRepeated.js'
import { CustomerPayments } from '../../invoices/generated/classes/CustomerPayments.js'
import { User } from '../../invoices/generated/classes/User.js'
import { F, R } from './runtime.js'

const TEXT =
  'سُجّل قبل قليل تحصيلٌ مطابق: :n الساعة :time بيد :who — بالمبلغ والوسيلة نفسيهما. لم يُكتب شيء. إن كان هذا تحصيلًا جديدًا فاختر «هذا تحصيل جديد».'
const said = new WeakMap<object, string>()
const repeated = CustomerPayments.repeated as (payment: any, signature: any) => Promise<any>
CustomerPayments.repeated = async (payment: any, signature: any): Promise<any> => {
  const earlier = await repeated.call(CustomerPayments, payment, signature)
  if (!earlier) return earlier
  const by = R.prop(earlier, 'created_by')
  const name = R.t(by) ? await User.query().whereKey(by).value('name') : null
  const time = R.call(R.prop(earlier, 'created_at'), 'format', ['H:i'])
  said.set(earlier, F.__(TEXT, R.m(['n', R.prop(earlier, 'number')], ['time', time], ['who', name ?? F.__('مستخدم')])))
  return earlier
}
CollectionLooksRepeated.say = (earlier: any): string => said.get(earlier)!
