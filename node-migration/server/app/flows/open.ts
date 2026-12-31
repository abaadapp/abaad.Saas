/** أتمتةُ أحداث واتساب — أفُتحت لهذا المتجر؟ قراءةُ مفتاحها (WhatsAppFlowsSwitch) لمن لا يحمل أصنافَ واتساب. لا تمسّ جداولَها */
import { rows } from '../website/base.js'

export async function flowsOpen(bid: number): Promise<boolean> {
  const got = await rows("select distinct on (key) key, value from settings where business_id is null and key in ('whatsapp_flows', 'whatsapp_flows_pilot') order by key, id desc")
  const of = (k: string) => String(got.find((r) => r.key === k)?.value ?? '')
  return of('whatsapp_flows') === 'all' || (of('whatsapp_flows') === 'pilot' && of('whatsapp_flows_pilot').split(/[\s,،]+/u).some((v) => /^\d+$/.test(v) && Number(v) === bid && bid > 0))
}
