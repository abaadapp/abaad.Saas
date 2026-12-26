// C14 — سيناريوهات الكتابة (تصريحيّة). `as` الفاعل؛ `before` جملٌ تُهيّئ الحال على الجانبين؛ `expect` حالاتُ Laravel.
import boutiques from './scenarios/boutiques.mjs'
import catalog from './scenarios/catalog.mjs'
import composition from './scenarios/composition.mjs'
import images from './scenarios/images.mjs'
import uploads from './scenarios/uploads.mjs'
import imports from './scenarios/import.mjs'
import products from './scenarios/products.mjs'
import rounding from './scenarios/rounding.mjs'
import accrual from './scenarios/accrual.mjs'
import supply from './scenarios/supply.mjs'
import shop5 from './scenarios/shop5.mjs'
import seasons from './scenarios/seasons.mjs'

export default function (id) {
  const S = []
  const add = (name, as, steps, more = {}) => S.push({ name, as, steps: [steps].flat(), ...more })
  const step = (method) => (path, body, more) => ({ method, path, ...(body === undefined ? {} : { body }), ...more })
  const h = {
    id, add,
    get: step('GET'), post: step('POST'), put: step('PUT'), patch: step('PATCH'), del: step('DELETE'),
    P: '/admin/products', en: "update users set locale = 'en'", json: { headers: { Accept: 'application/json' } },
  }
  for (const part of [catalog, composition, products, images, uploads, seasons, imports, boutiques, shop5, rounding, supply, accrual]) part(h)
  return S
}
/** كلُّ فاعلٍ يرد في السيناريوهات: يُدخَل قبل اللقطة */
export const actorsOf = (list) => [...new Set(list.flatMap((d) => [d.as, ...d.steps.flatMap((x) => x.parallel ?? [x]).map((x) => x.as)]).filter(Boolean))]
