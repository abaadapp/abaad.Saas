// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Paper } from './Paper.js'
import { Demo } from './Demo.js'
import { Version } from './Version.js'
import { R, F } from '../../runtime/index.js'

export class Snapshot {
  static fqcn = 'App\\Support\\Document\\Snapshot'
  static get COLUMN(): any {
    return R.once(this, 'COLUMN', () => 'document_snapshot')
  }
  static get VERSION(): any {
    return R.once(this, 'VERSION', () => 2)
  }
  static get OLDEST(): any {
    return R.once(this, 'OLDEST', () => 1)
  }

  static async capture($businessId: any): Promise<any> {
    let $business: any, $get: any
    $businessId = R.int($businessId)
    $business = await Business.query().find($businessId)
    $get = async ($k: any) => {
      $k = R.s($k)
      return F.trim(R.s((await R.propd($business, $k)) ?? ''))
    }
    return R.m(
      ['v', Snapshot.VERSION],
      [
        'seller',
        R.m(
          ['name', await $get('name')],
          ['name_en', await $get('name_en')],
          ['type', await $get('type')],
          ['city', await $get('city')],
          ['address', await $get('address')],
          ['phone', await $get('phone')],
          ['email', await $get('email')]
        ),
      ],
      ['vat', await Paper.vatNumber($businessId)],
      ['cr', await Paper.crNumber($businessId)],
      ['currency', await Demo.currencyFor($businessId)],
      ['template', Version.CURRENT]
    )
  }

  static cr($snapshot: any): any {
    return F.trim(R.s(R.at($snapshot, 'cr') ?? ''))
  }

  static currency($snapshot: any): any {
    return F.is_array(R.at($snapshot, 'currency') ?? null) ? R.at($snapshot, 'currency') : R.l()
  }

  static known($raw: any): any {
    let $v: any
    if (!F.is_array($raw)) {
      return false
    }
    $v = R.at($raw, 'v') ?? null
    return R.t(F.is_int($v)) && R.cmp($v, Snapshot.OLDEST) >= 0 && R.cmp($v, Snapshot.VERSION) <= 0
  }

  static async of($document: any, $businessId: any): Promise<any> {
    let $raw: any
    $businessId = R.int($businessId)
    $raw = R.call($document, 'getAttribute', [Snapshot.COLUMN], true)
    if (F.is_string($raw)) {
      $raw = F.json_decode($raw, true)
    }
    return R.t(Snapshot.known($raw)) ? $raw : await Snapshot.capture($businessId)
  }

  static seller($snapshot: any): any {
    return F.is_array(R.at($snapshot, 'seller') ?? null) ? R.at($snapshot, 'seller') : R.l()
  }

  static stamped($document: any): any {
    let $raw: any
    $raw = R.call($document, 'getAttribute', [Snapshot.COLUMN], true)
    if (F.is_string($raw)) {
      $raw = F.json_decode($raw, true)
    }
    return Snapshot.known($raw)
  }

  static vat($snapshot: any): any {
    return F.trim(R.s(R.at($snapshot, 'vat') ?? ''))
  }
}
R.register(Snapshot)
