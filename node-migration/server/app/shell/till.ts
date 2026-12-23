/** C10 — من TillTicket: بصمةُ جلسةٍ في تذاكر الصندوق، وإلغاءُ ما أُصدر لمستخدمٍ أو من جلسة */
import { createHmac } from 'node:crypto'
import { NOW } from '../settings/activity.js'
import type { Queryable } from '../settings/business.js'
import { appKeyRaw, db } from '../t4/env.js'

const key = () => createHmac('sha256', appKeyRaw).update('abaad-till-ticket').digest()
export const sessionHash = (id: string): string =>
  createHmac('sha256', key()).update(id).digest('hex')
const revoke = (where: string) =>
  `update pos_till_tickets set revoked_at = ${NOW}, revoked_reason = $2, updated_at = ${NOW} where revoked_at is null and ${where}`
export const revokeTickets = (userId: number, reason: string, on: Queryable = db) =>
  on.query(revoke('(user_id = $1 or cashier_id = $1)'), [userId, reason])
export const revokeSessionTickets = (sessionId: string, reason: string) =>
  db.query(revoke('session_hash = $1'), [sessionHash(sessionId), reason])
