// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class ReceiptTemplate {
  static fqcn = 'App\\Support\\ReceiptTemplate'

  static printable($text: any): any {
    let $stripped: any
    $text = R.s($text)
    $stripped =
      F.preg_replace(
        '/[\\x{1F000}-\\x{1FAFF}\\x{2600}-\\x{27BF}\\x{FE00}-\\x{FE0F}\\x{2190}-\\x{21FF}\\x{2B00}-\\x{2BFF}\\x{200D}]/u',
        '',
        $text
      ) ?? $text
    return F.trim(F.preg_replace('/[ \\t]{2,}/', ' ', $stripped) ?? $stripped)
  }

  static printableHtml($line: any): any {
    let $clean: any, _t1: any, $parts: any
    $line = R.s($line)
    $clean = ReceiptTemplate.printable($line)
    if ($clean === '') {
      return ''
    }
    $parts = R.t(
      (_t1 = F.preg_split(
        '/([A-Za-z0-9][A-Za-z0-9@._+\\-\\/:]*)/u',
        $clean,
        -1,
        R.int(2) | R.int(1)
      ))
    )
      ? _t1
      : R.l($clean)
    return R.call(
      R.call(F.collect($parts), 'map', [
        ($part: any): any => {
          $part = R.s($part)
          return R.t(F.preg_match('/^[A-Za-z0-9]/', $part))
            ? '<span dir="ltr">' + F.e($part) + '</span>'
            : F.e($part)
        },
      ]),
      'implode',
      ['']
    )
  }
}
R.register(ReceiptTemplate)
