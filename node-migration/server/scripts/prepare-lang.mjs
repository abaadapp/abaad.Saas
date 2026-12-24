#!/usr/bin/env node
// خطوة بناء صريحة: تجهيز ملفّ الترجمة الإنجليزيّة (lang/en.json من Laravel) داخل server/lang/ ليدخل حزمة البناء (metaFiles في adonisrc.ts).
// العربيّة لا ملفّ لها: مفاتيح __() هي النصّ العربيّ نفسه (كما في Laravel). يفشل البناء بوضوح إن غاب الملفّ أو فسد.
//   node scripts/prepare-lang.mjs [--check]     ABAAD_LANG_SRC لتغيير المصدر (الافتراضيّ: <جذر المستودع>/lang/en.json)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

const here = import.meta.dirname
const src = process.env.ABAAD_LANG_SRC ?? resolve(here, '../../../lang/en.json')
const dest = resolve(here, '../lang/en.json')
const fail = (m) => { console.error('FAIL prepare-lang: ' + m); process.exit(1) }

if (!existsSync(src)) fail(`ملفّ الترجمة غائب: ${src} — الصفحات الإنجليزيّة ستردّ 500 بدونه`)
const raw = readFileSync(src, 'utf8')
let d
try { d = JSON.parse(raw) } catch (e) { fail(`${src} ليس JSON صالحًا: ${e.message}`) }
if (!d || typeof d !== 'object' || Array.isArray(d)) fail(`${src} ليس كائن مفاتيح/قيم`)
const keys = Object.keys(d)
if (keys.length < 1000) fail(`${src} فيه ${keys.length} مفتاحًا فقط (المتوقَّع آلاف) — ملفّ مبتور؟`)
const bad = keys.filter((k) => typeof d[k] !== 'string')
if (bad.length) fail(`قيم غير نصّيّة في ${bad.length} مفتاحًا، أوّلها: ${bad[0]}`)
const arabic = keys.filter((k) => /[\u0600-\u06FF]/.test(k)).length
if (arabic < keys.length * 0.9) fail(`أقلّ من 90% من المفاتيح عربيّة (${arabic}/${keys.length}) — ليس قاموس عربيّ→إنجليزيّ`)

if (process.argv.includes('--check')) {
  if (!existsSync(dest)) fail(`server/lang/en.json غير موجود — شغّل: node scripts/prepare-lang.mjs`)
  if (readFileSync(dest, 'utf8') !== raw) fail('server/lang/en.json مختلف عن المصدر — أعد التجهيز')
  console.log(`ok prepare-lang --check: ${keys.length} مفتاحًا`)
} else {
  mkdirSync(resolve(dest, '..'), { recursive: true })
  writeFileSync(dest, raw)
  console.log(`ok prepare-lang: ${keys.length} مفتاحًا (${arabic} عربيّ) sha256=${createHash('sha256').update(raw).digest('hex').slice(0, 16)} → server/lang/en.json`)
}
