/* eslint-disable */
// أتمتةُ أحداث واتساب — لمن تُفتح: مغلقةٌ، أو لمتاجر تجربةٍ بأرقامها، أو للجميع. في Node وحده
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { R } from '../../runtime/index.js'

export class WhatsAppFlowsSwitch extends ChannelAutomationsSwitch {
  static fqcn = "App\\Support\\WhatsAppFlowsSwitch"
  static get KEY(): any { return "whatsapp_flows" }
  static get PILOT_KEY(): any { return "whatsapp_flows_pilot" }
  static get NAME(): any { return "أتمتة أحداث واتساب" }
}
R.register(WhatsAppFlowsSwitch)
