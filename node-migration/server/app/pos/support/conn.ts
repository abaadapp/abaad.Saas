/**
 * C5 — اتّصالُ الطلب. ما دام الطلبُ يمسك اتّصالًا (working) فكلُّ قراءاته عليه: طلبٌ في معاملةٍ ينتظر اتّصالًا ثانيًا من المجمع، ومعه مثلُه بعدد المجمع،
 * ينتظر بعضُهم بعضًا إلى الأبد. وتَرى القراءةُ كذلك ما كتبته معاملتُه، كما في Laravel (اتّصالٌ واحد لكلّ طلب).
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import type { PoolClient } from 'pg'
import type { Queryable } from '../../settings/business.js'
import * as R from '../../settings/rows.js'
import { db } from '../../t4/env.js'

export const holding = new AsyncLocalStorage<PoolClient>()
/** اتّصالُ الطلب إن كان يمسك واحدًا، وإلّا المجمع */
export const conn = { query: (sql: any, params?: any[]) => (holding.getStore() ?? db).query(sql, params) } as unknown as Queryable & typeof db
type Params = unknown[]
export const all = (sql: string, p: Params = []) => R.all(sql, p, conn)
export const first = (sql: string, p: Params = []) => R.first(sql, p, conn)
export const scalar = (sql: string, p: Params = []) => R.scalar(sql, p, conn)
export const column = (sql: string, p: Params = []) => R.column(sql, p, conn)
export const exists = (sql: string, p: Params = []) => R.exists(sql, p, conn)
