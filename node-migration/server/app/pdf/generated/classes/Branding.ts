// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Theme } from './Theme.js'
import { R, F, Storage } from '../../runtime/index.js'

export class Branding {
  static fqcn = 'App\\Support\\Document\\Branding'
  static get INLINE_MAX(): any {
    return R.once(this, 'INLINE_MAX', () => 4194304)
  }
  static get PRIMARY(): any {
    return R.once(this, 'PRIMARY', () => 'document_primary')
  }
  static get ACCENT(): any {
    return R.once(this, 'ACCENT', () => 'document_accent')
  }
  static get COVER(): any {
    return R.once(this, 'COVER', () => 'document_cover')
  }

  static async brand($businessId: any): Promise<any> {
    let $rows: any
    $businessId = R.int($businessId)
    $rows = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'whereIn', [
        'key',
        R.l(Branding.PRIMARY, Branding.ACCENT),
      ]),
      'pluck',
      ['value', 'key']
    )
    return Theme.normalize(
      R.m(
        ['primary', R.at($rows, Branding.PRIMARY) ?? null],
        ['accent', R.at($rows, Branding.ACCENT) ?? null]
      )
    )
  }

  static async cover($businessId: any, $path: any = null): Promise<any> {
    let $raw: any, $disk: any, _t1: any
    $businessId = R.int($businessId)
    if ($path != null) $path = R.s($path)
    $raw = $path ?? (await Branding.coverPath($businessId))
    if ($raw == null || $raw === '') {
      return null
    }
    if (F.str_starts_with($raw, 'http') || F.str_starts_with($raw, 'data:')) {
      return $raw
    }
    $disk = Storage.disk('public')
    try {
      if (
        R.t(await R.call($disk, 'exists', [$raw])) &&
        R.cmp(R.call($disk, 'size', [$raw]), Branding.INLINE_MAX) <= 0
      ) {
        return (
          'data:' +
          R.s(R.t((_t1 = R.call($disk, 'mimeType', [$raw]))) ? _t1 : 'image/jpeg') +
          ';base64,' +
          R.s(F.base64_encode(await R.call($disk, 'get', [$raw])))
        )
      }
    } catch (err: any) {
      err = R.caught(err)
      {
      }
    }
    return F.url(R.call($disk, 'url', [$raw]))
  }

  static async coverPath($businessId: any): Promise<any> {
    let $raw: any
    $businessId = R.int($businessId)
    $raw = R.s(
      await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'where', ['key', Branding.COVER]),
        'value',
        ['value']
      )
    )
    return F.trim($raw) === '' ? null : F.trim($raw)
  }

  static async tokens($businessId: any, $scale: any = 1): Promise<any> {
    $businessId = R.int($businessId)
    $scale = R.num($scale)
    return Theme.tokens(await Branding.brand($businessId), $scale)
  }
}
R.register(Branding)
