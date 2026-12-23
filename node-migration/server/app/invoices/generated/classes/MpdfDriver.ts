// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class MpdfDriver {
  static fqcn = 'App\\Support\\Document\\Pdf\\MpdfDriver'

  static filename($name: any): any {
    let $clean: any
    $name = R.s($name)
    $clean = F.preg_replace('/[^A-Za-z0-9._-]+/', '-', $name) ?? ''
    $clean = F.trim(R.s($clean), '-.')
    return $clean === '' ? 'document' : F.mb_substr($clean, 0, 80)
  }

  static original($name: any): any {
    let $clean: any
    $name = R.s($name)
    $clean = F.preg_replace('#[\\\\/]+|[\\x00-\\x1f\\x7f]+#u', '-', $name) ?? ''
    $clean = F.trim(R.s($clean), '-. ')
    return $clean === '' ? 'document' : F.mb_substr($clean, 0, 80)
  }
}
R.register(MpdfDriver)
