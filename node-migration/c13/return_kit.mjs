// أدواتُ فحصَي العودة بعد الدخول: كلمةُ بذور الاختبار، ومعرّفُ الجلسة من كعكتها
import { readFileSync } from 'node:fs'
export { PASSWORD } from '../c10/runner.mjs'
const { decryptLaravelCookie } = await import('../server/app/t4/laravel_cookie.ts')
const env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(new URL('../laravel-ref/.env', import.meta.url), 'utf8'))?.[1].replace(/^"|"$/g, '')
const KEY = Buffer.from(env('APP_KEY').replace(/^base64:/, ''), 'base64')
export const KEY_OF = (jar) => { const name = Object.keys(jar).find((k) => /session$/.test(k)); return name ? decryptLaravelCookie(name, decodeURIComponent(jar[name]), KEY) : null }
