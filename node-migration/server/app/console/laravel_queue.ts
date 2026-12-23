/**
 * C3 — توافقُ جدول `jobs` مع Laravel: يُنتج Node صفًّا يعالجه `php artisan queue:work` كما لو أدرجه Laravel، ويقرأ Node ما أدرجه Laravel.
 * الاستعمال والحدود: docs/QUEUE-COMPAT-HOWTO.md. لا عاملَ هنا ولا تشغيل: إدراجٌ وقراءةٌ وحسب.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { appKey } from '../t4/env.js'
import { cachePrefix, env } from './ctx.js'
import { now, unix } from './clock.js'
import { PhpObject, serialize, unserialize } from './php_serialize.js'

/** أيُّ اتّصالٍ بـpg (Pool أو PoolClient) */
export type Querier = { query: (text: string, values?: any[]) => Promise<{ rows: any[]; rowCount?: number | null }> }
export type Job = {
  /** ما يُكتب في displayName: صنفُ المهمّة، أو صنفُ البريد */
  name: string
  command: PhpObject
  tries: number | null; backoff: number[] | number | null; timeout: number | null
  queue?: string | null
  /** ShouldBeUnique: لا تُدرَج ثانيةً ما دام القفلُ قائمًا */
  unique?: { id: string; seconds: number }
  /** ShouldBeEncrypted */
  encrypted?: boolean
}

// ── المهامّ التي لا تخصّ واتساب وإنستقرام ──
/** خصائصُ Queueable التي تُكتب بعد خصائص الصنف وحين تخالف افتراضها فقط (SerializesModels::__serialize) */
const queueable = (cls: string, own: [string, unknown][], o: { queue?: string | null; delay?: number | null; afterCommit?: boolean }) =>
  new PhpObject(cls, [...own, ...(o.queue ? [['queue', o.queue] as [string, unknown]] : []), ...(o.delay !== undefined && o.delay !== null ? [['delay', o.delay] as [string, unknown]] : []), ...(o.afterCommit ? [['afterCommit', true] as [string, unknown]] : [])])
type Extra = { queue?: string | null; delay?: number | null }

export const buildBusinessArchive = (archiveId: number, o: Extra = {}): Job => ({
  name: 'App\\Jobs\\BuildBusinessArchive', command: queueable('App\\Jobs\\BuildBusinessArchive', [['archiveId', archiveId]], { ...o, afterCommit: true }),
  tries: 2, backoff: [120], timeout: 3600, queue: o.queue, unique: { id: 'archive:' + archiveId, seconds: 3900 },
})
export const purgeBusiness = (runId: number, o: Extra = {}): Job => ({
  name: 'App\\Jobs\\PurgeBusiness', command: queueable('App\\Jobs\\PurgeBusiness', [['runId', runId]], { ...o, afterCommit: true }),
  tries: 1, backoff: null, timeout: 3600, queue: o.queue, unique: { id: 'purge:' + runId, seconds: 3900 },
})
/** ModelIdentifier — ما يحمله الصفّ عن نموذج: صنفُه ومعرّفُه والعلاقاتُ المحمَّلة ساعةَ الإدراج (يعيد العاملُ تحميلها) */
export const modelIdentifier = (cls: string, id: number, relations: string[] = []) =>
  new PhpObject('Illuminate\\Contracts\\Database\\ModelIdentifier', [['class', cls], ['id', id], ['relations', relations], ['connection', env('DB_CONNECTION', 'pgsql')], ['collectionClass', null]])

