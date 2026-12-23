/** C14 — Demo::categories وCategoryName::display */
import { lexicon } from '../../reports/lexicon.js'
import type { Ctx } from '../../settings/http.js'
import { T5C } from '../../t5/validate.js'
import { all, pool } from './db.js'

export function categoryLabel(locale: string, name: string, en: string | null): string {
  if (locale !== 'en') return name
  const arabicOnly = en !== null && /\p{Script=Arabic}/u.test(en) && !/[A-Za-z]/.test(en)
  if (en !== null && en.trim() !== '' && !arabicOnly) return en
  return lexicon(name) ?? name
}
const COLORS = T5C.CATEGORY_COLORS as Record<string, string>
export async function categories(c: Ctx) {
  const rows = await all(pool(c), 'select c.*, (select count(*) from products p where p.category_id = c.id and p.deleted_at is null) as n from categories c where c.business_id = $1 order by c.id', [c.bid])
  return rows.map((r) => ({
    id: Number(r.id), name: r.name, name_en: r.name_en,
    label: categoryLabel(c.locale, r.name, r.name_en),
    products: Number(r.n), icon: r.icon,
    color: r.color?.startsWith('#') ? r.color : (COLORS[r.color ?? ''] ?? COLORS.primary),
  }))
}
