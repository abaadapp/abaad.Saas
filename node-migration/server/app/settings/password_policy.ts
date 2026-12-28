/** PasswordPolicy — من يغيّر كلمة مرور من، بقرار المالك: مديرُ المنصّة، وصاحبُ النشاط لنفسه ولموظفي نشاطه. ولا استعادةَ ببريد */
import { mailConfigured } from '../shell/mail.js'
import * as P from './permissions.js'

/** config('auth.recovery_by_mail'): مقفلةٌ في الكود لا في ملفّ البيئة، كما في Laravel */
const RECOVERY_BY_MAIL: boolean = false
export const recoveryOpen = (): boolean => RECOVERY_BY_MAIL && mailConfigured()

type Staff = { id: number | string; business_id: number | string | null } & Record<string, any>
export const changesOwn = (u: P.User): boolean => u.role === 'super_admin' || P.isOwner(u)
/** موظّفٌ من متجره، لا هو ولا شريكٌ مثلُه */
export const resets = (actor: P.User, e: Staff): boolean =>
  P.isOwner(actor) &&
  actor.business_id !== null &&
  Number(actor.business_id) === Number(e.business_id) &&
  Number(actor.id) !== Number(e.id) &&
  !P.isOwner(e as unknown as P.User)
/** الكلمةُ الأولى لموظفٍ جديد */
export const issuesFirst = (actor: P.User): boolean => P.isOwner(actor)
export const setsInForm = (actor: P.User, e: Staff): boolean =>
  resets(actor, e) || (P.isOwner(actor) && Number(actor.id) === Number(e.id))
export const REFUSAL = 'كلمةُ المرور يعيد تعيينها صاحبُ النشاط أو إدارة أبعاد وحدهما.'
