// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SalesChannel {
  static fqcn = "App\\Support\\SalesChannel"
  static get WEBSITE(): any { return R.once(this, 'WEBSITE', () => "website") }
  static get POS(): any { return R.once(this, 'POS', () => "pos") }
  static get UNKNOWN(): any { return R.once(this, 'UNKNOWN', () => "unknown") }

  static scope($q: any, $channel: any): any {
if ($channel != null) $channel = R.s($channel); 
if ((($channel == null) || ($channel === ""))) {
return $q;
}
return (R.same($channel, SalesChannel.UNKNOWN) ? R.call($q, "whereNull", ["channel"]) : R.call($q, "where", ["channel", $channel]));
  }
}
R.register(SalesChannel)
