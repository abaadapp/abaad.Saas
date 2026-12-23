import small from './small.mjs'
import till from './till.mjs'
import orders from './orders.mjs'
import sale from './sale.mjs'
import edit from './edit.mjs'
import lock from './lock.mjs'
const ALL = [small, till, orders, sale, edit, lock]
export default (id) => ALL.flatMap((f) => f(id))
export const actorsOf = (defs) => [...new Set(defs.flatMap((d) => [d.as, ...d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)]).filter(Boolean))]
