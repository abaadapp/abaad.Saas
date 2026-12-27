// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramWebhooks } from './InstagramWebhooks.js'
import { R, Command } from '../../runtime/index.js'

export class RefreshInstagramTokens extends Command {
  static fqcn = "App\\Console\\Commands\\RefreshInstagramTokens"
  signature: any = "instagram:refresh-tokens"
  description: any = "Prune old raw Instagram webhook events and forget old reply recipients"

  async handle(): Promise<any> {
let $pruned: any, $forgotten: any; 
$pruned = (await InstagramWebhooks.prune());
$forgotten = (await InstagramWebhooks.forgetOldRuns());
this.info(("" + "pruned=" + R.s($pruned) + " forgotten=" + R.s($forgotten)));
return RefreshInstagramTokens.SUCCESS;
  }
}
R.register(RefreshInstagramTokens)
