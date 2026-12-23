// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class SalesChannel {
  static fqcn = 'App\\Support\\SalesChannel'
  static get UNKNOWN(): any {
    return R.once(this, 'UNKNOWN', () => 'unknown')
  }
  static get WEBSITE(): any {
    return R.once(this, 'WEBSITE', () => 'website')
  }
  static get POS(): any {
    return R.once(this, 'POS', () => 'pos')
  }

  static label($channel: any): any {
    let _t1: any
    if ($channel != null) $channel = R.s($channel)
    return (
      (_t1 = $channel),
      R.same(_t1, SalesChannel.POS)
        ? F.__('نقطة البيع')
        : R.same(_t1, SalesChannel.WEBSITE)
          ? F.__('الموقع الإلكتروني')
          : F.__('غير محدّدة')
    )
  }

  static options(): any {
    return F.array_map(
      ($c: any): any => {
        $c = R.s($c)
        return R.m(
          ['value', $c],
          ['label', SalesChannel.label(R.same($c, SalesChannel.UNKNOWN) ? null : $c)]
        )
      },
      R.l(SalesChannel.WEBSITE, SalesChannel.POS, SalesChannel.UNKNOWN)
    )
  }

  static scope($q: any, $channel: any): any {
    if ($channel != null) $channel = R.s($channel)
    if ($channel == null || $channel === '') {
      return $q
    }
    return R.same($channel, SalesChannel.UNKNOWN)
      ? R.call($q, 'whereNull', ['channel'])
      : R.call($q, 'where', ['channel', $channel])
  }
}
R.register(SalesChannel)
