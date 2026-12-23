// C16 — سيناريوهاتُ الإشعارات والصندوق والتكاملات. كلُّ واحدٍ: خطواتٌ على Laravel ثمّ على Node من لقطةٍ واحدة (runner.mjs).
import hooks from './scenarios_hooks.mjs'
import panel from './scenarios_panel.mjs'
export const actorsOf = (defs) => [...new Set(defs.flatMap((d) => [d.as, ...d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)]).filter(Boolean))]
export default (id) => [...hooks(id), ...panel(id)]
