// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Storefront {
  static fqcn = 'App\\Support\\Storefront'
  static get MIN(): any {
    return R.once(this, 'MIN', () => 3)
  }
  static get MAX(): any {
    return R.once(this, 'MAX', () => 40)
  }
  static get RESERVED(): any {
    return R.once(this, 'RESERVED', () =>
      R.l(
        'www',
        'app',
        'admin',
        'api',
        'mail',
        'smtp',
        'ftp',
        'ns',
        'ns1',
        'ns2',
        'abaad',
        'abaadapp',
        'pos',
        'super',
        'super-admin',
        'platform',
        'dashboard',
        'login',
        'register',
        'help',
        'support',
        'status',
        'blog',
        'cdn',
        'static',
        'assets',
        'storage',
        'webhooks',
        'test',
        'demo',
        'staging',
        'dev'
      )
    )
  }

  static domain(): any {
    return R.s(F.config('storefront.domain'))
  }

  static fallbackUrl($slug: any): any {
    if ($slug != null) $slug = R.s($slug)
    return R.t($slug) ? F.url('/s/' + R.s($slug)) : null
  }

  static slug($input: any): any {
    let $value: any
    if ($input != null) $input = R.s($input)
    $value = F.strtolower(F.trim(R.s($input)))
    $value = F.preg_replace('/[\\s_]+/', '-', $value) ?? ''
    $value = F.preg_replace('/[^a-z0-9-]/', '', $value) ?? ''
    $value = F.trim(F.preg_replace('/-{2,}/', '-', $value) ?? '', '-')
    if (
      R.cmp(F.mb_strlen($value), Storefront.MIN) < 0 ||
      R.cmp(F.mb_strlen($value), Storefront.MAX) > 0
    ) {
      return null
    }
    return F.in_array($value, Storefront.RESERVED, true) ? null : $value
  }
}
R.register(Storefront)
