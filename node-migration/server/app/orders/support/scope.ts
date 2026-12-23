/** C8 — app/Support/PreparationScope.php: ما يراه الموظّفُ من الفروع في لوحة التجهيز، وUser::worksAt */
import { sql, when, NONE, type Frag } from '../../reports/sql.js'
import type { Ctx } from '../../settings/http.js'
import * as P from '../../settings/permissions.js'
import { all, column, exists, scalar } from '../../settings/rows.js'

export type BranchName = { id: number; name: string }
export type Scope = {
  /** null: كلُّ الفروع. والفارغةُ من قُيّد بفرعٍ زال: لا شيء */
  allowed: number[] | null
  chosen: number | null
}
const assigned = async (c: Ctx, bid: number | null): Promise<number[]> =>
  (
    await column(
      `select b.id from branches b join branch_user u on u.branch_id = b.id
        where u.user_id = $1 and ($2::bigint is null or b.business_id = $2) order by b.id`,
      [c.user.id, bid]
    )
  ).map(Number)
export async function scopeOf(c: Ctx): Promise<Scope> {
  const everywhere: Scope = { allowed: null, chosen: null }
  if (P.isOwner(c.user) || !(await assigned(c, null)).length) return everywhere
  const allowed = await assigned(c, c.bid)
  const beyond = await exists(
    'select 1 from branches where business_id = $1 and not (id = any($2::bigint[])) limit 1',
    [c.bid, allowed]
  )
  return allowed.length && !beyond ? everywhere : { allowed, chosen: null }
}
export async function branchesOf(c: Ctx, scope: Scope): Promise<BranchName[]> {
  const rows = await all(
    `select id::int as id, name from branches where business_id = $1 and deleted_at is null
      and ($2::bigint[] is null or id = any($2)) order by id`,
    [c.bid, scope.allowed]
  )
  return rows as BranchName[]
}
export function choose(scope: Scope, mine: BranchName[], branch: unknown): Scope {
  const id = typeof branch === 'string' && /^\d+$/.test(branch) ? Number(branch) : 0
  return mine.some((b) => b.id === id) ? { ...scope, chosen: id } : scope
}
export async function limits(c: Ctx, scope: Scope, mine: BranchName[]): Promise<string[] | null> {
  if (scope.allowed === null) return null
  const n = await scalar(
    'select count(*)::int from branches where business_id = $1 and deleted_at is null',
    [c.bid]
  )
  return n > mine.length ? mine.map((b) => b.name) : null
}
/** شرطُ الفرع على استعلامٍ فيه ‎branch_id‎ */
export const inScope = (scope: Scope): Frag =>
  sql`${scope.allowed === null ? NONE : sql` and branch_id = any(${scope.allowed}::bigint[])`}${when(
    scope.chosen !== null,
    () => sql` and branch_id = ${scope.chosen}`
  )}`

/** User::worksAt — من لم يُقيَّد أصلًا يعمل في كلّ فرع، ومن قُيّد بفرعٍ حُذف لا يعمل في سواه */
export async function worksAt(c: Ctx, branchId: number): Promise<boolean> {
  const live = await exists(
    'select 1 from branches where id = $1 and business_id = $2 and deleted_at is null',
    [branchId, c.bid]
  )
  if (!live) return false
  const mine = await assigned(c, null)
  return mine.length === 0 || mine.includes(branchId)
}
export const restricted = async (c: Ctx): Promise<boolean> => (await assigned(c, null)).length > 0
