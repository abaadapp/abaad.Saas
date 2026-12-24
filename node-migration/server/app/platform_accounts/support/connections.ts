/** C12 — Google كما تعرضه صفحةُ الشركة: PageController::googleView. (واتساب: support/whatsapp.ts) */
import { K } from '../constants.js'
import { env } from '../../console/ctx.js'
import { filled, iso, trim, type P, type Row } from './ctx.js'
import { decryptString } from './crypt.js'
const G = K.GoogleBusiness

export async function googleView(x: P, b: Row) {
  const branches = await x.column('select id from branches where business_id = $1 and deleted_at is null', [b.id]), shop = new Map((await x.q(`select key, value from settings where business_id = $1 and key in ('google_api_key', 'google_enabled')`, [b.id])).map((r) => [r.key, r.value]))
  const count = async (where: string) => Number(await x.value(`select count(*) from branch_google_places where ${where} and branch_id = any($1)`, [branches])), key = ownKey(shop.get('google_api_key')), chosen = trim(shop.get('google_enabled') ?? '')
  const a = await x.one('select * from google_business_accounts where business_id = $1 limit 1', [b.id]), token = a !== null && filled(a.refresh_token) && filled(decryptString(a.refresh_token)), live = a !== null && a.revoked_at === null && token, reconnect = a !== null && a.revoked_at === null && !token, locations = await count('gbp_location is not null')
  const configured = ['CLIENT_ID', 'CLIENT_SECRET', 'REDIRECT'].every((k) => filled(env('GOOGLE_BUSINESS_' + k, '')))
  return {
    maps: { hasKey: key !== null, enabled: chosen === '' ? key !== null : chosen === '1', linkedBranches: await count('unlinked_at is null'), branches: branches.length },
    business: {
      configured, state: !configured ? G.UNAVAILABLE : reconnect ? G.RECONNECT : !live ? G.OFF : a!.api_blocked_at !== null ? G.API_BLOCKED : locations === 0 ? G.LINK_BRANCHES : G.READY,
      connected: live, reconnect, apiBlocked: (a?.api_blocked_at ?? null) !== null, locations, syncedAt: iso(a?.synced_at ?? null), error: filled(a?.last_error ?? null) || (await count('gbp_sync_error is not null')) > 0,
    },
  }
}
function ownKey(stored: string | null | undefined): string | null {
  if (trim(stored) === '') return null
  try { const key = trim(decryptString(trim(stored))); return key === '' ? null : key } catch { return null }
}
