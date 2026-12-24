// C10 — مختصراتُ السيناريوهات: الدخولُ يقع على Laravel دائمًا، والقياسُ على ما بعده
import { PASSWORD } from './runner.mjs'
export const login = (who) => ({ method: 'POST', path: '/login', form: { email: `${who}@poc.test`, password: PASSWORD }, on: 'laravel' })
export const enter = (who) => [{ path: '/login', on: 'laravel' }, login(who)]
export const post = (path, form = {}, more = {}) => ({ method: 'POST', path, form, referer: '/admin/dashboard', ...more })
export const get = (path, more) => ({ path, ...more })
export const xhr = (s) => ({ ...s, xhr: true })
export const json = (s) => ({ ...s, headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...s.headers } })
/** يزيد مفاتيحَ على جلسة العميل كما هي في القاعدة */
export const patch = (SID, data) => async ({ client }) => ({ sql: `update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, params: [client.open(SID), JSON.stringify(data)] })
