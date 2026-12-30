/**
 * T4 — إعدادات التجربة. كلّها محلّيّة واصطناعيّة:
 * مفتاح التطبيق من نسخة Laravel المرجعيّة (مولَّد للتجربة)، وقاعدة معزولة على 127.0.0.1:54329.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'

import { existsSync } from 'node:fs'
import { markGone } from './db_gone.js'
import { holdToOneShop, oneShopOptions } from './one_shop.js'
import { holdWrites, readOnlyOptions } from './read_only.js'
import { fromServer } from './server_env.js'
/**
 * مكانان للتشغيل:
 *  - التجربة المحلّيّة (الافتراضيّ): كلّ شيء بجوار laravel-ref داخل node-migration.
 *  - app2 على الخادم: لا laravel-ref مجاور. تُقرأ المسارات من البيئة:
 *      ABAAD_LARAVEL_ENV   ملفّ ‎.env‎ لنسخة Laravel المعزولة (مفتاح الكعكات، APP_URL، وإعداد القاعدة)
 *      ABAAD_DATA_DIR      المجلّد الذي فيه t2/data … t4/data (الثوابت المولَّدة من Laravel)
 *      ABAAD_DB_PASSWORD_FILE  اختياريّ؛ وإلّا تُقرأ كلمة المرور من ملفّ Laravel نفسه
 */
const laravelEnvFile = process.env.ABAAD_LARAVEL_ENV
export let pocRoot = process.env.ABAAD_DATA_DIR ?? import.meta.dirname
if (!process.env.ABAAD_DATA_DIR) {
  const marker = laravelEnvFile ? 't4/data/constants.json' : 'laravel-ref/.env'
  while (!existsSync(resolve(pocRoot, marker)) && pocRoot !== '/') pocRoot = resolve(pocRoot, '..')
}
const envPath = laravelEnvFile ?? resolve(pocRoot, 'laravel-ref/.env')

export function laravelEnv(key: string, fallback?: string): string {
  const text = readFileSync(envPath, 'utf8')
  const all = [...text.matchAll(new RegExp(`^${key}=(.*)$`, 'gm'))]
  if (!all.length) {
    if (fallback !== undefined) return fallback
    throw new Error(`missing ${key} in the Laravel env file`)
  }
  // تعليق آخر السطر (« # …») ليس من القيمة
  return all[all.length - 1][1].replace(/\s+#.*$/, '').trim().replace(/^"|"$/g, '')
}

/** قراءة قيمة من ‎.env‎ لـLaravel (للقيم التي يقرؤها env() في config) */
export const laravelEnvValue = laravelEnv
const rawKey = laravelEnv('APP_KEY')
/** القيمة كما في config('app.key') (بالبادئة base64:) — مفتاح hash_hmac في بصمة جلسة الدعم */
export const appKeyRaw = rawKey
export const appKey = Buffer.from(rawKey.replace(/^base64:/, ''), 'base64')
export const K = JSON.parse(readFileSync(resolve(pocRoot, 't4/data/constants.json'), 'utf8'))
// الجلسةُ والكاشُ بإعداد هذا الخادم لا بإعداد جهاز التوليد
export const serverRead = (key: string) => { try { return laravelEnv(key) } catch { return undefined } }
fromServer(K, serverRead)
export const ziggy = JSON.parse(readFileSync(resolve(pocRoot, 't4/data/ziggy.json'), 'utf8'))
export const laravelBase = laravelEnv('APP_URL')

// على app2 تُؤخذ القاعدة من ملفّ Laravel نفسه (قاعدة ودور app2 وحدهما)؛ محلّيًّا العنقود المعزول 54329.
const onApp2 = Boolean(laravelEnvFile)
// أعلامُ المتاجر في الملفّ المولَّد أرقامُ متاجر الاختبار (1 إلى 5). على خادمٍ تُقرأ من قاعدته وحدها (reports/http.ts)، ولا يرث متجرٌ حقيقيٌّ علمَ متجرٍ مصطنع
if (onApp2) K.UNPORTED_BUSINESS_FLAGS = {}
const dbPassword = process.env.ABAAD_DB_PASSWORD_FILE
  ? readFileSync(process.env.ABAAD_DB_PASSWORD_FILE, 'utf8').trim()
  : onApp2
    ? laravelEnv('DB_PASSWORD')
    : readFileSync(resolve(pocRoot, 'secrets/pg-password.txt'), 'utf8').trim()
const database = onApp2 ? laravelEnv('DB_DATABASE') : (process.env.ABAAD_POC_DB ?? 'abaad_poc_t4')
// قاعدةُ الإنتاج مغلقةٌ افتراضًا. بإذن المالك (2026-12-27) لا يفتحها إلّا ثلاثةٌ معًا: اسمُها مكتوبًا بيدٍ في ABAAD_NODE_WEB_DATABASE في بيئة العمليّة لا في ملفّ Laravel، وAPP_ENV=production في ملفّ Laravel، وقراءةُ الإعداد منه.
// ولا يفتح ذلك العاملَ ولا المجدول: لهما قفلُهما (ABAAD_NODE_PRODUCTION في console/guard.ts)
const opened = process.env.ABAAD_NODE_WEB_DATABASE
if (database.toLowerCase() === 'abaad' && !(onApp2 && opened === database && laravelEnv('APP_ENV', '') === 'production')) throw new Error('refusing: the production database (ABAAD_NODE_WEB_DATABASE must name it, and APP_ENV must be production)')
if (opened !== undefined && opened !== database) throw new Error(`refusing: ABAAD_NODE_WEB_DATABASE names "${opened}" and the settings connect to "${database}"`)

export const db = new pg.Pool({
  ...readOnlyOptions,
  ...oneShopOptions,
  host: onApp2 ? laravelEnv('DB_HOST', '127.0.0.1') : '127.0.0.1',
  port: onApp2 ? Number(laravelEnv('DB_PORT', '5432')) : Number(process.env.PGPORT ?? 54329),
  database,
  user: onApp2 ? laravelEnv('DB_USERNAME') : 'abaad_poc',
  password: dbPassword,
  max: Number(process.env.ABAAD_DB_POOL ?? 4),
  // من لا يجد وصلةً في عشر ثوانٍ يُردّ بخطأ ويترك ما بيده، ولا ينتظر إلى الأبد
  connectionTimeoutMillis: 10_000,
})
holdWrites(db)
holdToOneShop(db)
markGone(db)
