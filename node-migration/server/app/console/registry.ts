import type { Def } from './define.js'
import subscriptionsExpire from './commands/subscriptions_expire.js'
import paymentLinksExpire from './commands/payment_links_expire.js'
import cachePruneExpired from './commands/cache_prune_expired.js'
import queuePruneFailed from './commands/queue_prune_failed.js'

export const COMMANDS: Def[] = [subscriptionsExpire, paymentLinksExpire, cachePruneExpired, queuePruneFailed]
