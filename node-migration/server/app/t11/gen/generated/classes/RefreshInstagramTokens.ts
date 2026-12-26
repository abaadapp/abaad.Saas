// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramWebhooks } from './InstagramWebhooks.js'
import { R, Command } from '../../runtime/index.js'

export class RefreshInstagramTokens extends Command {
  static fqcn = "App\\Console\\Commands\\RefreshInstagramTokens"
  signature: any = "instagram:refresh-tokens"
  description: any = "Prune old raw Instagram webhook events"

  async handle(): Promise<any> {
let $pruned: any; 
$pruned = (await InstagramWebhooks.prune());
this.info(("" + "pruned=" + R.s($pruned)));
return RefreshInstagramTokens.SUCCESS;
  }
}
R.register(RefreshInstagramTokens)
