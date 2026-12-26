/** App\Support\IssuedPassword — كلمةُ موظّفٍ وُلِّدت: تُومَض معمّاةً بمفتاح التطبيق، وتُفتح عند العرض وحدَه. الصفُّ واحدٌ بين النظامين */
import { decryptString, encryptString } from '../platform_accounts/support/crypt.js'

export const flashIssued = (password: string) => ({ issued_password: encryptString(password) })
/** ما لا يُفتح (مفتاحٌ تبدّل بين الطلبين) لا يُعرض: تُولَّد كلمةٌ أخرى */
export function openIssued(sealed: unknown): string | null {
  if (typeof sealed !== 'string') return null
  try {
    return decryptString(sealed)
  } catch {
    return null
  }
}
