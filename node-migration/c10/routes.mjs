// C10 — جدولُ المسارات والخدمات من المانيفست: ‎node c10/routes.mjs‎ يكتب c10/routes.md
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = process.env.LARAVEL_SRC ?? resolve(POC, '..')
const all = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes
const MINE = /^\/app$|^\/super-admin\/(crm\/)?(notifications\/.*|language)$|^\/super-admin\/search$|^\/$|^\/(login|logout|register|forgot-password|reset-password\/.*|reset-password|recovery\/.*|demo-login\/.*|forget-device|stop-impersonating|subscription-expired|language|health)$|^\/admin\/(subscription|setup|search|notifications|help|backup|archives|dashboard|live|currency|goals|addons|export)(\/|$)/
const rows = all.filter((r) => MINE.test(r.uri) && !r.domain && !r.ref_patch && !/^store\./.test(r.name ?? ''))
const registered = readFileSync(resolve(POC, 'server/start/routes_c10.ts'), 'utf8')
const elsewhere = { ...Object.fromEntries(['products', 'orders', 'customers', 'suppliers', 'transactions', 'expenses', 'inventory', 'reports'].map((k) => [`admin.export.${k}`, 'C2'])), 'admin.dashboard.stats': 'C2', 'admin.addons.index': 'L-T5B (t5a)', 'language.guest': 'C10 (يحلّ محلّ باب C4)' }
/** ما تناديه الدالّة من App\Support وApp\Models (من نصّها) */
function services(action) {
  const [cls, method = '__invoke'] = action.replace('App\\', '').split('@')
  let src; try { src = readFileSync(resolve(APP, 'app', cls.replaceAll('\\', '/') + '.php'), 'utf8') } catch { return '' }
  const body = src.split(new RegExp(`function ${method}\\(`))[1]?.split(/\n    }\n/)[0] ?? ''
  return [...new Set([...body.matchAll(/\b([A-Z][A-Za-z]+)::([a-zA-Z]+)\(/g)].map((m) => `${m[1]}::${m[2]}`))].filter((s) => !/^(Inertia|Rule|Str|DB|Auth|Hash|RateLimiter|ValidationException|Storage|Mail|Log|Cache)::/.test(s)).slice(0, 9).join('، ')
}
const lines = rows.map((r) => {
  const kind = r.flags.writes_db || r.method !== 'GET' ? 'كتابة' : 'قراءة', money = /export|dashboard|goals|addons|subscription/.test(r.uri) ? 'مبالغ' : '—'
  const at = elsewhere[r.name] ?? (registered.includes(`'${r.name}'`) || registered.includes(r.name + ':') ? 'C10' : 'لم يُنقل')
  return `| ${r.method} | \`${r.uri}\` | ${r.name} | ${r.middleware.filter((m) => m !== 'web').join(' ') || '—'} | ${r.action.split('\\').at(-1)} | ${services(r.action)} | ${kind} | ${money} | ${at} |`
})
const done = lines.filter((l) => !l.endsWith('لم يُنقل |')).length
writeFileSync(resolve(import.meta.dirname, 'routes.md'), `# C10 — المسارات والخدمات (مولَّد: \`node c10/routes.mjs\`)\n\n${rows.length} مسارًا؛ مسجَّلٌ في Node ${done}. عمودُ الخدمات مسحٌ نصّيّ لجسم الدالّة.\n\n| الطريقة | المسار | الاسم | الوسائط بعد web | الدالّة | الخدمات | النوع | المال | في Node |\n|---|---|---|---|---|---|---|---|---|\n${lines.join('\n')}\n`)
console.log(`routes.md: ${rows.length} (${done} مسجَّل)`)
