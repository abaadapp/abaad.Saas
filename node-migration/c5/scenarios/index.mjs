import small from './small.mjs'
const ALL = [small]
export default (id) => ALL.flatMap((f) => f(id))
export const actorsOf = (defs) => [...new Set(defs.flatMap((d) => [d.as, ...d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)]).filter(Boolean))]
