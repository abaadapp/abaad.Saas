/** T5A — __() والقاموس المشترك `translations`: lang/en.json كما هو (نُسخ إلى t5/data/en.json بالمولِّد t5/oracle.php) */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'

let cache: Record<string, string> | null = null
const dict = () => (cache ??= JSON.parse(readFileSync(resolve(pocRoot, 't5/data/en.json'), 'utf8')))

/** __($key) — بالإنجليزيّة من القاموس، وبالعربيّة المفتاح نفسه */
export const tr = (locale: string, key: string): string => (locale === 'en' ? (dict()[key] ?? key) : key)
/** خاصّيّة `translations` المشتركة: القاموس كلّه بالإنجليزيّة، وnull بالعربيّة */
export const translations = (locale: string) => (locale === 'en' ? dict() : null)
