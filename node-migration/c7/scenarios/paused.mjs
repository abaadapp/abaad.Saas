// C7 — تسوياتُ Paymob موقوفةٌ من المنصّة (PAYMOB_SETTLEMENTS_PAUSED): كلُّ ما يسجّلها يُردّ ولا يُكتب شيء، والإلغاءُ والتراجعُ يبقيان. يشغّله c7/policies.mjs وحدَه
import worlds from './paymob_worlds.mjs'
import base from './paymob.mjs'
const names = ['paymob/تسوية/طلبان', 'paymob/مسوّدة/كاملة', 'paymob/قديم/تحديد', 'paymob/عالَم/مسوّدة/المنتظرُ-إلى-آخر-اليوم', 'paymob/عالَم/مسوّدة/بنكان', 'paymob/عالَم/مسوّدة/رقمُها-يُجمع-من-جديد', 'paymob/عالَم/معلّقة/إعادةٌ-وقد-تبدّلت', 'paymob/عالَم/قديم/لحظةُ-الدفع-لحظتُه', 'paymob/عالَم/أين-مالُها']
export default [...base, ...worlds].filter((s) => names.includes(s.name)).map((s) => ({ ...s, name: 'paused/' + s.name }))