const BUS: [string, unknown][] = [['messageGroup', null], ['deduplicator', null], ['debounceOwner', '']]
const TAIL: [string, unknown][] = [['middleware', []], ['chained', []], ['chainConnection', null], ['chainQueue', null], ['chainCatchCallbacks', null]]
const people = (to: string | string[]) => [to].flat().map((address) => ({ name: null, address }))
/** SendQueuedMailable — غلافُ البريد المصطفّ */
function mail(mailable: PhpObject, o: { tries?: number | null; backoff?: number[] | null; encrypted?: boolean; afterCommit?: boolean }): Job {
  return {
    name: mailable.cls, tries: o.tries ?? null, backoff: o.backoff ?? null, timeout: null, encrypted: o.encrypted,
    command: new PhpObject('Illuminate\\Mail\\SendQueuedMailable', [['mailable', mailable], ['tries', o.tries ?? null], ['timeout', null], ['maxExceptions', null], ['shouldBeEncrypted', o.encrypted ?? false],
      ['job', null], ['connection', null], ['queue', null], ...BUS, ['delay', null], ['afterCommit', o.afterCommit ? true : null], ...TAIL]),
  }
}
const mailer = () => env('MAIL_MAILER', 'log')
/** Mail::to($to)->send(new NewOrderMail($order)) — العلاقاتُ هي المحمَّلةُ على الطلب ساعةَ الإرسال */
export const newOrderMail = (to: string | string[], orderId: number, o: { relations?: string[]; locale?: string | null } = {}): Job =>
  mail(new PhpObject('App\\Mail\\NewOrderMail', [['order', modelIdentifier('App\\Models\\Order', orderId, o.relations)], ...(o.locale ? [['locale', o.locale] as [string, unknown]] : []), ['to', people(to)], ['mailer', mailer()]]), {})
/** Mail::to($to)->queue(new WebsiteLeadMail($leadId, $inquiry)) — مشفَّرةٌ لأنّ فيها بيانات زائر */
export const websiteLeadMail = (to: string | string[], leadId: number, inquiry: Record<string, unknown>, o: { locale?: string | null } = {}): Job =>
  mail(new PhpObject('App\\Mail\\WebsiteLeadMail', [['locale', o.locale ?? null], ['from', []], ['to', people(to)], ['cc', []], ['bcc', []], ['replyTo', []], ['subject', null], ['markdown', null], ['\0*\0html', null], ['view', null], ['textView', null],
    ['viewData', []], ['attachments', []], ['rawAttachments', []], ['diskAttachments', []], ['\0*\0tags', []], ['\0*\0metadata', []], ['callbacks', []], ['theme', null], ['mailer', mailer()], ['\0*\0assertionableRenderStrings', null], ['tries', 3],
    ['leadId', leadId], ['inquiry', inquiry], ['connection', null], ['queue', null], ...BUS, ['delay', null], ['afterCommit', null], ...TAIL]), { tries: 3, backoff: [60, 300], encrypted: true, afterCommit: true })

// ── الحمولة ──
/** json_encode(…, JSON_UNESCAPED_UNICODE): الشرطةُ المائلة تُهرَّب، وفاصلا السطر U+2028/2029 يُهرَّبان */
const json = (v: unknown) => JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16))
export const uniqueKey = (j: Job) => `laravel_unique_job:${j.command.cls}:${j.unique!.id}`

/** Queue::createPayload — بترتيب المفاتيح نفسه */
export function payload(j: Job, o: { uuid?: string; delay?: number | null } = {}): string {
  const plain = serialize(j.command)
  return json({
    uuid: o.uuid ?? randomUUID(), displayName: j.name, job: 'Illuminate\\Queue\\CallQueuedHandler@call', maxTries: j.tries, maxExceptions: null, failOnTimeout: false,
    backoff: j.backoff === null ? null : [j.backoff].flat().join(','), timeout: j.timeout, retryUntil: null, deleteWhenMissingModels: false,
    data: { commandName: j.command.cls, command: j.encrypted ? encrypt(serialize(plain)) : plain, batchId: null },
    createdAt: unix(),
    // Context الخفيّ: منه يعرف عاملُ Laravel أيَّ قفلٍ يحرّر إن ضاع النموذج
    ...(j.unique ? { 'illuminate:log:context': { data: [], hidden: { laravel_unique_job_cache_store: serialize(env('CACHE_STORE', 'database')), laravel_unique_job_key: serialize(uniqueKey(j)) } } } : {}),
    delay: o.delay ?? null,
  })
}

