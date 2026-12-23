import small from './small.mjs'
import till from './till.mjs'
import orders from './orders.mjs'
import sale from './sale.mjs'
const ALL = [small, till, orders, sale]
export default (id) => ALL.flatMap((f) => f(id))
export const actorsOf = (defs) => [...new Set(defs.flatMap((d) => [d.as, ...d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)]).filter(Boolean))]
