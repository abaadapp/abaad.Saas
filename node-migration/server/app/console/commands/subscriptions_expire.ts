import { command, OK } from '../define.js'
import { now, parse } from '../clock.js'
import { activity } from '../support/activity.js'
import { chunkById } from '../support/eloquent.js'

/** Tenancy::expired — اليومُ الأخير كلُّه داخلَ الاشتراك */
export const expired = (endsAt: string | null): boolean => endsAt !== null && parse(endsAt).endOf('day') < now()

/** ExpireSubscriptions — يقلب «نشط» المنتهيَ إلى «منتهي» ويقيّده في السجلّ */
export default command({
  name: 'subscriptions:expire',
  description: 'قلبُ الشركات المنتهية اشتراكاتها إلى حالة «منتهي»',
  options: [{ name: 'dry', description: 'اعرض ولا تكتب' }],
  async run(x, input) {
    const dry = input.flag('dry')
    let flipped = 0
    await chunkById(x, 'businesses', `ends_at is not null and status = 'نشط'`, [], 200, async (b) => {
      if (!expired(b.ends_at)) return
      x.line(`  ${b.name} — انتهى في ${b.ends_at}`)
      flipped++
      if (dry) return
      await x.update('businesses', b, { status: 'منتهي' })
      await activity(x, 'status', 'انتهى اشتراك: ' + b.name, { business_id: null, subject_id: Number(b.id) })
    })
    x.info(dry ? `${flipped} شركة ستُقلب إلى «منتهي».` : `${flipped} شركة قُلبت إلى «منتهي».`)
    return OK
  },
})