/** Cache::lock على مخزن القاعدة (DatabaseLock::acquire): يُؤخذ إن لم يكن، أو انتهى */
export async function acquireLock(q: Querier, key: string, seconds: number, owner = randomBytes(12).toString('base64url')): Promise<string | null> {
  const at = unix(now())
  const r = await q.query(`insert into cache_locks as l (key, owner, expiration) values ($1, $2, $3) on conflict (key) do update set owner = excluded.owner, expiration = excluded.expiration where l.owner = excluded.owner or l.expiration <= $4 returning owner`,
    [cachePrefix() + key, owner, at + (seconds > 0 ? seconds : 86400), at])
  if (randomInt(100) < 2) await q.query('delete from cache_locks where expiration <= $1', [at]) // قرعةُ Laravel نفسُها [2, 100]: كنسُ المنتهي
  return r.rows.length ? owner : null
}
export const releaseLock = async (q: Querier, key: string, owner?: string) => void (await q.query(`delete from cache_locks where key = $1${owner === undefined ? '' : ' and owner = $2'}`, owner === undefined ? [cachePrefix() + key] : [cachePrefix() + key, owner]))

/**
 * يُدرج المهمّة ويعيد معرّفَ صفّها، أو null إن كانت فريدةً ومثلُها ينتظر.
 * يُنادى **بعد** تثبيت معاملة الطلب إن كانت المهمّة afterCommit عند Laravel (كلُّ ما هنا كذلك إلّا NewOrderMail)، فلا يرى العاملُ صفًّا قبل ما يصفه.
 */
export async function push(q: Querier, j: Job, o: { delay?: number | null; uuid?: string } = {}): Promise<number | null> {
  if (j.unique && (await acquireLock(q, uniqueKey(j), j.unique.seconds)) === null) return null
  const delay = o.delay ?? j.command.get('delay') ?? null
  const at = unix()
  const r = await q.query('insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) values ($1, 0, null, $2, $3, $4) returning id', [j.queue || env('DB_QUEUE', 'default'), at + Math.max(0, delay ?? 0), at, payload(j, { uuid: o.uuid, delay })])
  return Number(r.rows[0].id)
}

// ── القراءة ──
export type Parsed = { uuid: string; name: string; maxTries: number | null; backoff: number[] | null; timeout: number | null; delay: number | null; createdAt: number; encrypted: boolean; command: PhpObject; uniqueKey: string | null; raw: Record<string, any> }
/** صفٌّ أدرجه Laravel (أو Node) → وصفُه. يرمي على المشوَّه ولا يُنشئ شيئًا */
export function parsePayload(text: string): Parsed {
  const p = JSON.parse(text); const c = String(p?.data?.command ?? '')
  const encrypted = !c.startsWith('O:')
  const command = unserialize(encrypted ? unserialize(decrypt(c)) : c)
  if (!(command instanceof PhpObject)) throw new Error('Unable to extract job payload.')
  const hidden = p['illuminate:log:context']?.hidden?.laravel_unique_job_key
  return { uuid: p.uuid, name: p.displayName, maxTries: p.maxTries, backoff: p.backoff === null || p.backoff === undefined ? null : String(p.backoff).split(',').map(Number), timeout: p.timeout, delay: p.delay ?? null, createdAt: p.createdAt, encrypted, command, uniqueKey: hidden ? unserialize(hidden) : null, raw: p }
}

// ── Encrypter (AES-256-CBC + HMAC-SHA256) ──
export function encrypt(plain: string, key: Buffer = appKey): string {
  const iv = randomBytes(16); const c = createCipheriv('aes-256-cbc', key, iv)
  const value = Buffer.concat([c.update(plain, 'utf8'), c.final()]).toString('base64'); const ivb = iv.toString('base64')
  return Buffer.from(JSON.stringify({ iv: ivb, value, mac: createHmac('sha256', key).update(ivb + value).digest('hex'), tag: '' })).toString('base64')
}
export function decrypt(text: string, key: Buffer = appKey): string {
  let p: any; try { p = JSON.parse(Buffer.from(text, 'base64').toString('utf8')) } catch { throw new Error('The payload is invalid.') }
  if (typeof p?.iv !== 'string' || typeof p?.value !== 'string' || typeof p?.mac !== 'string' || Buffer.from(p.iv, 'base64').length !== 16) throw new Error('The payload is invalid.')
  const mac = Buffer.from(createHmac('sha256', key).update(p.iv + p.value).digest('hex')), given = Buffer.from(p.mac)
  if (mac.length !== given.length || !timingSafeEqual(mac, given)) throw new Error('The MAC is invalid.')
  const d = createDecipheriv('aes-256-cbc', key, Buffer.from(p.iv, 'base64'))
  return Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()]).toString('utf8')
}
