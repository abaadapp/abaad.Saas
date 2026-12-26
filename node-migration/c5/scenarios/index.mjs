import small from './small.mjs'
import till from './till.mjs'
import orders from './orders.mjs'
import sale from './sale.mjs'
import edit from './edit.mjs'
import lock from './lock.mjs'
import paper from './paper.mjs'
import guards from './guards.mjs'
import gaps from './gaps.mjs'
import gaps2 from './gaps2.mjs'
import gaps3 from './gaps3.mjs'
import gaps4 from './gaps4.mjs'
import gaps5 from './gaps5.mjs'
import gaps6 from './gaps6.mjs'
import gaps7 from './gaps7.mjs'
import notice from './notice.mjs'
const ALL = [small, till, orders, sale, edit, lock, paper, guards, gaps, gaps2, gaps3, gaps4, gaps5, gaps6, gaps7, notice]
export default (id) => ALL.flatMap((f) => f(id))
export const actorsOf = (defs) => [...new Set(defs.flatMap((d) => [d.as, ...d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)]).filter(Boolean))]
