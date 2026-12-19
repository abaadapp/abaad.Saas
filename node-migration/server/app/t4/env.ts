/**
 * T4 — إعدادات التجربة. كلّها محلّيّة واصطناعيّة:
 * مفتاح التطبيق من نسخة Laravel المرجعيّة (مولَّد للتجربة)، وقاعدة معزولة على 127.0.0.1:54329.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'

import { existsSync } from 'node:fs'
export let pocRoot = import.meta.dirname
while (!existsSync(resolve(pocRoot, 'laravel-ref/.env')) && pocRoot !== '/') pocRoot = resolve(pocRoot, '..')

function laravelEnv(key: string): string {
  const text = readFileSync(resolve(pocRoot, 'laravel-ref/.env'), 'utf8')
  const all = [...text.matchAll(new RegExp(`^${key}=(.*)$`, 'gm'))]
  if (!all.length) throw new Error(`missing ${key} in laravel-ref/.env`)
  return all[all.length - 1][1].trim().replace(/^"|"$/g, '')
}

const rawKey = laravelEnv('APP_KEY')
export const appKey = Buffer.from(rawKey.replace(/^base64:/, ''), 'base64')
export const K = JSON.parse(readFileSync(resolve(pocRoot, 't4/data/constants.json'), 'utf8'))
export const ziggy = JSON.parse(readFileSync(resolve(pocRoot, 't4/data/ziggy.json'), 'utf8'))
export const laravelBase = laravelEnv('APP_URL')

export const db = new pg.Pool({
  host: '127.0.0.1',
  port: 54329,
  database: process.env.ABAAD_POC_DB ?? 'abaad_poc_t4',
  user: 'abaad_poc',
  password: readFileSync(resolve(pocRoot, 'secrets/pg-password.txt'), 'utf8').trim(),
  max: 4,
})
