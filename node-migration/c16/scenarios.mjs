// C16 — سيناريوهاتُ الإشعارات والصندوق والتكاملات. كلُّ واحدٍ: خطواتٌ على Laravel ثمّ على Node من لقطةٍ واحدة (runner.mjs).
import hooks from './scenarios_hooks.mjs'
import panel from './scenarios_panel.mjs'
import orders from './scenarios_orders.mjs'
import races from './scenarios_race.mjs'
import more from './scenarios_more.mjs'
import dup from './scenarios_dup.mjs'
import platform from './scenarios_platform.mjs'
import commands from './scenarios_commands.mjs'
import channels from './scenarios_channels.mjs'
import tenant from './scenarios_tenant.mjs'
// يدخلون قبل لقطة الأساس وإلّا مُحيت جلساتُهم عند أوّل استعادة
const ALWAYS = ['admin_a', 'admin_b', 'admin_c', 'admin_d', 'admin_e', 'c16_integ', 'visitor', 'support:admin_a', 'super', 'psales']
export const actorsOf = (defs) => [...new Set(ALWAYS.concat(defs.flatMap((d) => [d.as, ...d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as)]).filter(Boolean)))]
export default (id) => [...hooks(id), ...panel(id), ...(id.jobs ? orders(id) : []), ...races(id), ...(id.jobs ? [...more(id), ...dup(id)] : []), ...tenant(id), ...platform(id), ...(id.jobs ? commands(id) : []), ...channels(id)]
