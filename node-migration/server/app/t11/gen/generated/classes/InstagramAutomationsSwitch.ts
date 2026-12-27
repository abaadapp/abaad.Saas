// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { R, F, DB } from '../../runtime/index.js'

export class InstagramAutomationsSwitch extends ChannelAutomationsSwitch {
  static fqcn = "App\\Support\\InstagramAutomationsSwitch"
  static get KEY(): any { return R.once(this, 'KEY', () => "instagram_automations") }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "instagram_automations_pilot") }
  static get NAME(): any { return R.once(this, 'NAME', () => "أتمتة إنستقرام") }

  static async mode(): Promise<any> {

return (R.t((await InstagramAutomationsSwitch.separate())) ? (await super.mode()) : (await ChannelAutomationsSwitch.mode()));
  }

  static async pilot(): Promise<any> {

return (R.t((await InstagramAutomationsSwitch.separate())) ? (await super.pilot()) : (await ChannelAutomationsSwitch.pilot()));
  }

  static async separate(): Promise<any> {
let $e: any; 
try {
return ((await InstagramAutomationsSwitch.row(InstagramAutomationsSwitch.KEY)) != null);
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return false;
}
}
  }

  static async setForWhatsApp($mode: any, $pilot: any = ""): Promise<any> {
$mode = R.s($mode); $pilot = R.s($pilot); 
return (await DB.transaction((async () => { let $was: any, $r: any; (await ChannelAutomationsSwitch.lockedRow(ChannelAutomationsSwitch.KEY));
$was = R.l((await InstagramAutomationsSwitch.separate()), (await InstagramAutomationsSwitch.mode()), (await InstagramAutomationsSwitch.pilot()));
$r = (await ChannelAutomationsSwitch.set($mode, $pilot));
if (((R.t(R.at($r, "ok")) && R.t(R.at($r, "changed"))) && !R.t(R.at($was, 0)))) {
(await InstagramAutomationsSwitch.write((await InstagramAutomationsSwitch.lockedRow(InstagramAutomationsSwitch.KEY)), InstagramAutomationsSwitch.KEY, R.at($was, 1)));
(await InstagramAutomationsSwitch.write((await InstagramAutomationsSwitch.lockedRow(InstagramAutomationsSwitch.PILOT_KEY)), InstagramAutomationsSwitch.PILOT_KEY, F.implode(",", R.at($was, 2))));
}
return $r; })));
  }

  static async settled(): Promise<any> {

return (await InstagramAutomationsSwitch.separate());
  }

  static async state(): Promise<any> {

return R.add((await super.state()), R.m(["follows", !R.t((await InstagramAutomationsSwitch.separate()))]));
  }
}
R.register(InstagramAutomationsSwitch)
