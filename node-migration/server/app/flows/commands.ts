/** أتمتةُ أحداث واتساب — أمرُ المجدول: كلَّ دقيقةٍ ما حدث وما حلّ وقتُه، و‎--templates‎ كلَّ ساعةٍ حالُ ما تحت المراجعة، وما أُرسل ولم يظهر في محادثة صاحبه */
import { command, type Def, OK } from '../console/define.js'
import { withEngine } from './engine.js'
import { refreshWaiting } from './flows.js'
import { showUnseen, sweep, waiting } from './run.js'

export const COMMANDS: Def[] = [command({
  name: 'whatsapp:run-flows', description: 'Send the WhatsApp messages that merchants attached to events of their shop',
  options: [{ name: 'templates', description: 'Ask Meta about templates still under review instead of sending' }],
  run: async (x, input) => {
    if (!(await waiting(x))) return OK
    if (input.flag('templates')) { await showUnseen(x); x.info(`templates: ${await withEngine(x.locale, (e) => refreshWaiting(x, e), x)}`); return OK }
    const { found, sent } = await sweep(x); x.info(`flows: ${found} events, ${sent} sent`)
    return OK
  },
})]
